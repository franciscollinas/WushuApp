import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { debeAplicarCinta, type EvaluacionCinta } from "@/lib/ascenso";
import { supabase } from "@/lib/supabase";
import { getEscuelaId } from "@/lib/tenant";
import { cambiaCinta, guardarFechaCinta } from "../fecha-cinta";
import { staffProcedure, adminProcedure, router } from "../trpc";
import type { EvaluacionConAlumno, EvaluacionRow } from "@/types/supabase";

const criterioInput = z.object({
  nombre: z.string().min(1),
  nota: z.number().min(1).max(5),
});

const evaluacionInput = z.object({
  alumno_id: z.string(),
  fecha: z.string(),
  tipo: z.string().min(1),
  tecnica_json: z.array(criterioInput).default([]),
  fisico_json: z.array(criterioInput).default([]),
  actitud_json: z.array(criterioInput).default([]),
  resultado: z.enum(["apto", "no_apto"]),
  nueva_cinta: z.string().nullable().optional(),
  observaciones: z.string().nullable().optional(),
});

// Lanza NOT_FOUND si el alumno no es de la escuela.
async function alumnoDeEscuela(escuelaId: string, alumnoId: string) {
  const { data, error } = await supabase
    .from("alumno")
    .select("id, nivel_cinta")
    .eq("escuela_id", escuelaId)
    .eq("id", alumnoId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new TRPCError({ code: "NOT_FOUND", message: "Alumno no encontrado." });
  return data as { id: string; nivel_cinta: string | null };
}

async function aplicarNuevaCinta(
  escuelaId: string,
  id: string,
  evaluacion: EvaluacionCinta,
  anterior: EvaluacionCinta | null,
  nivelActual: string | null
) {
  const { alumno_id, nueva_cinta, fecha } = evaluacion;
  if (evaluacion.resultado !== "apto" || !nueva_cinta) return;

  const posterior = await supabase
    .from("evaluacion")
    .select("id")
    .eq("escuela_id", escuelaId)
    .eq("alumno_id", alumno_id)
    .eq("resultado", "apto")
    .neq("nueva_cinta", "") // también descarta las nulas
    .neq("id", id)
    .gt("fecha", fecha)
    .limit(1);
  // La evaluación ya está guardada: sin poder comprobarlo, no se toca la cinta.
  if (posterior.error) {
    console.error("no se pudo comprobar evaluaciones posteriores", posterior.error.message);
    return;
  }

  // fecha_cinta se pide aparte: si falta la migración 012, queda en null.
  const actual = await supabase
    .from("alumno")
    .select("fecha_cinta")
    .eq("escuela_id", escuelaId)
    .eq("id", alumno_id)
    .maybeSingle();

  const aplica = debeAplicarCinta({
    evaluacion,
    anterior,
    hayAptaPosterior: posterior.data.length > 0,
    nivelActual,
    fechaCinta: actual.data?.fecha_cinta ?? null,
  });
  if (!aplica) return;

  const cambia = await cambiaCinta(supabase, escuelaId, alumno_id, nueva_cinta);
  await supabase
    .from("alumno")
    .update({ nivel_cinta: nueva_cinta })
    .eq("escuela_id", escuelaId)
    .eq("id", alumno_id);
  // Corregir el texto de la misma cinta no pisa la fecha.
  if (cambia) await guardarFechaCinta(supabase, escuelaId, alumno_id, fecha);
}

export const evaluacionRouter = router({
  list: staffProcedure.query(async (): Promise<EvaluacionConAlumno[]> => {
    const escuelaId = await getEscuelaId();
    const { data, error } = await supabase
      .from("evaluacion")
      .select("*, alumno(*)")
      .eq("escuela_id", escuelaId)
      .order("fecha", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as EvaluacionConAlumno[];
  }),

  listByAlumno: staffProcedure
    .input(z.string())
    .query(async ({ input }): Promise<EvaluacionConAlumno[]> => {
      const escuelaId = await getEscuelaId();
      await alumnoDeEscuela(escuelaId, input);
      const { data, error } = await supabase
        .from("evaluacion")
        .select("*, alumno(*)")
        .eq("escuela_id", escuelaId)
        .eq("alumno_id", input)
        .order("fecha", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as EvaluacionConAlumno[];
    }),

  create: adminProcedure.input(evaluacionInput).mutation(async ({ input }): Promise<EvaluacionRow> => {
    const escuelaId = await getEscuelaId();
    const alumno = await alumnoDeEscuela(escuelaId, input.alumno_id);
    const { data, error } = await supabase
      .from("evaluacion")
      .insert({ ...input, escuela_id: escuelaId })
      .select()
      .single();
    if (error) throw new Error(error.message);

    await aplicarNuevaCinta(escuelaId, data.id, input, null, alumno.nivel_cinta);

    return data as EvaluacionRow;
  }),

  update: adminProcedure
    .input(evaluacionInput.extend({ id: z.string() }))
    .mutation(async ({ input }): Promise<EvaluacionRow> => {
      const escuelaId = await getEscuelaId();
      const { id, ...rest } = input;
      const anterior = await supabase
        .from("evaluacion")
        .select("alumno_id, fecha, resultado, nueva_cinta")
        .eq("escuela_id", escuelaId)
        .eq("id", id)
        .maybeSingle();
      if (anterior.error) throw new Error(anterior.error.message);
      if (!anterior.data) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Evaluación no encontrada." });
      }
      const alumno = await alumnoDeEscuela(escuelaId, rest.alumno_id);
      const { data, error } = await supabase
        .from("evaluacion")
        .update(rest)
        .eq("escuela_id", escuelaId)
        .eq("id", id)
        .select()
        .single();
      if (error) throw new Error(error.message);

      await aplicarNuevaCinta(escuelaId, id, rest, anterior.data, alumno.nivel_cinta);

      return data as EvaluacionRow;
    }),

  delete: adminProcedure.input(z.string()).mutation(async ({ input }) => {
    const escuelaId = await getEscuelaId();
    const { data, error } = await supabase
      .from("evaluacion")
      .delete()
      .eq("escuela_id", escuelaId)
      .eq("id", input)
      .select("id");
    if (error) throw new Error(error.message);
    if (!data.length) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Evaluación no encontrada." });
    }
    return { success: true };
  }),
});