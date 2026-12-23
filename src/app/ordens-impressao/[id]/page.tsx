import { StatusOS } from "@prisma/client";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { dashboardContext } from "@/lib/dashboard";
import { currency } from "@/lib/formats";
import { buscarRelatorioOs } from "@/lib/ordem-relatorio";
import { withTenantPageRole } from "@/lib/tenant-page";
import { perfisOrdens } from "@/lib/perfis-acesso";
import { CabecalhoEmpresa } from "./cabecalho-empresa";
import { Imprimir } from "./imprimir";
import styles from "./relatorio.module.css";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ formato?: string }>;
};

const statusLabels: Record<StatusOS, string> = {
  ABERTA: "Aberta", EM_ANALISE: "Em análise", AGUARDANDO_PECA: "Aguardando peça",
  AGUARDANDO_APROVACAO: "Aguardando aprovação", EM_EXECUCAO: "Em execução", AGUARDANDO_FATURAMENTO: "Aguardando faturamento",
  CONCLUIDA: "Concluída", AGUARDANDO_RETIRADA: "Aguardando retirada", ENTREGUE: "Entregue", CANCELADA: "Cancelada",
};
const checklistSchema = z.object({
  estado: z.string().nullish(), combustivel: z.string().nullish(),
  avarias: z.string().nullish(), acessorios: z.string().nullish(),
});
const dataHora = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const dataDia = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });
const valor = (numero: { toString(): string }) => currency.format(Number(numero.toString()));

function Linha({ titulo, texto }: { titulo: string; texto: string | null | undefined }) {
  if (!texto) return null;
  return <p><strong>{titulo}:</strong> {texto}</p>;
}

export default async function RelatorioOsPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { formato = "a4" } = await searchParams;
  if (!z.string().uuid().safeParse(id).success || !["a4", "80mm"].includes(formato)) notFound();

  const { usuarioId, empresaId } = await dashboardContext();
  const termica = formato === "80mm";
  const { dados, logo } = await withTenantPageRole(usuarioId, empresaId, perfisOrdens, async (tx) => {
    const dados = await buscarRelatorioOs(tx, empresaId, id);
    if (!dados || termica) return { dados, logo: null };
    const empresa = await tx.empresa.findFirstOrThrow({ where: { id: empresaId }, select: { logo: true } });
    return { dados, logo: empresa.logo };
  });
  if (!dados) notFound();
  const { ordem, empresa, cliente, objeto, tecnico } = dados;
  const checklist = checklistSchema.safeParse(ordem.checklistEntrada);
  const entrada = checklist.success ? checklist.data : null;
  const href = `/ordens-impressao/${id}`;

  return <main className={styles.pagina}>
    <style>{termica ? "@page { size: auto; margin: 0; }" : "@page { size: A4; margin: 12mm; }"}</style>
    <nav className={styles.acoes} aria-label="Opções de impressão">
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
          <div><CabecalhoEmpresa empresa={empresa} /></div>
        </div> : <CabecalhoEmpresa empresa={empresa} />}
        <h2>Ordem de serviço {termica ? "#" : ""}{ordem.numeroSequencial}</h2>
        <p className={styles.status}>Status: {statusLabels[ordem.status]}</p>
      </header>

      <section className={styles.secao}>
        <h3>Dados da ordem</h3>
        <div className={styles.linhas}>
          <Linha titulo="Entrada" texto={dataHora.format(ordem.dataEntrada)} />
          <Linha titulo="Previsão" texto={ordem.dataPrevisao ? dataDia.format(ordem.dataPrevisao) : null} />
          <Linha titulo="Conclusão" texto={ordem.dataConclusao ? dataHora.format(ordem.dataConclusao) : null} />
          <Linha titulo="Garantia até" texto={ordem.dataGarantiaAte ? dataDia.format(ordem.dataGarantiaAte) : null} />
          <Linha titulo="Técnico" texto={tecnico?.usuario.name || tecnico?.usuario.email || (ordem.tecnicoId ? "Não disponível" : null)} />
        </div>
      </section>

      <section className={styles.secao}>
        <h3>Cliente</h3>
        <div className={styles.linhas}>
          <Linha titulo="Nome" texto={cliente.nomeRazao} />
          <Linha titulo="CPF/CNPJ" texto={cliente.documento} />
          <Linha titulo="Telefone" texto={cliente.telefone} />
          <Linha titulo="WhatsApp" texto={cliente.whatsapp} />
          <Linha titulo="E-mail" texto={cliente.email} />
        </div>
      </section>

      {objeto && <section className={styles.secao}>
        <h3>{objeto.tipo === "VEICULO" ? "Veículo" : "Equipamento"}</h3>
        <div className={styles.linhas}>
          <Linha titulo={objeto.tipo === "VEICULO" ? "Placa" : "Série / IMEI"} texto={objeto.identificadorPrincipal} />
          <Linha titulo="Descrição" texto={objeto.descricao} />
          <Linha titulo="Marca" texto={objeto.marca} />
          <Linha titulo="Modelo" texto={objeto.modelo} />
          <Linha titulo="Versão" texto={objeto.versao} />
          <Linha titulo="Cor" texto={objeto.cor} />
          <Linha titulo="Ano de fabricação / modelo" texto={objeto.anoFabricacao || objeto.anoModelo ? `${objeto.anoFabricacao ?? "—"} / ${objeto.anoModelo ?? "—"}` : null} />
          {objeto.tipo === "VEICULO" && <Linha titulo="KM de entrada" texto={ordem.quilometragemEntrada?.toString()} />}
        </div>
      </section>}

      <section className={styles.secao}>
        <h3>Atendimento</h3>
        <div className={styles.texto}><Linha titulo="Defeito relatado" texto={ordem.defeitoRelatado} /></div>
        {ordem.laudoTecnico && <div className={styles.texto}><Linha titulo="Laudo técnico" texto={ordem.laudoTecnico} /></div>}
        <Linha titulo="Estado físico" texto={entrada?.estado} />
        {objeto?.tipo === "VEICULO" && <><Linha titulo="Combustível" texto={entrada?.combustivel} /><Linha titulo="Avarias" texto={entrada?.avarias} /></>}
        <Linha titulo="Acessórios deixados" texto={entrada?.acessorios} />
      </section>

      <section className={styles.secao}>
        <h3>Serviços e peças</h3>
        {!ordem.itens.length && <p>Nenhum item registrado.</p>}
        {termica ? ordem.itens.map((item) => <div className={styles.item} key={item.id}>
          <p><strong>{item.tipo === "PECA" ? "Peça" : "Serviço"}:</strong> {item.descricao}</p>
          <p>{item.quantidade.toString()} × {valor(item.valorUnitario)} = {valor(item.valorTotal)}</p>
        </div>) : ordem.itens.length > 0 && <table className={styles.tabelaItens}>
          <thead><tr><th scope="col">Descrição</th><th scope="col">Qtd.</th><th scope="col">Valor unit.</th><th scope="col">Total</th></tr></thead>
          <tbody>{ordem.itens.map((item) => <tr key={item.id}>
            <td><span className={styles.tipoItem}>{item.tipo === "PECA" ? "Peça" : "Serviço"}</span>{item.descricao}</td>
            <td>{item.quantidade.toString()}</td><td>{valor(item.valorUnitario)}</td><td>{valor(item.valorTotal)}</td>
          </tr>)}</tbody>
        </table>}
        <div className={styles.valores}>
          <p>Serviços: {valor(ordem.valorServicos)}</p>
          <p>Peças: {valor(ordem.valorPecas)}</p>
          {ordem.desconto.gt(0) && <p>Desconto: {valor(ordem.desconto)}</p>}
          <p className={styles.total}>Total: {valor(ordem.valorTotal)}</p>
        </div>
      </section>
      <footer className={styles.assinaturas}><p>Assinatura do cliente</p><p>Responsável pelo atendimento</p></footer>
      <section className={styles.condicoes}>
        <h3>CONDIÇÕES GERAIS:</h3>
        <p>A liberação do equipamento acontecerá somente após o pagamento desta Ordem de Serviço.</p>
        <p>Ao finalizar o orçamento caso não aprovado será cobrado uma taxa de 70,00 Reais referente ao orçamento.</p>
        <p>O equipamento que não for retirado no prazo de 30 dias será descartado sem aviso prévio.</p>
        <p>A Suportek não se responsabiliza por programas, arquivos ou qualquer informação armazenada no disco rígido dos equipamentos.</p>
        <p>Garantia de peça e serviço de 90 dias a contar da data de emissão da nota de serviço.</p>
        <p>Agradecemos por escolher a Suportech automação como sua parceira em soluções e equipamento para automação comercial.</p>
      </section>
    </article>
  </main>;
}
