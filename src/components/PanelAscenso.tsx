"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { trpc } from "@/lib/trpc";
import { ETIQUETA_CINTA, MESES_MINIMOS, type Ascenso } from "@/lib/ascenso";
import { fechaCorta } from "@/lib/fechas";
import { hoyColombia } from "@/lib/padres";
import Button from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import ModalConfirmarAscenso from "@/components/ModalConfirmarAscenso";

type EnCamino = Extract<Ascenso, { tipo: "camino" }>;

function Camino({
  alumnoId,
  nombre,
  ascenso,
  esAdmin,
}: {
  alumnoId: string;
  nombre: string;
  ascenso: EnCamino;
  esAdmin: boolean;
}) {
  const utils = trpc.useUtils();
  const [fecha, setFecha] = useState(ascenso.fechaCinta ?? "");
  const [confirmando, setConfirmando] = useState(false);
  const refrescar = () => utils.ascenso.invalidate();

  const marcar = trpc.ascenso.marcar.useMutation({
    onError: (e) => toast.error(e.message),
    onSettled: refrescar,
  });
  const registrar = trpc.ascenso.registrarFechaCinta.useMutation({
    onSuccess: () => {
      toast.success("Fecha guardada");
      refrescar();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-4 px-5 py-4">
      <p className="text-sm text-tinta">
        Cinta {ETIQUETA_CINTA[ascenso.cinta].toLowerCase()} a {ETIQUETA_CINTA[ascenso.siguiente].toLowerCase()}:{" "}
        <strong>{ascenso.listo ? "listo para examen" : "en camino"}</strong>. {ascenso.meses} de {MESES_MINIMOS} meses.{" "}
        {ascenso.fechaCinta ? `Cinta obtenida el ${fechaCorta(ascenso.fechaCinta)}.` : "Sin fecha de cinta registrada."}
      </p>

      {ascenso.sinElementos ? (
        <p className="text-sm text-suave">Esta cinta aún no tiene elementos definidos.</p>
      ) : (
        <ul>
          {ascenso.elementos.map((e) => (
            <li key={e.id} className="border-t border-linea">
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 accent-mantis"
                  checked={e.cumplido}
                  disabled={marcar.isPending}
                  onChange={(ev) => marcar.mutate({ alumnoId, elementoId: e.id, cumplido: ev.target.checked })}
                />
                {e.nombre}
              </label>
            </li>
          ))}
        </ul>
      )}

      {esAdmin && (
        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-linea pt-3">
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              registrar.mutate({ alumnoId, fecha });
            }}
          >
            <label className="flex flex-col gap-1 text-xs font-semibold text-tinta/70">
              Fecha de la cinta actual
              <Input type="date" required max={hoyColombia()} value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </label>
            <Button type="submit" variant="secundario" disabled={registrar.isPending}>
              Guardar fecha
            </Button>
          </form>
          <Button disabled={!ascenso.listo} onClick={() => setConfirmando(true)}>
            Confirmar ascenso
          </Button>
        </div>
      )}

      {confirmando && (
        <ModalConfirmarAscenso
          alumno={{ alumnoId, nombre, cinta: ascenso.cinta, siguiente: ascenso.siguiente }}
          onCerrar={() => setConfirmando(false)}
        />
      )}
    </div>
  );
}

// Camino de ascenso en la ficha del alumno. Si la consulta falla, solo avisa.
export default function PanelAscenso({ alumnoId, nombre }: { alumnoId: string; nombre: string }) {
  const { data: mi } = trpc.usuario.miUsuario.useQuery();
  const { data, isError } = trpc.ascenso.deAlumno.useQuery({ alumnoId }, { retry: false });

  return (
    <section className="mt-8 overflow-hidden rounded-xl border border-tinta/10 bg-papel-claro">
      <header className="border-b border-tinta/10 px-5 py-4">
        <h2 className="font-bold text-tinta">Camino al examen de ascenso</h2>
      </header>
      {isError ? (
        <p role="alert" className="px-5 py-4 text-sm text-suave">
          Progreso de ascenso no disponible por ahora.
        </p>
      ) : !data ? (
        <p className="px-5 py-4 text-sm text-suave">Cargando…</p>
      ) : data.tipo === "camino" ? (
        <Camino
          // Reinicia el campo de fecha cuando cambia el dato guardado.
          key={`${data.cinta}-${data.fechaCinta}`}
          alumnoId={alumnoId}
          nombre={nombre}
          ascenso={data}
          esAdmin={mi?.usuario.rol === "admin"}
        />
      ) : (
        <p className="px-5 py-4 text-sm text-suave">
          {data.tipo === "sin_cinta"
            ? "Primer examen pendiente."
            : data.tipo === "no_reconocida"
              ? `Cinta registrada no reconocida (${data.nivel}). Actualízala en los datos del alumno.`
              : "Cinta negra: grado máximo."}
        </p>
      )}
    </section>
  );
}
