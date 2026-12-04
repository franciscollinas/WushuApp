"use client";

import {
  LayoutDashboard,
  Users,
  Building2,
  ClipboardCheck,
  Wallet,
  Award,
  BookOpen,
  CalendarDays,
  Sparkles,
  MessageCircle,
  UserCog,
  LogOut,
  CircleDollarSign,
  Trophy,
  Medal,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { trpc } from "@/lib/trpc";
import { browserSupabase } from "@/lib/supabase-browser";

const GRUPOS_ADMIN = [
  {
    titulo: "Club",
    items: [
      { href: "/", label: "Inicio", icon: LayoutDashboard },
      { href: "/alumnos", label: "Alumnos", icon: Users },
      { href: "/grupos", label: "Grupos", icon: Building2 },
      { href: "/asistencia", label: "Asistencia", icon: ClipboardCheck },
    ],
  },
  {
    titulo: "Dinero",
    items: [
      { href: "/pagos", label: "Pagos", icon: Wallet },
      { href: "/deudas", label: "Deudas", icon: CircleDollarSign },
    ],
  },
  {
    titulo: "Progreso",
    items: [
      { href: "/evaluaciones", label: "Evaluaciones", icon: Award },
      { href: "/ascensos", label: "Ascensos", icon: Medal },
      { href: "/puntos", label: "Puntos XP", icon: Trophy },
      { href: "/biblioteca", label: "Biblioteca", icon: BookOpen },
    ],
  },
  {
    titulo: "Comunicación",
    items: [
      { href: "/eventos", label: "Eventos", icon: CalendarDays },
      { href: "/whatsapp", label: "WhatsApp", icon: MessageCircle },
      { href: "/asistente", label: "Asistente", icon: Sparkles },
    ],
  },
  {
    titulo: "Acceso",
    items: [
      { href: "/usuarios", label: "Usuarios", icon: UserCog },
    ],
  },
];

const GRUPOS_ENTRENADOR = [
  { titulo: "Club", items: GRUPOS_ADMIN[0].items.filter((item) => item.href !== "/") },
];

const GRUPOS_PADRE = [
  { titulo: "Portal", items: [{ href: "/portal", label: "Mi Portal", icon: Users }] },
];

export default function Sidebar({
  abierto,
  onCerrar,
}: {
  abierto: boolean;
  onCerrar: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: mi } = trpc.usuario.miUsuario.useQuery();

  const rol = mi?.usuario.rol;
  const grupos = !mi
    ? []
    : rol === "padre"
      ? GRUPOS_PADRE
      : rol === "entrenador"
        ? GRUPOS_ENTRENADOR
        : GRUPOS_ADMIN;

  const [cerrando, setCerrando] = useState(false);

  async function cerrarSesion() {
    setCerrando(true);
    try {
      await browserSupabase().auth.signOut();
      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("No se pudo cerrar la sesión.");
      setCerrando(false);
    }
  }

  return (
    <aside
      id="menu-lateral"
      tabIndex={-1}
      className={`fixed inset-y-0 left-0 z-40 flex w-[260px] max-w-[85vw] flex-col bg-hondo text-white duration-200 lg:visible lg:w-[230px] lg:translate-x-0 ${
        abierto
          ? "visible translate-x-0 transition-[translate]"
          : "invisible -translate-x-full transition-[translate,visibility]"
      }`}
    >
      <div className="flex items-center gap-3 px-5 py-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-mantis-box.webp"
          alt="Club Mantis Box Sabanalarga"
          width={40}
          height={40}
          className="h-10 w-10 shrink-0 rounded-full"
        />
        <div>
          <p className="text-sm font-semibold leading-tight">Mantis Box</p>
          <p className="text-xs text-white/70">Sabanalarga</p>
        </div>
      </div>

      <nav aria-label="Menú principal" className="flex-1 overflow-y-auto pb-3">
        {grupos.map((grupo) => (
          <div key={grupo.titulo}>
            <p className="cifra px-5 pb-1 pt-3 text-lg text-mantis-light">{grupo.titulo}</p>
            {grupo.items.map((item) => {
              const activo =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onCerrar}
                  aria-current={activo ? "page" : undefined}
                  className={`mx-2 flex min-h-11 items-center gap-3 px-4 py-2 text-sm lg:min-h-9 ${
                    activo ? "sesgo-activo font-semibold text-tinta" : "text-white/85 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 px-5 py-4">
        <div className="mb-3">
          <p className="truncate text-xs font-medium text-white/80">{mi?.usuario.email}</p>
          <p className="text-xs capitalize text-white/60">{mi?.usuario.rol ?? "…"}</p>
        </div>
        <button
          onClick={cerrarSesion}
          disabled={cerrando}
          title="Cerrar sesión"
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/75 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-60"
        >
          <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
          {cerrando ? "Saliendo…" : "Salir"}
        </button>
      </div>
    </aside>
  );
}
