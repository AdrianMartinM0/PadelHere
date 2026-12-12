-- Fase Estadísticas: RPCs de métricas del club en Supabase Free Tier (SECURITY INVOKER)

-- 1. Ocupación por pista en un rango de fechas
CREATE OR REPLACE FUNCTION public.get_club_ocupacion_pistas(
  p_club_id uuid,
  p_fecha_inicio date,
  p_fecha_fin date
)
RETURNS TABLE (
  pista_id text,
  nombre_pista text,
  total_reservas bigint,
  porcentaje_ocupacion numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    r.pista_id::text AS pista_id,
    COALESCE(MAX(r.pista_nombre), r.pista_id::text) AS nombre_pista,
    COALESCE(COUNT(*), 0)::bigint AS total_reservas,
    ROUND(
      COALESCE(
        (COUNT(*)::numeric * 100.0) / NULLIF(SUM(COUNT(*)) OVER (), 0),
        0
      ),
      2
    ) AS porcentaje_ocupacion
  FROM public.reservas r
  WHERE r.club_id::text = p_club_id::text
    AND r.estado = 'confirmada'
    AND r.fecha::date BETWEEN p_fecha_inicio AND p_fecha_fin
  GROUP BY r.pista_id
  ORDER BY total_reservas DESC, nombre_pista ASC;
$$;

-- 2. Distribución de reservas por franja horaria en un rango de fechas
CREATE OR REPLACE FUNCTION public.get_club_franjas_horarias(
  p_club_id uuid,
  p_fecha_inicio date,
  p_fecha_fin date
)
RETURNS TABLE (
  franja_hora text,
  total_reservas bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    SUBSTRING(r.hora_inicio::text FROM 1 FOR 5) AS franja_hora,
    COALESCE(COUNT(*), 0)::bigint AS total_reservas
  FROM public.reservas r
  WHERE r.club_id::text = p_club_id::text
    AND r.estado = 'confirmada'
    AND r.fecha::date BETWEEN p_fecha_inicio AND p_fecha_fin
  GROUP BY SUBSTRING(r.hora_inicio::text FROM 1 FOR 5)
  ORDER BY franja_hora ASC;
$$;

-- 3. Resumen de ingresos y ticket medio en un rango de fechas
CREATE OR REPLACE FUNCTION public.get_club_ingresos_resumen(
  p_club_id uuid,
  p_fecha_inicio date,
  p_fecha_fin date
)
RETURNS TABLE (
  total_ingresos numeric,
  total_reservas bigint,
  ticket_medio numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    ROUND(
      COALESCE(
        SUM(
          COALESCE(
            NULLIF(
              COALESCE(
                to_jsonb(r)->>'precio',
                to_jsonb(r)->>'precio_total',
                to_jsonb(r)->>'importe'
              ),
              ''
            )::numeric,
            0
          )
        ),
        0
      ),
      2
    ) AS total_ingresos,
    COALESCE(COUNT(*), 0)::bigint AS total_reservas,
    ROUND(
      COALESCE(
        SUM(
          COALESCE(
            NULLIF(
              COALESCE(
                to_jsonb(r)->>'precio',
                to_jsonb(r)->>'precio_total',
                to_jsonb(r)->>'importe'
              ),
              ''
            )::numeric,
            0
          )
        ) / NULLIF(COUNT(*), 0),
        0
      ),
      2
    ) AS ticket_medio
  FROM public.reservas r
  WHERE r.club_id::text = p_club_id::text
    AND r.estado = 'confirmada'
    AND r.fecha::date BETWEEN p_fecha_inicio AND p_fecha_fin;
$$;

-- Permisos idempotentes para usuarios autenticados
GRANT EXECUTE ON FUNCTION public.get_club_ocupacion_pistas(uuid, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_club_franjas_horarias(uuid, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_club_ingresos_resumen(uuid, date, date) TO authenticated;
