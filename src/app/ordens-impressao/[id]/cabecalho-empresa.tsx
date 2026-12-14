import type { Empresa } from "@prisma/client";
import { linhasEnderecoEmpresa } from "@/lib/empresa-endereco";

type DadosEmpresa = Pick<Empresa, "razaoSocial" | "cnpj" | "inscricaoEstadual" | "endereco" | "telefone" | "whatsapp">;

export function CabecalhoEmpresa({ empresa }: { empresa: DadosEmpresa }) {
  const endereco = linhasEnderecoEmpresa(empresa.endereco);
  return <>
    <h1>{empresa.razaoSocial}</h1>
    <p>CNPJ: {empresa.cnpj} - IE: {empresa.inscricaoEstadual || "Não informada"}</p>
    <p>{endereco.rua}</p>
    <p>{endereco.cidadeCep}</p>
    <p>Fone: {empresa.telefone || "Não informado"} - WhatsApp: {empresa.whatsapp || "Não informado"}</p>
  </>;
}
