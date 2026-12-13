import { useContext, useState, useRef, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import { authService } from "../../supabase/auth.service";
import {
  User,
  LogOut,
  Trophy,
  Calendar,
  MapPin,
  ChevronDown,
  BookmarkCheck,
  CalendarDays,
  Repeat,
  BarChart3,
  MessageSquare,
  Award,
  Menu,
  X,
} from "lucide-react";

export default function HeaderConLog() {
  const { userData, setIsLoggedIn, setUserData, userType } = useContext(AuthContext)!;
  const isClub = (userType as string) === "club" || (userType as string) === "club_admin" || userData?.role === "club_admin";
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    try {
      await authService.logout();
      setIsLoggedIn(false);
      setUserData(null);
      navigate("/sesion/login");
    } catch (err) {
      console.error("Error al cerrar sesión:", err);
    }
  };

  const navLinks = isClub
    ? [
        { to: "/app/club-reservas", label: "Reservas", icon: CalendarDays },
        { to: "/app/torneos", label: "Torneos", icon: Trophy },
        { to: "/app/reservas-recurrentes", label: "Recurrentes", icon: Repeat },
        { to: "/app/estadisticas", label: "Estadísticas", icon: BarChart3 },
        { to: "/app/chats", label: "Chats", icon: MessageSquare },
      ]
    : [
        { to: "/app/jugar", label: "Partidos", icon: Calendar },
        { to: "/app/clubs", label: "Clubes", icon: MapPin },
        { to: "/app/reservas", label: "Mis Reservas", icon: BookmarkCheck },
        { to: "/app/mis-partidos", label: "Mis Partidos", icon: Trophy },
        { to: "/app/torneos", label: "Torneos", icon: Award },
        { to: "/app/reservas-recurrentes", label: "Recurrentes", icon: Repeat },
        { to: "/app/chats", label: "Chats", icon: MessageSquare },
      ];

  const userInitial = (userData?.name?.[0] || userData?.email?.[0] || (isClub ? "C" : "U")).toUpperCase();
  const profileUrl = "/app/profile";

  return (
    <div className="flex items-center gap-2 sm:gap-6">
      {/* NAVEGACIÓN PRINCIPAL DESKTOP */}
      <nav className="hidden xl:flex items-center gap-1">
        {navLinks.map((link) => {
          const isActive = location.pathname.startsWith(link.to);
          const Icon = link.icon;
          return (
            <Link
              key={link.to}
              to={link.to}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all ${
                isActive
                  ? "bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5"
              }`}
            >
              <Icon className="w-4 h-4" />
              {link.label}
            </Link>
          );
        })}
      </nav>

      {/* MENÚ HAMBURGUESA MÓVIL / TABLET */}
      <div className="relative xl:hidden" ref={mobileMenuRef}>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label={mobileMenuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={mobileMenuOpen}
          className="flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#12151E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        {mobileMenuOpen && (
          <div className="absolute right-0 mt-2 w-72 sm:w-96 rounded-2xl bg-white dark:bg-[#12151E] border border-slate-200 dark:border-white/10 shadow-2xl p-3 z-50">
            <nav className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 gap-1.5">
              {navLinks.map((link) => {
                const isActive = location.pathname.startsWith(link.to);
                const Icon = link.icon;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                      isActive
                        ? "bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      {/* DROPDOWN DE USUARIO */}
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex items-center gap-2.5 p-1.5 sm:px-3 sm:py-2 rounded-xl border border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 transition-all bg-white dark:bg-[#12151E]"
        >
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-sm overflow-hidden">
            {userData?.avatar_url ? (
              <img src={userData.avatar_url} alt="" className="w-full h-full object-cover" />
            ) : (
              userInitial
            )}
          </div>
          <div className="hidden sm:flex flex-col text-left">
            <span className="text-xs font-bold text-slate-900 dark:text-white max-w-[110px] truncate leading-tight">
              {userData?.name || (isClub ? "Club" : "Jugador")}
            </span>
            {!isClub ? (
              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-mono">
                Nv. {userData?.level ?? 1000}
              </span>
            ) : (
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                Club Admin
              </span>
            )}
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-0.5" />
        </button>

        {dropdownOpen && (
          <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#12151E] border border-slate-200 dark:border-white/10 shadow-2xl py-2 z-50">
            <div className="px-4 py-2.5 border-b border-slate-100 dark:border-white/5">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {userData?.name || (isClub ? "Club PadelHere" : "Jugador PadelHere")}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {userData?.email}
              </p>
            </div>

            <div className="py-1">
              <Link
                to={profileUrl}
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              >
                <User className="w-4 h-4 text-slate-400" />
                {isClub ? "Panel del Club" : "Mi Perfil"}
              </Link>
            </div>

            <div className="pt-1 border-t border-slate-100 dark:border-white/5">
              <button
                onClick={handleLogout}
                className="flex items-center gap-2.5 w-full px-4 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Cerrar sesión
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
