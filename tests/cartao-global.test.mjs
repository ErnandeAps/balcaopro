import { test } from "node:test";
import assert from "node:assert/strict";
import { atualizarCartaoGlobal, cartaoGlobalSchema, podeEditarCartao } from "../src/lib/cartao-global.ts";

const dados = {
  titulo: "BalcãoPro",
  descricao: "Gestão integrada",
  textoLink: "Ver resumo",
  destino: "/dashboard",
};
const admin = { email: "admin@bp.com", ativo: true, isSuperAdmin: true };

test("somente a conta ativa admin@bp.com com perfil de superadministrador pode editar", async () => {
  for (const usuario of [
    null,
    { ...admin, ativo: false },
    { ...admin, isSuperAdmin: false },
    { ...admin, email: "outro@bp.com" },
  ]) {
    let escreveu = false;
    const tx = {
      user: { async findUnique() { return usuario; } },
      async $queryRaw() { escreveu = true; },
      cartaoGlobal: { async update() { escreveu = true; } },
    };
    assert.equal(podeEditarCartao(usuario), false);
    assert.equal(await atualizarCartaoGlobal(tx, "id", dados), false);
    assert.equal(escreveu, false);
  }
});

test("atualiza o cartão após verificar a conta no banco", async () => {
  const chamadas = [];
  const tx = {
    user: { async findUnique(args) { chamadas.push(["usuario", args]); return admin; } },
    async $queryRaw(parts, id) { chamadas.push(["contexto", parts.join("?"), id]); },
    cartaoGlobal: { async update(args) { chamadas.push(["update", args]); } },
  };
  assert.equal(await atualizarCartaoGlobal(tx, "id", dados), true);
  assert.deepEqual(chamadas.map(([nome]) => nome), ["usuario", "contexto", "update"]);
  assert.deepEqual(chamadas[2][1], { where: { id: 1 }, data: dados });
});

test("valida textos e aceita apenas caminhos internos ou URLs HTTP(S)", () => {
  for (const destino of ["/dashboard", "/dashboard?pagina=1", "https://example.com", "http://localhost:3000"]) {
    assert.equal(cartaoGlobalSchema.safeParse({ ...dados, destino }).success, true, destino);
  }
  for (const destino of ["javascript:alert(1)", "//example.com", "/\\example.com", "https://user:pass@example.com", "not-a-url", "/dashboard\nnext"]) {
    assert.equal(cartaoGlobalSchema.safeParse({ ...dados, destino }).success, false, destino);
  }
  assert.equal(cartaoGlobalSchema.safeParse({ ...dados, titulo: " " }).success, false);
  assert.equal(cartaoGlobalSchema.safeParse({ ...dados, descricao: "a".repeat(201) }).success, false);
});
