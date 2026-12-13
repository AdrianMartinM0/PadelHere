import { describe, it, expect, vi, beforeEach } from 'vitest';
import { partidosService } from '../supabase/partidos.service';
import { supabase } from '../supabase/client';

vi.mock('../supabase/client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
  },
}));

describe('partidosService.joinSlot', () => {
  const userId = 'user-123';
  const otherUserId = 'user-999';
  const partidoId = 'partido-1';

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: userId } },
      error: null,
    } as never);
  });

  function mockSupabasePartido(currentRow: Record<string, string | null>) {
    const selectSingle = vi.fn().mockResolvedValue({ data: currentRow, error: null });
    const selectEq = vi.fn().mockReturnValue({ single: selectSingle });
    const selectFn = vi.fn().mockReturnValue({ eq: selectEq });

    const updateSingle = vi.fn().mockResolvedValue({ data: { id: partidoId }, error: null });
    const updateSelect = vi.fn().mockReturnValue({ single: updateSingle });
    const updateEq = vi.fn().mockReturnValue({ select: updateSelect });
    const updateFn = vi.fn().mockReturnValue({ eq: updateEq });

    vi.mocked(supabase.from).mockReturnValue({
      select: selectFn,
      update: updateFn,
    } as never);

    return { updateFn };
  }

  it('ocupa solo el hueco elegido cuando el usuario no estaba en el partido', async () => {
    const { updateFn } = mockSupabasePartido({
      id: partidoId,
      pareja1_jugador1: null,
      pareja1_jugador2: null,
      pareja2_jugador1: null,
      pareja2_jugador2: null,
    });

    await partidosService.joinSlot(partidoId, 'pareja1_jugador1');

    expect(updateFn).toHaveBeenCalledWith({
      pareja1_jugador1: userId,
    });
  });

  it('mueve al usuario de pareja1_jugador1 a pareja2_jugador2 limpiando el hueco anterior', async () => {
    const { updateFn } = mockSupabasePartido({
      id: partidoId,
      pareja1_jugador1: userId,
      pareja1_jugador2: null,
      pareja2_jugador1: null,
      pareja2_jugador2: null,
    });

    await partidosService.joinSlot(partidoId, 'pareja2_jugador2');

    expect(updateFn).toHaveBeenCalledWith({
      pareja1_jugador1: null,
      pareja2_jugador2: userId,
    });
  });

  it('sanea duplicados previos dejando los anteriores en null', async () => {
    const { updateFn } = mockSupabasePartido({
      id: partidoId,
      pareja1_jugador1: userId,
      pareja1_jugador2: userId,
      pareja2_jugador1: null,
      pareja2_jugador2: null,
    });

    await partidosService.joinSlot(partidoId, 'pareja2_jugador1');

    expect(updateFn).toHaveBeenCalledWith({
      pareja1_jugador1: null,
      pareja1_jugador2: null,
      pareja2_jugador1: userId,
    });
  });

  it('rechaza con error sin llamar a update si el hueco está ocupado por otro usuario', async () => {
    const { updateFn } = mockSupabasePartido({
      id: partidoId,
      pareja1_jugador1: otherUserId,
      pareja1_jugador2: null,
      pareja2_jugador1: null,
      pareja2_jugador2: null,
    });

    await expect(partidosService.joinSlot(partidoId, 'pareja1_jugador1')).rejects.toThrow(
      'Ese hueco ya está ocupado por otro jugador'
    );
    expect(updateFn).not.toHaveBeenCalled();
  });
});
