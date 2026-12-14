"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import type { dadosEtiquetaOs } from "@/lib/etiqueta-os";
import styles from "./etiqueta.module.css";

type Dados = ReturnType<typeof dadosEtiquetaOs>;

export function Etiqueta({ id, dados }: { id: string; dados: Dados }) {
  const conteudo = useRef<HTMLDivElement>(null);
  const [ajuste, setAjuste] = useState<"aguardando" | "ok" | "excedido">("aguardando");

  useLayoutEffect(() => {
    const elemento = conteudo.current;
    if (!elemento) return;
    let tamanho = 16;
    elemento.style.fontSize = `${tamanho}px`;
    const excedeu = () => elemento.scrollHeight > elemento.clientHeight || elemento.scrollWidth > elemento.clientWidth;
    while (excedeu() && tamanho > 6) {
      tamanho -= 0.25;
      elemento.style.fontSize = `${tamanho}px`;
    }
    setAjuste(excedeu() ? "excedido" : "ok");
  }, [dados]);

  return <main className={styles.pagina}>
    <style>{"@page { size: 50mm 30mm; margin: 0; }"}</style>
    <nav className={styles.acoes} aria-label="Opções da etiqueta">
      <Link className="secondary-button" href={`/dashboard/ordens/cadastro?id=${id}`}>Voltar à OS</Link>
      <button className="primary-button" type="button" disabled={ajuste !== "ok"} onClick={() => window.print()}>Imprimir etiqueta</button>
      <p>Selecione na impressora e no navegador o papel de 50 mm de largura por 30 mm de altura, orientação paisagem e escala de 100%. Desative margens, cabeçalhos e rodapés.</p>
      <p>Se a impressão sair deslocada ou cortada, confira o tamanho da etiqueta e calibre a impressora nas preferências do driver.</p>
      {ajuste === "excedido" && <p role="alert">Os dados são longos demais para esta etiqueta. Revise os dados da OS, do cliente ou da empresa antes de imprimir.</p>}
    </nav>

    <article className={styles.etiqueta} aria-label="Etiqueta de identificação do equipamento">
      <div className={styles.conteudo} ref={conteudo}>
        <h1>{dados.empresa}</h1>
        <p className={styles.ordem}><span><strong>OS Nº</strong> <strong className={styles.numero}>{dados.numero}</strong></span><span>{dados.data}</span></p>
        <p><strong>Cliente:</strong> {dados.cliente}</p>
        <p><strong>Fone:</strong> {dados.telefoneCliente}</p>
        <p><strong>Série:</strong> {dados.serie}</p>
        <p><strong>Fone:</strong> {dados.telefoneEmpresa}</p>
      </div>
    </article>
  </main>;
}
