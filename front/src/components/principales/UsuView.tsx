import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "../../supabase/client";
import { Phone, Mail, Award, ChevronLeft } from "lucide-react";
import DefaultAvatar from "../Profile/DefaultAvatar";
import GraficaHistoryLevel from "../Profile/GraficaHistoryLevel";

export default function UsuView() {
  const { usu_id } = useParams<{ usu_id: string }>();
  const [profile, setProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      if (!usu_id) return;
      setLoading(true);
      try {
        const { data } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", usu_id)
          .single();
        setProfile(data);
      } catch (err) {
        console.error("Error al cargar usuario:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchUser();
  }, [usu_id]);

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto py-16 px-4 animate-pulse">
        <div className="h-40 rounded-2xl bg-slate-200 dark:bg-[#12151E]" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-md mx-auto text-center py-16 px-4">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Usuario no encontrado</h2>
        <Link to="/app" className="text-sm text-blue-600 mt-3 inline-block">
          Volver al inicio
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <Link to="/app" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 transition-colors">
        <ChevronLeft className="w-4 h-4" />
        Volver
      </Link>

      <div className="bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
        {profile.avatar_url ? (
          <img
            src={profile.avatar_url}
            alt={profile.name}
            className="w-24 h-24 rounded-full object-cover border border-slate-200 dark:border-white/10"
          />
        ) : (
          <div className="w-24 h-24 rounded-full overflow-hidden">
            <DefaultAvatar name={profile.name || "Jugador"} className="w-24 h-24 text-2xl" />
          </div>
        )}

        <div className="text-center sm:text-left space-y-2 flex-1">
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">{profile.name}</h1>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 text-xs font-semibold">
            <Award className="w-3.5 h-3.5" />
            Nivel {Number(profile.level ?? 1.0).toFixed(1)}
          </div>
          {profile.desc && (
            <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">{profile.desc}</p>
          )}
          <div className="flex flex-wrap justify-center sm:justify-start gap-4 pt-2 text-xs text-slate-500">
            {profile.email && (
              <span className="flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" />
                {profile.email}
              </span>
            )}
            {profile.tel && (
              <span className="flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" />
                {profile.tel}
              </span>
            )}
          </div>
        </div>
      </div>

      <article>
        <GraficaHistoryLevel level={Number(profile.level ?? 1.0)} id={profile.id} />
      </article>
    </div>
  );
}
