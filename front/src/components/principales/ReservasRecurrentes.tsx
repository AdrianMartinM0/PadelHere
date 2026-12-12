import React, { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import {
  EstadoReservaRecurrente,
  FiltrosReservasRecurrentes,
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

const ESTADOS_LABEL: Record<EstadoReservaRecurrente, string> = {
  activa: "Activa",
  pausada: "Pausada",
  cancelada: "Cancelada",
};

const ESTADOS_BADGE: Record<EstadoReservaRecurrente, string> = {
  activa: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  pausada: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300",
  cancelada: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
};

export const ReservasRecurrentes: React.FC = () => {
  const { userType, userData, clubData } = useContext(AuthContext);
  const isClub = userType === "club";
  const ownerId = (clubData?.id as string | undefined) || (userData?.id as string | undefined) || "";

  const [series, setSeries] = useState<ReservaRecurrente[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [filtroEstado, setFiltroEstado] = useState<"" | EstadoReservaRecurrente>("");

  // Formulario de creación
  const [pistaId, setPistaId] = useState<string>("");
  const [clubIdInput, setClubIdInput] = useState<string>("");
  const [diaSemana, setDiaSemana] = useState<number>(1);
  const [horaInicio, setHoraInicio] = useState<string>("18:00");
  const [horaFin, setHoraFin] = useState<string>("19:30");
  const [fechaInicio, setFechaInicio] = useState<string>("");
  const [fechaFin, setFechaFin] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Gestión de excepciones por serie
  const [excepcionInputs, setExcepcionInputs] = useState<Record<string, string>>({});

  const cargarSeries = async () => {
    if (!ownerId) {
      setSeries([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const filtros: FiltrosReservasRecurrentes = isClub
        ? { club_id: ownerId }
        : { usuario_id: ownerId };
      if (filtroEstado) {
        filtros.estado = filtroEstado;
      }
      const data = await reservasService.listarReservasRecurrentes(filtros);
      setSeries(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar las reservas recurrentes");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void cargarSeries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, isClub, filtroEstado]);

  const handleCrear = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const targetClubId = isClub ? ownerId : clubIdInput.trim();
    const targetUsuarioId = ownerId;

    if (!targetClubId || !targetUsuarioId || !pistaId.trim() || !fechaInicio) {
      setError("Completa los campos obligatorios: pista, fecha de inicio y club/usuario.");
      return;
    }

    setSubmitting(true);
    try {
      const nueva = await reservasService.crearReservaRecurrente({
        club_id: targetClubId,
        usuario_id: targetUsuarioId,
        pista_id: pistaId.trim(),
        dia_semana: diaSemana,
        hora_inicio: horaInicio,
        hora_fin: horaFin,
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin ? fechaFin : null,
      });
      setSeries((prev) => [nueva, ...prev]);
      setPistaId("");
      setFechaInicio("");
      setFechaFin("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la reserva recurrente");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCambiarEstado = async (id: string, nuevoEstado: EstadoReservaRecurrente) => {
    setError(null);
    try {
      const actualizada = await reservasService.actualizarEstadoReservaRecurrente(id, nuevoEstado);
      setSeries((prev) => prev.map((s) => (s.id === id ? actualizada : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el estado");
    }
  };

  const handleAgregarExcepcion = async (id: string) => {
    const fecha = (excepcionInputs[id] ?? "").trim();
    if (!fecha) return;

    setError(null);
    try {
      const actualizada = await reservasService.agregarExcepcionReservaRecurrente(id, fecha);
      setSeries((prev) => prev.map((s) => (s.id === id ? actualizada : s)));
      setExcepcionInputs((prev) => ({ ...prev, [id]: "" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo agregar la excepción");
    }
  };

  const handleQuitarExcepcion = async (id: string, fecha: string) => {
    setError(null);
    try {
      const actualizada = await reservasService.quitarExcepcionReservaRecurrente(id, fecha);
      setSeries((prev) => prev.map((s) => (s.id === id ? actualizada : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo quitar la excepción");
    }
  };

  const getDiaLabel = (dia: number) =>
    DIAS_SEMANA.find((d) => d.value === dia)?.label ?? `Día ${dia}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Reservas Recurrentes
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Gestiona tus series semanales y días festivos o excepciones.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="filtro-estado" className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Estado:
          </label>
          <select
            id="filtro-estado"
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value as "" | EstadoReservaRecurrente)}
            className="rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-1.5 text-sm text-gray-900 dark:text-gray-100"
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
          className="rounded-md bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 p-4 text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handleCrear}
        className="bg-white dark:bg-gray-800 rounded-lg shadow p-5 space-y-4 border border-gray-200 dark:border-gray-700"
      >
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          Nueva reserva recurrente
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {!isClub && (
            <div>
              <label htmlFor="club-id" className="block text-sm font-medium mb-1">
                Club ID
              </label>
              <input
                id="club-id"
                type="text"
                value={clubIdInput}
                onChange={(e) => setClubIdInput(e.target.value)}
                placeholder="ID del club"
                required
                className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="pista-id" className="block text-sm font-medium mb-1">
              Pista ID
            </label>
            <input
              id="pista-id"
              type="text"
              value={pistaId}
              onChange={(e) => setPistaId(e.target.value)}
              placeholder="Ej. pista-1"
              required
              className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="dia-semana" className="block text-sm font-medium mb-1">
              Día de la semana
            </label>
            <select
              id="dia-semana"
              value={diaSemana}
              onChange={(e) => setDiaSemana(Number(e.target.value))}
              className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
            >
              {DIAS_SEMANA.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="hora-inicio" className="block text-sm font-medium mb-1">
              Hora inicio
            </label>
            <input
              id="hora-inicio"
              type="time"
              value={horaInicio}
              onChange={(e) => setHoraInicio(e.target.value)}
              required
              className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="hora-fin" className="block text-sm font-medium mb-1">
              Hora fin
            </label>
            <input
              id="hora-fin"
              type="time"
              value={horaFin}
              onChange={(e) => setHoraFin(e.target.value)}
              required
              className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="fecha-inicio" className="block text-sm font-medium mb-1">
              Fecha inicio
            </label>
            <input
              id="fecha-inicio"
              type="date"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              required
              className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="fecha-fin" className="block text-sm font-medium mb-1">
              Fecha fin (opcional)
            </label>
            <input
              id="fecha-fin"
              type="date"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
          >
            {submitting ? "Creando..." : "Crear reserva recurrente"}
          </button>
        </div>
      </form>

      {loading ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">Cargando reservas recurrentes...</p>
      ) : series.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 text-center text-sm text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700">
          No hay reservas recurrentes registradas.
        </div>
      ) : (
        <div className="space-y-4">
          {series.map((serie) => (
            <div
              key={serie.id}
              className="bg-white dark:bg-gray-800 rounded-lg shadow p-5 border border-gray-200 dark:border-gray-700 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {getDiaLabel(serie.dia_semana)} · {serie.hora_inicio} - {serie.hora_fin}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${ESTADOS_BADGE[serie.estado]}`}
                    >
                      {ESTADOS_LABEL[serie.estado]}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Pista: {serie.pista_id} · Desde {serie.fecha_inicio}
                    {serie.fecha_fin ? ` hasta ${serie.fecha_fin}` : " (sin fecha fin)"}
                  </p>
                </div>

                {serie.estado !== "cancelada" && (
                  <div className="flex flex-wrap gap-2">
                    {serie.estado === "activa" ? (
                      <button
                        type="button"
                        onClick={() => void handleCambiarEstado(serie.id, "pausada")}
                        className="px-3 py-1 rounded-md bg-yellow-500 hover:bg-yellow-600 text-white text-xs font-medium"
                      >
                        Pausar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleCambiarEstado(serie.id, "activa")}
                        className="px-3 py-1 rounded-md bg-green-600 hover:bg-green-700 text-white text-xs font-medium"
                      >
                        Reactivar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCambiarEstado(serie.id, "cancelada")}
                      className="px-3 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
                    >
                      Cancelar serie
                    </button>
                  </div>
                )}
              </div>

              <div className="border-t border-gray-200 dark:border-gray-700 pt-3 space-y-2">
                <div className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  Excepciones / Festivos:
                </div>

                <div className="flex flex-wrap gap-2">
                  {(serie.excepciones ?? []).length === 0 ? (
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      Sin excepciones
                    </span>
                  ) : (
                    serie.excepciones.map((fecha) => (
                      <span
                        key={fecha}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-700 text-xs text-gray-800 dark:text-gray-200"
                      >
                        {fecha}
                        <button
                          type="button"
                          aria-label={`Quitar excepción ${fecha}`}
                          onClick={() => void handleQuitarExcepcion(serie.id, fecha)}
                          className="text-red-500 hover:text-red-700 font-bold"
                        >
                          ×
                        </button>
                      </span>
                    ))
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="date"
                    aria-label={`Nueva excepción para ${serie.id}`}
                    value={excepcionInputs[serie.id] ?? ""}
                    onChange={(e) =>
                      setExcepcionInputs((prev) => ({ ...prev, [serie.id]: e.target.value }))
                    }
                    className="rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void handleAgregarExcepcion(serie.id)}
                    className="px-3 py-1 rounded-md bg-gray-800 dark:bg-gray-600 hover:bg-gray-900 text-white text-xs font-medium"
                  >
                    Añadir excepción
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ReservasRecurrentes;
