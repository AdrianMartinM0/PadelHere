import React, { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import {
  EstadoReservaRecurrente,
  FiltrosReservasRecurrentes,
  NuevaReservaRecurrente,
  ReservaRecurrente,
  reservasService,
} from "../../supabase/reservas.service";

const DIAS_SEMANA: { value: number; label: string }[] = [
  { value: 0, label: "Domingo" },
  { value: 1, label: "Lunes" },
  { value: 2, label: "Martes" },
  { value: 3, label: "Miércoles" },
  { value: 4, label: "Jueves" },
  { value: 5, label: "Viernes" },
  { value: 6, label: "Sábado" },
];

const ESTADO_BADGE: Record<EstadoReservaRecurrente, string> = {
  activa: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  pausada: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  cancelada: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300",
};

export const ReservasRecurrentes: React.FC = () => {
  const { userType, userData, clubData } = useContext(AuthContext);
  const isClub = userType === "club";
  const activeId = (isClub ? clubData?.id || userData?.id : userData?.id) as
    | string
    | undefined;

  const [series, setSeries] = useState<ReservaRecurrente[]>([]);
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoReservaRecurrente | "">("");
  const [loading, setLoading] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Formulario de nueva serie
  const [clubIdInput, setClubIdInput] = useState<string>(
    (clubData?.id as string | undefined) ?? ""
  );
  const [pistaId, setPistaId] = useState<string>("");
  const [diaSemana, setDiaSemana] = useState<number>(1);
  const [horaInicio, setHoraInicio] = useState<string>("18:00");
  const [horaFin, setHoraFin] = useState<string>("19:30");
  const [fechaInicio, setFechaInicio] = useState<string>("");
  const [fechaFin, setFechaFin] = useState<string>("");

  // Fechas de excepción pendientes por serie
  const [excepcionInputs, setExcepcionInputs] = useState<Record<string, string>>({});

  const cargarSeries = async (estado: EstadoReservaRecurrente | "" = estadoFiltro) => {
    if (!activeId) return;
    setLoading(true);
    setError(null);
    try {
      const filtros: FiltrosReservasRecurrentes = isClub
        ? { club_id: activeId }
        : { usuario_id: activeId };

      if (estado) {
        filtros.estado = estado;
      }

      const data = await reservasService.listarReservasRecurrentes(filtros);
      setSeries(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar las reservas recurrentes"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void cargarSeries(estadoFiltro);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, isClub, estadoFiltro]);

  const handleCrear = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const targetClubId = isClub
      ? activeId || ""
      : clubIdInput.trim() || (clubData?.id as string | undefined) || "";
    const targetUserId = (userData?.id as string | undefined) || activeId || "";

    if (!targetClubId || !targetUserId || !pistaId.trim() || !fechaInicio) {
      setError("Completa los campos obligatorios: pista, club y fecha de inicio.");
      return;
    }

    const payload: NuevaReservaRecurrente = {
      club_id: targetClubId,
      pista_id: pistaId.trim(),
      usuario_id: targetUserId,
      dia_semana: diaSemana,
      hora_inicio: horaInicio,
      hora_fin: horaFin,
      fecha_inicio: fechaInicio,
      fecha_fin: fechaFin ? fechaFin : null,
    };

    setSubmitting(true);
    try {
      const creada = await reservasService.crearReservaRecurrente(payload);
      setSeries((prev) => [creada, ...prev]);
      setPistaId("");
      setFechaFin("");
      setSuccessMsg("Reserva recurrente creada correctamente.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al crear la reserva recurrente"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCambiarEstado = async (
    id: string,
    nuevoEstado: EstadoReservaRecurrente
  ) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const actualizada = await reservasService.actualizarEstadoReservaRecurrente(
        id,
        nuevoEstado
      );
      setSeries((prev) =>
        prev.map((item) => (item.id === id ? actualizada : item))
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al actualizar el estado de la reserva recurrente"
      );
    }
  };

  const handleAgregarExcepcion = async (id: string) => {
    const fecha = excepcionInputs[id]?.trim();
    if (!fecha) return;
    setError(null);
    setSuccessMsg(null);
    try {
      const actualizada = await reservasService.agregarExcepcionReservaRecurrente(
        id,
        fecha
      );
      setSeries((prev) =>
        prev.map((item) => (item.id === id ? actualizada : item))
      );
      setExcepcionInputs((prev) => ({ ...prev, [id]: "" }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al añadir la excepción"
      );
    }
  };

  const handleQuitarExcepcion = async (id: string, fecha: string) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const actualizada = await reservasService.quitarExcepcionReservaRecurrente(
        id,
        fecha
      );
      setSeries((prev) =>
        prev.map((item) => (item.id === id ? actualizada : item))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al quitar la excepción"
      );
    }
  };

  const getDiaLabel = (dia: number): string =>
    DIAS_SEMANA.find((d) => d.value === dia)?.label ?? `Día ${dia}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Reservas Recurrentes
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Gestiona series semanales de pistas, cambios de estado y días festivos o excepciones.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="filtro-estado-recurrentes"
            className="text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Estado:
          </label>
          <select
            id="filtro-estado-recurrentes"
            value={estadoFiltro}
            onChange={(e) =>
              setEstadoFiltro(e.target.value as EstadoReservaRecurrente | "")
            }
            className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
          >
            <option value="">Todos</option>
            <option value="activa">Activa</option>
            <option value="pausada">Pausada</option>
            <option value="cancelada">Cancelada</option>
          </select>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-900/30 dark:border-rose-700 px-4 py-3 text-sm text-rose-800 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="rounded-lg border border-emerald-300 bg-emerald-50 dark:bg-emerald-900/30 dark:border-emerald-700 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200"
        >
          {successMsg}
        </div>
      )}

      <section className="rounded-xl bg-white dark:bg-gray-800 p-6 shadow-sm border border-gray-200 dark:border-gray-700">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Nueva Reserva Recurrente
        </h2>
        <form onSubmit={handleCrear} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {!isClub && (
            <div>
              <label
                htmlFor="recurrente-club-id"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                ID del Club
              </label>
              <input
                id="recurrente-club-id"
                type="text"
                value={clubIdInput}
                onChange={(e) => setClubIdInput(e.target.value)}
                placeholder="club-1"
                required
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="recurrente-pista-id"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              Pista
            </label>
            <input
              id="recurrente-pista-id"
              type="text"
              value={pistaId}
              onChange={(e) => setPistaId(e.target.value)}
              placeholder="Ej. Pista 1"
              required
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="recurrente-dia-semana"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              Día de la semana
            </label>
            <select
              id="recurrente-dia-semana"
              value={diaSemana}
              onChange={(e) => setDiaSemana(Number(e.target.value))}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
            >
              {DIAS_SEMANA.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="recurrente-hora-inicio"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              Hora inicio
            </label>
            <input
              id="recurrente-hora-inicio"
              type="time"
              value={horaInicio}
              onChange={(e) => setHoraInicio(e.target.value)}
              required
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="recurrente-hora-fin"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              Hora fin
            </label>
            <input
              id="recurrente-hora-fin"
              type="time"
              value={horaFin}
              onChange={(e) => setHoraFin(e.target.value)}
              required
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="recurrente-fecha-inicio"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              Fecha inicio
            </label>
            <input
              id="recurrente-fecha-inicio"
              type="date"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              required
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="recurrente-fecha-fin"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              Fecha fin (opcional)
            </label>
            <input
              id="recurrente-fecha-fin"
              type="date"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-4 py-2 text-sm font-medium text-white transition-colors"
            >
              {submitting ? "Creando..." : "Crear Reserva Recurrente"}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          Series Programadas
        </h2>

        {loading ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Cargando reservas recurrentes...
          </p>
        ) : series.length === 0 ? (
          <div className="rounded-xl bg-white dark:bg-gray-800 p-6 text-center text-sm text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700">
            No hay reservas recurrentes registradas.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {series.map((serie) => (
              <article
                key={serie.id}
                className="rounded-xl bg-white dark:bg-gray-800 p-5 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-900 dark:text-white">
                        Pista {serie.pista_id} — {getDiaLabel(serie.dia_semana)}
                      </h3>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          ESTADO_BADGE[serie.estado]
                        }`}
                      >
                        {serie.estado}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                      Horario: {serie.hora_inicio} - {serie.hora_fin} | Desde{" "}
                      {serie.fecha_inicio}
                      {serie.fecha_fin ? ` hasta ${serie.fecha_fin}` : " (sin fecha fin)"}
                    </p>
                  </div>

                  {serie.estado !== "cancelada" && (
                    <div className="flex flex-wrap items-center gap-2">
                      {serie.estado === "activa" ? (
                        <button
                          type="button"
                          onClick={() => handleCambiarEstado(serie.id, "pausada")}
                          className="rounded-lg border border-amber-500 px-3 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-900/30"
                        >
                          Pausar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCambiarEstado(serie.id, "activa")}
                          className="rounded-lg border border-emerald-500 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/30"
                        >
                          Activar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCambiarEstado(serie.id, "cancelada")}
                        className="rounded-lg border border-rose-500 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-900/30"
                      >
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>

                <div className="border-t border-gray-200 dark:border-gray-700 pt-3 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <label
                      htmlFor={`excepcion-${serie.id}`}
                      className="text-xs font-medium text-gray-700 dark:text-gray-300"
                    >
                      Excepciones / Festivos:
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id={`excepcion-${serie.id}`}
                        type="date"
                        aria-label={`Nueva excepción para ${serie.id}`}
                        value={excepcionInputs[serie.id] ?? ""}
                        onChange={(e) =>
                          setExcepcionInputs((prev) => ({
                            ...prev,
                            [serie.id]: e.target.value,
                          }))
                        }
                        className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleAgregarExcepcion(serie.id)}
                        className="rounded-lg bg-gray-800 dark:bg-gray-700 hover:bg-gray-900 dark:hover:bg-gray-600 px-3 py-1 text-xs font-medium text-white"
                      >
                        Añadir excepción
                      </button>
                    </div>
                  </div>

                  {serie.excepciones && serie.excepciones.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {serie.excepciones.map((fecha) => (
                        <span
                          key={fecha}
                          className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 dark:bg-gray-700 px-3 py-1 text-xs text-gray-800 dark:text-gray-200"
                        >
                          {fecha}
                          <button
                            type="button"
                            aria-label={`Quitar excepción ${fecha}`}
                            onClick={() => handleQuitarExcepcion(serie.id, fecha)}
                            className="text-rose-600 dark:text-rose-400 hover:text-rose-800 font-bold"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Sin excepciones configuradas.
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default ReservasRecurrentes;
