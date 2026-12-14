import { test } from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { saldoPendente, valorBaixaValido } from "../src/lib/financeiro.ts";

const decimal = (value) => new Prisma.Decimal(value);

test("calcula o saldo após múltiplas baixas parciais sem arredondamento binário", () => {
  const pending = saldoPendente(decimal("100.00"), [
    { valor: decimal("30.25") },
    { valor: decimal("19.75") },
  ]);
  assert.equal(pending.toFixed(2), "50.00");
});

test("não permite baixa zero, negativa ou maior que o saldo", () => {
  const pending = decimal("50.00");
  assert.equal(valorBaixaValido(decimal("0"), pending), false);
  assert.equal(valorBaixaValido(decimal("-1"), pending), false);
  assert.equal(valorBaixaValido(decimal("50.01"), pending), false);
  assert.equal(valorBaixaValido(decimal("50.00"), pending), true);
});
