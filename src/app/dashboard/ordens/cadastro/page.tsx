import { Perfil } from "@prisma/client";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { dashboardContext } from "@/lib/dashboard";
import { currency } from "@/lib/formats";
import { buscarHistoricoEquipamento } from "@/lib/ordem-relatorio";
import { withTenantPageRole } from "@/lib/tenant-page";
import { perfisOrdens } from "@/lib/perfis-acesso";
import { alterarStatusOs, excluirItemOs, incluirItemOs, salvarDadosOs, salvarDescontoOs, salvarDocumentosOs } from "../actions";
import { AlterarStatusOs, CancelarOs } from "../cancelar-os";
import { EquipamentoFields } from "./equipamento-fields";
import { SelecaoCliente } from "./selecao-cliente";
import { SelecaoPeca } from "./selecao-peca";

type Props = { searchParams: Promise<{ id?: string; erro?: string; salvo?: string }> };
const errors: Record<string, string> = {
  dados_invalidos: "Confira os dados informados.",
  nao_encontrada: "Ordem não encontrada.",
  finalizada: "Uma ordem concluída, entregue ou cancelada não pode ser editada.",
  cliente_invalido: "Selecione um cliente válido e ativo.",
  objeto_invalido: "O veículo ou equipamento deve pertencer ao cliente selecionado.",
  tecnico_invalido: "Selecione um técnico ativo da empresa.",
  item_invalido: "Selecione um item ativo da empresa.",
  equipamento_invalido: "Selecione um equipamento ativo do catálogo desta empresa.",
  desconto_invalido: "O desconto não pode superar o total dos itens.",
  valor_invalido: "O valor dos itens excede o limite permitido.",
  status_invalido: "Esta mudança de status não é permitida.",
  estoque_inconsistente: "Não foi possível movimentar o estoque: o histórico dos itens está inconsistente.",
  cobranca_invalida: "Para entregar a OS, selecione uma categoria de receita, conta e vencimento válidos.",
  cobranca_existente: "Já existe cobrança automática para esta OS.",
};
const labels: Record<string, string> = {
  ABERTA: "Aberta", EM_ANALISE: "Em análise", AGUARDANDO_PECA: "Aguardando peça",
  AGUARDANDO_APROVACAO: "Aguardando aprovação", EM_EXECUCAO: "Em execução", AGUARDANDO_FATURAMENTO: "Aguardando faturamento",
  CONCLUIDA: "Concluída", AGUARDANDO_RETIRADA: "Aguardando retirada", ENTREGUE: "Entregue", CANCELADA: "Cancelada",
};
const statusOptions = ["ABERTA", "EM_ANALISE", "AGUARDANDO_PECA", "AGUARDANDO_APROVACAO", "EM_EXECUCAO", "AGUARDANDO_FATURAMENTO", "CONCLUIDA", "CANCELADA"] as const;
const checklistSchema = z.object({ estado: z.string().nullish(), combustivel: z.string().nullish(), avarias: z.string().nullish(), acessorios: z.string().nullish() });
const dia = (value: Date | null | undefined) => value ? value.toISOString().slice(0, 10) : "";

const camposDocumentos = [
  ["patrimonio", "Patrimônio"],
  ["nfCliente", "NF do cliente"],
  ["nfRemessa", "NF remessa"],
  ["nfRetorno", "NF retorno"],
  ["nfServico", "NF serviço"],
  ["numeroFatura", "Nº fatura"],
] as const;

type Documentos = { [K in typeof camposDocumentos[number][0]]: string | null };

function CamposDocumentos({ valores, editavel, classe = "" }: { valores?: Documentos; editavel: boolean; classe?: string }) {
  return <>{camposDocumentos.map(([name, label]) =>
    <label className={`form-label ${classe}`} key={name}>{label}<input className="form-input" name={name} defaultValue={valores?.[name] ?? ""} maxLength={100} disabled={!editavel} /></label>
  )}</>;
}

export default async function CadastroOsPage({ searchParams }: Props) {
  const { usuarioId, empresaId, segmento } = await dashboardContext();
  const { id, erro, salvo } = await searchParams;
  const parsedId = z.string().uuid().safeParse(id);
  if (id && !parsedId.success) notFound();
  const dados = await withTenantPageRole(usuarioId, empresaId, perfisOrdens, async (tx) => {
    const membership = await tx.usuarioEmpresa.findFirstOrThrow({ where: { usuarioId, empresaId, ativo: true }, select: { perfil: true } });
    const somenteConsulta = membership.perfil === Perfil.TECNICO_MECANICO;
    if (somenteConsulta && !parsedId.success) redirect("/dashboard/ordens");
    const ordem = parsedId.success ? await tx.ordemServico.findFirst({
        where: { id: parsedId.data, empresaId },
        include: {
          itens: { where: { empresaId }, orderBy: { id: "asc" } },
          objeto: { select: { tipo: true, identificadorPrincipal: true } },
        },
      }) : null;
    if (parsedId.success && !ordem) notFound();
    const inexistente = "00000000-0000-0000-0000-000000000000";
    const [clientes, objetos, tecnicos, servicos, pecas, categorias, contas, equipamentos] = await Promise.all([
      tx.cliente.findMany({ where: { empresaId, ...(somenteConsulta ? { id: ordem?.clienteId ?? inexistente } : {}) }, select: { id: true, nomeRazao: true, documento: true, ativo: true }, orderBy: { nomeRazao: "asc" } }),
      tx.objetoAtendimento.findMany({
        where: { empresaId, ...(somenteConsulta ? { id: ordem?.objetoId ?? inexistente } : {}) }, orderBy: { identificadorPrincipal: "asc" },
        include: { cliente: { select: { nomeRazao: true } }, ordensServico: {
          where: { empresaId, status: "ENTREGUE", dataGarantiaAte: { gte: new Date() } },
          select: { dataGarantiaAte: true }, orderBy: { dataGarantiaAte: "desc" }, take: 1,
        } },
      }),
      tx.usuarioEmpresa.findMany({ where: { empresaId, perfil: "TECNICO_MECANICO", ...(somenteConsulta ? { usuarioId: ordem?.tecnicoId ?? inexistente } : {}) }, include: { usuario: { select: { id: true, name: true, email: true, ativo: true } } } }),
      somenteConsulta ? [] : tx.servicoCatalogo.findMany({ where: { empresaId, ativo: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true, valorPadrao: true, garantiaDias: true } }),
      somenteConsulta ? [] : tx.pecaProduto.findMany({ where: { empresaId, ativo: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true, codigoSku: true, codigoFabricante: true, precoVenda: true, estoqueAtual: true } }),
      somenteConsulta ? [] : tx.categoriaFinanceira.findMany({ where: { empresaId, tipo: "RECEITA" }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
      somenteConsulta ? [] : tx.contaFinanceira.findMany({ where: { empresaId }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
      somenteConsulta ? [] : tx.equipamentoCatalogo.findMany({ where: { empresaId, ativo: true }, orderBy: [{ descricao: "asc" }, { marca: "asc" }, { modelo: "asc" }], select: { id: true, descricao: true, marca: true, modelo: true } }),
    ]);
    const historico = ordem?.objeto?.tipo === "EQUIPAMENTO"
      ? await buscarHistoricoEquipamento(tx, empresaId, ordem.objeto.identificadorPrincipal)
      : [];
    return { membership, ordem, clientes, objetos, tecnicos, servicos, pecas, categorias, contas, equipamentos, historico };
  });
  if (id && !dados.ordem) notFound();
  const ordem = dados.ordem;
  const perfisEdicao: Perfil[] = [Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.ATENDENTE_BALCAO];
  const podeEditar = !!dados.membership && perfisEdicao.includes(dados.membership.perfil);
  const editavel = podeEditar && (!ordem || !["CONCLUIDA", "AGUARDANDO_RETIRADA", "ENTREGUE", "CANCELADA"].includes(ordem.status));
  const checklist = checklistSchema.safeParse(ordem?.checklistEntrada);
  const entrada = checklist.success ? checklist.data : null;
  const podeEntregar = podeEditar && (ordem?.status === "CONCLUIDA" || ordem?.status === "AGUARDANDO_RETIRADA");
  const objetoAtual = dados.objetos.find((objeto) => objeto.id === ordem?.objetoId);

  return <div>
    <Link className="text-sm text-emerald-700 hover:underline" href="/dashboard/ordens">← Voltar às ordens</Link>
    <h1 className="mt-3 text-2xl font-semibold">{ordem ? `Ordem de serviço #${ordem.numeroSequencial}` : "Nova ordem de serviço"}</h1>
    {ordem && <p className="mt-1 text-sm text-slate-500">Status: {labels[ordem.status]}{ordem.dataGarantiaAte ? ` · Garantia até ${new Intl.DateTimeFormat("pt-BR").format(ordem.dataGarantiaAte)}` : ""}</p>}
    {ordem && <div className="mt-4 flex flex-wrap gap-2">
      <Link className="secondary-button" href={`/ordens-impressao/${ordem.id}?formato=a4`}>Ordem de serviço</Link>
      {segmento !== "AUTO_PECAS_OFICINA" && ordem.objeto?.tipo !== "VEICULO" && <>
        <Link className="secondary-button" href={`/ordens-impressao/${ordem.id}/etiqueta`}>Etiqueta do equipamento</Link>
        {ordem.status === "ENTREGUE" && ordem.objeto?.tipo === "EQUIPAMENTO"
          ? <Link className="secondary-button" href={`/ordens-impressao/${ordem.id}/recibo`}>Recibo de entrega</Link>
          : <button aria-describedby="recibo-indisponivel" className="secondary-button cursor-not-allowed opacity-50" disabled type="button">Recibo de entrega</button>}
        {(ordem.status !== "ENTREGUE" || ordem.objeto?.tipo !== "EQUIPAMENTO") &&
          <p className="basis-full text-sm text-slate-500" id="recibo-indisponivel">O recibo fica disponível após a entrega de uma ordem com equipamento cadastrado.</p>}
      </>}
      <p className="basis-full text-sm text-slate-500">A ordem de serviço para impressão utiliza os dados salvos.</p>
    </div>}
    {salvo && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-4 text-emerald-800">Operação concluída.</p>}
    {erro && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-4 text-rose-800">{errors[erro] ?? "Não foi possível concluir a operação."}</p>}
    {!podeEditar && <p className="mt-4 text-sm text-slate-600">Seu perfil permite consultar, mas não alterar ordens.</p>}

    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="mb-4 font-semibold">Dados da ordem</h2>
      <form action={salvarDadosOs} className="grid gap-4 md:grid-cols-2 xl:grid-cols-12">
        <input type="hidden" name="id" value={ordem?.id ?? ""} />
        <SelecaoCliente
          key={`${empresaId}-${ordem?.id ?? "nova"}-${ordem?.clienteId ?? "sem-cliente"}`}
          clientes={dados.clientes.filter((cliente) => cliente.ativo || cliente.id === ordem?.clienteId)}
          clienteInicial={ordem?.clienteId ?? ""}
          editavel={editavel}
        />
        {segmento !== "AUTO_PECAS_OFICINA" ? <EquipamentoFields
          key={`${empresaId}-${ordem?.id ?? "nova"}-${ordem?.objetoId ?? "sem-objeto"}`}
          modelos={dados.equipamentos}
          veiculos={dados.objetos.filter((o) => o.tipo === "VEICULO").map((o) => ({
            id: o.id, tipo: o.tipo, identificadorPrincipal: o.identificadorPrincipal, marca: o.marca, modelo: o.modelo, descricao: o.descricao,
            label: `${o.identificadorPrincipal} · ${o.descricao ? `${o.descricao} · ` : ""}${o.marca ?? ""} ${o.modelo ?? ""} · ${o.cliente.nomeRazao}${o.ordensServico[0]?.dataGarantiaAte ? ` · Garantia até ${new Intl.DateTimeFormat("pt-BR").format(o.ordensServico[0].dataGarantiaAte)}` : ""}`,
          }))}
          objetoInicial={objetoAtual ? { id: objetoAtual.id, tipo: objetoAtual.tipo, identificadorPrincipal: objetoAtual.identificadorPrincipal, marca: objetoAtual.marca, modelo: objetoAtual.modelo, descricao: objetoAtual.descricao } : null}
          misto={segmento === "MISTO"}
          editavel={editavel}
        /> : <label className="form-label min-w-0 xl:col-span-3">Veículo / equipamento<select className="form-input" name="objetoId" defaultValue={ordem?.objetoId ?? ""} disabled={!editavel}>
          <option value="">Não informado</option>{dados.objetos.map((o) => <option value={o.id} key={o.id}>{o.identificadorPrincipal} · {o.marca} {o.modelo} · {o.cliente.nomeRazao}{o.ordensServico[0]?.dataGarantiaAte ? ` · Garantia até ${new Intl.DateTimeFormat("pt-BR").format(o.ordensServico[0].dataGarantiaAte)}` : ""}</option>)}
        </select></label>}
        <label className="form-label min-w-0 xl:col-span-2">Técnico responsável<select className="form-input" style={{ width: "min(100%, calc(20ch + 1.5rem))" }} name="tecnicoId" defaultValue={ordem?.tecnicoId ?? ""} disabled={!editavel}>
          <option value="">Não definido</option>{dados.tecnicos.filter((t) => (t.ativo && t.usuario.ativo) || t.usuario.id === ordem?.tecnicoId).map(({ usuario, ativo }) => <option value={usuario.id} key={usuario.id}>{usuario.name || usuario.email}{ativo && usuario.ativo ? "" : " (inativo)"}</option>)}
        </select></label>
        {editavel && segmento === "AUTO_PECAS_OFICINA" && <><input type="hidden" name="equipamentoSerie" value="" /><input type="hidden" name="equipamentoCatalogoId" value="" /><input type="hidden" name="equipamentoMarca" value="" /><input type="hidden" name="equipamentoModelo" value="" /></>}
        <label className="form-label min-w-0 xl:col-span-3">Defeito relatado<textarea className="form-input" name="defeitoRelatado" maxLength={2000} defaultValue={ordem?.defeitoRelatado ?? ""} required disabled={!editavel} /></label>
        <label className="form-label min-w-0 xl:col-span-3">Laudo técnico<textarea className="form-input" name="laudoTecnico" maxLength={4000} defaultValue={ordem?.laudoTecnico ?? ""} disabled={!editavel} /></label>
        <label className="form-label min-w-0 xl:col-span-2">Previsão<input className="form-input" type="date" name="dataPrevisao" defaultValue={dia(ordem?.dataPrevisao)} disabled={!editavel} /></label>
        {segmento !== "ASSISTENCIA_TECNICA" ? <label className="form-label min-w-0 xl:col-span-3">KM de entrada<input className="form-input" type="number" min={0} max={2147483647} name="quilometragemEntrada" defaultValue={ordem?.quilometragemEntrada ?? ""} disabled={!editavel} /></label> : <input type="hidden" name="quilometragemEntrada" value={ordem?.quilometragemEntrada ?? ""} />}
        <label className={`form-label min-w-0 ${segmento === "ASSISTENCIA_TECNICA" ? "xl:col-span-5" : "xl:col-span-3"}`}>Estado físico<input className="form-input" name="estado" defaultValue={entrada?.estado ?? ""} maxLength={500} disabled={!editavel} /></label>
        {segmento !== "ASSISTENCIA_TECNICA" ? <>
          <label className="form-label min-w-0 xl:col-span-3">Nível de combustível<input className="form-input" name="combustivel" defaultValue={entrada?.combustivel ?? ""} maxLength={500} disabled={!editavel} /></label>
          <label className="form-label min-w-0 xl:col-span-3">Avarias<input className="form-input" name="avarias" defaultValue={entrada?.avarias ?? ""} maxLength={500} disabled={!editavel} /></label>
        </> : <>
          <input type="hidden" name="combustivel" value={entrada?.combustivel ?? ""} />
          <input type="hidden" name="avarias" value={entrada?.avarias ?? ""} />
        </>}
        <label className={`form-label min-w-0 ${segmento === "ASSISTENCIA_TECNICA" ? "xl:col-span-5" : "xl:col-span-3"}`}>Acessórios deixados<input className="form-input" name="acessorios" defaultValue={entrada?.acessorios ?? ""} maxLength={500} disabled={!editavel} /></label>
        <input type="hidden" name="desconto" value={ordem?.desconto.toFixed(2) ?? "0.00"} />
        {!ordem && <CamposDocumentos editavel={editavel} classe="min-w-0 xl:col-span-3" />}
        {editavel && <div className="md:col-span-2 xl:col-span-12"><button className="primary-button" type="submit">{ordem ? "Salvar dados" : "Criar ordem"}</button></div>}
      </form>
    </section>

    {ordem && <>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 font-semibold">Patrimônio e documentos</h2>
        <form action={salvarDocumentosOs} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <input type="hidden" name="id" value={ordem.id} />
          <CamposDocumentos valores={ordem} editavel={podeEditar && ordem.status !== "CANCELADA"} />
          {podeEditar && ordem.status !== "CANCELADA" && <div className="md:col-span-2 xl:col-span-3"><button className="primary-button" type="submit">Salvar documentos</button></div>}
        </form>
      </section>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Itens da ordem</h2>
        <p className="mt-1 text-sm text-slate-500">Serviços: {currency.format(Number(ordem.valorServicos))} · Peças: {currency.format(Number(ordem.valorPecas))} · Total sem desconto: {currency.format(Number(ordem.valorTotal.plus(ordem.desconto)))} · Desconto: {currency.format(Number(ordem.desconto))} · Total: <strong>{currency.format(Number(ordem.valorTotal))}</strong></p>
        {editavel && <form action={salvarDescontoOs} className="mt-4 grid items-end gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:grid-cols-[minmax(0,1fr)_auto]">
          <input type="hidden" name="osId" value={ordem.id} />
          <label className="form-label">Aplicar desconto no total (R$)<input className="form-input bg-white" name="desconto" inputMode="decimal" placeholder="Ex.: 15,00" defaultValue={ordem.desconto.toFixed(2)} required /></label>
          <button className="primary-button" type="submit">Aplicar desconto</button>
        </form>}
        <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-slate-50"><tr>{["Tipo", "Descrição", "Qtd.", "Valor unitário", "Total", "Ação"].map((item) => <th className="p-3" key={item}>{item}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{ordem.itens.map((item) => <tr key={item.id}>
            <td className="p-3">{item.tipo === "PECA" ? "Peça" : "Serviço"}</td><td className="p-3">{item.descricao}</td><td className="p-3">{item.quantidade.toString()}</td><td className="p-3">{currency.format(Number(item.valorUnitario))}</td><td className="p-3">{currency.format(Number(item.valorTotal))}</td>
            <td className="p-3">{editavel && <form action={excluirItemOs}><input type="hidden" name="osId" value={ordem.id} /><input type="hidden" name="itemId" value={item.id} /><button className="text-rose-700 hover:underline">Remover</button></form>}</td>
          </tr>)}</tbody></table>
          {!ordem.itens.length && <p className="py-5 text-sm text-slate-500">Nenhum item adicionado.</p>}
        </div>
        {editavel && (["SERVICO", "PECA"] as const).map((tipo) => <form action={incluirItemOs} key={tipo} className="mt-5 grid items-end gap-3 border-t border-slate-100 pt-4 md:grid-cols-2 xl:grid-cols-5">
          <input type="hidden" name="osId" value={ordem.id} /><input type="hidden" name="tipo" value={tipo} />
          {tipo === "SERVICO" ? <>
          <label className="form-label">Serviço<select className="form-input" name="catalogoId" defaultValue="" required>
            <option value="">Selecione</option>{dados.servicos.map((s) => <option key={s.id} value={s.id}>{s.nome} · {currency.format(Number(s.valorPadrao))} · {s.garantiaDias} dias</option>)}
          </select></label>
          <label className="form-label">Quantidade<input className="form-input" name="quantidade" defaultValue="1" required /></label>
          <label className="form-label">Valor unitário (R$)<input className="form-input" name="valorUnitario" placeholder="0,00" required /></label>
          </> : <SelecaoPeca pecas={dados.pecas.map((p) => ({
            id: p.id, nome: p.nome, codigoSku: p.codigoSku, codigoFabricante: p.codigoFabricante,
            preco: currency.format(Number(p.precoVenda)), precoUnitario: p.precoVenda.toFixed(2), estoque: p.estoqueAtual.toString(),
          }))} />}
          <label className="form-label">Técnico executor<select className="form-input" name="tecnicoExecutorId" defaultValue=""><option value="">Não definido</option>{dados.tecnicos.filter((t) => t.ativo && t.usuario.ativo).map(({ usuario }) => <option value={usuario.id} key={usuario.id}>{usuario.name || usuario.email}</option>)}</select></label>
          <button className="secondary-button" type="submit">Adicionar {tipo === "SERVICO" ? "serviço" : "peça"}</button>
        </form>)}
      </section>

      {podeEditar && ordem.status !== "CANCELADA" && <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Andamento</h2>
        {editavel && <AlterarStatusOs
          id={ordem.id}
          status={ordem.status}
          options={statusOptions.map((status) => ({ value: status, label: labels[status] }))}
        />}
        {ordem.status === "CONCLUIDA" && <form action={alterarStatusOs} className="mt-4">
          <input type="hidden" name="osId" value={ordem.id} />
          <input type="hidden" name="destino" value="AGUARDANDO_RETIRADA" />
          <button className="secondary-button" type="submit">Marcar como aguardando retirada</button>
        </form>}
        {podeEntregar && <form action={alterarStatusOs} className="mt-4 grid items-end gap-3 md:grid-cols-2 xl:grid-cols-4">
          <input type="hidden" name="osId" value={ordem.id} /><input type="hidden" name="destino" value="ENTREGUE" />
          <label className="form-label">Categoria de receita<select className="form-input" name="categoriaId" defaultValue="" required={ordem.valorTotal.gt(0)}><option value="">Selecione</option>{dados.categorias.map((c) => <option value={c.id} key={c.id}>{c.nome}</option>)}</select></label>
          <label className="form-label">Conta financeira<select className="form-input" name="contaId" defaultValue="" required={ordem.valorTotal.gt(0)}><option value="">Selecione</option>{dados.contas.map((c) => <option value={c.id} key={c.id}>{c.nome}</option>)}</select></label>
          <label className="form-label">Vencimento<input className="form-input" type="date" name="dataVencimento" required={ordem.valorTotal.gt(0)} /></label>
          <button className="primary-button" type="submit">Entregar OS</button>
          <p className="text-sm text-slate-500 md:col-span-2 xl:col-span-4">Na entrega será gerado o contas a receber para valores positivos. A garantia usa o maior prazo dos serviços.</p>
        </form>}
        <div className="mt-5"><CancelarOs id={ordem.id} /></div>
      </section>}

      {ordem.objeto?.tipo === "EQUIPAMENTO" && <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Histórico do equipamento · Série {ordem.objeto.identificadorPrincipal}</h2>
            <p className="mt-1 text-sm text-slate-500">Ordens desta empresa associadas ao mesmo número de série. Mostrando até 100, da mais recente.</p>
          </div>
          <Link className="secondary-button" href={`/ordens-impressao/${ordem.id}/historico?formato=a4`}>Imprimir histórico</Link>
        </div>
        {dados.historico.length ? <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="bg-slate-50"><tr>{["OS", "Entrada", "Cliente", "Status", "Defeito / laudo"].map((item) => <th className="p-3" key={item}>{item}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{dados.historico.map((registro) => <tr key={registro.id}>
              <td className="p-3 font-medium"><Link className="text-emerald-700 hover:underline" href={`/dashboard/ordens/cadastro?id=${registro.id}`}>#{registro.numeroSequencial}</Link>{registro.id === ordem.id ? " (atual)" : ""}</td>
              <td className="p-3">{new Intl.DateTimeFormat("pt-BR").format(registro.dataEntrada)}</td>
              <td className="p-3">{registro.cliente.nomeRazao}</td>
              <td className="p-3">{labels[registro.status]}</td>
              <td className="max-w-md p-3"><p>{registro.defeitoRelatado}</p>{registro.laudoTecnico && <p className="mt-1 text-slate-500">Laudo: {registro.laudoTecnico}</p>}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="mt-4 text-sm text-slate-500">Nenhuma ordem anterior encontrada para esta série.</p>}
      </section>}
    </>}
  </div>;
}
