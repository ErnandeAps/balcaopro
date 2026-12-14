import { z } from "zod";
import { autorizarConsulta } from "@/lib/consulta-acesso";
import { consultarFipe } from "@/lib/fipe";

export async function POST(request: Request) {
  const negado = await autorizarConsulta();
  if (negado) return negado;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ erro: "Requisição inválida." }, { status: 400 });
  }
  const parsed = z.object({
    tipo: z.enum(["carros", "motos", "caminhoes"]),
    marca: z.string().regex(/^\d{1,10}$/).optional(),
  }).safeParse(body);
  if (!parsed.success) return Response.json({ erro: "Consulta FIPE inválida." }, { status: 400 });
  try {
    const result = await consultarFipe(parsed.data.tipo, parsed.data.marca);
    if (result.status !== 200) return Response.json({ erro: result.erro }, { status: result.status });
    return Response.json(result.dados);
  } catch (error) {
    console.error("Falha ao consultar FIPE:", error);
    return Response.json({ erro: "Catálogo FIPE indisponível. Informe os dados manualmente." }, { status: 502 });
  }
}
