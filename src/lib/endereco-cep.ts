type Endereco = { cep: string; logradouro: string; bairro: string; cidade: string; uf: string };
type DadosCep = Pick<Endereco, "logradouro" | "bairro" | "cidade" | "uf">;

export function aplicarEnderecoCep<T extends Endereco>(atual: T, inicial: T, dados: DadosCep, cep: string): T {
  if (atual.cep.replace(/\D/g, "") !== cep) return atual;
  const updates: Partial<DadosCep> = {};
  for (const key of ["logradouro", "bairro", "cidade", "uf"] as const) {
    if (atual[key] === inicial[key]) updates[key] = dados[key];
  }
  return { ...atual, ...updates };
}
