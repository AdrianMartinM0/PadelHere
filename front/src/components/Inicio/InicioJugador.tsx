import { Link } from "react-router-dom";
import { Users, Calendar, ShieldCheck, ArrowRight } from "lucide-react";

export default function InicioJugador() {
  return (
    <section className="pt-6 pb-16">
      <div className="max-w-4xl mx-auto text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
          <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
          Sistema de emparejamiento por nivel real
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.1]">
          Encuentra tu pista. <br />
          <span className="text-blue-600">Compite a tu nivel.</span>
        </h1>

        <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
          PadelHere conecta a jugadores de pádel para completar partidos equilibrados y reservar pistas en clubes verificados en segundos.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            to="/sesion/register"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md hover:shadow-lg transition-all"
          >
            Crear cuenta de jugador
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/sesion/solicitud-club"
            className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 rounded-xl font-semibold border border-slate-300 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 transition-all text-slate-700 dark:text-slate-200"
          >
            Gestionar mi Club
          </Link>
        </div>
      </div>

      {/* Grid de 3 pilares */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto mt-16">
        <div className="p-6 rounded-2xl bg-white dark:bg-[#12151E] border border-slate-200 dark:border-white/5 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 mb-4">
            <Users className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-1">Partidos Abiertos</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Únete a partidos donde falte gente o publica el tuyo para que otros jugadores de tu nivel completen la pista.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-[#12151E] border border-slate-200 dark:border-white/5 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 mb-4">
            <Calendar className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-1">Reserva Directa</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Consulta disponibilidad en tiempo real sin llamadas telefónicas ni esperas por confirmación.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-[#12151E] border border-slate-200 dark:border-white/5 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 mb-4">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-1">Clubes Verificados</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Garantía de que las pistas e instalaciones existen y cumplen con los estándares de la plataforma.
          </p>
        </div>
      </div>
    </section>
  );
}
