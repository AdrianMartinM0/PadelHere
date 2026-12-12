import { supabase } from './client';

export type AppRole = 'superadmin' | 'club_admin' | 'player';

export type Permission =
  | 'rbac:manage'
  | 'clubs:manage_all'
  | 'clubs:manage_own'
  | 'torneos:create'
  | 'torneos:manage_own'
  | 'torneos:inscribir'
  | 'reservas:manage_own'
  | 'partidos:play'
  | 'profile:manage_own';

export const ROLE_PERMISSIONS: Readonly<Record<AppRole, readonly Permission[]>> = {
  superadmin: [
    'rbac:manage',
    'clubs:manage_all',
    'clubs:manage_own',
    'torneos:create',
    'torneos:manage_own',
    'torneos:inscribir',
    'reservas:manage_own',
    'partidos:play',
    'profile:manage_own',
  ],
  club_admin: [
    'clubs:manage_own',
    'torneos:create',
    'torneos:manage_own',
    'torneos:inscribir',
    'reservas:manage_own',
    'partidos:play',
    'profile:manage_own',
  ],
  player: [
    'torneos:inscribir',
    'reservas:manage_own',
    'partidos:play',
    'profile:manage_own',
  ],
};

export interface LegacyRoleInput {
  role?: unknown;
  is_club?: unknown;
  user_type?: unknown;
}

export function isAppRole(value: unknown): value is AppRole {
  return value === 'superadmin' || value === 'club_admin' || value === 'player';
}

export function resolveLegacyRole(input: LegacyRoleInput | null | undefined): AppRole {
  if (isAppRole(input?.role)) {
    return input.role;
  }
  if (input?.is_club === true || input?.user_type === 'club') {
    return 'club_admin';
  }
  return 'player';
}

export function hasPermission(
  role: AppRole | null | undefined,
  permission: Permission
): boolean {
  if (!role || !isAppRole(role)) {
    return false;
  }
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function canAccessRoute(
  role: AppRole | null | undefined,
  allowedRoles: readonly AppRole[]
): boolean {
  if (!role || !isAppRole(role)) {
    return false;
  }
  return allowedRoles.includes(role);
}

export async function getCurrentUserRole(): Promise<AppRole | null> {
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    throw new Error(error.message);
  }

  const user = data.user;
  if (!user) {
    return null;
  }

  if (typeof supabase.rpc === 'function') {
    const { data: rpcRole, error: rpcError } = await supabase.rpc('current_app_role');
    if (!rpcError && isAppRole(rpcRole)) {
      return rpcRole;
    }
  }

  const appMeta = (user.app_metadata ?? {}) as Record<string, unknown>;
  const userMeta = (user.user_metadata ?? {}) as Record<string, unknown>;

  return resolveLegacyRole({
    role: appMeta.role ?? userMeta.role,
    is_club: userMeta.is_club,
    user_type: userMeta.user_type,
  });
}

export async function assignRole(userId: string, role: AppRole): Promise<void> {
  if (!userId.trim()) {
    throw new Error('El userId es obligatorio');
  }
  if (!isAppRole(role)) {
    throw new Error('Rol inválido');
  }

  const { error } = await supabase.rpc('assign_user_role', {
    target_user_id: userId.trim(),
    new_role: role,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export const rbacService = {
  ROLE_PERMISSIONS,
  isAppRole,
  resolveLegacyRole,
  hasPermission,
  canAccessRoute,
  getCurrentUserRole,
  assignRole,
};
