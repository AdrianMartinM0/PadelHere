import { supabase } from "./client";

export interface RangoFechasEstadisticas {
  fechaInicio: string;
  fechaFin: string;
}

export interface OcupacionPista {
  pista_id: string;
  nombre_pista: string;
  total_reservas: number;
  porcentaje_ocupacion: number;
}

export interface FranjaHorariaStat {
  franja_hora: string;
  total_reservas: number;
}

export interface ResumenIngresos {
  total_ingresos: number;
  total_reservas: number;
  ticket_medio: number;
}

export interface DashboardEstadisticasClub {
  ocupacionPistas: OcupacionPista[];
  franjasHorarias: FranjaHorariaStat[];
  resumenIngresos: ResumenIngresos;
}

interface RawOcupacionPistaRow {
  pista_id: string;
  nombre_pista: string;
  total_reservas: number | string;
  porcentaje_ocupacion: number | string;
}

interface RawFranjaHorariaRow {
  franja_hora: string;
  total_reservas: number | string;
}

interface RawResumenIngresosRow {
  total_ingresos: number | string;
  total_reservas: number | string;
  ticket_medio: number | string;
}

function assertParametrosConsulta(
  clubId: string,
  rango: RangoFechasEstadisticas
): void {
  if (!clubId.trim()) {
    throw new Error("clubId es obligatorio para consultar estadísticas");
  }
  if (!rango.fechaInicio || !rango.fechaFin) {
    throw new Error("fechaInicio y fechaFin son obligatorias");
  }
  if (rango.fechaFin < rango.fechaInicio) {
    throw new Error("fechaFin no puede ser anterior a fechaInicio");
  }
}

export const estadisticasService = {
  async getOcupacionPistas(
    clubId: string,
    rango: RangoFechasEstadisticas
  ): Promise<OcupacionPista[]> {
    assertParametrosConsulta(clubId, rango);

    const { data, error } = await supabase.rpc("get_club_ocupacion_pistas", {
      p_club_id: clubId,
      p_fecha_inicio: rango.fechaInicio,
      p_fecha_fin: rango.fechaFin,
    });

    if (error) {
      throw new Error(
        error.message || "Error al obtener la ocupación de pistas"
      );
    }

    const rows = (data ?? []) as RawOcupacionPistaRow[];
    return rows.map((row) => ({
      pista_id: String(row.pista_id),
      nombre_pista: String(row.nombre_pista),
      total_reservas: Number(row.total_reservas ?? 0),
      porcentaje_ocupacion: Number(row.porcentaje_ocupacion ?? 0),
    }));
  },

  async getFranjasHorarias(
    clubId: string,
    rango: RangoFechasEstadisticas
  ): Promise<FranjaHorariaStat[]> {
    assertParametrosConsulta(clubId, rango);

    const { data, error } = await supabase.rpc("get_club_franjas_horarias", {
      p_club_id: clubId,
      p_fecha_inicio: rango.fechaInicio,
      p_fecha_fin: rango.fechaFin,
    });

    if (error) {
      throw new Error(
        error.message || "Error al obtener las franjas horarias"
      );
    }

    const rows = (data ?? []) as RawFranjaHorariaRow[];
    return rows.map((row) => ({
      franja_hora: String(row.franja_hora),
      total_reservas: Number(row.total_reservas ?? 0),
    }));
  },

  async getResumenIngresos(
    clubId: string,
    rango: RangoFechasEstadisticas
  ): Promise<ResumenIngresos> {
    assertParametrosConsulta(clubId, rango);

    const { data, error } = await supabase.rpc("get_club_ingresos_resumen", {
      p_club_id: clubId,
      p_fecha_inicio: rango.fechaInicio,
      p_fecha_fin: rango.fechaFin,
    });

    if (error) {
      throw new Error(
        error.message || "Error al obtener el resumen de ingresos"
      );
    }

    const rawRow = Array.isArray(data)
      ? (data[0] as RawResumenIngresosRow | undefined)
      : (data as RawResumenIngresosRow | null | undefined);

    if (!rawRow) {
      return {
        total_ingresos: 0,
        total_reservas: 0,
        ticket_medio: 0,
      };
    }

    return {
      total_ingresos: Number(rawRow.total_ingresos ?? 0),
      total_reservas: Number(rawRow.total_reservas ?? 0),
      ticket_medio: Number(rawRow.ticket_medio ?? 0),
    };
  },

  async getDashboardClub(
    clubId: string,
    rango: RangoFechasEstadisticas
  ): Promise<DashboardEstadisticasClub> {
    assertParametrosConsulta(clubId, rango);

    const [ocupacionPistas, franjasHorarias, resumenIngresos] =
      await Promise.all([
        this.getOcupacionPistas(clubId, rango),
        this.getFranjasHorarias(clubId, rango),
        this.getResumenIngresos(clubId, rango),
      ]);

    return {
      ocupacionPistas,
      franjasHorarias,
      resumenIngresos,
    };
  },
};
