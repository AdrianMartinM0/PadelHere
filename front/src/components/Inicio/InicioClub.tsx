import { Link } from "react-router-dom";
import { Building2, CheckCircle2, ArrowRight } from "lucide-react";

export default function InicioClub() {
  return (
    <section className="py-12">
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-[#001B44] to-slate-950 p-8 sm:p-12 text-white border border-white/10 shadow-xl flex flex-col lg:flex-row items-center justify-between gap-8">
        <div className="max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-400/30">
            <Building2 className="w-3.5 h-3.5" />
            Red de Clubes Oficiales
          </div>

          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            Digitaliza tus pistas y llena tus horas libres.
          </h2>

          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            Publica tus pistas, recibe reservas verificadas y automatiza la gestión de tus partidos sin intermediarios costosos.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 text-sm text-slate-200">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Control de reservas en tiempo real</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Filtro de jugadores por nivel</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Sin duplicidad de pistas</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Soporte prioritario para administradores</span>
            </div>
          </div>
        </div>

        <div className="flex-shrink-0 w-full sm:w-auto">
          <Link
            to="/sesion/solicitud-club"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-bold px-8 py-4 rounded-xl shadow-lg transition-all"
          >
            Solicitar alta de club
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
