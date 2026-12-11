import { FormMobilBaru } from "@/components/form-mobil-baru";
import { JudulHalaman } from "@/components/ui";

export const metadata = { title: "Tambah mobil" };

export default function HalamanMobilBaru() {
  return (
    <>
      <JudulHalaman judul="Tambah mobil" keterangan="Setelah disimpan, Rara langsung memotong klip dan membuat video iklan tegak serta mendatar." />
      <FormMobilBaru />
    </>
  );
}
