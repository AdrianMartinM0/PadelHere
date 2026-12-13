import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { RoleGuard, resolveUserRole } from "../components/auth/RoleGuard";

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

interface AuthOverrides {
  isLoggedIn?: boolean;
  loading?: boolean;
  userType?: "user" | "club" | null;
  userData?: { id: string; role?: string } | null;
}

function renderWithAuthAndRouter(
  ui: React.ReactElement,
  overrides: AuthOverrides = {},
  initialEntry = "/protegida"
) {
  return render(
    <AuthContext.Provider
      value={{
        isLoggedIn: overrides.isLoggedIn ?? true,
        token: overrides.isLoggedIn === false ? null : "tok",
        email: overrides.isLoggedIn === false ? null : "test@padelhere.com",
        userType: overrides.userType ?? "user",
        userData: overrides.userData ?? { id: "u-1", role: "player" },
        clubData: null,
        reservaIds: [],
        loading: overrides.loading ?? false,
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
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/sesion/login" element={<div>Pantalla Login</div>} />
          <Route path="/custom-login" element={<div>Login Personalizado</div>} />
          <Route path="/app/jugar" element={<div>Home Jugador</div>} />
          <Route path="/app/profile" element={<div>Home Club</div>} />
          <Route path="/protegida" element={ui} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe("resolveUserRole", () => {
  it("normaliza roles nuevos y legacy correctamente", () => {
    expect(resolveUserRole("user", "superadmin")).toBe("superadmin");
    expect(resolveUserRole("club", "club_admin")).toBe("club_admin");
    expect(resolveUserRole("user", "club")).toBe("club_admin");
    expect(resolveUserRole("club", undefined)).toBe("club_admin");
    expect(resolveUserRole("user", "player")).toBe("player");
    expect(resolveUserRole("user", "user")).toBe("player");
    expect(resolveUserRole(null, undefined)).toBe("player");
  });
});

describe("RoleGuard", () => {
  it("redirige a /sesion/login cuando el usuario no está autenticado", () => {
    renderWithAuthAndRouter(
      <RoleGuard allowedRoles={["player"]}>
        <div>Contenido Protegido</div>
      </RoleGuard>,
      { isLoggedIn: false, userType: null, userData: null }
    );

    expect(screen.getByText("Pantalla Login")).toBeTruthy();
    expect(screen.queryByText("Contenido Protegido")).toBeNull();
  });

  it("permite acceso a player cuando player está en allowedRoles", () => {
    renderWithAuthAndRouter(
      <RoleGuard allowedRoles={["player", "club_admin"]}>
        <div>Zona Jugador</div>
      </RoleGuard>,
      { isLoggedIn: true, userType: "user", userData: { id: "u-1", role: "user" } }
    );

    expect(screen.getByText("Zona Jugador")).toBeTruthy();
  });

  it("permite acceso a club_admin incluyendo rol legacy club", () => {
    renderWithAuthAndRouter(
      <RoleGuard allowedRoles={["club_admin"]}>
        <div>Panel Club</div>
      </RoleGuard>,
      { isLoggedIn: true, userType: "club", userData: { id: "c-1", role: "club" } }
    );

    expect(screen.getByText("Panel Club")).toBeTruthy();
  });

  it("permite acceso a superadmin y redirige automáticamente por rol cuando no hay fallback", () => {
    renderWithAuthAndRouter(
      <RoleGuard allowedRoles={["superadmin"]}>
        <div>Panel Superadmin</div>
      </RoleGuard>,
      { isLoggedIn: true, userType: "user", userData: { id: "sa-1", role: "superadmin" } }
    );

    expect(screen.getByText("Panel Superadmin")).toBeTruthy();

    renderWithAuthAndRouter(
      <RoleGuard allowedRoles={["superadmin"]}>
        <div>Solo Admin</div>
      </RoleGuard>,
      { isLoggedIn: true, userType: "user", userData: { id: "u-2", role: "player" } }
    );

    expect(screen.getByText("Home Jugador")).toBeTruthy();
    expect(screen.queryByText("Solo Admin")).toBeNull();
  });

  it("redirige a club_admin a /app/profile cuando entra a ruta no permitida sin fallback", () => {
    renderWithAuthAndRouter(
      <RoleGuard allowedRoles={["player"]}>
        <div>Solo Jugador</div>
      </RoleGuard>,
      { isLoggedIn: true, userType: "club", userData: { id: "c-2", role: "club_admin" } }
    );

    expect(screen.getByText("Home Club")).toBeTruthy();
    expect(screen.queryByText("Solo Jugador")).toBeNull();
  });
});
