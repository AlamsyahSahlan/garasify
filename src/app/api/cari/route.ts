import { NextResponse } from "next/server";
import { cariCepat } from "@/server/kueri";
import { SesiTidakValid, wajibMasukApi } from "@/server/sesi";

export async function GET(request: Request) {
  let sid: number;
  try {
    sid = (await wajibMasukApi()).showroom_id;
  } catch (e) {
    if (e instanceof SesiTidakValid) return NextResponse.json({ pesan: e.message }, { status: 401 });
    throw e;
  }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  return NextResponse.json(cariCepat(sid, q));
}
