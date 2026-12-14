import { test } from "node:test";
import assert from "node:assert/strict";
import { acessoEmpresaBloqueado } from "../src/lib/acesso-empresa.ts";

test("bloqueio manual impede acesso independentemente da assinatura", () => {
  for (const statusAssinatura of ["TRIAL", "ATIVA", "INADIMPLENTE_AVISO", "BLOQUEADA", "CANCELADA"]) {
    assert.equal(acessoEmpresaBloqueado({ acessoBloqueado: true, statusAssinatura }), true);
  }
});

test("desbloqueio manual não remove restrições da assinatura", () => {
  for (const statusAssinatura of ["BLOQUEADA", "CANCELADA"]) {
    assert.equal(acessoEmpresaBloqueado({ acessoBloqueado: false, statusAssinatura }), true);
  }
  for (const statusAssinatura of ["TRIAL", "ATIVA", "INADIMPLENTE_AVISO"]) {
    assert.equal(acessoEmpresaBloqueado({ acessoBloqueado: false, statusAssinatura }), false);
  }
});
