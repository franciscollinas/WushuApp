import { TRPCError } from "@trpc/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { hoyColombia } from "@/lib/padres";
import { alumnoAlDia, mesesDe, mesesDesde, MES_INICIO_APP } from "@/lib/pagos";
import { mismaCinta } from "@/lib/cinta";
import { insignias } from "@/lib/xp";
import type { Ascenso } from "@/lib/ascenso";
import { cargarAscensos } from "../ascenso-data";
import { cargarRanking, type FilaRanking } from "../xp-data";
import { protectedProcedure, router } from "../trpc";

// Portal del padre. Usa service-role porque el RLS ya no deja leer nada de un
// hijo que no está al día (bloqueo del día 5); aquí la propiedad del hijo y el
// bloqueo se verifican explícitamente antes de devolver datos.
export const portalRouter = router({
  mi: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.usuario.rol !== "padre") {
      throw new TRPCError({ code: "FORBIDDEN", message: "Esta sección es solo para padres." });
    }
    const escuelaId = ctx.usuario.escuela_id;
    const admin = supabaseAdmin();

    const { data: vinculos, error: errVinc } = await admin
      .from("alumno_padre")
      .select("alumno_id")
      .eq("escuela_id", escuelaId)
      .eq("usuario_id", ctx.user.id);
    if (errVinc) throw new Error(errVinc.message);
    const ids = (vinculos ?? []).map((v) => v.alumno_id as string);
    if (ids.length === 0) return [];

    const [{ data: escuela }, { data: alumnos, error: errAl }, { data: pagos }] = await Promise.all([
      admin.from("escuela").select("mensualidad_monto").eq("id", escuelaId).maybeSingle(),
      admin
        .from("alumno")
        .select(
          "id, nombre, foto_url, fecha_nacimiento, categoria, nivel_cinta, estado, fecha_ingreso, created_at, modalidad_pago, acceso_manual, grupo(*)"
        )
        .eq("escuela_id", escuelaId)
        .in("id", ids),
      admin
        .from("pago")
        .select("*")
        .eq("escuela_id", escuelaId)
        .in("alumno_id", ids)
        .order("fecha_vencimiento", { ascending: false }),
    ]);
    if (errAl) throw new Error(errAl.message);

    const pagoIds = (pagos ?? []).map((p) => p.id as string);
    const { data: abonosRows } = pagoIds.length
      ? await admin
          .from("pago_abono")
          .select("id, pago_id, monto, fecha_pago, comprobante_numero")
          .in("pago_id", pagoIds)
          .order("fecha_pago", { ascending: false })
      : { data: [] as { id: string; pago_id: string; monto: number; fecha_pago: string; comprobante_numero: number | null }[] };

    const montoMensualidad = Number(escuela?.mensualidad_monto ?? 0);
    const hoy = hoyColombia();
    const { mesActual, mesReferencia } = mesesDe(hoy);
    const mesesDisponibles = mesesDesde(MES_INICIO_APP, mesActual);

    // Próximos eventos del club (exámenes, torneos, seminarios…), iguales para todos.
    const { data: eventosRows } = await admin
      .from("evento")
      .select("id, nombre, fecha, tipo, lugar, descripcion")
      .eq("escuela_id", escuelaId)
      .gte("fecha", hoy)
      .order("fecha", { ascending: true })
      .limit(8);
    const eventos = (eventosRows ?? []) as {
      id: string;
      nombre: string;
      fecha: string;
      tipo: string;
      lugar: string | null;
      descripcion: string | null;
    }[];

    const fichas = [];
    let ranking: FilaRanking[] | null = null;
    for (const al of alumnos ?? []) {
      const susPagos = (pagos ?? [])
        .filter((p) => p.alumno_id === al.id && String(p.mes) >= MES_INICIO_APP)
        .map((p) => ({
          ...p,
          abonos: (abonosRows ?? []).filter((a) => a.pago_id === p.id),
        }));
      const ingreso = String(al.fecha_ingreso ?? al.created_at).slice(0, 10);
      const alDia = await alumnoAlDia(admin, al.id as string);
      const grupoAl = (Array.isArray(al.grupo) ? al.grupo[0] : al.grupo) as { dia_limite_pago?: number } | null;
      const limite = Number(grupoAl?.dia_limite_pago ?? 5);
      const modalidad = String(al.modalidad_pago ?? "mensual");

      const base = {
        alumno: {
          id: al.id as string,
          nombre: al.nombre as string,
          foto_url: (al.foto_url ?? null) as string | null,
          fecha_nacimiento: al.fecha_nacimiento as string | null,
          categoria: al.categoria as string,
          nivel_cinta: al.nivel_cinta as string,
          estado: al.estado as string,
          grupo: (Array.isArray(al.grupo) ? al.grupo[0] : al.grupo) as {
            nombre: string;
            dias: string;
            hora_inicio: string;
            hora_fin: string;
          } | null,
        },
        mensualidad: { monto: montoMensualidad, mes: mesReferencia, mesActual, mesesDisponibles },
        modalidad,
      };

      // Bloqueado: no se devuelve nada del hijo salvo lo mínimo para el aviso.
      if (!alDia) {
        fichas.push({
          ...base,
          bloqueado: true as const,
          razon: (al.acceso_manual === "suspendido" ? "club" : "pago") as "club" | "pago",
          pagos: [],
          deudas: [],
          asistencia: { totalSesiones: 0, totalPresente: 0, porcentajeAsistencia: 0, recientes: [] },
          evaluaciones: [],
          eventos: [],
          ejercicios: [],
          xp: null,
          ascenso: null,
          recordatorio: null,
        });
        continue;
      }

      const [{ data: deudas }, { data: asistencias }, { data: evaluaciones }, { data: ejercicios }] =
        await Promise.all([
          admin
            .from("deuda_alumno")
            .select("*, deuda(*)")
            .eq("escuela_id", escuelaId)
            .eq("alumno_id", al.id)
            .order("created_at", { ascending: false }),
          admin
            .from("asistencia")
            .select("presente, sesion(fecha, tema)")
            .eq("escuela_id", escuelaId)
            .eq("alumno_id", al.id),
          admin
            .from("evaluacion")
            .select("id, fecha, tipo, resultado, nueva_cinta, observaciones")
            .eq("escuela_id", escuelaId)
            .eq("alumno_id", al.id)
            .order("fecha", { ascending: false })
            .limit(10),
          admin
            .from("ejercicio")
            .select("id, nombre, categoria, dificultad, descripcion, duracion, nivel_cinta, media_url")
            .eq("escuela_id", escuelaId)
            .order("nombre")
            .limit(200),
        ]);

      const filas = (asistencias ?? []).map((a) => {
        const s = Array.isArray(a.sesion) ? a.sesion[0] : a.sesion;
        return {
          presente: a.presente as boolean,
          fecha: (s?.fecha ?? "") as string,
          tema: (s?.tema ?? "") as string,
        };
      });
      const totalPresente = filas.filter((f) => f.presente).length;
      const recientes = [...filas].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 10);

      // Ejercicios de su cinta (o generales, sin cinta asignada), con foto o descripción.
      const susEjercicios = (ejercicios ?? []).filter(
        (e) =>
          (!e.nivel_cinta || mismaCinta(e.nivel_cinta, al.nivel_cinta)) &&
          (e.media_url || e.descripcion)
      );

      // Recordatorio: lo que falta de la mensualidad del mes en curso (desde el día 1).
      // Los becados no deben nada.
      const pagoMes = susPagos.find((p) => p.mes === mesActual);
      const montoMes = Number(pagoMes?.monto ?? montoMensualidad);
      const saldoMes = Math.max(0, montoMes - Number(pagoMes?.monto_pagado ?? 0));
      const debeMesActual =
        modalidad !== "becado" &&
        ingreso.slice(0, 7) <= mesActual &&
        pagoMes?.estado !== "pagado" &&
        montoMes > 0;

      // Camino de ascenso: si falla (p. ej. sin migrar) el portal igual debe cargar.
      let ascenso: Ascenso | null = null;
      try {
        const mapa = await cargarAscensos(
          admin,
          escuelaId,
          [{ id: al.id as string, nivel_cinta: al.nivel_cinta as string }],
          hoy
        );
        ascenso = mapa.get(al.id as string) ?? null;
      } catch (e) {
        console.error("portal: no se pudo cargar el camino de ascenso", e);
      }

      // Puntos XP: resumen propio + ranking (nombres cortos, sin datos personales).
      // Si los puntos fallan (p. ej. tabla sin migrar) el portal igual debe cargar.
      let xp = null;
      try {
        ranking = ranking ?? (await cargarRanking(escuelaId));
        const mio = ranking.find((r) => r.alumno_id === al.id);
        if (mio) {
          const { data: movs } = await admin
            .from("xp_movimiento")
            .select("id, puntos, motivo, fecha")
            .eq("escuela_id", escuelaId)
            .eq("alumno_id", al.id)
            .order("created_at", { ascending: false })
            .limit(5);
          // Estrellas: cada reconocimiento del club con puntos positivos.
          const {
            data: estrellas,
            count: totalEstrellas,
            error: errEstrellas,
          } = await admin
            .from("xp_movimiento")
            .select("motivo, fecha", { count: "exact" })
            .eq("escuela_id", escuelaId)
            .eq("alumno_id", al.id)
            .gt("puntos", 0)
            .order("created_at", { ascending: false })
            .limit(4);
          if (errEstrellas) throw new Error(errEstrellas.message);
          const top = ranking.slice(0, 5);
          const lista = top.some((r) => r.alumno_id === mio.alumno_id) ? top : [...top, mio];
          xp = {
            total: mio.total,
            nivel: mio.nivel,
            xpEnNivel: mio.xpEnNivel,
            xpParaSiguiente: mio.xpParaSiguiente,
            asistidas: mio.asistidas,
            rachaActual: mio.rachaActual,
            mejorRacha: mio.mejorRacha,
            posicion: mio.posicion,
            totalAlumnos: ranking.length,
            insignias: insignias(mio),
            estrellas: {
              total: totalEstrellas ?? 0,
              motivos: (estrellas ?? []) as { motivo: string; fecha: string }[],
            },
            movimientos: (movs ?? []) as { id: string; puntos: number; motivo: string; fecha: string }[],
            ranking: lista.map((r) => ({
              posicion: r.posicion,
              nombre: r.nombreCorto,
              total: r.total,
              rachaActual: r.rachaActual,
              esYo: r.alumno_id === mio.alumno_id,
            })),
          };
        }
      } catch (e) {
        console.error("portal: no se pudieron cargar los puntos XP", e);
        xp = null;
      }

      fichas.push({
        ...base,
        bloqueado: false as const,
        razon: null,
        pagos: susPagos,
        deudas: deudas ?? [],
        asistencia: {
          totalSesiones: filas.length,
          totalPresente,
          porcentajeAsistencia: filas.length ? Math.round((totalPresente / filas.length) * 100) : 0,
          recientes,
        },
        evaluaciones: evaluaciones ?? [],
        eventos,
        ejercicios: susEjercicios,
        xp,
        ascenso,
        recordatorio: debeMesActual
          ? {
              mes: mesActual,
              monto: saldoMes,
              vence: `${mesActual}-${String(limite).padStart(2, "0")}`,
              cuotaSemanal: modalidad === "semanal" ? montoMes / 4 : null,
            }
          : null,
      });
    }

    return fichas;
  }),
});
