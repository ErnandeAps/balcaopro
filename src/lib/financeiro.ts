import { Prisma } from "@prisma/client";

export function saldoPendente(
  valor: Prisma.Decimal,
  pagamentos: { valor: Prisma.Decimal }[],
) {
  return pagamentos.reduce((saldo, pagamento) => saldo.minus(pagamento.valor), valor);
}

export function valorBaixaValido(valor: Prisma.Decimal, pendente: Prisma.Decimal) {
  return valor.gt(0) && valor.lte(pendente);
}
