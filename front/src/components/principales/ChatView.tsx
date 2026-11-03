import React, { useContext, useEffect, useRef, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import { useParams } from "react-router-dom";
import DefaultAvatar from "../Profile/DefaultAvatar";
import { supabase } from "../../supabase/client";
import { Send } from "lucide-react";

type Mensaje = {
  _id: string;
  chat_id: string;
  autor: string;
  texto: string;
  fecha: string;
  nombre?: string;
  img_perfil?: string;
};

export const ChatView = ({ chatId: propChatId }: { chatId?: string }) => {
  const params = useParams();
  const chatId = propChatId || params.chatId || params.id || "general";
  const { userData } = useContext(AuthContext)!;

  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [nuevoTexto, setNuevoTexto] = useState("");
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Carga inicial y suscripción a Supabase Realtime
  useEffect(() => {
    if (!chatId) return;

    let isMounted = true;

    const fetchMensajes = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("mensajes")
          .select("*")
          .eq("chat_id", chatId)
          .order("fecha", { ascending: true });

        if (!error && data && isMounted) {
          setMensajes(data.map(m => ({
            _id: m.id || m._id,
            chat_id: m.chat_id,
            autor: m.autor || m.user_id,
            texto: m.texto || m.contenido,
            fecha: m.fecha || m.created_at,
            nombre: m.nombre || m.user_name,
            img_perfil: m.img_perfil || m.avatar_url
          })));
        }
      } catch (err) {
        console.warn("Error cargando mensajes desde Supabase:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchMensajes();

    // Canal Realtime para recibir mensajes entrantes de otros usuarios
    const channel = supabase
      .channel(`chat-room-${chatId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "mensajes",
          filter: `chat_id=eq.${chatId}`
        },
        (payload) => {
          const nuevo = payload.new as any;
          setMensajes((prev) => [
            ...prev,
            {
              _id: nuevo.id || nuevo._id,
              chat_id: nuevo.chat_id,
              autor: nuevo.autor || nuevo.user_id,
              texto: nuevo.texto || nuevo.contenido,
              fecha: nuevo.fecha || nuevo.created_at,
              nombre: nuevo.nombre || nuevo.user_name,
              img_perfil: nuevo.img_perfil || nuevo.avatar_url
            }
          ]);
        }
      )
      .on("broadcast", { event: "nuevo-mensaje" }, ({ payload }) => {
        setMensajes((prev) => {
          if (prev.some((m) => m._id === payload._id)) return prev;
          return [...prev, payload];
        });
      })
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, [chatId]);

  // Scroll automático al último mensaje
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensajes]);

  const handleEnviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoTexto.trim() || !userData?.id) return;

    const mensajeObj: Mensaje = {
      _id: "msg_" + Math.random().toString(36).substr(2, 9),
      chat_id: chatId,
      autor: userData.id,
      texto: nuevoTexto.trim(),
      fecha: new Date().toISOString(),
      nombre: userData.name || "Jugador",
      img_perfil: userData.avatar_url || userData.img_perfil
    };

    // Actualización optimista local
    setMensajes((prev) => [...prev, mensajeObj]);
    setNuevoTexto("");

    // Emitir broadcast en el canal activo
    const channel = supabase.channel(`chat-room-${chatId}`);
    channel.send({
      type: "broadcast",
      event: "nuevo-mensaje",
      payload: mensajeObj
    });

    // Persistir en Supabase
    try {
      await supabase.from("mensajes").insert([
        {
          id: mensajeObj._id,
          chat_id: mensajeObj.chat_id,
          autor: mensajeObj.autor,
          texto: mensajeObj.texto,
          fecha: mensajeObj.fecha,
          nombre: mensajeObj.nombre,
          img_perfil: mensajeObj.img_perfil
        }
      ]);
    } catch (err) {
      console.warn("Fallo persistiendo mensaje en BD, mantenido en memoria:", err);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-10rem)] max-w-4xl mx-auto bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">
      {/* Cabecera del Chat */}
      <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between bg-slate-50 dark:bg-[#161A26]">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Sala de Chat</h2>
          <p className="text-[11px] text-slate-500">Conectado mediante Supabase Realtime</p>
        </div>
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" title="Online" />
      </div>

      {/* Lista de Mensajes */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {loading ? (
          <div className="flex items-center justify-center h-full text-xs text-slate-400">
            Cargando mensajes...
          </div>
        ) : mensajes.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center space-y-2 text-slate-400">
            <p className="text-xs">No hay mensajes todavía en esta sala.</p>
            <p className="text-[11px]">Envía un mensaje para iniciar la conversación.</p>
          </div>
        ) : (
          mensajes.map((m) => {
            const isMe = m.autor === userData?.id;
            return (
              <div
                key={m._id}
                className={`flex items-end gap-2.5 ${isMe ? "justify-end" : "justify-start"}`}
              >
                {!isMe && (
                  <div className="w-7 h-7 rounded-full overflow-hidden shrink-0 border border-slate-200 dark:border-white/10">
                    {m.img_perfil ? (
                      <img src={m.img_perfil} alt={m.nombre} className="w-full h-full object-cover" />
                    ) : (
                      <DefaultAvatar name={m.nombre || "Jugador"} className="w-7 h-7 text-[10px]" />
                    )}
                  </div>
                )}

                <div
                  className={`max-w-[75%] sm:max-w-md px-4 py-2.5 rounded-2xl text-xs space-y-1 shadow-sm ${
                    isMe
                      ? "bg-blue-600 text-white rounded-br-xs"
                      : "bg-slate-100 dark:bg-[#1E2333] text-slate-900 dark:text-white rounded-bl-xs border border-slate-200 dark:border-white/5"
                  }`}
                >
                  {!isMe && (
                    <p className="text-[10px] font-bold text-blue-500 dark:text-blue-400">
                      {m.nombre || "Usuario"}
                    </p>
                  )}
                  <p className="leading-relaxed break-words">{m.texto}</p>
                  <p
                    className={`text-[9px] text-right font-mono ${
                      isMe ? "text-blue-200" : "text-slate-400"
                    }`}
                  >
                    {new Date(m.fecha).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={scrollRef} />
      </div>

      {/* Input de Envío */}
      <form onSubmit={handleEnviar} className="p-3 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161A26] flex items-center gap-2">
        <input
          type="text"
          value={nuevoTexto}
          onChange={(e) => setNuevoTexto(e.target.value)}
          placeholder="Escribe un mensaje..."
          className="flex-1 px-4 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-[#12151E] text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={!nuevoTexto.trim()}
          className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white transition-colors"
          title="Enviar"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};

export default ChatView;
