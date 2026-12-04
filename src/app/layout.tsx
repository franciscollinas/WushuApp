import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { Toaster } from "react-hot-toast";
import "./globals.css";
import TRPCProvider from "@/components/providers/TRPCProvider";
import AppShell from "@/components/AppShell";

const barlow = Barlow({
  variable: "--font-ui",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// globals.css la expone como --font-display (solo se usa por clase).
const barlowCondensada = Barlow_Condensed({
  variable: "--font-condensada",
  subsets: ["latin"],
  weight: ["700", "800"],
  style: ["italic"],
});

export const metadata: Metadata = {
  title: "Mantis Box Manager",
  description: "Administración de Mantis Box Sabanalarga",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      className={`${barlow.variable} ${barlowCondensada.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <TRPCProvider>
          <AppShell>{children}</AppShell>
        </TRPCProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: "var(--tinta)",
              color: "var(--fondo)",
              fontFamily: "var(--font-ui)",
            },
          }}
        />
      </body>
    </html>
  );
}