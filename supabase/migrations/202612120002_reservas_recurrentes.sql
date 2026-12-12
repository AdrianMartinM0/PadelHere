-- Fase 2.1: Reservas Recurrentes (tabla, índice de solapamiento y RLS)

CREATE TABLE IF NOT EXISTS public.reservas_recurrentes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL,
  pista_id text NOT NULL,
  usuario_id uuid NOT NULL,
  dia_semana smallint NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),
  hora_inicio time NOT NULL,
  hora_fin time NOT NULL,
  fecha_inicio date NOT NULL,
  fecha_fin date,
  excepciones date[] NOT NULL DEFAULT '{}',
  estado text NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'pausada', 'cancelada')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_reservas_recurrentes_horario CHECK (hora_fin > hora_inicio),
  CONSTRAINT chk_reservas_recurrentes_fechas CHECK (fecha_fin IS NULL OR fecha_fin >= fecha_inicio)
);

CREATE INDEX IF NOT EXISTS idx_reservas_recurrentes_solapamiento
  ON public.reservas_recurrentes (club_id, dia_semana, estado);

ALTER TABLE public.reservas_recurrentes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reservas_recurrentes_select_owner_or_club" ON public.reservas_recurrentes;
CREATE POLICY "reservas_recurrentes_select_owner_or_club"
  ON public.reservas_recurrentes
  FOR SELECT
  TO authenticated
  USING (auth.uid() = usuario_id OR auth.uid() = club_id);

DROP POLICY IF EXISTS "reservas_recurrentes_insert_owner_or_club" ON public.reservas_recurrentes;
CREATE POLICY "reservas_recurrentes_insert_owner_or_club"
  ON public.reservas_recurrentes
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = usuario_id OR auth.uid() = club_id);

DROP POLICY IF EXISTS "reservas_recurrentes_update_owner_or_club" ON public.reservas_recurrentes;
CREATE POLICY "reservas_recurrentes_update_owner_or_club"
  ON public.reservas_recurrentes
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = usuario_id OR auth.uid() = club_id)
  WITH CHECK (auth.uid() = usuario_id OR auth.uid() = club_id);

DROP POLICY IF EXISTS "reservas_recurrentes_delete_owner_or_club" ON public.reservas_recurrentes;
CREATE POLICY "reservas_recurrentes_delete_owner_or_club"
  ON public.reservas_recurrentes
  FOR DELETE
  TO authenticated
  USING (auth.uid() = usuario_id OR auth.uid() = club_id);
