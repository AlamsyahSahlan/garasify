import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { DESKRIPSI, NAMA_APLIKASI, SLOGAN } from "@/lib/merek";
import "./globals.css";

const jakarta = localFont({
  src: "./fonts/PlusJakartaSans-Variable.ttf",
  variable: "--font-jakarta",
  weight: "200 800",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: { default: `${NAMA_APLIKASI} · ${SLOGAN}`, template: `%s · ${NAMA_APLIKASI}` },
  description: DESKRIPSI,
};

export const viewport: Viewport = { themeColor: "#0B0C0E", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={jakarta.variable}>
      {/* Ekstensi peramban kadang menambah atribut ke <body>; jangan dianggap galat hidrasi. */}
      <body className="min-h-dvh bg-latar text-teks" suppressHydrationWarning>{children}</body>
    </html>
  );
}
