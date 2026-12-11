"use client";

import { useFormStatus } from "react-dom";

export function TombolKirim({ children, className = "tombol", proses = "Memproses...", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { proses?: string }) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} className={className} disabled={pending || rest.disabled} aria-busy={pending}>
      {pending ? proses : children}
    </button>
  );
}
