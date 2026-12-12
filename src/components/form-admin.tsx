"use client";

import { useActionState, useState } from "react";
import { aksiAdminResetSandi, aksiMasukAdmin, aksiPutuskanPembayaran } from "@/app/aksi";
import { TombolKirim } from "@/components/tombol-kirim";

function Pesan({ hasil }: { hasil: { ok: boolean; pesan: string } | null }) {
  if (!hasil) return null;
  return <p role="status" className={`rounded-k border px-3 py-2 text-sm ${hasil.ok ? "border-utama-garis bg-utama-muda text-utama-tua" : "border-aksen-garis bg-aksen-muda text-aksen"}`}>{hasil.pesan}</p>;
}

export function FormMasukAdmin() {
  const [hasil, aksi] = useActionState(aksiMasukAdmin, null);
  return (
    <form action={aksi} className="space-y-3">
      <div>
        <label className="label" htmlFor="kunci">Kunci admin (KEMUDI_ADMIN_KUNCI)</label>
        <input id="kunci" name="kunci" type="password" required autoComplete="current-password" className="masukan font-mono" />
      </div>
      <Pesan hasil={hasil} />
      <TombolKirim className="tombol tombol-utama w-full" proses="Memeriksa...">Masuk sebagai pengelola</TombolKirim>
    </form>
  );
}

export function FormKeputusanBayar({ id }: { id: number }) {
  const [hasil, aksi] = useActionState(aksiPutuskanPembayaran, null);
  const [tolak, setTolak] = useState(false);
  if (hasil?.ok) return <Pesan hasil={hasil} />;
  return (
    <div className="space-y-2">
      {!tolak ? (
        <div className="flex flex-wrap gap-2">
          <form action={aksi}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="keputusan" value="setujui" />
            <TombolKirim className="tombol tombol-utama" proses="Mengaktifkan...">Setujui · aktifkan 30 hari</TombolKirim>
          </form>
          <button type="button" className="tombol" onClick={() => setTolak(true)}>Tolak</button>
        </div>
      ) : (
        <form action={aksi} className="flex flex-wrap gap-2">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="keputusan" value="tolak" />
          <label className="sr-only" htmlFor={`alasan-${id}`}>Alasan penolakan</label>
          <input id={`alasan-${id}`} name="alasan" required minLength={3} maxLength={300} className="masukan min-w-0 flex-1" placeholder="Contoh: nominal tidak sesuai" />
          <TombolKirim className="tombol tombol-aksen" proses="Menolak...">Kirim penolakan</TombolKirim>
          <button type="button" className="tombol" onClick={() => setTolak(false)}>Batal</button>
        </form>
      )}
      <Pesan hasil={hasil} />
    </div>
  );
}

/** Admin membuat kata sandi sementara untuk akun mana pun yang lupa sandi (misalnya pemilik tanpa Telegram). */
export function FormResetSandiAdmin() {
  const [hasil, aksi] = useActionState(aksiAdminResetSandi, null);
  return (
    <form action={aksi} className="space-y-3 p-4">
      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="email_reset">Email akun</label>
        <input id="email_reset" name="email" type="email" required maxLength={120} autoComplete="off" className="masukan min-w-0 flex-1" placeholder="Email akun yang lupa kata sandi" />
        <TombolKirim className="tombol tombol-utama" proses="Membuat...">Buat kata sandi sementara</TombolKirim>
      </div>
      <Pesan hasil={hasil} />
    </form>
  );
}