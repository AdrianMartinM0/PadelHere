import React, { useContext, useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useFormField } from "../../hooks/useFormHooks";
import { AuthContext } from '../../context/AuthContext';
import { supabase } from '../../supabase/client';

const VerifyPasscode = () => {
  const passcodeField = useFormField("", (v: string) => {
    if (!v) return "Por favor, ingresa el código de verificación";
    if (!/^\d{6}$/.test(v)) return "El código debe tener 6 dígitos numéricos";
    return "";
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const searchParams = new URLSearchParams(location.search);
  const email = searchParams.get('email');
  const type = (searchParams.get('type') || 'recovery') as 'signup' | 'recovery';
  const isClub = searchParams.get('club') === 'true';

  const { isLoggedIn } = useContext(AuthContext)!;

  useEffect(() => {
    if (isLoggedIn) {
      navigate('/app/', { replace: true });
      return;
    }
    if (!email) {
      navigate('/sesion/login', { replace: true });
    }
  }, [isLoggedIn, email, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (passcodeField.error || !passcodeField.value) {
      setError(passcodeField.error || "Introduce un código válido");
      return;
    }

    if (!email) return;

    setLoading(true);
    try {
      const { error: otpError } = await supabase.auth.verifyOtp({
        email,
        token: passcodeField.value,
        type: type === 'signup' ? 'signup' : 'recovery'
      });

      if (otpError) {
        throw otpError;
      }

      if (type === 'signup') {
        // Cuenta confirmada, redirige al login o a la app si ya tiene sesión
        navigate('/sesion/login?verified=true', { replace: true });
      } else {
        // Recuperación de clave: sesión temporal establecida, va a cambiar contraseña
        navigate(`/sesion/set-new-password?club=${isClub}&email=${encodeURIComponent(email)}`, { replace: true });
      }
    } catch (err: any) {
      console.error('Error al verificar código:', err);
      setError(err.message || 'Código de verificación incorrecto o expirado');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-w-full min-h-[calc(100vh-100px)] px-2 sm:px-0 transition-colors duration-300">
      <div className="w-full max-w-md p-6 sm:p-8 bg-white dark:bg-gray-800 rounded-lg sm:rounded-2xl shadow-md transition-colors duration-300">
        <h2 className="mb-6 text-2xl font-bold text-center text-gray-800 dark:text-blue-300">
          Verificar Código
        </h2>

        {email && (
          <p className="mb-4 text-sm text-gray-600 dark:text-gray-400 text-center">
            Código enviado a: <strong>{email}</strong>
          </p>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label
              htmlFor="passcode"
              className="block mb-2 text-sm font-medium text-gray-700 dark:text-gray-200"
            >
              Código de Verificación (6 dígitos)
            </label>
            <div className="flex items-center w-full">
              <input
                type="text"
                id="passcode"
                value={passcodeField.value}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                  passcodeField.onChange(val);
                  setError('');
                }}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-center tracking-widest text-lg font-mono transition-colors duration-200"
                placeholder="123456"
                maxLength={6}
                autoFocus
              />
            </div>
          </div>

          {(error || passcodeField.error) && (
            <p className="mb-4 text-sm text-red-500 text-center">{error || passcodeField.error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full px-4 py-2 text-white bg-blue-500 dark:bg-blue-700 rounded-lg hover:bg-blue-600 dark:hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 disabled:opacity-50 transition-colors duration-200 font-bold"
          >
            {loading ? "Comprobando..." : "Verificar Código"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default VerifyPasscode;
