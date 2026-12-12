import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getUserMock, rpcMock } = vi.hoisted(() => ({
  getUserMock: vi.fn(),
  rpcMock: vi.fn(),
}));

vi.mock('../supabase/client', () => ({
  supabase: {
    auth: {
      getUser: getUserMock,
    },
    rpc: rpcMock,
  },
}));

import {
  assignRole,
  canAccessRoute,
  getCurrentUserRole,
  hasPermission,
  rbacService,
  resolveLegacyRole,
} from '../supabase/rbac.service';

describe('rbac.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('valida permisos por rol con hasPermission', () => {
    expect(hasPermission('superadmin', 'rbac:manage')).toBe(true);
    expect(hasPermission('superadmin', 'clubs:manage_all')).toBe(true);
    expect(hasPermission('club_admin', 'torneos:create')).toBe(true);
    expect(hasPermission('club_admin', 'rbac:manage')).toBe(false);
    expect(hasPermission('player', 'torneos:inscribir')).toBe(true);
    expect(hasPermission('player', 'torneos:create')).toBe(false);
    expect(hasPermission(null, 'torneos:inscribir')).toBe(false);
    expect(hasPermission(undefined, 'profile:manage_own')).toBe(false);
  });

  it('valida acceso a rutas con canAccessRoute', () => {
    expect(canAccessRoute('superadmin', ['superadmin', 'club_admin'])).toBe(true);
    expect(canAccessRoute('club_admin', ['club_admin'])).toBe(true);
    expect(canAccessRoute('player', ['superadmin', 'club_admin'])).toBe(false);
    expect(canAccessRoute(null, ['player'])).toBe(false);
  });

  it('mantiene compatibilidad legacy con is_club y user_type', () => {
    expect(resolveLegacyRole({ role: 'superadmin', is_club: true })).toBe('superadmin');
    expect(resolveLegacyRole({ is_club: true })).toBe('club_admin');
    expect(resolveLegacyRole({ user_type: 'club' })).toBe('club_admin');
    expect(resolveLegacyRole({ role: null, is_club: false })).toBe('player');
    expect(resolveLegacyRole(undefined)).toBe('player');
  });

  it('getCurrentUserRole devuelve null si no hay usuario autenticado', async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });

    const role = await getCurrentUserRole();
    expect(role).toBeNull();
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it('getCurrentUserRole prioriza RPC current_app_role cuando es válido', async () => {
    getUserMock.mockResolvedValue({
      data: {
        user: {
          id: 'user-1',
          app_metadata: {},
          user_metadata: {},
        },
      },
      error: null,
    });
    rpcMock.mockResolvedValue({ data: 'superadmin', error: null });

    const role = await getCurrentUserRole();
    expect(role).toBe('superadmin');
    expect(rpcMock).toHaveBeenCalledWith('current_app_role');
  });

  it('getCurrentUserRole usa fallback legacy de user_metadata si RPC falla', async () => {
    getUserMock.mockResolvedValue({
      data: {
        user: {
          id: 'user-2',
          app_metadata: {},
          user_metadata: { is_club: true },
        },
      },
      error: null,
    });
    rpcMock.mockResolvedValue({ data: null, error: { message: 'rpc unavailable' } });

    const role = await getCurrentUserRole();
    expect(role).toBe('club_admin');
  });

  it('getCurrentUserRole lanza error si auth.getUser falla', async () => {
    getUserMock.mockResolvedValue({
      data: { user: null },
      error: { message: 'Auth error' },
    });

    await expect(getCurrentUserRole()).rejects.toThrow('Auth error');
  });

  it('assignRole invoca RPC assign_user_role y valida entrada', async () => {
    rpcMock.mockResolvedValue({ error: null });

    await rbacService.assignRole('user-3', 'club_admin');
    expect(rpcMock).toHaveBeenCalledWith('assign_user_role', {
      target_user_id: 'user-3',
      new_role: 'club_admin',
    });

    await expect(assignRole('   ', 'player')).rejects.toThrow('El userId es obligatorio');
  });

  it('assignRole propaga error de Supabase RPC', async () => {
    rpcMock.mockResolvedValue({ error: { message: 'Solo un superadmin puede asignar roles' } });

    await expect(assignRole('user-4', 'superadmin')).rejects.toThrow(
      'Solo un superadmin puede asignar roles'
    );
  });
});
