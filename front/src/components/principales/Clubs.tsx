import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { MapPin, Phone, Mail, ChevronRight, Layers, Search } from "lucide-react";
import { clubsService } from "../../supabase/clubs.service";

type Pista = {
  id: string;
  nombre: string;
  tipo: string;
  techada: boolean;
  activa: boolean;
};

type Club = {
  id: string;
  name: string;
  direccion?: string;
  ciudad?: string;
  tel?: number;
  email?: string;
  desc_club?: string;
  avatar_url?: string;
  banner_url?: string;
  activo?: boolean;
  pistas?: Pista[];
};

export default function Clubs() {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const fetchClubs = async () => {
      setLoading(true);
      try {
        const data = await clubsService.getAllClubs();
        setClubs(data || []);
      } catch (err) {
        console.error("Error al cargar clubes:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchClubs();
  }, []);

  const filteredClubs = useMemo(() => {
    if (!searchTerm.trim()) return clubs;
    const term = searchTerm.toLowerCase();
    return clubs.filter((c) =>
      c.name.toLowerCase().includes(term) ||
      (c.ciudad && c.ciudad.toLowerCase().includes(term)) ||
      (c.direccion && c.direccion.toLowerCase().includes(term))
    );
  }, [clubs, searchTerm]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* ENCABEZADO */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Clubes Oficiales
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Explora las instalaciones asociadas y reserva tus pistas.
          </p>
        </div>

        {/* BARRA DE BÚSQUEDA */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por club o ciudad..."
            className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-[#12151E] text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* LISTADO DE CLUBES */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-2xl bg-slate-200 dark:bg-[#12151E]" />
          ))}
        </div>
      ) : filteredClubs.length === 0 ? (
        /* MENSAJE LIMPIO SIN BLOQUE NI CONTENEDOR PESADO */
        <div className="py-12 text-center">
          <p className="text-sm font-medium text-slate-400">
            {searchTerm
              ? `No se encontraron resultados para "${searchTerm}".`
              : "No hay clubes registrados actualmente."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredClubs.map((club) => {
            const pistasCount = club.pistas?.length || 0;
            return (
              <div
                key={club.id}
                className="bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden shadow-sm hover:border-slate-300 dark:hover:border-white/20 transition-all flex flex-col justify-between"
              >
                <div>
                  {club.banner_url && (
                    <div className="h-28 w-full overflow-hidden bg-slate-100 dark:bg-white/5">
                      <img src={club.banner_url} alt="" className="w-full h-full object-cover" />
                    </div>
                  )}

                  <div className="p-6">
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-3">
                        {club.avatar_url && (
                          <img
                            src={club.avatar_url}
                            alt=""
                            className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-white/10"
                          />
                        )}
                        <div>
                          <h3 className="font-bold text-lg text-slate-900 dark:text-white leading-tight">
                            {club.name}
                          </h3>
                          {club.ciudad && (
                            <span className="text-xs text-slate-500">{club.ciudad}</span>
                          )}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60 shrink-0">
                        Verificado
                      </span>
                    </div>

                    {club.desc_club && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 mb-3 line-clamp-2">
                        {club.desc_club}
                      </p>
                    )}

                    {club.direccion && (
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 mb-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{club.direccion}</span>
                      </div>
                    )}

                    {club.tel && (
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 mb-2">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{club.tel}</span>
                      </div>
                    )}

                    {club.email && (
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 mb-4">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{club.email}</span>
                      </div>
                    )}

                    {/* PISTAS */}
                    <div className="pt-3 border-t border-slate-100 dark:border-white/5 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                        <Layers className="w-3.5 h-3.5" />
                        <span>{pistasCount} {pistasCount === 1 ? "Pista instalada" : "Pistas instaladas"}</span>
                      </div>
                      {club.pistas && club.pistas.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {club.pistas.map((p) => (
                            <span
                              key={p.id}
                              className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300"
                            >
                              {p.nombre} {p.techada ? "(Cubierta)" : ""}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-6 pt-0">
                  <Link
                    to={`/app/club/${club.id}`}
                    className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 transition-colors"
                  >
                    Ver perfil del club y pistas
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
