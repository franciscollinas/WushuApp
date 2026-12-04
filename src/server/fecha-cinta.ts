import type { SupabaseClient } from "@supabase/supabase-js";
import { cintaCanonica } from "@/lib/cinta";

// Se llama ANTES de cambiar nivel_cinta. Si no se puede leer la cinta anterior
// devuelve false, para no pisar una fecha sin saber si la cinta cambia.
export async function cambiaCinta(
  client: SupabaseClient,
  escuelaId: string,
  alumnoId: string,
  nueva: string
): Promise<boolean> {
  const { data, error } = await client
    .from("alumno")
    .select("nivel_cinta")
    .eq("escuela_id", escuelaId)
    .eq("id", alumnoId)
    .maybeSingle();
  if (error || !data) return false;
  return cintaCanonica(data.nivel_cinta) !== cintaCanonica(nueva);
}

// Va en un update aparte: si falta la migración 012, el cambio de cinta no se pierde.
export async function guardarFechaCinta(
  client: SupabaseClient,
  escuelaId: string,
  alumnoId: string,
  fecha: string | null
): Promise<void> {
  try {
    const { error } = await client
      .from("alumno")
      .update({ fecha_cinta: fecha })
      .eq("escuela_id", escuelaId)
      .eq("id", alumnoId);
    if (error) console.error("no se pudo guardar fecha_cinta", error.message);
  } catch (e) {
    console.error("no se pudo guardar fecha_cinta", e);
  }
}
