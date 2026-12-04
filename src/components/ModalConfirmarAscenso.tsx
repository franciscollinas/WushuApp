"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { trpc } from "@/lib/trpc";
import { ETIQUETA_CINTA } from "@/lib/ascenso";
import type { CintaCanonica } from "@/lib/cinta";
import { hoyColombia } from "@/lib/padres";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input } from "@/components/ui/Field";

export interface PorAscender {
  alumnoId: string;
  nombre: string;
  cinta: CintaCanonica;
  siguiente: CintaCanonica;
}

// Se monta solo mientras hay un alumno por confirmar: la fecha empieza en hoy.
export default function ModalConfirmarAscenso({
  alumno,
  onCerrar,
}: {
  alumno: PorAscender;
  onCerrar: () => void;
}) {
  const utils = trpc.useUtils();
  const [fecha, setFecha] = useState(hoyColombia);
  const confirmar = trpc.ascenso.confirmarAscenso.useMutation({
    onSuccess: () => {
      toast.success("Ascenso confirmado");
      utils.ascenso.invalidate();
      utils.reporte.deAlumno.invalidate();
      utils.alumno.invalidate();
      onCerrar();
    },
    onError: (e) => {
      toast.error(e.message);
      utils.ascenso.invalidate();
    },
  });

  return (
    <Modal abierto titulo="Confirmar ascenso" onCerrar={onCerrar}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          confirmar.mutate({ alumnoId: alumno.alumnoId, cintaActual: alumno.cinta, fecha });
        }}
      >
        <p className="text-sm text-tinta">
          <strong>{alumno.nombre}</strong> pasará de cinta {ETIQUETA_CINTA[alumno.cinta].toLowerCase()} a cinta{" "}
          {ETIQUETA_CINTA[alumno.siguiente].toLowerCase()}.
        </p>
        <Field label="Fecha del ascenso">
          <Input type="date" required max={hoyColombia()} value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secundario" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={confirmar.isPending}>
            {confirmar.isPending ? "Guardando…" : "Confirmar ascenso"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
