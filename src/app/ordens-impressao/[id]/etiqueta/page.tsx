import { notFound } from "next/navigation";
import { z } from "zod";
import { dashboardContext } from "@/lib/dashboard";
import { dadosEtiquetaOs } from "@/lib/etiqueta-os";
import { buscarRelatorioOs } from "@/lib/ordem-relatorio";
import { withTenantPageRole } from "@/lib/tenant-page";
import { perfisOrdens } from "@/lib/perfis-acesso";
import { Etiqueta } from "./etiqueta";

type Props = { params: Promise<{ id: string }> };

export default async function EtiquetaOsPage({ params }: Props) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const { usuarioId, empresaId } = await dashboardContext();
  const dados = await withTenantPageRole(usuarioId, empresaId, perfisOrdens, (tx) => buscarRelatorioOs(tx, empresaId, id));
  if (!dados) notFound();

  return <Etiqueta id={id} dados={dadosEtiquetaOs(dados)} />;
}
