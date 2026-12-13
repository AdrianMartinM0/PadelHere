import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import { AuthContext, type AuthContextType, type ClubProfileData, type UserProfile } from "../context/AuthContext";
import ClubProfile from "../components/Profile/Club/ClubProfile";
import HeaderConLog from "../components/header/HeaderConLog";
import { clubsService } from "../supabase/clubs.service";

const { mockSupabaseFrom } = vi.hoisted(() => ({
  mockSupabaseFrom: vi.fn(),
}));

vi.mock("../supabase/client", () => ({
  supabase: {
    from: mockSupabaseFrom,
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
    storage: {
      from: vi.fn(),
    },
  },
}));

vi.mock("../supabase/clubs.service", () => ({
  clubsService: {
    getClubs: vi.fn().mockResolvedValue([]),
    getAllClubs: vi.fn().mockResolvedValue([]),
    getClubById: vi.fn().mockResolvedValue(null),
    getClubByOwnerOrEmail: vi.fn().mockResolvedValue(null),
    updateClubProfile: vi.fn().mockResolvedValue({
      id: "club-1",
      name: "Club Actualizado",
      ciudad: "Madrid",
      direccion: "Calle Pádel 1",
      desc_club: "Descripción",
    }),
    uploadClubAvatar: vi.fn().mockResolvedValue("https://example.com/avatar.png"),
    deleteClubAccount: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock("../components/Profile/Club/Pistas", () => ({
  default: ({ clubId }: { clubId: string }) => (
    <div data-testid="pistas-mock">Pistas de {clubId}</div>
  ),
}));

vi.mock("../components/principales/Torneos", () => ({
  Torneos: () => <div>Vista Torneos</div>,
}));

vi.mock("../components/principales/ReservasRecurrentes", () => ({
  ReservasRecurrentes: () => <div>Vista Recurrentes</div>,
}));

vi.mock("../components/principales/Jugar", () => ({
  default: () => <div>Vista Jugar</div>,
}));

vi.mock("../components/principales/Clubs", () => ({
  default: () => <div>Vista Clubs</div>,
}));

vi.mock("../components/principales/EstadisticasClub", () => ({
  EstadisticasClub: () => <div>Vista Estadísticas</div>,
}));

vi.mock("../components/formsIni/Login", () => ({
  default: () => <div>Pantalla Login</div>,
}));

function buildAuthValue(overrides: Partial<AuthContextType> = {}): AuthContextType {
  return {
    isLoggedIn: false,
    token: null,
    email: null,
    userType: null,
    userData: null,
    clubData: null,
    reservaIds: [],
    loading: false,
    login: vi.fn(),
    logout: vi.fn().mockResolvedValue(undefined),
    setReservaIds: vi.fn(),
    setUserData: vi.fn(),
    setClubData: vi.fn(),
    setIsLoggedIn: vi.fn(),
    refreshUserData: vi.fn().mockResolvedValue(undefined),
    updateUserLevel: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("Auth, ClubProfile, RBAC y HeaderConLog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirige a /sesion/login al entrar sin sesión a /app/profile", () => {
    render(
      <MemoryRouter initialEntries={["/app/profile"]}>
        <AuthContext.Provider value={buildAuthValue({ loading: false, isLoggedIn: false })}>
          <App />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(screen.getByText("Pantalla Login")).toBeTruthy();
  });

  it("carga ClubProfile con clubData válido y guarda usando clubsService.updateClubProfile sin llamar a supabase.from", async () => {
    const clubData: ClubProfileData = {
      id: "club-1",
      name: "Padel Central",
      ciudad: "Madrid",
      direccion: "Av. Principal 10",
      tel: 600123123,
      desc_club: "Club indoor",
    };

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={buildAuthValue({
            isLoggedIn: true,
            userType: "club",
            email: "club@padelhere.com",
            clubData,
          })}
        >
          <ClubProfile />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(screen.getByText("Padel Central")).toBeTruthy();
    expect(screen.getByTestId("pistas-mock")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Editar perfil/i }));
    const nameInput = screen.getByDisplayValue("Padel Central");
    fireEvent.change(nameInput, { target: { value: "Club Actualizado" } });
    fireEvent.click(screen.getByRole("button", { name: /Guardar cambios/i }));

    await waitFor(() => {
      expect(clubsService.updateClubProfile).toHaveBeenCalledWith(
        "club-1",
        expect.objectContaining({ name: "Club Actualizado" })
      );
    });
    expect(mockSupabaseFrom).not.toHaveBeenCalled();
  });

  it("muestra aviso de pendiente de activación en ClubProfile cuando isPendingActivation es true", () => {
    const pendingClub: ClubProfileData = {
      id: "pending-1",
      name: "Club Nuevo",
      email: "nuevo@club.com",
      isPendingActivation: true,
    };

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={buildAuthValue({
            isLoggedIn: true,
            userType: "club",
            clubData: pendingClub,
          })}
        >
          <ClubProfile />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Solicitud pendiente de activación/i)).toBeTruthy();
    expect(screen.queryByTestId("pistas-mock")).toBeNull();
  });

  it("aplica RBAC en rutas: club_admin en /app/clubs -> /app/profile, player en /app/estadisticas -> /app/jugar, ambos acceden a torneos y recurrentes", () => {
    const clubAuth = buildAuthValue({
      isLoggedIn: true,
      userType: "club",
      userData: { id: "c-1", role: "club_admin", level: 1000 },
      clubData: { id: "c-1", name: "Mi Club" },
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={["/app/clubs"]}>
        <AuthContext.Provider value={clubAuth}>
          <App />
        </AuthContext.Provider>
      </MemoryRouter>
    );
    expect(screen.getByText("Mi Club")).toBeTruthy();
    expect(screen.queryByText("Vista Clubs")).toBeNull();
    unmount();

    const playerAuth = buildAuthValue({
      isLoggedIn: true,
      userType: "user",
      userData: { id: "p-1", role: "player", level: 1450 },
    });

    const { unmount: unmountPlayer } = render(
      <MemoryRouter initialEntries={["/app/estadisticas"]}>
        <AuthContext.Provider value={playerAuth}>
          <App />
        </AuthContext.Provider>
      </MemoryRouter>
    );
    expect(screen.getByText("Vista Jugar")).toBeTruthy();
    expect(screen.queryByText("Vista Estadísticas")).toBeNull();
    unmountPlayer();

    const { unmount: unmountTorneos } = render(
      <MemoryRouter initialEntries={["/app/torneos"]}>
        <AuthContext.Provider value={clubAuth}>
          <App />
        </AuthContext.Provider>
      </MemoryRouter>
    );
    expect(screen.getByText("Vista Torneos")).toBeTruthy();
    unmountTorneos();

    render(
      <MemoryRouter initialEntries={["/app/reservas-recurrentes"]}>
        <AuthContext.Provider value={playerAuth}>
          <App />
        </AuthContext.Provider>
      </MemoryRouter>
    );
    expect(screen.getByText("Vista Recurrentes")).toBeTruthy();
  });

  it("HeaderConLog muestra enlaces por rol, Nv. 1450 y menú hamburguesa desplegable", () => {
    const playerData: UserProfile = {
      id: "u-1",
      name: "Carlos",
      email: "carlos@padelhere.com",
      level: 1450,
      role: "player",
    };

    const { unmount } = render(
      <MemoryRouter>
        <AuthContext.Provider
          value={buildAuthValue({
            isLoggedIn: true,
            userType: "user",
            userData: playerData,
          })}
        >
          <HeaderConLog />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(screen.getByText("Nv. 1450")).toBeTruthy();
    expect(screen.getByText("Torneos")).toBeTruthy();
    expect(screen.getByText("Recurrentes")).toBeTruthy();
    expect(screen.getByText("Chats")).toBeTruthy();

    const menuButton = screen.getByRole("button", { name: /Abrir menú/i });
    fireEvent.click(menuButton);
    expect(screen.getByRole("button", { name: /Cerrar menú/i })).toBeTruthy();
    unmount();

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={buildAuthValue({
            isLoggedIn: true,
            userType: "club",
            userData: { id: "c-1", name: "Club Top", level: 1000, role: "club_admin" },
          })}
        >
          <HeaderConLog />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(screen.getByText("Estadísticas")).toBeTruthy();
    expect(screen.queryByText("Clubes")).toBeNull();
  });
});
