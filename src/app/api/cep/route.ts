import { z } from "zod";
import { consultarCep } from "@/lib/cep";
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
  const parsed = z.object({ cep: z.string().regex(/^\d{8}$/) }).safeParse(body);
  if (!parsed.success) return Response.json({ erro: "CEP inválido." }, { status: 400 });
  try {
    const result = await consultarCep(parsed.data.cep);
    if (result.status !== 200) return Response.json({ erro: result.erro }, { status: result.status });
    return Response.json(result.dados);
  } catch (error) {
    console.error("Falha ao consultar CEP:", error);
    return Response.json({ erro: "Consulta de CEP indisponível. Preencha o endereço manualmente." }, { status: 502 });
  }
}
