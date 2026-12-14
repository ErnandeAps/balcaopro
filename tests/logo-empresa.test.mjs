import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { prepararLogo } from "../src/lib/logo-empresa.ts";
import { limiteLogoBytes } from "../src/lib/limite-logo.ts";

test("valida e normaliza imagens PNG e JPEG para logo PNG", async () => {
  for (const [formato, tipo] of [["png", "image/png"], ["jpeg", "image/jpeg"]]) {
    const imagem = await sharp({ create: { width: 1200, height: 600, channels: 3, background: "red" } }).toFormat(formato).toBuffer();
    const resultado = await prepararLogo(new File([imagem], "logo", { type: tipo }));
    assert.ok(resultado);
    const metadata = await sharp(resultado).metadata();
    assert.equal(metadata.format, "png");
    assert.equal(metadata.width, 1024);
    assert.equal(metadata.height, 512);
  }
});

test("rejeita formatos não permitidos, tipo falso e arquivos acima do limite", async () => {
  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "white" } }).png().toBuffer();
  assert.equal(await prepararLogo(new File([png], "logo", { type: "image/svg+xml" })), null);
  assert.equal(await prepararLogo(new File([png], "logo", { type: "image/jpeg" })), null);
  assert.equal(await prepararLogo(new File([new Uint8Array(limiteLogoBytes + 1)], "logo", { type: "image/png" })), null);
  assert.equal(await prepararLogo(new File([], "logo", { type: "image/png" })), null);
});
