// Supabase devuelve como máximo 1000 filas por consulta: se recorre por páginas.
export const TAM_PAGINA = 1000;
// Los ids van en la URL: se consultan por lotes.
export const TAM_LOTE_IDS = 100;

export async function todasLasFilas<T>(
  pagina: (desde: number, hasta: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>
): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += TAM_PAGINA) {
    const { data, error } = await pagina(desde, desde + TAM_PAGINA - 1);
    if (error) throw new Error(error.message);
    const lote = (data ?? []) as T[];
    filas.push(...lote);
    if (lote.length < TAM_PAGINA) return filas;
  }
}

export function enLotes<T>(items: T[], tam = TAM_LOTE_IDS): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < items.length; i += tam) lotes.push(items.slice(i, i + tam));
  return lotes;
}
