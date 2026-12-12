import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import {
  DashboardEstadisticasClub,
  estadisticasService,
} from "../../supabase/estadisticas.service";

function formatDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDefaultDateRange(): { fechaInicio: string; fechaFin: string } {
  const hoy = new Date();
  const haceTreintaDias = new Date(hoy);
  haceTreintaDias.setDate(hoy.getDate() - 30);
  return {
    fechaInicio: formatDateInput(haceTreintaDias),
    fechaFin: formatDateInput(hoy),
  };
}

function formatCurrency(amount: number): string {
  return `${amount.toFixed(2)} €`;
}

export function EstadisticasClub() {
  const { clubData, userData, userType } = useContext(AuthContext);
  const clubId = String(clubData?.id ?? userData?.id ?? "");
  const isClub =
    userType === "club" ||
    (userType as string) === "club_admin" ||
    userData?.role === "club_admin";

  const defaultRange = getDefaultDateRange();
  const [fechaInicio, setFechaInicio] = useState<string>(defaultRange.fechaInicio);
  const [fechaFin, setFechaFin] = useState<string>(defaultRange.fechaFin);
  const [dashboard, setDashboard] = useState<DashboardEstadisticasClub | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!clubId || !isClub) {
      return;
    }

    if (!fechaInicio || !fechaFin) {
      setError("Debes seleccionar fecha de inicio y fecha de fin.");
      return;
    }

    if (fechaFin < fechaInicio) {
      setError("La fecha de fin no puede ser anterior a la fecha de inicio.");
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    estadisticasService
      .getDashboardClub(clubId, { fechaInicio, fechaFin })
      .then((data) => {
        if (!cancelled) {
          setDashboard(data);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message =
            err instanceof Error
              ? err.message
              : "No se pudieron cargar las estadísticas del club.";
          setError(message);
          setDashboard(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clubId, isClub, fechaInicio, fechaFin]);

  if (!isClub || !clubId) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-6 text-center">
        <p className="text-gray-600 dark:text-gray-300">
          Acceso restringido a cuentas de club.
        </p>
      </div>
    );
  }

  const maxReservasFranja = dashboard?.franjasHorarias.length
    ? Math.max(...dashboard.franjasHorarias.map((f) => f.total_reservas), 1)
    : 1;

  const sinDatosGlobales =
    !loading &&
    !error &&
    dashboard !== null &&
    dashboard.resumenIngresos.total_reservas === 0 &&
    dashboard.ocupacionPistas.length === 0 &&
    dashboard.franjasHorarias.length === 0;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Estadísticas del Club
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Métricas de ingresos, ocupación por pista y franjas horarias.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label
                htmlFor="fecha-inicio"
                className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1"
              >
                Fecha inicio
              </label>
              <input
                id="fecha-inicio"
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="fecha-fin"
                className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1"
              >
                Fecha fin
              </label>
              <input
                id="fecha-fin"
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>
      </div>

      {loading && (
        <div
          role="status"
          className="bg-white dark:bg-gray-800 rounded-xl shadow p-8 text-center text-gray-600 dark:text-gray-300"
        >
          Cargando estadísticas...
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl p-4 text-red-700 dark:text-red-300 text-sm"
        >
          {error}
        </div>
      )}

      {sinDatosGlobales && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-8 text-center text-gray-500 dark:text-gray-400">
          No hay datos de reservas para el rango de fechas seleccionado.
        </div>
      )}

      {!loading && !error && dashboard && (
        <>
          {/* Resumen de ingresos */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-5">
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Ingresos totales
              </p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">
                {formatCurrency(dashboard.resumenIngresos.total_ingresos)}
              </p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-5">
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Total reservas
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white mt-2">
                {dashboard.resumenIngresos.total_reservas}
              </p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-5">
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Ticket medio
              </p>
              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-2">
                {formatCurrency(dashboard.resumenIngresos.ticket_medio)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Ocupación por pista */}
            <section className="bg-white dark:bg-gray-800 rounded-xl shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                Ocupación por pista
              </h2>

              {dashboard.ocupacionPistas.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Sin datos de ocupación por pista en este periodo.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700 text-xs uppercase text-gray-500 dark:text-gray-400">
                        <th className="py-2 pr-4">Pista</th>
                        <th className="py-2 px-4">Reservas</th>
                        <th className="py-2 pl-4">Ocupación</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700 text-sm">
                      {dashboard.ocupacionPistas.map((pista) => {
                        const porcentaje = Math.max(
                          0,
                          Math.min(100, pista.porcentaje_ocupacion)
                        );
                        return (
                          <tr key={pista.pista_id}>
                            <td className="py-3 pr-4 font-medium text-gray-900 dark:text-gray-100">
                              {pista.nombre_pista}
                            </td>
                            <td className="py-3 px-4 text-gray-700 dark:text-gray-300">
                              {pista.total_reservas}
                            </td>
                            <td className="py-3 pl-4 min-w-[140px]">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-2.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-500 rounded-full"
                                    style={{ width: `${porcentaje}%` }}
                                  />
                                </div>
                                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 w-12 text-right">
                                  {porcentaje.toFixed(1)}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Franjas horarias */}
            <section className="bg-white dark:bg-gray-800 rounded-xl shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                Franjas horarias
              </h2>

              {dashboard.franjasHorarias.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Sin datos de franjas horarias en este periodo.
                </p>
              ) : (
                <div className="space-y-3">
                  {dashboard.franjasHorarias.map((franja) => {
                    const widthPercent = Math.round(
                      (franja.total_reservas / maxReservasFranja) * 100
                    );
                    return (
                      <div key={franja.franja_hora} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium text-gray-800 dark:text-gray-200">
                            {franja.franja_hora}
                          </span>
                          <span className="text-gray-600 dark:text-gray-400">
                            {franja.total_reservas} reservas
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-500 rounded-full"
                            style={{ width: `${widthPercent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

export default EstadisticasClub;
