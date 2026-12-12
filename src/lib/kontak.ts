/**
 * Nomor HP Indonesia ke format internasional untuk wa.me dan tel:
 * "0812-3456-7890" → "6281234567890". Hasil null bila nomor terlalu pendek/panjang.
 */
export function nomorInternasional(nomor: string | null | undefined): string | null {
  let angka = (nomor ?? "").replace(/\D/g, "");
  if (angka.startsWith("0")) angka = `62${angka.slice(1)}`;
  else if (angka.startsWith("8")) angka = `62${angka}`;
  return /^\d{9,15}$/.test(angka) ? angka : null;
}

/** Tautan chat WhatsApp ke showroom, bisa dengan pesan pembuka yang sudah terisi. */
export function tautanWhatsApp(nomor: string | null | undefined, pesan?: string): string | null {
  const angka = nomorInternasional(nomor);
  if (!angka) return null;
  return `https://wa.me/${angka}${pesan ? `?text=${encodeURIComponent(pesan)}` : ""}`;
}

export function tautanTelepon(nomor: string | null | undefined): string | null {
  const angka = nomorInternasional(nomor);
  return angka ? `tel:+${angka}` : null;
}
