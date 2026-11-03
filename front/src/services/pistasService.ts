import { supabase } from "../supabase/client";
import type { Court } from "../components/Profile/Club/Pistas";

export const pistasService = {
  async getCourts(clubId: string): Promise<Court[]> {
    try {
      const { data, error } = await supabase
        .from("pistas")
        .select("*")
        .eq("club_id", clubId);

      if (error || !data) return [];

      return data.map((p: any) => ({
        id: p.id,
        name: p.nombre || p.name || "Pista",
        desc: p.desc || p.descripcion || "",
        config: p.config || { trainings: [], overrides: {} },
      }));
    } catch (e) {
      console.error("Error al obtener pistas:", e);
      return [];
    }
  },

  async getClubConfig(clubId: string) {
    try {
      const { data, error } = await supabase
        .from("clubs")
        .select("config")
        .eq("id", clubId)
        .maybeSingle();

      if (error || !data || !data.config) return null;
      return data.config;
    } catch (e) {
      console.error("Error al obtener configuración del club:", e);
      return null;
    }
  },

  async getGlobalOverrides(clubId: string) {
    const config = await this.getClubConfig(clubId);
    return config?.overrides || {};
  },

  async deleteGlobalOverride(clubId: string, date: string) {
    try {
      const cfg = await this.getClubConfig(clubId);
      if (!cfg || !cfg.overrides) return true;
      const nextOverrides = { ...cfg.overrides };
      delete nextOverrides[date];
      return await this.updateClubConfig(clubId, cfg.globalDays || {}, nextOverrides);
    } catch {
      return false;
    }
  },

  async updateClubConfig(clubId: string, globalDays: Record<string, any>, overrides: Record<string, any> = {}) {
    try {
      console.log("Persistiendo configuración de club en Supabase:", { clubId, globalDays, overrides });
      const { data, error } = await supabase
        .from("clubs")
        .update({
          config: {
            globalDays,
            overrides
          }
        })
        .eq("id", clubId)
        .select();

      if (error) {
        console.error("Error Supabase updateClubConfig:", error);
        return false;
      }
      console.log("Configuración de club guardada con éxito:", data);
      return true;
    } catch (e) {
      console.error("Excepción al guardar club config:", e);
      return false;
    }
  },

  async updateCourtConfig(courtId: string, courtConfig: any) {
    try {
      console.log("Persistiendo configuración de pista en Supabase:", { courtId, courtConfig });
      const { data, error } = await supabase
        .from("pistas")
        .update({ config: courtConfig })
        .eq("id", courtId)
        .select();

      if (error) {
        console.error("Error Supabase updateCourtConfig:", error);
        return false;
      }
      console.log("Configuración de pista guardada con éxito:", data);
      return true;
    } catch (e) {
      console.error("Excepción al guardar court config:", e);
      return false;
    }
  },

  async createCourt(clubId: string, courtData: Partial<Court>): Promise<Court | null> {
    try {
      const courtName = courtData.name || "Nueva Pista";
      const { data, error } = await supabase
        .from("pistas")
        .insert([{
          club_id: clubId,
          nombre: courtName,
          config: { trainings: [], overrides: {} }
        }])
        .select()
        .single();

      if (error) {
        const { data: fallback, error: errFallback } = await supabase
          .from("pistas")
          .insert([{
            club_id: clubId,
            name: courtName,
            config: { trainings: [], overrides: {} }
          }])
          .select()
          .single();

        if (errFallback || !fallback) return null;
        return {
          id: fallback.id,
          name: fallback.name || courtName,
          desc: fallback.desc || "",
          config: fallback.config || { trainings: [], overrides: {} }
        };
      }

      return {
        id: data.id,
        name: data.nombre || courtName,
        desc: data.desc || "",
        config: data.config || { trainings: [], overrides: {} }
      };
    } catch {
      return null;
    }
  },

  async updateCourt(courtId: string, courtData: Partial<Court>): Promise<boolean> {
    try {
      const payload: Record<string, any> = {};
      if (courtData.name) {
        payload.nombre = courtData.name;
        payload.name = courtData.name;
      }
      if (courtData.config) payload.config = courtData.config;

      const { error } = await supabase
        .from("pistas")
        .update(payload)
        .eq("id", courtId);

      return !error;
    } catch {
      return false;
    }
  },

  async deleteCourt(courtId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from("pistas")
        .delete()
        .eq("id", courtId);

      return !error;
    } catch {
      return false;
    }
  },

  
  // Obtener reservas activas de una pista
  async getReservasByCourt(courtId: string): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from("reservas")
        .select("*")
        .eq("pista_id", courtId)
        .eq("estado", "confirmada");

      if (error || !data) return [];

      return data.map((r: any) => {
        // Convertir hora_inicio (ej: "10:00") a minutos
        let fromMin = 600;
        let toMin = 690;
        if (r.hora_inicio) {
          const [h, m] = r.hora_inicio.split(":").map(Number);
          fromMin = h * 60 + (m || 0);
        }
        if (r.hora_fin) {
          const [h, m] = r.hora_fin.split(":").map(Number);
          toMin = h * 60 + (m || 0);
        }

        return {
          _id: r.id,
          id: r.id,
          day: r.fecha,
          from: fromMin,
          to: toMin,
          pista: r.pista_id,
          name: r.nombre_reserva_manual || "Reserva",
          phone: r.telefono_reserva_manual || "",
          estado: r.estado
        };
      });
    } catch (e) {
      console.error("Error al obtener reservas de pista:", e);
      return [];
    }
  },

  // Cancelar reserva en Supabase
  async cancelReserva(reservaId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from("reservas")
        .update({ estado: "cancelada" })
        .eq("id", reservaId);

      if (error) {
        console.error("Error al cancelar reserva:", error);
        return false;
      }
      return true;
    } catch (e) {
      console.error("Excepción al cancelar reserva:", e);
      return false;
    }
  },

  async createReserva(courtId: string, payload: any): Promise<any> {
    try {
      const fromMin = typeof payload.from === "number" ? payload.from : 600;
      const toMin = typeof payload.to === "number" ? payload.to : 690;
      
      const pad = (n: number) => n.toString().padStart(2, "0");
      const hora_inicio = `${pad(Math.floor(fromMin / 60))}:${pad(fromMin % 60)}`;
      const hora_fin = `${pad(Math.floor(toMin / 60))}:${pad(toMin % 60)}`;
      const fecha = payload.day || new Date().toISOString().split("T")[0];

      // Formato tsrange requerido por Postgres: [YYYY-MM-DD HH:MM:00, YYYY-MM-DD HH:MM:00)
      const tsStart = `${fecha} ${hora_inicio}:00`;
      const tsEnd = `${fecha} ${hora_fin}:00`;
      const rango_horario = `[${tsStart}, ${tsEnd})`;

      const record: Record<string, any> = {
        club_id: payload.clubId,
        pista_id: courtId,
        pista_nombre: payload.courtName || "Pista",
        club_name: payload.clubName || "Club",
        fecha,
        hora_inicio,
        hora_fin,
        rango_horario,
        estado: "confirmada",
        pagado: false,
        nombre_reserva_manual: payload.name || "Reserva Club",
        telefono_reserva_manual: payload.phone || ""
      };

      if (payload.userId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.userId)) {
        record.user_id = payload.userId;
      } else {
        record.user_id = null;
      }

      const { data, error } = await supabase
        .from("reservas")
        .insert([record])
        .select();

      if (error) {
        console.error("Error al insertar reserva en Supabase:", error);
        return null;
      }

      const inserted = (data && data[0]) ? data[0] : record;
      return {
        _id: inserted.id || String(Date.now()),
        id: inserted.id || String(Date.now()),
        day: inserted.fecha,
        from: fromMin,
        to: toMin,
        pista: courtId,
        name: inserted.nombre_reserva_manual || payload.name || "Reserva Club",
        phone: inserted.telefono_reserva_manual || payload.phone || ""
      };
    } catch (e) {
      console.error("Excepción en createReserva:", e);
      return null;
    }
  },

  async linkReservaUsuario(_userId: string, _reservaId: string) { return true; }
};
