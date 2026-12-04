import { z } from "zod";
import { supabase } from "@/lib/supabase";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { diaSemana, diasDeGrupo } from "@/lib/horario";
import { hoyColombia } from "@/lib/padres";
import { alumnoAlDia, mesesDesde, MES_INICIO_APP } from "@/lib/pagos";
import { enLotes, todasLasFilas } from "../paginar";
import { adminProcedure, router } from "../trpc";
import type { AlumnoRow, GrupoRow, PagoRow, SesionRow } from "@/types/supabase";

const TAM_LOTE_RPC = 20;
const MAX_EN_RIESGO = 10;
const FALTAS_RIESGO = 3;
const MS_DIA = 86_400_000;

type AlumnoInicio = Pick<
  AlumnoRow,
  "id" | "nombre" | "grupo_id" | "padre_telefono" | "acceso_manual" | "modalidad_pago" | "fecha_ingreso" | "created_at"
>;
type SesionInicio = Pick<SesionRow, "id" | "grupo_id" | "fecha">;
type AsistenciaInicio = { sesion_id: string; alumno_id: string; presente: boolean };
type AbonoInicio = { monto: number; fecha_pago: string };
type PendienteInicio = Pick<PagoRow, "alumno_id" | "mes" | "monto" | "monto_pagado" | "fecha_vencimiento">;
type CobroInicio = {
  id: string;
  monto: number;
  fecha_pago: string;
  created_at: string;
  pago: { alumno: { nombre: string } | null } | null;
};

// `mes` (YYYY-MM) desplazado `n` meses.
function sumarMeses(mes: string, n: number): string {
  const [y, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

async function asistenciaDelMes(escuelaId: string, mes: string) {
  const sesiones = await todasLasFilas<SesionInicio>((desde, hasta) =>
    supabase
      .from("sesion")
      .select("id, grupo_id, fecha")
      .eq("escuela_id", escuelaId)
      .gte("fecha", `${mes}-01`)
      .lt("fecha", `${sumarMeses(mes, 1)}-01`)
      .order("id")
      .range(desde, hasta)
  );

  const asistencias: AsistenciaInicio[] = [];
  for (const ids of enLotes(sesiones.map((s) => s.id))) {
    asistencias.push(
      ...(await todasLasFilas<AsistenciaInicio>((desde, hasta) =>
        supabase
          .from("asistencia")
          .select("sesion_id, alumno_id, presente")
          .eq("escuela_id", escuelaId)
          .in("sesion_id", ids)
          .order("id")
          .range(desde, hasta)
      ))
    );
  }
  return { sesiones, asistencias };
}

// null = no se pudo consultar; ese alumno no cuenta en el porcentaje.
async function estadosAlDia(alumnoIds: string[]): Promise<Map<string, boolean | null>> {
  const estados = new Map<string, boolean | null>();
  if (!alumnoIds.length) return estados;
  const admin = supabaseAdmin();
  for (let i = 0; i < alumnoIds.length; i += TAM_LOTE_RPC) {
    await Promise.all(
      alumnoIds.slice(i, i + TAM_LOTE_RPC).map(async (id) => {
        estados.set(id, await alumnoAlDia(admin, id).catch(() => null));
      })
    );
  }
  return estados;
}

export const dashboardRouter = router({
  estadisticas: adminProcedure
    .input(z.object({ mes: z.string() }))
    .query(async ({ ctx, input }) => {
      const escuelaId = ctx.usuario.escuela_id;
      const [año, m] = input.mes.split("-").map(Number);
      const ultimoDia = new Date(año, m, 0).getDate();
      const inicio = `${input.mes}-01`;
      const fin = `${input.mes}-${String(ultimoDia).padStart(2, "0")}`;

      const [{ data: alumnos, error: alErr }, { data: pagos, error: pErr }, { data: sesiones, error: sErr }] =
        await Promise.all([
          supabase.from("alumno").select("*").eq("escuela_id", escuelaId),
          supabase.from("pago").select("*").eq("escuela_id", escuelaId).eq("mes", input.mes),
          supabase
            .from("sesion")
            .select("*")
            .eq("escuela_id", escuelaId)
            .gte("fecha", inicio)
            .lte("fecha", fin),
        ]);

      if (alErr) throw new Error(alErr.message);
      if (pErr) throw new Error(pErr.message);
      if (sErr) throw new Error(sErr.message);

      const activos = ((alumnos ?? []) as AlumnoRow[]).filter((a) => a.estado === "activo");
      const pagosList = (pagos ?? []) as PagoRow[];
      const ingresos = pagosList
        .reduce((sum, p) => sum + Number(p.monto_pagado ?? 0), 0);
      const pendientes = pagosList.filter((p) => p.estado !== "pagado").length;

      let porcentajeAsistencia = 0;
      const sesionIds = ((sesiones ?? []) as SesionRow[]).map((s) => s.id);
      if (sesionIds.length) {
        const { data: asistencias, error: aErr } = await supabase
          .from("asistencia")
          .select("presente")
          .eq("escuela_id", escuelaId)
          .in("sesion_id", sesionIds);
        if (!aErr && asistencias?.length) {
          const presentes = (asistencias as { presente: boolean }[]).filter((a) => a.presente).length;
          porcentajeAsistencia = Math.round((presentes / asistencias.length) * 100);
        }
      }

      return {
        alumnosActivos: activos.length,
        ingresosMes: ingresos,
        pagosPendientes: pendientes,
        asistenciaPromedio: porcentajeAsistencia,
      };
    }),

  inicio: adminProcedure.query(async ({ ctx }) => {
    const escuelaId = ctx.usuario.escuela_id;
    const hoy = hoyColombia();
    const mesActual = hoy.slice(0, 7);
    const meses = Array.from({ length: 6 }, (_, i) => sumarMeses(mesActual, i - 5));
    const desdeIngresos = meses[0] > MES_INICIO_APP ? meses[0] : MES_INICIO_APP;

    const [alumnos, grupos, { sesiones, asistencias }, abonos, pendientes, pagadosMes, cobros] = await Promise.all([
      todasLasFilas<AlumnoInicio>((desde, hasta) =>
        supabase
          .from("alumno")
          .select("id, nombre, grupo_id, padre_telefono, acceso_manual, modalidad_pago, fecha_ingreso, created_at")
          .eq("escuela_id", escuelaId)
          .eq("estado", "activo")
          .order("id")
          .range(desde, hasta)
      ),
      todasLasFilas<GrupoRow>((desde, hasta) =>
        supabase.from("grupo").select("*").eq("escuela_id", escuelaId).order("id").range(desde, hasta)
      ),
      asistenciaDelMes(escuelaId, mesActual),
      todasLasFilas<AbonoInicio>((desde, hasta) =>
        supabase
          .from("pago_abono")
          .select("monto, fecha_pago")
          .eq("escuela_id", escuelaId)
          .gte("fecha_pago", `${desdeIngresos}-01`)
          .lt("fecha_pago", `${sumarMeses(mesActual, 1)}-01`)
          .order("id")
          .range(desde, hasta)
      ),
      todasLasFilas<PendienteInicio>((desde, hasta) =>
        supabase
          .from("pago")
          .select("alumno_id, mes, monto, monto_pagado, fecha_vencimiento")
          .eq("escuela_id", escuelaId)
          .neq("estado", "pagado")
          .gte("mes", MES_INICIO_APP)
          .lte("mes", mesActual)
          .order("id")
          .range(desde, hasta)
      ),
      todasLasFilas<Pick<PagoRow, "alumno_id">>((desde, hasta) =>
        supabase
          .from("pago")
          .select("alumno_id")
          .eq("escuela_id", escuelaId)
          .eq("mes", mesActual)
          .eq("estado", "pagado")
          .order("id")
          .range(desde, hasta)
      ),
      supabase
        .from("pago_abono")
        .select("id, monto, fecha_pago, created_at, pago(alumno(nombre))")
        .eq("escuela_id", escuelaId)
        .order("fecha_pago", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(8),
    ]);
    if (cobros.error) throw new Error(cobros.error.message);

    const alDia = await estadosAlDia(alumnos.map((a) => a.id));

    // Ingresos por mes: null antes de que existiera la app.
    const mesesConApp = new Set(mesesDesde(MES_INICIO_APP, mesActual));
    const ingresosPorMes = new Map<string, number>();
    for (const a of abonos) {
      const mes = a.fecha_pago.slice(0, 7);
      ingresosPorMes.set(mes, (ingresosPorMes.get(mes) ?? 0) + Number(a.monto));
    }
    const ingresos6m = meses.map((mes) => ({
      mes,
      total: mesesConApp.has(mes) ? (ingresosPorMes.get(mes) ?? 0) : null,
    }));

    // Clases y asistencia de hoy.
    const sesionesHoy = sesiones.filter((s) => s.fecha === hoy);
    const idsSesionesHoy = new Set(sesionesHoy.map((s) => s.id));
    const asistenciasHoy = asistencias.filter((a) => idsSesionesHoy.has(a.sesion_id));
    const presentesHoy = asistenciasHoy.filter((a) => a.presente);
    const diaHoy = diaSemana(hoy);

    const clasesHoy = grupos
      .flatMap((g) => {
        const idsSesion = new Set(sesionesHoy.filter((s) => s.grupo_id === g.id).map((s) => s.id));
        if (!idsSesion.size && !diasDeGrupo(g.dias).has(diaHoy)) return [];
        return [
          {
            grupoId: g.id,
            nombre: g.nombre,
            horaInicio: g.hora_inicio,
            horaFin: g.hora_fin,
            entrenador: g.entrenador,
            inscritos: alumnos.filter((a) => a.grupo_id === g.id).length,
            presentes: idsSesion.size ? presentesHoy.filter((a) => idsSesion.has(a.sesion_id)).length : null,
          },
        ];
      })
      .sort((a, b) => String(a.horaInicio).localeCompare(String(b.horaInicio)));

    // Alumnos en riesgo.
    const faltas = new Map<string, number>();
    for (const a of asistencias) {
      if (!a.presente) faltas.set(a.alumno_id, (faltas.get(a.alumno_id) ?? 0) + 1);
    }
    const pendientesPorAlumno = new Map<string, PendienteInicio[]>();
    for (const p of pendientes) {
      const lista = pendientesPorAlumno.get(p.alumno_id);
      if (lista) lista.push(p);
      else pendientesPorAlumno.set(p.alumno_id, [p]);
    }

    const riesgo = alumnos
      .filter((a) => (faltas.get(a.id) ?? 0) >= FALTAS_RIESGO || alDia.get(a.id) === false)
      .map((a) => {
        const suyos = pendientesPorAlumno.get(a.id) ?? [];
        const conSaldo = suyos.filter((p) => Number(p.monto) > Number(p.monto_pagado));
        const vencimiento = suyos
          .map((p) => p.fecha_vencimiento)
          .filter((f) => f < hoy)
          .sort()[0];
        return {
          alumnoId: a.id,
          nombre: a.nombre,
          telefono: a.padre_telefono,
          faltasMes: faltas.get(a.id) ?? 0,
          alDia: alDia.get(a.id) ?? null,
          suspendido: a.acceso_manual === "suspendido",
          saldo: suyos.reduce((s, p) => s + Number(p.monto) - Number(p.monto_pagado), 0),
          diasMora: vencimiento ? Math.round((Date.parse(hoy) - Date.parse(vencimiento)) / MS_DIA) : null,
          mesMasAntiguo: conSaldo.map((p) => p.mes).sort()[0] ?? null,
          mesesEnDeuda: new Set(conSaldo.map((p) => p.mes)).size,
        };
      })
      .sort((a, b) => (b.diasMora ?? -1) - (a.diasMora ?? -1) || b.faltasMes - a.faltasMes);

    // La cifra del inicio cuenta de nuevo desde el día 1: solo el cobro del mes actual
    // (sin periodo de gracia ni acceso manual). Antes de que existiera la app no aplica.
    const conPago = new Set(pagadosMes.map((p) => p.alumno_id));
    const aplicaPagos = mesActual >= MES_INICIO_APP;
    const pagaron = aplicaPagos
      ? alumnos.filter(
          (a) =>
            conPago.has(a.id) ||
            a.modalidad_pago === "becado" ||
            String(a.fecha_ingreso ?? a.created_at).slice(0, 7) > mesActual
        ).length
      : 0;
    const totalPagos = aplicaPagos ? alumnos.length : 0;

    return {
      hoy,
      cifras: {
        alumnosActivos: alumnos.length,
        ingresosMes: ingresosPorMes.get(mesActual) ?? 0,
        alDia: {
          n: pagaron,
          total: totalPagos,
          pct: totalPagos ? Math.round((pagaron / totalPagos) * 100) : null,
        },
        asistenciaHoy: {
          presentes: presentesHoy.length,
          total: asistenciasHoy.length,
          sesiones: sesionesHoy.length,
        },
      },
      clasesHoy,
      ingresos6m,
      enRiesgo: riesgo.slice(0, MAX_EN_RIESGO),
      totalEnRiesgo: riesgo.length,
      ultimosCobros: ((cobros.data ?? []) as unknown as CobroInicio[]).map((c) => ({
        id: c.id,
        alumnoNombre: c.pago?.alumno?.nombre ?? "—",
        monto: Number(c.monto),
        fechaPago: c.fecha_pago,
        creadoEn: c.created_at,
      })),
    };
  }),
});
