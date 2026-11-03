import { useContext } from "react";
import { Link } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import HeaderConLog from "./HeaderConLog";
import HeaderSinLog from "./HeaderSinLog";

export default function Header() {
  const { isLoggedIn } = useContext(AuthContext)!;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#090A0F]/80 backdrop-blur-md transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 sm:h-20 flex items-center justify-between">
        {/* LOGO ORIGINAL + TEXTO DE MARCA */}
        <Link to="/" className="flex items-center gap-3 group">
          <img
            src="/images/PadelHere_logo.png"
            alt="PadelHere Logo"
            className="h-10 sm:h-12 md:h-14 w-auto object-contain transition-transform group-hover:scale-102"
          />
          <span className="font-extrabold text-xl sm:text-2xl tracking-tight text-slate-900 dark:text-white">
            Padel<span className="text-blue-600">Here</span>
          </span>
        </Link>

        {/* ACCIONES */}
        {isLoggedIn ? <HeaderConLog /> : <HeaderSinLog />}
      </div>
    </header>
  );
}
