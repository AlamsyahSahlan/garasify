import { muatEnv, pastikanEnvLocal } from "../src/server/env";

pastikanEnvLocal();
muatEnv();

/** Cadangan lupa kata sandi bila Telegram pemilik belum tertaut: npm run reset-sandi -- email@contoh.com SandiBaru123 */
async function utama() {
  const [email, sandi] = process.argv.slice(2);
  if (!email || !sandi) {
    console.log("Cara pakai: npm run reset-sandi -- email@contoh.com SandiBaru123");
    process.exit(1);
  }
  const { getDb } = await import("../src/server/db");
  const { resetSandiLangsung } = await import("../src/server/auth");
  const db = getDb();
  const hasil = resetSandiLangsung(email, sandi, db);
  db.close();
  console.log(hasil.pesan);
  if (!hasil.ok) process.exit(1);
}

utama().catch((error) => {
  console.error("Reset kata sandi gagal:", error);
  process.exit(1);
});