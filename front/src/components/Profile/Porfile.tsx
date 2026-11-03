import React, { useContext, useRef, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import { supabase } from "../../supabase/client";
import DefaultAvatar from "./DefaultAvatar";
import GraficaHistoryLevel from "./GraficaHistoryLevel";
import { Settings, Pencil, Check, Camera, Mail, ShieldAlert } from "lucide-react";

export default function Porfile() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { userData, setUserData, refreshUserData } = useContext(AuthContext)!;

  const [isEditing, setIsEditing] = useState(false);
  const [nameValue, setNameValue] = useState(userData?.name || "");
  const [descValue, setDescValue] = useState(userData?.desc || userData?.description || "");
  const [imgPreview, setImgPreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [userFeedbackError, setUserFeedbackError] = useState<string | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const getProfilePictureSrc = () => {
    if (imgPreview) return imgPreview;
    if (userData?.avatar_url) return userData.avatar_url;
    if (userData?.img_perfil) {
      if (typeof userData.img_perfil === "string" && userData.img_perfil.startsWith("data:")) {
        return userData.img_perfil;
      }
      try {
        return URL.createObjectURL(
          typeof userData.img_perfil === "string"
            ? new Blob([Uint8Array.from(atob(userData.img_perfil), c => c.charCodeAt(0))])
            : userData.img_perfil
        );
      } catch {
        return "";
      }
    }
    return "";
  };

  const handleStartEdit = () => {
    setNameValue(userData?.name || "");
    setDescValue(userData?.desc || userData?.description || "");
    setUserFeedbackError(null);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setNameValue(userData?.name || "");
    setDescValue(userData?.desc || userData?.description || "");
    setImgPreview(null);
    setUserFeedbackError(null);
    setIsEditing(false);
  };

  const handleSaveAll = async () => {
    if (!userData?.id) return;
    setIsSaving(true);
    setUserFeedbackError(null);

    try {
      const cleanName = nameValue.trim() || userData.name;
      const cleanDesc = descValue.trim();

      const candidatePayloads = [
        { name: cleanName, description: cleanDesc, desc: cleanDesc },
        { name: cleanName, desc: cleanDesc },
        { name: cleanName, description: cleanDesc },
        { name: cleanName }
      ];

      let saved = false;
      let lastErr = null;

      for (const payload of candidatePayloads) {
        const fullPayload: Record<string, any> = { ...payload };
        if (imgPreview) {
          fullPayload.avatar_url = imgPreview;
        }

        const { error } = await supabase
          .from("profiles")
          .update(fullPayload)
          .eq("id", userData.id);

        if (!error) {
          saved = true;
          break;
        }

        if (imgPreview && error.message?.includes("avatar_url")) {
          delete fullPayload.avatar_url;
          fullPayload.img_perfil = imgPreview;
          const retry = await supabase
            .from("profiles")
            .update(fullPayload)
            .eq("id", userData.id);

          if (!retry.error) {
            saved = true;
            break;
          }
          lastErr = retry.error;
        } else {
          lastErr = error;
        }
      }

      if (!saved) {
        console.error("[Profiles DB Error]", lastErr);
        setUserFeedbackError("No se pudieron guardar los cambios. Inténtalo de nuevo.");
        return;
      }

      setUserData({
        ...userData,
        name: cleanName,
        desc: cleanDesc,
        description: cleanDesc,
        avatar_url: imgPreview || userData.avatar_url
      });

      if (refreshUserData) await refreshUserData();
      setIsEditing(false);
    } catch (err) {
      console.error("[Profile Update Unhandled]", err);
      setUserFeedbackError("Ha ocurrido un error inesperado al actualizar el perfil.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX = 400;
        let w = img.width;
        let h = img.height;

        if (w > h) {
          if (w > MAX) {
            h *= MAX / w;
            w = MAX;
          }
        } else {
          if (h > MAX) {
            w *= MAX / h;
            h = MAX;
          }
        }

        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, w, h);
        setImgPreview(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  if (!userData) {
    return (
      <main className="w-full max-w-4xl mx-auto p-6 animate-pulse">
        <div className="h-44 rounded-2xl bg-slate-200 dark:bg-[#12151E]" />
      </main>
    );
  }

  const profileImg = getProfilePictureSrc();

  return (
    <main className="min-h-[calc(100vh-4rem)] pb-12 w-full max-w-4xl mx-auto px-4 py-8 space-y-6">
      <section className="bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 p-6 sm:p-8 shadow-sm relative">
        <div className="flex items-center justify-between pb-6 mb-6 border-b border-slate-100 dark:border-white/5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-3 py-1 rounded-full uppercase tracking-wider">
              Mi Perfil Privado
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!isEditing ? (
              <button
                type="button"
                onClick={handleStartEdit}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar Perfil
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={isSaving}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-white/10 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-white/5"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveAll}
                  disabled={isSaving}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  {isSaving ? "Guardando..." : "Guardar Cambios"}
                </button>
              </div>
            )}

            <button
              onClick={() => setShowSettings(!showSettings)}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5"
              title="Ajustes"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {userFeedbackError && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-semibold">
            {userFeedbackError}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="relative shrink-0">
            {profileImg ? (
              <img
                src={profileImg}
                alt={userData.name}
                className="w-28 h-28 rounded-full object-cover border-2 border-blue-500/20 shadow-sm"
              />
            ) : (
              <div className="w-28 h-28 rounded-full overflow-hidden">
                <DefaultAvatar name={userData.name || "Jugador"} className="w-28 h-28 text-3xl" />
              </div>
            )}

            {isEditing && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute inset-0 rounded-full bg-black/60 text-white flex flex-col items-center justify-center cursor-pointer transition-opacity"
              >
                <Camera className="w-6 h-6 mb-1" />
                <span className="text-[10px] font-bold">Cambiar Foto</span>
              </button>
            )}

            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          <div className="flex-1 text-center sm:text-left space-y-3 w-full">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                Nombre de Jugador
              </label>
              {isEditing ? (
                <input
                  type="text"
                  value={nameValue}
                  onChange={(e) => setNameValue(e.target.value)}
                  className="w-full sm:max-w-md px-3.5 py-2 text-sm font-bold rounded-xl border border-blue-500 bg-slate-50 dark:bg-[#161A26] text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Tu nombre completo"
                />
              ) : (
                <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  {userData.name || "Sin nombre"}
                </h2>
              )}
            </div>

            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs text-slate-500">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              <span>{userData.email}</span>
              <span className="text-[10px] bg-slate-100 dark:bg-white/5 px-2 py-0.5 rounded text-slate-400 ml-1">
                Verificado
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-xs font-bold font-mono">
              Nivel Oficial: {Number(userData.level ?? 1.0).toFixed(1)}
            </div>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-white/5">
          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
            Biografía / Estilo de Juego
          </label>
          {isEditing ? (
            <textarea
              value={descValue}
              onChange={(e) => setDescValue(e.target.value)}
              rows={3}
              maxLength={240}
              placeholder="Escribe tu posición favorita (revés, drive), pala o disponibilidad..."
              className="w-full p-3.5 rounded-xl text-xs border border-blue-500 bg-slate-50 dark:bg-[#161A26] text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          ) : (
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {userData.desc || userData.description || "No has añadido una descripción. Pulsa en 'Editar Perfil' para añadir una."}
            </p>
          )}
        </div>
      </section>

      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 p-6 max-w-sm w-full space-y-4 shadow-xl">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Ajustes de Cuenta</h3>
            <p className="text-xs text-slate-500">Opciones sobre tu cuenta en PadelHere.</p>
            <button
              onClick={() => {
                setShowSettings(false);
                setShowDeleteModal(true);
              }}
              className="w-full py-2.5 text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl hover:bg-red-100 transition-colors"
            >
              Eliminar Cuenta
            </button>
            <button
              onClick={() => setShowSettings(false)}
              className="w-full py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-white/10"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#12151E] rounded-2xl border border-slate-200 dark:border-white/10 p-6 max-w-sm w-full space-y-4 shadow-xl">
            <div className="flex items-center gap-2 text-red-600">
              <ShieldAlert className="w-5 h-5" />
              <h3 className="font-bold text-sm">¿Eliminar definitivamente?</h3>
            </div>
            <p className="text-xs text-slate-500">Esta acción borrará tus datos permanentemente.</p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-white/10"
              >
                Cancelar
              </button>
              <button
                onClick={async () => {
                  await supabase.from("profiles").delete().eq("id", userData.id);
                  await supabase.auth.signOut();
                  window.location.href = "/";
                }}
                className="flex-1 py-2 text-xs font-bold rounded-xl bg-red-600 text-white hover:bg-red-700"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      <section>
        <GraficaHistoryLevel level={Number(userData.level ?? 1.0)} id={userData.id} />
      </section>
    </main>
  );
}
