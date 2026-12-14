import { test } from "node:test";
import assert from "node:assert/strict";
import { documentosOsSchema, salvarDocumentos } from "../src/lib/documentos-os.ts";

const entrada = {
  patrimonio: " 000123 ", nfCliente: "NF-01", nfRemessa: "", nfRetorno: "002",
  nfServico: "NFS-e 3", numeroFatura: "FAT/01",
};

test("valida documentos como texto, preserva zeros e transforma campos vazios em null", () => {
  const parsed = documentosOsSchema.parse(entrada);
  assert.equal(parsed.patrimonio, "000123");
  assert.equal(parsed.nfRetorno, "002");
  assert.equal(parsed.nfRemessa, null);
  assert.equal(documentosOsSchema.safeParse({ ...entrada, nfCliente: "a".repeat(101) }).success, false);
  assert.equal(documentosOsSchema.safeParse({ ...entrada, nfCliente: undefined }).success, false);
});

test("atualiza somente documentos da ordem e empresa ativa, incluindo após entrega", async () => {
  let atualizacao;
  const tx = { ordemServico: {
    async updateMany(args) { atualizacao = args; return { count: 1 }; },
  } };
  const dados = documentosOsSchema.parse({ ...entrada, status: "ABERTA" });
  assert.equal(await salvarDocumentos(tx, "empresa", "ordem", dados), "salvo");
  assert.deepEqual(atualizacao.where, { id: "ordem", empresaId: "empresa", status: { not: "CANCELADA" } });
  assert.deepEqual(atualizacao.data, dados);
  assert.equal(atualizacao.data.status, undefined);
});

test("não altera ordem cancelada ou de outra empresa", async () => {
  const tx = { ordemServico: {
    async updateMany() { return { count: 0 }; },
    async findFirst(args) {
      assert.deepEqual(args.where, { id: "ordem", empresaId: "empresa" });
      return { status: "CANCELADA" };
    },
  } };
  const dados = documentosOsSchema.parse(entrada);
  assert.equal(await salvarDocumentos(tx, "empresa", "ordem", dados), "finalizada");
  tx.ordemServico.findFirst = async () => null;
  assert.equal(await salvarDocumentos(tx, "empresa", "ordem", dados), "nao_encontrada");
});
