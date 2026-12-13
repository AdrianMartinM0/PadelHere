import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import Reservas from "../components/principales/Reservas";
import { ReservasClub } from "../components/principales/ReservasClub";
import {
  canCancelReserva,
  reservasService,
  ReservaItem,
} from "../supabase/reservas.service";
import { supabase } from "../supabase/client";

vi.mock("../supabase/client", () => ({
  supabase: {
    from: vi.fn(),
  },
}));

const FIXED_NOW = new Date("2026-12-15T10:00:00");

const baseReserva: ReservaItem = {
  id: "res-1",
  user_id: "user-1",
  club_id: "club-1",
  club_name: "Club Padel Norte",
  club_direccion: "Calle Mayor 1",
  pista_id: "pista-1",
  pista_nombre: "Pista 1",
  fecha: "2026-12-16",
  hora_inicio: "11:00",
  hora_fin: "12:30",
  estado: "confirmada",
  user_name: "Ana García",
  user_phone: "600111222",
};

describe("Reglas de cancelación y vistas de Reservas", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(FIXED_NOW);
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("canCancelReserva y cancelarReserva", () => {
    it("jugador: permite cancelar a +25h, bloquea a +12h y +24h exactas sin llamar a update()", async () => {
      const reserva25h: ReservaItem = {
        ...baseReserva,
        fecha: "2026-12-16",
        hora_inicio: "11:00",
        hora_fin: "12:30",
      };
      const reserva24hExacta: ReservaItem = {
        ...baseReserva,
        id: "res-24h",
        fecha: "2026-12-16",
        hora_inicio: "10:00",
        hora_fin: "11:30",
      };
      const reserva12h: ReservaItem = {
        ...baseReserva,
        id: "res-12h",
        fecha: "2026-12-15",
        hora_inicio: "22:00",
        hora_fin: "23:30",
      };

      expect(canCancelReserva(reserva25h, { isClub: false, now: FIXED_NOW })).toBe(true);
      expect(canCancelReserva(reserva24hExacta, { isClub: false, now: FIXED_NOW })).toBe(false);
      expect(canCancelReserva(reserva12h, { isClub: false, now: FIXED_NOW })).toBe(false);

      const updateSpy = vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) }));
      const singleMock = vi.fn().mockResolvedValue({ data: reserva12h, error: null });
      const eqSelectMock = vi.fn(() => ({ single: singleMock }));
      const selectMock = vi.fn(() => ({ eq: eqSelectMock }));

      vi.mocked(supabase.from).mockImplementation(() => ({
        select: selectMock,
        update: updateSpy,
      }) as unknown as ReturnType<typeof supabase.from>);

      const res12 = await reservasService.cancelarReserva("res-12h", {
        isClub: false,
        now: FIXED_NOW,
      });
      expect(res12.ok).toBe(false);
      expect(updateSpy).not.toHaveBeenCalled();

      singleMock.mockResolvedValueOnce({ data: reserva24hExacta, error: null });
      const res24 = await reservasService.cancelarReserva("res-24h", {
        isClub: false,
        now: FIXED_NOW,
      });
      expect(res24.ok).toBe(false);
      expect(updateSpy).not.toHaveBeenCalled();
    });

    it("club: permite cancelar a +2h (ok: true) y bloquea si ya es pasada", async () => {
      const reserva2h: ReservaItem = {
        ...baseReserva,
        id: "res-2h",
        fecha: "2026-12-15",
        hora_inicio: "12:00",
        hora_fin: "13:30",
      };
      const reservaPasada: ReservaItem = {
        ...baseReserva,
        id: "res-pasada",
        fecha: "2026-12-15",
        hora_inicio: "08:00",
        hora_fin: "09:30",
      };

      expect(canCancelReserva(reserva2h, { isClub: true, now: FIXED_NOW })).toBe(true);
      expect(canCancelReserva(reservaPasada, { isClub: true, now: FIXED_NOW })).toBe(false);

      const eqUpdateMock = vi.fn().mockResolvedValue({ error: null });
      const updateSpy = vi.fn(() => ({ eq: eqUpdateMock }));
      const singleMock = vi.fn().mockResolvedValue({ data: reserva2h, error: null });
      const eqSelectMock = vi.fn(() => ({ single: singleMock }));
      const selectMock = vi.fn(() => ({ eq: eqSelectMock }));

      vi.mocked(supabase.from).mockImplementation(() => ({
        select: selectMock,
        update: updateSpy,
      }) as unknown as ReturnType<typeof supabase.from>);

      const resClub2h = await reservasService.cancelarReserva("res-2h", {
        isClub: true,
        now: FIXED_NOW,
      });
      expect(resClub2h.ok).toBe(true);
      expect(updateSpy).toHaveBeenCalledTimes(1);

      singleMock.mockResolvedValueOnce({ data: reservaPasada, error: null });
      const resClubPasada = await reservasService.cancelarReserva("res-pasada", {
        isClub: true,
        now: FIXED_NOW,
      });
      expect(resClubPasada.ok).toBe(false);
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe("Vista Jugador (Reservas.tsx)", () => {
    it("separa pasadas de próximas, deshabilita +5h y abre ConfirmModal en +48h sin window.confirm", async () => {
      const confirmSpy = vi.spyOn(window, "confirm").mockImplementation(() => true);

      const reservasJugador: ReservaItem[] = [
        {
          ...baseReserva,
          id: "res-pasada",
          pista_nombre: "Pista Pasada",
          fecha: "2026-12-14",
          hora_inicio: "18:00",
          hora_fin: "19:30",
        },
        {
          ...baseReserva,
          id: "res-5h",
          pista_nombre: "Pista 5h",
          fecha: "2026-12-15",
          hora_inicio: "15:00",
          hora_fin: "16:30",
        },
        {
          ...baseReserva,
          id: "res-48h",
          pista_nombre: "Pista 48h",
          fecha: "2026-12-17",
          hora_inicio: "10:00",
          hora_fin: "11:30",
        },
      ];

      vi.spyOn(reservasService, "getUserReservas").mockResolvedValue(reservasJugador);
      const cancelSpy = vi
        .spyOn(reservasService, "cancelarReserva")
        .mockResolvedValue({ ok: true });

      render(
        <MemoryRouter>
          <AuthContext.Provider
            value={{
              userData: { id: "user-1", rol: "user" },
              clubData: null,
            } as never}
          >
            <Reservas />
          </AuthContext.Provider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Pista 48h")).toBeTruthy();
      });

      expect(screen.getByText("Próximas Reservas")).toBeTruthy();
      expect(screen.getByText("Reservas Pasadas")).toBeTruthy();
      expect(screen.getByText("Finalizada")).toBeTruthy();

      const disabledBtn = screen.getByRole("button", {
        name: /Cancelación no disponible/i,
      }) as HTMLButtonElement;
      expect(disabledBtn.disabled).toBe(true);

      const cancelBtns = screen.getAllByRole("button", { name: "Cancelar Reserva" });
      expect(cancelBtns).toHaveLength(1);

      fireEvent.click(cancelBtns[0]);
      expect(confirmSpy).not.toHaveBeenCalled();
      expect(screen.getByRole("dialog")).toBeTruthy();

      fireEvent.click(screen.getByRole("button", { name: "Sí, cancelar" }));
      await waitFor(() => {
        expect(cancelSpy).toHaveBeenCalledWith("res-48h", { isClub: false });
      });
    });
  });

  describe("Vista Club (ReservasClub.tsx)", () => {
    it("renderiza horas 09:30 - 11:00 sin NaN, muestra próximas/pasadas y cancela reserva a +2h con ConfirmModal", async () => {
      const reservasClub: ReservaItem[] = [
        {
          ...baseReserva,
          id: "club-res-2h",
          pista_nombre: "Pista Central",
          fecha: "2026-12-15",
          hora_inicio: "12:00",
          hora_fin: "13:30",
          nombre_reserva_manual: "Carlos Ruiz",
        },
        {
          ...baseReserva,
          id: "club-res-pasada",
          pista_nombre: "Pista Cristal",
          fecha: "2026-12-15",
          hora_inicio: "09:30",
          hora_fin: "11:00",
          hora_fin_str: undefined,
        } as ReservaItem,
      ];
      // Ajuste: 09:30 - 11:00 en 2026-12-15 es futura respecto a 10:00 porque hora_fin es 11:00.
      // Para que sea pasada, usamos 2026-12-14 con 09:30 - 11:00.
      reservasClub[1].fecha = "2026-12-14";

      vi.spyOn(reservasService, "getAllReservasByClub").mockResolvedValue(reservasClub);
      const cancelSpy = vi
        .spyOn(reservasService, "cancelarReserva")
        .mockResolvedValue({ ok: true });

      render(
        <MemoryRouter>
          <AuthContext.Provider
            value={{
              userData: { id: "club-user-1", rol: "club" },
              clubData: { id: "club-1" },
            } as never}
          >
            <ReservasClub />
          </AuthContext.Provider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Pista Central")).toBeTruthy();
      });

      expect(screen.getByText("09:30 - 11:00")).toBeTruthy();
      expect(screen.queryByText(/NaN/)).toBeNull();
      expect(screen.getByText("Próximas Reservas del Club")).toBeTruthy();
      expect(screen.getByText("Reservas Pasadas")).toBeTruthy();

      const cancelBtns = screen.getAllByRole("button", { name: "Cancelar Reserva" });
      expect(cancelBtns).toHaveLength(1);

      fireEvent.click(cancelBtns[0]);
      expect(screen.getByRole("dialog")).toBeTruthy();

      fireEvent.click(screen.getByRole("button", { name: "Sí, cancelar" }));
      await waitFor(() => {
        expect(cancelSpy).toHaveBeenCalledWith("club-res-2h", { isClub: true });
      });
    });
  });
});
