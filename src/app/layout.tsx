import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const jakarta = localFont({
  src: "./fonts/PlusJakartaSans-Variable.ttf",
  variable: "--font-jakarta",
  weight: "200 800",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: { default: "Kemudi · Kantor virtual untuk showroom mobil bekas", template: "%s · Kemudi" },
  description: "Kantor virtual untuk showroom mobil bekas: iklan video, balas chat pembeli, simulasi kredit, jadwal kunjungan, dan laporan harian.",
};

export const viewport: Viewport = { themeColor: "#1F5F4A", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={jakarta.variable}>
      <body className="min-h-dvh bg-latar text-teks">{children}</body>
    </html>
  );
}
