import "./globals.css";
import type { ReactNode } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Play Nexus DScan",
  description:
    "Distributed lattice scanner for mapping hosts and workers in a crystalline Play Nexus grid.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-black text-slate-50 font-lattice antialiased">
        {children}
      </body>
    </html>
  );
}


