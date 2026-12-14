import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BalcãoPro | Gestão de serviços e autopeças",
  description:
    "Plataforma de gestão para assistência técnica, autopeças e oficinas.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
