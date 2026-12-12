import { urlMedia } from "@/lib/media";

/** Menampilkan isi pesan: blok ``` sebagai tabel monospace, lampiran foto, video, atau peta. */
export function IsiPesan({ isi, lampiran }: { isi: string; lampiran?: string | null }) {
  const bagian = isi.split("```");
  const foto = !!lampiran && /\.(jpe?g|png|webp)$/i.test(lampiran);
  // Video iklan tegak buatan Rara punya gambar sampul (.jpg); klip asli tidak.
  const iklanTegak = !!lampiran && /\/iklan\/.+-tegak\.mp4$/.test(urlMedia(lampiran));
  return (
    <div className="space-y-2">
      {foto && <img src={urlMedia(lampiran)} alt="Foto mobil" className="w-full max-w-sm rounded-k border border-garis" />}      {bagian.map((b, i) => {
        const teks = b.replace(/^\n|\n$/g, "");
        if (!teks) return null;
        return i % 2 === 1
          ? <pre key={i} className="overflow-x-auto rounded-k border border-garis bg-latar p-2.5 font-mono text-[12px] leading-snug text-teks">{teks}</pre>
          : <p key={i} className="whitespace-pre-line break-words">{teks}</p>;
      })}
      {lampiran && lampiran.startsWith("lokasi:") && (
        <a className="inline-block font-semibold text-utama underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${lampiran.slice(7)}`}>Buka lokasi showroom di peta</a>
      )}
      {lampiran && !foto && !lampiran.startsWith("lokasi:") && (
        iklanTegak
          ? (
            <video controls preload="metadata" playsInline poster={urlMedia(lampiran.replace(/\.mp4$/, ".jpg"))} className="aspect-[9/16] w-44 rounded-k border border-garis bg-netral">
              <source src={urlMedia(lampiran)} type="video/mp4" />
            </video>
          )
          : (
            // Klip asli dari pemilik: ukuran mengikuti video, tanpa gambar sampul.
            <video controls preload="metadata" playsInline className="max-h-80 w-full max-w-sm rounded-k border border-garis bg-netral">
              <source src={urlMedia(lampiran)} />
            </video>
          )
      )}
    </div>
  );
}
