import { test } from "node:test";
import assert from "node:assert/strict";
import { filtrarPecasPorNome } from "../src/lib/busca-pecas.ts";

const pecas = [
  { nome: "Cabeça térmica", codigoSku: "123" },
  { nome: "Cabeça térmica", codigoSku: "456" },
  { nome: "Fonte", codigoSku: "TERMICA" },
];

test("filtra pelo nome, sem diferenciar maiúsculas ou acentos", () => {
  assert.deepEqual(filtrarPecasPorNome(pecas, "  CABECA ter  "), pecas.slice(0, 2));
  assert.deepEqual(filtrarPecasPorNome(pecas, "termica"), pecas.slice(0, 2));
});

test("não pesquisa pelo código e retorna todas as peças para busca vazia", () => {
  assert.deepEqual(filtrarPecasPorNome(pecas, "123"), []);
  assert.deepEqual(filtrarPecasPorNome(pecas, " "), pecas);
});
