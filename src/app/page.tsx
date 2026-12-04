"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import type { inferRouterOutputs } from "@trpc/server";
import { trpc } from "@/lib/trpc";
import { horaCorta } from "@/lib/horario";
import { ETIQUETA_CINTA } from "@/lib/ascenso";
import { enlaceWhatsApp, textoFaltas, textoRecordatorio, textoSaldoAcumulado } from "@/lib/whatsapp-enlaces";
import type { AppRouter } from "@/server/index";

type Inicio = inferRouterOutputs<AppRouter>["dashboard"]["inicio"];
type EnRiesgo = Inicio["enRiesgo"][number];

const cop = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

function copCorto(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000).toLocaleString("es-CO")} mil`;
  return cop(n);
}

// Las fechas YYYY-MM-DD se formatean en UTC para que no se corran de día.
function formatearFecha(fecha: string, opciones: Intl.DateTimeFormatOptions) {
  return new Date(`${fecha}T00:00:00Z`).toLocaleDateString("es-CO", { ...opciones, timeZone: "UTC" });
}

const diaMes = (fecha: string) => formatearFecha(fecha, { day: "numeric", month: "short" });

function Bloque({
  titulo,
  detalle,
  className = "",
  children,
}: {
  titulo: string;
  detalle?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`min-w-0 bg-papel-claro p-5 ${className}`}>
      <h2 className="cifra text-2xl">{titulo}</h2>
      {detalle && <p className="text-sm text-suave">{detalle}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function ListosExamen() {
  const listos = trpc.ascenso.listos.useQuery(undefined, { retry: false });
  const data = listos.data;
  if (listos.isError) return <Vacio>No disponible.</Vacio>;
  if (!data) return <Vacio>—</Vacio>;
  return (
    <>
      {!data.listos.length ? (
        <Vacio>Nadie listo por ahora.</Vacio>
      ) : (
        <ul>
          {data.listos.map((a) => (
            <li key={a.alumnoId} className="flex flex-wrap items-center justify-between gap-2 border-t border-linea py-2.5">
              <Link href={`/alumnos/${a.alumnoId}`} className="font-semibold underline-offset-2 hover:underline">
                {a.nombre}
              </Link>
              <p className="text-sm text-suave">
                {ETIQUETA_CINTA[a.cinta]} a {ETIQUETA_CINTA[a.siguiente]}
              </p>
            </li>
          ))}
        </ul>
      )}
      <div className="border-t border-linea pt-3 text-sm">
        {data.sinFecha > 0 && <p>{data.sinFecha} sin fecha de cinta registrada.</p>}
        {data.cintasSinElementos.length > 0 && (
          <p>Cintas sin elementos: {data.cintasSinElementos.map((c) => ETIQUETA_CINTA[c]).join(", ")}.</p>
        )}
        <Link href="/ascensos" className="font-semibold text-mantis underline">
          Ir a Ascensos
        </Link>
      </div>
    </>
  );
}

function Vacio({ children }: { children: React.ReactNode }) {
  return <p className="py-4 text-sm text-suave">{children}</p>;
}

function ErrorCarga({ mensaje, onReintentar }: { mensaje: string; onReintentar: () => void }) {
  return (
    <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 border-l-[6px] border-falta bg-falta-claro p-4">
      <p className="text-sm">{mensaje}</p>
      <button type="button" className="btn-sesgo borde" onClick={onReintentar}>
        Reintentar
      </button>
    </div>
  );
}

function ClasesHoy({ clases }: { clases: Inicio["clasesHoy"] }) {
  if (!clases.length) return <Vacio>No hay clases programadas para hoy.</Vacio>;
  return (
    <ul>
      {clases.map((c) => (
        <li key={c.grupoId} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3 border-t border-linea py-3">
          <div>
            <p className="cifra whitespace-nowrap text-xl">{horaCorta(c.horaInicio)}</p>
            <p className="text-xs text-suave">a {horaCorta(c.horaFin)}</p>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <p className="font-semibold">{c.nombre}</p>
              <p className="text-sm text-suave">
                {c.presentes === null
                  ? `${c.inscritos} inscritos · por iniciar`
                  : `${c.presentes} de ${c.inscritos} presentes`}
              </p>
            </div>
            <p className="text-sm text-suave">{c.entrenador}</p>
            <div className="barra-sesgo mt-1.5" aria-hidden="true">
              <span
                style={{
                  width: `${c.presentes && c.inscritos ? Math.min(100, (c.presentes / c.inscritos) * 100) : 0}%`,
                }}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Ingresos({ meses, mesActual }: { meses: Inicio["ingresos6m"]; mesActual: string }) {
  const maximo = Math.max(1, ...meses.map((m) => m.total ?? 0));
  return (
    <ul className="flex h-56 items-stretch gap-2">
      {meses.map((m) => (
        <li key={m.mes} className="flex min-w-0 flex-1 flex-col justify-end text-center">
          {m.total === null ? (
            <span className="pb-1 text-xs text-suave">sin registro</span>
          ) : (
            <span className="text-xs font-semibold sm:text-sm" title={cop(m.total)}>
              {copCorto(m.total)}
            </span>
          )}
          <div className="flex h-40 items-end" aria-hidden="true">
            <div
              className={`w-full ${m.mes === mesActual ? "bg-amarillo" : "bg-mantis"}`}
              style={{ height: `${((m.total ?? 0) / maximo) * 100}%` }}
            />
          </div>
          <span className="text-sm text-suave">{formatearFecha(`${m.mes}-01`, { month: "short" })}</span>
        </li>
      ))}
    </ul>
  );
}

function motivo(a: EnRiesgo) {
  const partes: string[] = [];
  if (a.saldo > 0) partes.push(`Debe ${cop(a.saldo)}`);
  else if (a.suspendido) partes.push("Acceso suspendido");
  else if (a.alDia === false) partes.push("No está al día");
  if (a.faltasMes > 0) partes.push(`${a.faltasMes} ${a.faltasMes === 1 ? "falta" : "faltas"} este mes`);
  return partes.join(" · ");
}

// Cobro si hay saldo; si no, mensaje por inasistencia. Sin saldo ni faltas no hay texto.
function textoAviso(a: EnRiesgo) {
  if (a.saldo > 0 && a.mesesEnDeuda > 1) return textoSaldoAcumulado(a.nombre, a.saldo, a.mesesEnDeuda);
  if (a.saldo > 0 && a.mesMasAntiguo) return textoRecordatorio(a.nombre, a.saldo, a.mesMasAntiguo);
  if (a.faltasMes > 0) return textoFaltas(a.nombre, a.faltasMes);
  return null;
}

function Riesgo({ alumnos, total }: { alumnos: EnRiesgo[]; total: number }) {
  if (!alumnos.length) return <Vacio>Ningún alumno en riesgo.</Vacio>;
  return (
    <>
      <ul>
        {alumnos.map((a) => {
          const texto = textoAviso(a);
          return (
            <li key={a.alumnoId} className="flex flex-wrap items-center justify-between gap-2 border-t border-linea py-3">
              <div className="min-w-0">
                <p className="font-semibold">{a.nombre}</p>
                <p className="text-sm text-suave">{motivo(a)}</p>
                {a.diasMora !== null && (
                  <p className="text-sm font-semibold text-falta">
                    {a.diasMora} {a.diasMora === 1 ? "día" : "días"} en mora
                  </p>
                )}
              </div>
              {a.telefono && texto && (
                <a
                  href={enlaceWhatsApp(a.telefono, texto)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-sesgo borde text-sm"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" /> Avisar por WhatsApp
                </a>
              )}
            </li>
          );
        })}
      </ul>
      {total > alumnos.length && (
        <p className="border-t border-linea pt-3 text-sm">
          Se muestran {alumnos.length} de {total}.{" "}
          <Link href="/deudas" className="font-semibold text-mantis underline">
            Ver deudas
          </Link>
        </p>
      )}
    </>
  );
}

export default function InicioPage() {
  const inicio = trpc.dashboard.inicio.useQuery(undefined, { staleTime: 60_000 });
  const eventos = trpc.evento.proximos.useQuery();
  const data = inicio.data;
  const cifras = data?.cifras;

  const resumen = [
    { label: "Alumnos activos", valor: cifras ? String(cifras.alumnosActivos) : "—" },
    { label: "Ingresos del mes (COP)", valor: cifras ? cop(cifras.ingresosMes) : "—" },
    {
      label: data ? `Pagaron ${formatearFecha(data.hoy, { month: "long" })}` : "Pagaron este mes",
      valor: cifras && cifras.alDia.pct !== null ? `${cifras.alDia.pct} %` : "—",
      detalle: cifras?.alDia.total ? `${cifras.alDia.n} de ${cifras.alDia.total}` : undefined,
    },
    {
      label: "Asistencia de hoy",
      valor: cifras ? String(cifras.asistenciaHoy.presentes) : "—",
      detalle: cifras
        ? cifras.asistenciaHoy.sesiones
          ? `de ${cifras.asistenciaHoy.total} en lista`
          : "Sin sesiones abiertas"
        : undefined,
    },
  ];

  // Contenido de los bloques mientras no hay datos.
  const sinDatos = <Vacio>{inicio.isError ? "No disponible." : "—"}</Vacio>;

  return (
    <>
      <header className="mb-5">
        <h1 className="cifra text-4xl">Inicio del club</h1>
        <p className="text-sm text-suave first-letter:uppercase">
          {data
            ? formatearFecha(data.hoy, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
            : "—"}
        </p>
      </header>

      {inicio.isError && (
        <ErrorCarga mensaje="No se pudo cargar el resumen del club." onReintentar={() => inicio.refetch()} />
      )}

      <section aria-label="Resumen" className="mb-4 grid grid-cols-2 border-b-[5px] border-mantis bg-papel-claro xl:grid-cols-4">
        {resumen.map((r) => (
          <div key={r.label} className="min-w-0 border-b border-r border-linea p-4 xl:border-b-0">
            <p className="cifra break-words text-3xl text-hondo sm:text-[2.7rem]">{r.valor}</p>
            <p className="text-sm">{r.label}</p>
            {r.detalle && <p className="text-xs text-suave">{r.detalle}</p>}
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <Bloque titulo="Clases de hoy">{data ? <ClasesHoy clases={data.clasesHoy} /> : sinDatos}</Bloque>
          <Bloque titulo="Ingresos de los últimos 6 meses" detalle="Pesos colombianos">
            {data ? <Ingresos meses={data.ingresos6m} mesActual={data.hoy.slice(0, 7)} /> : sinDatos}
          </Bloque>
          <Bloque titulo="Listos para examen">
            <ListosExamen />
          </Bloque>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-4">
          <Bloque titulo="Alumnos en riesgo" className="border-l-[6px] border-amarillo">
            {data ? <Riesgo alumnos={data.enRiesgo} total={data.totalEnRiesgo} /> : sinDatos}
          </Bloque>

          <Bloque titulo="Últimos cobros">
            {!data ? (
              sinDatos
            ) : !data.ultimosCobros.length ? (
              <Vacio>Aún no hay cobros registrados.</Vacio>
            ) : (
              <ul>
                {data.ultimosCobros.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 border-t border-linea py-2.5">
                    <div className="min-w-0">
                      <p className="truncate">{c.alumnoNombre}</p>
                      <p className="text-xs text-suave">{diaMes(c.fechaPago)}</p>
                    </div>
                    <p className="whitespace-nowrap font-semibold">{cop(c.monto)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Bloque>

          <Bloque titulo="Próximos eventos">
            {eventos.isError ? (
              <ErrorCarga mensaje="No se pudieron cargar los eventos." onReintentar={() => eventos.refetch()} />
            ) : !eventos.data ? (
              <Vacio>—</Vacio>
            ) : !eventos.data.length ? (
              <Vacio>Sin eventos próximos.</Vacio>
            ) : (
              <ul>
                {eventos.data.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 border-t border-linea py-2.5">
                    <div className="min-w-0">
                      <p>{e.nombre}</p>
                      <p className="text-xs capitalize text-suave">{e.tipo}</p>
                    </div>
                    <p className="whitespace-nowrap font-semibold">{diaMes(e.fecha)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Bloque>
        </div>
      </div>
    </>
  );
}
