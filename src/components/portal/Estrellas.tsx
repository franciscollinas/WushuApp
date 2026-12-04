import { Star } from "lucide-react";

const MAX_ESTRELLAS = 10;

export default function Estrellas({
  estrellas,
}: {
  estrellas: { total: number; motivos: { motivo: string; fecha: string }[] };
}) {
  const { total, motivos } = estrellas;
  return (
    <section className="min-w-0 bg-papel-claro p-5">
      <h2 className="cifra text-2xl">Estrellas ganadas</h2>
      <p className="text-sm text-suave">Son un reconocimiento, no un requisito para ascender.</p>
      <div className="my-3 flex items-center gap-2">
        <div role="img" aria-label={`${total} estrellas ganadas`} className="grid flex-1 grid-cols-10 gap-0.5">
          {Array.from({ length: MAX_ESTRELLAS }, (_, i) => (
            <Star
              key={i}
              aria-hidden="true"
              className={`h-auto w-full ${i < total ? "fill-amarillo text-amber-700" : "fill-mantis-light text-linea"}`}
            />
          ))}
        </div>
        {total > MAX_ESTRELLAS && <span className="cifra text-2xl">+{total - MAX_ESTRELLAS}</span>}
      </div>
      {motivos.length === 0 ? (
        <p className="text-sm text-suave">Aún no hay estrellas.</p>
      ) : (
        <>
          <h3 className="cifra text-xl">Por qué las ganó</h3>
          <ul>
            {motivos.map((m, i) => (
              <li key={i} className="flex items-center justify-between gap-3 border-t border-linea py-2 text-sm">
                <span className="min-w-0 break-words">{m.motivo}</span>
                <span className="shrink-0 text-suave">
                  {new Date(`${m.fecha}T00:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "short" })}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
