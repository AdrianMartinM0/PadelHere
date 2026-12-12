import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import React from "react";
import { AuthContext } from "../context/AuthContext";
import { EstadisticasClub } from "../components/principales/EstadisticasClub";
import {
  DashboardEstadisticasClub,
  estadisticasService,
} from "../supabase/estadisticas.service";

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

vi.mock("../supabase/estadisticas.service", () => ({
  estadisticasService: {
    getDashboardClub: vi.fn(),
  },
}));

const mockDashboard: DashboardEstadisticasClub = {
  resumenIngresos: {
    total_ingresos: 1250.5,
    total_reservas: 25,
    ticket_medio: 50.02,
  },
  ocupacionPistas: [
    {
      pista_id: "pista-1",
      nombre_pista: "Pista Central",
      total_reservas: 15,
      porcentaje_ocupacion: 75,
    },
    {
      pista_id: "pista-2",
      nombre_pista: "Pista Cristal",
      total_reservas: 10,
      porcentaje_ocupacion: 50,
    },
  ],
  franjasHorarias: [
    {
      franja_hora: "18:00 - 19:00",
      total_reservas: 12,
    },
    {
      franja_hora: "19:00 - 20:00",
      total_reservas: 13,
    },
  ],
};

function renderWithClubAuth() {
  const authValue: React.ContextType<typeof AuthContext> = {
    isLoggedIn: true,
    token: "mock-token",
    email: "club@padelhere.com",
    userType: "club",
    userData: { id: "club-123", is_club: true },
    clubData: { id: "club-123", nombre: "Club PadelHere" },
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
  };

  return render(
    <AuthContext.Provider value={authValue}>
      <EstadisticasClub />
    </AuthContext.Provider>
  );
}

describe("EstadisticasClub", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderiza métricas de ingresos, ocupación de pistas y franjas horarias", async () => {
    vi.mocked(estadisticasService.getDashboardClub).mockResolvedValueOnce(
      mockDashboard
    );

    renderWithClubAuth();

    await waitFor(() => {
      expect(screen.getByText("1250.50 €")).toBeTruthy();
    });

    expect(screen.getByText("25")).toBeTruthy();
    expect(screen.getByText("50.02 €")).toBeTruthy();
    expect(screen.getByText("Pista Central")).toBeTruthy();
    expect(screen.getByText("75.0%")).toBeTruthy();
    expect(screen.getByText("Pista Cristal")).toBeTruthy();
    expect(screen.getByText("50.0%")).toBeTruthy();
    expect(screen.getByText("18:00 - 19:00")).toBeTruthy();
    expect(screen.getByText("12 reservas")).toBeTruthy();
    expect(screen.getByText("19:00 - 20:00")).toBeTruthy();
    expect(screen.getByText("13 reservas")).toBeTruthy();

    expect(estadisticasService.getDashboardClub).toHaveBeenCalledTimes(1);
    expect(estadisticasService.getDashboardClub).toHaveBeenCalledWith(
      "club-123",
      expect.objectContaining({
        fechaInicio: expect.any(String),
        fechaFin: expect.any(String),
      })
    );
  });

  it("muestra estado de error cuando falla la carga de estadísticas", async () => {
    vi.mocked(estadisticasService.getDashboardClub).mockRejectedValueOnce(
      new Error("Fallo de conexión con RPC")
    );

    renderWithClubAuth();

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeTruthy();
    });

    expect(screen.getByRole("alert").textContent).toContain(
      "Fallo de conexión con RPC"
    );
  });

  it("recarga estadísticas al cambiar el rango de fechas", async () => {
    vi.mocked(estadisticasService.getDashboardClub).mockResolvedValue(
      mockDashboard
    );

    renderWithClubAuth();

    await waitFor(() => {
      expect(estadisticasService.getDashboardClub).toHaveBeenCalledTimes(1);
    });

    const inputInicio = screen.getByLabelText("Fecha inicio");
    fireEvent.change(inputInicio, { target: { value: "2026-01-01" } });

    await waitFor(() => {
      expect(estadisticasService.getDashboardClub).toHaveBeenCalledTimes(2);
    });
  });
});
