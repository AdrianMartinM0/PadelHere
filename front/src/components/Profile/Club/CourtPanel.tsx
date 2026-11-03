import { pistasService } from "../../../services/pistasService";
import { useContext, useState } from "react";
import ConfigPanel from "./ConfigPanel";
import { getBlocks, Block, toTimeStr, toMinutes } from "./PistasUtils";
import { ChevronLeft, ChevronRight, User, Dumbbell, Calendar, PlusCircle } from "lucide-react";
import { AuthContext } from "../../../context/AuthContext";
import { Reserva } from "../../../components/principales/Reservas";

const weekDayNames = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export type DayConfig = {
  open: string;
  close: string;
  closed: boolean;
  hasBreak: boolean;
  break: { from: string; to: string };
  trainings?: { from: string; duration: number }[];
  pricePerPerson?: number;
  holidayName?: string;
};

export type Training = {
  day: string;
  from: string;
  duration: number;
};

export type CourtConfig = {
  overrides?: { [date: string]: DayConfig };
  trainings: Training[];
  pistaPricePerPerson?: number;
  pricePerPerson?: number;
};

function getWeekDays(weekIndex: number) {
  const now = new Date();
  const currentDay = now.getDay();
  const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday + weekIndex * 7);

  const days: { label: string; dayName: string; date: string; displayDay: number; monthName: string }[] = [];
  const monthNames = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const dayName = weekDayNames[d.getDay()];
    const dateStr = d.toISOString().split("T")[0];
    days.push({
      label: dayName,
      dayName: dayName,
      date: dateStr,
      displayDay: d.getDate(),
      monthName: monthNames[d.getMonth()]
    });
  }
  return days;
}

function isPastBlock(date: string, fromMin: number) {
  const now = new Date();
  const [year, month, day] = date.split("-").map(Number);
  const blockStart = new Date(year, month - 1, day, Math.floor(fromMin / 60), fromMin % 60, 0, 0);
  return now >= blockStart;
}

export default function CourtPanel({
  court,
  globalDays,
  setGlobalDays,
  config,
  setConfig,
  reservas,
  onReserve,
  globalOverrides,
  saveGlobalOverride,
  deleteGlobalOverride,
  onCancelReserva,
}: {
  court: { id: string; name: string; desc?: string } | undefined;
  globalDays: { [day: string]: DayConfig };
  setGlobalDays: (days: { [day: string]: DayConfig }) => void;
  config: CourtConfig;
  setConfig: (cfg: CourtConfig) => void;
  reservas: Reserva[];
  onReserve: (day: string, from: number, to: number) => void;
  globalOverrides?: { [date: string]: DayConfig };
  saveGlobalOverride?: (date: string, override: DayConfig) => void;
  deleteGlobalOverride?: (date: string) => void;
  onCancelReserva?: (id: string) => void;
}) {
  const { clubData } = useContext(AuthContext)!;
  const [weekIndex, setWeekIndex] = useState(0);
  const [activeReservationModal, setActiveReservationModal] = useState<Reserva | null>(null);

  if (!court) return null;

  const weekDaysToShow = getWeekDays(weekIndex);
  const firstDay = weekDaysToShow[0];
  const lastDay = weekDaysToShow[6];

  let minHourMin = 8 * 60;
  let maxHourMin = 23 * 60;

  Object.values(globalDays).forEach(d => {
    if (d.open) minHourMin = Math.min(minHourMin, toMinutes(d.open));
    if (d.close) maxHourMin = Math.max(maxHourMin, toMinutes(d.close));
  });

  const totalMinutesSpan = Math.max(60, maxHourMin - minHourMin);

  const hourMarkers: number[] = [];
  const startHour = Math.floor(minHourMin / 60);
  const endHour = Math.ceil(maxHourMin / 60);
  for (let h = startHour; h <= endHour; h += 2) {
    hourMarkers.push(h * 60);
  }

  const getReservaForBlock = (date: string, block: Block) => {
    if (!reservas) return null;
    return reservas.find(
      r =>
        r.day === date &&
        (typeof r.from === "number" ? r.from : parseInt(r.from, 10)) === block.from &&
        (typeof r.to === "number" ? r.to : parseInt(r.to, 10)) === block.to
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. CONFIGURADOR SUPERIOR */}
      <ConfigPanel
        globalDays={globalDays}
        setGlobalDays={setGlobalDays}
        cfg={config}
        setCfg={async (newCfg) => {
          setConfig(newCfg);
          if (court?.id) {
            console.log("Guardando precio/entrenamientos en pista:", court.id, newCfg);
            await pistasService.updateCourtConfig(court.id, newCfg);
          }
        }}
        saveGlobalOverride={saveGlobalOverride}
        deleteGlobalOverride={deleteGlobalOverride}
        globalOverrides={globalOverrides}
        clubLocation={clubData?.direccion || clubData?.ciudad || ""}
      />

      {/* 2. TIMELINE HORIZONTAL */}
      <div className="bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 p-5 sm:p-6 shadow-sm space-y-5">
        
        {/* CABECERA & SEMANAS */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/5">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Ocupación y Horarios: {court.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Haz clic en una franja libre para registrar una reserva manual como club.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setWeekIndex(prev => prev - 1)}
              className="p-1.5 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
              title="Semana anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5">
              {firstDay.displayDay} {firstDay.monthName} — {lastDay.displayDay} {lastDay.monthName}
            </span>

            <button
              onClick={() => setWeekIndex(prev => prev + 1)}
              className="p-1.5 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
              title="Semana siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {weekIndex !== 0 && (
              <button
                onClick={() => setWeekIndex(0)}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-xl text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors ml-1"
              >
                Hoy
              </button>
            )}
          </div>
        </div>

        {/* LEYENDA ADAPTADA CON CONTRASTE ELEGANTE */}
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <span className="w-3.5 h-3.5 rounded-md bg-emerald-500/20 dark:bg-emerald-500/30 border border-emerald-500/40" />
            <span>Libre (90 min)</span>
          </div>
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <span className="w-3.5 h-3.5 rounded-md bg-blue-600 border border-blue-500" />
            <span>Reserva de usuario</span>
          </div>
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <span className="w-3.5 h-3.5 rounded-md bg-amber-500/90 border border-amber-400" />
            <span>Entrenamiento</span>
          </div>
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <span className="w-3.5 h-3.5 rounded-md bg-slate-200 dark:bg-white/10 border border-slate-300 dark:border-white/10" />
            <span>Pausa / No disponible</span>
          </div>
        </div>

        {/* TIMELINE HORIZONTAL */}
        <div className="overflow-x-auto">
          <div className="min-w-[760px] space-y-2.5">
            
            {/* REGLA HORARIA */}
            <div className="flex items-center pl-36 pr-2 text-[11px] font-semibold text-slate-400 border-b border-slate-100 dark:border-white/5 pb-1">
              <div className="relative w-full h-4">
                {hourMarkers.map(hm => {
                  const percent = Math.max(0, Math.min(100, ((hm - minHourMin) / totalMinutesSpan) * 100));
                  return (
                    <span
                      key={hm}
                      className="absolute -translate-x-1/2"
                      style={{ left: `${percent}%` }}
                    >
                      {toTimeStr(hm)}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* DÍAS */}
            {weekDaysToShow.map(({ label, dayName, date, displayDay, monthName }) => {
              const dayConfig =
                globalOverrides?.[date] ??
                config.overrides?.[date] ??
                globalDays[dayName] ?? {
                  open: "08:00",
                  close: "23:00",
                  closed: false,
                  hasBreak: false,
                  break: { from: "", to: "" }
                };

              const trainingsForDay = (dayConfig.trainings && dayConfig.trainings.length > 0)
                ? dayConfig.trainings
                : (config.trainings || []).filter(tr => tr.day === dayName);

              const mergedCfg = {
                ...dayConfig,
                trainings: trainingsForDay.map(t => ({ ...t, day: (t as any).day ?? dayName })),
                reservas
              };

              const blocks: Block[] = getBlocks(mergedCfg, date);
              const isToday = new Date().toISOString().split("T")[0] === date;

              return (
                <div
                  key={date}
                  className={`flex items-center p-2 rounded-xl transition-all border ${
                    isToday
                      ? "border-blue-500/50 bg-blue-50/20 dark:bg-blue-950/20 shadow-sm"
                      : "border-slate-100 dark:border-white/5 hover:bg-slate-50/60 dark:hover:bg-white/5"
                  }`}
                >
                  {/* ETIQUETA DEL DÍA */}
                  <div className="w-36 shrink-0 pr-3">
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">
                      {label} {displayDay} {monthName}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {dayConfig.closed ? "Cerrado" : `${dayConfig.open} - ${dayConfig.close}`}
                    </span>
                  </div>

                  {/* BARRA DE FRANJAS */}
                  <div className="flex-1 relative h-11 rounded-xl overflow-hidden bg-slate-100 dark:bg-[#0B0D13] border border-slate-200/60 dark:border-white/10 flex">
                    {dayConfig.closed ? (
                      <div className="w-full h-full flex items-center justify-center text-xs font-bold text-rose-500 bg-rose-50/60 dark:bg-rose-950/20 italic">
                        Cerrado todo el día
                      </div>
                    ) : (
                      blocks.map((b, idx) => {
                        const blockDuration = Math.max(1, b.to - b.from);
                        const blockStartOffset = Math.max(0, b.from - minHourMin);
                        const widthPct = (blockDuration / totalMinutesSpan) * 100;
                        const leftPct = (blockStartOffset / totalMinutesSpan) * 100;

                        const isPast = isPastBlock(date, b.from);
                        const timeStr = `${toTimeStr(b.from)} - ${toTimeStr(b.to)}`;
                        const reserva = b.type === "reserva" ? getReservaForBlock(date, b) : null;

                        // ESTILOS POR TIPO DE BLOQUE
                        let blockStyle = "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 cursor-pointer";
                        let innerContent = (
                          <div className="flex items-center gap-1">
                            <PlusCircle className="w-3 h-3 opacity-70" />
                            <span>{toTimeStr(b.from)}</span>
                          </div>
                        );

                        if (b.type === "reserva") {
                          blockStyle = "bg-blue-600 hover:bg-blue-700 text-white shadow-sm cursor-pointer border border-blue-400/40";
                          innerContent = (
                            <div className="flex items-center gap-1 truncate px-1">
                              <User className="w-3 h-3 shrink-0" />
                              <span className="truncate">{(reserva as any)?.name || "Reservado"}</span>
                            </div>
                          );
                        } else if (b.type === "entrenamiento") {
                          blockStyle = "bg-amber-500/90 text-white cursor-default border border-amber-400/50";
                          innerContent = (
                            <div className="flex items-center gap-1 truncate px-1">
                              <Dumbbell className="w-3 h-3 shrink-0" />
                              <span className="truncate">Escuela</span>
                            </div>
                          );
                        } else if (b.type === "break") {
                          blockStyle = "bg-slate-200/80 dark:bg-white/10 text-slate-400 cursor-not-allowed border border-slate-300/40 dark:border-white/5";
                          innerContent = <span className="text-[10px] uppercase font-bold tracking-wider">Pausa</span>;
                        } else if (b.type === "noreservable") {
                          blockStyle = "bg-slate-100/50 dark:bg-white/5 text-slate-400/60 cursor-not-allowed border border-slate-200/30 dark:border-white/5";
                          innerContent = <span className="text-[10px]">—</span>;
                        }

                        if (isPast && b.type === "libre") {
                          blockStyle = "bg-slate-100/40 dark:bg-white/5 text-slate-400 cursor-not-allowed opacity-50";
                        }

                        return (
                          <div
                            key={idx}
                            style={{
                              position: "absolute",
                              left: `${leftPct}%`,
                              width: `${widthPct}%`,
                              height: "100%",
                            }}
                            className={`px-1.5 flex items-center justify-center text-xs font-semibold rounded-lg transition-all select-none ${blockStyle}`}
                            title={`${timeStr} · ${b.type === "libre" ? "Libre para reservar" : b.type}`}
                            onClick={() => {
                              if (b.type === "libre" && !isPast) {
                                // Abre el modal de reserva directa para el club
                                onReserve(date, b.from, b.to);
                              } else if (b.type === "reserva" && reserva) {
                                setActiveReservationModal(reserva);
                              }
                            }}
                          >
                            {innerContent}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* MODAL DETALLE DE RESERVA EXISTENTE */}
      {activeReservationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#12151E] rounded-2xl p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Detalle de Reserva
            </h3>
            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <p>
                <span className="font-semibold text-slate-400">Día:</span> {activeReservationModal.day}
              </p>
              <p>
                <span className="font-semibold text-slate-400">Horario:</span> {Math.floor(activeReservationModal.from / 60).toString().padStart(2, "0")}:{(activeReservationModal.from % 60).toString().padStart(2, "0")} - {Math.floor(activeReservationModal.to / 60).toString().padStart(2, "0")}:{(activeReservationModal.to % 60).toString().padStart(2, "0")}
              </p>
              {(activeReservationModal as any).name && (
                <p>
                  <span className="font-semibold text-slate-400">Cliente:</span> {(activeReservationModal as any).name}
                </p>
              )}
              {(activeReservationModal as any).phone && (
                <p>
                  <span className="font-semibold text-slate-400">Teléfono:</span> {(activeReservationModal as any).phone}
                </p>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={async () => {
                  const resId = (activeReservationModal as any)?.id || (activeReservationModal as any)?._id;
                  if (resId && onCancelReserva) {
                    await onCancelReserva(resId);
                  }
                  setActiveReservationModal(null);
                }}
                className="flex-1 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-700 transition-colors"
              >
                Cancelar Reserva
              </button>
              <button
                type="button"
                onClick={() => setActiveReservationModal(null)}
                className="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-200 dark:hover:bg-white/20 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
