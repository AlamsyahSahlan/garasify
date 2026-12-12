"use client";

import { useActionState } from "react";
import { aksiMasuk } from "@/app/aksi";
import { TombolKirim } from "@/components/tombol-kirim";

export function FormMasuk() {
  const [hasil, aksi] = useActionState(aksiMasuk, null);
  return (
    <form action={aksi} className="space-y-3">
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required autoComplete="username" className="masukan" placeholder="anwar@gmail.com" />
      </div>
      <div>
        <label className="label" htmlFor="sandi">Kata sandi</label>
        <input id="sandi" name="sandi" type="password" required autoComplete="current-password" className="masukan" />
      </div>
      {hasil && !hasil.ok && <p role="alert" className="text-sm text-aksen">{hasil.pesan}</p>}
      <TombolKirim className="tombol tombol-utama w-full" proses="Masuk...">Masuk</TombolKirim>
    </form>
  );
}
