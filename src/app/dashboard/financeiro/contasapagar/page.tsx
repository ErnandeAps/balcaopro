import { Contas } from "../contas";

export default async function ContasAPagar({ searchParams }: { searchParams: Promise<{ erro?: string; salvo?: string; editar?: string }> }) {
  return <Contas tipo="PAGAR" params={await searchParams} />;
}
