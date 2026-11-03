import React, { createContext, useState, useEffect } from "react";
import { supabase } from "../supabase/client";

export type UserData = {
  id: string;
  name?: string;
  email?: string;
  level?: number;
  desc?: string;
  avatar_url?: string;
  img_perfil?: string;
  role?: string;
  club_id?: string;
  [key: string]: any;
};

export type ClubData = {
  id: string;
  name?: string;
  email?: string;
  direccion?: string;
  ciudad?: string;
  tel?: number;
  desc?: string;
  desc_club?: string;
  img_perfil?: string;
  [key: string]: any;
};

export type AuthContextType = {
  isLoggedIn: boolean;
  setIsLoggedIn: React.Dispatch<React.SetStateAction<boolean>>;
  loading: boolean;
  token: string | null;
  email: string | null;
  userData: UserData | null;
  setUserData: React.Dispatch<React.SetStateAction<UserData | null>>;
  clubData: ClubData | null;
  setClubData: React.Dispatch<React.SetStateAction<ClubData | null>>;
  userType: "user" | "club" | null;
  setUserType: React.Dispatch<React.SetStateAction<"user" | "club" | null>>;
  reservaIds: string[];
  setReservaIds: React.Dispatch<React.SetStateAction<string[]>>;
  refreshUserData: () => Promise<void>;
  updateUserLevel: (newLevel: number) => Promise<void>;
};

export const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [clubData, setClubData] = useState<ClubData | null>(null);
  const [userType, setUserType] = useState<"user" | "club" | null>("user");
  const [reservaIds, setReservaIds] = useState<string[]>([]);

  const loadProfileData = async (userId: string, currentEmail?: string) => {
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();

      const userEmail = currentEmail || profile?.email;
      const isClubUser = profile?.role === "club_admin" || profile?.role === "club";

      if (profile) {
        setUserData({
          ...profile,
          email: userEmail,
          avatar_url: profile.avatar_url || profile.img_perfil
        });
      } else {
        setUserData({
          id: userId,
          email: userEmail,
          level: 1.0,
          name: userEmail?.split("@")[0] || "Jugador"
        });
      }

      if (isClubUser) {
        setUserType("club");

        let fetchedClub = null;
        if (profile?.club_id) {
          const { data: cData } = await supabase
            .from("clubs")
            .select("*")
            .eq("id", profile.club_id)
            .single();
          fetchedClub = cData;
        }

        if (!fetchedClub && userEmail) {
          const { data: cDataByEmail } = await supabase
            .from("clubs")
            .select("*")
            .eq("email", userEmail)
            .single();
          fetchedClub = cDataByEmail;
        }

        if (fetchedClub) {
          setClubData({
            ...fetchedClub,
            desc: fetchedClub.desc_club || fetchedClub.desc || ""
          });
        }
      } else {
        setUserType("user");
        setClubData(null);
      }
    } catch (err) {
      console.error("Error al cargar perfil en AuthContext:", err);
      setUserData({
        id: userId,
        email: currentEmail,
        level: 1.0,
        name: currentEmail?.split("@")[0] || "Jugador"
      });
      setUserType("user");
      setClubData(null);
    }
  };

  const refreshUserData = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      setToken(session.access_token);
      await loadProfileData(session.user.id, session.user.email);
    }
  };

  const updateUserLevel = async (newLevel: number) => {
    if (!userData?.id) return;
    await supabase.from("profiles").update({ level: newLevel }).eq("id", userData.id);
    setUserData(prev => prev ? { ...prev, level: newLevel } : null);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setIsLoggedIn(true);
        setToken(session.access_token);
        setEmail(session.user.email || null);
        loadProfileData(session.user.id, session.user.email);
      } else {
        setIsLoggedIn(false);
        setToken(null);
        setEmail(null);
        setUserData(null);
        setClubData(null);
        setUserType(null);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setIsLoggedIn(true);
        setToken(session.access_token);
        setEmail(session.user.email || null);
        loadProfileData(session.user.id, session.user.email);
      } else {
        setIsLoggedIn(false);
        setToken(null);
        setEmail(null);
        setUserData(null);
        setClubData(null);
        setUserType(null);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isLoggedIn,
        setIsLoggedIn,
        loading,
        token,
        email,
        userData,
        setUserData,
        clubData,
        setClubData,
        userType,
        setUserType,
        reservaIds,
        setReservaIds,
        refreshUserData,
        updateUserLevel
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
