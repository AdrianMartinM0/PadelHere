import { useEffect, useRef, useState, useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useFormField, validateName, validateEmail, validatePhone, validatePassword, validateConfirmPassword } from "../../hooks/useFormHooks";
import { AuthContext } from "../../context/AuthContext";
import { supabase } from "../../supabase/client";

const Register = () => {
    const nameField = useFormField<string>("", validateName);
    const emailField = useFormField<string>("", validateEmail);
    const phoneField = useFormField<string>("", validatePhone);
    const passwordField = useFormField<string>("", validatePassword);
    const confirmPasswordField = useFormField<string>(
        "",
        (v) => validateConfirmPassword(v, passwordField.value)
    );
    const noRegisterElement = useRef<HTMLParagraphElement>(null);
    const navigate = useNavigate();
    const [isPasswordVisibleP, setPasswordVisibleP] = useState(false);
    const [isPasswordVisibleC, setPasswordVisibleC] = useState(false);

    const { isLoggedIn } = useContext(AuthContext)!;
    
    useEffect(() => {
        if (isLoggedIn) {
            navigate('/app/quiz', { replace: true });
        }
    }, [isLoggedIn, navigate]);

    const handleRegister = async () => {
        if (noRegisterElement.current) {
            if (!nameField.value || !emailField.value || !passwordField.value || !confirmPasswordField.value) {
                noRegisterElement.current.textContent = "Por favor rellena todos los campos";
                return;
            }
            noRegisterElement.current.textContent = "";
        }

        if (nameField.error || emailField.error || phoneField.error || passwordField.error || confirmPasswordField.error) {
            return;
        }

        try {
            const telNumber = phoneField.value ? parseInt(phoneField.value.replace(/\D/g, ""), 10) : undefined;

            const { error: authError } = await supabase.auth.signUp({
                email: emailField.value,
                password: passwordField.value,
                options: {
                    data: {
                        name: nameField.value,
                        tel: telNumber,
                        role: 'player'
                    }
                }
            });

            if (authError) throw authError;

            navigate("/app/quiz");
        } catch (error: any) {
            const msg = error.message || "Ocurrió un error al registrarse";
            console.error("Error durante el registro:", msg);
            if (noRegisterElement.current) {
                noRegisterElement.current.textContent = msg;
            }
        }
    };

    return (
        <div className="flex items-center justify-center min-w-full min-h-[calc(100vh-100px)] px-2 sm:px-0 transition-colors duration-300">
            <div className="bg-white dark:bg-gray-800 p-6 sm:p-8 rounded-lg sm:rounded-2xl shadow-lg w-full max-w-md transition-colors duration-300">
                <h2 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6 text-center text-blue-700 dark:text-blue-300">
                    Registro de Jugador
                </h2>
                <p id="noRegister" ref={noRegisterElement} className="text-center text-red-500 m-0 text-sm"></p>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        handleRegister();
                    }}
                >
                    <div className="mb-3 flex flex-col items-center">
                        <label htmlFor="name" className="w-full block text-sm font-medium text-gray-700 dark:text-gray-200">
                            Nombre de Usuario
                        </label>
                        <div className="flex items-center w-full">
                            <input
                                type="text"
                                id="name"
                                value={nameField.value}
                                onChange={(e) => nameField.onChange(e.target.value)}
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 dark:bg-gray-900 dark:text-gray-100 sm:text-sm"
                            />
                        </div>
                        {nameField.error && <p className="w-full text-red-500 text-sm mt-1">{nameField.error}</p>}
                    </div>

                    <div className="mb-3 flex flex-col items-center">
                        <label htmlFor="email" className="w-full block text-sm font-medium text-gray-700 dark:text-gray-200">
                            Correo Electrónico
                        </label>
                        <div className="flex items-center w-full">
                            <input
                                type="email"
                                id="email"
                                value={emailField.value}
                                onChange={(e) => emailField.onChange(e.target.value)}
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 dark:bg-gray-900 dark:text-gray-100 sm:text-sm"
                            />
                        </div>
                        {emailField.error && <p className="w-full text-red-500 text-sm mt-1">{emailField.error}</p>}
                    </div>

                    <div className="mb-3 flex flex-col items-center">
                        <label htmlFor="phone" className="w-full block text-sm font-medium text-gray-700 dark:text-gray-200">
                            Teléfono
                        </label>
                        <div className="flex items-center w-full">
                            <input
                                type="tel"
                                id="phone"
                                value={phoneField.value}
                                onChange={(e) => phoneField.onChange(e.target.value)}
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 dark:bg-gray-900 dark:text-gray-100 sm:text-sm"
                            />
                        </div>
                        {phoneField.error && <p className="w-full text-red-500 text-sm mt-1">{phoneField.error}</p>}
                    </div>

                    <div className="mb-3 flex flex-col items-center">
                        <label htmlFor="password" className="w-full block text-sm font-medium text-gray-700 dark:text-gray-200">
                            Contraseña
                        </label>
                        <div className="flex items-center w-full relative">
                            <input
                                type={isPasswordVisibleP ? "text" : "password"}
                                id="password"
                                value={passwordField.value}
                                onChange={(e) => passwordField.onChange(e.target.value)}
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 dark:bg-gray-900 dark:text-gray-100 sm:text-sm"
                            />
                            <button
                                type="button"
                                className="absolute right-3 top-3 text-gray-500"
                                onClick={() => setPasswordVisibleP(!isPasswordVisibleP)}
                            >
                                👁️
                            </button>
                        </div>
                        {passwordField.error && <p className="w-full text-red-500 text-sm mt-1">{passwordField.error}</p>}
                    </div>

                    <div className="mb-4 flex flex-col items-center">
                        <label htmlFor="confirmPassword" className="w-full block text-sm font-medium text-gray-700 dark:text-gray-200">
                            Confirmar Contraseña
                        </label>
                        <div className="flex items-center w-full relative">
                            <input
                                type={isPasswordVisibleC ? "text" : "password"}
                                id="confirmPassword"
                                value={confirmPasswordField.value}
                                onChange={(e) => confirmPasswordField.onChange(e.target.value)}
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 dark:bg-gray-900 dark:text-gray-100 sm:text-sm"
                            />
                            <button
                                type="button"
                                className="absolute right-3 top-3 text-gray-500"
                                onClick={() => setPasswordVisibleC(!isPasswordVisibleC)}
                            >
                                👁️
                            </button>
                        </div>
                        {confirmPasswordField.error && <p className="w-full text-red-500 text-sm mt-1">{confirmPasswordField.error}</p>}
                    </div>

                    <button
                        type="submit"
                        className="w-full bg-indigo-600 dark:bg-blue-700 text-white py-2 px-4 rounded-md hover:bg-indigo-700 transition-colors"
                    >
                        Registrarse
                    </button>
                </form>

                <p className="mt-4 text-center text-sm text-gray-600 dark:text-gray-300">
                    ¿Eres un club?{" "}
                    <Link to={"/sesion/solicitud-club"} className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline">
                        Solicita tu registro aquí
                    </Link>
                </p>
            </div>
        </div>
    );
};

export default Register;
