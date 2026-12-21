import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { dashboardContext } from "@/lib/dashboard";
import { buscarRelatorioOs } from "@/lib/ordem-relatorio";
import { withTenantPageRole } from "@/lib/tenant-page";
import { perfisOrdens } from "@/lib/perfis-acesso";
import { CabecalhoEmpresa } from "../cabecalho-empresa";
import { Imprimir } from "../imprimir";
import styles from "./recibo.module.css";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ formato?: string }>;
};

const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

function Linha({ titulo, texto }: { titulo: string; texto: string | null | undefined }) {
  if (!texto) return null;
  return <p><strong>{titulo}:</strong> {texto}</p>;
}

export default async function ReciboEntregaPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { formato = "a4" } = await searchParams;
  if (!z.string().uuid().safeParse(id).success || !["a4", "80mm"].includes(formato)) notFound();

  const { usuarioId, empresaId } = await dashboardContext();
  const dados = await withTenantPageRole(usuarioId, empresaId, perfisOrdens, (tx) => buscarRelatorioOs(tx, empresaId, id));
  if (!dados || dados.ordem.status !== "ENTREGUE" || dados.objeto?.tipo !== "EQUIPAMENTO") notFound();

  const { ordem, empresa, cliente, objeto } = dados;
  const termica = formato === "80mm";
  const href = `/ordens-impressao/${id}/recibo`;

  return <main className={styles.pagina}>
    <style>{termica ? "@page { size: auto; margin: 0; }" : "@page { size: A4; margin: 15mm; }"}</style>
    <nav className={styles.acoes} aria-label="Opções do recibo">
      <Link className="secondary-button" href={`/dashboard/ordens/cadastro?id=${id}`}>Voltar à OS</Link>
      <Link className="secondary-button" href={`${href}?formato=a4`} aria-current={!termica ? "page" : undefined}>A4</Link>
      <Link className="secondary-button" href={`${href}?formato=80mm`} aria-current={termica ? "page" : undefined}>Cupom 80 mm</Link>
      <Imprimir />
      <p>{termica ? "Escolha a impressora térmica e o papel de 80 mm. Desative cabeçalhos e rodapés do navegador." : "Escolha papel A4 e desative cabeçalhos e rodapés do navegador."} Colha a assinatura do cliente no recibo.</p>
    </nav>
    <article className={`${styles.recibo} ${termica ? styles.termica : ""}`}>
      <header className={styles.cabecalho}>
        <CabecalhoEmpresa empresa={empresa} />
        <h2>RECIBO DE ENTREGA DE EQUIPAMENTO</h2>
      </header>

      <section className={styles.secao}>
        <h3>Identificação da ordem</h3>
        <Linha titulo="Ordem de serviço" texto={`#${ordem.numeroSequencial}`} />
        <Linha titulo="Data de entrega" texto={ordem.dataEntrega ? dataHora.format(ordem.dataEntrega) : "Não registrada"} />
      </section>

      <section className={styles.secao}>
        <h3>Cliente</h3>
        <Linha titulo="Nome" texto={cliente.nomeRazao} />
        <Linha titulo="CPF/CNPJ" texto={cliente.documento} />
      </section>

      <section className={styles.secao}>
        <h3>Equipamento entregue</h3>
        <Linha titulo="Número de série / IMEI" texto={objeto.identificadorPrincipal} />
        <Linha titulo="Descrição" texto={objeto.descricao} />
        <Linha titulo="Marca" texto={objeto.marca} />
        <Linha titulo="Modelo" texto={objeto.modelo} />
      </section>

      <p className={styles.declaracao}>
        Confirmo o recebimento do equipamento identificado acima, referente à ordem de serviço indicada neste recibo.
      </p>

      <footer className={styles.assinaturas}>
        <p><span>Assinatura do cliente ou responsável</span><strong>{cliente.nomeRazao}</strong></p>
        <p><span>Responsável pela entrega</span><strong>{empresa.nomeFantasia}</strong></p>
      </footer>
    </article>
  </main>;
}
