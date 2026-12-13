import { useCallback, useContext, useEffect, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import {
  canCancelReserva,
  formatHoraReserva,
  isReservaPasada,
  parseReservaDateTime,
  ReservaItem,
  reservasService,
} from "../../supabase/reservas.service";
import { Calendar, Clock, MapPin, Ban, Layers } from "lucide-react";
import { Link } from "react-router-dom";
import { ConfirmModal } from "../ui/ConfirmModal";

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
  const { userData } = useContext(AuthContext)!;
  const [reservas, setReservas] = useState<ReservaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [reservaToCancel, setReservaToCancel] = useState<ReservaItem | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchReservas = useCallback(async () => {
    if (!userData?.id) {
      setReservas([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const data = await reservasService.getUserReservas(userData.id);
      setReservas(data);
    } finally {
      setLoading(false);
    }
  }, [userData?.id]);

  useEffect(() => {
    void fetchReservas();
  }, [fetchReservas]);

  const handleConfirmCancel = async () => {
    if (!reservaToCancel) return;
    setIsCancelling(true);
    try {
      const result = await reservasService.cancelarReserva(reservaToCancel.id, { isClub: false });
      if (!result.ok) {
        setReservaToCancel(null);
        setErrorMessage(result.error || "No se pudo cancelar la reserva.");
        return;
      }
      setReservaToCancel(null);
      await fetchReservas();
    } finally {
      setIsCancelling(false);
    }
  };

  const proximasReservas = reservas
    .filter((r) => !isReservaPasada(r))
    .sort(
      (a, b) =>
        parseReservaDateTime(a.fecha, a.hora_inicio).getTime() -
        parseReservaDateTime(b.fecha, b.hora_inicio).getTime()
    );

  const reservasPasadas = reservas
    .filter((r) => isReservaPasada(r))
    .sort(
      (a, b) =>
        parseReservaDateTime(b.fecha, b.hora_inicio).getTime() -
        parseReservaDateTime(a.fecha, a.hora_inicio).getTime()
    );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Mis Reservas
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Gestiona tus pistas reservadas y horarios.
          </p>
        </div>
        <Link
          to="/app/clubs"
          className="text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-xl transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          Explorar Clubes y Reservar
        </Link>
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
            No tienes reservas activas
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Encuentra un club y reserva tu pista para comenzar.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Próximas Reservas
            </h2>
            {proximasReservas.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No tienes reservas próximas programadas.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {proximasReservas.map((r) => {
                  const isCancelada = r.estado === "cancelada";
                  const canCancel = canCancelReserva(r, { isClub: false });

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
                          <p className="text-xs text-slate-500 font-medium mt-0.5">{r.club_name}</p>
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
                            {formatHoraReserva(r.hora_inicio)} - {formatHoraReserva(r.hora_fin)}
                          </span>
                        </div>
                        {r.club_direccion && (
                          <div className="flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            <span className="truncate">{r.club_direccion}</span>
                          </div>
                        )}
                      </div>

                      {!isCancelada && (
                        <div className="pt-4 mt-3 border-t border-slate-100 dark:border-white/5 flex justify-end">
                          {canCancel ? (
                            <button
                              type="button"
                              onClick={() => setReservaToCancel(r)}
                              className="text-xs font-semibold text-red-500 hover:text-red-600 inline-flex items-center gap-1.5 transition-colors py-1 px-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              Cancelar Reserva
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled
                              title="Solo se puede cancelar con más de 24 horas de antelación"
                              className="text-xs font-semibold text-slate-400 dark:text-slate-500 inline-flex items-center gap-1.5 py-1 px-2 rounded-lg cursor-not-allowed opacity-75"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              Cancelación no disponible (&lt; 24h)
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Reservas Pasadas
            </h2>
            {reservasPasadas.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No tienes reservas pasadas registradas.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {reservasPasadas.map((r) => {
                  const isCancelada = r.estado === "cancelada";

                  return (
                    <div
                      key={r.id}
                      className="p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/5 opacity-75 transition-all"
                    >
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <Layers className="w-3.5 h-3.5 text-slate-400" />
                            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                              {r.pista_nombre || "Pista"}
                            </h3>
                          </div>
                          <p className="text-xs text-slate-500 font-medium mt-0.5">{r.club_name}</p>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                            isCancelada
                              ? "bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400"
                              : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {isCancelada ? "Cancelada" : "Finalizada"}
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
                            {formatHoraReserva(r.hora_inicio)} - {formatHoraReserva(r.hora_fin)}
                          </span>
                        </div>
                        {r.club_direccion && (
                          <div className="flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            <span className="truncate">{r.club_direccion}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(reservaToCancel)}
        title="Cancelar reserva"
        description="¿Seguro que deseas cancelar esta reserva? La pista quedará libre de inmediato."
        confirmLabel="Sí, cancelar"
        cancelLabel="Volver"
        variant="danger"
        mode="confirm"
        isLoading={isCancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => {
          if (!isCancelling) setReservaToCancel(null);
        }}
      />

      <ConfirmModal
        isOpen={Boolean(errorMessage)}
        title="No se pudo cancelar"
        description={errorMessage ?? ""}
        confirmLabel="Entendido"
        variant="warning"
        mode="alert"
        onConfirm={() => setErrorMessage(null)}
        onCancel={() => setErrorMessage(null)}
      />
    </div>
  );
}
