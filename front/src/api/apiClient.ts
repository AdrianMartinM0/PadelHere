import { supabase } from "../supabase/client";

export const WS_URL = "";

export const apiClient = {
  async request<T = any>(endpoint: string, options: any = {}): Promise<T> {
    const method = (options.method || "GET").toUpperCase();
    console.debug(`[API Adapter -> Supabase] ${method} ${endpoint}`);

    try {
      if (endpoint.startsWith("/history_level/user/")) {
        const userId = endpoint.split("/").pop();
        const { data } = await supabase
          .from("profiles")
          .select("level")
          .eq("id", userId)
          .single();
        return [Number(data?.level || 1.0)] as unknown as T;
      }

      if (endpoint.startsWith("/usuario/") && method === "GET" && !endpoint.includes("/reservas/")) {
        const userId = endpoint.split("/").pop();
        const { data } = await supabase
          .from("profiles")
          .select("id, name, level, desc, avatar_url")
          .eq("id", userId)
          .single();
        return (data || { name: "Usuario", level: 1.0 }) as unknown as T;
      }

      if (endpoint.includes("/pistas") && method === "GET") {
        const clubMatch = endpoint.match(/\/club\/([^/]+)\/pistas/);
        const clubId = clubMatch ? clubMatch[1] : null;
        let query = supabase.from("pistas").select("*");
        if (clubId) query = query.eq("club_id", clubId);
        const { data } = await query;
        return { courts: data || [] } as unknown as T;
      }

      if (endpoint.includes("/config") || endpoint.includes("/overrides")) {
        return {} as unknown as T;
      }

      if (endpoint.startsWith("/partido") || endpoint.startsWith("/partidos")) {
        if (endpoint.includes("/join")) {
          return { success: true } as unknown as T;
        }
        return [] as unknown as T;
      }

      if (endpoint.includes("/chat") || endpoint.includes("/mensaje")) {
        if (endpoint.includes("/unread_count")) {
          return { unread_count: 0 } as unknown as T;
        }
        return [] as unknown as T;
      }

      if (endpoint.includes("/reserva") || endpoint.includes("/reservas")) {
        return [] as unknown as T;
      }

      return {} as unknown as T;
    } catch (err) {
      console.warn(`[API Adapter] Fallback aplicado para: ${endpoint}`, err);
      return {} as unknown as T;
    }
  }
};
