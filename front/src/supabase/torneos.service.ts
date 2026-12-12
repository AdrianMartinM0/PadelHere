import { supabase } from './client';

export type TorneoEstado = 'abierto' | 'en_curso' | 'finalizado' | 'cancelado';
export type TorneoPartidoEstado = 'pendiente' | 'en_curso' | 'finalizado';

export interface TorneoRecord {
  id: string;
  club_id: string;
  nombre: string;
  categoria: string;
  formato: string;
  fecha_inicio: string;
  fecha_fin: string | null;
  max_parejas: number;
  estado: TorneoEstado;
  created_at: string;
}

export interface TorneoParejaRecord {
  id: string;
  torneo_id: string;
  jugador1_id: string;
  jugador2_id: string | null;
  nombre_pareja: string;
  created_at: string;
}

export interface TorneoPartidoRecord {
  id: string;
  torneo_id: string;
  ronda: number;
  orden: number;
  pareja1_id: string | null;
  pareja2_id: string | null;
  ganador_id: string | null;
  marcador: string | null;
  estado: TorneoPartidoEstado;
  created_at: string;
}

export interface TorneoDetalle extends TorneoRecord {
  parejas: TorneoParejaRecord[];
  partidos: TorneoPartidoRecord[];
}

export interface CrearTorneoInput {
  club_id: string;
  nombre: string;
  categoria?: string;
  formato?: string;
  fecha_inicio: string;
  fecha_fin?: string | null;
  max_parejas: number;
}

export interface ListarTorneosFiltro {
  club_id?: string;
  estado?: TorneoEstado;
}

export interface InscribirParejaInput {
  torneo_id: string;
  jugador1_id: string;
  jugador2_id?: string | null;
  nombre_pareja: string;
}

export interface RegistrarResultadoTorneoInput {
  partido_id: string;
  ganador_id: string;
  marcador: string;
}

interface NuevoTorneoPartidoInsert {
  torneo_id: string;
  ronda: number;
  orden: number;
  pareja1_id: string;
  pareja2_id: string | null;
  ganador_id: string | null;
  marcador: string | null;
  estado: TorneoPartidoEstado;
}

export async function crearTorneo(input: CrearTorneoInput): Promise<TorneoRecord> {
  if (!input.club_id.trim()) {
    throw new Error('El club_id es obligatorio');
  }
  if (!input.nombre.trim()) {
    throw new Error('El nombre del torneo es obligatorio');
  }
  if (!input.fecha_inicio.trim()) {
    throw new Error('La fecha de inicio es obligatoria');
  }
  if (!Number.isInteger(input.max_parejas) || input.max_parejas < 2) {
    throw new Error('El máximo de parejas debe ser un entero mayor o igual a 2');
  }

  const { data, error } = await supabase
    .from('torneos')
    .insert({
      club_id: input.club_id.trim(),
      nombre: input.nombre.trim(),
      categoria: input.categoria?.trim() || 'general',
      formato: input.formato?.trim() || 'eliminacion_directa',
      fecha_inicio: input.fecha_inicio,
      fecha_fin: input.fecha_fin ?? null,
      max_parejas: input.max_parejas,
      estado: 'abierto',
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'No se pudo crear el torneo');
  }

  return data as TorneoRecord;
}

export async function listarTorneos(filtro?: ListarTorneosFiltro): Promise<TorneoRecord[]> {
  let query = supabase.from('torneos').select('*');

  if (filtro?.club_id) {
    query = query.eq('club_id', filtro.club_id);
  }
  if (filtro?.estado) {
    query = query.eq('estado', filtro.estado);
  }

  const { data, error } = await query.order('fecha_inicio', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as TorneoRecord[];
}

export async function obtenerTorneoPorId(torneoId: string): Promise<TorneoDetalle | null> {
  if (!torneoId.trim()) {
    throw new Error('El ID del torneo es obligatorio');
  }

  const { data: torneo, error: torneoError } = await supabase
    .from('torneos')
    .select('*')
    .eq('id', torneoId)
    .single();

  if (torneoError) {
    if (torneoError.code === 'PGRST116') {
      return null;
    }
    throw new Error(torneoError.message);
  }

  if (!torneo) {
    return null;
  }

  const { data: parejas, error: parejasError } = await supabase
    .from('torneo_parejas')
    .select('*')
    .eq('torneo_id', torneoId)
    .order('created_at', { ascending: true });

  if (parejasError) {
    throw new Error(parejasError.message);
  }

  const { data: partidos, error: partidosError } = await supabase
    .from('torneo_partidos')
    .select('*')
    .eq('torneo_id', torneoId)
    .order('ronda', { ascending: true })
    .order('orden', { ascending: true });

  if (partidosError) {
    throw new Error(partidosError.message);
  }

  return {
    ...(torneo as TorneoRecord),
    parejas: (parejas ?? []) as TorneoParejaRecord[],
    partidos: (partidos ?? []) as TorneoPartidoRecord[],
  };
}

export async function actualizarEstadoTorneo(
  torneoId: string,
  estado: TorneoEstado
): Promise<TorneoRecord> {
  if (!torneoId.trim()) {
    throw new Error('El ID del torneo es obligatorio');
  }

  const { data, error } = await supabase
    .from('torneos')
    .update({ estado })
    .eq('id', torneoId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'No se pudo actualizar el estado del torneo');
  }

  return data as TorneoRecord;
}

export async function inscribirPareja(
  input: InscribirParejaInput
): Promise<TorneoParejaRecord> {
  if (!input.torneo_id.trim()) {
    throw new Error('El torneo_id es obligatorio');
  }
  if (!input.jugador1_id.trim()) {
    throw new Error('El jugador1_id es obligatorio');
  }
  if (!input.nombre_pareja.trim()) {
    throw new Error('El nombre de la pareja es obligatorio');
  }

  const { data: torneo, error: torneoError } = await supabase
    .from('torneos')
    .select('*')
    .eq('id', input.torneo_id)
    .single();

  if (torneoError || !torneo) {
    throw new Error(torneoError?.message || 'Torneo no encontrado');
  }

  const torneoTyped = torneo as TorneoRecord;
  if (torneoTyped.estado !== 'abierto') {
    throw new Error('El torneo no está abierto para inscripciones');
  }

  const { data: parejasExistentes, error: parejasError } = await supabase
    .from('torneo_parejas')
    .select('*')
    .eq('torneo_id', input.torneo_id);

  if (parejasError) {
    throw new Error(parejasError.message);
  }

  const listaParejas = (parejasExistentes ?? []) as TorneoParejaRecord[];
  if (listaParejas.length >= torneoTyped.max_parejas) {
    throw new Error('El torneo ha alcanzado el máximo de parejas');
  }

  const jugadorDuplicado = listaParejas.some(
    (p) =>
      p.jugador1_id === input.jugador1_id ||
      p.jugador2_id === input.jugador1_id ||
      (input.jugador2_id != null &&
        (p.jugador1_id === input.jugador2_id || p.jugador2_id === input.jugador2_id))
  );

  if (jugadorDuplicado) {
    throw new Error('Uno de los jugadores ya está inscrito en este torneo');
  }

  const { data: parejaCreada, error: insertError } = await supabase
    .from('torneo_parejas')
    .insert({
      torneo_id: input.torneo_id,
      jugador1_id: input.jugador1_id,
      jugador2_id: input.jugador2_id ?? null,
      nombre_pareja: input.nombre_pareja.trim(),
    })
    .select('*')
    .single();

  if (insertError || !parejaCreada) {
    throw new Error(insertError?.message || 'No se pudo inscribir la pareja');
  }

  return parejaCreada as TorneoParejaRecord;
}

export async function generarCuadro(torneoId: string): Promise<TorneoPartidoRecord[]> {
  if (!torneoId.trim()) {
    throw new Error('El ID del torneo es obligatorio');
  }

  const { data: torneo, error: torneoError } = await supabase
    .from('torneos')
    .select('*')
    .eq('id', torneoId)
    .single();

  if (torneoError || !torneo) {
    throw new Error(torneoError?.message || 'Torneo no encontrado');
  }

  const torneoTyped = torneo as TorneoRecord;
  if (torneoTyped.estado !== 'abierto') {
    throw new Error('Solo se puede generar el cuadro de un torneo en estado abierto');
  }

  const { data: parejasData, error: parejasError } = await supabase
    .from('torneo_parejas')
    .select('*')
    .eq('torneo_id', torneoId)
    .order('created_at', { ascending: true });

  if (parejasError) {
    throw new Error(parejasError.message);
  }

  const parejas = (parejasData ?? []) as TorneoParejaRecord[];
  if (parejas.length < 2) {
    throw new Error('Se necesitan al menos 2 parejas para generar el cuadro');
  }

  let bracketSize = 2;
  while (bracketSize < parejas.length) {
    bracketSize *= 2;
  }

  const byes = bracketSize - parejas.length;
  const partidosInsert: NuevoTorneoPartidoInsert[] = [];
  let orden = 1;

  for (let i = 0; i < byes; i += 1) {
    const pareja = parejas[i];
    partidosInsert.push({
      torneo_id: torneoId,
      ronda: 1,
      orden,
      pareja1_id: pareja.id,
      pareja2_id: null,
      ganador_id: pareja.id,
      marcador: 'BYE',
      estado: 'finalizado',
    });
    orden += 1;
  }

  for (let i = byes; i < parejas.length; i += 2) {
    const pareja1 = parejas[i];
    const pareja2 = parejas[i + 1];
    partidosInsert.push({
      torneo_id: torneoId,
      ronda: 1,
      orden,
      pareja1_id: pareja1.id,
      pareja2_id: pareja2.id,
      ganador_id: null,
      marcador: null,
      estado: 'pendiente',
    });
    orden += 1;
  }

  const { data: partidosCreados, error: insertError } = await supabase
    .from('torneo_partidos')
    .insert(partidosInsert)
    .select('*');

  if (insertError || !partidosCreados) {
    throw new Error(insertError?.message || 'No se pudieron crear los partidos del cuadro');
  }

  const { error: updateError } = await supabase
    .from('torneos')
    .update({ estado: 'en_curso' })
    .eq('id', torneoId);

  if (updateError) {
    throw new Error(updateError.message);
  }

  return partidosCreados as TorneoPartidoRecord[];
}

export async function registrarResultado(
  input: RegistrarResultadoTorneoInput
): Promise<TorneoPartidoRecord> {
  if (!input.partido_id.trim()) {
    throw new Error('El partido_id es obligatorio');
  }
  if (!input.ganador_id.trim()) {
    throw new Error('El ganador_id es obligatorio');
  }
  if (!input.marcador.trim()) {
    throw new Error('El marcador es obligatorio');
  }

  const { data: partido, error: partidoError } = await supabase
    .from('torneo_partidos')
    .select('*')
    .eq('id', input.partido_id)
    .single();

  if (partidoError || !partido) {
    throw new Error(partidoError?.message || 'Partido no encontrado');
  }

  const partidoTyped = partido as TorneoPartidoRecord;
  if (partidoTyped.estado === 'finalizado') {
    throw new Error('El partido ya está finalizado');
  }

  if (
    input.ganador_id !== partidoTyped.pareja1_id &&
    input.ganador_id !== partidoTyped.pareja2_id
  ) {
    throw new Error('El ganador debe pertenecer a una de las parejas del partido');
  }

  const { data: actualizado, error: updateError } = await supabase
    .from('torneo_partidos')
    .update({
      ganador_id: input.ganador_id,
      marcador: input.marcador.trim(),
      estado: 'finalizado',
    })
    .eq('id', input.partido_id)
    .select('*')
    .single();

  if (updateError || !actualizado) {
    throw new Error(updateError?.message || 'No se pudo registrar el resultado del partido');
  }

  return actualizado as TorneoPartidoRecord;
}

export const torneosService = {
  crearTorneo,
  listarTorneos,
  obtenerTorneoPorId,
  actualizarEstadoTorneo,
  inscribirPareja,
  generarCuadro,
  registrarResultado,
};
