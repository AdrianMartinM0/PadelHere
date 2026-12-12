-- Fase 2.x: Núcleo RBAC (roles granulares, helpers SQL, auditoría y RLS)

-- 1. Tipo enum de rol granular (idempotente)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('superadmin', 'club_admin', 'player');
  END IF;
END
$$;

-- 2. Columna role en public.profiles si la tabla existe (compatibilidad hacia atrás con is_club / user_type)
DO $$
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL THEN
    ALTER TABLE public.profiles
      ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'player'
      CHECK (role IN ('superadmin', 'club_admin', 'player'));

    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'is_club'
    ) THEN
      UPDATE public.profiles
      SET role = 'club_admin'
      WHERE is_club = true AND role = 'player';
    END IF;

    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'user_type'
    ) THEN
      UPDATE public.profiles
      SET role = 'club_admin'
      WHERE user_type = 'club' AND role = 'player';
    END IF;
  END IF;
END
$$;

-- 3. Tabla de roles de usuario y tabla de auditoría RBAC
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id uuid PRIMARY KEY,
  role text NOT NULL DEFAULT 'player' CHECK (role IN ('superadmin', 'club_admin', 'player')),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.rbac_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL,
  target_user_id uuid NOT NULL,
  previous_role text,
  new_role text NOT NULL CHECK (new_role IN ('superadmin', 'club_admin', 'player')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_roles_role ON public.user_roles (role);
CREATE INDEX IF NOT EXISTS idx_rbac_audit_logs_target ON public.rbac_audit_logs (target_user_id, created_at DESC);

-- 4. Funciones helper SQL (SECURITY DEFINER, STABLE)
CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid uuid;
  v_role text;
  v_app_meta jsonb;
  v_user_meta jsonb;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT ur.role INTO v_role
  FROM public.user_roles ur
  WHERE ur.user_id = v_uid;

  IF v_role IN ('superadmin', 'club_admin', 'player') THEN
    RETURN v_role;
  END IF;

  SELECT u.raw_app_meta_data, u.raw_user_meta_data
  INTO v_app_meta, v_user_meta
  FROM auth.users u
  WHERE u.id = v_uid;

  v_role := COALESCE(v_app_meta->>'role', v_user_meta->>'role');
  IF v_role IN ('superadmin', 'club_admin', 'player') THEN
    RETURN v_role;
  END IF;

  -- Compatibilidad legacy: is_club / user_type = 'club' -> club_admin
  IF COALESCE((v_user_meta->>'is_club')::boolean, false) = true
     OR v_user_meta->>'user_type' = 'club' THEN
    RETURN 'club_admin';
  END IF;

  RETURN 'player';
END;
$$;

CREATE OR REPLACE FUNCTION public.has_role(required_role text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_app_role() = required_role;
$$;

CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_app_role() = 'superadmin';
$$;

CREATE OR REPLACE FUNCTION public.is_club_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_app_role() IN ('club_admin', 'superadmin');
$$;

CREATE OR REPLACE FUNCTION public.assign_user_role(target_user_id uuid, new_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid;
  v_prev_role text;
BEGIN
  v_actor := auth.uid();
  IF v_actor IS NULL OR NOT public.is_superadmin() THEN
    RAISE EXCEPTION 'Solo un superadmin puede asignar roles';
  END IF;

  IF new_role NOT IN ('superadmin', 'club_admin', 'player') THEN
    RAISE EXCEPTION 'Rol inválido: %', new_role;
  END IF;

  SELECT role INTO v_prev_role
  FROM public.user_roles
  WHERE user_id = target_user_id;

  INSERT INTO public.user_roles (user_id, role, updated_by, updated_at)
  VALUES (target_user_id, new_role, v_actor, now())
  ON CONFLICT (user_id) DO UPDATE
  SET role = EXCLUDED.role,
      updated_by = EXCLUDED.updated_by,
      updated_at = EXCLUDED.updated_at;

  INSERT INTO public.rbac_audit_logs (actor_id, target_user_id, previous_role, new_role)
  VALUES (v_actor, target_user_id, v_prev_role, new_role);
END;
$$;

-- 5. Habilitar RLS y políticas idempotentes
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rbac_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_roles_select_own_or_superadmin" ON public.user_roles;
CREATE POLICY "user_roles_select_own_or_superadmin"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_superadmin());

DROP POLICY IF EXISTS "user_roles_insert_superadmin" ON public.user_roles;
CREATE POLICY "user_roles_insert_superadmin"
  ON public.user_roles
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_superadmin());

DROP POLICY IF EXISTS "user_roles_update_superadmin" ON public.user_roles;
CREATE POLICY "user_roles_update_superadmin"
  ON public.user_roles
  FOR UPDATE
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

DROP POLICY IF EXISTS "user_roles_delete_superadmin" ON public.user_roles;
CREATE POLICY "user_roles_delete_superadmin"
  ON public.user_roles
  FOR DELETE
  TO authenticated
  USING (public.is_superadmin());

DROP POLICY IF EXISTS "rbac_audit_logs_select_superadmin" ON public.rbac_audit_logs;
CREATE POLICY "rbac_audit_logs_select_superadmin"
  ON public.rbac_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_superadmin());

DROP POLICY IF EXISTS "rbac_audit_logs_insert_superadmin" ON public.rbac_audit_logs;
CREATE POLICY "rbac_audit_logs_insert_superadmin"
  ON public.rbac_audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_superadmin() AND auth.uid() = actor_id);

-- Políticas de superadmin sobre torneos si la tabla existe
DO $$
BEGIN
  IF to_regclass('public.torneos') IS NOT NULL THEN
    DROP POLICY IF EXISTS "torneos_superadmin_all" ON public.torneos;
    CREATE POLICY "torneos_superadmin_all"
      ON public.torneos
      FOR ALL
      TO authenticated
      USING (public.is_superadmin())
      WITH CHECK (public.is_superadmin());
  END IF;
END
$$;
