// Reglas del club para el examen de ascenso: al menos MESES_MINIMOS desde la
// cinta anterior y todos los elementos de la cinta actual cumplidos.
// XP y estrellas son reconocimiento, no requisito.
import { cintaCanonica, mismaCinta, sinCinta, type CintaCanonica } from "./cinta";

export const CINTAS: readonly CintaCanonica[] = [
  "blanca",
  "amarilla",
  "azul",
  "verde",
  "roja",
  "violeta",
  "negra",
];

// Cintas desde las que se puede ascender (la negra es el grado máximo).
export const CINTAS_CON_ELEMENTOS = ["blanca", "amarilla", "azul", "verde", "roja", "violeta"] as const;

export const MESES_MINIMOS = 6;

export const ETIQUETA_CINTA: Record<CintaCanonica, string> = {
  blanca: "Blanca",
  amarilla: "Amarilla",
  azul: "Azul",
  verde: "Verde",
  roja: "Roja",
  violeta: "Violeta",
  negra: "Negra",
};

export function siguienteCinta(cinta: CintaCanonica): CintaCanonica | null {
  return CINTAS[CINTAS.indexOf(cinta) + 1] ?? null;
}

// Suma meses a una fecha AAAA-MM-DD (en UTC). Si el día no existe en el mes de
// destino se recorta al último: 31-ago + 6 = 28-feb.
export function sumarMesesFecha(fecha: string, meses: number): string {
  const [y, m, d] = fecha.slice(0, 10).split("-").map(Number);
  const ultimoDia = new Date(Date.UTC(y, m - 1 + meses + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + meses, Math.min(d, ultimoDia))).toISOString().slice(0, 10);
}

export interface EvaluacionCinta {
  alumno_id: string;
  fecha: string;
  resultado: string;
  nueva_cinta?: string | null;
}

// Decide si guardar una evaluación cambia la cinta del alumno. Evita que editar
// una evaluación antigua devuelva al alumno a una cinta anterior.
export function debeAplicarCinta({
  evaluacion,
  anterior,
  hayAptaPosterior,
  nivelActual,
  fechaCinta,
}: {
  evaluacion: EvaluacionCinta;
  anterior: EvaluacionCinta | null; // null = evaluación nueva
  hayAptaPosterior: boolean;
  nivelActual: string | null | undefined;
  fechaCinta: string | null;
}): boolean {
  if (evaluacion.resultado !== "apto" || !evaluacion.nueva_cinta) return false;

  // Si pasa a otro alumno, para él es una evaluación nueva.
  const previa = anterior?.alumno_id === evaluacion.alumno_id ? anterior : null;
  if (
    previa &&
    previa.resultado === evaluacion.resultado &&
    (previa.nueva_cinta ?? "") === evaluacion.nueva_cinta
  ) {
    return false;
  }
  if (hayAptaPosterior) return false;
  if (!fechaCinta || evaluacion.fecha.slice(0, 10) >= fechaCinta.slice(0, 10)) return true;

  // Corrección de la evaluación que otorgó la cinta actual.
  if (!previa || previa.resultado !== "apto") return false;
  const canonica = cintaCanonica(previa.nueva_cinta);
  const otorgoActual = canonica
    ? canonica === cintaCanonica(nivelActual)
    : mismaCinta(previa.nueva_cinta, nivelActual);
  return otorgoActual && previa.fecha.slice(0, 10) === fechaCinta.slice(0, 10);
}

export interface ElementoCinta {
  id: string;
  cinta: string;
  nombre: string;
}

export type Ascenso =
  | { tipo: "sin_cinta" }
  | { tipo: "no_reconocida"; nivel: string }
  | { tipo: "maxima"; cinta: "negra"; fechaCinta: string | null }
  | {
      tipo: "camino";
      cinta: CintaCanonica;
      siguiente: CintaCanonica;
      fechaCinta: string | null;
      habilitadoDesde: string | null;
      meses: number;
      elementos: { id: string; nombre: string; cumplido: boolean }[];
      cumplidos: number;
      sinElementos: boolean;
      listo: boolean;
    };

export function evaluarAscenso({
  nivel,
  fechaCinta,
  elementos,
  cumplidos,
  hoy,
}: {
  nivel: string | null | undefined;
  fechaCinta: string | null;
  elementos: ElementoCinta[];
  cumplidos: ReadonlySet<string>;
  hoy: string;
}): Ascenso {
  if (sinCinta(nivel)) return { tipo: "sin_cinta" };
  const cinta = cintaCanonica(nivel);
  if (!cinta) return { tipo: "no_reconocida", nivel: String(nivel) };
  const siguiente = siguienteCinta(cinta);
  if (!siguiente) return { tipo: "maxima", cinta: "negra", fechaCinta };

  const propios = elementos
    .filter((e) => e.cinta === cinta)
    .map((e) => ({ id: e.id, nombre: e.nombre, cumplido: cumplidos.has(e.id) }));
  const hechos = propios.filter((e) => e.cumplido).length;
  const habilitadoDesde = fechaCinta ? sumarMesesFecha(fechaCinta, MESES_MINIMOS) : null;

  let meses = 0;
  while (fechaCinta && meses < MESES_MINIMOS && sumarMesesFecha(fechaCinta, meses + 1) <= hoy) meses += 1;

  return {
    tipo: "camino",
    cinta,
    siguiente,
    fechaCinta,
    habilitadoDesde,
    meses,
    elementos: propios,
    cumplidos: hechos,
    sinElementos: propios.length === 0,
    listo: habilitadoDesde !== null && hoy >= habilitadoDesde && propios.length > 0 && hechos === propios.length,
  };
}
