import { Prisma, type Prisma as PrismaTypes } from "@prisma/client";
import type { z } from "zod";
import type { itemOsSchema, ordemSchema, statusOsSchema } from "./ordem-validacao";

type Tx = PrismaTypes.TransactionClient;
type OrdemDados = z.output<typeof ordemSchema>;
type ItemDados = z.output<typeof itemOsSchema>;
type StatusDados = z.output<typeof statusOsSchema>;
const finalizados = ["CONCLUIDA", "AGUARDANDO_RETIRADA", "ENTREGUE", "CANCELADA"];
const limite = new Prisma.Decimal("99999999.99");

async function bloquearOrdem(tx: Tx, empresaId: string, id: string) {
  await tx.$queryRaw`SELECT id FROM ordens_servico WHERE id = ${id}::uuid AND empresa_id = ${empresaId}::uuid FOR UPDATE`;
  return tx.ordemServico.findFirst({
    where: { id, empresaId },
    include: { itens: { where: { empresaId } } },
  });
}

async function tecnicoValido(tx: Tx, empresaId: string, tecnicoId: string | null) {
  if (!tecnicoId) return true;
  return Boolean(await tx.usuarioEmpresa.findFirst({
    where: { empresaId, usuarioId: tecnicoId, ativo: true, perfil: "TECNICO_MECANICO", usuario: { ativo: true } },
    select: { id: true },
  }));
}

function totais(itens: { tipo: string; valorTotal: Prisma.Decimal }[], desconto: Prisma.Decimal) {
  const servicos = itens.filter((item) => item.tipo === "SERVICO").reduce((v, item) => v.plus(item.valorTotal), new Prisma.Decimal(0));
  const pecas = itens.filter((item) => item.tipo === "PECA").reduce((v, item) => v.plus(item.valorTotal), new Prisma.Decimal(0));
  const total = servicos.plus(pecas).minus(desconto);
  if (total.lt(0) || total.gt(limite) || servicos.gt(limite) || pecas.gt(limite)) return null;
  return { valorServicos: servicos, valorPecas: pecas, valorTotal: total };
}

export async function salvarOrdem(tx: Tx, empresaId: string, dados: OrdemDados) {
  const atual = dados.id ? await bloquearOrdem(tx, empresaId, dados.id) : null;
  if (dados.id && !atual) return { erro: "nao_encontrada" } as const;
  if (atual && finalizados.includes(atual.status)) return { erro: "finalizada" } as const;
  const cliente = await tx.cliente.findFirst({ where: { id: dados.clienteId, empresaId }, select: { ativo: true } });
  if (!cliente || (!cliente.ativo && atual?.clienteId !== dados.clienteId)) return { erro: "cliente_invalido" } as const;
  if (dados.tecnicoId !== atual?.tecnicoId && !await tecnicoValido(tx, empresaId, dados.tecnicoId)) return { erro: "tecnico_invalido" } as const;
  const valores = totais(atual?.itens ?? [], new Prisma.Decimal(dados.desconto));
  if (!valores) return { erro: "desconto_invalido" } as const;
  let objetoId = dados.objetoId;
  if (objetoId) {
    const objeto = await tx.objetoAtendimento.findFirst({ where: { id: objetoId, empresaId }, select: { clienteId: true } });
    if (!objeto || (objeto.clienteId !== dados.clienteId && !(atual?.objetoId === objetoId && atual.clienteId === dados.clienteId))) {
      return { erro: "objeto_invalido" } as const;
    }
  }
  if (dados.equipamentoSerie) {
    const empresa = await tx.empresa.findFirst({ where: { id: empresaId }, select: { segmento: true } });
    if (!empresa || empresa.segmento === "AUTO_PECAS_OFICINA") return { erro: "objeto_invalido" } as const;
    const equipamentoAtual = objetoId
      ? await tx.objetoAtendimento.findFirst({ where: { id: objetoId, empresaId, tipo: "EQUIPAMENTO" } })
      : null;
    if (objetoId && (!equipamentoAtual || atual?.objetoId !== objetoId)) return { erro: "objeto_invalido" } as const;

    if (equipamentoAtual) {
      if (equipamentoAtual.identificadorPrincipal.toLocaleLowerCase("pt-BR") !== dados.equipamentoSerie.toLocaleLowerCase("pt-BR")) {
        const copia = await tx.objetoAtendimento.create({ data: {
          empresaId, clienteId: dados.clienteId, tipo: "EQUIPAMENTO",
          identificadorPrincipal: dados.equipamentoSerie,
          identificadorSecundario: equipamentoAtual.identificadorSecundario,
          descricao: equipamentoAtual.descricao, marca: equipamentoAtual.marca, modelo: equipamentoAtual.modelo,
          anoFabricacao: equipamentoAtual.anoFabricacao, anoModelo: equipamentoAtual.anoModelo,
          cor: equipamentoAtual.cor, versao: equipamentoAtual.versao, chassi: equipamentoAtual.chassi,
          renavam: equipamentoAtual.renavam, combustivel: equipamentoAtual.combustivel,
          motorizacao: equipamentoAtual.motorizacao, cambio: equipamentoAtual.cambio,
          quilometragemHorimetro: equipamentoAtual.quilometragemHorimetro,
          acessoriosPadrao: equipamentoAtual.acessoriosPadrao, observacoes: equipamentoAtual.observacoes,
        }, select: { id: true } });
        objetoId = copia.id;
      }
    } else {
      const catalogo = dados.equipamentoCatalogoId
        ? await tx.equipamentoCatalogo.findFirst({ where: { id: dados.equipamentoCatalogoId, empresaId, ativo: true }, select: { descricao: true, marca: true, modelo: true } })
        : null;
      if (dados.equipamentoCatalogoId && !catalogo) return { erro: "equipamento_invalido" } as const;
      const objeto = await tx.objetoAtendimento.create({ data: {
        empresaId, clienteId: dados.clienteId, tipo: "EQUIPAMENTO",
        identificadorPrincipal: dados.equipamentoSerie,
        descricao: catalogo?.descricao ?? null,
        marca: catalogo?.marca ?? (dados.equipamentoMarca || null), modelo: catalogo?.modelo ?? (dados.equipamentoModelo || null),
      }, select: { id: true } });
      objetoId = objeto.id;
    }
  }
  const data = {
    clienteId: dados.clienteId, objetoId, tecnicoId: dados.tecnicoId,
    defeitoRelatado: dados.defeitoRelatado, laudoTecnico: dados.laudoTecnico,
    dataPrevisao: dados.dataPrevisao, quilometragemEntrada: dados.quilometragemEntrada,
    checklistEntrada: { estado: dados.estado, combustivel: dados.combustivel, avarias: dados.avarias, acessorios: dados.acessorios },
    patrimonio: dados.patrimonio, nfCliente: dados.nfCliente, nfRemessa: dados.nfRemessa,
    nfRetorno: dados.nfRetorno, nfServico: dados.nfServico, numeroFatura: dados.numeroFatura,
    desconto: dados.desconto, ...valores,
  };
  if (atual) {
    await tx.ordemServico.update({ where: { id: atual.id }, data });
    return { id: atual.id } as const;
  }
  const empresa = await tx.empresa.update({
    where: { id: empresaId }, data: { ultimoNumeroOs: { increment: 1 } }, select: { ultimoNumeroOs: true },
  });
  const ordem = await tx.ordemServico.create({ data: { ...data, empresaId, numeroSequencial: empresa.ultimoNumeroOs }, select: { id: true } });
  return { id: ordem.id } as const;
}

export async function atualizarDescontoOs(tx: Tx, empresaId: string, osId: string, desconto: string) {
  const ordem = await bloquearOrdem(tx, empresaId, osId);
  if (!ordem) return "nao_encontrada";
  if (finalizados.includes(ordem.status)) return "finalizada";
  const descontoDecimal = new Prisma.Decimal(desconto);
  const valores = totais(ordem.itens, descontoDecimal);
  if (!valores) return "desconto_invalido";
  await tx.ordemServico.update({
    where: { id: ordem.id },
    data: { desconto: descontoDecimal, ...valores },
  });
  return "salvo";
}

export async function adicionarItemOs(tx: Tx, empresaId: string, dados: ItemDados) {
  const ordem = await bloquearOrdem(tx, empresaId, dados.osId);
  if (!ordem) return "nao_encontrada";
  if (finalizados.includes(ordem.status)) return "finalizada";
  if (!await tecnicoValido(tx, empresaId, dados.tecnicoExecutorId)) return "tecnico_invalido";
  const servico = dados.tipo === "SERVICO" ? await tx.servicoCatalogo.findFirst({ where: { id: dados.catalogoId, empresaId, ativo: true } }) : null;
  const peca = dados.tipo === "PECA" ? await tx.pecaProduto.findFirst({ where: { id: dados.catalogoId, empresaId, ativo: true } }) : null;
  const produto = servico ?? peca;
  if (!produto) return "item_invalido";
  const valorTotal = new Prisma.Decimal(dados.quantidade.replace(",", ".")).times(dados.valorUnitario).toDecimalPlaces(2);
  const valores = totais([...ordem.itens, { tipo: dados.tipo, valorTotal }], ordem.desconto);
  if (!valores || valorTotal.gt(limite)) return "valor_invalido";
  await tx.osItem.create({ data: {
    empresaId, osId: ordem.id, tipo: dados.tipo,
    servicoId: servico?.id ?? null, pecaId: peca?.id ?? null,
    descricao: produto.nome, quantidade: dados.quantidade.replace(",", "."),
    valorUnitario: dados.valorUnitario, valorTotal, tecnicoExecutorId: dados.tecnicoExecutorId,
    garantiaDias: servico?.garantiaDias ?? null,
  } });
  await tx.ordemServico.update({ where: { id: ordem.id }, data: valores });
  return "salvo";
}

export async function removerItemOs(tx: Tx, empresaId: string, osId: string, itemId: string) {
  const ordem = await bloquearOrdem(tx, empresaId, osId);
  if (!ordem) return "nao_encontrada";
  if (finalizados.includes(ordem.status)) return "finalizada";
  const item = ordem.itens.find((value) => value.id === itemId && value.empresaId === empresaId);
  if (!item) return "item_invalido";
  const valores = totais(ordem.itens.filter((value) => value.id !== itemId), ordem.desconto);
  if (!valores) return "desconto_invalido";
  await tx.osItem.delete({ where: { id: item.id } });
  await tx.ordemServico.update({ where: { id: ordem.id }, data: valores });
  return "salvo";
}

export async function mudarStatusOs(tx: Tx, empresaId: string, dados: StatusDados, agora = new Date()) {
  const ordem = await bloquearOrdem(tx, empresaId, dados.osId);
  if (!ordem) return "nao_encontrada";
  const destino = dados.destino;
  if (ordem.status === "CANCELADA" || ordem.status === destino) return "status_invalido";
  if (ordem.status === "ENTREGUE" && destino !== "CANCELADA") return "status_invalido";
  if (ordem.status === "CONCLUIDA" && !["AGUARDANDO_RETIRADA", "ENTREGUE", "CANCELADA"].includes(destino)) return "status_invalido";
  if (ordem.status === "AGUARDANDO_RETIRADA" && !["ENTREGUE", "CANCELADA"].includes(destino)) return "status_invalido";
  if (destino === "AGUARDANDO_RETIRADA" && ordem.status !== "CONCLUIDA") return "status_invalido";
  if (!finalizados.includes(ordem.status) && destino === "ENTREGUE") return "status_invalido";

  if (destino === "CONCLUIDA") {
    const pecas = ordem.itens.filter((item) => item.tipo === "PECA").sort((a, b) => (a.pecaId ?? "").localeCompare(b.pecaId ?? ""));
    if (pecas.some((item) => !item.pecaId || item.estoqueBaixado)) return "estoque_inconsistente";
    for (const item of pecas) {
      if (!item.pecaId) throw new Error("Peça da ordem não identificada.");
      const peca = await tx.pecaProduto.findFirst({ where: { id: item.pecaId, empresaId }, select: { id: true, precoCusto: true } });
      if (!peca) throw new Error("Peça da ordem não encontrada.");
      const atualizado = await tx.pecaProduto.updateMany({ where: { id: peca.id, empresaId }, data: { estoqueAtual: { decrement: item.quantidade } } });
      if (atualizado.count !== 1) throw new Error("Peça da ordem não encontrada.");
      await tx.movimentacaoEstoque.create({ data: {
        empresaId, osId: ordem.id, pecaId: peca.id, tipo: "SAIDA_OS",
        quantidade: item.quantidade, custoUnitario: peca.precoCusto,
      } });
      await tx.osItem.update({ where: { id: item.id }, data: { estoqueBaixado: true } });
    }
    await tx.ordemServico.update({ where: { id: ordem.id }, data: { status: destino, dataConclusao: agora } });
    return "salvo";
  }

  if (destino === "ENTREGUE") {
    if (ordem.status !== "CONCLUIDA" && ordem.status !== "AGUARDANDO_RETIRADA") return "status_invalido";
    if (ordem.valorTotal.gt(0)) {
      if (!dados.categoriaId || !dados.contaId || !dados.dataVencimento) return "cobranca_invalida";
      const [categoria, conta] = await Promise.all([
        tx.categoriaFinanceira.findFirst({ where: { id: dados.categoriaId, empresaId, tipo: "RECEITA" }, select: { id: true } }),
        tx.contaFinanceira.findFirst({ where: { id: dados.contaId, empresaId }, select: { id: true } }),
      ]);
      if (!categoria || !conta) return "cobranca_invalida";
      await tx.lancamentoFinanceiro.create({ data: {
        empresaId, osId: ordem.id, origemOsAutomatica: true, clienteId: ordem.clienteId,
        categoriaId: categoria.id, contaId: conta.id, tipo: "RECEBER",
        descricao: `Ordem de serviço #${ordem.numeroSequencial}`, valor: ordem.valorTotal,
        dataVencimento: dados.dataVencimento,
      } });
    }
    const dias = Math.max(0, ...ordem.itens.map((item) => item.tipo === "SERVICO" ? item.garantiaDias ?? 0 : 0));
    const garantia = dias ? new Date(agora.getTime() + dias * 86400000) : null;
    await tx.ordemServico.update({ where: { id: ordem.id }, data: { status: destino, dataEntrega: agora, dataGarantiaAte: garantia } });
    return "salvo";
  }

  if (destino === "CANCELADA") {
    const baixados = ordem.itens.filter((item) => item.estoqueBaixado);
    const saidas = await tx.movimentacaoEstoque.findMany({
      where: { empresaId, osId: ordem.id, tipo: "SAIDA_OS" },
      orderBy: [{ pecaId: "asc" }, { id: "asc" }],
    });
    const totalPorPeca = (items: { pecaId: string | null; quantidade: Prisma.Decimal }[]) => {
      const result = new Map<string, Prisma.Decimal>();
      for (const item of items) {
        if (!item.pecaId) return null;
        result.set(item.pecaId, (result.get(item.pecaId) ?? new Prisma.Decimal(0)).plus(item.quantidade));
      }
      return result;
    };
    const esperado = totalPorPeca(baixados);
    const registrado = totalPorPeca(saidas);
    if (!esperado || !registrado || esperado.size !== registrado.size ||
      [...esperado].some(([id, quantidade]) => !registrado.get(id)?.eq(quantidade))) return "estoque_inconsistente";
    await tx.$queryRaw`SELECT id FROM lancamentos_financeiros WHERE empresa_id = ${empresaId}::uuid AND os_id = ${ordem.id}::uuid AND origem_os_automatica = true ORDER BY id FOR UPDATE`;
    await tx.lancamentoFinanceiro.updateMany({
      where: { empresaId, osId: ordem.id, origemOsAutomatica: true },
      data: { status: "CANCELADO" },
    });
    for (const saida of saidas) {
      const atualizado = await tx.pecaProduto.updateMany({ where: { id: saida.pecaId, empresaId }, data: { estoqueAtual: { increment: saida.quantidade } } });
      if (atualizado.count !== 1) throw new Error("Peça do movimento não encontrada na empresa.");
      await tx.movimentacaoEstoque.create({ data: {
        empresaId, osId: ordem.id, pecaId: saida.pecaId, tipo: "ESTORNO",
        quantidade: saida.quantidade, custoUnitario: saida.custoUnitario,
      } });
    }
    await tx.osItem.updateMany({ where: { empresaId, osId: ordem.id, estoqueBaixado: true }, data: { estoqueBaixado: false } });
    await tx.ordemServico.update({ where: { id: ordem.id }, data: { status: destino, dataGarantiaAte: null } });
    return "salvo";
  }

  await tx.ordemServico.update({ where: { id: ordem.id }, data: { status: destino } });
  return "salvo";
}
