import { useContext, useEffect, useState } from "react";
import { Plus, MapPin, Calendar, Clock, X, Users, UserPlus, LogOut } from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { partidosService, SlotName } from "../../supabase/partidos.service";
import { clubsService } from "../../supabase/clubs.service";

type SlotPlayer = {
  id: string;
  name: string;
  avatar_url?: string;
  level?: number;
};

type Partido = {
  id: string;
  localizacion: string;
  fecha: string;
  hora: string;
  created_by: string;
  club_id?: string;
  p1_j1?: SlotPlayer | null;
  p1_j2?: SlotPlayer | null;
  p2_j1?: SlotPlayer | null;
  p2_j2?: SlotPlayer | null;
};

type Club = {
  id: string;
  name: string;
};

export default function Jugar() {
  const { userData } = useContext(AuthContext)!;
  const [partidos, setPartidos] = useState<Partido[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    localizacion: "",
    club_id: "",
    fecha: "",
    hora: ""
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [partidosData, clubsData] = await Promise.all([
        partidosService.listPartidos(),
        clubsService.getAllClubs().catch(() => [])
      ]);
      setPartidos((partidosData as Partido[]) || []);
      setClubs(clubsData || []);
    } catch (err) {
      console.error("Error al cargar partidos:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const loc = form.club_id
      ? clubs.find((c) => c.id === form.club_id)?.name || form.localizacion
      : form.localizacion;

    if (!loc || !form.fecha || !form.hora) {
      setErrorMsg("Completa todos los campos para organizar el partido.");
      return;
    }

    setSubmitting(true);
    try {
      await partidosService.createPartido({
        localizacion: loc,
        fecha: form.fecha,
        hora: form.hora,
        club_id: form.club_id || undefined
      });
      setShowModal(false);
      setForm({ localizacion: "", club_id: "", fecha: "", hora: "" });
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error al organizar el partido.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (partidoId: string, slot: SlotName) => {
    if (!userData?.id) return;
    setErrorMsg(null);
    try {
      await partidosService.joinSlot(partidoId, slot);
      await loadData();
    } catch (err) {
      console.error("Error al unirse:", err);
      setErrorMsg(err instanceof Error ? err.message : "Error al unirse al hueco.");
    }
  };

  const handleLeave = async (partidoId: string, slot: SlotName) => {
    if (!userData?.id) return;
    setErrorMsg(null);
    try {
      await partidosService.leaveSlot(partidoId, slot);
      await loadData();
    } catch (err) {
      console.error("Error al salir:", err);
      setErrorMsg(err instanceof Error ? err.message : "Error al salir del hueco.");
    }
  };

  const renderSlot = (partido: Partido, slotKey: SlotName, player?: SlotPlayer | null, label: string = "") => {
    const isCurrentUser = player?.id === userData?.id;
    const isOccupied = !!player;
    const userInPartido = [
      partido.p1_j1?.id,
      partido.p1_j2?.id,
      partido.p2_j1?.id,
      partido.p2_j2?.id
    ].includes(userData?.id);

    return (
      <div className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#161A26]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden ${
            isOccupied ? "bg-blue-600 text-white shadow-sm" : "border border-dashed border-slate-300 dark:border-slate-700 text-slate-400"
          }`}>
            {isOccupied ? (player?.avatar_url ? (
              <img src={player.avatar_url} alt={player.name} className="w-full h-full object-cover" />
            ) : (
              (player?.name?.[0] || "U").toUpperCase()
            )) : (
              "+"
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {isOccupied ? player?.name : label}
            </p>
            {isOccupied && player?.level !== undefined && (
              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-mono">
                Nv. {player.level}
              </span>
            )}
          </div>
        </div>

        <div>
          {isOccupied ? (
            isCurrentUser && (
              <button
                onClick={() => handleLeave(partido.id, slotKey)}
                title="Salir de la plaza"
                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )
          ) : (
            <button
              onClick={() => handleJoin(partido.id, slotKey)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 transition-colors"
            >
              <UserPlus className="w-3 h-3" />
              {userInPartido ? "Cambiar aquí" : "Unirse"}
            </button>
          )}
        </div>
      </div>
    );
  };

  const hasMatches = partidos.length > 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* CABECERA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Partidos Abiertos
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Encuentra un partido a tu nivel o únete a una pista incompleta.
          </p>
        </div>

        {/* Botón superior visible SOLO cuando hay partidos existentes */}
        {!loading && hasMatches && (
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-all text-sm shrink-0"
          >
            <Plus className="w-4 h-4" />
            Organizar Partido
          </button>
        )}
      </div>

      {errorMsg && !showModal && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 text-sm text-rose-700 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      {/* LISTADO O ESTADO VACÍO */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-2xl bg-slate-200 dark:bg-[#12151E]" />
          ))}
        </div>
      ) : !hasMatches ? (
        <div className="text-center py-16 px-4 bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10">
          <Users className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="font-bold text-slate-900 dark:text-white mb-1">No hay partidos abiertos</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-5">
            Sé el primero en organizar un partido en tu club preferido.
          </p>
          {/* Único botón disponible cuando la lista está vacía */}
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Organizar Partido
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {partidos.map((partido) => {
            const occupiedCount = [partido.p1_j1, partido.p1_j2, partido.p2_j1, partido.p2_j2].filter(Boolean).length;
            const isFull = occupiedCount === 4;

            return (
              <div
                key={partido.id}
                className="bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 p-5 shadow-sm hover:border-slate-300 dark:hover:border-white/20 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400">
                      <MapPin className="w-4 h-4 shrink-0" />
                      <span className="truncate">{partido.localizacion}</span>
                    </div>
                    <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                      isFull
                        ? "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                        : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40"
                    }`}>
                      {occupiedCount}/4 Plazas
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400 mb-4 pb-3 border-b border-slate-100 dark:border-white/5">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {partido.fecha}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {partido.hora}
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Pareja 1</span>
                      <div className="space-y-1.5">
                        {renderSlot(partido, "pareja1_jugador1", partido.p1_j1, "Plaza 1")}
                        {renderSlot(partido, "pareja1_jugador2", partido.p1_j2, "Plaza 2")}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Pareja 2</span>
                      <div className="space-y-1.5">
                        {renderSlot(partido, "pareja2_jugador1", partido.p2_j1, "Plaza 3")}
                        {renderSlot(partido, "pareja2_jugador2", partido.p2_j2, "Plaza 4")}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL ORGANIZAR PARTIDO */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/10">
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">Organizar Partido</h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-2.5 text-xs text-red-600 bg-red-50 dark:bg-red-950/40 rounded-xl border border-red-200 dark:border-red-800/40">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Club o Instalación
                </label>
                {clubs.length > 0 ? (
                  <select
                    value={form.club_id}
                    onChange={(e) => setForm({ ...form, club_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-[#1B202E] text-slate-900 dark:text-white text-sm"
                  >
                    <option value="">Selecciona un club...</option>
                    {clubs.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={form.localizacion}
                    onChange={(e) => setForm({ ...form, localizacion: e.target.value })}
                    placeholder="Ej. Club Padel Indoor"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-[#1B202E] text-slate-900 dark:text-white text-sm"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Fecha</label>
                  <input
                    type="date"
                    value={form.fecha}
                    onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-[#1B202E] text-slate-900 dark:text-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Hora</label>
                  <input
                    type="time"
                    value={form.hora}
                    onChange={(e) => setForm({ ...form, hora: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-[#1B202E] text-slate-900 dark:text-white text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting ? "Guardando..." : "Organizar Partido"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
