"use client";

import Link from "next/link";
import { useActionState } from "react";
import { aksiMasuk } from "@/app/aksi";
import { TombolKirim } from "@/components/tombol-kirim";

export function FormMasuk() {
  const [hasil, aksi] = useActionState(aksiMasuk, null);
  return (
    <form action={aksi} className="space-y-3">
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required autoComplete="username" className="masukan" placeholder="contoh: anwar@gmail.com" />
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <label className="label" htmlFor="sandi">Kata sandi</label>
          <Link href="/lupa-sandi" className="text-xs font-semibold text-utama hover:underline">Lupa kata sandi?</Link>
        </div>
        <input id="sandi" name="sandi" type="password" required autoComplete="current-password" className="masukan" />
      </div>
      {hasil && !hasil.ok && <p role="alert" className="text-sm text-aksen">{hasil.pesan}</p>}
      <TombolKirim className="tombol tombol-utama w-full" proses="Masuk...">Masuk</TombolKirim>
    </form>
  );
}
