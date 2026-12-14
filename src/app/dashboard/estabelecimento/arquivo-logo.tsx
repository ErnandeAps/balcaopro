"use client";

import { limiteLogoBytes } from "@/lib/limite-logo";

export function ArquivoLogo() {
  return <input className="form-input" type="file" name="logo" accept="image/png,image/jpeg" required onChange={(event) => {
    const arquivo = event.currentTarget.files?.[0];
    event.currentTarget.setCustomValidity(arquivo && arquivo.size > limiteLogoBytes ? "A logo deve ter no máximo 512 KB." : "");
  }} />;
}
