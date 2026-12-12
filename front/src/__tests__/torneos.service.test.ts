import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  torneosService,
  type TorneoParejaRecord,
  type TorneoPartidoRecord,
  type TorneoRecord,
} from '../supabase/torneos.service';
import { supabase } from '../supabase/client';

vi.mock('../supabase/client', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

const baseTorneo: TorneoRecord = {
  id: 'torneo-1',
  club_id: 'club-1',
  nombre: 'Open Primavera',
  categoria: 'general',
  formato: 'eliminacion_directa',
  fecha_inicio: '2026-12-20T10:00:00.000Z',
  fecha_fin: null,
  max_parejas: 4,
  estado: 'abierto',
  created_at: '2026-12-12T10:00:00.000Z',
};

const pareja1: TorneoParejaRecord = {
  id: 'pareja-1',
  torneo_id: 'torneo-1',
  jugador1_id: 'u1',
  jugador2_id: 'u2',
  nombre_pareja: 'Los Rápidos',
  created_at: '2026-12-12T10:01:00.000Z',
};

const pareja2: TorneoParejaRecord = {
  id: 'pareja-2',
  torneo_id: 'torneo-1',
  jugador1_id: 'u3',
  jugador2_id: 'u4',
  nombre_pareja: 'Los Invencibles',
  created_at: '2026-12-12T10:02:00.000Z',
};

const pareja3: TorneoParejaRecord = {
  id: 'pareja-3',
  torneo_id: 'torneo-1',
  jugador1_id: 'u5',
  jugador2_id: 'u6',
  nombre_pareja: 'Smash Total',
  created_at: '2026-12-12T10:03:00.000Z',
};

const basePartido: TorneoPartidoRecord = {
  id: 'tpartido-1',
  torneo_id: 'torneo-1',
  ronda: 1,
  orden: 1,
  pareja1_id: 'pareja-1',
  pareja2_id: 'pareja-2',
  ganador_id: null,
  marcador: null,
  estado: 'pendiente',
  created_at: '2026-12-12T10:05:00.000Z',
};

describe('Fase 1.1: torneosService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('crea un torneo válido en estado abierto', async () => {
    const single = vi.fn().mockResolvedValue({ data: baseTorneo, error: null });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });

    vi.mocked(supabase.from).mockReturnValue({ insert } as never);

    const res = await torneosService.crearTorneo({
      club_id: 'club-1',
      nombre: 'Open Primavera',
      fecha_inicio: '2026-12-20T10:00:00.000Z',
      max_parejas: 4,
    });

    expect(res.id).toBe('torneo-1');
    expect(res.estado).toBe('abierto');
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        club_id: 'club-1',
        nombre: 'Open Primavera',
        max_parejas: 4,
        estado: 'abierto',
      })
    );
  });

  it('rechaza crear torneo con max_parejas menor a 2', async () => {
    await expect(
      torneosService.crearTorneo({
        club_id: 'club-1',
        nombre: 'Torneo Inválido',
        fecha_inicio: '2026-12-20T10:00:00.000Z',
        max_parejas: 1,
      })
    ).rejects.toThrow(/mayor o igual a 2/i);
  });

  it('lista torneos aplicando filtros opcionales', async () => {
    const order = vi.fn().mockResolvedValue({ data: [baseTorneo], error: null });
    const eqEstado = vi.fn().mockReturnValue({ order });
    const eqClub = vi.fn().mockReturnValue({ eq: eqEstado, order });
    const select = vi.fn().mockReturnValue({ eq: eqClub, order });

    vi.mocked(supabase.from).mockReturnValue({ select } as never);

    const res = await torneosService.listarTorneos({ club_id: 'club-1', estado: 'abierto' });

    expect(res).toHaveLength(1);
    expect(res[0].nombre).toBe('Open Primavera');
    expect(eqClub).toHaveBeenCalledWith('club_id', 'club-1');
    expect(eqEstado).toHaveBeenCalledWith('estado', 'abierto');
  });

  it('permite inscribir una pareja cuando el torneo está abierto y hay cupo', async () => {
    const torneoSingle = vi.fn().mockResolvedValue({ data: baseTorneo, error: null });
    const torneoEq = vi.fn().mockReturnValue({ single: torneoSingle });
    const torneoSelect = vi.fn().mockReturnValue({ eq: torneoEq });

    const parejasEq = vi.fn().mockResolvedValue({ data: [pareja1], error: null });
    const parejasSelect = vi.fn().mockReturnValue({ eq: parejasEq });

    const insertSingle = vi.fn().mockResolvedValue({ data: pareja2, error: null });
    const insertSelect = vi.fn().mockReturnValue({ single: insertSingle });
    const insert = vi.fn().mockReturnValue({ select: insertSelect });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'torneos') {
        return { select: torneoSelect } as never;
      }
      return { select: parejasSelect, insert } as never;
    });

    const res = await torneosService.inscribirPareja({
      torneo_id: 'torneo-1',
      jugador1_id: 'u3',
      jugador2_id: 'u4',
      nombre_pareja: 'Los Invencibles',
    });

    expect(res.id).toBe('pareja-2');
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        torneo_id: 'torneo-1',
        jugador1_id: 'u3',
        nombre_pareja: 'Los Invencibles',
      })
    );
  });

  it('rechaza inscripción si el torneo no está abierto', async () => {
    const torneoCerrado: TorneoRecord = { ...baseTorneo, estado: 'en_curso' };
    const torneoSingle = vi.fn().mockResolvedValue({ data: torneoCerrado, error: null });
    const torneoEq = vi.fn().mockReturnValue({ single: torneoSingle });
    const torneoSelect = vi.fn().mockReturnValue({ eq: torneoEq });

    vi.mocked(supabase.from).mockReturnValue({ select: torneoSelect } as never);

    await expect(
      torneosService.inscribirPareja({
        torneo_id: 'torneo-1',
        jugador1_id: 'u3',
        nombre_pareja: 'Los Invencibles',
      })
    ).rejects.toThrow(/no está abierto/i);
  });

  it('rechaza inscripción si el cupo de parejas está lleno', async () => {
    const torneoCupo2: TorneoRecord = { ...baseTorneo, max_parejas: 2 };
    const torneoSingle = vi.fn().mockResolvedValue({ data: torneoCupo2, error: null });
    const torneoEq = vi.fn().mockReturnValue({ single: torneoSingle });
    const torneoSelect = vi.fn().mockReturnValue({ eq: torneoEq });

    const parejasEq = vi.fn().mockResolvedValue({ data: [pareja1, pareja2], error: null });
    const parejasSelect = vi.fn().mockReturnValue({ eq: parejasEq });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'torneos') {
        return { select: torneoSelect } as never;
      }
      return { select: parejasSelect } as never;
    });

    await expect(
      torneosService.inscribirPareja({
        torneo_id: 'torneo-1',
        jugador1_id: 'u5',
        nombre_pareja: 'Smash Total',
      })
    ).rejects.toThrow(/máximo de parejas/i);
  });

  it('genera cuadro con parejas pares y transiciona el torneo a en_curso', async () => {
    const torneoSingle = vi.fn().mockResolvedValue({ data: baseTorneo, error: null });
    const torneoEq = vi.fn().mockReturnValue({ single: torneoSingle });
    const torneoSelect = vi.fn().mockReturnValue({ eq: torneoEq });
    const torneoUpdateEq = vi.fn().mockResolvedValue({ error: null });
    const torneoUpdate = vi.fn().mockReturnValue({ eq: torneoUpdateEq });

    const parejasOrder = vi.fn().mockResolvedValue({ data: [pareja1, pareja2], error: null });
    const parejasEq = vi.fn().mockReturnValue({ order: parejasOrder });
    const parejasSelect = vi.fn().mockReturnValue({ eq: parejasEq });

    const partidosSelect = vi.fn().mockResolvedValue({ data: [basePartido], error: null });
    const partidosInsert = vi.fn().mockReturnValue({ select: partidosSelect });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'torneos') {
        return { select: torneoSelect, update: torneoUpdate } as never;
      }
      if (table === 'torneo_parejas') {
        return { select: parejasSelect } as never;
      }
      return { insert: partidosInsert } as never;
    });

    const partidos = await torneosService.generarCuadro('torneo-1');

    expect(partidos).toHaveLength(1);
    expect(partidosInsert).toHaveBeenCalledWith([
      expect.objectContaining({
        torneo_id: 'torneo-1',
        ronda: 1,
        orden: 1,
        pareja1_id: 'pareja-1',
        pareja2_id: 'pareja-2',
        estado: 'pendiente',
      }),
    ]);
    expect(torneoUpdate).toHaveBeenCalledWith({ estado: 'en_curso' });
  });

  it('genera cuadro con byes cuando el número de parejas es impar (ej. 3 parejas)', async () => {
    const torneoSingle = vi.fn().mockResolvedValue({ data: baseTorneo, error: null });
    const torneoEq = vi.fn().mockReturnValue({ single: torneoSingle });
    const torneoSelect = vi.fn().mockReturnValue({ eq: torneoEq });
    const torneoUpdateEq = vi.fn().mockResolvedValue({ error: null });
    const torneoUpdate = vi.fn().mockReturnValue({ eq: torneoUpdateEq });

    const parejasOrder = vi
      .fn()
      .mockResolvedValue({ data: [pareja1, pareja2, pareja3], error: null });
    const parejasEq = vi.fn().mockReturnValue({ order: parejasOrder });
    const parejasSelect = vi.fn().mockReturnValue({ eq: parejasEq });

    const partidoBye: TorneoPartidoRecord = {
      ...basePartido,
      id: 'tpartido-bye',
      orden: 1,
      pareja1_id: 'pareja-1',
      pareja2_id: null,
      ganador_id: 'pareja-1',
      marcador: 'BYE',
      estado: 'finalizado',
    };
    const partidoRegular: TorneoPartidoRecord = {
      ...basePartido,
      id: 'tpartido-reg',
      orden: 2,
      pareja1_id: 'pareja-2',
      pareja2_id: 'pareja-3',
    };

    const partidosSelect = vi
      .fn()
      .mockResolvedValue({ data: [partidoBye, partidoRegular], error: null });
    const partidosInsert = vi.fn().mockReturnValue({ select: partidosSelect });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'torneos') {
        return { select: torneoSelect, update: torneoUpdate } as never;
      }
      if (table === 'torneo_parejas') {
        return { select: parejasSelect } as never;
      }
      return { insert: partidosInsert } as never;
    });

    const partidos = await torneosService.generarCuadro('torneo-1');

    expect(partidos).toHaveLength(2);
    expect(partidosInsert).toHaveBeenCalledWith([
      expect.objectContaining({
        pareja1_id: 'pareja-1',
        pareja2_id: null,
        ganador_id: 'pareja-1',
        marcador: 'BYE',
        estado: 'finalizado',
      }),
      expect.objectContaining({
        pareja1_id: 'pareja-2',
        pareja2_id: 'pareja-3',
        ganador_id: null,
        estado: 'pendiente',
      }),
    ]);
  });

  it('rechaza generar cuadro con menos de 2 parejas', async () => {
    const torneoSingle = vi.fn().mockResolvedValue({ data: baseTorneo, error: null });
    const torneoEq = vi.fn().mockReturnValue({ single: torneoSingle });
    const torneoSelect = vi.fn().mockReturnValue({ eq: torneoEq });

    const parejasOrder = vi.fn().mockResolvedValue({ data: [pareja1], error: null });
    const parejasEq = vi.fn().mockReturnValue({ order: parejasOrder });
    const parejasSelect = vi.fn().mockReturnValue({ eq: parejasEq });

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'torneos') {
        return { select: torneoSelect } as never;
      }
      return { select: parejasSelect } as never;
    });

    await expect(torneosService.generarCuadro('torneo-1')).rejects.toThrow(
      /al menos 2 parejas/i
    );
  });

  it('registra resultado válido de un partido de torneo', async () => {
    const partidoSingle = vi.fn().mockResolvedValue({ data: basePartido, error: null });
    const partidoEq = vi.fn().mockReturnValue({ single: partidoSingle });
    const partidoSelect = vi.fn().mockReturnValue({ eq: partidoEq });

    const partidoFinalizado: TorneoPartidoRecord = {
      ...basePartido,
      ganador_id: 'pareja-1',
      marcador: '6-3 6-4',
      estado: 'finalizado',
    };
    const updateSingle = vi.fn().mockResolvedValue({ data: partidoFinalizado, error: null });
    const updateSelect = vi.fn().mockReturnValue({ single: updateSingle });
    const updateEq = vi.fn().mockReturnValue({ select: updateSelect });
    const update = vi.fn().mockReturnValue({ eq: updateEq });

    vi.mocked(supabase.from).mockReturnValue({ select: partidoSelect, update } as never);

    const res = await torneosService.registrarResultado({
      partido_id: 'tpartido-1',
      ganador_id: 'pareja-1',
      marcador: '6-3 6-4',
    });

    expect(res.estado).toBe('finalizado');
    expect(res.ganador_id).toBe('pareja-1');
    expect(res.marcador).toBe('6-3 6-4');
  });

  it('rechaza registrar resultado si el ganador no pertenece al partido', async () => {
    const partidoSingle = vi.fn().mockResolvedValue({ data: basePartido, error: null });
    const partidoEq = vi.fn().mockReturnValue({ single: partidoSingle });
    const partidoSelect = vi.fn().mockReturnValue({ eq: partidoEq });
    const update = vi.fn();

    vi.mocked(supabase.from).mockReturnValue({ select: partidoSelect, update } as never);

    await expect(
      torneosService.registrarResultado({
        partido_id: 'tpartido-1',
        ganador_id: 'pareja-ajena',
        marcador: '6-3 6-4',
      })
    ).rejects.toThrow(/pertenecer a una de las parejas/i);
    expect(update).not.toHaveBeenCalled();
  });

  it('propaga error si falla Supabase al registrar resultado', async () => {
    const partidoSingle = vi.fn().mockResolvedValue({ data: basePartido, error: null });
    const partidoEq = vi.fn().mockReturnValue({ single: partidoSingle });
    const partidoSelect = vi.fn().mockReturnValue({ eq: partidoEq });

    const updateSingle = vi
      .fn()
      .mockResolvedValue({ data: null, error: new Error('Error de red Supabase') });
    const updateSelect = vi.fn().mockReturnValue({ single: updateSingle });
    const updateEq = vi.fn().mockReturnValue({ select: updateSelect });
    const update = vi.fn().mockReturnValue({ eq: updateEq });

    vi.mocked(supabase.from).mockReturnValue({ select: partidoSelect, update } as never);

    await expect(
      torneosService.registrarResultado({
        partido_id: 'tpartido-1',
        ganador_id: 'pareja-2',
        marcador: '7-5 6-2',
      })
    ).rejects.toThrow(/Error de red Supabase/i);
  });
});
