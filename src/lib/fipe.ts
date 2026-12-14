import { z } from "zod";

const opcao = z.object({
  codigo: z.union([z.string().regex(/^\d+$/), z.number().int().nonnegative()]).transform(String),
  nome: z.string().min(1),
});

export async function consultarFipe(tipo: "carros" | "motos" | "caminhoes", marca?: string, fetcher: typeof fetch = fetch) {
  const path = marca ? `${tipo}/marcas/${marca}/modelos` : `${tipo}/marcas`;
  const response = await fetcher(`https://parallelum.com.br/fipe/api/v1/${path}`, {
    cache: "no-store",
    headers: { Accept: "application/json", "User-Agent": "BalcaoPro/1.0" },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    if (response.status === 429) return { status: 429, erro: "Limite diário de consultas FIPE atingido. Informe os dados manualmente." } as const;
    console.error("Consulta FIPE recusada. Status:", response.status);
    return { status: 502, erro: "Catálogo FIPE indisponível. Informe os dados manualmente." } as const;
  }
  const body: unknown = await response.json();
  const parsed = (marca ? z.object({ modelos: z.array(opcao) }).transform((value) => value.modelos) : z.array(opcao)).safeParse(body);
  if (!parsed.success) throw new Error("Resposta inválida do catálogo FIPE.");
  return { status: 200, dados: parsed.data } as const;
}
