import React, { useContext, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AuthContext } from "../../../context/AuthContext";
import { clubsService, type UpdateClubPayload } from "../../../supabase/clubs.service";
import { MapPin, Phone, Mail, ExternalLink, Settings, Pencil, Check, X, Camera, ShieldAlert } from "lucide-react";
import Pistas from "./Pistas";

export default function ClubProfile() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { email, clubData, setClubData, refreshUserData, loading } = useContext(AuthContext)!;

  // Modal de edición completa
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    ciudad: "",
    direccion: "",
    tel: "",
    desc: ""
  });
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Imagen
  const [imgPreview, setImgPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Ajustes y eliminación
  const [showSettings, setShowSettings] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const getProfilePictureSrc = () => {
    if (imgPreview) return imgPreview;
    if (clubData?.img_perfil) {
      if (typeof clubData.img_perfil === "string" && clubData.img_perfil.startsWith("data:")) {
        return clubData.img_perfil;
      }
      try {
        return URL.createObjectURL(
          typeof clubData.img_perfil === "string"
            ? new Blob([Uint8Array.from(atob(clubData.img_perfil), (c) => c.charCodeAt(0))])
            : clubData.img_perfil
        );
      } catch {
        return clubData.img_perfil;
      }
    }
    return "";
  };

  const handleOpenEditModal = () => {
    setFormData({
      name: clubData?.name || "",
      ciudad: clubData?.ciudad || "",
      direccion: clubData?.direccion || "",
      tel: clubData?.tel ? String(clubData.tel) : "",
      desc: typeof clubData?.desc_club === "string" ? clubData.desc_club : typeof clubData?.desc === "string" ? clubData.desc : ""
    });
    setErrorMsg(null);
    setIsEditModalOpen(true);
  };

  const handleSaveClub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clubData?.id) return;
    setIsSaving(true);
    setErrorMsg(null);

    try {
      const numTel = formData.tel ? parseInt(formData.tel.replace(/\D/g, ""), 10) : null;
      const updatePayload: UpdateClubPayload = {
        name: formData.name.trim(),
        ciudad: formData.ciudad.trim(),
        direccion: formData.direccion.trim(),
        desc_club: formData.desc.trim(),
      };
      if (numTel && !isNaN(numTel)) {
        updatePayload.tel = numTel;
      }

      const updatedClub = await clubsService.updateClubProfile(clubData.id, updatePayload);

      setClubData((prev) => (prev ? { ...prev, ...updatedClub } : null));
      await refreshUserData();
      setIsEditModalOpen(false);
    } catch (err) {
      console.error("Error al actualizar club:", err);
      setErrorMsg(err instanceof Error ? err.message : "Error al guardar los cambios");
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !clubData?.id) return;

    setImgPreview(URL.createObjectURL(file));
    setIsUploading(true);

    try {
      const avatarUrl = await clubsService.uploadClubAvatar(clubData.id, file);
      setClubData((prev) => (prev ? { ...prev, img_perfil: avatarUrl } : null));
      await refreshUserData();
    } catch (err) {
      console.error("Error al subir la imagen:", err);
    } finally {
      setIsUploading(false);
    }
  };

  const triggerFileInput = () => fileInputRef.current?.click();

  if (loading) {
    return (
      <main className="w-full max-w-5xl mx-auto space-y-6 animate-pulse">
        <div className="bg-white dark:bg-[#12151E] rounded-2xl p-6 sm:p-8 border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-center gap-6">
          <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-slate-200 dark:bg-white/10 shrink-0" />
          <div className="flex-1 space-y-3 w-full">
            <div className="h-7 w-48 bg-slate-200 dark:bg-white/10 rounded-lg" />
            <div className="h-4 w-32 bg-slate-200 dark:bg-white/10 rounded-md" />
            <div className="h-4 w-64 bg-slate-200 dark:bg-white/10 rounded-md" />
          </div>
        </div>
      </main>
    );
  }

  if (!clubData) {
    return (
      <main className="w-full max-w-5xl mx-auto py-12">
        <div className="bg-white dark:bg-[#12151E] rounded-2xl p-8 border border-slate-200 dark:border-white/10 text-center space-y-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            No se encontró ficha de club asociada
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Tu cuenta no tiene un club vinculado todavía. Puedes enviar una solicitud de alta.
          </p>
          <Link
            to="/sesion/solicitud-club"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
          >
            Solicitar alta de club
          </Link>
        </div>
      </main>
    );
  }

  const profilePicture = getProfilePictureSrc();
  const clubInitial = (clubData.name?.[0] || "C").toUpperCase();

  return (
    <main className="w-full max-w-5xl mx-auto space-y-6">
      {clubData.isPendingActivation && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200 font-medium">
          Solicitud pendiente de activación: tu ficha de club aún no está activa en el sistema.
        </div>
      )}
      {/* TARJETA CABECERA PERFIL CLUB */}
      <section className="bg-white dark:bg-[#12151E] rounded-2xl p-6 sm:p-8 border border-slate-200 dark:border-white/10 shadow-sm transition-all">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          
          {/* AVATAR CIRCULAR UNIFICADO */}
          <div className="relative group shrink-0 w-28 h-28 sm:w-32 sm:h-32">
            <div className="w-full h-full rounded-full overflow-hidden bg-blue-600 text-white border-2 border-slate-200 dark:border-white/10 shadow-md flex items-center justify-center">
              {profilePicture ? (
                <img src={profilePicture} alt={clubData.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-4xl sm:text-5xl font-extrabold select-none">
                  {clubInitial}
                </span>
              )}
            </div>

            {/* OVERLAY DE EDICIÓN CIRCULAR */}
            <button
              onClick={triggerFileInput}
              disabled={isUploading}
              className="absolute inset-0 rounded-full bg-black/50 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-all backdrop-blur-[2px] cursor-pointer"
              title="Cambiar foto del club"
            >
              <Camera className="w-6 h-6 mb-1 text-white" />
              <span className="text-[10px] font-semibold tracking-wider uppercase text-white/90">
                {isUploading ? "..." : "Editar"}
              </span>
            </button>
            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              className="hidden"
              onChange={handleFileChange}
              disabled={isUploading}
            />
          </div>

          {/* DATOS PRINCIPALES */}
          <div className="flex-1 text-center sm:text-left space-y-3 w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {clubData.name}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
                    Club
                  </span>
                  {clubData.ciudad && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10">
                      {clubData.ciudad}
                    </span>
                  )}
                </div>
              </div>

              {/* BOTONES DE ACCIÓN: EDITAR CLUB & AJUSTES */}
              <div className="flex items-center justify-center sm:justify-end gap-2">
                <button
                  onClick={handleOpenEditModal}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-all"
                  title="Editar datos del club"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar perfil</span>
                </button>
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent hover:border-slate-200 dark:border-white/10 transition-all"
                  title="Ajustes de cuenta"
                >
                  <Settings className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* METADATOS DE CONTACTO */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-y-2 gap-x-5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 pt-1">
              {clubData.direccion && (
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>{clubData.direccion}</span>
                </div>
              )}
              {clubData.tel && (
                <div className="flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>{clubData.tel}</span>
                </div>
              )}
              {(clubData.email || email) && (
                <div className="flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>{clubData.email || email}</span>
                </div>
              )}
            </div>

            {/* DESCRIPCIÓN */}
            <div className="pt-2">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0D13]/60 border border-slate-200/60 dark:border-white/5">
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed italic">
                  {typeof clubData.desc === "string" ? clubData.desc : clubData.desc_club || "Sin descripción disponible. Pulsa en 'Editar perfil' para redactar los servicios e instalaciones."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TARJETA UBICACIÓN / MAPA */}
      {clubData.direccion && (
        <section className="bg-white dark:bg-[#12151E] rounded-2xl p-6 border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Ubicación
              </h2>
            </div>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${clubData.name}${clubData.direccion}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              <span>Abrir en Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="w-full h-56 sm:h-72 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-slate-800">
            <iframe
              src={`https://maps.google.com/maps?q=${encodeURIComponent(`${clubData.name}${clubData.direccion}`)}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
              width="100%"
              height="100%"
              style={{ border: 0 }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title={`Mapa de ${clubData.name}`}
            />
          </div>
        </section>
      )}

      {/* GESTIÓN DE PISTAS */}
      {!clubData.isPendingActivation && (
        <section className="bg-white dark:bg-[#12151E] rounded-2xl p-6 border border-slate-200 dark:border-white/10 shadow-sm">
          <Pistas clubId={clubData.id} />
        </section>
      )}

      {/* MODAL DE EDICIÓN COMPLETA DEL CLUB */}
      {isEditModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => !isSaving && setIsEditModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-[#12151E] rounded-2xl p-6 border border-slate-200 dark:border-white/10 shadow-2xl relative space-y-4 my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Editar información del club
              </h3>
              <button
                onClick={() => setIsEditModalOpen(false)}
                disabled={isSaving}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs border border-rose-200 dark:border-rose-900/40">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSaveClub} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre del Club *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full text-sm px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0D13] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Ciudad
                  </label>
                  <input
                    type="text"
                    value={formData.ciudad}
                    onChange={(e) => setFormData({ ...formData, ciudad: e.target.value })}
                    className="w-full text-sm px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0D13] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={formData.tel}
                    onChange={(e) => setFormData({ ...formData, tel: e.target.value })}
                    className="w-full text-sm px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0D13] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dirección completa
                </label>
                <input
                  type="text"
                  value={formData.direccion}
                  onChange={(e) => setFormData({ ...formData, direccion: e.target.value })}
                  className="w-full text-sm px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0D13] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Ej: Calle Principal 12, Ciudad"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Descripción e instalaciones
                </label>
                <textarea
                  rows={4}
                  maxLength={300}
                  value={formData.desc}
                  onChange={(e) => setFormData({ ...formData, desc: e.target.value })}
                  className="w-full text-sm p-3 rounded-xl bg-slate-50 dark:bg-[#0B0D13] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  placeholder="Detalla número de pistas cubiertas, servicios, bar, vestuarios..."
                />
                <span className="block text-right text-[10px] text-slate-400 mt-1">
                  {formData.desc.length}/300
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-sm"
                >
                  <Check className="w-3.5 h-3.5" />
                  {isSaving ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL AJUSTES DE CUENTA */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#12151E] rounded-2xl p-6 border border-slate-200 dark:border-white/10 shadow-2xl relative space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Ajustes de cuenta
              </h3>
              <button
                onClick={() => setShowSettings(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => {
                  setShowSettings(false);
                  setShowDeleteModal(true);
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors"
              >
                <ShieldAlert className="w-4 h-4" />
                Eliminar perfil de club
              </button>
              <p className="text-[11px] text-slate-400 text-center">
                Esta acción eliminará permanentemente los datos del club.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMACIÓN DE BORRADO */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setShowDeleteModal(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#12151E] rounded-2xl p-6 border border-rose-200 dark:border-rose-900/40 shadow-2xl space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              ¿Eliminar perfil de club?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Esta acción es permanente e irreversible.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
              >
                Cancelar
              </button>
              <button
                onClick={async () => {
                  if (clubData?.id) {
                    await clubsService.deleteClubAccount(clubData.id);
                    window.location.href = "/sesion/login";
                  }
                }}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 shadow-md"
              >
                Eliminar definitivamente
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
