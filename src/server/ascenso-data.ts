import type { SupabaseClient } from "@supabase/supabase-js";
import { evaluarAscenso, type Ascenso, type ElementoCinta } from "@/lib/ascenso";
import { enLotes, todasLasFilas } from "./paginar";

// Estado de ascenso de varios alumnos. fecha_cinta se pide aparte para que las
// consultas de alumno existentes no dependan de la migración 012.
export async function cargarAscensos(
  client: SupabaseClient,
  escuelaId: string,
  alumnos: { id: string; nivel_cinta: string | null }[],
  hoy: string
): Promise<Map<string, Ascenso>> {
  const resultado = new Map<string, Ascenso>();
  if (!alumnos.length) return resultado;

  const elementos = await todasLasFilas<ElementoCinta>((desde, hasta) =>
    client
      .from("cinta_elemento")
      .select("id, cinta, nombre")
      .eq("escuela_id", escuelaId)
      .order("orden")
      .order("id")
      .range(desde, hasta)
  );

  const fechas = new Map<string, string | null>();
  const marcas = new Map<string, Set<string>>();
  for (const ids of enLotes(alumnos.map((a) => a.id))) {
    const filasFecha = await todasLasFilas<{ id: string; fecha_cinta: string | null }>((desde, hasta) =>
      client
        .from("alumno")
        .select("id, fecha_cinta")
        .eq("escuela_id", escuelaId)
        .in("id", ids)
        .order("id")
        .range(desde, hasta)
    );
    for (const f of filasFecha) fechas.set(f.id, f.fecha_cinta);

    const filasMarca = await todasLasFilas<{ alumno_id: string; elemento_id: string }>((desde, hasta) =>
      client
        .from("alumno_elemento")
        .select("alumno_id, elemento_id")
        .eq("escuela_id", escuelaId)
        .in("alumno_id", ids)
        .order("id")
        .range(desde, hasta)
    );
    for (const m of filasMarca) {
      const suyas = marcas.get(m.alumno_id) ?? new Set<string>();
      suyas.add(m.elemento_id);
      marcas.set(m.alumno_id, suyas);
    }
  }

  for (const a of alumnos) {
    resultado.set(
      a.id,
      evaluarAscenso({
        nivel: a.nivel_cinta,
        fechaCinta: fechas.get(a.id) ?? null,
        elementos,
        cumplidos: marcas.get(a.id) ?? new Set(),
        hoy,
      })
    );
  }
  return resultado;
}
