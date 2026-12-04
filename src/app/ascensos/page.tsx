"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { trpc } from "@/lib/trpc";
import { CINTAS_CON_ELEMENTOS, ETIQUETA_CINTA } from "@/lib/ascenso";
import Button from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import PageHeader from "@/components/PageHeader";
import ModalConfirmarAscenso, { type PorAscender } from "@/components/ModalConfirmarAscenso";
import type { CintaElementoRow } from "@/types/supabase";

type Cinta = (typeof CINTAS_CON_ELEMENTOS)[number];

function useRefrescar() {
  const utils = trpc.useUtils();
  return () => utils.ascenso.invalidate();
}

function Elemento({ elemento }: { elemento: CintaElementoRow }) {
  const refrescar = useRefrescar();
  const [nombre, setNombre] = useState<string | null>(null); // null = sin editar
  const editar = trpc.ascenso.editarElemento.useMutation({
    onSuccess: () => {
      setNombre(null);
      refrescar();
    },
    onError: (e) => toast.error(e.message),
  });
  const eliminar = trpc.ascenso.eliminarElemento.useMutation({
    onSuccess: () => {
      toast.success("Elemento eliminado");
      refrescar();
    },
    onError: (e) => toast.error(e.message),
  });

  if (nombre !== null) {
    return (
      <li className="border-t border-linea py-2.5">
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            editar.mutate({ id: elemento.id, nombre });
          }}
        >
          <Input
            aria-label="Nombre del elemento"
            className="min-w-0 flex-1"
            value={nombre}
            maxLength={120}
            required
            autoFocus
            onChange={(e) => setNombre(e.target.value)}
          />
          <Button type="submit" disabled={editar.isPending}>
            Guardar
          </Button>
          <Button type="button" variant="secundario" onClick={() => setNombre(null)}>
            Cancelar
          </Button>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-2 border-t border-linea py-2.5">
      <span className="min-w-0 flex-1 break-words text-sm">{elemento.nombre}</span>
      <Button variant="fantasma" size="sm" aria-label={`Editar ${elemento.nombre}`} onClick={() => setNombre(elemento.nombre)}>
        <Pencil className="h-4 w-4" aria-hidden="true" />
      </Button>
      <Button
        variant="fantasma"
        size="sm"
        aria-label={`Eliminar ${elemento.nombre}`}
        disabled={eliminar.isPending}
        onClick={() => {
          if (confirm(`¿Eliminar "${elemento.nombre}"? También se borran las marcas de los alumnos en este elemento.`)) {
            eliminar.mutate({ id: elemento.id });
          }
        }}
      >
        <Trash2 className="h-4 w-4 text-falta" aria-hidden="true" />
      </Button>
    </li>
  );
}

function Elementos() {
  const refrescar = useRefrescar();
  const [cinta, setCinta] = useState<Cinta>("blanca");
  const [nuevo, setNuevo] = useState("");
  const elementos = trpc.ascenso.elementos.useQuery(undefined, { retry: false });
  const crear = trpc.ascenso.crearElemento.useMutation({
    onSuccess: () => {
      setNuevo("");
      refrescar();
    },
    onError: (e) => toast.error(e.message),
  });
  const propios = (elementos.data ?? []).filter((e) => e.cinta === cinta);

  return (
    <section className="min-w-0 bg-papel-claro p-5">
      <h2 className="cifra text-2xl">Elementos por cinta</h2>
      <div role="group" aria-label="Cinta" className="my-3 flex flex-wrap gap-1">
        {CINTAS_CON_ELEMENTOS.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={c === cinta}
            onClick={() => setCinta(c)}
            className={`min-h-10 border px-3 text-sm font-semibold ${
              c === cinta ? "border-hondo bg-hondo text-white" : "border-linea text-tinta"
            }`}
          >
            {ETIQUETA_CINTA[c]}
          </button>
        ))}
      </div>

      {elementos.isError ? (
        <p role="alert" className="py-4 text-sm text-suave">
          No disponible.
        </p>
      ) : !elementos.data ? (
        <p className="py-4 text-sm text-suave">Cargando…</p>
      ) : (
        <>
          {propios.length === 0 ? (
            <p className="py-4 text-sm text-suave">Sin elementos. Nadie aparecerá como listo en esta cinta.</p>
          ) : (
            <ul>
              {propios.map((e) => (
                <Elemento key={e.id} elemento={e} />
              ))}
            </ul>
          )}
          <form
            className="mt-3 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              crear.mutate({ cinta, nombre: nuevo });
            }}
          >
            <Input
              aria-label="Nuevo elemento"
              placeholder="Nuevo elemento"
              className="min-w-0 flex-1"
              value={nuevo}
              maxLength={120}
              required
              onChange={(e) => setNuevo(e.target.value)}
            />
            <Button type="submit" disabled={crear.isPending}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Agregar
            </Button>
          </form>
        </>
      )}
    </section>
  );
}

function Listos() {
  const listos = trpc.ascenso.listos.useQuery(undefined, { retry: false });
  const [porAscender, setPorAscender] = useState<PorAscender | null>(null);
  const data = listos.data;

  return (
    <section className="min-w-0 border-l-[6px] border-amarillo bg-papel-claro p-5">
      <h2 className="cifra text-2xl">Listos para examen</h2>
      {listos.isError ? (
        <p role="alert" className="py-4 text-sm text-suave">
          No disponible.
        </p>
      ) : !data ? (
        <p className="py-4 text-sm text-suave">Cargando…</p>
      ) : (
        <>
          {data.listos.length === 0 ? (
            <p className="py-4 text-sm text-suave">Nadie listo por ahora.</p>
          ) : (
            <ul>
              {data.listos.map((a) => (
                <li key={a.alumnoId} className="flex flex-wrap items-center justify-between gap-2 border-t border-linea py-3">
                  <div className="min-w-0">
                    <Link href={`/alumnos/${a.alumnoId}`} className="font-semibold hover:underline">
                      {a.nombre}
                    </Link>
                    <p className="text-sm text-suave">
                      {ETIQUETA_CINTA[a.cinta]} a {ETIQUETA_CINTA[a.siguiente]}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => setPorAscender(a)}>
                    Confirmar ascenso
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {data.sinFecha > 0 && (
            <p className="mt-3 text-sm">{data.sinFecha} sin fecha de cinta registrada (se registra en la ficha).</p>
          )}
          {data.cintasSinElementos.length > 0 && (
            <p className="mt-1 text-sm">
              Cintas sin elementos: {data.cintasSinElementos.map((c) => ETIQUETA_CINTA[c]).join(", ")}.
            </p>
          )}
        </>
      )}
      {porAscender && <ModalConfirmarAscenso alumno={porAscender} onCerrar={() => setPorAscender(null)} />}
    </section>
  );
}

export default function AscensosPage() {
  const { data: mi } = trpc.usuario.miUsuario.useQuery();
  if (!mi) return <p className="py-16 text-center text-sm text-suave">Cargando…</p>;
  if (mi.usuario.rol !== "admin") {
    return <p className="py-16 text-center text-sm text-suave">Esta sección es solo para administradores.</p>;
  }

  return (
    <>
      <PageHeader titulo="Ascensos" descripcion="Requisitos de cada cinta y alumnos listos para examen." />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Elementos />
        <Listos />
      </div>
    </>
  );
}
