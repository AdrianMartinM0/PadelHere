import React, { useState, useContext } from "react";
import { Link } from "react-router-dom";
import { Building2, Mail, Phone, MapPin, ChevronLeft, CheckCircle2, FileText, Lock } from "lucide-react";
import { supabase } from "../../supabase/client";
import { AuthContext } from "../../context/AuthContext";

export default function SolicitudClub() {
  const { userData } = useContext(AuthContext) || {};
  const [nombreClub, setNombreClub] = useState("");
  const [emailContacto, setEmailContacto] = useState("");
  const [password, setPassword] = useState("");
  const [telefono, setTelefono] = useState("");
  const [cif, setCif] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [direccion, setDireccion] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      let targetUserId = userData?.id;

      // Si no hay sesión activa, creamos el usuario en auth.users para obtener su UUID
      if (!targetUserId) {
        if (!password || password.length < 6) {
          setErrorMsg("Debes especificar una contraseña de al menos 6 caracteres para la cuenta del club.");
          setLoading(false);
          return;
        }

        const { data: authData, error: authError } = await supabase.auth.signUp({
          email: emailContacto.trim(),
          password: password,
          options: {
            data: {
              name: nombreClub.trim(),
              user_type: "club"
            }
          }
        });

        if (authError) {
          // Si el usuario ya existe, intentamos iniciar sesión para obtener el user_id
          if (authError.message.includes("already registered")) {
            const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
              email: emailContacto.trim(),
              password: password
            });
            if (loginError) {
              setErrorMsg("Este email ya está registrado. Introduce la contraseña correcta de la cuenta.");
              setLoading(false);
              return;
            }
            targetUserId = loginData.user?.id;
          } else {
            setErrorMsg("Error al crear la cuenta del club: " + authError.message);
            setLoading(false);
            return;
          }
        } else {
          targetUserId = authData.user?.id;
        }
      }

      if (!targetUserId) {
        setErrorMsg("No se ha podido asociar un identificador de usuario a la solicitud.");
        setLoading(false);
        return;
      }

      // Limpiar teléfono a bigint
      const cleanTel = telefono.replace(/\D/g, "");
      const telBigInt = cleanTel ? parseInt(cleanTel, 10) : null;

      const payload = {
        user_id: targetUserId,
        nombre_club: nombreClub.trim(),
        email_contacto: emailContacto.trim(),
        telefono: telBigInt,
        direccion: direccion.trim(),
        ciudad: ciudad.trim(),
        cif: cif.trim() || null,
        estado: "pendiente"
      };

      const { error: insertError } = await supabase
        .from("solicitudes_club")
        .insert([payload]);

      if (insertError) {
        console.error("Error al registrar solicitud:", insertError);
        setErrorMsg("Error al registrar solicitud: " + insertError.message);
        return;
      }

      setSubmitted(true);
    } catch (err: any) {
      console.error("Error inesperado:", err);
      setErrorMsg("Error de conexión al procesar la solicitud.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center py-10 px-4">
      <div className="w-full max-w-xl bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 p-6 sm:p-8 shadow-sm space-y-6">
        <Link to="/sesion/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 transition-colors">
          <ChevronLeft className="w-4 h-4" />
          Volver al Login
        </Link>

        <div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
            <Building2 className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Solicitud de Alta de Club
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Crea la cuenta del club y envía los datos para su revisión y activación.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 text-xs font-semibold rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900">
            {errorMsg}
          </div>
        )}

        {submitted ? (
          <div className="p-6 text-center space-y-3 bg-blue-50 dark:bg-blue-950/30 rounded-2xl border border-blue-200 dark:border-blue-900/40">
            <CheckCircle2 className="w-10 h-10 text-blue-600 mx-auto" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Solicitud Registrada</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              La solicitud para el club <strong>{nombreClub}</strong> ha quedado vinculada a tu cuenta con estado <em>pendiente</em>.
            </p>
            <Link to="/sesion/login" className="inline-block mt-3 text-xs font-bold text-blue-600 hover:underline">
              Volver al inicio de sesión
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nombre del Club
              </label>
              <input
                type="text"
                required
                value={nombreClub}
                onChange={(e) => setNombreClub(e.target.value)}
                placeholder="Ej. Club Padel Central"
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-[#161A26] text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email de Acceso y Contacto
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    value={emailContacto}
                    onChange={(e) => setEmailContacto(e.target.value)}
                    placeholder="contacto@club.com"
                    className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-[#161A26] text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {!userData?.id && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Contraseña de la Cuenta
                  </label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-[#161A26] text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Teléfono
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="tel"
                    required
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="600123456"
                    className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-[#161A26] text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ciudad
                </label>
                <input
                  type="text"
                  required
                  value={ciudad}
                  onChange={(e) => setCiudad(e.target.value)}
                  placeholder="Madrid"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-[#161A26] text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  CIF / NIF (Opcional)
                </label>
                <div className="relative">
                  <FileText className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={cif}
                    onChange={(e) => setCif(e.target.value)}
                    placeholder="B12345678"
                    className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-[#161A26] text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Dirección Completa
              </label>
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  placeholder="Calle Gran Vía 12"
                  className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-[#161A26] text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Enviando solicitud..." : "Enviar Solicitud"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
