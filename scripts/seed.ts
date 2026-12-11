import { muatEnv, pastikanEnvLocal } from "../src/server/env";

pastikanEnvLocal();
muatEnv();

async function utama() {
  const { getDb } = await import("../src/server/db");
  const { isiDataContoh, resetDemo, sudahDiisi } = await import("../src/server/seed");
  const reset = process.argv.includes("--reset") || process.argv.includes("--paksa");
  const db = getDb();
  const log = (s: string) => console.log(s);
  if (reset) {
    console.log("Mengatur ulang data demo (token bot Telegram dan akun pemilik tetap disimpan)...");
    await resetDemo(db, { log });
  } else if (sudahDiisi(db)) {
    console.log("Database sudah berisi data. Gunakan npm run demo:reset untuk mengisi ulang data contoh.");
  } else {
    await isiDataContoh(db, { log });
  }
  db.close();
  console.log("Selesai.");
}

utama().catch((error) => {
  console.error("Seed gagal:", error);
  process.exit(1);
});
