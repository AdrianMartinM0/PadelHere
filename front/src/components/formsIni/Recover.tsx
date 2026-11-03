import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useFormField } from "../../hooks/useFormHooks";
import { supabase } from '../../supabase/client';

const Recover = () => {
  const emailField = useFormField("", (v: string) => {
    if (!v) return "Por favor, ingresa tu correo electrónico";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "Correo electrónico inválido";
    return "";
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const isClub = new URLSearchParams(location.search).get('club') === 'true';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (emailField.error || !emailField.value) {
      setError(emailField.error || "Introduce un correo válido");
      return;
    }

    setLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(emailField.value);
      if (resetError) throw resetError;

      // Redirigir a verificación de passcode pasando type=recovery
      navigate(`/sesion/verify-passcode?email=${encodeURIComponent(emailField.value)}&club=${isClub}&type=recovery`);
    } catch (err: any) {
      console.error('Error al solicitar recuperación:', err);
      setError(err.message || 'No se pudo enviar el correo de recuperación');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-w-full min-h-[calc(100vh-100px)] px-2 sm:px-0">
      <div className="w-full max-w-md p-6 sm:p-8 bg-white dark:bg-gray-800 rounded-2xl shadow-md">
        <h2 className="mb-2 text-2xl font-bold text-center text-gray-800 dark:text-blue-300">
          Recuperar Contraseña
        </h2>
        <p className="mb-6 text-xs text-gray-500 dark:text-gray-400 text-center">
          Te enviaremos un código de seguridad a tu correo para restablecer tu clave.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-200">
              Correo Electrónico
            </label>
            <input
              type="email"
              value={emailField.value}
              onChange={(e) => {
                emailField.onChange(e.target.value);
                setError('');
              }}
              placeholder="tu@correo.com"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          {(error || emailField.error) && (
            <p className="text-xs text-red-500 text-center">{error || emailField.error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl disabled:opacity-50 transition-colors shadow-sm"
          >
            {loading ? "Enviando código..." : "Enviar Código"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Recover;
