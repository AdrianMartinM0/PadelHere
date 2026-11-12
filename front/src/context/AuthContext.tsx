import React, { createContext, useState, useEffect, ReactNode } from "react";
import { supabase } from "../supabase/client";
import { authService } from "../supabase/auth.service";

interface AuthContextType {
  isLoggedIn: boolean;
  token: string | null;
  email: string | null;
  userType: "user" | "club" | null;
  userData: any | null;
  clubData: any | null;
  reservaIds: string[];
  loading: boolean;
  login: (token: string, isClub?: boolean) => void;
  logout: () => void;
  setReservaIds: (ids: string[]) => void;
}

export const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [userType, setUserType] = useState<"user" | "club" | null>(null);
  const [userData, setUserData] = useState<any | null>(null);
  const [clubData, setClubData] = useState<any | null>(null);
  const [reservaIds, setReservaIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Cargar sesión inicial
    supabase.auth.getSession().then(({ data: { session } }) => {
      handleSession(session);
    });

    // 2. Escuchar cambios de autenticación en tiempo real
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      handleSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSession = async (session: any) => {
    if (session) {
      setToken(session.access_token);
      setEmail(session.user.email);
      setIsLoggedIn(true);
      
      try {
        const profile = await authService.getCurrentProfile();
        if (profile) {
          setUserData(profile);
          // Asumimos que el perfil tiene un flag is_club o similar. Ajústalo según tu BD.
          const isClubUser = profile.is_club === true; 
          setUserType(isClubUser ? "club" : "user");
          if (isClubUser) setClubData(profile);
        }
      } catch (error) {
        console.error("Error cargando perfil desde Supabase:", error);
      }
    } else {
      setToken(null);
      setEmail(null);
      setIsLoggedIn(false);
      setUserData(null);
      setClubData(null);
      setUserType(null);
    }
    setLoading(false);
  };

  const login = async (newToken: string, isClub = false) => {
    // Ya no hacemos set manual. Supabase onAuthStateChange se encarga de todo.
  };

  const logout = async () => {
    await authService.logout();
  };

  return (
    <AuthContext.Provider value={{
      isLoggedIn, token, email, userType, userData, clubData,
      reservaIds, loading, login, logout, setReservaIds
    }}>
      {children}
    </AuthContext.Provider>
  );
};
