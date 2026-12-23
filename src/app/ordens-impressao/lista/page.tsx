import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { currency } from "@/lib/formats";
import { filtroOrdensListagem, statusLabels } from "@/lib/ordens-listagem";
import { perfisOrdens } from "@/lib/perfis-acesso";
import { getEmpresaSelecionada, SubscriptionBlockedError } from "@/lib/tenant";
import { withTenantPageRole } from "@/lib/tenant-page";
import { CabecalhoEmpresa } from "../[id]/cabecalho-empresa";
import { Imprimir } from "../[id]/imprimir";
import styles from "./relatorio.module.css";

type Props = {
  searchParams: Promise<{ q?: string; status?: string }>;
};

export default async function ListaOrdensImpressaoPage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const cookieStore = await cookies();
  const empresaSelecionada = await getEmpresaSelecionada(
    session.user.id,
    cookieStore.get("activeEmpresaId")?.value,
  );
  if (!empresaSelecionada) redirect("/dashboard");

  const { q, status } = await searchParams;
  const dados = await withTenantPageRole(session.user.id, empresaSelecionada.id, perfisOrdens, async (tx) => {
    const [empresa, ordens] = await Promise.all([
      tx.empresa.findFirstOrThrow({
        where: { id: empresaSelecionada.id },
        select: {
          razaoSocial: true,
          cnpj: true,
          inscricaoEstadual: true,
          endereco: true,
          telefone: true,
          whatsapp: true,
        },
      }),
      tx.ordemServico.findMany({
        where: filtroOrdensListagem(empresaSelecionada.id, q, status),
        take: 100,
        orderBy: { dataEntrada: "desc" },
        include: {
          cliente: { select: { nomeRazao: true } },
          objeto: { select: { tipo: true, identificadorPrincipal: true } },
        },
      }),
    ]);
    return { empresa, ordens };
  }).catch((error: unknown) => {
    if (error instanceof SubscriptionBlockedError) redirect("/assinatura-bloqueada");
    throw error;
  });

  const statusAplicado = Object.keys(statusLabels).find((value) => value === status);
  const filtros = [
    q?.trim() ? `Busca: ${q.trim()}` : null,
    statusAplicado ? `Status: ${statusLabels[statusAplicado as keyof typeof statusLabels]}` : null,
  ].filter(Boolean);

  return <main className={styles.pagina}>
    <nav className={styles.acoes} aria-label="Ações de impressão da lista">
      <Link className="secondary-button" href="/dashboard/ordens">Voltar às ordens</Link>
      <Imprimir />
      <p className={styles.orientacao}>Na janela de impressão, selecione papel A4 e desative cabeçalhos e rodapés do navegador.</p>
    </nav>
    <article className={styles.documento}>
      <header className={styles.cabecalho}>
        <CabecalhoEmpresa empresa={dados.empresa} />
        <h2>Lista de ordens de serviço</h2>
        <p>{filtros.length ? filtros.join(" · ") : "Todos os status"}</p>
        <p>{dados.ordens.length} {dados.ordens.length === 1 ? "registro" : "registros"} · emissão {new Intl.DateTimeFormat("pt-BR").format(new Date())}</p>
      </header>
      {dados.ordens.length ? <table className={styles.tabela}>
        <thead>
          <tr>
            <th>OS</th>
            <th>Entrada</th>
            <th>Cliente</th>
            <th>Série</th>
            <th>Defeito relatado</th>
            <th className={styles.valor}>Valor</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {dados.ordens.map((ordem) => <tr key={ordem.id}>
            <td>#{ordem.numeroSequencial}</td>
            <td>{new Intl.DateTimeFormat("pt-BR").format(ordem.dataEntrada)}</td>
            <td>{ordem.cliente.nomeRazao}</td>
            <td>{ordem.objeto?.tipo === "EQUIPAMENTO" ? ordem.objeto.identificadorPrincipal : "—"}</td>
            <td>{ordem.defeitoRelatado}</td>
            <td className={styles.valor}>{currency.format(Number(ordem.valorTotal))}</td>
            <td>{statusLabels[ordem.status]}</td>
          </tr>)}
        </tbody>
      </table> : <p className={styles.vazio}>Nenhuma ordem de serviço corresponde aos filtros aplicados.</p>}
    </article>
  </main>;
}
