-- Fase 1.1: Core de Torneos y Competiciones (tablas + RLS)

-- 1. Tabla de torneos
CREATE TABLE IF NOT EXISTS public.torneos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL,
  nombre text NOT NULL,
  categoria text NOT NULL DEFAULT 'general',
  formato text NOT NULL DEFAULT 'eliminacion_directa',
  fecha_inicio timestamptz NOT NULL,
  fecha_fin timestamptz,
  max_parejas integer NOT NULL CHECK (max_parejas >= 2),
  estado text NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto', 'en_curso', 'finalizado', 'cancelado')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Tabla de parejas inscritas en torneos
CREATE TABLE IF NOT EXISTS public.torneo_parejas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  torneo_id uuid NOT NULL REFERENCES public.torneos(id) ON DELETE CASCADE,
  jugador1_id uuid NOT NULL,
  jugador2_id uuid,
  nombre_pareja text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (torneo_id, jugador1_id),
  UNIQUE (torneo_id, nombre_pareja)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_torneo_parejas_jugador2_unique
  ON public.torneo_parejas (torneo_id, jugador2_id)
  WHERE jugador2_id IS NOT NULL;

-- 3. Tabla de partidos de cuadro de torneo
CREATE TABLE IF NOT EXISTS public.torneo_partidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  torneo_id uuid NOT NULL REFERENCES public.torneos(id) ON DELETE CASCADE,
  ronda integer NOT NULL CHECK (ronda >= 1),
  orden integer NOT NULL CHECK (orden >= 1),
  pareja1_id uuid REFERENCES public.torneo_parejas(id) ON DELETE SET NULL,
  pareja2_id uuid REFERENCES public.torneo_parejas(id) ON DELETE SET NULL,
  ganador_id uuid REFERENCES public.torneo_parejas(id) ON DELETE SET NULL,
  marcador text,
  estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'en_curso', 'finalizado')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (torneo_id, ronda, orden)
);

-- Índices de consulta frecuente
CREATE INDEX IF NOT EXISTS idx_torneos_club_id ON public.torneos (club_id);
CREATE INDEX IF NOT EXISTS idx_torneos_estado ON public.torneos (estado);
CREATE INDEX IF NOT EXISTS idx_torneo_parejas_torneo_id ON public.torneo_parejas (torneo_id);
CREATE INDEX IF NOT EXISTS idx_torneo_partidos_torneo_ronda ON public.torneo_partidos (torneo_id, ronda, orden);

-- 4. Habilitar Row Level Security (RLS)
ALTER TABLE public.torneos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.torneo_parejas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.torneo_partidos ENABLE ROW LEVEL SECURITY;

-- Políticas RLS: torneos
DROP POLICY IF EXISTS "torneos_select_authenticated" ON public.torneos;
CREATE POLICY "torneos_select_authenticated"
  ON public.torneos
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "torneos_insert_club" ON public.torneos;
CREATE POLICY "torneos_insert_club"
  ON public.torneos
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = club_id);

DROP POLICY IF EXISTS "torneos_update_club" ON public.torneos;
CREATE POLICY "torneos_update_club"
  ON public.torneos
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = club_id)
  WITH CHECK (auth.uid() = club_id);

DROP POLICY IF EXISTS "torneos_delete_club" ON public.torneos;
CREATE POLICY "torneos_delete_club"
  ON public.torneos
  FOR DELETE
  TO authenticated
  USING (auth.uid() = club_id);

-- Políticas RLS: torneo_parejas
DROP POLICY IF EXISTS "torneo_parejas_select_authenticated" ON public.torneo_parejas;
CREATE POLICY "torneo_parejas_select_authenticated"
  ON public.torneo_parejas
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "torneo_parejas_insert_abierto" ON public.torneo_parejas;
CREATE POLICY "torneo_parejas_insert_abierto"
  ON public.torneo_parejas
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      auth.uid() = jugador1_id
      OR auth.uid() = jugador2_id
      OR EXISTS (
        SELECT 1 FROM public.torneos t
        WHERE t.id = torneo_id AND t.club_id = auth.uid()
      )
    )
    AND EXISTS (
      SELECT 1 FROM public.torneos t
      WHERE t.id = torneo_id AND t.estado = 'abierto'
    )
  );

DROP POLICY IF EXISTS "torneo_parejas_delete_abierto" ON public.torneo_parejas;
CREATE POLICY "torneo_parejas_delete_abierto"
  ON public.torneo_parejas
  FOR DELETE
  TO authenticated
  USING (
    (
      auth.uid() = jugador1_id
      OR auth.uid() = jugador2_id
      OR EXISTS (
        SELECT 1 FROM public.torneos t
        WHERE t.id = torneo_id AND t.club_id = auth.uid()
      )
    )
    AND EXISTS (
      SELECT 1 FROM public.torneos t
      WHERE t.id = torneo_id AND t.estado = 'abierto'
    )
  );

-- Políticas RLS: torneo_partidos
DROP POLICY IF EXISTS "torneo_partidos_select_authenticated" ON public.torneo_partidos;
CREATE POLICY "torneo_partidos_select_authenticated"
  ON public.torneo_partidos
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "torneo_partidos_insert_club" ON public.torneo_partidos;
CREATE POLICY "torneo_partidos_insert_club"
  ON public.torneo_partidos
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.torneos t
      WHERE t.id = torneo_id AND t.club_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "torneo_partidos_update_club" ON public.torneo_partidos;
CREATE POLICY "torneo_partidos_update_club"
  ON public.torneo_partidos
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.torneos t
      WHERE t.id = torneo_id AND t.club_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.torneos t
      WHERE t.id = torneo_id AND t.club_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "torneo_partidos_delete_club" ON public.torneo_partidos;
CREATE POLICY "torneo_partidos_delete_club"
  ON public.torneo_partidos
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.torneos t
      WHERE t.id = torneo_id AND t.club_id = auth.uid()
    )
  );
