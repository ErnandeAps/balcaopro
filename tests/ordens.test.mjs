import { test } from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { adicionarItemOs, atualizarDescontoOs, mudarStatusOs, salvarOrdem } from "../src/lib/ordens.ts";

const decimal = (n) => new Prisma.Decimal(n);
const empresaId = "00000000-0000-4000-8000-000000000001";
const osId = "00000000-0000-4000-8000-000000000002";
const pecaId = "00000000-0000-4000-8000-000000000003";
const categoryId = "00000000-0000-4000-8000-000000000004";
const contaId = "00000000-0000-4000-8000-000000000005";

function transacao(status, itens = [], valor = "0") {
  const calls = [];
  const ordem = { id: osId, numeroSequencial: 1, clienteId: "cliente", status, itens, desconto: decimal(0), valorTotal: decimal(valor) };
  return {
    calls,
    async $queryRaw() { calls.push(["lock"]); return []; },
    ordemServico: {
      async findFirst() { return ordem; },
      async update(args) { calls.push(["ordem", args.data]); },
    },
    osItem: {
      async create(args) { calls.push(["item", args.data]); },
      async update(args) { calls.push(["itemUpdate", args.data]); },
      async updateMany(args) { calls.push(["itemsUpdate", args.data]); },
    },
    pecaProduto: {
      async findFirst() { return { id: pecaId, nome: "Peça", precoCusto: decimal(5) }; },
      async updateMany(args) { calls.push(["estoque", args.data]); return { count: 1 }; },
    },
    servicoCatalogo: { async findFirst() { return { id: "servico", nome: "Serviço", garantiaDias: 90 }; } },
    movimentacaoEstoque: {
      async create(args) { calls.push(["movimento", args.data]); },
      async findMany() { return []; },
    },
    categoriaFinanceira: { async findFirst() { return { id: categoryId }; } },
    contaFinanceira: { async findFirst() { return { id: contaId }; } },
    lancamentoFinanceiro: {
      async create(args) { calls.push(["lancamento", args.data]); },
      async updateMany(args) { calls.push(["cancelar", args.data]); },
    },
  };
}
const status = (destino) => ({ osId, destino, categoriaId: null, contaId: null, dataVencimento: null });

test("aceita aguardando faturamento como status operacional", async () => {
  const tx = transacao("EM_EXECUCAO");
  assert.equal(await mudarStatusOs(tx, empresaId, status("AGUARDANDO_FATURAMENTO")), "salvo");
  assert.deepEqual(tx.calls, [["lock"], ["ordem", { status: "AGUARDANDO_FATURAMENTO" }]]);
});

test("conclusão baixa peças mesmo sem checar saldo e não permite repetição", async () => {
  const tx = transacao("EM_EXECUCAO", [{ id: "item", tipo: "PECA", pecaId, quantidade: decimal(3), estoqueBaixado: false }]);
  assert.equal(await mudarStatusOs(tx, empresaId, status("CONCLUIDA")), "salvo");
  assert.equal(tx.calls.find(([name]) => name === "estoque")[1].estoqueAtual.decrement.toString(), "3");
  assert.equal(tx.calls.find(([name]) => name === "movimento")[1].tipo, "SAIDA_OS");
  const repetida = transacao("CONCLUIDA");
  assert.equal(await mudarStatusOs(repetida, empresaId, status("CONCLUIDA")), "status_invalido");
});

test("entrega requer cobrança para valor positivo e calcula maior garantia dos serviços", async () => {
  const itens = [{ tipo: "SERVICO", garantiaDias: 30 }, { tipo: "SERVICO", garantiaDias: 90 }, { tipo: "PECA", garantiaDias: null }];
  const tx = transacao("CONCLUIDA", itens, "100");
  assert.equal(await mudarStatusOs(tx, empresaId, status("ENTREGUE")), "cobranca_invalida");
  const entrega = { ...status("ENTREGUE"), categoriaId: categoryId, contaId, dataVencimento: new Date("2026-12-30T00:00:00Z") };
  const agora = new Date("2026-01-01T12:00:00Z");
  assert.equal(await mudarStatusOs(tx, empresaId, entrega, agora), "salvo");
  assert.equal(tx.calls.filter(([name]) => name === "lancamento").length, 1);
  assert.equal(tx.calls.find(([name]) => name === "lancamento")[1].origemOsAutomatica, true);
  const atualizacao = tx.calls.find(([name]) => name === "ordem")[1];
  assert.equal(atualizacao.dataGarantiaAte.toISOString(), "2026-04-01T12:00:00.000Z");
  assert.equal(atualizacao.dataEntrega.toISOString(), agora.toISOString());
});

test("aguarda retirada somente após conclusão, sem movimentar estoque ou financeiro", async () => {
  const concluida = transacao("CONCLUIDA");
  assert.equal(await mudarStatusOs(concluida, empresaId, status("AGUARDANDO_RETIRADA")), "salvo");
  assert.deepEqual(concluida.calls, [["lock"], ["ordem", { status: "AGUARDANDO_RETIRADA" }]]);
  const aberta = transacao("ABERTA");
  assert.equal(await mudarStatusOs(aberta, empresaId, status("AGUARDANDO_RETIRADA")), "status_invalido");
});

test("ordem aguardando retirada pode ser entregue ou cancelada, mas não reaberta", async () => {
  const aguardando = transacao("AGUARDANDO_RETIRADA", [{ tipo: "SERVICO", garantiaDias: 30 }], "100");
  assert.equal(await mudarStatusOs(aguardando, empresaId, status("CONCLUIDA")), "status_invalido");
  assert.equal(await mudarStatusOs(aguardando, empresaId, status("ABERTA")), "status_invalido");
  assert.equal(await mudarStatusOs(aguardando, empresaId, status("ENTREGUE")), "cobranca_invalida");
  const entrega = { ...status("ENTREGUE"), categoriaId: categoryId, contaId, dataVencimento: new Date("2026-12-30T00:00:00Z") };
  assert.equal(await mudarStatusOs(aguardando, empresaId, entrega), "salvo");
  assert.equal(aguardando.calls.filter(([name]) => name === "lancamento").length, 1);
  const cancelada = transacao("AGUARDANDO_RETIRADA");
  assert.equal(await mudarStatusOs(cancelada, empresaId, status("CANCELADA")), "salvo");
  assert.equal(cancelada.calls.find(([name]) => name === "ordem")[1].status, "CANCELADA");
});

test("ordem aguardando retirada mantém bloqueio de itens", async () => {
  const tx = transacao("AGUARDANDO_RETIRADA");
  const dados = { osId, tipo: "PECA", catalogoId: pecaId, quantidade: "1", valorUnitario: "10.00", tecnicoExecutorId: null };
  assert.equal(await adicionarItemOs(tx, empresaId, dados), "finalizada");
  assert.deepEqual(tx.calls, [["lock"]]);
});

test("não altera itens após conclusão e não cria movimentos de estoque", async () => {
  const tx = transacao("CONCLUIDA");
  const dados = { osId, tipo: "PECA", catalogoId: pecaId, quantidade: "1", valorUnitario: "10.00", tecnicoExecutorId: null };
  assert.equal(await adicionarItemOs(tx, empresaId, dados), "finalizada");
  assert.deepEqual(tx.calls.map(([name]) => name), ["lock"]);
});

test("adiciona serviço com total decimal e registra garantia no momento da inclusão", async () => {
  const tx = transacao("ABERTA");
  const dados = { osId, tipo: "SERVICO", catalogoId: "servico", quantidade: "1.5", valorUnitario: "12.34", tecnicoExecutorId: null };
  assert.equal(await adicionarItemOs(tx, empresaId, dados), "salvo");
  const item = tx.calls.find(([name]) => name === "item")[1];
  assert.equal(item.valorTotal.toFixed(2), "18.51");
  assert.equal(item.garantiaDias, 90);
});

test("salva o desconto diretamente e atualiza o total da ordem", async () => {
  const calls = [];
  const ordem = {
    id: osId, status: "ABERTA", desconto: decimal(0),
    itens: [{ tipo: "SERVICO", valorTotal: decimal("80.00") }, { tipo: "PECA", valorTotal: decimal("20.00") }],
  };
  const tx = {
    async $queryRaw() {},
    ordemServico: {
      async findFirst() { return ordem; },
      async update(args) { calls.push(args.data); },
    },
  };

  assert.equal(await atualizarDescontoOs(tx, empresaId, osId, "15.50"), "salvo");
  assert.equal(calls[0].desconto.toFixed(2), "15.50");
  assert.equal(calls[0].valorServicos.toFixed(2), "80.00");
  assert.equal(calls[0].valorPecas.toFixed(2), "20.00");
  assert.equal(calls[0].valorTotal.toFixed(2), "84.50");

  assert.equal(await atualizarDescontoOs(tx, empresaId, osId, "100.01"), "desconto_invalido");
  ordem.status = "ENTREGUE";
  assert.equal(await atualizarDescontoOs(tx, empresaId, osId, "10"), "finalizada");
  assert.equal(calls.length, 1);
});

test("aplica desconto em valor ao total da OS e rejeita desconto maior que os itens", async () => {
  const updates = [];
  const ordem = {
    id: osId, numeroSequencial: 1, clienteId: "cliente", objetoId: null, tecnicoId: null,
    status: "ABERTA", itens: [{ tipo: "SERVICO", valorTotal: decimal("100.00") }],
    desconto: decimal(0),
  };
  const tx = {
    async $queryRaw() {},
    ordemServico: {
      async findFirst() { return ordem; },
      async update(args) { updates.push(args.data); },
    },
    cliente: { async findFirst() { return { ativo: true }; } },
  };
  const dados = {
    id: osId, clienteId: "cliente", objetoId: null, tecnicoId: null,
    defeitoRelatado: "Reparo", laudoTecnico: null, dataPrevisao: null, quilometragemEntrada: null,
    estado: null, combustivel: null, avarias: null, acessorios: null,
    equipamentoSerie: "", equipamentoCatalogoId: "", equipamentoMarca: "", equipamentoModelo: "",
    desconto: "15.50", patrimonio: null, nfCliente: null, nfRemessa: null,
    nfRetorno: null, nfServico: null, numeroFatura: null,
  };

  assert.deepEqual(await salvarOrdem(tx, empresaId, dados), { id: osId });
  assert.equal(String(updates[0].desconto), "15.50");
  assert.equal(updates[0].valorTotal.toFixed(2), "84.50");

  updates.length = 0;
  assert.deepEqual(await salvarOrdem(tx, empresaId, { ...dados, desconto: "100.01" }), { erro: "desconto_invalido" });
  assert.equal(updates.length, 0);
});

test("cancelamento interrompe caso histórico de estoque não corresponda às baixas", async () => {
  const tx = transacao("CONCLUIDA", [{ tipo: "PECA", pecaId, quantidade: decimal(1), estoqueBaixado: true }]);
  assert.equal(await mudarStatusOs(tx, empresaId, status("CANCELADA")), "estoque_inconsistente");
  assert.equal(tx.calls.some(([name]) => ["estoque", "cancelar", "ordem"].includes(name)), false);
});

test("registra cópia do modelo do catálogo no equipamento do cliente", async () => {
  const calls = [];
  const tx = {
    cliente: { async findFirst() { return { ativo: true }; } },
    empresa: {
      async findFirst() { return { segmento: "ASSISTENCIA_TECNICA" }; },
      async update() { return { ultimoNumeroOs: 1 }; },
    },
    objetoAtendimento: {
      async findFirst() { return null; },
      async create(args) { calls.push(args.data); return { id: "objeto" }; },
    },
    equipamentoCatalogo: {
      async findFirst(args) {
        assert.deepEqual(args.where, { id: "catalogo", empresaId, ativo: true });
        return { descricao: "Impressora", marca: "Marca", modelo: "Modelo" };
      },
    },
    ordemServico: { async create(args) { calls.push(args.data); return { id: osId }; } },
  };
  const dados = {
    id: "", clienteId: "cliente", objetoId: null, tecnicoId: null, desconto: "0",
    equipamentoSerie: "123", equipamentoCatalogoId: "catalogo", equipamentoMarca: "", equipamentoModelo: "",
  };
  assert.deepEqual(await salvarOrdem(tx, empresaId, dados), { id: osId });
  assert.equal(calls[0].identificadorPrincipal, "123");
  assert.equal(calls[0].descricao, "Impressora");
  assert.equal(calls[0].marca, "Marca");
  assert.equal(calls[0].modelo, "Modelo");
  assert.equal(calls[1].objetoId, "objeto");
  tx.equipamentoCatalogo.findFirst = async () => null;
  assert.deepEqual(await salvarOrdem(tx, empresaId, dados), { erro: "equipamento_invalido" });
  assert.equal(calls.length, 2);
});

test("registra patrimônio e documentos na criação da ordem", async () => {
  let criada;
  const tx = {
    cliente: { async findFirst() { return { ativo: true }; } },
    empresa: { async update() { return { ultimoNumeroOs: 1 }; } },
    ordemServico: { async create(args) { criada = args.data; return { id: osId }; } },
  };
  const dados = {
    id: "", clienteId: "cliente", objetoId: null, tecnicoId: null, desconto: "0",
    equipamentoSerie: "", patrimonio: "001", nfCliente: "NF-01", nfRemessa: null,
    nfRetorno: "002", nfServico: null, numeroFatura: "F-01",
  };
  assert.deepEqual(await salvarOrdem(tx, empresaId, dados), { id: osId });
  assert.equal(criada.patrimonio, "001");
  assert.equal(criada.nfCliente, "NF-01");
  assert.equal(criada.nfRemessa, null);
  assert.equal(criada.nfRetorno, "002");
  assert.equal(criada.nfServico, null);
  assert.equal(criada.numeroFatura, "F-01");
});

test("altera a série criando uma cópia e preservando o equipamento ligado às ordens anteriores", async () => {
  const calls = [];
  const original = {
    id: "objeto-antigo", clienteId: "cliente", tipo: "EQUIPAMENTO",
    identificadorPrincipal: "SERIE-ANTIGA", descricao: "Impressora",
    marca: "Marca", modelo: "Modelo", identificadorSecundario: null,
    anoFabricacao: null, anoModelo: null, cor: null, versao: null, chassi: null,
    renavam: null, combustivel: null, motorizacao: null, cambio: null,
    quilometragemHorimetro: null, acessoriosPadrao: null, observacoes: null,
  };
  const ordem = {
    id: osId, numeroSequencial: 1, clienteId: "cliente", objetoId: original.id,
    tecnicoId: null, status: "ABERTA", itens: [], desconto: decimal(0),
  };
  const tx = {
    async $queryRaw() {},
    cliente: { async findFirst() { return { ativo: true }; } },
    empresa: { async findFirst() { return { segmento: "ASSISTENCIA_TECNICA" }; } },
    ordemServico: {
      async findFirst() { return ordem; },
      async update(args) { calls.push(["ordem", args.data]); },
    },
    objetoAtendimento: {
      async findFirst(args) {
        if (args.where.id?.not) return null;
        if (args.select?.clienteId) return { clienteId: original.clienteId };
        return original;
      },
      async create(args) { calls.push(["objeto", args.data]); return { id: "objeto-novo" }; },
    },
  };
  const dados = {
    id: osId, clienteId: "cliente", objetoId: original.id, tecnicoId: null, desconto: "0",
    defeitoRelatado: "Falha", laudoTecnico: null, dataPrevisao: null,
    quilometragemEntrada: null, estado: null, combustivel: null, avarias: null, acessorios: null,
    equipamentoSerie: "SERIE-NOVA", equipamentoCatalogoId: "", equipamentoMarca: "", equipamentoModelo: "",
  };
  assert.deepEqual(await salvarOrdem(tx, empresaId, dados), { id: osId });
  const clone = calls.find(([name]) => name === "objeto")[1];
  assert.equal(clone.identificadorPrincipal, "SERIE-NOVA");
  assert.equal(clone.marca, original.marca);
  assert.equal(calls.find(([name]) => name === "ordem")[1].objetoId, "objeto-novo");
  assert.equal(original.identificadorPrincipal, "SERIE-ANTIGA");
});

test("permite reutilizar a série de outro equipamento ao editar a OS sem alterar o histórico", async () => {
  const original = { id: "objeto-antigo", clienteId: "cliente", tipo: "EQUIPAMENTO", identificadorPrincipal: "SERIE-ANTIGA" };
  const ordem = { id: osId, numeroSequencial: 1, clienteId: "cliente", objetoId: original.id, tecnicoId: null, status: "ABERTA", itens: [], desconto: decimal(0) };
  const calls = [];
  const tx = {
    async $queryRaw() {},
    cliente: { async findFirst() { return { ativo: true }; } },
    empresa: { async findFirst() { return { segmento: "ASSISTENCIA_TECNICA" }; } },
    ordemServico: { async findFirst() { return ordem; }, async update(args) { calls.push(["ordem", args.data]); } },
    objetoAtendimento: {
      async findFirst(args) {
        if (args.select?.clienteId) return { clienteId: original.clienteId };
        return original;
      },
      async create(args) { calls.push(["objeto", args.data]); return { id: "objeto-copiado" }; },
    },
  };
  const dados = {
    id: osId, clienteId: "cliente", objetoId: original.id, tecnicoId: null, desconto: "0",
    defeitoRelatado: "Falha", laudoTecnico: null, dataPrevisao: null,
    quilometragemEntrada: null, estado: null, combustivel: null, avarias: null, acessorios: null,
    equipamentoSerie: "SERIE-OUTRA", equipamentoCatalogoId: "", equipamentoMarca: "", equipamentoModelo: "",
  };
  assert.deepEqual(await salvarOrdem(tx, empresaId, dados), { id: osId });
  assert.equal(calls.find(([name]) => name === "objeto")[1].identificadorPrincipal, "SERIE-OUTRA");
  assert.equal(calls.find(([name]) => name === "ordem")[1].objetoId, "objeto-copiado");
  assert.equal(original.identificadorPrincipal, "SERIE-ANTIGA");
});

test("permite a mesma série em ordens de serviço de clientes diferentes", async () => {
  const calls = [];
  const tx = {
    cliente: { async findFirst() { return { ativo: true }; } },
    empresa: {
      async findFirst() { return { segmento: "ASSISTENCIA_TECNICA" }; },
      async update() { return { ultimoNumeroOs: 2 }; },
    },
    equipamentoCatalogo: {
      async findFirst() { return { descricao: "Impressora", marca: "Marca", modelo: "Modelo" }; },
    },
    objetoAtendimento: {
      async create(args) { calls.push(["objeto", args.data]); return { id: "objeto-outro-cliente" }; },
    },
    ordemServico: { async create(args) { calls.push(["ordem", args.data]); return { id: "outra-os" }; } },
  };
  const dados = {
    id: "", clienteId: "outro-cliente", objetoId: null, tecnicoId: null, desconto: "0",
    defeitoRelatado: "Falha", laudoTecnico: null, dataPrevisao: null,
    quilometragemEntrada: null, estado: null, combustivel: null, avarias: null, acessorios: null,
    equipamentoSerie: "SERIE-123", equipamentoCatalogoId: "catalogo", equipamentoMarca: "", equipamentoModelo: "",
  };
  assert.deepEqual(await salvarOrdem(tx, empresaId, dados), { id: "outra-os" });
  assert.equal(calls.find(([name]) => name === "objeto")[1].identificadorPrincipal, "SERIE-123");
  assert.equal(calls.find(([name]) => name === "objeto")[1].clienteId, "outro-cliente");
  assert.equal(calls.find(([name]) => name === "ordem")[1].objetoId, "objeto-outro-cliente");
});
