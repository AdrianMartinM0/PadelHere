export function pad(n: number) {
  return n.toString().padStart(2, "0");
}

export function toMinutes(t: string) {
  if (!t) return 0;
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function toTimeStr(m: number) {
  const x = ((m % (24 * 60)) + (24 * 60)) % (24 * 60);
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
}

export type Block = {
  from: number;
  to: number;
  type: "libre" | "break" | "entrenamiento" | "reserva" | "noreservable";
  reservable?: boolean;
};

export type Training = { from: string; duration: number; day?: string };
export type Reserva = { day: string; from: number; to: number; [key: string]: any };

export type DayConfigInput = {
  open: string;
  close: string;
  closed: boolean;
  hasBreak: boolean;
  break: { from: string; to: string };
  trainings?: Training[];
  reservas?: Reserva[];
  slotDuration?: number; // por defecto 90 min
};

export function getBlocks(cfg: DayConfigInput, date: string): Block[] {
  if (cfg.closed) return [];

  const open = toMinutes(cfg.open || "08:00");
  let close = toMinutes(cfg.close || "23:00");
  if (close <= open) close += 24 * 60;

  const slotMinutes = cfg.slotDuration || 90;

  // 1. Bloques ocupados prioritarios
  const busyBlocks: { from: number; to: number; type: "break" | "entrenamiento" | "reserva" }[] = [];

  // Pausa / Descanso
  if (cfg.hasBreak && cfg.break?.from && cfg.break?.to) {
    const bFrom = toMinutes(cfg.break.from);
    let bTo = toMinutes(cfg.break.to);
    if (bTo <= bFrom) bTo += 24 * 60;
    busyBlocks.push({ from: bFrom, to: bTo, type: "break" });
  }

  // Entrenamientos
  (cfg.trainings || []).forEach((t: Training) => {
    const from = toMinutes(t.from);
    const to = from + (t.duration || 60);
    busyBlocks.push({ from, to, type: "entrenamiento" });
  });

  // Reservas activas de la fecha
  (cfg.reservas || [])
    .filter((r: Reserva) => r.day === date)
    .forEach((r: Reserva) => {
      const from = typeof r.from === "number" ? r.from : toMinutes(String(r.from));
      const to = typeof r.to === "number" ? r.to : toMinutes(String(r.to));
      busyBlocks.push({ from, to, type: "reserva" });
    });

  // Ordenar bloques ocupados
  busyBlocks.sort((a, b) => a.from - b.from);

  // 2. Generar bloques recorriendo el timeline desde apertura hasta cierre
  const result: Block[] = [];
  let cursor = open;

  while (cursor < close) {
    // Comprobar si cursor cae dentro de un bloque ocupado
    const activeBusy = busyBlocks.find(b => cursor >= b.from && cursor < b.to);

    if (activeBusy) {
      result.push({
        from: activeBusy.from,
        to: activeBusy.to,
        type: activeBusy.type,
        reservable: false,
      });
      cursor = Math.max(cursor + 1, activeBusy.to);
      continue;
    }

    // Buscar el siguiente obstáculo
    const nextBusy = busyBlocks.find(b => b.from > cursor && b.from < close);
    const availableUntil = nextBusy ? nextBusy.from : close;
    const windowLen = availableUntil - cursor;

    if (windowLen >= slotMinutes) {
      // Slot completo reservable
      result.push({
        from: cursor,
        to: cursor + slotMinutes,
        type: "libre",
        reservable: true,
      });
      cursor += slotMinutes;
    } else {
      // Espacio restante inferior al slot mínimo (evitar fragmentación suelta)
      if (windowLen > 0) {
        result.push({
          from: cursor,
          to: availableUntil,
          type: "noreservable",
          reservable: false,
        });
      }
      cursor = availableUntil;
    }
  }

  return result;
}
