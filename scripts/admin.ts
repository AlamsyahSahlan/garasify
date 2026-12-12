import { muatEnv, pastikanEnvLocal } from "../src/server/env";

pastikanEnvLocal();
muatEnv();

const BANTUAN = `Perintah pengelola pembayaran:
  npm run admin -- daftar               lihat bukti bayar yang menunggu konfirmasi
  npm run admin -- setujui <id>         setujui dan aktifkan paket 30 hari
  npm run admin -- tolak <id> "alasan"  tolak dengan alasan`;

async function utama() {
  const [perintah, id, ...sisa] = process.argv.slice(2);
  const { getDb } = await import("../src/server/db");
  const { daftarPembayaranAdmin, setujuiPembayaran, tolakPembayaran } = await import("../src/server/langganan");
  const { PAKET } = await import("../src/lib/paket");
  const { formatRupiah } = await import("../src/lib/format");
  const db = getDb();
  let gagal = false;
  if (perintah === "daftar") {
    const menunggu = daftarPembayaranAdmin("menunggu_konfirmasi", db);
    if (!menunggu.length) console.log("Tidak ada bukti bayar yang menunggu konfirmasi.");
    for (const p of menunggu) {
      console.log(`#${p.id}  ${p.nama_showroom}  Paket ${PAKET[p.paket].nama}  ${formatRupiah(p.jumlah)}  ${p.dibuat_pada}  bukti: data/${p.bukti_path}${p.catatan ? `  catatan: ${p.catatan}` : ""}`);
    }
  } else if ((perintah === "setujui" || perintah === "tolak") && Number(id) > 0) {
    const hasil = perintah === "setujui" ? setujuiPembayaran(Number(id), db) : tolakPembayaran(Number(id), sisa.join(" "), db);
    console.log(hasil.pesan);
    gagal = !hasil.ok;
  } else {
    console.log(BANTUAN);
    gagal = true;
  }
  db.close();
  if (gagal) process.exit(1);
}

utama().catch((error) => {
  console.error("Perintah admin gagal:", error);
  process.exit(1);
});