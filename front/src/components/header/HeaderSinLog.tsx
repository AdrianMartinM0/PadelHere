import { Link } from "react-router-dom";
import { ArrowRight, Trophy } from "lucide-react";

export default function HeaderSinLog() {
  return (
    <div className="flex items-center gap-3 sm:gap-4">
      <Link
        to="/sesion/solicitud-club"
        className="hidden md:flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border border-slate-300 dark:border-white/10 hover:border-blue-500 text-slate-600 dark:text-slate-300 transition-colors"
      >
        <Trophy className="w-3.5 h-3.5 text-blue-500" />
        Para Clubes
      </Link>

      <Link
        to="/sesion/login"
        className="text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 px-3 py-2 transition-colors"
      >
        Iniciar sesión
      </Link>

      <Link
        to="/sesion/register"
        className="inline-flex items-center gap-1.5 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg shadow-sm hover:shadow transition-all"
      >
        Empezar
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
