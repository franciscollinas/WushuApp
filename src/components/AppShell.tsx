"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Menu } from "lucide-react";
import Sidebar from "./Sidebar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [ruta, setRuta] = useState(pathname);
  const botonMenu = useRef<HTMLButtonElement>(null);
  const estabaAbierto = useRef(false);
  const cerrar = useCallback(() => setAbierto(false), []);

  // Al cambiar de página el cajón se cierra (ajuste de estado durante el render).
  if (ruta !== pathname) {
    setRuta(pathname);
    setAbierto(false);
  }

  useEffect(() => {
    if (!abierto) {
      // Devuelve el foco al botón que abrió el menú.
      if (estabaAbierto.current) botonMenu.current?.focus();
      estabaAbierto.current = false;
      return;
    }
    estabaAbierto.current = true;
    document.getElementById("menu-lateral")?.focus();

    const alPulsar = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrar();
    };
    // En pantallas grandes el menú es fijo: no debe quedar el contenido inactivo.
    const escritorio = window.matchMedia("(min-width: 64rem)");
    const alCambiar = () => {
      if (escritorio.matches) cerrar();
    };
    document.addEventListener("keydown", alPulsar);
    escritorio.addEventListener("change", alCambiar);
    return () => {
      document.removeEventListener("keydown", alPulsar);
      escritorio.removeEventListener("change", alCambiar);
    };
  }, [abierto, cerrar]);

  if (pathname === "/login" || pathname.startsWith("/comprobante/")) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen">
      <Sidebar abierto={abierto} onCerrar={cerrar} />
      {abierto && (
        <button
          type="button"
          aria-label="Cerrar menú"
          onClick={cerrar}
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
        />
      )}
      <div inert={abierto} className="lg:pl-[230px]">
        <header className="flex items-center gap-3 border-b-[3px] border-amarillo bg-papel-claro px-4 py-2.5 lg:hidden">
          <button
            ref={botonMenu}
            type="button"
            onClick={() => setAbierto(true)}
            aria-expanded={abierto}
            aria-controls="menu-lateral"
            className="btn-sesgo"
          >
            <Menu className="h-4 w-4" aria-hidden="true" /> Menú
          </button>
          <p className="cifra text-xl text-hondo">Mantis Box</p>
        </header>
        <main className="pb-16">
          <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8 lg:py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
