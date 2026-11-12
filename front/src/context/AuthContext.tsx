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
  login: (token?: string, isClub?: boolean) => Promise<void> | void;
  logout: () => Promise<void>;
  setReservaIds: React.Dispatch<React.SetStateAction<string[]>>;
  setUserData: React.Dispatch<React.SetStateAction<any | null>>;
  setClubData: React.Dispatch<React.SetStateAction<any | null>>;
  setIsLoggedIn: React.Dispatch<React.SetStateAction<boolean>>;
  refreshUserData: () => Promise<void>;
  updateUserLevel: (newLevel: number) => Promise<void>;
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

  const refreshUserData = async () => {
    try {
      const profile = await authService.getCurrentProfile();
      if (profile) {
        setUserData(profile);
        const isClubUser = profile.is_club === true;
        setUserType(isClubUser ? "club" : "user");
        if (isClubUser) setClubData(profile);
      }
    } catch (error) {
      console.error("Error cargando perfil desde Supabase:", error);
    }
  };

  const handleSession = async (session: any) => {
    if (session) {
      setToken(session.access_token);
      setEmail(session.user.email ?? null);
      setIsLoggedIn(true);
      await refreshUserData();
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

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }: any) => {
      handleSession(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: any, session: any) => {
      handleSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const login = async (_newToken?: string, _isClub = false) => {
    await refreshUserData();
  };

  const logout = async () => {
    await authService.logout();
  };

  const updateUserLevel = async (newLevel: number) => {
    if (!userData?.id) return;
    const { error } = await supabase
      .from("profiles")
      .update({ nivel: newLevel })
      .eq("id", userData.id);
    if (!error) {
      setUserData((prev: any) => (prev ? { ...prev, nivel: newLevel } : prev));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isLoggedIn,
        token,
        email,
        userType,
        userData,
        clubData,
        reservaIds,
        loading,
        login,
        logout,
        setReservaIds,
        setUserData,
        setClubData,
        setIsLoggedIn,
        refreshUserData,
        updateUserLevel,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
