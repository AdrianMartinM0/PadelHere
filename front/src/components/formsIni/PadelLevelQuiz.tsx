import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { supabase } from '../../supabase/client';

interface Question {
  id: number;
  text: string;
  options: {
    text: string;
    score: number;
  }[];
}

const questions: Question[] = [
  {
    id: 1,
    text: "¿Cuánto tiempo llevas jugando al pádel con regularidad?",
    options: [
      { text: "Acabo de empezar / Menos de 6 meses", score: 1 },
      { text: "Entre 6 meses y 1 año", score: 2 },
      { text: "Entre 1 y 3 años", score: 3 },
      { text: "Más de 3 años", score: 5 },
    ],
  },
  {
    id: 2,
    text: "¿Cómo definirías tu control de pared de fondo?",
    options: [
      { text: "Apenas la uso o suelo fallar el rebote", score: 1 },
      { text: "Paso la bola con comodidad si viene lenta", score: 2 },
      { text: "Uso bajadas de pared con dirección y control", score: 4 },
      { text: "Domino giros, dobles paredes y bajadas agresivas", score: 5 },
    ],
  },
  {
    id: 3,
    text: "¿Cómo es tu juego en la red (voleas y bandejas)?",
    options: [
      { text: "Me cuesta bloquear bolas rápidas en la red", score: 1 },
      { text: "Voleo colocado pero sin mucho peso o profundidad", score: 2 },
      { text: "Bandejeo con seguridad y mantengo la posición", score: 4 },
      { text: "Defino puntos con la volea, víbora y remate potente", score: 5 },
    ],
  },
  {
    id: 4,
    text: "¿Cuál es tu comprensión táctica en la pista?",
    options: [
      { text: "Juego por instinto, aún no coordino bien con mi pareja", score: 1 },
      { text: "Entiendo cuándo subir y bajar pero a veces nos descoordinamos", score: 2 },
      { text: "Nos movemos en bloque y buscamos los espacios del rival", score: 4 },
      { text: "Lectura táctica completa, cambios de ritmo y transiciones fluidas", score: 5 },
    ],
  },
];

const PadelLevelQuiz: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [saving, setSaving] = useState(false);
  const [calculatedLevel, setCalculatedLevel] = useState<number | null>(null);

  const { updateUserLevel } = useContext(AuthContext)!;
  const navigate = useNavigate();

  const handleSelectOption = async (score: number) => {
    const newScore = totalScore + score;
    setTotalScore(newScore);

    if (currentStep < questions.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      // Calcular nivel estimado entre 1 y 5
      let level = 1;
      if (newScore >= 16) level = 5;
      else if (newScore >= 12) level = 4;
      else if (newScore >= 8) level = 3;
      else if (newScore >= 5) level = 2;

      setCalculatedLevel(level);
      await saveResults(level);
    }
  };

  const saveResults = async (finalLevel: number) => {
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        // Actualizar en tabla profiles
        const { error } = await supabase
          .from('profiles')
          .update({ level: finalLevel })
          .eq('id', user.id);

        if (error) throw error;
        updateUserLevel?.(finalLevel);
      }
    } catch (err) {
      console.error('Error guardando nivel:', err);
    } finally {
      setSaving(false);
    }
  };

  if (calculatedLevel !== null) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-100px)] px-4">
        <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-xl max-w-md w-full text-center">
          <div className="text-4xl mb-3">🎾</div>
          <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-2">¡Nivel Calculado!</h2>
          <p className="text-gray-600 dark:text-gray-300 text-sm mb-4">
            Tu nivel inicial asignado es:
          </p>
          <div className="inline-block bg-blue-600 text-white font-extrabold text-3xl px-6 py-3 rounded-xl mb-6">
            Nivel {calculatedLevel}
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-6">
            Podrás ajustarlo conforme juegues partidos o a través de tu perfil.
          </p>
          <button
            onClick={() => navigate('/app')}
            disabled={saving}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-lg transition-colors"
          >
            {saving ? 'Guardando...' : 'Comenzar a Jugar'}
          </button>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentStep];

  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-100px)] px-4">
      <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-xl max-w-lg w-full">
        <div className="flex justify-between items-center mb-6 text-sm text-gray-500 dark:text-gray-400">
          <span>Pregunta {currentStep + 1} de {questions.length}</span>
          <div className="w-32 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div
              className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${((currentStep + 1) / questions.length) * 100}%` }}
            ></div>
          </div>
        </div>

        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-6">
          {currentQuestion.text}
        </h3>

        <div className="flex flex-col gap-3">
          {currentQuestion.options.map((option, idx) => (
            <button
              key={idx}
              onClick={() => handleSelectOption(option.score)}
              className="text-left p-4 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-indigo-500 dark:hover:border-blue-400 hover:bg-indigo-50/50 dark:hover:bg-gray-700/50 transition-all font-medium text-gray-700 dark:text-gray-200 text-sm"
            >
              {option.text}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PadelLevelQuiz;
