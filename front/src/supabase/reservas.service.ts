import { supabase } from "./client";

export type ReservaItem = {
  id: string;
  user_id: string;
  club_id: string;
  club_name: string;
  club_direccion?: string;
  club_tel?: string;
  pista_id: string;
  pista_nombre: string;
  fecha: string;      // YYYY-MM-DD
  hora_inicio: string; // HH:MM
  hora_fin: string;    // HH:MM
  estado: "confirmada" | "cancelada";
};

export const reservasService = {
  async getReservasByClubAndDate(clubId: string, fecha: string): Promise<ReservaItem[]> {
    try {
      const { data, error } = await supabase
        .from("reservas")
        .select("*")
        .eq("club_id", clubId)
        .eq("fecha", fecha)
        .eq("estado", "confirmada");

      if (error || !data) return [];
      return data;
    } catch {
      return [];
    }
  },

  
  async getUpcomingReservasByClub(clubId: string): Promise<ReservaItem[]> {
    try {
      const today = new Date().toISOString().split("T")[0];
      const { data, error } = await supabase
        .from("reservas")
        .select("*")
        .eq("club_id", clubId)
        .eq("estado", "confirmada")
        .gte("fecha", today)
        .order("fecha", { ascending: true })
        .order("hora_inicio", { ascending: true });

      if (error || !data) return [];

      // Filtrar franjas de hoy que ya hayan terminado
      const now = new Date();
      const currentHours = now.getHours().toString().padStart(2, "0");
      const currentMinutes = now.getMinutes().toString().padStart(2, "0");
      const currentTimeStr = `${currentHours}:${currentMinutes}`;

      return (data as any[]).filter((r) => {
        if (r.fecha > today) return true;
        // Si es hoy, mantener si hora_fin todavía no ha pasado
        const end = r.hora_fin || r.hora_inicio || "23:59";
        return end >= currentTimeStr;
      });
    } catch (e) {
      console.error("Error al obtener reservas del club:", e);
      return [];
    }
  },

  async getUserReservas(userId: string): Promise<ReservaItem[]> {
    try {
      const { data, error } = await supabase
        .from("reservas")
        .select("*")
        .eq("user_id", userId)
        .order("fecha", { ascending: true });

      if (error || !data) return [];
      return data;
    } catch {
      return [];
    }
  },

  async crearReserva(reserva: Omit<ReservaItem, "id" | "estado">): Promise<ReservaItem> {
    const nuevaReserva: ReservaItem = {
      ...reserva,
      id: "res_" + Math.random().toString(36).substr(2, 9),
      estado: "confirmada"
    };

    try {
      const { data, error } = await supabase
        .from("reservas")
        .insert([nuevaReserva])
        .select()
        .limit(1);

      if (!error && data && data.length > 0) {
        return data[0];
      }
    } catch (err) {
      console.warn("Fallo insertando en BD reservas:", err);
    }

    return nuevaReserva;
  },

  async cancelarReserva(reservaId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from("reservas")
        .update({ estado: "cancelada" })
        .eq("id", reservaId);
      return !error;
    } catch {
      return false;
    }
  }
};
