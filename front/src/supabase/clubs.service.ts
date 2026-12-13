import { supabase } from "./client";

export interface Pista {
  id: string;
  nombre: string;
  tipo: string;
  techada: boolean;
  activa: boolean;
  [key: string]: unknown;
}

export interface Club {
  id: string;
  name: string;
  ciudad?: string;
  direccion?: string;
  tel?: number;
  email?: string;
  desc_club?: string;
  img_perfil?: string;
  banner_url?: string;
  pistas?: Pista[];
  [key: string]: unknown;
}

export interface UpdateClubPayload {
  name?: string;
  ciudad?: string;
  direccion?: string;
  tel?: number;
  desc_club?: string;
  img_perfil?: string;
}

function mapPista(p: Record<string, unknown>): Pista {
  return {
    ...p,
    id: String(p.id ?? ""),
    nombre: String(p.nombre || p.name || "Pista"),
    tipo: String(p.tipo ?? ""),
    techada: Boolean(p.techada),
    activa: typeof p.activa === "boolean" ? p.activa : true,
  };
}

function mapClub(c: Record<string, unknown>, pistas?: Record<string, unknown>[]): Club {
  const rawPistas = pistas ?? (Array.isArray(c.pistas) ? (c.pistas as Record<string, unknown>[]) : []);
  return {
    ...c,
    id: String(c.id ?? ""),
    name: String(c.name ?? ""),
    tel: c.tel ? Number(c.tel) : undefined,
    pistas: rawPistas.map(mapPista),
  };
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No se pudo leer el archivo"));
    reader.readAsDataURL(file);
  });
}

export const clubsService = {
  async getClubs(): Promise<Club[]> {
    try {
      const { data, error } = await supabase
        .from("clubs")
        .select("*, pistas(*)")
        .order("created_at", { ascending: false });

      if (error || !data) return [];

      return (data as Record<string, unknown>[]).map((c) => mapClub(c));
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

      const club = clubList[0] as Record<string, unknown>;

      const { data: pistasData } = await supabase
        .from("pistas")
        .select("*")
        .eq("club_id", clubId);

      return mapClub(club, (pistasData as Record<string, unknown>[] | null) ?? []);
    } catch {
      return null;
    }
  },

  async getClubByOwnerOrEmail(userId: string, email?: string | null): Promise<Club | null> {
    try {
      let clubRow: Record<string, unknown> | null = null;

      const { data: byId } = await supabase
        .from("clubs")
        .select("*")
        .eq("id", userId)
        .limit(1);

      if (byId && byId.length > 0) {
        clubRow = byId[0] as Record<string, unknown>;
      }

      if (!clubRow) {
        const { data: byUserId } = await supabase
          .from("clubs")
          .select("*")
          .eq("user_id", userId)
          .limit(1);

        if (byUserId && byUserId.length > 0) {
          clubRow = byUserId[0] as Record<string, unknown>;
        }
      }

      if (!clubRow && email) {
        const { data: byEmail } = await supabase
          .from("clubs")
          .select("*")
          .eq("email", email)
          .limit(1);

        if (byEmail && byEmail.length > 0) {
          clubRow = byEmail[0] as Record<string, unknown>;
        }
      }

      if (!clubRow) return null;

      const clubId = String(clubRow.id);
      const { data: pistasData } = await supabase
        .from("pistas")
        .select("*")
        .eq("club_id", clubId);

      return mapClub(clubRow, (pistasData as Record<string, unknown>[] | null) ?? []);
    } catch {
      return null;
    }
  },

  async updateClubProfile(clubId: string, payload: UpdateClubPayload): Promise<Club> {
    const { data, error } = await supabase
      .from("clubs")
      .update(payload)
      .eq("id", clubId)
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Error al actualizar el perfil del club");
    }

    return mapClub(data as Record<string, unknown>);
  },

  async uploadClubAvatar(clubId: string, file: File): Promise<string> {
    const ext = file.name.split(".").pop() || "png";
    const filePath = `clubs/club-${clubId}-${Date.now()}.${ext}`;

    let avatarUrl: string;
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      avatarUrl = await fileToDataUrl(file);
    } else {
      const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
      avatarUrl = data.publicUrl;
    }

    const { error: updateError } = await supabase
      .from("clubs")
      .update({ img_perfil: avatarUrl })
      .eq("id", clubId);

    if (updateError) {
      throw new Error(updateError.message || "Error al guardar la imagen del club");
    }

    return avatarUrl;
  },

  async deleteClubAccount(clubId: string): Promise<void> {
    const { error } = await supabase.from("clubs").delete().eq("id", clubId);
    if (error) {
      throw new Error(error.message || "Error al eliminar la cuenta del club");
    }
    await supabase.auth.signOut();
  },
};
