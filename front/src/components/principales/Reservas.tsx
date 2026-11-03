import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import { reservasService, ReservaItem } from "../../supabase/reservas.service";
import { Calendar, Clock, MapPin, Ban, User, Phone, Layers } from "lucide-react";
import { Link } from "react-router-dom";

export type Reserva = {
  _id: string;
  day: string;
  from: number;
  to: number;
  pista: string;
  club: {
    name: string;
    direccion: string;
    tel: number;
  };
};

export default function Reservas() {
  const { userData, clubData } = useContext(AuthContext)!;
  const [reservas, setReservas] = useState<ReservaItem[]>([]);
  const [loading, setLoading] = useState(true);

  const isClub = userData?.rol === "club" || Boolean(clubData?.id);
  const clubId = clubData?.id || (userData?.rol === "club" ? userData?.id : null);

  const fetchReservas = async () => {
    setLoading(true);
    try {
      if (isClub && clubId) {
        const data = await reservasService.getUpcomingReservasByClub(clubId);
        setReservas(data);
      } else if (userData?.id) {
        const data = await reservasService.getUserReservas(userData.id);
        setReservas(data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReservas();
  }, [userData?.id, clubId, isClub]);

  const handleCancelar = async (id: string) => {
    if (!confirm("¿Seguro que deseas cancelar esta reserva? La pista quedará libre de inmediato.")) return;
    await reservasService.cancelarReserva(id);
    fetchReservas();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {isClub ? "Próximas Reservas del Club" : "Mis Reservas"}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isClub
              ? "Listado de reservas activas programadas en tus pistas ordenadas cronológicamente."
              : "Gestiona tus pistas reservadas y horarios."}
          </p>
        </div>
        {isClub ? (
          <Link
            to="/app/profile"
            className="text-xs font-bold text-white bg-slate-900 dark:bg-white dark:text-slate-900 hover:opacity-90 px-4 py-2 rounded-xl transition-all inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            Ir a Cuadrante de Pistas
          </Link>
        ) : (
          <Link
            to="/app/clubs"
            className="text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-xl transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            Explorar Clubes y Reservar
          </Link>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          <div className="h-44 rounded-2xl bg-slate-200 dark:bg-[#12151E]" />
          <div className="h-44 rounded-2xl bg-slate-200 dark:bg-[#12151E]" />
        </div>
      ) : reservas.length === 0 ? (
        <div className="py-16 text-center">
          <Calendar className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            {isClub ? "No hay reservas próximas registradas" : "No tienes reservas activas"}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {isClub
              ? "Las nuevas reservas manuales o de jugadores aparecerán aquí ordenadas por fecha."
              : "Encuentra un club y reserva tu pista para comenzar."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reservas.map((r: any) => {
            const isCancelada = r.estado === "cancelada";
            const clientName = r.nombre_reserva_manual || r.user_name || "Reserva de usuario";
            const clientPhone = r.telefono_reserva_manual || r.user_phone;

            return (
              <div
                key={r.id}
                className={`p-5 rounded-2xl border transition-all ${
                  isCancelada
                    ? "border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/5 opacity-60"
                    : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#12151E] shadow-sm hover:shadow-md"
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-blue-500" />
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                        {r.pista_nombre || "Pista"}
                      </h3>
                    </div>
                    {!isClub && (
                      <p className="text-xs text-slate-500 font-medium mt-0.5">{r.club_name}</p>
                    )}
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                      isCancelada
                        ? "bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400"
                        : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                    }`}
                  >
                    {isCancelada ? "Cancelada" : "Confirmada"}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-white/5">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span className="font-medium text-slate-800 dark:text-slate-200">{r.fecha}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {r.hora_inicio} - {r.hora_fin}
                    </span>
                  </div>

                  {isClub ? (
                    <>
                      <div className="flex items-center gap-2 pt-1">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-slate-900 dark:text-slate-100 font-semibold truncate">
                          {clientName}
                        </span>
                      </div>
                      {clientPhone && (
                        <div className="flex items-center gap-2">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span>{clientPhone}</span>
                        </div>
                      )}
                    </>
                  ) : (
                    r.club_direccion && (
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span className="truncate">{r.club_direccion}</span>
                      </div>
                    )
                  )}
                </div>

                {!isCancelada && (
                  <div className="pt-4 mt-3 border-t border-slate-100 dark:border-white/5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleCancelar(r.id)}
                      className="text-xs font-semibold text-red-500 hover:text-red-600 inline-flex items-center gap-1.5 transition-colors py-1 px-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      Cancelar Reserva
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
