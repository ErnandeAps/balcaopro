import { test } from "node:test";
import assert from "node:assert/strict";
import { consultarCnpj } from "../src/lib/cnpj.ts";

test("consulta a BrasilAPI identificando o aplicativo e mapeia o endereço", async () => {
  const fetcher = async (url, options) => {
    assert.equal(url, "https://brasilapi.com.br/api/cnpj/v1/12345678000190");
    assert.equal(options.headers["User-Agent"], "BalcaoPro/1.0");
    assert.equal(options.headers.Accept, "application/json");
    return Response.json({
      razao_social: "Empresa de teste",
      cep: "01001000",
      descricao_tipo_de_logradouro: "RUA",
      logradouro: "TESTE",
      numero: "10",
      complemento: "Sala 1",
      bairro: "Centro",
      municipio: "São Paulo",
      uf: "SP",
      email: null,
    });
  };
  const result = await consultarCnpj("12345678000190", fetcher);
  assert.equal(result.status, 200);
  assert.deepEqual(result.dados, {
    nomeRazao: "Empresa de teste", telefone: "", email: "",
    cep: "01001000", logradouro: "RUA TESTE", numero: "10",
    complemento: "Sala 1", bairro: "Centro", cidade: "São Paulo", uf: "SP",
  });
});

test("informa CNPJ não encontrado e limite de consultas", async () => {
  for (const status of [404, 429]) {
    const result = await consultarCnpj("12345678000190", async () => new Response(null, { status }));
    assert.equal(result.status, status);
    assert.ok(result.erro);
  }
});

test("não aceita resposta inválida como consulta bem-sucedida", async () => {
  await assert.rejects(
    consultarCnpj("12345678000190", async () => Response.json({ razao_social: 123 })),
    /Resposta inválida/,
  );
});
