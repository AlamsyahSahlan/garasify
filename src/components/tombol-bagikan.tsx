"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";

/** Tombol bagikan katalog publik: salin tautan dan kirim lewat WhatsApp. Alamat diambil dari browser saat ditekan. */
export function TombolBagikanKatalog({ slug, namaShowroom, gelap = false, ringkas = false }: { slug: string; namaShowroom: string; gelap?: boolean; ringkas?: boolean }) {
  const [tersalin, setTersalin] = useState(false);
  const tautan = () => `${window.location.origin}/katalog/${slug}`;

  async function salin() {
    try {
      await navigator.clipboard.writeText(tautan());
    } catch {
      window.prompt("Salin tautan katalog ini:", tautan());
    }
    setTersalin(true);
    setTimeout(() => setTersalin(false), 2200);
  }

  function kirimWhatsApp() {
    const teks = `Lihat mobil bekas pilihan di ${namaShowroom}. Harga, foto, dan video lengkap ada di sini: ${tautan()}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(teks)}`, "_blank", "noopener");
  }

  const gaya = gelap ? "tombol tombol-hantu" : "tombol";
  const ukuran = ringkas ? "flex-1 px-2 py-1.5 text-xs" : "";
  return (
    <>
      <button type="button" onClick={salin} className={`${gaya} ${ukuran}`}>
        {tersalin ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
        {tersalin ? "Tersalin" : "Salin tautan"}
      </button>
      <button type="button" onClick={kirimWhatsApp} className={`${gaya} ${ukuran}`}>
        <MessageCircle size={14} aria-hidden="true" />
        WhatsApp
      </button>
    </>
  );
}
