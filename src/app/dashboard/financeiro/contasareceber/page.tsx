import { Contas } from "../contas";

export default async function ContasAReceber({ searchParams }: { searchParams: Promise<{ erro?: string; salvo?: string; editar?: string }> }) {
  return <Contas tipo="RECEBER" params={await searchParams} />;
}
