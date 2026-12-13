import React, { createContext, useState, useEffect, ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../supabase/client";
import { authService } from "../supabase/auth.service";
import { clubsService, type Club } from "../supabase/clubs.service";

export interface UserProfile {
  id: string;
  email?: string;
  name?: string;
  tel?: string | number;
  level?: number;
  nivel?: number;
  is_club?: boolean;
  role?: string;
  avatar_url?: string;
  img_perfil?: string;
  desc?: string;
  description?: string;
  [key: string]: unknown;
}

export interface ClubProfileData extends Partial<Club> {
  id: string;
  name?: string;
  email?: string;
  isPendingActivation?: boolean;
}

export interface AuthContextType {
  isLoggedIn: boolean;
  token: string | null;
  email: string | null;
  userType: "user" | "club" | null;
  userData: UserProfile | null;
  clubData: ClubProfileData | null;
  reservaIds: string[];
  loading: boolean;
  login: (token?: string, isClub?: boolean) => Promise<void> | void;
  logout: () => Promise<void>;
  setReservaIds: React.Dispatch<React.SetStateAction<string[]>>;
  setUserData: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  setClubData: React.Dispatch<React.SetStateAction<ClubProfileData | null>>;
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
  const [userData, setUserData] = useState<UserProfile | null>(null);
  const [clubData, setClubData] = useState<ClubProfileData | null>(null);
  const [reservaIds, setReservaIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshUserData = async () => {
    try {
      const profile = (await authService.getCurrentProfile()) as Record<string, unknown> | null;
      if (!profile) {
        setUserData(null);
        setClubData(null);
        setUserType(null);
        setIsLoggedIn(false);
        return;
      }

      const normalizedLevel =
        typeof profile.level === "number"
          ? profile.level
          : typeof profile.nivel === "number"
            ? profile.nivel
            : 1000;

      const typedProfile: UserProfile = {
        ...profile,
        id: String(profile.id),
        email: typeof profile.email === "string" ? profile.email : undefined,
        name: typeof profile.name === "string" ? profile.name : undefined,
        level: normalizedLevel,
        is_club: typeof profile.is_club === "boolean" ? profile.is_club : undefined,
        role: typeof profile.role === "string" ? profile.role : undefined,
      };

      setUserData(typedProfile);

      const isClubUser =
        typedProfile.is_club === true ||
        typedProfile.role === "club_admin" ||
        typedProfile.role === "club";

      setUserType(isClubUser ? "club" : "user");

      if (isClubUser) {
        const club = await clubsService.getClubByOwnerOrEmail(
          typedProfile.id,
          typedProfile.email
        );
        if (club) {
          setClubData(club);
        } else {
          setClubData({
            id: typedProfile.id,
            name: typedProfile.name || "Mi Club",
            email: typedProfile.email,
            isPendingActivation: true,
          });
        }
      } else {
        setClubData(null);
      }
    } catch (error) {
      console.error("Error cargando perfil desde Supabase:", error);
    }
  };

  const handleSession = async (session: Session | null) => {
    try {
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
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      handleSession(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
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
      .update({ level: newLevel })
      .eq("id", userData.id);
    if (!error) {
      setUserData((prev) => (prev ? { ...prev, level: newLevel } : prev));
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
