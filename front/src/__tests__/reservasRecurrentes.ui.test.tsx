import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AuthContext } from "../context/AuthContext";
import { ReservasRecurrentes } from "../components/principales/ReservasRecurrentes";
import { reservasService, ReservaRecurrente } from "../supabase/reservas.service";

vi.mock("../supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
    },
  },
}));

vi.mock("../supabase/reservas.service", () => ({
  reservasService: {
    listarReservasRecurrentes: vi.fn(),
    crearReservaRecurrente: vi.fn(),
    actualizarEstadoReservaRecurrente: vi.fn(),
    agregarExcepcionReservaRecurrente: vi.fn(),
    quitarExcepcionReservaRecurrente: vi.fn(),
  },
}));

const mockSerieBase: ReservaRecurrente = {
  id: "rec-1",
  club_id: "club-1",
  pista_id: "pista-1",
  usuario_id: "club-1",
  dia_semana: 1,
  hora_inicio: "18:00",
  hora_fin: "19:30",
  fecha_inicio: "2026-05-01",
  fecha_fin: null,
  excepciones: ["2026-05-11"],
  estado: "activa",
};

const renderWithClubAuth = () =>
  render(
    <AuthContext.Provider
      value={{
        isLoggedIn: true,
        token: "tok",
        email: "club@test.com",
        userType: "club",
        userData: { id: "club-1", is_club: true },
        clubData: { id: "club-1" },
        reservaIds: [],
        loading: false,
        login: vi.fn(),
        logout: vi.fn(),
        setReservaIds: vi.fn(),
        setUserData: vi.fn(),
        setClubData: vi.fn(),
        setIsLoggedIn: vi.fn(),
        refreshUserData: vi.fn(),
        updateUserLevel: vi.fn(),
      }}
    >
      <ReservasRecurrentes />
    </AuthContext.Provider>
  );

describe("ReservasRecurrentes UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderiza el listado de reservas recurrentes y permite crear una nueva serie", async () => {
    vi.mocked(reservasService.listarReservasRecurrentes).mockResolvedValue([
      mockSerieBase,
    ]);
    const nuevaSerie: ReservaRecurrente = {
      ...mockSerieBase,
      id: "rec-2",
      pista_id: "pista-2",
      excepciones: [],
    };
    vi.mocked(reservasService.crearReservaRecurrente).mockResolvedValue(
      nuevaSerie
    );

    renderWithClubAuth();

    expect(await screen.findByText(/Pista pista-1 — Lunes/i)).toBeTruthy();
    expect(screen.getByText("2026-05-11")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Pista"), {
      target: { value: "pista-2" },
    });
    fireEvent.change(screen.getByLabelText("Fecha inicio"), {
      target: { value: "2026-06-01" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Crear Reserva Recurrente/i })
    );

    await waitFor(() => {
      expect(reservasService.crearReservaRecurrente).toHaveBeenCalledWith({
        club_id: "club-1",
        pista_id: "pista-2",
        usuario_id: "club-1",
        dia_semana: 1,
        hora_inicio: "18:00",
        hora_fin: "19:30",
        fecha_inicio: "2026-06-01",
        fecha_fin: null,
      });
    });

    expect(await screen.findByText(/Pista pista-2 — Lunes/i)).toBeTruthy();
  });

  it("permite añadir y quitar fechas de excepción y cambiar el estado", async () => {
    vi.mocked(reservasService.listarReservasRecurrentes).mockResolvedValue([
      mockSerieBase,
    ]);
    vi.mocked(reservasService.agregarExcepcionReservaRecurrente).mockResolvedValue({
      ...mockSerieBase,
      excepciones: ["2026-05-11", "2026-05-18"],
    });
    vi.mocked(reservasService.quitarExcepcionReservaRecurrente).mockResolvedValue({
      ...mockSerieBase,
      excepciones: ["2026-05-18"],
    });
    vi.mocked(reservasService.actualizarEstadoReservaRecurrente).mockResolvedValue({
      ...mockSerieBase,
      excepciones: ["2026-05-18"],
      estado: "pausada",
    });

    renderWithClubAuth();

    await screen.findByText(/Pista pista-1 — Lunes/i);

    fireEvent.change(screen.getByLabelText("Nueva excepción para rec-1"), {
      target: { value: "2026-05-18" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Añadir excepción/i }));

    await waitFor(() => {
      expect(reservasService.agregarExcepcionReservaRecurrente).toHaveBeenCalledWith(
        "rec-1",
        "2026-05-18"
      );
    });
    expect(await screen.findByText("2026-05-18")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Quitar excepción 2026-05-11" }));
    await waitFor(() => {
      expect(reservasService.quitarExcepcionReservaRecurrente).toHaveBeenCalledWith(
        "rec-1",
        "2026-05-11"
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    await waitFor(() => {
      expect(reservasService.actualizarEstadoReservaRecurrente).toHaveBeenCalledWith(
        "rec-1",
        "pausada"
      );
    });
  });
});
