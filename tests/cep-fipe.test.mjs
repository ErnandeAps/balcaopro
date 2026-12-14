import { test } from "node:test";
import assert from "node:assert/strict";
import { consultarCep } from "../src/lib/cep.ts";
import { consultarFipe } from "../src/lib/fipe.ts";
import { aplicarEnderecoCep } from "../src/lib/endereco-cep.ts";

test("consulta o CEP e mapeia somente os campos de endereço", async () => {
  const result = await consultarCep("01001000", async (url, options) => {
    assert.equal(url, "https://brasilapi.com.br/api/cep/v2/01001000");
    assert.equal(options.headers["User-Agent"], "BalcaoPro/1.0");
    return Response.json({ street: "Praça da Sé", neighborhood: "Sé", city: "São Paulo", state: "SP" });
  });
  assert.deepEqual(result, { status: 200, dados: { logradouro: "Praça da Sé", bairro: "Sé", cidade: "São Paulo", uf: "SP" } });
  assert.equal((await consultarCep("01001000", async () => new Response(null, { status: 404 }))).status, 404);
  await assert.rejects(consultarCep("01001000", async () => Response.json({ city: 3 })), /Resposta inválida/);
});

test("não sobrescreve edições feitas durante a consulta nem outro CEP", () => {
  const inicial = { cep: "01001-000", logradouro: "Antigo", bairro: "", cidade: "", uf: "", numero: "12" };
  const dados = { logradouro: "Praça da Sé", bairro: "Sé", cidade: "São Paulo", uf: "SP" };
  const atual = { ...inicial, logradouro: "Editado", numero: "99" };
  assert.deepEqual(aplicarEnderecoCep(atual, inicial, dados, "01001000"), { ...atual, bairro: "Sé", cidade: "São Paulo", uf: "SP" });
  const outroCep = { ...atual, cep: "20000000" };
  assert.equal(aplicarEnderecoCep(outroCep, inicial, dados, "01001000"), outroCep);
  assert.equal(aplicarEnderecoCep(inicial, inicial, { ...dados, logradouro: "" }, "01001000").logradouro, "");
});

test("consulta marcas e modelos FIPE sem enviar dados do cliente", async () => {
  const calls = [];
  const fetcher = async (url) => {
    calls.push(url);
    return Response.json(url.endsWith("/modelos")
      ? { modelos: [{ codigo: 9, nome: "Modelo versão" }] }
      : [{ codigo: "59", nome: "Marca" }]);
  };
  assert.deepEqual((await consultarFipe("carros", undefined, fetcher)).dados, [{ codigo: "59", nome: "Marca" }]);
  assert.deepEqual((await consultarFipe("carros", "59", fetcher)).dados, [{ codigo: "9", nome: "Modelo versão" }]);
  assert.deepEqual(calls, [
    "https://parallelum.com.br/fipe/api/v1/carros/marcas",
    "https://parallelum.com.br/fipe/api/v1/carros/marcas/59/modelos",
  ]);
  assert.equal((await consultarFipe("motos", undefined, async () => new Response(null, { status: 429 }))).status, 429);
  await assert.rejects(consultarFipe("carros", "59", async () => Response.json({ modelos: [{ codigo: "x", nome: "Inválido" }] })), /Resposta inválida/);
});
