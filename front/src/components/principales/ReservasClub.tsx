import { useCallback, useContext, useEffect, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import {
  formatHoraReserva,
  isReservaPasada,
  parseReservaDateTime,
  ReservaItem,
  reservasService,
} from "../../supabase/reservas.service";
import { Calendar, Clock, Ban, Layers, User, Phone } from "lucide-react";
import { Link } from "react-router-dom";
import { ConfirmModal } from "../ui/ConfirmModal";

export const ReservasClub = () => {
  const { clubData } = useContext(AuthContext)!;
  const [reservas, setReservas] = useState<ReservaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [reservaToCancel, setReservaToCancel] = useState<ReservaItem | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchReservas = useCallback(async () => {
    if (!clubData?.id) {
      setReservas([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const data = await reservasService.getAllReservasByClub(clubData.id);
      setReservas(data);
    } finally {
      setLoading(false);
    }
  }, [clubData?.id]);

  useEffect(() => {
    void fetchReservas();
  }, [fetchReservas]);

  const handleConfirmCancel = async () => {
    if (!reservaToCancel) return;
    setIsCancelling(true);
    try {
      const result = await reservasService.cancelarReserva(reservaToCancel.id, { isClub: true });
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
            Reservas del Club
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Listado de reservas próximas y pasadas en tus pistas.
          </p>
        </div>
        <Link
          to="/app/profile"
          className="text-xs font-bold text-white bg-slate-900 dark:bg-white dark:text-slate-900 hover:opacity-90 px-4 py-2 rounded-xl transition-all inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          Ir a Cuadrante de Pistas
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
            No hay reservas registradas
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Las nuevas reservas manuales o de jugadores aparecerán aquí ordenadas por fecha.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Próximas Reservas del Club
            </h2>
            {proximasReservas.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No hay reservas próximas programadas.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {proximasReservas.map((r) => {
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
                        <div className="flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-blue-500" />
                          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                            {r.pista_nombre || "Pista"}
                          </h3>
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
                      </div>

                      {!isCancelada && (
                        <div className="pt-4 mt-3 border-t border-slate-100 dark:border-white/5 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setReservaToCancel(r)}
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
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Reservas Pasadas
            </h2>
            {reservasPasadas.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No hay reservas pasadas registradas.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {reservasPasadas.map((r) => {
                  const isCancelada = r.estado === "cancelada";
                  const clientName = r.nombre_reserva_manual || r.user_name || "Reserva de usuario";
                  const clientPhone = r.telefono_reserva_manual || r.user_phone;

                  return (
                    <div
                      key={r.id}
                      className="p-5 rounded-2xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/5 opacity-75 transition-all"
                    >
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-slate-400" />
                          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                            {r.pista_nombre || "Pista"}
                          </h3>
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
        title="Cancelar reserva del club"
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
};
