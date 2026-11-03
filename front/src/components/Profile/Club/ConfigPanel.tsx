import { useState, useEffect, useRef } from "react";
import { Clock, Euro, Calendar, Dumbbell, Copy, Check, Plus, Trash2, Moon, Sun, ChevronRight, X } from "lucide-react";

type Training = {
  day?: string;
  from: string;
  duration: number;
};

type Break = {
  from: string;
  to: string;
};

export type DayConfig = {
  open: string;
  close: string;
  closed: boolean;
  hasBreak: boolean;
  break: Break;
  trainings?: Training[];
  pricePerPerson?: number;
  holidayName?: string;
};

type ConfigPanelProps = {
  globalDays: { [day: string]: DayConfig };
  setGlobalDays: (days: { [day: string]: DayConfig }) => void;
  cfg: {
    overrides?: { [date: string]: DayConfig };
    trainings: (Training & { day: string })[];
    pricePerPerson?: number;
  };
  setCfg: (c: {
    overrides?: { [date: string]: DayConfig };
    trainings: (Training & { day: string })[];
    pricePerPerson?: number;
  }) => void;
  saveGlobalOverride?: (date: string, override: DayConfig) => void;
  deleteGlobalOverride?: (date: string) => void;
  globalOverrides?: { [date: string]: DayConfig };
  clubLocation?: string; // ciudad o direccion del club
};

const daysList = [
  { key: "Lunes", short: "Lun" },
  { key: "Martes", short: "Mar" },
  { key: "Miércoles", short: "Mié" },
  { key: "Jueves", short: "Jue" },
  { key: "Viernes", short: "Vie" },
  { key: "Sábado", short: "Sáb" },
  { key: "Domingo", short: "Dom" }
];

export default function ConfigPanel({
  globalDays,
  setGlobalDays,
  cfg,
  setCfg,
  saveGlobalOverride,
  deleteGlobalOverride,
  globalOverrides = {},
  clubLocation = ""
}: ConfigPanelProps) {
  const [activeTab, setActiveTab] = useState<"semana" | "precio" | "excepciones" | "entrenamientos">("semana");
  const [selectedDay, setSelectedDay] = useState<string>("Lunes");
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  // Precio
  const pricePerPerson = cfg.pricePerPerson ?? "";
  const [localPrice, setLocalPrice] = useState(
    pricePerPerson !== undefined && pricePerPerson !== null ? pricePerPerson : ""
  );
  const [updatingPrice, setUpdatingPrice] = useState(false);

  // Excepciones
  const [overrideDate, setOverrideDate] = useState("");
  const [overrideConfig, setOverrideConfig] = useState<DayConfig>({
    open: "08:00",
    close: "23:00",
    closed: false,
    hasBreak: false,
    break: { from: "", to: "" },
    trainings: [],
    pricePerPerson: undefined,
  });
  const [showFestivosModal, setShowFestivosModal] = useState(false);
  const syncedRef = useRef(false);

  // Entrenamientos
  const [newTraining, setNewTraining] = useState<Training & { day: string }>({
    day: "Lunes",
    from: "10:00",
    duration: 60
  });

  const currentDayCfg = globalDays[selectedDay] || {
    open: "08:00",
    close: "23:00",
    closed: false,
    hasBreak: false,
    break: { from: "14:00", to: "16:00" }
  };

  // Sincronización automática silenciosa si hay dirección/localización real
  useEffect(() => {
    if (syncedRef.current) return;
    const loc = clubLocation.trim().toLowerCase();
    
    // Solo si hay ubicación válida y no contiene valores de prueba vacíos
    if (!loc || loc.length < 3 || loc === "sin direccion" || loc === "test") return;

    syncedRef.current = true;
    const year = new Date().getFullYear();

    fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/ES`)
      .then(r => r.ok ? r.json() : [])
      .then((holidays: { date: string; localName: string }[]) => {
        if (!holidays || holidays.length === 0) return;
        const currentOverrides = { ...(cfg.overrides || {}) };
        let modified = false;

        holidays.forEach(h => {
          if (!currentOverrides[h.date]) {
            currentOverrides[h.date] = {
              open: "09:00",
              close: "14:00",
              closed: true,
              hasBreak: false,
              break: { from: "", to: "" },
              trainings: [],
              holidayName: h.localName
            };
            modified = true;
            if (saveGlobalOverride) saveGlobalOverride(h.date, currentOverrides[h.date]);
          }
        });

        if (modified) {
          setCfg({ ...cfg, overrides: currentOverrides });
        }
      })
      .catch(() => {});
  }, [clubLocation]);

  const updateSelectedDay = (partial: Partial<DayConfig>) => {
    setGlobalDays({
      ...globalDays,
      [selectedDay]: {
        ...currentDayCfg,
        ...partial
      }
    });
  };

  const copyToAll = () => {
    const updated = { ...globalDays };
    daysList.forEach(d => {
      updated[d.key] = { ...currentDayCfg };
    });
    setGlobalDays(updated);
    setCopiedNotice("Horario copiado a los 7 días");
    setTimeout(() => setCopiedNotice(null), 2500);
  };

  const copyToWorkdays = () => {
    const updated = { ...globalDays };
    ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"].forEach(d => {
      updated[d] = { ...currentDayCfg };
    });
    setGlobalDays(updated);
    setCopiedNotice("Copiado a Lunes-Viernes");
    setTimeout(() => setCopiedNotice(null), 2500);
  };

  const allCombinedOverrides = { ...globalOverrides, ...(cfg.overrides || {}) };
  const totalExcepciones = Object.keys(allCombinedOverrides).length;

  return (
    <div className="bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 p-5 sm:p-6 shadow-sm mb-6 space-y-6">
      
      {/* PESTAÑAS DE NAVEGACIÓN */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 dark:border-white/5 pb-3">
        <button
          onClick={() => setActiveTab("semana")}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "semana"
              ? "bg-blue-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5"
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Horario Semanal</span>
        </button>

        <button
          onClick={() => setActiveTab("precio")}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "precio"
              ? "bg-blue-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5"
          }`}
        >
          <Euro className="w-4 h-4" />
          <span>Tarifa / Precio</span>
        </button>

        <button
          onClick={() => setActiveTab("excepciones")}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "excepciones"
              ? "bg-blue-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5"
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Festivos y Excepciones ({totalExcepciones})</span>
        </button>

        <button
          onClick={() => setActiveTab("entrenamientos")}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "entrenamientos"
              ? "bg-blue-600 text-white shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5"
          }`}
        >
          <Dumbbell className="w-4 h-4" />
          <span>Entrenamientos ({cfg.trainings?.length || 0})</span>
        </button>
      </div>

      {/* 1. HORARIO SEMANAL */}
      {activeTab === "semana" && (
        <div className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Selecciona un día para configurar
              </span>
              {copiedNotice && (
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  {copiedNotice}
                </span>
              )}
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {daysList.map(d => {
                const isSelected = selectedDay === d.key;
                const isClosed = globalDays[d.key]?.closed;

                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => setSelectedDay(d.key)}
                    className={`py-3 px-2 rounded-xl flex flex-col items-center justify-center gap-1 border transition-all ${
                      isSelected
                        ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-bold shadow-sm"
                        : "border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <span className="text-xs sm:text-sm">{d.short}</span>
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isClosed ? "bg-rose-500" : "bg-emerald-500"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0B0D13] border border-slate-200/80 dark:border-white/5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/60 dark:border-white/5">
              <div className="flex items-center gap-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {selectedDay}
                </h3>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                    currentDayCfg.closed
                      ? "bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400"
                      : "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {currentDayCfg.closed ? "Cerrado todo el día" : "Abierto"}
                </span>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={currentDayCfg.closed}
                  onChange={e => updateSelectedDay({ closed: e.target.checked })}
                  className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                Marcar como cerrado
              </label>
            </div>

            {!currentDayCfg.closed ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Sun className="w-4 h-4 text-amber-500" />
                    Horario general de apertura
                  </span>
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <label className="block text-[11px] text-slate-500 mb-1">Apertura</label>
                      <input
                        type="time"
                        value={currentDayCfg.open}
                        onChange={e => updateSelectedDay({ open: e.target.value })}
                        className="w-full text-sm font-semibold px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                    <span className="text-slate-400 pt-5">—</span>
                    <div className="flex-1">
                      <label className="block text-[11px] text-slate-500 mb-1">Cierre</label>
                      <input
                        type="time"
                        value={currentDayCfg.close}
                        onChange={e => updateSelectedDay({ close: e.target.value })}
                        className="w-full text-sm font-semibold px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Moon className="w-4 h-4 text-indigo-500" />
                      Pausa a mediodía (siesta)
                    </span>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-slate-600 dark:text-slate-400">
                      <input
                        type="checkbox"
                        checked={currentDayCfg.hasBreak}
                        onChange={e => updateSelectedDay({ hasBreak: e.target.checked })}
                        className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                      />
                      Habilitar
                    </label>
                  </div>

                  {currentDayCfg.hasBreak ? (
                    <div className="flex items-center gap-3">
                      <div className="flex-1">
                        <label className="block text-[11px] text-slate-500 mb-1">Inicio pausa</label>
                        <input
                          type="time"
                          value={currentDayCfg.break.from}
                          onChange={e =>
                            updateSelectedDay({
                              break: { ...currentDayCfg.break, from: e.target.value }
                            })
                          }
                          className="w-full text-sm font-semibold px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                      </div>
                      <span className="text-slate-400 pt-5">—</span>
                      <div className="flex-1">
                        <label className="block text-[11px] text-slate-500 mb-1">Fin pausa</label>
                        <input
                          type="time"
                          value={currentDayCfg.break.to}
                          onChange={e =>
                            updateSelectedDay({
                              break: { ...currentDayCfg.break, to: e.target.value }
                            })
                          }
                          className="w-full text-sm font-semibold px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 dark:text-slate-500 pt-3 italic">
                      Horario continuado sin descansos intermedios.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-rose-500 dark:text-rose-400 py-3">
                Las pistas permanecerán bloqueadas y no admitirán reservas en este día.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-4 border-t border-slate-200/60 dark:border-white/5">
              <span className="text-xs text-slate-500 mr-2">Acciones rápidas con {selectedDay}:</span>
              <button
                type="button"
                onClick={copyToWorkdays}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar a Lun-Vie
              </button>
              <button
                type="button"
                onClick={copyToAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                Aplicar a toda la semana
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. TARIFA / PRECIO */}
      {activeTab === "precio" && (
        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0B0D13] border border-slate-200/80 dark:border-white/5 space-y-4 max-w-xl">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
              Precio estándar por jugador
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tarifa base que se aplicará en cada reserva por persona para esta pista.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-[200px]">
              <input
                type="number"
                min={0}
                step={0.5}
                value={localPrice}
                onChange={e => setLocalPrice(e.target.value)}
                placeholder="0.00"
                className="w-full text-base font-bold pl-8 pr-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 outline-none"
              />
              <Euro className="w-4 h-4 text-slate-400 absolute left-2.5 top-3.5" />
            </div>

            <button
              disabled={updatingPrice || localPrice === "" || +localPrice === pricePerPerson}
              onClick={async () => {
                setUpdatingPrice(true);
                await setCfg({
                  ...cfg,
                  pricePerPerson: localPrice === "" ? undefined : +localPrice,
                });
                setUpdatingPrice(false);
              }}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-all shadow-sm"
            >
              {updatingPrice ? "Actualizando..." : "Guardar precio"}
            </button>
          </div>
        </div>
      )}

      {/* 3. EXCEPCIONES Y FESTIVOS (VISTA COLAPSADA CON ACCESO A TABLA) */}
      {activeTab === "excepciones" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#0B0D13] border border-slate-200/80 dark:border-white/5">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Días festivos y excepciones programadas
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {totalExcepciones > 0
                  ? `Tienes ${totalExcepciones} fechas configuradas como festivo o con horario especial.`
                  : "No hay festivos ni excepciones registradas actualmente."}
              </p>
            </div>
            {totalExcepciones > 0 && (
              <button
                type="button"
                onClick={() => setShowFestivosModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-all shadow-sm shrink-0"
              >
                <span>Ver lista de festivos ({totalExcepciones})</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* FORMULARIO DE AÑADIR EXCEPCIÓN MANUAL */}
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0B0D13] border border-slate-200/80 dark:border-white/5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
                Añadir fecha puntual
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bloquea o altera el horario para un día concreto (mantenimiento, lluvia o torneo).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Fecha</label>
                <input
                  type="date"
                  value={overrideDate}
                  onChange={e => setOverrideDate(e.target.value)}
                  min={new Date().toISOString().split("T")[0]}
                  className="text-xs font-semibold px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-100 outline-none"
                />
              </div>

              {!overrideConfig.closed && (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Apertura</label>
                    <input
                      type="time"
                      value={overrideConfig.open}
                      onChange={e => setOverrideConfig({ ...overrideConfig, open: e.target.value })}
                      className="text-xs font-semibold px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-100 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Cierre</label>
                    <input
                      type="time"
                      value={overrideConfig.close}
                      onChange={e => setOverrideConfig({ ...overrideConfig, close: e.target.value })}
                      className="text-xs font-semibold px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-100 outline-none"
                    />
                  </div>
                </>
              )}

              <div className="pt-4">
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={overrideConfig.closed}
                    onChange={e => setOverrideConfig({ ...overrideConfig, closed: e.target.checked })}
                    className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                  />
                  Cerrado
                </label>
              </div>

              <div className="pt-4 flex gap-2">
                <button
                  type="button"
                  disabled={!overrideDate}
                  onClick={() => {
                    if (!overrideDate) return;
                    setCfg({
                      ...cfg,
                      overrides: {
                        ...(cfg.overrides || {}),
                        [overrideDate]: { ...overrideConfig }
                      }
                    });
                    setOverrideDate("");
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm"
                >
                  Guardar en esta pista
                </button>

                {saveGlobalOverride && (
                  <button
                    type="button"
                    disabled={!overrideDate}
                    onClick={() => {
                      if (!overrideDate) return;
                      saveGlobalOverride(overrideDate, overrideConfig);
                      setOverrideDate("");
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-50 transition-colors"
                  >
                    Aplicar a todo el club
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. ENTRENAMIENTOS */}
      {activeTab === "entrenamientos" && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0B0D13] border border-slate-200/80 dark:border-white/5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
                Bloquear franjas para entrenamientos fijos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Estas horas quedarán reservadas para la escuela y no se ofrecerán al público.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Día</label>
                <select
                  value={newTraining.day}
                  onChange={e => setNewTraining({ ...newTraining, day: e.target.value })}
                  className="text-xs font-semibold px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-100 outline-none"
                >
                  {daysList.map(d => (
                    <option key={d.key} value={d.key}>
                      {d.key}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Hora de inicio</label>
                <input
                  type="time"
                  value={newTraining.from}
                  onChange={e => setNewTraining({ ...newTraining, from: e.target.value })}
                  className="text-xs font-semibold px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-100 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Duración (min)</label>
                <input
                  type="number"
                  min={30}
                  max={240}
                  step={15}
                  value={newTraining.duration}
                  onChange={e => setNewTraining({ ...newTraining, duration: +e.target.value })}
                  className="text-xs font-semibold px-3 py-2 w-24 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 text-slate-800 dark:text-slate-100 outline-none"
                />
              </div>

              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setCfg({
                      ...cfg,
                      trainings: [...(cfg.trainings || []), { ...newTraining }]
                    });
                    setNewTraining({ day: "Lunes", from: "10:00", duration: 60 });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Añadir entrenamiento
                </button>
              </div>
            </div>
          </div>

          {(cfg.trainings || []).length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Entrenamientos programados:
              </span>
              <div className="flex flex-wrap gap-2">
                {cfg.trainings.map((tr: Training & { day: string }, i: number) => (
                  <div
                    key={i}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-white/10 text-xs font-semibold"
                  >
                    <span>
                      {tr.day} · {tr.from} ({tr.duration} min)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCfg({
                          ...cfg,
                          trainings: cfg.trainings.filter((_, j) => i !== j)
                        });
                      }}
                      className="text-slate-400 hover:text-rose-500 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL / TABLA DE FESTIVOS COMPACTA */}
      {showFestivosModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowFestivosModal(false)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-[#12151E] rounded-2xl p-6 border border-slate-200 dark:border-white/10 shadow-2xl relative space-y-4 max-h-[85vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/5">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Festivos y excepciones registradas
                </h3>
                <p className="text-xs text-slate-500">
                  Elimina o modifica cualquier fecha si el club va a abrir con normalidad.
                </p>
              </div>
              <button
                onClick={() => setShowFestivosModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-white/5">
                  <tr>
                    <th className="pb-2 font-bold">Fecha</th>
                    <th className="pb-2 font-bold">Descripción</th>
                    <th className="pb-2 font-bold">Estado</th>
                    <th className="pb-2 text-right font-bold">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5 text-slate-700 dark:text-slate-300">
                  {Object.entries(cfg.overrides || {})
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([date, oConf]) => (
                      <tr key={date} className="hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                        <td className="py-2.5 font-bold text-slate-900 dark:text-white">{date}</td>
                        <td className="py-2.5">{oConf.holidayName || "Excepción configurada"}</td>
                        <td className="py-2.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            oConf.closed
                              ? "bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"
                              : "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400"
                          }`}>
                            {oConf.closed ? "Cerrado" : `${oConf.open} - ${oConf.close}`}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            title="Eliminar excepción / reabrir día"
                            onClick={async () => {
                              if (globalOverrides[date] && deleteGlobalOverride) {
                                await deleteGlobalOverride(date);
                              }
                              const updated = { ...(cfg.overrides || {}) };
                              delete updated[date];
                              setCfg({ ...cfg, overrides: updated });
                            }}
                            className="p-1 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-white/5 flex justify-end">
              <button
                onClick={() => setShowFestivosModal(false)}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
