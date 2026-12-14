import sharp from "sharp";
import { limiteLogoBytes } from "./limite-logo.ts";

export async function prepararLogo(arquivo: File) {
  if (!["image/png", "image/jpeg"].includes(arquivo.type) || arquivo.size === 0 || arquivo.size > limiteLogoBytes) {
    return null;
  }
  const conteudo = Buffer.from(await arquivo.arrayBuffer());
  try {
    const imagem = sharp(conteudo, { limitInputPixels: 16_000_000, failOn: "warning" });
    const metadata = await imagem.metadata();
    if ((metadata.format !== "png" && metadata.format !== "jpeg") ||
        (arquivo.type === "image/png" && metadata.format !== "png") ||
        (arquivo.type === "image/jpeg" && metadata.format !== "jpeg")) return null;
    return await imagem.rotate().resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true }).png().toBuffer();
  } catch (error) {
    console.warn("Arquivo de logo inválido.", error instanceof Error ? error.message : error);
    return null;
  }
}
