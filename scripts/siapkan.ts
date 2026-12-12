import { NAMA_APLIKASI } from "../src/lib/merek";
import { muatEnv, pastikanEnvLocal } from "../src/server/env";

const dibuat = pastikanEnvLocal();
muatEnv();

async function utama() {
  const { getDb } = await import("../src/server/db");
  const { adaAkun } = await import("../src/server/auth");
  if (dibuat) console.log("File .env.local dibuat dari .env.example (semua nilai bawaan).");
  const db = getDb();
  const terdaftar = adaAkun(db);
  db.close();
  console.log("");
  console.log(`  ${NAMA_APLIKASI} siap. Buka http://localhost:3000`);
  console.log(terdaftar
    ? "  Masuk dengan email dan kata sandi akun pemilik."
    : "  Belum ada akun: tekan Daftar untuk mendaftarkan akun pemilik dan showroom.");
  console.log("");
}

utama().catch((error) => {
  console.error(`Gagal menyiapkan ${NAMA_APLIKASI}:`, error);
  process.exit(1);
});
