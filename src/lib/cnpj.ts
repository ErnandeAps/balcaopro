import { z } from "zod";

const responseSchema = z.object({
  razao_social: z.string().min(1),
  ddd_telefone_1: z.string().nullish(),
  email: z.string().nullish(),
  cep: z.string().nullish(),
  descricao_tipo_de_logradouro: z.string().nullish(),
  logradouro: z.string().nullish(),
  numero: z.string().nullish(),
  complemento: z.string().nullish(),
  bairro: z.string().nullish(),
  municipio: z.string().nullish(),
  uf: z.string().nullish(),
});

export async function consultarCnpj(cnpj: string, fetcher: typeof fetch = fetch) {
  const response = await fetcher(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "User-Agent": "BalcaoPro/1.0",
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    if (response.status === 404) {
      return { status: 404, erro: "CNPJ não encontrado." } as const;
    }
    if (response.status === 429) {
      return { status: 429, erro: "Limite de consultas atingido. Aguarde e tente novamente." } as const;
    }
    console.error("Consulta à BrasilAPI recusada. Status:", response.status);
    return { status: 502, erro: "Consulta de CNPJ indisponível. Tente novamente ou preencha os dados manualmente." } as const;
  }

  const body: unknown = await response.json();
  const parsed = responseSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error("Resposta inválida da BrasilAPI para consulta de CNPJ.");
  }
  const d = parsed.data;
  return {
    status: 200,
    dados: {
      nomeRazao: d.razao_social,
      telefone: d.ddd_telefone_1 || "",
      email: d.email || "",
      cep: d.cep || "",
      logradouro: [d.descricao_tipo_de_logradouro, d.logradouro].filter(Boolean).join(" "),
      numero: d.numero || "",
      complemento: d.complemento || "",
      bairro: d.bairro || "",
      cidade: d.municipio || "",
      uf: d.uf || "",
    },
  } as const;
}
