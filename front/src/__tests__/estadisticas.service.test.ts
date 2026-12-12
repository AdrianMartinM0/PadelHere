import { beforeEach, describe, expect, it, vi } from "vitest";
import { estadisticasService } from "../supabase/estadisticas.service";
import { supabase } from "../supabase/client";

vi.mock("../supabase/client", () => ({
  supabase: {
    rpc: vi.fn(),
  },
}));

const mockedRpc = vi.mocked(supabase.rpc);

const CLUB_ID = "11111111-1111-4111-8111-111111111111";
const RANGO = {
  fechaInicio: "2026-12-01",
  fechaFin: "2026-12-31",
};

describe("estadisticasService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getOcupacionPistas", () => {
    it("devuelve la ocupación normalizada por pista cuando la RPC tiene éxito", async () => {
      mockedRpc.mockResolvedValueOnce({
        data: [
          {
            pista_id: "pista-1",
            nombre_pista: "Pista Central",
            total_reservas: "12",
            porcentaje_ocupacion: "60.00",
          },
          {
            pista_id: "pista-2",
            nombre_pista: "Pista Cristal",
            total_reservas: 8,
            porcentaje_ocupacion: 40,
          },
        ],
        error: null,
      } as never);

      const res = await estadisticasService.getOcupacionPistas(CLUB_ID, RANGO);

      expect(mockedRpc).toHaveBeenCalledWith("get_club_ocupacion_pistas", {
        p_club_id: CLUB_ID,
        p_fecha_inicio: RANGO.fechaInicio,
        p_fecha_fin: RANGO.fechaFin,
      });
      expect(res).toEqual([
        {
          pista_id: "pista-1",
          nombre_pista: "Pista Central",
          total_reservas: 12,
          porcentaje_ocupacion: 60,
        },
        {
          pista_id: "pista-2",
          nombre_pista: "Pista Cristal",
          total_reservas: 8,
          porcentaje_ocupacion: 40,
        },
      ]);
    });

    it("lanza error explícito cuando la RPC falla", async () => {
      mockedRpc.mockResolvedValueOnce({
        data: null,
        error: { message: "RLS denegado" },
      } as never);

      await expect(
        estadisticasService.getOcupacionPistas(CLUB_ID, RANGO)
      ).rejects.toThrow("RLS denegado");
    });
  });

  describe("getFranjasHorarias", () => {
    it("devuelve las franjas horarias ordenadas cuando la RPC tiene éxito", async () => {
      mockedRpc.mockResolvedValueOnce({
        data: [
          { franja_hora: "09:00", total_reservas: 4 },
          { franja_hora: "18:00", total_reservas: "10" },
        ],
        error: null,
      } as never);

      const res = await estadisticasService.getFranjasHorarias(CLUB_ID, RANGO);

      expect(mockedRpc).toHaveBeenCalledWith("get_club_franjas_horarias", {
        p_club_id: CLUB_ID,
        p_fecha_inicio: RANGO.fechaInicio,
        p_fecha_fin: RANGO.fechaFin,
      });
      expect(res).toEqual([
        { franja_hora: "09:00", total_reservas: 4 },
        { franja_hora: "18:00", total_reservas: 10 },
      ]);
    });

    it("lanza error explícito cuando la RPC falla", async () => {
      mockedRpc.mockResolvedValueOnce({
        data: null,
        error: { message: "Error en franjas" },
      } as never);

      await expect(
        estadisticasService.getFranjasHorarias(CLUB_ID, RANGO)
      ).rejects.toThrow("Error en franjas");
    });
  });

  describe("getResumenIngresos", () => {
    it("devuelve el resumen de ingresos cuando la RPC devuelve fila", async () => {
      mockedRpc.mockResolvedValueOnce({
        data: [
          {
            total_ingresos: "480.50",
            total_reservas: "20",
            ticket_medio: "24.03",
          },
        ],
        error: null,
      } as never);

      const res = await estadisticasService.getResumenIngresos(CLUB_ID, RANGO);

      expect(mockedRpc).toHaveBeenCalledWith("get_club_ingresos_resumen", {
        p_club_id: CLUB_ID,
        p_fecha_inicio: RANGO.fechaInicio,
        p_fecha_fin: RANGO.fechaFin,
      });
      expect(res).toEqual({
        total_ingresos: 480.5,
        total_reservas: 20,
        ticket_medio: 24.03,
      });
    });

    it("devuelve ceros cuando la RPC no devuelve filas", async () => {
      mockedRpc.mockResolvedValueOnce({
        data: [],
        error: null,
      } as never);

      const res = await estadisticasService.getResumenIngresos(CLUB_ID, RANGO);

      expect(res).toEqual({
        total_ingresos: 0,
        total_reservas: 0,
        ticket_medio: 0,
      });
    });

    it("lanza error explícito cuando la RPC falla", async () => {
      mockedRpc.mockResolvedValueOnce({
        data: null,
        error: { message: "Fallo ingresos" },
      } as never);

      await expect(
        estadisticasService.getResumenIngresos(CLUB_ID, RANGO)
      ).rejects.toThrow("Fallo ingresos");
    });
  });

  describe("getDashboardClub", () => {
    it("agrega las tres métricas del club en paralelo", async () => {
      mockedRpc.mockImplementation(((fnName: string) => {
        if (fnName === "get_club_ocupacion_pistas") {
          return Promise.resolve({
            data: [
              {
                pista_id: "p1",
                nombre_pista: "Pista 1",
                total_reservas: 5,
                porcentaje_ocupacion: 100,
              },
            ],
            error: null,
          });
        }
        if (fnName === "get_club_franjas_horarias") {
          return Promise.resolve({
            data: [{ franja_hora: "10:00", total_reservas: 5 }],
            error: null,
          });
        }
        return Promise.resolve({
          data: [{ total_ingresos: 150, total_reservas: 5, ticket_medio: 30 }],
          error: null,
        });
      }) as never);

      const dashboard = await estadisticasService.getDashboardClub(
        CLUB_ID,
        RANGO
      );

      expect(dashboard).toEqual({
        ocupacionPistas: [
          {
            pista_id: "p1",
            nombre_pista: "Pista 1",
            total_reservas: 5,
            porcentaje_ocupacion: 100,
          },
        ],
        franjasHorarias: [{ franja_hora: "10:00", total_reservas: 5 }],
        resumenIngresos: {
          total_ingresos: 150,
          total_reservas: 5,
          ticket_medio: 30,
        },
      });
    });

    it("propaga el error si alguna de las RPCs falla", async () => {
      mockedRpc.mockImplementation(((fnName: string) => {
        if (fnName === "get_club_franjas_horarias") {
          return Promise.resolve({
            data: null,
            error: { message: "Error en dashboard" },
          });
        }
        return Promise.resolve({ data: [], error: null });
      }) as never);

      await expect(
        estadisticasService.getDashboardClub(CLUB_ID, RANGO)
      ).rejects.toThrow("Error en dashboard");
    });

    it("valida parámetros de entrada antes de invocar RPC", async () => {
      await expect(
        estadisticasService.getDashboardClub("", RANGO)
      ).rejects.toThrow("clubId es obligatorio");

      await expect(
        estadisticasService.getDashboardClub(CLUB_ID, {
          fechaInicio: "2026-12-31",
          fechaFin: "2026-12-01",
        })
      ).rejects.toThrow("fechaFin no puede ser anterior a fechaInicio");
    });
  });
});
