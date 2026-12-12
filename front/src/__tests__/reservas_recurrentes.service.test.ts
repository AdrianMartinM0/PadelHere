import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  detectarSolapamientos,
  generarOcurrenciasSemanales,
  reservasService,
  type ReservaRecurrente,
} from "../supabase/reservas.service";
import { supabase } from "../supabase/client";

vi.mock("../supabase/client", () => ({
  supabase: {
    from: vi.fn(),
  },
}));

const baseSerie: ReservaRecurrente = {
  id: "rec-1",
  club_id: "club-1",
  pista_id: "pista-1",
  usuario_id: "user-1",
  dia_semana: 2, // Martes
  hora_inicio: "18:00",
  hora_fin: "19:30",
  fecha_inicio: "2026-12-01", // Martes
  fecha_fin: "2026-12-31",
  excepciones: ["2026-12-15"],
  estado: "activa",
  created_at: "2026-11-25T10:00:00.000Z",
};

describe("Fase 2.1: Reservas Recurrentes (reservasService)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("generarOcurrenciasSemanales", () => {
    it("genera ocurrencias semanales en el rango excluyendo excepciones y festivosClub", () => {
      // Martes en diciembre 2026: 1, 8, 15 (excepción), 22 (festivo), 29
      const ocurrencias = generarOcurrenciasSemanales(
        baseSerie,
        "2026-12-01",
        "2026-12-31",
        ["2026-12-22"]
      );

      expect(ocurrencias.map((o) => o.fecha)).toEqual([
        "2026-12-01",
        "2026-12-08",
        "2026-12-29",
      ]);
      expect(ocurrencias[0]).toEqual({
        reserva_recurrente_id: "rec-1",
        club_id: "club-1",
        pista_id: "pista-1",
        usuario_id: "user-1",
        fecha: "2026-12-01",
        hora_inicio: "18:00",
        hora_fin: "19:30",
      });
    });

    it("respeta fecha_inicio y fecha_fin de la serie y devuelve vacío si no está activa", () => {
      const acotada = generarOcurrenciasSemanales(
        { ...baseSerie, fecha_inicio: "2026-12-08", fecha_fin: "2026-12-22", excepciones: [] },
        "2026-12-01",
        "2026-12-31"
      );
      expect(acotada.map((o) => o.fecha)).toEqual([
        "2026-12-08",
        "2026-12-15",
        "2026-12-22",
      ]);

      const pausada = generarOcurrenciasSemanales(
        { ...baseSerie, estado: "pausada" },
        "2026-12-01",
        "2026-12-31"
      );
      expect(pausada).toEqual([]);
    });
  });

  describe("detectarSolapamientos", () => {
    it("detecta solapamiento en franja superpuesta e ignora franjas libres o series pausadas/canceladas", () => {
      const existentes: ReservaRecurrente[] = [
        baseSerie,
        {
          ...baseSerie,
          id: "rec-pausada",
          hora_inicio: "19:00",
          hora_fin: "20:30",
          estado: "pausada",
        },
        {
          ...baseSerie,
          id: "rec-cancelada",
          hora_inicio: "19:00",
          hora_fin: "20:30",
          estado: "cancelada",
        },
      ];

      // Franja libre contigua (19:30 - 21:00) no solapa con 18:00 - 19:30 y las otras están pausada/cancelada
      const libre = detectarSolapamientos(
        {
          club_id: "club-1",
          pista_id: "pista-1",
          dia_semana: 2,
          hora_inicio: "19:30",
          hora_fin: "21:00",
          fecha_inicio: "2026-12-01",
          fecha_fin: "2026-12-31",
        },
        existentes
      );
      expect(libre).toEqual([]);

      // Franja solapada (19:00 - 20:00) solapa con rec-1 (18:00 - 19:30)
      const conflictos = detectarSolapamientos(
        {
          club_id: "club-1",
          pista_id: "pista-1",
          dia_semana: 2,
          hora_inicio: "19:00",
          hora_fin: "20:00",
          fecha_inicio: "2026-12-01",
          fecha_fin: "2026-12-31",
        },
        existentes
      );
      expect(conflictos.map((c) => c.id)).toEqual(["rec-1"]);
    });
  });

  describe("crearReservaRecurrente", () => {
    it("crea una reserva recurrente cuando no hay solapamientos", async () => {
      const eqEstado = vi.fn().mockResolvedValue({ data: [], error: null });
      const eqDia = vi.fn().mockReturnValue({ eq: eqEstado });
      const eqPista = vi.fn().mockReturnValue({ eq: eqDia });
      const eqClub = vi.fn().mockReturnValue({ eq: eqPista });
      const selectCheck = vi.fn().mockReturnValue({ eq: eqClub });

      const insertSingle = vi.fn().mockResolvedValue({ data: baseSerie, error: null });
      const insertSelect = vi.fn().mockReturnValue({ single: insertSingle });
      const insert = vi.fn().mockReturnValue({ select: insertSelect });

      vi.mocked(supabase.from).mockReturnValue({
        select: selectCheck,
        insert,
      } as never);

      const res = await reservasService.crearReservaRecurrente({
        club_id: "club-1",
        pista_id: "pista-1",
        usuario_id: "user-1",
        dia_semana: 2,
        hora_inicio: "18:00",
        hora_fin: "19:30",
        fecha_inicio: "2026-12-01",
        fecha_fin: "2026-12-31",
      });

      expect(res.id).toBe("rec-1");
      expect(insert).toHaveBeenCalledTimes(1);
    });

    it("rechaza si hora_fin <= hora_inicio sin consultar Supabase", async () => {
      await expect(
        reservasService.crearReservaRecurrente({
          club_id: "club-1",
          pista_id: "pista-1",
          usuario_id: "user-1",
          dia_semana: 2,
          hora_inicio: "19:00",
          hora_fin: "19:00",
          fecha_inicio: "2026-12-01",
        })
      ).rejects.toThrow(/hora de fin/i);

      expect(supabase.from).not.toHaveBeenCalled();
    });

    it("rechaza por solapamiento con otra reserva recurrente activa", async () => {
      const eqEstado = vi.fn().mockResolvedValue({ data: [baseSerie], error: null });
      const eqDia = vi.fn().mockReturnValue({ eq: eqEstado });
      const eqPista = vi.fn().mockReturnValue({ eq: eqDia });
      const eqClub = vi.fn().mockReturnValue({ eq: eqPista });
      const selectCheck = vi.fn().mockReturnValue({ eq: eqClub });
      const insert = vi.fn();

      vi.mocked(supabase.from).mockReturnValue({
        select: selectCheck,
        insert,
      } as never);

      await expect(
        reservasService.crearReservaRecurrente({
          club_id: "club-1",
          pista_id: "pista-1",
          usuario_id: "user-2",
          dia_semana: 2,
          hora_inicio: "18:30",
          hora_fin: "20:00",
          fecha_inicio: "2026-12-01",
        })
      ).rejects.toThrow(/solapamiento/i);

      expect(insert).not.toHaveBeenCalled();
    });

    it("propaga el error de Supabase si falla la inserción", async () => {
      const eqEstado = vi.fn().mockResolvedValue({ data: [], error: null });
      const eqDia = vi.fn().mockReturnValue({ eq: eqEstado });
      const eqPista = vi.fn().mockReturnValue({ eq: eqDia });
      const eqClub = vi.fn().mockReturnValue({ eq: eqPista });
      const selectCheck = vi.fn().mockReturnValue({ eq: eqClub });

      const insertSingle = vi.fn().mockResolvedValue({
        data: null,
        error: { message: "RLS policy violation" },
      });
      const insertSelect = vi.fn().mockReturnValue({ single: insertSingle });
      const insert = vi.fn().mockReturnValue({ select: insertSelect });

      vi.mocked(supabase.from).mockReturnValue({
        select: selectCheck,
        insert,
      } as never);

      await expect(
        reservasService.crearReservaRecurrente({
          club_id: "club-1",
          pista_id: "pista-1",
          usuario_id: "user-1",
          dia_semana: 2,
          hora_inicio: "18:00",
          hora_fin: "19:30",
          fecha_inicio: "2026-12-01",
        })
      ).rejects.toThrow(/RLS policy violation/i);
    });
  });

  describe("listarReservasRecurrentes, excepciones y cambio de estado", () => {
    it("lista reservas recurrentes filtradas por club_id", async () => {
      const order = vi.fn().mockResolvedValue({ data: [baseSerie], error: null });
      const eq = vi.fn().mockReturnValue({ order });
      const select = vi.fn().mockReturnValue({ eq });

      vi.mocked(supabase.from).mockReturnValue({ select } as never);

      const lista = await reservasService.listarReservasRecurrentes({ club_id: "club-1" });
      expect(lista).toHaveLength(1);
      expect(eq).toHaveBeenCalledWith("club_id", "club-1");
    });

    it("agrega y quita excepciones puntuales sin cancelar la serie", async () => {
      const fetchSingle = vi.fn().mockResolvedValue({ data: baseSerie, error: null });
      const fetchEq = vi.fn().mockReturnValue({ single: fetchSingle });
      const select = vi.fn().mockReturnValue({ eq: fetchEq });

      const serieConExcepcion: ReservaRecurrente = {
        ...baseSerie,
        excepciones: ["2026-12-15", "2026-12-22"],
      };
      const updateSingle = vi.fn().mockResolvedValue({ data: serieConExcepcion, error: null });
      const updateSelect = vi.fn().mockReturnValue({ single: updateSingle });
      const updateEq = vi.fn().mockReturnValue({ select: updateSelect });
      const update = vi.fn().mockReturnValue({ eq: updateEq });

      vi.mocked(supabase.from).mockReturnValue({ select, update } as never);

      const agregada = await reservasService.agregarExcepcionReservaRecurrente("rec-1", "2026-12-22");
      expect(agregada.excepciones).toEqual(["2026-12-15", "2026-12-22"]);
      expect(update).toHaveBeenCalledWith({ excepciones: ["2026-12-15", "2026-12-22"] });

      const fetchSingle2 = vi.fn().mockResolvedValue({ data: serieConExcepcion, error: null });
      const fetchEq2 = vi.fn().mockReturnValue({ single: fetchSingle2 });
      const select2 = vi.fn().mockReturnValue({ eq: fetchEq2 });
      const updateSingle2 = vi.fn().mockResolvedValue({ data: baseSerie, error: null });
      const updateSelect2 = vi.fn().mockReturnValue({ single: updateSingle2 });
      const updateEq2 = vi.fn().mockReturnValue({ select: updateSelect2 });
      const update2 = vi.fn().mockReturnValue({ eq: updateEq2 });

      vi.mocked(supabase.from).mockReturnValue({ select: select2, update: update2 } as never);

      const quitada = await reservasService.quitarExcepcionReservaRecurrente("rec-1", "2026-12-22");
      expect(quitada.excepciones).toEqual(["2026-12-15"]);
    });

    it("cambia estado a pausada/cancelada y bloquea reactivar una serie cancelada", async () => {
      const fetchSingle = vi.fn().mockResolvedValue({ data: baseSerie, error: null });
      const fetchEq = vi.fn().mockReturnValue({ single: fetchSingle });
      const select = vi.fn().mockReturnValue({ eq: fetchEq });

      const pausada: ReservaRecurrente = { ...baseSerie, estado: "pausada" };
      const updateSingle = vi.fn().mockResolvedValue({ data: pausada, error: null });
      const updateSelect = vi.fn().mockReturnValue({ single: updateSingle });
      const updateEq = vi.fn().mockReturnValue({ select: updateSelect });
      const update = vi.fn().mockReturnValue({ eq: updateEq });

      vi.mocked(supabase.from).mockReturnValue({ select, update } as never);

      const resPausada = await reservasService.actualizarEstadoReservaRecurrente("rec-1", "pausada");
      expect(resPausada.estado).toBe("pausada");

      const cancelada: ReservaRecurrente = { ...baseSerie, estado: "cancelada" };
      const fetchSingleCancelada = vi.fn().mockResolvedValue({ data: cancelada, error: null });
      const fetchEqCancelada = vi.fn().mockReturnValue({ single: fetchSingleCancelada });
      const selectCancelada = vi.fn().mockReturnValue({ eq: fetchEqCancelada });
      const updateNoCall = vi.fn();

      vi.mocked(supabase.from).mockReturnValue({
        select: selectCancelada,
        update: updateNoCall,
      } as never);

      await expect(
        reservasService.actualizarEstadoReservaRecurrente("rec-1", "activa")
      ).rejects.toThrow(/cancelada/i);
      expect(updateNoCall).not.toHaveBeenCalled();
    });
  });
});
