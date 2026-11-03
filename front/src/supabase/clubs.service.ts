import { supabase } from "./client";

export interface Pista {
  id: string;
  nombre: string;
  tipo: string;
  techada: boolean;
  activa: boolean;
  [key: string]: any;
}

export interface Club {
  id: string;
  name: string;
  ciudad?: string;
  direccion?: string;
  tel?: number;
  email?: string;
  desc_club?: string;
  banner_url?: string;
  pistas?: Pista[];
  [key: string]: any;
}

export const clubsService = {
  async getClubs(): Promise<Club[]> {
    try {
      const { data, error } = await supabase
        .from("clubs")
        .select("*, pistas(*)")
        .order("created_at", { ascending: false });

      if (error || !data) return [];
      
      return data.map((c: any) => ({
        ...c,
        tel: c.tel ? Number(c.tel) : undefined,
        pistas: (c.pistas || []).map((p: any) => ({
          ...p,
          nombre: p.nombre || p.name || "Pista",
          activa: typeof p.activa === "boolean" ? p.activa : true
        }))
      }));
    } catch {
      return [];
    }
  },

  async getAllClubs(): Promise<Club[]> {
    return this.getClubs();
  },

  async getClubById(clubId: string): Promise<Club | null> {
    try {
      const { data: clubList, error: clubError } = await supabase
        .from("clubs")
        .select("*")
        .eq("id", clubId)
        .limit(1);

      if (clubError || !clubList || clubList.length === 0) {
        return null;
      }

      const club = clubList[0];

      const { data: pistasData } = await supabase
        .from("pistas")
        .select("*")
        .eq("club_id", clubId);

      return {
        ...club,
        tel: club.tel ? Number(club.tel) : undefined,
        pistas: (pistasData || []).map((p: any) => ({
          ...p,
          nombre: p.nombre || p.name || "Pista",
          activa: typeof p.activa === "boolean" ? p.activa : true
        }))
      };
    } catch {
      return null;
    }
  }
};
