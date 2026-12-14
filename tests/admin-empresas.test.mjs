import { test } from "node:test";
import assert from "node:assert/strict";
import { excluirEmpresaSemDados } from "../src/lib/admin-empresas.ts";

const relations = [
  "mensalidades", "clientes", "objetos", "equipamentosCatalogo", "servicos", "pecas", "orcamentos",
  "ordensServico", "vendas", "movimentacoes", "categoriasFinanceiras",
  "contasFinanceiras", "lancamentos", "pagamentos",
];
const id = "00000000-0000-4000-8000-000000000001";

function transaction(counts = {}, exists = true, item = "") {
  const calls = [];
  return {
    calls,
    async $queryRaw(parts, value) {
      calls.push(["lock", parts.join("?"), value]);
      return exists ? [{ id }] : [];
    },
    empresa: {
      async findUniqueOrThrow(args) {
        calls.push(["count", args]);
        const selected = Object.keys(args.select._count.select);
        return { _count: Object.fromEntries(selected.map((key) => [key, counts[key] ?? 0])) };
      },
      async delete(args) { calls.push(["delete", args]); },
    },
    ...Object.fromEntries(["orcamentoItem", "osItem", "vendaBalcaoItem"].map((name) => [
      name, { async findFirst() { return item === name ? { id } : null; } },
    ])),
  };
}

test("exclui empresa sem dados após bloqueio e verificação dos vínculos operacionais", async () => {
  const tx = transaction();
  assert.equal(await excluirEmpresaSemDados(tx, id), "excluida");
  assert.deepEqual(tx.calls.map(([name]) => name), ["lock", "count", "delete"]);
  assert.match(tx.calls[0][1], /FOR UPDATE/);
  assert.deepEqual(Object.keys(tx.calls[1][1].select._count.select).sort(), [...relations].sort());
  assert.deepEqual(tx.calls[2][1], { where: { id } });
});

test("impede exclusão quando existem itens vinculados pelo identificador da empresa", async () => {
  for (const item of ["orcamentoItem", "osItem", "vendaBalcaoItem"]) {
    const tx = transaction({}, true, item);
    assert.equal(await excluirEmpresaSemDados(tx, id), "em_uso", item);
    assert.deepEqual(tx.calls.map(([name]) => name), ["lock", "count"]);
  }
});

test("impede exclusão quando qualquer tipo de dado operacional ou mensalidade existe", async () => {
  for (const relation of relations) {
    const tx = transaction({ [relation]: 1 });
    assert.equal(await excluirEmpresaSemDados(tx, id), "em_uso", relation);
    assert.deepEqual(tx.calls.map(([name]) => name), ["lock", "count"]);
  }
});

test("informa empresa inexistente sem tentar excluir", async () => {
  const tx = transaction({}, false);
  assert.equal(await excluirEmpresaSemDados(tx, id), "nao_encontrada");
  assert.deepEqual(tx.calls.map(([name]) => name), ["lock"]);
});
