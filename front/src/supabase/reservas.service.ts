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
  nombre_reserva_manual?: string | null;
  telefono_reserva_manual?: string | null;
  user_name?: string | null;
  user_phone?: string | null;
};

export function formatHoraReserva(value: string | number | null | undefined): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.includes(":")) {
      const [h, m] = trimmed.split(":");
      const hours = Number(h);
      const minutes = Number(m);
      if (Number.isFinite(hours) && Number.isFinite(minutes)) {
        return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
      }
    }
    return "--:--";
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    const totalMinutes = Math.max(0, Math.floor(value));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  }

  return "--:--";
}

export function parseReservaDateTime(fecha: string, hora: string | number): Date {
  const [yearStr, monthStr, dayStr] = fecha.split("-");
  const formattedHora = formatHoraReserva(hora);
  const [hourStr, minuteStr] = formattedHora === "--:--" ? ["00", "00"] : formattedHora.split(":");

  const year = Number(yearStr);
  const month = Number(monthStr) - 1;
  const day = Number(dayStr);
  const hours = Number(hourStr);
  const minutes = Number(minuteStr);

  return new Date(year, month, day, hours, minutes, 0, 0);
}

export function isReservaPasada(
  reserva: Pick<ReservaItem, "fecha" | "hora_inicio" | "hora_fin">,
  now: Date = new Date()
): boolean {
  const horaRef = reserva.hora_fin || reserva.hora_inicio;
  const endDateTime = parseReservaDateTime(reserva.fecha, horaRef);
  return endDateTime.getTime() <= now.getTime();
}

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export function canCancelReserva(
  reserva: Pick<ReservaItem, "fecha" | "hora_inicio" | "hora_fin" | "estado">,
  options?: { isClub?: boolean; now?: Date }
): boolean {
  if (reserva.estado !== "confirmada") return false;

  const now = options?.now ?? new Date();
  if (isReservaPasada(reserva, now)) return false;

  if (options?.isClub === true) return true;

  const startDateTime = parseReservaDateTime(reserva.fecha, reserva.hora_inicio);
  return startDateTime.getTime() - now.getTime() > TWENTY_FOUR_HOURS_MS;
}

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

      return (data as ReservaItem[]).filter((r) => {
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

  async getAllReservasByClub(clubId: string): Promise<ReservaItem[]> {
    try {
      const { data, error } = await supabase
        .from("reservas")
        .select("*")
        .eq("club_id", clubId)
        .order("fecha", { ascending: true })
        .order("hora_inicio", { ascending: true });

      if (error || !data) return [];
      return data as ReservaItem[];
    } catch (e) {
      console.error("Error al obtener todas las reservas del club:", e);
      return [];
    }
  },

  async cancelarReserva(
    reservaId: string,
    options?: { isClub?: boolean; now?: Date }
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const { data: reserva, error: fetchError } = await supabase
        .from("reservas")
        .select("id, fecha, hora_inicio, hora_fin, estado")
        .eq("id", reservaId)
        .single();

      if (fetchError || !reserva || reserva.estado === "cancelada") {
        return { ok: false, error: "La reserva no existe o ya está cancelada." };
      }

      const typedReserva = reserva as Pick<ReservaItem, "fecha" | "hora_inicio" | "hora_fin" | "estado">;
      if (!canCancelReserva(typedReserva, options)) {
        return {
          ok: false,
          error: isReservaPasada(typedReserva, options?.now)
            ? "No se puede cancelar una reserva pasada."
            : "Los jugadores solo pueden cancelar con más de 24 horas de antelación.",
        };
      }

      const { error: updateError } = await supabase
        .from("reservas")
        .update({ estado: "cancelada" })
        .eq("id", reservaId);

      if (updateError) {
        return { ok: false, error: updateError.message };
      }

      return { ok: true };
    } catch {
      return { ok: false, error: "Error inesperado al cancelar la reserva." };
    }
  },

  async crearReservaRecurrente(input: NuevaReservaRecurrente): Promise<ReservaRecurrente> {
    if (!Number.isInteger(input.dia_semana) || input.dia_semana < 0 || input.dia_semana > 6) {
      throw new Error("dia_semana debe estar entre 0 y 6");
    }

    const inicioMin = timeToMinutes(input.hora_inicio);
    const finMin = timeToMinutes(input.hora_fin);
    if (finMin <= inicioMin) {
      throw new Error("La hora de fin debe ser posterior a la hora de inicio");
    }

    if (input.fecha_fin && input.fecha_fin < input.fecha_inicio) {
      throw new Error("La fecha de fin no puede ser anterior a la fecha de inicio");
    }

    const { data: existentes, error: queryError } = await supabase
      .from("reservas_recurrentes")
      .select("*")
      .eq("club_id", input.club_id)
      .eq("pista_id", input.pista_id)
      .eq("dia_semana", input.dia_semana)
      .eq("estado", "activa");

    if (queryError) {
      throw new Error(queryError.message);
    }

    const conflictos = detectarSolapamientos(
      input,
      (existentes ?? []) as ReservaRecurrente[]
    );
    if (conflictos.length > 0) {
      throw new Error("Existe un solapamiento horario con otra reserva recurrente activa");
    }

    const payload = {
      club_id: input.club_id,
      pista_id: input.pista_id,
      usuario_id: input.usuario_id,
      dia_semana: input.dia_semana,
      hora_inicio: input.hora_inicio,
      hora_fin: input.hora_fin,
      fecha_inicio: input.fecha_inicio,
      fecha_fin: input.fecha_fin ?? null,
      excepciones: input.excepciones ?? [],
      estado: input.estado ?? ("activa" as const),
    };

    const { data, error } = await supabase
      .from("reservas_recurrentes")
      .insert([payload])
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message || "No se pudo crear la reserva recurrente");
    }

    return data as ReservaRecurrente;
  },

  async listarReservasRecurrentes(
    filtros: FiltrosReservasRecurrentes = {}
  ): Promise<ReservaRecurrente[]> {
    let query = supabase.from("reservas_recurrentes").select("*");

    if (filtros.club_id) {
      query = query.eq("club_id", filtros.club_id);
    }
    if (filtros.usuario_id) {
      query = query.eq("usuario_id", filtros.usuario_id);
    }
    if (filtros.estado) {
      query = query.eq("estado", filtros.estado);
    }

    const { data, error } = await query.order("created_at", { ascending: false });
    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as ReservaRecurrente[];
  },

  async actualizarEstadoReservaRecurrente(
    id: string,
    nuevoEstado: EstadoReservaRecurrente
  ): Promise<ReservaRecurrente> {
    const { data: actual, error: fetchError } = await supabase
      .from("reservas_recurrentes")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchError || !actual) {
      throw new Error(fetchError?.message || "Reserva recurrente no encontrada");
    }

    const registro = actual as ReservaRecurrente;
    if (registro.estado === "cancelada" && nuevoEstado !== "cancelada") {
      throw new Error("No se puede reactivar una reserva recurrente cancelada");
    }

    const { data, error } = await supabase
      .from("reservas_recurrentes")
      .update({ estado: nuevoEstado })
      .eq("id", id)
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message || "No se pudo actualizar el estado");
    }

    return data as ReservaRecurrente;
  },

  async agregarExcepcionReservaRecurrente(
    id: string,
    fecha: string
  ): Promise<ReservaRecurrente> {
    const { data: actual, error: fetchError } = await supabase
      .from("reservas_recurrentes")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchError || !actual) {
      throw new Error(fetchError?.message || "Reserva recurrente no encontrada");
    }

    const registro = actual as ReservaRecurrente;
    const excepcionesActuales = registro.excepciones ?? [];
    const nuevasExcepciones = excepcionesActuales.includes(fecha)
      ? excepcionesActuales
      : [...excepcionesActuales, fecha].sort();

    const { data, error } = await supabase
      .from("reservas_recurrentes")
      .update({ excepciones: nuevasExcepciones })
      .eq("id", id)
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message || "No se pudo agregar la excepción");
    }

    return data as ReservaRecurrente;
  },

  async quitarExcepcionReservaRecurrente(
    id: string,
    fecha: string
  ): Promise<ReservaRecurrente> {
    const { data: actual, error: fetchError } = await supabase
      .from("reservas_recurrentes")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchError || !actual) {
      throw new Error(fetchError?.message || "Reserva recurrente no encontrada");
    }

    const registro = actual as ReservaRecurrente;
    const nuevasExcepciones = (registro.excepciones ?? []).filter((f) => f !== fecha);

    const { data, error } = await supabase
      .from("reservas_recurrentes")
      .update({ excepciones: nuevasExcepciones })
      .eq("id", id)
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message || "No se pudo quitar la excepción");
    }

    return data as ReservaRecurrente;
  },
};

export type EstadoReservaRecurrente = "activa" | "pausada" | "cancelada";

export type ReservaRecurrente = {
  id: string;
  club_id: string;
  pista_id: string;
  usuario_id: string;
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
  fecha_inicio: string;
  fecha_fin: string | null;
  excepciones: string[];
  estado: EstadoReservaRecurrente;
  created_at?: string;
};

export type NuevaReservaRecurrente = Omit<
  ReservaRecurrente,
  "id" | "estado" | "created_at" | "excepciones" | "fecha_fin"
> & {
  fecha_fin?: string | null;
  excepciones?: string[];
  estado?: EstadoReservaRecurrente;
};

export type FiltrosReservasRecurrentes = {
  club_id?: string;
  usuario_id?: string;
  estado?: EstadoReservaRecurrente;
};

export type OcurrenciaReservaRecurrente = {
  reserva_recurrente_id: string;
  club_id: string;
  pista_id: string;
  usuario_id: string;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
};

export type CandidataSolapamiento = {
  id?: string;
  club_id: string;
  pista_id: string;
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
  fecha_inicio?: string;
  fecha_fin?: string | null;
};

function timeToMinutes(hora: string): number {
  const [hh, mm] = hora.split(":");
  const horas = Number(hh);
  const minutos = Number(mm);
  if (!Number.isFinite(horas) || !Number.isFinite(minutos)) {
    throw new Error(`Formato de hora inválido: ${hora}`);
  }
  return horas * 60 + minutos;
}

function parseIsoDateUtc(fecha: string): Date {
  const [y, m, d] = fecha.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function generarOcurrenciasSemanales(
  serie: ReservaRecurrente,
  desde: string,
  hasta: string,
  festivosClub: string[] = []
): OcurrenciaReservaRecurrente[] {
  if (serie.estado !== "activa") {
    return [];
  }

  const inicio = desde > serie.fecha_inicio ? desde : serie.fecha_inicio;
  const fin =
    serie.fecha_fin && serie.fecha_fin < hasta ? serie.fecha_fin : hasta;

  if (inicio > fin) {
    return [];
  }

  const excluidas = new Set<string>([
    ...(serie.excepciones ?? []),
    ...festivosClub,
  ]);

  const ocurrencias: OcurrenciaReservaRecurrente[] = [];
  const cursor = parseIsoDateUtc(inicio);
  const limite = parseIsoDateUtc(fin);

  while (cursor.getTime() <= limite.getTime()) {
    if (cursor.getUTCDay() === serie.dia_semana) {
      const fechaStr = formatIsoDateUtc(cursor);
      if (!excluidas.has(fechaStr)) {
        ocurrencias.push({
          reserva_recurrente_id: serie.id,
          club_id: serie.club_id,
          pista_id: serie.pista_id,
          usuario_id: serie.usuario_id,
          fecha: fechaStr,
          hora_inicio: serie.hora_inicio,
          hora_fin: serie.hora_fin,
        });
      }
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return ocurrencias;
}

export function detectarSolapamientos(
  candidata: CandidataSolapamiento,
  existentes: ReservaRecurrente[]
): ReservaRecurrente[] {
  const inicioA = timeToMinutes(candidata.hora_inicio);
  const finA = timeToMinutes(candidata.hora_fin);

  return existentes.filter((item) => {
    if (item.estado !== "activa") return false;
    if (candidata.id && item.id === candidata.id) return false;
    if (item.club_id !== candidata.club_id) return false;
    if (item.pista_id !== candidata.pista_id) return false;
    if (item.dia_semana !== candidata.dia_semana) return false;

    if (candidata.fecha_inicio) {
      const finCandidata = candidata.fecha_fin ?? null;
      const finItem = item.fecha_fin ?? null;
      const solapanFechas =
        (finCandidata === null || item.fecha_inicio <= finCandidata) &&
        (finItem === null || candidata.fecha_inicio <= finItem);
      if (!solapanFechas) return false;
    }

    const inicioB = timeToMinutes(item.hora_inicio);
    const finB = timeToMinutes(item.hora_fin);
    return inicioA < finB && finA > inicioB;
  });
}
