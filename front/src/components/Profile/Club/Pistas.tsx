import { useContext, useEffect, useState } from "react";
import CourtSelector from "./CourtSelector";
import CourtPanel from "./CourtPanel";
import ReserveModal from "./ReserveModal";
import { AuthContext } from "../../../context/AuthContext";
import { pistasService } from "../../../services/pistasService";
import { DayConfig, CourtConfig } from "./CourtPanel";
import { Reserva } from "../../../components/principales/Reservas";

export type Court = {
  id: string;
  name: string;
  desc?: string;
  config?: CourtConfig;
};

const weekDays = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

function makeDefaultGlobalDays(): { [day: string]: DayConfig } {
  const d: { [day: string]: DayConfig } = {};
  weekDays.forEach((day) => {
    d[day] = {
      open: "08:00",
      close: "23:00",
      closed: false,
      hasBreak: false,
      break: { from: "14:00", to: "16:00" },
    };
  });
  return d;
}

function makeDefaultCourtConfig(): CourtConfig {
  return {
    overrides: {},
    trainings: [],
    pricePerPerson: undefined,
  };
}

export default function Pistas({ clubId }: { clubId: string }) {
  const [courts, setCourts] = useState<Court[]>([]);
  const [selectedCourt, setSelectedCourt] = useState<string>("");
  const [courtConfigs, setCourtConfigs] = useState<{ [courtId: string]: CourtConfig }>({});
  const [globalDays, setGlobalDays] = useState<{ [day: string]: DayConfig }>(makeDefaultGlobalDays());
  const [globalOverrides, setGlobalOverrides] = useState<{ [date: string]: DayConfig }>({});
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [modal, setModal] = useState<{ show: boolean; day: string; from: number; to: number }>({ show: false, day: "", from: 0, to: 0 });
  const [loading, setLoading] = useState(true);

  const [deleteModal, setDeleteModal] = useState<{ show: boolean; courtId?: string; courtName?: string }>({ show: false });
  const [errorModal, setErrorModal] = useState<{ show: boolean; message: string }>({ show: false, message: "" });

  const { userData } = useContext(AuthContext)!;

  async function fetchAllCourtsAndConfigs() {
    setLoading(true);
    try {
      const [courtsList, clubConfig] = await Promise.all([
        pistasService.getCourts(clubId),
        pistasService.getClubConfig(clubId),
      ]);

      setCourts(courtsList);

      const configs: { [courtId: string]: CourtConfig } = {};
      courtsList.forEach((pista: Court) => {
        configs[pista.id] = pista.config ?? makeDefaultCourtConfig();
      });
      setCourtConfigs(configs);

      setSelectedCourt((prev) =>
        courtsList.some((p: Court) => p.id === prev)
          ? prev
          : courtsList[0]?.id ?? ""
      );

      if (clubConfig && clubConfig.globalDays) {
        setGlobalDays({
          ...makeDefaultGlobalDays(),
          ...clubConfig.globalDays,
        });
      } else {
        setGlobalDays(makeDefaultGlobalDays());
      }

      setGlobalOverrides(clubConfig?.overrides || {});
    } catch (err) {
      console.error("Error al cargar configuración desde Supabase:", err);
      setCourts([]);
      setCourtConfigs({});
      setSelectedCourt("");
      setGlobalDays(makeDefaultGlobalDays());
      setGlobalOverrides({});
    } finally {
      setLoading(false);
    }
  }

  
  async function loadCourtReservas(courtId: string) {
    if (!courtId) {
      setReservas([]);
      return;
    }
    const data = await pistasService.getReservasByCourt(courtId);
    setReservas(data);
  }

  useEffect(() => {
    if (selectedCourt) {
      loadCourtReservas(selectedCourt);
    }
  }, [selectedCourt]);

  async function handleCancelReserva(reservaId: string) {
    const ok = await pistasService.cancelReserva(reservaId);
    if (ok) {
      setReservas((prev) => prev.filter((r: any) => (r.id || r._id) !== reservaId));
    } else {
      setErrorModal({ show: true, message: "No se pudo cancelar la reserva en Supabase" });
    }
  }

  useEffect(() => {
    if (clubId) {
      fetchAllCourtsAndConfigs();
    }
  }, [clubId]);

  async function handleCreateCourt(name: string, desc?: string) {
    const created = await pistasService.createCourt(clubId, { name, desc });
    if (!created) {
      setErrorModal({ show: true, message: "Error al crear la pista en Supabase" });
      return;
    }
    const newCourt: Court = {
      id: created.id,
      name: created.name,
      desc: created.desc,
      config: created.config || makeDefaultCourtConfig(),
    };
    setCourts((prev) => [...prev, newCourt]);
    setCourtConfigs((prev) => ({
      ...prev,
      [newCourt.id]: newCourt.config || makeDefaultCourtConfig(),
    }));
    setSelectedCourt(newCourt.id);
  }

  async function handleEditCourt(id: string, name: string, desc?: string) {
    const ok = await pistasService.updateCourt(id, { name, desc });
    if (ok) {
      setCourts((prev) =>
        prev.map((c) => (c.id === id ? { ...c, name, desc } : c))
      );
    }
  }

  async function confirmDeleteCourt() {
    if (!deleteModal.courtId) return;
    const ok = await pistasService.deleteCourt(deleteModal.courtId);
    if (!ok) {
      setErrorModal({
        show: true,
        message: "No se pudo eliminar la pista (puede tener reservas o restricciones de base de datos).",
      });
      setDeleteModal({ show: false });
      return;
    }
    const nextCourts = courts.filter((c) => c.id !== deleteModal.courtId);
    const nextConfigs = { ...courtConfigs };
    delete nextConfigs[deleteModal.courtId];

    setCourts(nextCourts);
    setCourtConfigs(nextConfigs);

    if (selectedCourt === deleteModal.courtId) {
      setSelectedCourt(nextCourts[0]?.id ?? "");
    }

    setDeleteModal({ show: false });
  }

  async function handleSetGlobalDays(days: { [day: string]: DayConfig }) {
    setGlobalDays(days);
    await pistasService.updateClubConfig(clubId, days, globalOverrides);
  }

  async function handleSetCourtConfig(courtId: string, config: CourtConfig) {
    const next = { ...courtConfigs, [courtId]: config };
    setCourtConfigs(next);
    await pistasService.updateCourtConfig(courtId, config);
  }

  async function saveGlobalOverride(date: string, override: DayConfig) {
    const nextOverrides = { ...globalOverrides, [date]: override };
    setGlobalOverrides(nextOverrides);
    await pistasService.updateClubConfig(clubId, globalDays, nextOverrides);
  }

  async function deleteGlobalOverride(date: string) {
    const nextOverrides = { ...globalOverrides };
    delete nextOverrides[date];
    setGlobalOverrides(nextOverrides);
    await pistasService.deleteGlobalOverride(clubId, date);
  }

  function handleReserve(day: string, from: number, to: number) {
    setModal({ show: true, day, from, to });
  }

  async function handleConfirmReserve(name: string, phone: string) {
    if (!selectedCourt) return;
    const res = await pistasService.createReserva(selectedCourt, {
      day: modal.day,
      from: modal.from,
      to: modal.to,
      name,
      phone,
      clubId,
      clubName: userData?.name || "Club",
      courtName: currentCourt?.name || "Pista",
      userId: userData?.id
    });

    if (res) {
      if (userData?.id && (res as any).id) {
        await pistasService.linkReservaUsuario(userData.id, (res as any).id);
      }
      setModal({ show: false, day: "", from: 0, to: 0 });
      setReservas((prev) => [...prev, res as any]);
    } else {
      setErrorModal({ show: true, message: "No se pudo crear la reserva en la base de datos." });
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center text-sm font-semibold text-slate-500">
        Cargando gestión de pistas...
      </div>
    );
  }

  const currentCourt = courts.find((c) => c.id === selectedCourt);

  return (
    <div className="space-y-6">
      <CourtSelector
        courts={courts}
        selectedCourt={selectedCourt}
        setSelectedCourt={setSelectedCourt}
        addCourt={handleCreateCourt}
        editCourt={handleEditCourt}
        deleteCourt={(id) => {
          const c = courts.find((court) => court.id === id);
          setDeleteModal({ show: true, courtId: id, courtName: c?.name });
        }}
      />

      <CourtPanel
        court={currentCourt}
        globalDays={globalDays}
        setGlobalDays={handleSetGlobalDays}
        config={currentCourt ? courtConfigs[currentCourt.id] || makeDefaultCourtConfig() : makeDefaultCourtConfig()}
        setConfig={(newCfg) => {
          if (currentCourt) {
            handleSetCourtConfig(currentCourt.id, newCfg);
          }
        }}
        reservas={reservas}
        onReserve={handleReserve}
        globalOverrides={globalOverrides}
        saveGlobalOverride={saveGlobalOverride}
        deleteGlobalOverride={deleteGlobalOverride}
        onCancelReserva={handleCancelReserva}
        
      />

      <ReserveModal
        show={modal.show}
        day={modal.day}
        from={modal.from}
        to={modal.to}
        onClose={() => setModal({ show: false, day: "", from: 0, to: 0 })}
        onConfirm={handleConfirmReserve}
      />

      {deleteModal.show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#12151E] rounded-2xl p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              ¿Eliminar pista?
            </h3>
            <p className="text-xs text-slate-500">
              Vas a eliminar {deleteModal.courtName || "esta pista"}. Esta acción no se puede deshacer.
            </p>
            <div className="flex gap-2 justify-end pt-2">
              <button
                onClick={() => setDeleteModal({ show: false })}
                className="px-3.5 py-2 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDeleteCourt}
                className="px-3.5 py-2 text-xs font-bold rounded-xl bg-rose-600 text-white hover:bg-rose-700"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {errorModal.show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#12151E] rounded-2xl p-6 border border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-rose-600">
              Aviso
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {errorModal.message}
            </p>
            <div className="flex justify-end pt-2">
              <button
                onClick={() => setErrorModal({ show: false, message: "" })}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
