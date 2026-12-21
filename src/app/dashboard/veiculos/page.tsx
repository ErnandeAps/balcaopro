import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ConfirmDelete } from "@/components/confirm-delete";
import { dashboardContext } from "@/lib/dashboard";
import { withTenantPageRole } from "@/lib/tenant-page";
import { perfisOperacionais } from "@/lib/perfis-acesso";
import { excluirVeiculo, salvarVeiculo } from "./actions";
import { VeiculoOpcoes } from "./veiculo-opcoes";

type Props = {
  searchParams: Promise<{ q?: string; cliente?: string; editar?: string; erro?: string; salvo?: string; excluido?: string }>;
};

const errors: Record<string, string> = {
  dados_invalidos: "Confira os dados informados. A placa deve estar no formato brasileiro e o RENAVAM deve conter de 9 a 11 dígitos.",
  placa_duplicada: "Esta placa já está cadastrada nesta empresa.",
  cliente_invalido: "Selecione um cliente cadastrado nesta empresa.",
  nao_encontrado: "Veículo não encontrado.",
  em_uso: "Este veículo possui ordens ou orçamentos vinculados e não pode ser excluído.",
  segmento: "O cadastro de veículos não está disponível para este segmento.",
};

export default async function VeiculosPage({ searchParams }: Props) {
  const { usuarioId, empresaId, segmento } = await dashboardContext();
  if (segmento === "ASSISTENCIA_TECNICA") notFound();
  const { q, cliente, editar, erro, salvo, excluido } = await searchParams;
  const clientId = z.string().uuid().safeParse(cliente);
  const editId = z.string().uuid().safeParse(editar);
  const busca = q?.trim().slice(0, 120);
  const codigoUuid = z.string().uuid().safeParse(busca);
  const codigoBusca = busca && /^[1-9]\d*$/.test(busca) && Number(busca) <= 2147483647 ? Number(busca) : null;
  const placaBusca = busca?.replace(/[^a-zA-Z0-9]/g, "") ?? "";
  const { veiculos, clientes, atual, versoes } = await withTenantPageRole(usuarioId, empresaId, perfisOperacionais, async (tx) => ({
    veiculos: await tx.objetoAtendimento.findMany({
      where: {
        empresaId, tipo: "VEICULO",
        ...(clientId.success ? { clienteId: clientId.data } : {}),
        ...(busca ? { OR: [
          ...(codigoUuid.success ? [{ id: codigoUuid.data }] : []),
          ...(codigoBusca !== null ? [{ codigoVeiculo: codigoBusca }] : []),
          ...(placaBusca ? [{ identificadorPrincipal: { contains: placaBusca, mode: "insensitive" as const } }] : []),
          { marca: { contains: busca, mode: "insensitive" } },
          { modelo: { contains: busca, mode: "insensitive" } },
          { cliente: { nomeRazao: { contains: busca, mode: "insensitive" } } },
        ] } : {}),
      },
      include: { cliente: { select: { nomeRazao: true } } },
      orderBy: { identificadorPrincipal: "asc" },
      take: 100,
    }),
    clientes: await tx.cliente.findMany({ where: { empresaId }, select: { id: true, nomeRazao: true, ativo: true }, orderBy: { nomeRazao: "asc" } }),
    atual: editId.success ? await tx.objetoAtendimento.findFirst({ where: { id: editId.data, empresaId, tipo: "VEICULO" } }) : null,
    versoes: await tx.objetoAtendimento.findMany({
      where: { empresaId, tipo: "VEICULO", versao: { not: null } },
      select: { versao: true }, distinct: ["versao"], orderBy: { versao: "asc" },
    }),
  }));
  const filtroCliente = clientId.success ? clientes.find((item) => item.id === clientId.data) : null;
  const campos = [
    ["cor", "Cor", atual?.cor, 60],
    ["chassi", "Chassi", atual?.chassi, 30],
    ["renavam", "RENAVAM (opcional)", atual?.renavam, 11],
    ["motorizacao", "Motorização", atual?.motorizacao, 80],
  ] as const;

  return <div>
    <p className="text-sm font-medium text-emerald-700">Relacionamento</p>
    <h1 className="mt-1 text-2xl font-semibold">Veículos</h1>
    <p className="mt-2 text-sm text-slate-500">Cadastre os veículos de cada cliente. Um cliente pode ter vários veículos.</p>
    {(salvo || excluido) && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-emerald-800">{salvo ? "Veículo salvo." : "Veículo excluído."}</p>}
    {erro && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-rose-800">{errors[erro] ?? "Não foi possível concluir a operação."}</p>}
    {editar && !atual && <p role="alert" className="mt-5 text-rose-700">Veículo não encontrado.</p>}
    {cliente && !filtroCliente && <p role="alert" className="mt-5 text-rose-700">Cliente não encontrado.</p>}
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      {filtroCliente && <p className="mb-4 text-sm">Veículos de <strong>{filtroCliente.nomeRazao}</strong> · <Link className="text-emerald-700 hover:underline" href="/dashboard/veiculos">Ver todos</Link></p>}
      <form className="mb-4 flex gap-2" method="get">
        {filtroCliente && <input type="hidden" name="cliente" value={filtroCliente.id} />}
        <input className="form-input max-w-sm" name="q" defaultValue={busca} placeholder="Código, placa, modelo ou cliente" aria-label="Buscar veículos" />
        <button className="secondary-button" type="submit">Buscar</button>
      </form>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="bg-slate-50"><tr>{["Código", "Placa", "Veículo", "Ano", "Cliente", "Ações"].map((item) => <th className="p-3" key={item}>{item}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{veiculos.map((v) => <tr key={v.id}>
            <td className="p-3">{v.codigoVeiculo}</td>
            <td className="p-3">{v.identificadorPrincipal}</td>
            <td className="p-3">{[v.marca, v.modelo, v.versao].filter(Boolean).join(" ") || "—"}</td>
            <td className="p-3">{v.anoFabricacao ?? "—"}{v.anoModelo ? ` / ${v.anoModelo}` : ""}</td>
            <td className="p-3">{v.cliente.nomeRazao}</td>
            <td className="flex gap-4 p-3"><Link className="text-emerald-700 hover:underline" href={`/dashboard/veiculos?editar=${v.id}#cadastro`}>Editar</Link><ConfirmDelete id={v.id} action={excluirVeiculo} /></td>
          </tr>)}</tbody>
        </table>
        {veiculos.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Nenhum veículo encontrado.</p>}
        {veiculos.length === 100 && <p className="pt-3 text-xs text-slate-500">Exibindo até 100 veículos. Use a busca para refinar os resultados.</p>}
      </div>
    </section>
    <section id="cadastro" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-5 flex justify-between"><h2 className="font-semibold">{atual ? "Editar veículo" : "Cadastrar veículo"}</h2>{atual && <Link className="text-sm text-emerald-700" href="/dashboard/veiculos#cadastro">Novo veículo</Link>}</div>
      <p className="mb-4 text-sm text-slate-500">Ao trocar o proprietário, as ordens e orçamentos anteriores mantêm o cliente registrado.</p>
      {clientes.length === 0 ? <p className="text-sm text-slate-600">Cadastre um <Link className="text-emerald-700 underline" href="/dashboard/clientes">cliente</Link> antes de cadastrar veículos.</p> :
      <form key={atual?.id ?? filtroCliente?.id ?? "novo"} action={salvarVeiculo} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <input type="hidden" name="id" value={atual?.id ?? ""} />
        <label className="form-label">Código
          <input className="form-input" value={atual?.codigoVeiculo ?? "Gerado automaticamente ao salvar"} readOnly />
        </label>
        <label className="form-label">Cliente proprietário
          <select className="form-input" name="clienteId" defaultValue={atual?.clienteId ?? filtroCliente?.id ?? ""} required>
            <option value="">Selecione</option>
            {clientes.map((c) => <option value={c.id} key={c.id}>{c.nomeRazao}{c.ativo ? "" : " (inativo)"}</option>)}
          </select>
        </label>
        <label className="form-label">Placa
          <input className="form-input uppercase" name="placa" defaultValue={atual?.identificadorPrincipal ?? ""} maxLength={12} placeholder="ABC1D23" required />
        </label>
        <VeiculoOpcoes
          key={atual?.id ?? "novo"}
          initial={{
            marca: atual?.marca ?? "", modelo: atual?.modelo ?? "", versao: atual?.versao ?? "",
            combustivel: atual?.combustivel ?? "", cambio: atual?.cambio ?? "",
            anoFabricacao: atual?.anoFabricacao ?? null, anoModelo: atual?.anoModelo ?? null,
            acessorios: atual?.acessoriosPadrao ?? "",
          }}
          versoes={versoes.flatMap(({ versao }) => versao ? [versao] : [])}
        />
        {campos.map(([name, label, value, max]) => <label className="form-label" key={name}>{label}<input className="form-input" name={name} defaultValue={value ?? ""} maxLength={max} inputMode={name === "renavam" ? "numeric" : undefined} /></label>)}
        <label className="form-label">Quilometragem<input className="form-input" type="number" min={0} max={2147483647} name="quilometragemHorimetro" defaultValue={atual?.quilometragemHorimetro ?? ""} /></label>
        <label className="form-label md:col-span-2">Observações<textarea className="form-input" name="observacoes" maxLength={2000} defaultValue={atual?.observacoes ?? ""} /></label>
        <div className="md:col-span-2 xl:col-span-3"><button className="primary-button" type="submit">Salvar veículo</button></div>
      </form>}
    </section>
  </div>;
}
