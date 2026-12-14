import { z } from "zod";

const enderecoSchema = z.object({
  state: z.string().nullish(),
  city: z.string().nullish(),
  neighborhood: z.string().nullish(),
  street: z.string().nullish(),
});

export async function consultarCep(cep: string, fetcher: typeof fetch = fetch) {
  const response = await fetcher(`https://brasilapi.com.br/api/cep/v2/${cep}`, {
    cache: "no-store",
    headers: { Accept: "application/json", "User-Agent": "BalcaoPro/1.0" },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    if (response.status === 404) return { status: 404, erro: "CEP não encontrado." } as const;
    if (response.status === 429) return { status: 429, erro: "Limite de consultas atingido. Tente novamente mais tarde." } as const;
    console.error("Consulta de CEP recusada. Status:", response.status);
    return { status: 502, erro: "Consulta de CEP indisponível. Preencha o endereço manualmente." } as const;
  }
  const body: unknown = await response.json();
  const result = enderecoSchema.safeParse(body);
  if (!result.success || !result.data.city || !result.data.state) throw new Error("Resposta inválida da BrasilAPI para CEP.");
  return {
    status: 200,
    dados: {
      logradouro: result.data.street || "",
      bairro: result.data.neighborhood || "",
      cidade: result.data.city,
      uf: result.data.state,
    },
  } as const;
}
