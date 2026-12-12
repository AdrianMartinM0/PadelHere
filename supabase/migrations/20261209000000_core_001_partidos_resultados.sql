-- CORE-001: Resultados de partido (proponer, confirmar, rechazar), RLS y recálculo de niveles

-- 1. Columnas de rechazo en partidos
ALTER TABLE public.partidos
  ADD COLUMN IF NOT EXISTS resultado_rechazado_por uuid,
  ADD COLUMN IF NOT EXISTS resultado_fecha_rechazo timestamptz;

-- 2. Tabla de historial de niveles (si no existe)
CREATE TABLE IF NOT EXISTS public.level_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  level integer NOT NULL,
  partido_id uuid REFERENCES public.partidos(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.level_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "level_history_select_authenticated" ON public.level_history;
CREATE POLICY "level_history_select_authenticated"
  ON public.level_history
  FOR SELECT
  TO authenticated
  USING (true);

-- 3. Políticas RLS en partidos
ALTER TABLE public.partidos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "partidos_select_authenticated" ON public.partidos;
CREATE POLICY "partidos_select_authenticated"
  ON public.partidos
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "partidos_insert_authenticated" ON public.partidos;
CREATE POLICY "partidos_insert_authenticated"
  ON public.partidos
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

-- Actualización de slots (unirse/salir) cuando no hay resultado en curso
DROP POLICY IF EXISTS "partidos_update_slots" ON public.partidos;
CREATE POLICY "partidos_update_slots"
  ON public.partidos
  FOR UPDATE
  TO authenticated
  USING (resultado_estado IS NULL)
  WITH CHECK (resultado_estado IS NULL);

-- Proponer resultado: solo participante cuando los 4 slots están completos y estado es NULL o rechazado
DROP POLICY IF EXISTS "partidos_proponer_resultado" ON public.partidos;
CREATE POLICY "partidos_proponer_resultado"
  ON public.partidos
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IN (pareja1_jugador1, pareja1_jugador2, pareja2_jugador1, pareja2_jugador2)
    AND pareja1_jugador1 IS NOT NULL
    AND pareja1_jugador2 IS NOT NULL
    AND pareja2_jugador1 IS NOT NULL
    AND pareja2_jugador2 IS NOT NULL
    AND (resultado_estado IS NULL OR resultado_estado = 'rechazado')
  )
  WITH CHECK (
    resultado_estado = 'pendiente_confirmacion'
    AND resultado_propuesto_por = auth.uid()
  );

-- Rechazar resultado: solo jugador de la pareja contraria cuando está pendiente_confirmacion
DROP POLICY IF EXISTS "partidos_rechazar_resultado" ON public.partidos;
CREATE POLICY "partidos_rechazar_resultado"
  ON public.partidos
  FOR UPDATE
  TO authenticated
  USING (
    resultado_estado = 'pendiente_confirmacion'
    AND (
      (
        resultado_propuesto_por IN (pareja1_jugador1, pareja1_jugador2)
        AND auth.uid() IN (pareja2_jugador1, pareja2_jugador2)
      )
      OR (
        resultado_propuesto_por IN (pareja2_jugador1, pareja2_jugador2)
        AND auth.uid() IN (pareja1_jugador1, pareja1_jugador2)
      )
    )
  )
  WITH CHECK (
    resultado_estado = 'rechazado'
    AND resultado_confirmado = false
    AND resultado_rechazado_por = auth.uid()
  );

-- 4. RPC atómica para confirmar resultado y recalcular niveles de los 4 jugadores
CREATE OR REPLACE FUNCTION public.confirmar_resultado_partido(p_partido_id uuid)
RETURNS public.partidos
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_partido public.partidos%ROWTYPE;
  v_updated public.partidos%ROWTYPE;
  v_sets text[];
  v_set text;
  v_parts text[];
  v_g1 integer;
  v_g2 integer;
  v_sets_p1 integer := 0;
  v_sets_p2 integer := 0;
  v_diff_p1 integer := 0;
  v_pareja_ganadora integer := 0;
  v_jugadores uuid[];
  v_parejas integer[];
  v_niveles_previos integer[];
  v_idx integer;
  v_r_idx integer;
  v_player_id uuid;
  v_nivel_previo integer;
  v_ha_ganado boolean;
  v_partidos_30d integer;
  v_factor_actividad numeric;
  v_sum_rivales numeric;
  v_cnt_rivales integer;
  v_media_rivales numeric;
  v_diferencia numeric;
  v_factor_nivel numeric;
  v_diff_sets integer;
  v_factor_sets numeric;
  v_ajuste numeric;
  v_nuevo_nivel integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuario no autenticado' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_partido
  FROM public.partidos
  WHERE id = p_partido_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Partido no encontrado' USING ERRCODE = 'P0002';
  END IF;

  IF v_partido.pareja1_jugador1 IS NULL
     OR v_partido.pareja1_jugador2 IS NULL
     OR v_partido.pareja2_jugador1 IS NULL
     OR v_partido.pareja2_jugador2 IS NULL THEN
    RAISE EXCEPTION 'Partido incompleto' USING ERRCODE = 'P0001';
  END IF;

  IF v_partido.resultado_estado IS DISTINCT FROM 'pendiente_confirmacion' THEN
    RAISE EXCEPTION 'No hay resultado pendiente de confirmación' USING ERRCODE = 'P0001';
  END IF;

  IF NOT (
    (v_partido.resultado_propuesto_por IN (v_partido.pareja1_jugador1, v_partido.pareja1_jugador2)
      AND v_user_id IN (v_partido.pareja2_jugador1, v_partido.pareja2_jugador2))
    OR
    (v_partido.resultado_propuesto_por IN (v_partido.pareja2_jugador1, v_partido.pareja2_jugador2)
      AND v_user_id IN (v_partido.pareja1_jugador1, v_partido.pareja1_jugador2))
  ) THEN
    RAISE EXCEPTION 'Solo un jugador de la pareja contraria puede confirmar el resultado' USING ERRCODE = '42501';
  END IF;

  -- Analizar sets del resultado_texto (ej. "6-4 6-3") antes de mutar estado
  v_sets := string_to_array(trim(COALESCE(v_partido.resultado_texto, '')), ' ');
  IF v_sets IS NOT NULL THEN
    FOREACH v_set IN ARRAY v_sets LOOP
      CONTINUE WHEN v_set IS NULL OR v_set = '';
      v_parts := string_to_array(v_set, '-');
      IF array_length(v_parts, 1) <> 2 OR v_parts[1] !~ '^\d+$' OR v_parts[2] !~ '^\d+$' THEN
        RAISE EXCEPTION 'Formato de resultado inválido' USING ERRCODE = 'P0001';
      END IF;
      v_g1 := v_parts[1]::integer;
      v_g2 := v_parts[2]::integer;
      v_diff_p1 := v_diff_p1 + (v_g1 - v_g2);
      IF v_g1 > v_g2 THEN
        v_sets_p1 := v_sets_p1 + 1;
      ELSIF v_g2 > v_g1 THEN
        v_sets_p2 := v_sets_p2 + 1;
      ELSE
        RAISE EXCEPTION 'Un set no puede terminar en empate' USING ERRCODE = 'P0001';
      END IF;
    END LOOP;
  END IF;

  IF v_sets_p1 > v_sets_p2 THEN
    v_pareja_ganadora := 1;
  ELSIF v_sets_p2 > v_sets_p1 THEN
    v_pareja_ganadora := 2;
  ELSE
    RAISE EXCEPTION 'Resultado inválido o empatado: se requiere una pareja ganadora' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.partidos
  SET
    resultado_estado = 'confirmado',
    resultado_confirmado = true,
    resultado_confirmado_por = v_user_id,
    resultado_fecha_confirmacion = now(),
    updated_at = now()
  WHERE id = p_partido_id
  RETURNING * INTO v_updated;

  v_jugadores := ARRAY[
    v_partido.pareja1_jugador1,
    v_partido.pareja1_jugador2,
    v_partido.pareja2_jugador1,
    v_partido.pareja2_jugador2
  ];
  v_parejas := ARRAY[1, 1, 2, 2];
  v_niveles_previos := ARRAY[0, 0, 0, 0];

  -- Leer niveles actuales antes de actualizar y guardar en historial
  FOR v_idx IN 1..4 LOOP
    v_nivel_previo := 0;
    SELECT COALESCE(level, 0) INTO v_nivel_previo
    FROM public.profiles
    WHERE id = v_jugadores[v_idx];

    v_niveles_previos[v_idx] := COALESCE(v_nivel_previo, 0);

    INSERT INTO public.level_history (user_id, level, partido_id)
    VALUES (v_jugadores[v_idx], v_niveles_previos[v_idx], p_partido_id);
  END LOOP;

  -- Recalcular nivel para cada jugador (equivalente a api/utils/level_update.py, acotado a [200, 9800])
  FOR v_idx IN 1..4 LOOP
    v_player_id := v_jugadores[v_idx];
    v_nivel_previo := v_niveles_previos[v_idx];
    v_ha_ganado := (v_parejas[v_idx] = v_pareja_ganadora);

    SELECT COUNT(*) INTO v_partidos_30d
    FROM public.partidos p
    WHERE p.resultado_estado = 'confirmado'
      AND p.id <> p_partido_id
      AND COALESCE(p.resultado_fecha_confirmacion, p.updated_at) >= (now() - interval '30 days')
      AND v_player_id IN (p.pareja1_jugador1, p.pareja1_jugador2, p.pareja2_jugador1, p.pareja2_jugador2);

    IF v_partidos_30d >= 4 THEN
      v_factor_actividad := 1.0;
    ELSE
      v_factor_actividad := GREATEST(v_partidos_30d / 4.0, 0.4);
    END IF;

    v_sum_rivales := 0;
    v_cnt_rivales := 0;
    FOR v_r_idx IN 1..4 LOOP
      IF v_parejas[v_r_idx] <> v_parejas[v_idx] THEN
        v_sum_rivales := v_sum_rivales + v_niveles_previos[v_r_idx];
        v_cnt_rivales := v_cnt_rivales + 1;
      END IF;
    END LOOP;
    v_media_rivales := CASE WHEN v_cnt_rivales > 0 THEN v_sum_rivales / v_cnt_rivales ELSE 0 END;

    v_diferencia := v_media_rivales - v_nivel_previo;
    v_factor_nivel := 1.0;
    IF v_ha_ganado THEN
      IF v_diferencia >= 5000 THEN
        v_factor_nivel := 1.6;
      ELSIF v_diferencia >= 2500 THEN
        v_factor_nivel := 1.4;
      ELSIF v_diferencia >= 1000 THEN
        v_factor_nivel := 1.2;
      END IF;
    ELSE
      IF v_diferencia <= -5000 THEN
        v_factor_nivel := 1.6;
      ELSIF v_diferencia <= -2500 THEN
        v_factor_nivel := 1.4;
      ELSIF v_diferencia <= -1000 THEN
        v_factor_nivel := 1.2;
      END IF;
    END IF;

    IF v_parejas[v_idx] = 1 THEN
      v_diff_sets := CASE WHEN v_ha_ganado THEN v_diff_p1 ELSE -v_diff_p1 END;
    ELSE
      v_diff_sets := CASE WHEN v_ha_ganado THEN -v_diff_p1 ELSE v_diff_p1 END;
    END IF;

    v_factor_sets := LEAST(1.0 + (ABS(v_diff_sets) / 2.0) * 0.1, 2.0);
    v_ajuste := (100.0 * v_factor_actividad + 100.0 * v_factor_nivel + 100.0 * v_factor_sets) / 3.0;
    IF NOT v_ha_ganado THEN
      v_ajuste := -v_ajuste;
    END IF;

    v_nuevo_nivel := GREATEST(200, LEAST(9800, ROUND(v_nivel_previo + v_ajuste)::integer));

    UPDATE public.profiles
    SET level = v_nuevo_nivel
    WHERE id = v_player_id;
  END LOOP;

  RETURN v_updated;
END;
$$;

GRANT EXECUTE ON FUNCTION public.confirmar_resultado_partido(uuid) TO authenticated;

-- 5. Trigger de integridad para impedir mutación de columnas ajenas durante el flujo de resultados
CREATE OR REPLACE FUNCTION public.guard_partidos_result_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'No se puede modificar created_by' USING ERRCODE = '42501';
  END IF;

  IF OLD.resultado_estado IS NOT NULL AND (
    NEW.pareja1_jugador1 IS DISTINCT FROM OLD.pareja1_jugador1 OR
    NEW.pareja1_jugador2 IS DISTINCT FROM OLD.pareja1_jugador2 OR
    NEW.pareja2_jugador1 IS DISTINCT FROM OLD.pareja2_jugador1 OR
    NEW.pareja2_jugador2 IS DISTINCT FROM OLD.pareja2_jugador2
  ) THEN
    RAISE EXCEPTION 'No se pueden modificar los jugadores con un resultado en curso' USING ERRCODE = '42501';
  END IF;

  IF NEW.resultado_estado = 'rechazado' AND NEW.resultado_texto IS DISTINCT FROM OLD.resultado_texto THEN
    RAISE EXCEPTION 'No se puede alterar resultado_texto al rechazar' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_partidos_result_update ON public.partidos;
CREATE TRIGGER trg_guard_partidos_result_update
  BEFORE UPDATE ON public.partidos
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_partidos_result_update();
