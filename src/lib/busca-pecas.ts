function normalizar(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}

export function filtrarPecasPorNome<T extends { nome: string }>(pecas: T[], busca: string): T[] {
  const termo = normalizar(busca.trim());
  return pecas.filter((peca) => normalizar(peca.nome).includes(termo));
}
