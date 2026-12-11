"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Memperbarui data halaman dari server setiap beberapa detik selama tab terlihat. */
export function Penyegar({ detik = 4 }: { detik?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, detik * 1000);
    return () => clearInterval(id);
  }, [router, detik]);
  return null;
}
