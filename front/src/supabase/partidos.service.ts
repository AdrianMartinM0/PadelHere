import { supabase } from './client';

export type SlotName = 'pareja1_jugador1' | 'pareja1_jugador2' | 'pareja2_jugador1' | 'pareja2_jugador2';

const ALL_SLOTS: SlotName[] = ['pareja1_jugador1', 'pareja1_jugador2', 'pareja2_jugador1', 'pareja2_jugador2'];

export type ResultadoEstado = 'pendiente_confirmacion' | 'confirmado' | 'rechazado';

export interface PartidoPlayerProfile {
  id: string;
  name: string;
  avatar_url?: string | null;
  level?: number | null;
}

export interface PartidoRecord {
  id: string;
  localizacion: string;
  fecha: string;
  hora: string;
  club_id?: string | null;
  created_by: string;
  pareja1_jugador1?: string | null;
  pareja1_jugador2?: string | null;
  pareja2_jugador1?: string | null;
  pareja2_jugador2?: string | null;
  resultado_texto?: string | null;
  resultado_estado?: ResultadoEstado | null;
  resultado_propuesto_por?: string | null;
  resultado_confirmado?: boolean | null;
  resultado_confirmado_por?: string | null;
  resultado_rechazado_por?: string | null;
  resultado_fecha_propuesta?: string | null;
  resultado_fecha_confirmacion?: string | null;
  resultado_fecha_rechazo?: string | null;
  created_at?: string;
  updated_at?: string;
  p1_j1?: PartidoPlayerProfile | null;
  p1_j2?: PartidoPlayerProfile | null;
  p2_j1?: PartidoPlayerProfile | null;
  p2_j2?: PartidoPlayerProfile | null;
}

async function getAuthenticatedUser() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Usuario no autenticado');
  return user;
}

export function isPartidoCompleto(partido: Pick<PartidoRecord, SlotName>): boolean {
  return Boolean(
    partido.pareja1_jugador1 &&
    partido.pareja1_jugador2 &&
    partido.pareja2_jugador1 &&
    partido.pareja2_jugador2
  );
}

export function getPlayerPareja(userId: string, partido: Pick<PartidoRecord, SlotName>): 1 | 2 | null {
  const inP1 = userId === partido.pareja1_jugador1 || userId === partido.pareja1_jugador2;
  const inP2 = userId === partido.pareja2_jugador1 || userId === partido.pareja2_jugador2;
  if (inP1 && inP2) return null;
  if (inP1) return 1;
  if (inP2) return 2;
  return null;
}

export function isValidResultadoTexto(resultadoTexto: string): boolean {
  const sets = resultadoTexto.trim().split(/\s+/).filter(Boolean);
  if (sets.length < 1) return false;
  let setsP1 = 0;
  let setsP2 = 0;
  for (const s of sets) {
    const match = /^(\d+)-(\d+)$/.exec(s);
    if (!match) return false;
    const g1 = Number(match[1]);
    const g2 = Number(match[2]);
    if (g1 === g2) return false;
    if (g1 > g2) setsP1 += 1;
    else setsP2 += 1;
  }
  return setsP1 !== setsP2;
}

function assertOppositeParejaAndPending(
  userId: string,
  partido: PartidoRecord,
  action: 'confirmar' | 'rechazar'
) {
  if (!isPartidoCompleto(partido)) {
    throw new Error('Partido incompleto: se requieren los 4 jugadores');
  }
  if (partido.resultado_estado !== 'pendiente_confirmacion') {
    throw new Error('No hay resultado pendiente de confirmación');
  }
  const proposerPareja = partido.resultado_propuesto_por
    ? getPlayerPareja(partido.resultado_propuesto_por, partido)
    : null;
  const userPareja = getPlayerPareja(userId, partido);

  if (!proposerPareja || !userPareja || userPareja === proposerPareja) {
    throw new Error(`Solo un jugador de la pareja contraria puede ${action} el resultado`);
  }
}

export const partidosService = {
  async listPartidos() {
    const { data, error } = await supabase
      .from('partidos')
      .select(`
        *,
        creador:created_by(id, name, avatar_url, level),
        p1_j1:pareja1_jugador1(id, name, avatar_url, level),
        p1_j2:pareja1_jugador2(id, name, avatar_url, level),
        p2_j1:pareja2_jugador1(id, name, avatar_url, level),
        p2_j2:pareja2_jugador2(id, name, avatar_url, level)
      `)
      .order('fecha', { ascending: true });

    if (error) throw error;
    return data;
  },

  async createPartido(partido: { localizacion: string; fecha: string; hora: string; club_id?: string }) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Usuario no autenticado');

    const { data, error } = await supabase
      .from('partidos')
      .insert({
        ...partido,
        created_by: user.id,
        pareja1_jugador1: user.id
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async joinSlot(partidoId: string, slot: SlotName) {
    const user = await getAuthenticatedUser();

    const { data: current, error: fetchError } = await supabase
      .from('partidos')
      .select('id, pareja1_jugador1, pareja1_jugador2, pareja2_jugador1, pareja2_jugador2')
      .eq('id', partidoId)
      .single();

    if (fetchError) throw fetchError;
    if (current[slot] && current[slot] !== user.id) {
      throw new Error('Ese hueco ya está ocupado por otro jugador');
    }

    const updatePayload: Partial<Record<SlotName, string | null>> = { [slot]: user.id };
    for (const otherSlot of ALL_SLOTS) {
      if (otherSlot !== slot && current[otherSlot] === user.id) {
        updatePayload[otherSlot] = null;
      }
    }

    const { data, error } = await supabase
      .from('partidos')
      .update(updatePayload)
      .eq('id', partidoId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async leaveSlot(partidoId: string, slot: SlotName) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Usuario no autenticado');

    const { data, error } = await supabase
      .from('partidos')
      .update({ [slot]: null })
      .eq('id', partidoId)
      .eq(slot, user.id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async getMisPartidos(userId?: string): Promise<PartidoRecord[]> {
    const targetId = userId || (await getAuthenticatedUser()).id;
    const { data, error } = await supabase
      .from('partidos')
      .select(`
        *,
        p1_j1:pareja1_jugador1(id, name, avatar_url, level),
        p1_j2:pareja1_jugador2(id, name, avatar_url, level),
        p2_j1:pareja2_jugador1(id, name, avatar_url, level),
        p2_j2:pareja2_jugador2(id, name, avatar_url, level)
      `)
      .or(
        `created_by.eq.${targetId},pareja1_jugador1.eq.${targetId},pareja1_jugador2.eq.${targetId},pareja2_jugador1.eq.${targetId},pareja2_jugador2.eq.${targetId}`
      )
      .order('fecha', { ascending: true });

    if (error) throw error;
    return (data || []) as PartidoRecord[];
  },

  async proponerResultado(partidoId: string, resultadoTexto: string): Promise<PartidoRecord> {
    const user = await getAuthenticatedUser();
    const texto = resultadoTexto.trim();
    if (!isValidResultadoTexto(texto)) {
      throw new Error('Formato de resultado inválido (ej. "6-4 6-3", sin empate)');
    }

    const { data: partido, error: fetchError } = await supabase
      .from('partidos')
      .select('*')
      .eq('id', partidoId)
      .single();

    if (fetchError || !partido) {
      throw fetchError || new Error('Partido no encontrado');
    }

    const record = partido as PartidoRecord;
    if (!isPartidoCompleto(record)) {
      throw new Error('Partido incompleto: se requieren los 4 jugadores');
    }
    if (!getPlayerPareja(user.id, record)) {
      throw new Error('Solo un participante del partido puede proponer el resultado');
    }
    if (record.resultado_estado && record.resultado_estado !== 'rechazado') {
      throw new Error('No se puede proponer un resultado en el estado actual del partido');
    }

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('partidos')
      .update({
        resultado_texto: texto,
        resultado_propuesto_por: user.id,
        resultado_estado: 'pendiente_confirmacion',
        resultado_confirmado: false,
        resultado_confirmado_por: null,
        resultado_rechazado_por: null,
        resultado_fecha_propuesta: now,
        resultado_fecha_confirmacion: null,
        resultado_fecha_rechazo: null,
        updated_at: now
      })
      .eq('id', partidoId)
      .or('resultado_estado.is.null,resultado_estado.eq.rechazado')
      .select()
      .single();

    if (error) throw error;
    return data as PartidoRecord;
  },

  async confirmarResultado(partidoId: string): Promise<PartidoRecord> {
    const user = await getAuthenticatedUser();

    const { data: partido, error: fetchError } = await supabase
      .from('partidos')
      .select('*')
      .eq('id', partidoId)
      .single();

    if (fetchError || !partido) {
      throw fetchError || new Error('Partido no encontrado');
    }

    assertOppositeParejaAndPending(user.id, partido as PartidoRecord, 'confirmar');

    const { data, error } = await supabase.rpc('confirmar_resultado_partido', {
      p_partido_id: partidoId
    });

    if (error) throw error;
    return data as PartidoRecord;
  },

  async rechazarResultado(partidoId: string): Promise<PartidoRecord> {
    const user = await getAuthenticatedUser();

    const { data: partido, error: fetchError } = await supabase
      .from('partidos')
      .select('*')
      .eq('id', partidoId)
      .single();

    if (fetchError || !partido) {
      throw fetchError || new Error('Partido no encontrado');
    }

    assertOppositeParejaAndPending(user.id, partido as PartidoRecord, 'rechazar');

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('partidos')
      .update({
        resultado_estado: 'rechazado',
        resultado_confirmado: false,
        resultado_rechazado_por: user.id,
        resultado_fecha_rechazo: now,
        updated_at: now
      })
      .eq('id', partidoId)
      .eq('resultado_estado', 'pendiente_confirmacion')
      .select()
      .single();

    if (error) throw error;
    return data as PartidoRecord;
  }
};
