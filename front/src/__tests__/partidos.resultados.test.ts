import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { partidosService, type PartidoRecord } from '../supabase/partidos.service';
import { apiClient } from '../api/apiClient';
import { supabase } from '../supabase/client';

vi.mock('../supabase/client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

const basePartidoCompleto: PartidoRecord = {
  id: 'partido-1',
  localizacion: 'Club Central',
  fecha: '2026-12-01',
  hora: '18:00',
  created_by: 'u1',
  pareja1_jugador1: 'u1',
  pareja1_jugador2: 'u2',
  pareja2_jugador1: 'u3',
  pareja2_jugador2: 'u4',
  resultado_texto: null,
  resultado_estado: null,
  resultado_propuesto_por: null,
  resultado_confirmado: false,
  resultado_confirmado_por: null,
  resultado_rechazado_por: null,
  resultado_fecha_propuesta: null,
  resultado_fecha_confirmacion: null,
  resultado_fecha_rechazo: null,
};

function mockSelectSingle(record: PartidoRecord | null, error: Error | null = null) {
  const single = vi.fn().mockResolvedValue({ data: record, error });
  const eq = vi.fn().mockReturnValue({ single });
  const select = vi.fn().mockReturnValue({ eq });
  return { select, eq, single };
}

describe('CORE-001: Resultados de partido (partidosService + apiClient)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('permite proponer resultado válido en partido completo por un participante', async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: 'u1' } as never },
      error: null,
    });

    const selectChain = mockSelectSingle(basePartidoCompleto);
    const updatedPartido: PartidoRecord = {
      ...basePartidoCompleto,
      resultado_texto: '6-4 6-3',
      resultado_propuesto_por: 'u1',
      resultado_estado: 'pendiente_confirmacion',
      resultado_fecha_propuesta: '2026-12-09T10:00:00.000Z',
    };
    const updateSingle = vi.fn().mockResolvedValue({ data: updatedPartido, error: null });
    const updateSelect = vi.fn().mockReturnValue({ single: updateSingle });
    const updateOr = vi.fn().mockReturnValue({ select: updateSelect });
    const updateEq = vi.fn().mockReturnValue({ or: updateOr });
    const update = vi.fn().mockReturnValue({ eq: updateEq });

    vi.mocked(supabase.from).mockReturnValue({
      select: selectChain.select,
      update,
    } as never);

    const res = await partidosService.proponerResultado('partido-1', '6-4 6-3');

    expect(res.resultado_estado).toBe('pendiente_confirmacion');
    expect(res.resultado_texto).toBe('6-4 6-3');
    expect(res.resultado_propuesto_por).toBe('u1');
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        resultado_texto: '6-4 6-3',
        resultado_propuesto_por: 'u1',
        resultado_estado: 'pendiente_confirmacion',
      })
    );
  });

  it('bloquea proponer resultado si el partido está incompleto', async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: 'u1' } as never },
      error: null,
    });

    const incompleto: PartidoRecord = { ...basePartidoCompleto, pareja2_jugador2: null };
    const selectChain = mockSelectSingle(incompleto);
    const update = vi.fn();

    vi.mocked(supabase.from).mockReturnValue({
      select: selectChain.select,
      update,
    } as never);

    await expect(partidosService.proponerResultado('partido-1', '6-4 6-3')).rejects.toThrow(
      /Partido incompleto/i
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('permite confirmar resultado en pendiente_confirmacion por la pareja contraria invocando RPC', async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: 'u3' } as never },
      error: null,
    });

    const pendiente: PartidoRecord = {
      ...basePartidoCompleto,
      resultado_texto: '6-4 6-3',
      resultado_estado: 'pendiente_confirmacion',
      resultado_propuesto_por: 'u1',
    };
    const selectChain = mockSelectSingle(pendiente);
    vi.mocked(supabase.from).mockReturnValue({ select: selectChain.select } as never);

    const confirmado: PartidoRecord = {
      ...pendiente,
      resultado_estado: 'confirmado',
      resultado_confirmado: true,
      resultado_confirmado_por: 'u3',
      resultado_fecha_confirmacion: '2026-12-09T10:05:00.000Z',
    };
    vi.mocked(supabase.rpc).mockResolvedValue({ data: confirmado, error: null } as never);

    const res = await partidosService.confirmarResultado('partido-1');

    expect(supabase.rpc).toHaveBeenCalledWith('confirmar_resultado_partido', {
      p_partido_id: 'partido-1',
    });
    expect(res.resultado_estado).toBe('confirmado');
    expect(res.resultado_confirmado).toBe(true);
    expect(res.resultado_confirmado_por).toBe('u3');
  });

  it('rechaza confirmar o rechazar si el usuario pertenece a la misma pareja que propuso', async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: 'u2' } as never },
      error: null,
    });

    const pendiente: PartidoRecord = {
      ...basePartidoCompleto,
      resultado_texto: '6-4 6-3',
      resultado_estado: 'pendiente_confirmacion',
      resultado_propuesto_por: 'u1',
    };
    const selectChain = mockSelectSingle(pendiente);
    const update = vi.fn();
    vi.mocked(supabase.from).mockReturnValue({ select: selectChain.select, update } as never);

    await expect(partidosService.confirmarResultado('partido-1')).rejects.toThrow(
      /pareja contraria/i
    );
    await expect(partidosService.rechazarResultado('partido-1')).rejects.toThrow(
      /pareja contraria/i
    );
    expect(supabase.rpc).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('permite rechazar resultado en pendiente_confirmacion por la pareja contraria', async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: 'u4' } as never },
      error: null,
    });

    const pendiente: PartidoRecord = {
      ...basePartidoCompleto,
      resultado_texto: '6-4 6-3',
      resultado_estado: 'pendiente_confirmacion',
      resultado_propuesto_por: 'u1',
    };
    const selectChain = mockSelectSingle(pendiente);
    const rechazado: PartidoRecord = {
      ...pendiente,
      resultado_estado: 'rechazado',
      resultado_confirmado: false,
      resultado_rechazado_por: 'u4',
      resultado_fecha_rechazo: '2026-12-09T10:06:00.000Z',
    };
    const updateSingle = vi.fn().mockResolvedValue({ data: rechazado, error: null });
    const updateSelect = vi.fn().mockReturnValue({ single: updateSingle });
    const eqEstado = vi.fn().mockReturnValue({ select: updateSelect });
    const eqId = vi.fn().mockReturnValue({ eq: eqEstado });
    const update = vi.fn().mockReturnValue({ eq: eqId });

    vi.mocked(supabase.from).mockReturnValue({
      select: selectChain.select,
      update,
    } as never);

    const res = await partidosService.rechazarResultado('partido-1');

    expect(res.resultado_estado).toBe('rechazado');
    expect(res.resultado_confirmado).toBe(false);
    expect(res.resultado_rechazado_por).toBe('u4');
  });

  it('bloquea confirmar o rechazar fuera de estado pendiente_confirmacion', async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: 'u3' } as never },
      error: null,
    });

    const confirmado: PartidoRecord = {
      ...basePartidoCompleto,
      resultado_texto: '6-4 6-3',
      resultado_estado: 'confirmado',
      resultado_propuesto_por: 'u1',
      resultado_confirmado: true,
    };
    const selectChain = mockSelectSingle(confirmado);
    vi.mocked(supabase.from).mockReturnValue({ select: selectChain.select } as never);

    await expect(partidosService.confirmarResultado('partido-1')).rejects.toThrow(
      /pendiente de confirmación/i
    );
    await expect(partidosService.rechazarResultado('partido-1')).rejects.toThrow(
      /pendiente de confirmación/i
    );
  });

  it('apiClient enruta mis-partidos y acciones kebab-case sin stubs silenciosos', async () => {
    const spyMisPartidos = vi
      .spyOn(partidosService, 'getMisPartidos')
      .mockResolvedValue([basePartidoCompleto]);
    const spyProponer = vi
      .spyOn(partidosService, 'proponerResultado')
      .mockResolvedValue({ ...basePartidoCompleto, resultado_estado: 'pendiente_confirmacion' });
    const spyConfirmar = vi
      .spyOn(partidosService, 'confirmarResultado')
      .mockResolvedValue({ ...basePartidoCompleto, resultado_estado: 'confirmado' });
    const spyRechazar = vi
      .spyOn(partidosService, 'rechazarResultado')
      .mockResolvedValue({ ...basePartidoCompleto, resultado_estado: 'rechazado' });

    const mis = await apiClient.request<PartidoRecord[]>('/partido/usuario/u1/mis-partidos');
    expect(spyMisPartidos).toHaveBeenCalledWith('u1');
    expect(mis).toHaveLength(1);

    await apiClient.request('/partido/partido-1/proponer-resultado?propuesto_por=u1', {
      method: 'POST',
      body: JSON.stringify('6-4 6-3'),
    });
    expect(spyProponer).toHaveBeenCalledWith('partido-1', '6-4 6-3');

    await apiClient.request('/partido/partido-1/confirmar-resultado?user_id=u3', {
      method: 'POST',
    });
    expect(spyConfirmar).toHaveBeenCalledWith('partido-1');

    await apiClient.request('/partido/partido-1/rechazar-resultado?user_id=u3', {
      method: 'POST',
    });
    expect(spyRechazar).toHaveBeenCalledWith('partido-1');

    spyConfirmar.mockRejectedValueOnce(new Error('403 pareja contraria'));
    await expect(
      apiClient.request('/partido/partido-1/confirmar-resultado?user_id=u2', { method: 'POST' })
    ).rejects.toThrow(/403/);

    await expect(
      apiClient.request('/partido/partido-1/proponer-resultado', {
        method: 'POST',
        body: '{malformed',
      })
    ).rejects.toThrow(/Cuerpo de resultado inválido/);

    await apiClient.request('/partido/usuario/undefined/mis-partidos');
    expect(spyMisPartidos).toHaveBeenLastCalledWith(undefined);
  });

  it('valida formato de resultado, participante, estado y re-proposición tras rechazo', async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: 'u1' } as never },
      error: null,
    });

    await expect(partidosService.proponerResultado('partido-1', '   ')).rejects.toThrow(/inválido/i);
    await expect(partidosService.proponerResultado('partido-1', '6-4 4-6')).rejects.toThrow(/inválido/i);

    const noParticipante: PartidoRecord = { ...basePartidoCompleto, pareja1_jugador1: 'otro' };
    vi.mocked(supabase.from).mockReturnValue({
      select: mockSelectSingle(noParticipante).select,
    } as never);
    await expect(partidosService.proponerResultado('partido-1', '6-4 6-3')).rejects.toThrow(
      /participante/i
    );

    const yaPendiente: PartidoRecord = {
      ...basePartidoCompleto,
      resultado_estado: 'pendiente_confirmacion',
    };
    vi.mocked(supabase.from).mockReturnValue({
      select: mockSelectSingle(yaPendiente).select,
    } as never);
    await expect(partidosService.proponerResultado('partido-1', '6-4 6-3')).rejects.toThrow(
      /estado actual/i
    );

    const rechazado: PartidoRecord = {
      ...basePartidoCompleto,
      resultado_estado: 'rechazado',
    };
    const repropuesto: PartidoRecord = {
      ...rechazado,
      resultado_texto: '6-2 6-4',
      resultado_estado: 'pendiente_confirmacion',
      resultado_propuesto_por: 'u1',
    };
    const updateSingle = vi.fn().mockResolvedValue({ data: repropuesto, error: null });
    const updateSelect = vi.fn().mockReturnValue({ single: updateSingle });
    const updateOr = vi.fn().mockReturnValue({ select: updateSelect });
    const updateEq = vi.fn().mockReturnValue({ or: updateOr });
    const update = vi.fn().mockReturnValue({ eq: updateEq });
    vi.mocked(supabase.from).mockReturnValue({
      select: mockSelectSingle(rechazado).select,
      update,
    } as never);

    const res = await partidosService.proponerResultado('partido-1', '6-2 6-4');
    expect(res.resultado_estado).toBe('pendiente_confirmacion');
    expect(res.resultado_texto).toBe('6-2 6-4');
  });

  it('getMisPartidos consulta partidos del usuario ordenados por fecha', async () => {
    const order = vi.fn().mockResolvedValue({ data: [basePartidoCompleto], error: null });
    const or = vi.fn().mockReturnValue({ order });
    const select = vi.fn().mockReturnValue({ or });
    vi.mocked(supabase.from).mockReturnValue({ select } as never);

    const res = await partidosService.getMisPartidos('u1');
    expect(res).toHaveLength(1);
    expect(or).toHaveBeenCalledWith(expect.stringContaining('pareja1_jugador1.eq.u1'));
    expect(order).toHaveBeenCalledWith('fecha', { ascending: true });
  });
});
