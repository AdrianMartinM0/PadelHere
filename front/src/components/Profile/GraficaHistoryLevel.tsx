import { useMemo } from "react";
import { TrendingUp, Award } from "lucide-react";

export interface GraficaHistoryLevelProps {
  level: number;
  id?: string;
  history?: number[];
}

export default function GraficaHistoryLevel({ level, history }: GraficaHistoryLevelProps) {
  const currentLevel = Number(level || 1.0);

  // Normalizar puntos de historia: si vienen en formato > 10 (ej. 3000), se adaptan a escala 1.0 - 7.0
  const normalizedData = useMemo(() => {
    const raw = history && history.length > 0 ? history : [currentLevel];

    const points = raw.map((val) => {
      let num = Number(val);
      if (num > 10) {
        num = 1.0 + (num / 10000) * 6.0;
      }
      return Math.min(Math.max(num, 1.0), 7.0);
    });

    if (points.length === 1) {
      return [
        { label: "Inicial", val: Math.max(1.0, points[0] - 0.2) },
        { label: "Actual", val: points[0] }
      ];
    }

    return points.map((val, idx) => ({
      label: `P${idx + 1}`,
      val
    }));
  }, [history, currentLevel]);

  // Coordenadas SVG
  const width = 500;
  const height = 140;
  const paddingX = 40;
  const paddingY = 25;

  const minLevel = 1.0;
  const maxLevel = 7.0;

  const getCoordinates = (index: number, val: number) => {
    const x = paddingX + (index / (normalizedData.length - 1 || 1)) * (width - paddingX * 2);
    const y = height - paddingY - ((val - minLevel) / (maxLevel - minLevel)) * (height - paddingY * 2);
    return { x, y };
  };

  const pointsString = normalizedData
    .map((item, idx) => {
      const { x, y } = getCoordinates(idx, item.val);
      return `${x},${y}`;
    })
    .join(" ");

  const areaString = `${getCoordinates(0, minLevel).x},${height - paddingY} ${pointsString} ${getCoordinates(normalizedData.length - 1, minLevel).x},${height - paddingY}`;

  return (
    <div className="w-full max-w-2xl mx-auto p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#12151E] shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Evolución de Nivel</h3>
            <p className="text-[11px] text-slate-500">Escala oficial de juego (1.0 a 7.0)</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
          <Award className="w-3.5 h-3.5 text-blue-500" />
          <span className="text-xs font-extrabold text-slate-800 dark:text-white font-mono">
            {currentLevel.toFixed(1)}
          </span>
        </div>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-32 overflow-visible">
          <defs>
            <linearGradient id="levelGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Líneas guía de fondo */}
          {[1.0, 3.0, 5.0, 7.0].map((lvl) => {
            const y = height - paddingY - ((lvl - minLevel) / (maxLevel - minLevel)) * (height - paddingY * 2);
            return (
              <g key={lvl}>
                <line
                  x1={paddingX}
                  y1={y}
                  x2={width - paddingX}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-white/5"
                  strokeDasharray="4 4"
                />
                <text
                  x={paddingX - 10}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 text-[9px] font-mono"
                >
                  {lvl.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Relleno del área */}
          <polygon points={areaString} fill="url(#levelGradient)" />

          {/* Línea principal */}
          <polyline
            points={pointsString}
            fill="none"
            stroke="#2563EB"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Puntos clave */}
          {normalizedData.map((item, idx) => {
            const { x, y } = getCoordinates(idx, item.val);
            return (
              <circle
                key={idx}
                cx={x}
                cy={y}
                r="4"
                className="fill-white dark:fill-[#12151E] stroke-blue-600 stroke-2"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
