import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFormField } from "../../hooks/useFormHooks";
import { supabase } from '../../supabase/client';

const SetNewPassword = () => {
  const passwordField = useFormField("", (v: string) => {
    if (!v) return "Ingresa una contraseña";
    if (v.length < 6) return "La contraseña debe tener al menos 6 caracteres";
    return "";
  });

  const confirmField = useFormField("", (v: string) => {
    if (!v) return "Confirma tu contraseña";
    return "";
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (passwordField.error || confirmField.error) {
      setError(passwordField.error || confirmField.error);
      return;
    }

    if (passwordField.value !== confirmField.value) {
      setError("Las contraseñas no coinciden");
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: passwordField.value
      });

      if (updateError) throw updateError;

      // Cerrar sesión para que inicie con su nueva contraseña limpia
      await supabase.auth.signOut();
      navigate('/sesion/login?reset=success', { replace: true });
    } catch (err: any) {
      console.error('Error al actualizar contraseña:', err);
      setError(err.message || 'Error al cambiar la contraseña');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-w-full min-h-[calc(100vh-100px)] px-2 sm:px-0">
      <div className="w-full max-w-md p-6 sm:p-8 bg-white dark:bg-gray-800 rounded-2xl shadow-md">
        <h2 className="mb-2 text-2xl font-bold text-center text-gray-800 dark:text-blue-300">
          Nueva Contraseña
        </h2>
        <p className="mb-6 text-xs text-gray-500 dark:text-gray-400 text-center">
          Ingresa y confirma tu nueva contraseña.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-200">
              Nueva Contraseña
            </label>
            <input
              type="password"
              value={passwordField.value}
              onChange={(e) => {
                passwordField.onChange(e.target.value);
                setError('');
              }}
              placeholder="••••••••"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-200">
              Confirmar Contraseña
            </label>
            <input
              type="password"
              value={confirmField.value}
              onChange={(e) => {
                confirmField.onChange(e.target.value);
                setError('');
              }}
              placeholder="••••••••"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          {error && <p className="text-xs text-red-500 text-center">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl disabled:opacity-50 transition-colors shadow-sm"
          >
            {loading ? "Actualizando..." : "Guardar Nueva Contraseña"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default SetNewPassword;
