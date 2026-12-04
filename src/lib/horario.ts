// Utilidades para el horario de los grupos. `grupo.dias` es texto libre
// (p. ej. "Lun · Mi · Vie" o "Lunes a viernes").

// Posición = número de día (0 = domingo).
const NOMBRES_DIA = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

// 0 = domingo. Se calcula en UTC para no depender de la zona horaria del servidor.
export function diaSemana(fechaISO: string): number {
  const [y, m, d] = fechaISO.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

// Acepta abreviaturas desde dos letras ("lu", "mi", "sab"), nombres completos,
// plurales y "mx" (miércoles). Devuelve null si la palabra no es un día.
function numeroDia(palabra: string): number | null {
  if (palabra === "mx") return 3;
  if (palabra.length < 2) return null;
  const i = NOMBRES_DIA.findIndex((n) => n.startsWith(palabra) || `${n}s` === palabra);
  return i === -1 ? null : i;
}

// Días de la semana en que entrena un grupo. Si el texto no se entiende, vacío.
export function diasDeGrupo(texto: string): Set<number> {
  const limpio = texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
  // Palabras y guiones; el resto son separadores.
  const partes: string[] = limpio.replace(/[–—]/g, "-").match(/[a-z]+|-/g) ?? [];
  const dias = new Set<number>();

  for (let i = 0; i < partes.length; i++) {
    const inicio = numeroDia(partes[i]);
    if (inicio === null) continue;
    dias.add(inicio);

    const union = partes[i + 1];
    if (union !== "a" && union !== "al" && union !== "-") continue;
    const fin = numeroDia(partes[i + 2] ?? "");
    if (fin === null) continue;
    // "lun-vie" es un rango, pero "lun-mie-vie" es una lista.
    if (union === "-" && (partes[i - 1] === "-" || partes[i + 3] === "-")) continue;

    for (let d = inicio; d !== fin; d = (d + 1) % 7) dias.add(d);
    dias.add(fin);
    i += 2;
  }

  // "Todos los sábados" son solo los sábados: aplica si no se nombró ningún día.
  if (dias.size === 0 && partes.some((p) => p === "diario" || p === "diariamente" || p === "todos")) {
    return new Set([0, 1, 2, 3, 4, 5, 6]);
  }
  return dias;
}

// "16:00:00" -> "4:00 p. m."
export function horaCorta(hora: string): string {
  const [h, m] = hora.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hora;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "a. m." : "p. m."}`;
}
