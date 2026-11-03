import { supabase } from './client';

export const chatService = {
  async getMensajes(chatId: string) {
    const { data, error } = await supabase
      .from('mensajes')
      .select(`
        id,
        contenido,
        created_at,
        metadatos,
        autor:user_id(id, name, avatar_url)
      `)
      .eq('chat_id', chatId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return data;
  },

  async enviarMensaje(chatId: string, contenido: string) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Usuario no autenticado');

    const { data, error } = await supabase
      .from('mensajes')
      .insert({
        chat_id: chatId,
        user_id: user.id,
        contenido
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  subscribeToChat(chatId: string, onNewMessage: (mensaje: any) => void) {
    return supabase
      .channel(`chat:${chatId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'mensajes',
          filter: `chat_id=eq.${chatId}`
        },
        async (payload) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('id, name, avatar_url')
            .eq('id', payload.new.user_id)
            .single();

          onNewMessage({
            ...payload.new,
            autor: profile
          });
        }
      )
      .subscribe();
  }
};
