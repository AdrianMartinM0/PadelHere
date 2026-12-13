import { Navigate, Outlet, Route, Routes } from "react-router-dom"
import Footer from "./components/footer/Footer"
import Header from "./components/header/Header"
import Inicio from "./components/Inicio/Inicio"
import Login from "./components/formsIni/Login"
import Register from "./components/formsIni/Register"
import Recover from "./components/formsIni/Recover"
import Porfile from "./components/Profile/Porfile"
import VerifyPasscode from "./components/formsIni/VerifyPasscode"
import SetNewPassword from "./components/formsIni/SetNewPassword"
import SolicitudClub from "./components/formsIni/SolicitudClub"
import Jugar from "./components/principales/Jugar"
import QuizLevel from "./components/formsIni/QuizLevel"
import { AuthContext } from "./context/AuthContext"
import { useContext } from "react"
import ClubProfile from "./components/Profile/Club/ClubProfile"
import Clubs from "./components/principales/Clubs"
import ClubView from "./components/principales/ClubView"
import Reservas from "./components/principales/Reservas"
import UsuView from "./components/principales/UsuView"
import MisPartidos from "./components/principales/MisPartidos"
import { ReservasClub } from "./components/principales/ReservasClub"
import { ChatPanel } from "./components/principales/ChatPanel"
import { Torneos } from "./components/principales/Torneos"
import { ReservasRecurrentes } from "./components/principales/ReservasRecurrentes"
import { EstadisticasClub } from "./components/principales/EstadisticasClub"
import { RoleGuard } from "./components/auth/RoleGuard"

function App() {
  const { isLoggedIn, userType, userData } = useContext(AuthContext)!;
  const isClub = (userType as string) === 'club' || (userType as string) === 'club_admin' || userData?.role === 'club_admin';

  return (
    <div className="flex flex-col min-h-screen bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100 transition-colors duration-300">
      <Header />
      <main className="flex-1">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Routes>
            <Route path="/" element={<Outlet />} >
              <Route index element={!isLoggedIn ? <Inicio /> : <Navigate to="app/" />} />

              <Route path="sesion/" element={<Outlet />}>
                <Route element={<Outlet />}>
                  <Route index element={<Navigate to="login" />} />
                  <Route path="login" element={<Login />} />
                  <Route path="register" element={<Register />} />
                  <Route path="solicitud-club" element={<SolicitudClub />} />
                  <Route path="recover" element={<Recover />} />
                  <Route path="verify-passcode" element={<VerifyPasscode />} />
                  <Route path="set-new-password" element={<SetNewPassword />} />
                </Route>
              </Route>

              <Route path="app/" element={<RoleGuard allowedRoles={["player", "club_admin", "superadmin"]} />}>
                <Route index element={isClub ? <Navigate to="profile" replace /> : <Navigate to="jugar" replace />} />

                {/* Rutas exclusivas de Jugador */}
                <Route element={<RoleGuard allowedRoles={["player"]} />}>
                  <Route path="jugar/" element={<Jugar />} />
                  <Route path="clubs/" element={<Clubs />} />
                  <Route path="club/:club_id" element={<ClubView />} />
                  <Route path="reservas/" element={<Reservas />} />
                  <Route path="mis-partidos/" element={<MisPartidos />} />
                  <Route path="quiz/" element={<QuizLevel />} />
                </Route>

                {/* Rutas exclusivas de Club */}
                <Route element={<RoleGuard allowedRoles={["club_admin", "superadmin"]} />}>
                  <Route path="club-reservas/" element={<ReservasClub />} />
                  <Route path="estadisticas/" element={<EstadisticasClub />} />
                </Route>

                {/* Rutas compartidas autenticadas */}
                <Route path="profile" element={isClub ? <ClubProfile /> : <Porfile />} />
                <Route path="usuario/:usu_id" element={<UsuView />} />
                <Route path="chats/:chat_id?" element={<ChatPanel />} />
                <Route path="torneos/" element={<Torneos />} />
                <Route path="reservas-recurrentes/" element={<ReservasRecurrentes />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default App
