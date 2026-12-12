"use client";

import Link from "next/link";
import { useActionState } from "react";
import { aksiLupaSandi, aksiResetSandi } from "@/app/aksi";
import { TombolKirim } from "@/components/tombol-kirim";

function Pesan({ ok, pesan }: { ok: boolean; pesan: string }) {
  return (
    <p role={ok ? "status" : "alert"} className={`rounded-k border px-3 py-2 text-sm ${ok ? "border-utama-garis bg-utama-muda text-utama-tua" : "border-aksen-garis bg-aksen-muda text-aksen"}`}>
      {pesan}
    </p>
  );
}

export function FormLupaSandi() {
  const [minta, aksiMinta] = useActionState(aksiLupaSandi, null);
  const [reset, aksiReset] = useActionState(aksiResetSandi, null);
  const email = reset?.email ?? minta?.email ?? "";

  if (reset?.selesai) {
    return (
      <div className="space-y-4">
        <Pesan ok pesan={reset.pesan} />
        <Link href="/masuk" className="tombol tombol-utama w-full">Masuk sekarang</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <form action={aksiMinta} className="space-y-3">
        <p className="judul-bagian">Langkah 1 · Minta kode</p>
        <div>
          <label className="label" htmlFor="email-lupa">Email akun</label>
          <input id="email-lupa" name="email" type="email" required autoComplete="username" defaultValue={email} className="masukan" placeholder="contoh: anwar@gmail.com" />
        </div>
        {minta && <Pesan ok={minta.ok} pesan={minta.pesan} />}
        <TombolKirim className="tombol w-full" proses="Mengirim kode...">{minta?.ok ? "Kirim ulang kode" : "Kirim kode ke Telegram pemilik"}</TombolKirim>
      </form>

      {(minta?.ok || reset) && (
        <form action={aksiReset} className="space-y-3 border-t border-garis pt-5">
          <p className="judul-bagian">Langkah 2 · Buat kata sandi baru</p>
          <input type="hidden" name="email" value={email} />
          <div>
            <label className="label" htmlFor="kode">Kode 6 digit dari Telegram</label>
            <input id="kode" name="kode" inputMode="numeric" pattern="\d{6}" maxLength={6} required autoComplete="one-time-code" className="masukan font-mono tracking-[0.4em]" placeholder="000000" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="sandi-baru">Kata sandi baru</label>
              <input id="sandi-baru" name="sandi" type="password" required minLength={6} autoComplete="new-password" className="masukan" />
            </div>
            <div>
              <label className="label" htmlFor="sandi-ulang">Ulangi kata sandi baru</label>
              <input id="sandi-ulang" name="sandi_ulang" type="password" required minLength={6} autoComplete="new-password" className="masukan" />
            </div>
          </div>
          {reset && !reset.selesai && <Pesan ok={false} pesan={reset.pesan} />}
          <TombolKirim className="tombol tombol-utama w-full" proses="Menyimpan...">Simpan kata sandi baru</TombolKirim>
        </form>
      )}
    </div>
  );
}
