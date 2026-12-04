import { CheckCircle2, Circle } from "lucide-react";
import { CINTAS, ETIQUETA_CINTA, MESES_MINIMOS, type Ascenso } from "@/lib/ascenso";
import { temaCinta, type CintaCanonica } from "@/lib/cinta";

const fechaLarga = (fecha: string) =>
  new Date(`${fecha}T00:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });

function Muestra({ cinta, className = "w-10" }: { cinta: CintaCanonica; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-3 shrink-0 -skew-x-12 border border-tinta/40 ${className}`}
      style={{ backgroundColor: temaCinta(ETIQUETA_CINTA[cinta]).fondo }}
    />
  );
}

function Recorrido({ actual }: { actual: CintaCanonica }) {
  const posicion = CINTAS.indexOf(actual);
  return (
    <ul aria-label="Recorrido de cintas" className="mt-5 grid grid-cols-7 gap-0.5 text-center text-[11px] leading-tight">
      {CINTAS.map((c, i) => (
        <li
          key={c}
          aria-current={i === posicion ? "step" : undefined}
          className={`min-w-0 break-words border-2 py-2 ${
            i === posicion ? "border-hondo bg-papel font-semibold" : "border-transparent"
          }`}
        >
          <Muestra cinta={c} className="mx-auto mb-1.5 block w-4/5" />
          {ETIQUETA_CINTA[c]}
          <span className="block text-suave">{i < posicion ? "Ganada" : i === posicion ? "Actual" : "Falta"}</span>
        </li>
      ))}
    </ul>
  );
}

function Camino({ ascenso }: { ascenso: Extract<Ascenso, { tipo: "camino" }> }) {
  const { cinta, siguiente, fechaCinta, habilitadoDesde, meses, elementos, cumplidos, listo } = ascenso;
  return (
    <>
      <div
        role="status"
        className={`mb-4 px-4 py-3 ${listo ? "bg-amarillo" : "border-l-[6px] border-mantis bg-papel"}`}
      >
        <p className="cifra text-2xl">{listo ? "Listo para el examen" : "En camino"}</p>
        <p className="text-sm">
          {listo ? "Cumple la antigüedad y los elementos del ciclo." : "Aún faltan requisitos para presentar el examen."}
        </p>
      </div>

      <div className="flex flex-wrap justify-between gap-3 text-sm font-semibold">
        <span className="flex items-center gap-2">
          <Muestra cinta={cinta} /> Cinta {ETIQUETA_CINTA[cinta].toLowerCase()}
        </span>
        <span className="flex items-center gap-2">
          <Muestra cinta={siguiente} /> Cinta {ETIQUETA_CINTA[siguiente].toLowerCase()}
        </span>
      </div>

      <h3 className="cifra mt-5 text-xl">
        A. Antigüedad: {meses} de {MESES_MINIMOS} meses
      </h3>
      <div
        className="my-2 flex h-7 gap-1 px-1.5"
        role="progressbar"
        aria-label="Meses desde el último ascenso"
        aria-valuemin={0}
        aria-valuemax={MESES_MINIMOS}
        aria-valuenow={meses}
      >
        {Array.from({ length: MESES_MINIMOS }, (_, i) => (
          <span key={i} className={`flex-1 -skew-x-12 ${i < meses ? "bg-amarillo" : "bg-mantis-light"}`} />
        ))}
      </div>
      <p className="text-sm text-suave">
        {fechaCinta && habilitadoDesde
          ? `Cinta obtenida el ${fechaLarga(fechaCinta)}. ${
              meses < MESES_MINIMOS ? `Podrá presentar desde el ${fechaLarga(habilitadoDesde)}.` : "Antigüedad cumplida."
            }`
          : "Falta registrar la fecha en que obtuvo la cinta"}
      </p>

      <h3 className="cifra mt-5 text-xl">
        B. Elementos del ciclo{elementos.length ? `: ${cumplidos} de ${elementos.length}` : ""}
      </h3>
      {elementos.length === 0 ? (
        <p className="mt-2 text-sm text-suave">El club aún no ha publicado los elementos de esta cinta</p>
      ) : (
        <ul className="mt-2">
          {elementos.map((e) => (
            <li key={e.id} className="flex items-center gap-2.5 border-t border-linea py-2.5 text-sm">
              {e.cumplido ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-mantis" aria-hidden="true" />
              ) : (
                <Circle className="h-5 w-5 shrink-0 text-suave" aria-hidden="true" />
              )}
              <span className="min-w-0 break-words">{e.nombre}</span>
              <span className="ml-auto text-suave">{e.cumplido ? "Cumplido" : "Pendiente"}</span>
            </li>
          ))}
        </ul>
      )}

      <Recorrido actual={cinta} />
    </>
  );
}

function Mensaje({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-suave">{children}</p>;
}

// Pieza principal del portal: cuánto falta para el examen de ascenso (solo lectura).
export default function CaminoAscenso({ ascenso }: { ascenso: Ascenso | null }) {
  return (
    <section id="progreso" className="min-w-0 scroll-mt-4 border-t-[6px] border-mantis bg-papel-claro p-5 md:col-span-2">
      <h2 className="cifra mb-3 text-3xl">Camino al examen de ascenso</h2>
      {!ascenso ? (
        <Mensaje>Progreso de ascenso no disponible por ahora.</Mensaje>
      ) : ascenso.tipo === "sin_cinta" ? (
        <Mensaje>Primer examen pendiente.</Mensaje>
      ) : ascenso.tipo === "no_reconocida" ? (
        <Mensaje>El club debe actualizar la cinta registrada.</Mensaje>
      ) : ascenso.tipo === "maxima" ? (
        <>
          <Mensaje>Cinta negra: grado máximo.</Mensaje>
          <Recorrido actual="negra" />
        </>
      ) : (
        <Camino ascenso={ascenso} />
      )}
      <p className="mt-4 text-xs text-suave">XP y estrellas no son requisito para ascender.</p>
    </section>
  );
}
