import { test } from "node:test";
import assert from "node:assert/strict";
import { excluirVeiculoDaEmpresa, salvarVeiculoNaEmpresa } from "../src/lib/veiculos.ts";

const empresaId = "00000000-0000-4000-8000-000000000001";
const clienteId = "00000000-0000-4000-8000-000000000002";
const id = "00000000-0000-4000-8000-000000000003";
const dados = { id: "", clienteId, placa: "ABC1234", marca: "Marca" };

function transacao({ segmento = true, cliente = true, historico = false } = {}) {
  const calls = [];
  return {
    calls,
    empresa: {
      async findFirst() { return segmento ? { id: empresaId } : null; },
      async update(args) { calls.push(["increment", args]); return { ultimoCodigoVeiculo: 3 }; },
    },
    cliente: { async findFirst(args) { calls.push(["cliente", args]); return cliente ? { id: clienteId } : null; } },
    objetoAtendimento: {
      async create(args) { calls.push(["create", args]); },
      async updateMany(args) { calls.push(["update", args]); return { count: 1 }; },
      async findFirst(args) { calls.push(["find", args]); return { _count: { orcamentos: historico ? 1 : 0, ordensServico: 0 } }; },
      async deleteMany(args) { calls.push(["delete", args]); return { count: 1 }; },
    },
    async $queryRaw(parts) { calls.push(["lock", parts.join("?")]); return [{ id }]; },
  };
}

test("rejeita cliente de outra empresa antes de criar veículo", async () => {
  const tx = transacao({ cliente: false });
  assert.equal(await salvarVeiculoNaEmpresa(tx, empresaId, dados), "cliente_invalido");
  assert.deepEqual(tx.calls[0][1].where, { id: clienteId, empresaId });
  assert.equal(tx.calls.some(([name]) => name === "create"), false);
});

test("gera código na empresa ao criar e não o altera ao editar", async () => {
  const tx = transacao();
  assert.equal(await salvarVeiculoNaEmpresa(tx, empresaId, dados), "salvo");
  assert.deepEqual(tx.calls[1][1], {
    where: { id: empresaId },
    data: { ultimoCodigoVeiculo: { increment: 1 } },
    select: { ultimoCodigoVeiculo: true },
  });
  assert.equal(tx.calls[2][1].data.codigoVeiculo, 3);
  const editar = transacao();
  assert.equal(await salvarVeiculoNaEmpresa(editar, empresaId, { ...dados, id }), "salvo");
  assert.equal(editar.calls.some(([name]) => name === "increment"), false);
  assert.equal("codigoVeiculo" in editar.calls[1][1].data, false);
});

test("troca de proprietário atualiza apenas o veículo da empresa e mantém operações anteriores", async () => {
  const tx = transacao();
  assert.equal(await salvarVeiculoNaEmpresa(tx, empresaId, { ...dados, id }), "salvo");
  const update = tx.calls.find(([name]) => name === "update")[1];
  assert.deepEqual(update.where, { id, empresaId, tipo: "VEICULO" });
  assert.equal(update.data.clienteId, clienteId);
  assert.deepEqual(tx.calls.map(([name]) => name), ["cliente", "update"]);
});

test("impede exclusão de veículo com histórico após bloquear o registro", async () => {
  const tx = transacao({ historico: true });
  assert.equal(await excluirVeiculoDaEmpresa(tx, empresaId, id), "em_uso");
  assert.deepEqual(tx.calls.map(([name]) => name), ["lock", "find"]);
  assert.match(tx.calls[0][1], /FOR UPDATE/);
});

test("restringe operações ao segmento de veículos", async () => {
  const tx = transacao({ segmento: false });
  assert.equal(await salvarVeiculoNaEmpresa(tx, empresaId, dados), "segmento");
  assert.equal(await excluirVeiculoDaEmpresa(tx, empresaId, id), "segmento");
  assert.equal(tx.calls.length, 0);
});
