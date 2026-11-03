import { useEffect, useState, useContext } from 'react';
import { useParams, Link } from 'react-router-dom';
import { clubsService } from '../../supabase/clubs.service';
import { reservasService, ReservaItem } from '../../supabase/reservas.service';
import { AuthContext } from '../../context/AuthContext';
import { supabase } from '../../supabase/client';
import { MapPin, Phone, Mail, ChevronLeft, Calendar, Clock, CheckCircle2 } from 'lucide-react';

const DEFAULT_HOURS = [
  "09:00 - 10:30",
  "10:30 - 12:00",
  "12:00 - 13:30",
  "16:00 - 17:30",
  "17:30 - 19:00",
  "19:00 - 20:30",
  "20:30 - 22:00"
];

export default function ClubView() {
  const { club_id } = useParams<{ club_id: string }>();
  const { userData } = useContext(AuthContext)!;
  const [club, setClub] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // Fecha seleccionada (hoy por defecto)
  const todayStr = new Date().toISOString().split("T")[0];
  const [selectedFecha, setSelectedFecha] = useState<string>(todayStr);
  const [selectedPistaId, setSelectedPistaId] = useState<string>("");
  const [reservasExistentes, setReservasExistentes] = useState<ReservaItem[]>([]);
  const [selectedFranja, setSelectedFranja] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchClub = async () => {
      if (!club_id) return;
      setLoading(true);
      try {
        const data = await clubsService.getClubById(club_id);
        setClub(data);
        if (data?.pistas?.length) {
          setSelectedPistaId(data.pistas[0].id);
        }
      } catch (err) {
        console.error("Error al cargar club:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchClub();
  }, [club_id]);

  useEffect(() => {
    if (!club_id || !selectedFecha) return;

    const reload = () => {
      reservasService.getReservasByClubAndDate(club_id, selectedFecha).then(setReservasExistentes);
    };

    reload();

    const channel = supabase
      .channel(`club-reservas-${club_id}-${selectedFecha}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "reservas",
          filter: `club_id=eq.${club_id}`
        },
        () => reload()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [club_id, selectedFecha, bookingSuccess]);

  const handleConfirmReserva = async () => {
    if (!club || !selectedFranja || !userData?.id || !selectedPistaId) return;
    setSubmitting(true);
    setBookingError("");

    const [inicio, fin] = selectedFranja.split(" - ");
    const freshReservas = await reservasService.getReservasByClubAndDate(club.id, selectedFecha);
    const isTaken = freshReservas.some(
      r => r.pista_id === selectedPistaId && r.hora_inicio === inicio && r.estado === "confirmada"
    );

    if (isTaken) {
      setBookingError("Esta pista acaba de ser reservada.");
      setReservasExistentes(freshReservas);
      setSubmitting(false);
      return;
    }

    const pista = club.pistas?.find((p: any) => p.id === selectedPistaId);

    try {
      await reservasService.crearReserva({
        user_id: userData.id,
        club_id: club.id,
        club_name: club.name,
        club_direccion: club.direccion,
        club_tel: club.tel,
        pista_id: selectedPistaId,
        pista_nombre: pista?.nombre || "Pista",
        fecha: selectedFecha,
        hora_inicio: inicio,
        hora_fin: fin
      });
      setBookingSuccess(true);
      setSelectedFranja(null);
      setTimeout(() => setBookingSuccess(false), 4000);
    } catch {
      setBookingError("Error al confirmar reserva.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-12 px-4 animate-pulse space-y-6">
        <div className="h-44 rounded-2xl bg-slate-200 dark:bg-[#12151E]" />
        <div className="h-64 rounded-2xl bg-slate-200 dark:bg-[#12151E]" />
      </div>
    );
  }

  if (!club) {
    return (
      <div className="max-w-md mx-auto text-center py-16 px-4">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Club no encontrado</h2>
        <Link to="/app/clubs" className="text-sm text-blue-600 mt-3 inline-block">
          Volver a Clubes
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to="/app/clubs" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 transition-colors">
        <ChevronLeft className="w-4 h-4" />
        Volver a Clubes
      </Link>

      {/* INFORMACIÓN DEL CLUB */}
      <div className="bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden shadow-sm">
        {club.banner_url && (
          <div className="h-44 w-full overflow-hidden bg-slate-100 dark:bg-white/5">
            <img src={club.banner_url} alt="" className="w-full h-full object-cover" />
          </div>
        )}
        <div className="p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                {club.name}
              </h1>
              {club.ciudad && <p className="text-sm text-slate-500">{club.ciudad}</p>}
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
              Verificado
            </span>
          </div>

          {club.desc_club && (
            <p className="text-sm text-slate-600 dark:text-slate-400">{club.desc_club}</p>
          )}

          <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-white/5">
            {club.direccion && (
              <span className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-slate-400" />
                {club.direccion}
              </span>
            )}
            {club.tel && (
              <span className="flex items-center gap-1.5">
                <Phone className="w-4 h-4 text-slate-400" />
                {club.tel}
              </span>
            )}
            {club.email && (
              <span className="flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-slate-400" />
                {club.email}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* PANEL DE RESERVAS */}
      <div className="bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-white/5 pb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600" />
              Cuadrante de Pistas y Horarios
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">Selecciona el día en el calendario y haz clic en la hora que quieras reservar.</p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Fecha:</span>
            <input
              type="date"
              value={selectedFecha}
              min={todayStr}
              onChange={(e) => setSelectedFecha(e.target.value)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-[#161A26] text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {bookingSuccess && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ¡Pista reservada con éxito! Puedes verla en <Link to="/app/reservas" className="underline font-bold ml-1">Mis Reservas</Link>.
          </div>
        )}

        {bookingError && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 text-xs font-semibold">
            {bookingError}
          </div>
        )}

        {/* SELECTOR DE PISTAS */}
        <div>
          <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">Pistas Disponibles</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {club.pistas?.map((p: any) => {
              const isSelected = selectedPistaId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => setSelectedPistaId(p.id)}
                  type="button"
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    isSelected
                      ? "border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 shadow-sm"
                      : "border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#161A26] hover:border-slate-300"
                  }`}
                >
                  <p className={`text-xs font-bold ${isSelected ? "text-blue-600 dark:text-blue-400" : "text-slate-900 dark:text-white"}`}>
                    {p.nombre}
                  </p>
                  <p className="text-[11px] text-slate-500 capitalize mt-0.5">
                    {p.tipo} &bull; {p.techada ? "Cubierta" : "Exterior"}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* FILA DE HORARIOS DISPONIBLES */}
        <div>
          <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">Horarios del Día ({selectedFecha})</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {DEFAULT_HOURS.map((franja) => {
              const [inicio] = franja.split(" - ");
              const isOccupied = reservasExistentes.some(
                r => r.pista_id === selectedPistaId && r.hora_inicio === inicio && r.estado === "confirmada"
              );

              return (
                <button
                  key={franja}
                  disabled={isOccupied}
                  onClick={() => {
                    setBookingError("");
                    setSelectedFranja(franja);
                  }}
                  type="button"
                  className={`py-3 px-2 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-1 ${
                    isOccupied
                      ? "border-slate-200 dark:border-white/5 bg-slate-100 dark:bg-white/5 opacity-50 cursor-not-allowed"
                      : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161A26] hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                  }`}
                >
                  <Clock className={`w-3.5 h-3.5 ${isOccupied ? "text-slate-400" : "text-blue-500"}`} />
                  <span className={`text-xs font-bold ${isOccupied ? "text-slate-400 line-through" : "text-slate-800 dark:text-white"}`}>
                    {franja}
                  </span>
                  <span className="text-[10px] text-slate-500">{isOccupied ? "Ocupada" : "Libre"}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* MODAL DE CONFIRMACIÓN */}
      {selectedFranja && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 p-6 max-w-sm w-full space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Confirmar Reserva</h3>
            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#161A26] p-4 rounded-xl border border-slate-200 dark:border-white/5">
              <p><strong className="text-slate-900 dark:text-white">Club:</strong> {club.name}</p>
              <p><strong className="text-slate-900 dark:text-white">Pista:</strong> {club.pistas?.find((p: any) => p.id === selectedPistaId)?.nombre}</p>
              <p><strong className="text-slate-900 dark:text-white">Fecha:</strong> {selectedFecha}</p>
              <p><strong className="text-slate-900 dark:text-white">Horario:</strong> {selectedFranja}</p>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setSelectedFranja(null)}
                className="flex-1 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmReserva}
                className="flex-1 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-colors"
              >
                {submitting ? "Confirmando..." : "Confirmar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
