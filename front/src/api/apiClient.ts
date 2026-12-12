import { supabase } from "../supabase/client";
import { reservasService } from "../supabase/reservas.service";
import { partidosService } from "../supabase/partidos.service";

export const WS_URL = "";

export const apiClient = {
  async request<T = any>(endpoint: string, options: any = {}): Promise<T> {
    const method = (options.method || "GET").toUpperCase();
    console.debug(`[Supabase Router] ${method} ${endpoint}`);

    try {
      // 1. Reservas del Club
      if (endpoint.startsWith("/reserva/pendientes/")) {
        const clubId = endpoint.split("/").pop();
        return await reservasService.getUpcomingReservasByClub(clubId!) as unknown as T;
      }

      // 2. Perfiles de Usuario
      if (endpoint.startsWith("/usuario/") && method === "GET") {
        const userId = endpoint.split("/").pop();
        const { data } = await supabase.from("profiles").select("*").eq("id", userId).single();
        return (data || {}) as unknown as T;
      }

      // 3. Partidos del Usuario
      if (endpoint.startsWith("/partido/usuario/") && endpoint.includes("/mis-partidos")) {
        const parts = endpoint.split("?")[0].split("/");
        const rawId = parts[3];
        const userId = rawId && rawId !== "undefined" ? rawId : undefined;
        return await partidosService.getMisPartidos(userId) as unknown as T;
      }
      if (endpoint.startsWith("/partido/user/")) {
        const rawId = endpoint.split("?")[0].split("/").filter(Boolean).pop();
        const userId = rawId && rawId !== "undefined" ? rawId : undefined;
        return await partidosService.getMisPartidos(userId) as unknown as T;
      }

      // 4. Ver un solo Partido
      if (endpoint.startsWith("/partido/") && endpoint.split("/").length === 3 && method === "GET") {
        const partidoId = endpoint.split("/").pop();
        const { data } = await supabase.from("partidos").select("*, creador:created_by(*)").eq("id", partidoId).single();
        return data as unknown as T;
      }

      // 5. Acciones de Partidos (Unirse, Salir, Resultados)
      if (endpoint.includes("/join/") && method === "POST") {
        const parts = endpoint.split("/"); 
        return await partidosService.joinSlot(parts[2], parts[4].split("?")[0] as any) as unknown as T;
      }
      if (endpoint.includes("/leave/") && method === "POST") {
        const parts = endpoint.split("/");
        return await partidosService.leaveSlot(parts[2], parts[4].split("?")[0] as any) as unknown as T;
      }
      if (endpoint.includes("/proponer-resultado") && method === "POST") {
        const parts = endpoint.split("?")[0].split("/");
        const partidoId = parts[2];
        let rawBody: unknown = options.body;
        if (typeof options.body === "string") {
          try {
            rawBody = JSON.parse(options.body);
          } catch {
            throw new Error("Cuerpo de resultado inválido");
          }
        }
        const resultadoTexto =
          typeof rawBody === "string"
            ? rawBody
            : (rawBody as { resultado?: string } | null)?.resultado ?? "";
        return await partidosService.proponerResultado(partidoId, resultadoTexto) as unknown as T;
      }
      if (endpoint.includes("/confirmar-resultado") && method === "POST") {
        const parts = endpoint.split("?")[0].split("/");
        const partidoId = parts[2];
        return await partidosService.confirmarResultado(partidoId) as unknown as T;
      }
      if (endpoint.includes("/rechazar-resultado") && method === "POST") {
        const parts = endpoint.split("?")[0].split("/");
        const partidoId = parts[2];
        return await partidosService.rechazarResultado(partidoId) as unknown as T;
      }

      // 6. Fallbacks seguros para acciones pendientes de implementar en servicios (chat: CORE-002)
      if (endpoint.startsWith("/chat/user/")) return [] as unknown as T;
      if (endpoint.includes("/unread_count")) return { unread_count: 0 } as unknown as T;
      if (endpoint.includes("/mark-read")) return { success: true } as unknown as T;

      return {} as unknown as T;
    } catch (err) {
      console.error(`[Router Error] ${endpoint}`, err);
      throw err; // Propaga el error a la UI
    }
  }
};
