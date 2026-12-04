import { z } from "zod";
import { TRPCError } from "@trpc/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CINTAS, CINTAS_CON_ELEMENTOS, ETIQUETA_CINTA } from "@/lib/ascenso";
import { cintaCanonica, type CintaCanonica } from "@/lib/cinta";
import { hoyColombia } from "@/lib/padres";
import type { CintaElementoRow } from "@/types/supabase";
import { cargarAscensos } from "../ascenso-data";
import { todasLasFilas } from "../paginar";
import { adminProcedure, staffProcedure, router } from "../trpc";

const nombreElemento = z.string().trim().min(1, "Escribe el nombre").max(120);
const fechaNoFutura = z.iso
  .date("Fecha no válida")
  .refine((f) => f <= hoyColombia(), "La fecha no puede ser futura");

function fallar(error: { message: string; code?: string }): never {
  if (error.code === "23505") throw new TRPCError({ code: "CONFLICT", message: "Ya existe" });
  throw new Error(error.message);
}

async function buscarAlumno(client: SupabaseClient, escuelaId: string, alumnoId: string) {
  const { data, error } = await client
    .from("alumno")
    .select("id, nivel_cinta")
    .eq("escuela_id", escuelaId)
    .eq("id", alumnoId)
    .maybeSingle();
  if (error) fallar(error);
  if (!data) throw new TRPCError({ code: "NOT_FOUND", message: "Alumno no encontrado." });
  return data as { id: string; nivel_cinta: string };
}

async function ascensoDe(client: SupabaseClient, escuelaId: string, alumnoId: string) {
  const alumno = await buscarAlumno(client, escuelaId, alumnoId);
  const mapa = await cargarAscensos(client, escuelaId, [alumno], hoyColombia());
  return { alumno, ascenso: mapa.get(alumno.id)! };
}

export const ascensoRouter = router({
  elementos: staffProcedure.query(async ({ ctx }) =>
    todasLasFilas<CintaElementoRow>((desde, hasta) =>
      ctx.supabase
        .from("cinta_elemento")
        .select("*")
        .eq("escuela_id", ctx.usuario.escuela_id)
        .order("cinta")
        .order("orden")
        .order("id")
        .range(desde, hasta)
    )
  ),

  crearElemento: adminProcedure
    .input(z.object({ cinta: z.enum(CINTAS_CON_ELEMENTOS), nombre: nombreElemento }))
    .mutation(async ({ ctx, input }) => {
      const escuelaId = ctx.usuario.escuela_id;
      const { data: ultimo, error: errOrden } = await ctx.supabase
        .from("cinta_elemento")
        .select("orden")
        .eq("escuela_id", escuelaId)
        .eq("cinta", input.cinta)
        .order("orden", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (errOrden) fallar(errOrden);
      const { error } = await ctx.supabase.from("cinta_elemento").insert({
        escuela_id: escuelaId,
        cinta: input.cinta,
        nombre: input.nombre,
        orden: Number(ultimo?.orden ?? 0) + 1,
      });
      if (error) fallar(error);
      return { success: true };
    }),

  editarElemento: adminProcedure
    .input(z.object({ id: z.string(), nombre: nombreElemento }))
    .mutation(async ({ ctx, input }) => {
      const { error } = await ctx.supabase
        .from("cinta_elemento")
        .update({ nombre: input.nombre })
        .eq("escuela_id", ctx.usuario.escuela_id)
        .eq("id", input.id);
      if (error) fallar(error);
      return { success: true };
    }),

  eliminarElemento: adminProcedure.input(z.object({ id: z.string() })).mutation(async ({ ctx, input }) => {
    const { error } = await ctx.supabase
      .from("cinta_elemento")
      .delete()
      .eq("escuela_id", ctx.usuario.escuela_id)
      .eq("id", input.id);
    if (error) fallar(error);
    return { success: true };
  }),

  deAlumno: staffProcedure.input(z.object({ alumnoId: z.string() })).query(async ({ ctx, input }) => {
    const { ascenso } = await ascensoDe(ctx.supabase, ctx.usuario.escuela_id, input.alumnoId);
    return ascenso;
  }),

  marcar: staffProcedure
    .input(z.object({ alumnoId: z.string(), elementoId: z.string(), cumplido: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const escuelaId = ctx.usuario.escuela_id;
      const alumno = await buscarAlumno(ctx.supabase, escuelaId, input.alumnoId);
      const { data: elemento, error: errEl } = await ctx.supabase
        .from("cinta_elemento")
        .select("cinta")
        .eq("escuela_id", escuelaId)
        .eq("id", input.elementoId)
        .maybeSingle();
      if (errEl) fallar(errEl);
      if (!elemento) throw new TRPCError({ code: "NOT_FOUND", message: "Elemento no encontrado." });
      if (elemento.cinta !== cintaCanonica(alumno.nivel_cinta)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "El elemento no es de la cinta actual del alumno." });
      }

      const { error } = input.cumplido
        ? await ctx.supabase.from("alumno_elemento").upsert(
            {
              escuela_id: escuelaId,
              alumno_id: input.alumnoId,
              elemento_id: input.elementoId,
              marcado_por: ctx.usuario.id,
              fecha: hoyColombia(),
            },
            { onConflict: "alumno_id,elemento_id" }
          )
        : await ctx.supabase
            .from("alumno_elemento")
            .delete()
            .eq("escuela_id", escuelaId)
            .eq("alumno_id", input.alumnoId)
            .eq("elemento_id", input.elementoId);
      if (error) fallar(error);
      return { success: true };
    }),

  registrarFechaCinta: adminProcedure
    .input(z.object({ alumnoId: z.string(), fecha: fechaNoFutura }))
    .mutation(async ({ ctx, input }) => {
      const { data, error } = await ctx.supabase
        .from("alumno")
        .update({ fecha_cinta: input.fecha })
        .eq("escuela_id", ctx.usuario.escuela_id)
        .eq("id", input.alumnoId)
        .select("id");
      if (error) fallar(error);
      if (!data?.length) throw new TRPCError({ code: "NOT_FOUND", message: "Alumno no encontrado." });
      return { success: true };
    }),

  confirmarAscenso: adminProcedure
    .input(z.object({ alumnoId: z.string(), cintaActual: z.enum(CINTAS), fecha: fechaNoFutura.optional() }))
    .mutation(async ({ ctx, input }) => {
      const escuelaId = ctx.usuario.escuela_id;
      const { alumno, ascenso } = await ascensoDe(ctx.supabase, escuelaId, input.alumnoId);
      if (ascenso.tipo !== "camino" || ascenso.cinta !== input.cintaActual || !ascenso.listo) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "El alumno no está listo para ascender." });
      }
      // La guarda sobre el texto leído evita ascender dos veces.
      const { data, error } = await ctx.supabase
        .from("alumno")
        .update({ nivel_cinta: ETIQUETA_CINTA[ascenso.siguiente], fecha_cinta: input.fecha ?? hoyColombia() })
        .eq("escuela_id", escuelaId)
        .eq("id", alumno.id)
        .eq("nivel_cinta", alumno.nivel_cinta)
        .select("id");
      if (error) fallar(error);
      if (!data?.length) {
        throw new TRPCError({ code: "CONFLICT", message: "La cinta del alumno cambió. Vuelve a cargar." });
      }
      return { success: true };
    }),

  listos: adminProcedure.query(async ({ ctx }) => {
    const escuelaId = ctx.usuario.escuela_id;
    const alumnos = await todasLasFilas<{ id: string; nombre: string; nivel_cinta: string }>((desde, hasta) =>
      ctx.supabase
        .from("alumno")
        .select("id, nombre, nivel_cinta")
        .eq("escuela_id", escuelaId)
        .eq("estado", "activo")
        .order("id")
        .range(desde, hasta)
    );
    const ascensos = await cargarAscensos(ctx.supabase, escuelaId, alumnos, hoyColombia());

    const listos: {
      alumnoId: string;
      nombre: string;
      cinta: CintaCanonica;
      siguiente: CintaCanonica;
      habilitadoDesde: string;
    }[] = [];
    const sinElementos = new Set<CintaCanonica>();
    let sinFecha = 0;
    for (const a of alumnos) {
      const s = ascensos.get(a.id);
      if (s?.tipo !== "camino") continue;
      if (!s.fechaCinta) sinFecha += 1;
      if (s.sinElementos) sinElementos.add(s.cinta);
      if (s.listo && s.habilitadoDesde) {
        listos.push({
          alumnoId: a.id,
          nombre: a.nombre,
          cinta: s.cinta,
          siguiente: s.siguiente,
          habilitadoDesde: s.habilitadoDesde,
        });
      }
    }
    listos.sort((a, b) => a.habilitadoDesde.localeCompare(b.habilitadoDesde) || a.nombre.localeCompare(b.nombre));
    return { listos, sinFecha, cintasSinElementos: CINTAS.filter((c) => sinElementos.has(c)) };
  }),
});
