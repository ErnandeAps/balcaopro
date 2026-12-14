import { test } from "node:test";
import assert from "node:assert/strict";
import { buscarHistoricoEquipamento, buscarRelatorioOs } from "../src/lib/ordem-relatorio.ts";
import { camposEnderecoEmpresaSchema, linhasEnderecoEmpresa } from "../src/lib/empresa-endereco.ts";
import { dadosEtiquetaOs } from "../src/lib/etiqueta-os.ts";

const empresaId = "empresa";
const ordemId = "ordem";

function transacao(ordem) {
  const calls = [];
  return {
    calls,
    ordemServico: { async findFirst(args) { calls.push(["ordem", args]); return ordem; } },
    empresa: { async findFirst(args) { calls.push(["empresa", args]); return { nomeFantasia: "Empresa" }; } },
    cliente: { async findFirst(args) { calls.push(["cliente", args]); return { nomeRazao: "Cliente" }; } },
    objetoAtendimento: { async findFirst(args) { calls.push(["objeto", args]); return { tipo: "EQUIPAMENTO" }; } },
    usuarioEmpresa: { async findFirst(args) { calls.push(["tecnico", args]); return { usuario: { name: "Técnico" } }; } },
  };
}

test("restringe a ordem, seus itens e dados relacionados à empresa ativa", async () => {
  const tx = transacao({ clienteId: "cliente", objetoId: "objeto", tecnicoId: "tecnico", itens: [] });
  const relatorio = await buscarRelatorioOs(tx, empresaId, ordemId);
  assert.equal(relatorio.cliente.nomeRazao, "Cliente");
  assert.deepEqual(tx.calls[0][1].where, { id: ordemId, empresaId });
  assert.deepEqual(tx.calls[0][1].include.itens.where, { empresaId });
  assert.deepEqual(tx.calls.find(([name]) => name === "cliente")[1].where, { id: "cliente", empresaId });
  assert.deepEqual(tx.calls.find(([name]) => name === "objeto")[1].where, { id: "objeto", empresaId });
  assert.deepEqual(tx.calls.find(([name]) => name === "tecnico")[1].where, { empresaId, usuarioId: "tecnico" });
});

test("não busca dados associados quando a ordem não pertence à empresa", async () => {
  const tx = transacao(null);
  assert.equal(await buscarRelatorioOs(tx, empresaId, ordemId), null);
  assert.deepEqual(tx.calls.map(([name]) => name), ["ordem"]);
});

test("rejeita ordem com cliente ou equipamento fora da empresa", async () => {
  const tx = transacao({ clienteId: "cliente", objetoId: "objeto", tecnicoId: null, itens: [] });
  tx.objetoAtendimento.findFirst = async () => null;
  await assert.rejects(() => buscarRelatorioOs(tx, empresaId, ordemId), /não foram encontrados nesta empresa/);
});

test("busca histórico pela série na empresa e limita aos registros mais recentes", async () => {
  let consulta;
  const historico = [{ id: "os-1" }];
  const tx = {
    ordemServico: {
      async findMany(args) {
        consulta = args;
        return historico;
      },
    },
  };

  assert.deepEqual(await buscarHistoricoEquipamento(tx, empresaId, "SERIE-123"), historico);
  assert.deepEqual(consulta.where, {
    empresaId,
    objeto: {
      is: {
        tipo: "EQUIPAMENTO",
        identificadorPrincipal: { equals: "SERIE-123", mode: "insensitive" },
      },
    },
  });

  assert.deepEqual(consulta.orderBy, { dataEntrada: "desc" });
  assert.equal(consulta.take, 100);
});

test("formata o endereço da empresa em duas linhas na ordem do relatório", () => {
  assert.deepEqual(linhasEnderecoEmpresa({
    logradouro: "Rua A", numero: "10", complemento: "Sala 2",
    bairro: "Centro", cidade: "Natal", uf: "RN", cep: "59000-000",
  }), {
    rua: "Rua A, 10, Sala 2 - Centro",
    cidadeCep: "Natal / RN - CEP: 59000-000",
  });
  assert.deepEqual(linhasEnderecoEmpresa(null), {
    rua: "Endereço não informado",
    cidadeCep: "Cidade / UF não informada - CEP: Não informado",
  });
  assert.deepEqual(linhasEnderecoEmpresa({ bairro: "Centro", uf: "RN" }), {
    rua: "Centro",
    cidadeCep: "RN - CEP: Não informado",
  });
});

test("valida os campos de endereço e normaliza a UF no cadastro", () => {
  const dados = { logradouro: "", numero: "", complemento: "", bairro: "", cidade: "", uf: " rn ", cep: "" };
  assert.equal(camposEnderecoEmpresaSchema.parse(dados).uf, "RN");
  assert.equal(camposEnderecoEmpresaSchema.safeParse({ ...dados, uf: "ABC" }).success, false);
});

test("prepara a etiqueta com dados da OS e telefones, respeitando o fuso de São Paulo", () => {
  assert.deepEqual(dadosEtiquetaOs({
    empresa: { nomeFantasia: "Empresa", telefone: "123", whatsapp: "456" },
    cliente: { nomeRazao: "Cliente", telefone: null, whatsapp: "789" },
    ordem: { numeroSequencial: 42, dataEntrada: new Date("2026-12-13T01:00:00Z") },
    objeto: { tipo: "EQUIPAMENTO", identificadorPrincipal: "SERIE-1" },
  }), {
    empresa: "Empresa", numero: "42", data: "12/12/2026", cliente: "Cliente",
    telefoneCliente: "789", serie: "SERIE-1", telefoneEmpresa: "123 - 456",
  });
});

test("indica dados ausentes na etiqueta sem inventar série ou telefone", () => {
  const dados = dadosEtiquetaOs({
    empresa: { nomeFantasia: "Empresa", telefone: "123", whatsapp: "123" },
    cliente: { nomeRazao: "Cliente", telefone: null, whatsapp: null },
    ordem: { numeroSequencial: 1, dataEntrada: new Date("2026-12-13T15:00:00Z") },
    objeto: null,
  });
  assert.equal(dados.serie, "Não informada");
  assert.equal(dados.telefoneCliente, "Não informado");
  assert.equal(dados.telefoneEmpresa, "123");
});
