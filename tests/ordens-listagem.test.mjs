import { test } from "node:test";
import assert from "node:assert/strict";
import { filtroOrdensListagem } from "../src/lib/ordens-listagem.ts";

const empresaId = "00000000-0000-4000-8000-000000000001";

test("combina busca e status mantendo o isolamento da empresa", () => {
  const filtro = filtroOrdensListagem(empresaId, "  #42  ", "AGUARDANDO_FATURAMENTO");
  assert.equal(filtro.empresaId, empresaId);
  assert.equal(filtro.status, "AGUARDANDO_FATURAMENTO");
  assert.deepEqual(filtro.OR[0], { numeroSequencial: 42 });
});

test("ignora status inválido e busca em branco", () => {
  const filtro = filtroOrdensListagem(empresaId, "   ", "INVALIDO");
  assert.deepEqual(filtro, { empresaId });
});
