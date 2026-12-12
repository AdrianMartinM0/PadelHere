import React, { useContext } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";

export type UiRole = "superadmin" | "club_admin" | "player";

export function resolveUserRole(
  userType?: "user" | "club" | null,
  userDataRole?: string | null
): UiRole {
  if (userDataRole === "superadmin") {
    return "superadmin";
  }
  if (userDataRole === "club_admin" || userDataRole === "club") {
    return "club_admin";
  }
  if (userDataRole === "player" || userDataRole === "user") {
    return "player";
  }
  if (userType === "club") {
    return "club_admin";
  }
  return "player";
}

export interface RoleGuardProps {
  allowedRoles: UiRole[];
  children?: React.ReactNode;
  fallback?: React.ReactNode;
  redirectTo?: string;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({
  allowedRoles,
  children,
  fallback,
  redirectTo = "/sesion/login",
}) => {
  const { isLoggedIn, loading, userType, userData } = useContext(AuthContext);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8 text-sm text-gray-500">
        Verificando permisos...
      </div>
    );
  }

  if (!isLoggedIn) {
    return <Navigate to={redirectTo} replace />;
  }

  const userDataRole =
    userData && typeof userData.role === "string" ? userData.role : null;
  const effectiveRole = resolveUserRole(userType, userDataRole);

  if (!allowedRoles.includes(effectiveRole)) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }

    return (
      <div className="mx-auto my-12 max-w-md rounded-xl border border-red-200 bg-red-50 p-6 text-center shadow-sm">
        <h2 className="text-lg font-semibold text-red-800">Acceso denegado</h2>
        <p className="mt-2 text-sm text-red-700">
          No tienes permisos suficientes para acceder a esta sección.
        </p>
      </div>
    );
  }

  return children ? <>{children}</> : <Outlet />;
};
