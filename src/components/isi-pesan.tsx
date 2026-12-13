import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { ekstensi, jenisLampiran, namaBerkasLampiran } from "@/lib/lampiran";
import { urlMedia } from "@/lib/media";

/** Menampilkan isi pesan: blok ``` sebagai tabel monospace, lampiran foto, video, suara, dokumen, atau peta. */
export function IsiPesan({ isi, lampiran }: { isi: string; lampiran?: string | null }) {
  const bagian = isi.split("```");
  const jenis = jenisLampiran(lampiran);
  const foto = jenis === "foto";
  const video = jenis === "video";
  const suara = jenis === "suara";
  // Video iklan tegak buatan Rara punya gambar sampul (.jpg); klip asli tidak.
  const iklanTegak = video && /\/iklan\/.+-tegak\.mp4$/.test(urlMedia(lampiran!));
  const namaDokumen = jenis === "dokumen" ? namaBerkasLampiran(lampiran!) : "";
  const IkonDokumen = /^(xls|xlsx|csv)$/.test(ekstensi(namaDokumen)) ? FileSpreadsheet : FileText;
  return (
    <div className="space-y-2">
      {foto && (
        <a href={urlMedia(lampiran)} target="_blank" rel="noreferrer" title="Buka foto ukuran penuh" className="block">
          <img src={urlMedia(lampiran)} alt="Lampiran foto" className="w-full max-w-sm rounded-k border border-garis" />
        </a>
      )}
      {bagian.map((b, i) => {
        const teks = b.replace(/^\n|\n$/g, "");
        if (!teks) return null;
        return i % 2 === 1
          ? <pre key={i} className="overflow-x-auto rounded-k border border-garis bg-latar p-2.5 font-mono text-[12px] leading-snug text-teks">{teks}</pre>
          : <p key={i} className="whitespace-pre-line break-words">{teks}</p>;
      })}
      {lampiran && lampiran.startsWith("lokasi:") && (
        <a className="inline-block font-semibold text-utama underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${lampiran.slice(7)}`}>Buka lokasi showroom di peta</a>
      )}
      {suara && (
        <audio controls preload="metadata" src={urlMedia(lampiran)} className="w-full max-w-xs" />
      )}
      {video && (
        iklanTegak
          ? (
            <video controls preload="metadata" playsInline poster={urlMedia(lampiran!.replace(/\.mp4$/, ".jpg"))} className="aspect-[9/16] w-44 rounded-k border border-garis bg-netral">
              <source src={urlMedia(lampiran)} type="video/mp4" />
            </video>
          )
          : (
            <video controls preload="metadata" playsInline className="max-h-80 w-full max-w-sm rounded-k border border-garis bg-netral">
              <source src={urlMedia(lampiran)} />
            </video>
          )
      )}
      {jenis === "dokumen" && (
        <div className="flex max-w-sm items-center gap-2.5 rounded-k border border-garis bg-panel px-3 py-2">
          <IkonDokumen size={22} className="shrink-0 text-utama" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold" title={namaDokumen}>{namaDokumen}</span>
            <span className="block text-[11px] uppercase text-samar">Dokumen {ekstensi(namaDokumen)}</span>
          </span>
          <a href={urlMedia(lampiran)} download={namaDokumen} className="tombol px-2 py-1 text-xs" aria-label={`Unduh ${namaDokumen}`}>
            <Download size={14} aria-hidden="true" />Unduh
          </a>
        </div>
      )}
    </div>
  );
}
