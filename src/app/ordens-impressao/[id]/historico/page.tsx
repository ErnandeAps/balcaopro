import { StatusOS } from "@prisma/client";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { dashboardContext } from "@/lib/dashboard";
import { buscarHistoricoEquipamento, buscarRelatorioOs } from "@/lib/ordem-relatorio";
import { withTenantPageRole } from "@/lib/tenant-page";
import { perfisOrdens } from "@/lib/perfis-acesso";
import { CabecalhoEmpresa } from "../cabecalho-empresa";
import { Imprimir } from "../imprimir";
import styles from "../relatorio.module.css";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ formato?: string }>;
};

const statusLabels: Record<StatusOS, string> = {
  ABERTA: "Aberta",
  EM_ANALISE: "Em análise",
  AGUARDANDO_PECA: "Aguardando peça",
  AGUARDANDO_APROVACAO: "Aguardando aprovação",
  EM_EXECUCAO: "Em execução",
  AGUARDANDO_FATURAMENTO: "Aguardando faturamento",
  CONCLUIDA: "Concluída",
  AGUARDANDO_RETIRADA: "Aguardando retirada",
  ENTREGUE: "Entregue",
  CANCELADA: "Cancelada",
};
const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export default async function HistoricoEquipamentoPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { formato = "a4" } = await searchParams;
  if (!z.string().uuid().safeParse(id).success || !["a4", "80mm"].includes(formato)) notFound();

  const { usuarioId, empresaId } = await dashboardContext();
  const dados = await withTenantPageRole(usuarioId, empresaId, perfisOrdens, async (tx) => {
    const relatorio = await buscarRelatorioOs(tx, empresaId, id);
    if (!relatorio || relatorio.objeto?.tipo !== "EQUIPAMENTO") return null;
    const [historico, empresa] = await Promise.all([
      buscarHistoricoEquipamento(tx, empresaId, relatorio.objeto.identificadorPrincipal),
      tx.empresa.findFirstOrThrow({ where: { id: empresaId }, select: { logo: true } }),
    ]);
    return { ...relatorio, historico, logo: empresa.logo };
  });
  if (!dados || dados.objeto?.tipo !== "EQUIPAMENTO") notFound();

  const { ordem, empresa, objeto, historico, logo } = dados;
  const termica = formato === "80mm";
  const href = `/ordens-impressao/${id}/historico`;
  const cabecalhoEmpresa = <div><CabecalhoEmpresa empresa={empresa} /></div>;

  return <main className={styles.pagina}>
    <style>{termica ? "@page { size: auto; margin: 0; }" : "@page { size: A4; margin: 12mm; }"}</style>
    <nav className={styles.acoes} aria-label="Opções de impressão do histórico">
      <Link className="secondary-button" href={`/dashboard/ordens/cadastro?id=${id}`}>Voltar à OS</Link>
      <Link className="secondary-button" href={`${href}?formato=a4`} aria-current={!termica ? "page" : undefined}>A4</Link>
      <Link className="secondary-button" href={`${href}?formato=80mm`} aria-current={termica ? "page" : undefined}>Cupom 80 mm</Link>
      <Imprimir />
      <p className={styles.orientacao}>{termica ? "Na janela de impressão, escolha a impressora térmica e o papel de 80 mm. Desative cabeçalhos e rodapés do navegador." : "Na janela de impressão, escolha papel A4 e desative cabeçalhos e rodapés do navegador."}</p>
    </nav>

    <article className={`${styles.documento} ${termica ? styles.termica : styles.a4}`}>
      <header className={styles.cabecalho}>
        {logo ? <div className={styles.cabecalhoComLogo}>
          <Image className={styles.logo} src={`data:image/png;base64,${Buffer.from(logo).toString("base64")}`} alt={`Logo de ${empresa.razaoSocial}`} width={200} height={100} unoptimized />
          {cabecalhoEmpresa}
        </div> : cabecalhoEmpresa}
        <h2>Histórico do equipamento</h2>
        <p><strong>Série / IMEI:</strong> {objeto.identificadorPrincipal}</p>
        {objeto.descricao && <p>{objeto.descricao}</p>}
        <p>{[objeto.marca, objeto.modelo].filter(Boolean).join(" · ")}</p>
      </header>

      <section className={styles.secao}>
        <h3>Ordens de serviço (até 100 registros)</h3>
        {!historico.length && <p>Nenhuma ordem encontrada para esta série.</p>}
        {historico.map((registro) => <div className={styles.item} key={registro.id}>
          <p><strong>OS #{registro.numeroSequencial}</strong> · {dataHora.format(registro.dataEntrada)}</p>
          <p><strong>Cliente:</strong> {registro.cliente.nomeRazao} · <strong>Status:</strong> {statusLabels[registro.status]}</p>
          <p><strong>Defeito:</strong> {registro.defeitoRelatado}</p>
          {registro.laudoTecnico && <p><strong>Laudo:</strong> {registro.laudoTecnico}</p>}
        </div>)}
      </section>
      <footer className={styles.secao}>
        <p>Histórico consultado a partir da OS #{ordem.numeroSequencial}.</p>
      </footer>
    </article>
  </main>;
}
