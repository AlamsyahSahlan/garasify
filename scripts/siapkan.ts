import { muatEnv, pastikanEnvLocal } from "../src/server/env";

const dibuat = pastikanEnvLocal();
muatEnv();

async function utama() {
  const { getDb } = await import("../src/server/db");
  const { isiDataContoh, sudahDiisi } = await import("../src/server/seed");
  if (dibuat) console.log("File .env.local dibuat dari .env.example (semua nilai bawaan).");
  const db = getDb();
  if (!sudahDiisi(db)) {
    console.log("Pertama kali dijalankan: membuat database dan mengisi data contoh...");
    await isiDataContoh(db, { log: (s) => console.log(s) });
    console.log("Data contoh siap.");
  }
  db.close();
  console.log("");
  console.log("  Kemudi siap. Buka http://localhost:3000");
  console.log("  Login demo: demo@kemudi.id / demo123 (tombol \"Masuk sebagai demo\")");
  console.log("");
}

utama().catch((error) => {
  console.error("Gagal menyiapkan Kemudi:", error);
  process.exit(1);
});
