// Enlaces wa.me para escribir desde el navegador. Viven aparte de lib/whatsapp.ts
// porque ese módulo usa `crypto` y solo puede ejecutarse en el servidor.

const cop = (n: number) => `$${Math.round(Number(n) || 0).toLocaleString("es-CO")}`;

// Los textos se devuelven ya codificados para la URL.
export function textoRecordatorio(nombre: string, saldo: number, mes: string) {
  const [anio, m] = mes.split("-");
  const nombreMes = new Date(Number(anio), Number(m) - 1, 1).toLocaleDateString("es-CO", {
    month: "long",
    year: "numeric",
  });
  return encodeURIComponent(
    `Hola, te escribimos de Mantis Box Sabanalarga. Te recordamos que la mensualidad de ${nombreMes} para ${nombre} tiene un saldo pendiente de ${cop(saldo)}. ¡Gracias!`
  );
}

export function textoSaldoAcumulado(nombre: string, saldo: number, meses: number) {
  return encodeURIComponent(
    `Hola, te escribimos de Mantis Box Sabanalarga. Te recordamos que ${nombre} tiene un saldo pendiente acumulado de ${meses} meses por ${cop(saldo)}. ¡Gracias!`
  );
}

export function textoFaltas(nombre: string, faltas: number) {
  return encodeURIComponent(
    `Hola, te escribimos de Mantis Box Sabanalarga. Notamos que ${nombre} ha faltado ${faltas} ${faltas === 1 ? "vez" : "veces"} a clase este mes. ¿Está todo bien? ¡Esperamos verle pronto!`
  );
}

// `textoCodificado` es el resultado de una de las funciones anteriores.
export function enlaceWhatsApp(telefono: string, textoCodificado: string) {
  return `https://wa.me/57${telefono.replace(/[^\d]/g, "")}?text=${textoCodificado}`;
}
