import { supabase } from './client';

export type SlotName = 'pareja1_jugador1' | 'pareja1_jugador2' | 'pareja2_jugador1' | 'pareja2_jugador2';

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
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Usuario no autenticado');

    const { data, error } = await supabase
      .from('partidos')
      .update({ [slot]: user.id })
      .eq('id', partidoId)
      .is(slot, null)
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

  async proponerResultado(partidoId: string, resultadoTexto: string) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Usuario no autenticado');

    const { data, error } = await supabase
      .from('partidos')
      .update({
        resultado_texto: resultadoTexto,
        resultado_propuesto_por: user.id,
        resultado_estado: 'pendiente_confirmacion',
        resultado_fecha_propuesta: new Date().toISOString()
      })
      .eq('id', partidoId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async confirmarResultado(partidoId: string) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Usuario no autenticado');

    const { data, error } = await supabase
      .from('partidos')
      .update({
        resultado_confirmado: true,
        resultado_confirmado_por: user.id,
        resultado_estado: 'confirmado',
        resultado_fecha_confirmacion: new Date().toISOString()
      })
      .eq('id', partidoId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }
};
