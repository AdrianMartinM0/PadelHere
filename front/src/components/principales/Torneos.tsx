import React, { useContext, useEffect, useState, useCallback } from 'react';
import { AuthContext } from '../../context/AuthContext';
import * as torneosService from '../../supabase/torneos.service';
import type {
  TorneoDetalle,
  TorneoEstado,
  TorneoParejaRecord,
  TorneoPartidoRecord,
  TorneoRecord,
} from '../../supabase/torneos.service';

type EstadoFiltro = '' | 'abierto' | 'en_curso' | 'finalizado';

const ESTADO_LABELS: Record<TorneoEstado, string> = {
  abierto: 'Abierto',
  en_curso: 'En curso',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

const ESTADO_BADGE_CLASSES: Record<TorneoEstado, string> = {
  abierto: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  en_curso: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  finalizado: 'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
  cancelado: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
};

export const Torneos: React.FC = () => {
  const { userType, userData, clubData } = useContext(AuthContext);

  const isClub =
    userType === 'club' ||
    (userType as string) === 'club_admin' ||
    userData?.role === 'club_admin';

  const clubId: string = clubData?.id || userData?.id || '';
  const jugadorId: string = userData?.id || '';

  const [torneos, setTorneos] = useState<TorneoRecord[]>([]);
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoFiltro>('');
  const [loadingList, setLoadingList] = useState<boolean>(true);
  const [selectedTorneo, setSelectedTorneo] = useState<TorneoDetalle | null>(null);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Formulario creación torneo (Club)
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [nombre, setNombre] = useState<string>('');
  const [categoria, setCategoria] = useState<string>('general');
  const [formato, setFormato] = useState<string>('eliminacion_directa');
  const [fechaInicio, setFechaInicio] = useState<string>('');
  const [fechaFin, setFechaFin] = useState<string>('');
  const [maxParejas, setMaxParejas] = useState<number>(8);
  const [submittingCreate, setSubmittingCreate] = useState<boolean>(false);

  // Formulario inscripción pareja (Jugador)
  const [nombrePareja, setNombrePareja] = useState<string>('');
  const [jugador2Id, setJugador2Id] = useState<string>('');
  const [submittingInscripcion, setSubmittingInscripcion] = useState<boolean>(false);

  // Registro de resultado (Club)
  const [resultadoInputs, setResultadoInputs] = useState<
    Record<string, { ganador_id: string; marcador: string }>
  >({});
  const [submittingAction, setSubmittingAction] = useState<boolean>(false);

  const cargarTorneos = useCallback(async () => {
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const filtro = estadoFiltro ? { estado: estadoFiltro } : undefined;
      const data = await torneosService.listarTorneos(filtro);
      setTorneos(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al cargar torneos');
    } finally {
      setLoadingList(false);
    }
  }, [estadoFiltro]);

  useEffect(() => {
    void cargarTorneos();
  }, [cargarTorneos]);

  const seleccionarTorneo = async (torneoId: string) => {
    setLoadingDetail(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const detalle = await torneosService.obtenerTorneoPorId(torneoId);
      setSelectedTorneo(detalle);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al cargar el detalle del torneo');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCrearTorneo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clubId) {
      setErrorMsg('No se encontró el identificador del club');
      return;
    }
    setSubmittingCreate(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const creado = await torneosService.crearTorneo({
        club_id: clubId,
        nombre,
        categoria,
        formato,
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin || null,
        max_parejas: maxParejas,
      });
      setNombre('');
      setFechaInicio('');
      setFechaFin('');
      setMaxParejas(8);
      setShowCreateForm(false);
      setSuccessMsg(`Torneo "${creado.nombre}" creado correctamente`);
      await cargarTorneos();
      await seleccionarTorneo(creado.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo crear el torneo');
    } finally {
      setSubmittingCreate(false);
    }
  };

  const handleInscribirPareja = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTorneo) return;
    if (!jugadorId) {
      setErrorMsg('Debes iniciar sesión para inscribir una pareja');
      return;
    }
    setSubmittingInscripcion(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await torneosService.inscribirPareja({
        torneo_id: selectedTorneo.id,
        jugador1_id: jugadorId,
        jugador2_id: jugador2Id.trim() || null,
        nombre_pareja: nombrePareja,
      });
      setNombrePareja('');
      setJugador2Id('');
      setSuccessMsg('Pareja inscrita correctamente');
      await seleccionarTorneo(selectedTorneo.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo inscribir la pareja');
    } finally {
      setSubmittingInscripcion(false);
    }
  };

  const handleGenerarCuadro = async () => {
    if (!selectedTorneo) return;
    setSubmittingAction(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await torneosService.generarCuadro(selectedTorneo.id);
      setSuccessMsg('Cuadro generado correctamente');
      await cargarTorneos();
      await seleccionarTorneo(selectedTorneo.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo generar el cuadro');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRegistrarResultado = async (partidoId: string) => {
    if (!selectedTorneo) return;
    const input = resultadoInputs[partidoId];
    if (!input || !input.ganador_id || !input.marcador.trim()) {
      setErrorMsg('Selecciona un ganador e introduce el marcador');
      return;
    }
    setSubmittingAction(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await torneosService.registrarResultado({
        partido_id: partidoId,
        ganador_id: input.ganador_id,
        marcador: input.marcador.trim(),
      });
      setSuccessMsg('Resultado registrado');
      await seleccionarTorneo(selectedTorneo.id);
      await cargarTorneos();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo registrar el resultado');
    } finally {
      setSubmittingAction(false);
    }
  };

  const parejasPorId = (parejas: TorneoParejaRecord[]): Record<string, TorneoParejaRecord> => {
    const map: Record<string, TorneoParejaRecord> = {};
    for (const p of parejas) {
      map[p.id] = p;
    }
    return map;
  };

  const agruparPorRonda = (
    partidos: TorneoPartidoRecord[]
  ): Array<{ ronda: number; partidos: TorneoPartidoRecord[] }> => {
    const grupos: Record<number, TorneoPartidoRecord[]> = {};
    for (const partido of partidos) {
      if (!grupos[partido.ronda]) {
        grupos[partido.ronda] = [];
      }
      grupos[partido.ronda].push(partido);
    }
    return Object.keys(grupos)
      .map((r) => Number(r))
      .sort((a, b) => a - b)
      .map((ronda) => ({
        ronda,
        partidos: grupos[ronda].sort((a, b) => a.orden - b.orden),
      }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Torneos y Competiciones
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Consulta los torneos disponibles, parejas inscritas y cuadro de partidos.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            aria-label="Filtrar por estado"
            value={estadoFiltro}
            onChange={(e) => setEstadoFiltro(e.target.value as EstadoFiltro)}
            className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
          >
            <option value="">Todos los estados</option>
            <option value="abierto">Abierto</option>
            <option value="en_curso">En curso</option>
            <option value="finalizado">Finalizado</option>
          </select>

          {isClub && (
            <button
              type="button"
              onClick={() => setShowCreateForm((prev) => !prev)}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-medium transition-colors"
            >
              {showCreateForm ? 'Cancelar' : 'Crear torneo'}
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 p-3 text-sm text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="rounded-lg bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 p-3 text-sm text-emerald-700 dark:text-emerald-300">
          {successMsg}
        </div>
      )}

      {isClub && showCreateForm && (
        <form
          onSubmit={handleCrearTorneo}
          className="rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 space-y-4 shadow-sm"
        >
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Nuevo torneo</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Nombre
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Open de Primavera"
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Categoría
              </label>
              <input
                type="text"
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Formato
              </label>
              <input
                type="text"
                value={formato}
                onChange={(e) => setFormato(e.target.value)}
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Fecha inicio
              </label>
              <input
                type="date"
                required
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Fecha fin (opcional)
              </label>
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Máximo de parejas
              </label>
              <input
                type="number"
                min={2}
                required
                value={maxParejas}
                onChange={(e) => setMaxParejas(Number(e.target.value))}
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submittingCreate}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-2 text-sm font-medium"
            >
              {submittingCreate ? 'Creando...' : 'Guardar torneo'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-3">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Listado</h2>
          {loadingList ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">Cargando torneos...</p>
          ) : torneos.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              No hay torneos disponibles.
            </p>
          ) : (
            <div className="space-y-2">
              {torneos.map((torneo) => {
                const isSelected = selectedTorneo?.id === torneo.id;
                return (
                  <button
                    key={torneo.id}
                    type="button"
                    onClick={() => void seleccionarTorneo(torneo.id)}
                    className={`w-full text-left rounded-xl border p-4 transition-colors ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/20'
                        : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-emerald-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-gray-900 dark:text-white">
                        {torneo.nombre}
                      </h3>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          ESTADO_BADGE_CLASSES[torneo.estado]
                        }`}
                      >
                        {ESTADO_LABELS[torneo.estado]}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {torneo.categoria} · Inicio: {torneo.fecha_inicio} · Máx. {torneo.max_parejas}{' '}
                      parejas
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          {loadingDetail ? (
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 text-sm text-gray-500">
              Cargando detalle del torneo...
            </div>
          ) : !selectedTorneo ? (
            <div className="rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-8 text-center text-sm text-gray-500 dark:text-gray-400">
              Selecciona un torneo del listado para ver sus parejas inscritas y el cuadro.
            </div>
          ) : (
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gray-200 dark:border-gray-700 pb-4">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                    {selectedTorneo.nombre}
                  </h2>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Categoría: {selectedTorneo.categoria} · Formato: {selectedTorneo.formato} ·
                    Inicio: {selectedTorneo.fecha_inicio}
                  </p>
                </div>

                {isClub &&
                  selectedTorneo.partidos.length === 0 &&
                  selectedTorneo.parejas.length >= 2 && (
                    <button
                      type="button"
                      disabled={submittingAction}
                      onClick={() => void handleGenerarCuadro()}
                      className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-sm font-medium"
                    >
                      Generar cuadro
                    </button>
                  )}
              </div>

              {!isClub && selectedTorneo.estado === 'abierto' && (
                <form
                  onSubmit={handleInscribirPareja}
                  className="rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 p-4 space-y-3"
                >
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                    Inscribir pareja
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={nombrePareja}
                      onChange={(e) => setNombrePareja(e.target.value)}
                      placeholder="Nombre de la pareja"
                      className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={jugador2Id}
                      onChange={(e) => setJugador2Id(e.target.value)}
                      placeholder="ID compañero (opcional)"
                      className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingInscripcion}
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-2 text-sm font-medium"
                  >
                    {submittingInscripcion ? 'Inscribiendo...' : 'Inscribirme'}
                  </button>
                </form>
              )}

              <div>
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
                  Parejas inscritas ({selectedTorneo.parejas.length}/{selectedTorneo.max_parejas})
                </h3>
                {selectedTorneo.parejas.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Aún no hay parejas inscritas.
                  </p>
                ) : (
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedTorneo.parejas.map((pareja) => (
                      <li
                        key={pareja.id}
                        className="rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-2 text-sm text-gray-800 dark:text-gray-200"
                      >
                        {pareja.nombre_pareja}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
                  Cuadro y partidos
                </h3>
                {selectedTorneo.partidos.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    El cuadro aún no ha sido generado.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {agruparPorRonda(selectedTorneo.partidos).map((grupo) => {
                      const mapaParejas = parejasPorId(selectedTorneo.parejas);
                      return (
                        <div key={grupo.ronda} className="space-y-2">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                            Ronda {grupo.ronda}
                          </h4>
                          <div className="space-y-2">
                            {grupo.partidos.map((partido) => {
                              const p1 = partido.pareja1_id
                                ? mapaParejas[partido.pareja1_id]?.nombre_pareja || 'Pareja 1'
                                : 'BYE';
                              const p2 = partido.pareja2_id
                                ? mapaParejas[partido.pareja2_id]?.nombre_pareja || 'Pareja 2'
                                : 'BYE';
                              const ganadorNombre = partido.ganador_id
                                ? mapaParejas[partido.ganador_id]?.nombre_pareja || 'Ganador'
                                : null;
                              const currentInput = resultadoInputs[partido.id] || {
                                ganador_id: '',
                                marcador: '',
                              };

                              return (
                                <div
                                  key={partido.id}
                                  className="rounded-lg border border-gray-200 dark:border-gray-700 p-3 space-y-2"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                    <span className="font-medium text-gray-900 dark:text-white">
                                      {p1} vs {p2}
                                    </span>
                                    <span className="text-xs text-gray-500 dark:text-gray-400">
                                      {partido.marcador ? `Marcador: ${partido.marcador}` : partido.estado}
                                      {ganadorNombre ? ` · Ganador: ${ganadorNombre}` : ''}
                                    </span>
                                  </div>

                                  {isClub &&
                                    partido.estado !== 'finalizado' &&
                                    partido.pareja1_id &&
                                    partido.pareja2_id && (
                                      <div className="flex flex-wrap items-center gap-2 pt-1">
                                        <select
                                          aria-label={`Ganador partido ${partido.id}`}
                                          value={currentInput.ganador_id}
                                          onChange={(e) =>
                                            setResultadoInputs((prev) => ({
                                              ...prev,
                                              [partido.id]: {
                                                ...currentInput,
                                                ganador_id: e.target.value,
                                              },
                                            }))
                                          }
                                          className="rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 py-1 text-xs"
                                        >
                                          <option value="">Seleccionar ganador</option>
                                          <option value={partido.pareja1_id}>{p1}</option>
                                          <option value={partido.pareja2_id}>{p2}</option>
                                        </select>
                                        <input
                                          type="text"
                                          placeholder="6-4 6-3"
                                          value={currentInput.marcador}
                                          onChange={(e) =>
                                            setResultadoInputs((prev) => ({
                                              ...prev,
                                              [partido.id]: {
                                                ...currentInput,
                                                marcador: e.target.value,
                                              },
                                            }))
                                          }
                                          className="rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 py-1 text-xs w-28"
                                        />
                                        <button
                                          type="button"
                                          disabled={submittingAction}
                                          onClick={() => void handleRegistrarResultado(partido.id)}
                                          className="rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-2.5 py-1 text-xs font-medium"
                                        >
                                          Guardar resultado
                                        </button>
                                      </div>
                                    )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Torneos;
