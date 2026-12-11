import QRCode from "qrcode";

export async function svgQr(teks: string): Promise<string> {
  return QRCode.toString(teks, { type: "svg", margin: 1, color: { dark: "#1C1C1A", light: "#FFFFFF" }, errorCorrectionLevel: "M" });
}
