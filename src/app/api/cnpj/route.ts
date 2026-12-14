import { z } from "zod";
import { consultarCnpj } from "@/lib/cnpj";
import { autorizarConsulta } from "@/lib/consulta-acesso";

export async function POST(request: Request) {
  const negado = await autorizarConsulta();
  if (negado) return negado;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ erro: "Requisição inválida." }, { status: 400 });
  }
  const parsed = z.object({ cnpj: z.string().regex(/^\d{14}$/) }).safeParse(body);
  if (!parsed.success) return Response.json({ erro: "CNPJ inválido." }, { status: 400 });

  try {
    const result = await consultarCnpj(parsed.data.cnpj);
    if (result.status !== 200) {
      return Response.json({ erro: result.erro }, { status: result.status });
    }
    return Response.json(result.dados);
  } catch (error) {
    console.error("Falha ao consultar BrasilAPI:", error);
    return Response.json({ erro: "Não foi possível consultar a BrasilAPI. Tente novamente ou preencha os dados manualmente." }, { status: 502 });
  }
}
