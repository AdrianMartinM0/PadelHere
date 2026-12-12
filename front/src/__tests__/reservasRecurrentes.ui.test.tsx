import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AuthContext } from "../context/AuthContext";
import { ReservasRecurrentes } from "../components/principales/ReservasRecurrentes";
import { reservasService, ReservaRecurrente } from "../supabase/reservas.service";

vi.mock("../supabase/client", () => ({
  supabase: {},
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

const mockSerie: ReservaRecurrente = {
  id: "rec-1",
  club_id: "club-1",
  pista_id: "pista-1",
  usuario_id: "club-1",
  dia_semana: 1,
  hora_inicio: "18:00",
  hora_fin: "19:30",
  fecha_inicio: "2026-05-04",
  fecha_fin: null,
  excepciones: ["2026-05-11"],
  estado: "activa",
};

const renderWithAuth = () =>
  render(
    <AuthContext.Provider
      value={{
        isLoggedIn: true,
        token: "tok",
        email: "club@test.com",
        userType: "club",
        userData: { id: "club-1" },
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

  it("renderiza el listado de series recurrentes y permite crear y gestionar excepciones", async () => {
    vi.mocked(reservasService.listarReservasRecurrentes).mockResolvedValue([mockSerie]);
    vi.mocked(reservasService.crearReservaRecurrente).mockResolvedValue({
      ...mockSerie,
      id: "rec-2",
      pista_id: "pista-2",
      excepciones: [],
    });
    vi.mocked(reservasService.agregarExcepcionReservaRecurrente).mockResolvedValue({
      ...mockSerie,
      excepciones: ["2026-05-11", "2026-05-18"],
    });
    vi.mocked(reservasService.quitarExcepcionReservaRecurrente).mockResolvedValue({
      ...mockSerie,
      excepciones: ["2026-05-18"],
    });

    renderWithAuth();

    expect(await screen.findByText(/Lunes · 18:00 - 19:30/i)).toBeTruthy();
    expect(screen.getByText("2026-05-11")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Pista ID"), { target: { value: "pista-2" } });
    fireEvent.change(screen.getByLabelText("Fecha inicio"), { target: { value: "2026-06-01" } });
    fireEvent.click(screen.getByRole("button", { name: /Crear reserva recurrente/i }));

    await waitFor(() => {
      expect(reservasService.crearReservaRecurrente).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText(/Pista: pista-2/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Nueva excepción para rec-1"), {
      target: { value: "2026-05-18" },
    });
    const addButtons = screen.getAllByRole("button", { name: /Añadir excepción/i });
    fireEvent.click(addButtons[1]);

    await waitFor(() => {
      expect(reservasService.agregarExcepcionReservaRecurrente).toHaveBeenCalledWith(
        "rec-1",
        "2026-05-18"
      );
    });

    fireEvent.click(screen.getByLabelText("Quitar excepción 2026-05-11"));
    await waitFor(() => {
      expect(reservasService.quitarExcepcionReservaRecurrente).toHaveBeenCalledWith(
        "rec-1",
        "2026-05-11"
      );
    });
  });
});
