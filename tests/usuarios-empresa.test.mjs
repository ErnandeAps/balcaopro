import { test } from "node:test";
import assert from "node:assert/strict";
import { Perfil } from "@prisma/client";
import { atualizarUsuarioEmpresa, convidarUsuarioEmpresa } from "../src/lib/usuarios-empresa.ts";

function transacao({
  gestor = true,
  limite = 3,
  total = 1,
  convites = 0,
  conviteAtual = null,
  usuario = { id: "outro", ativo: true, isSuperAdmin: false, empresas: [] },
  vinculo = null,
} = {}) {
  const chamadas = [];
  return {
    chamadas,
    async $queryRaw() { chamadas.push("bloqueio"); },
    empresa: {
      async findFirstOrThrow() { return { plano: { limiteUsuarios: limite } }; },
    },
    user: {
      async findUnique() { return usuario; },
      async create() { chamadas.push("criar-conta"); return { id: "novo" }; },
    },
    conviteEmpresa: {
      async count() { return convites; },
      async findUnique() { return conviteAtual; },
      async upsert(args) {
        chamadas.push(["convidar", args]);
        return {
          id: "convite",
          email: args.create.email,
          nome: args.create.nome,
          empresa: { nomeFantasia: "Empresa" },
        };
      },
    },
    usuarioEmpresa: {
      async findFirst(args) { return args.where.usuarioId ? (gestor ? { id: "gestor" } : null) : vinculo; },
      async count() { return total; },
      async create(args) { chamadas.push(["vincular-direto", args]); },
      async updateMany(args) { chamadas.push(["alterar", args]); },
    },
  };
}

const dadosConvite = {
  nome: "Teste",
  email: "teste@example.com",
  tokenHash: "hash-do-token",
  expiraEm: new Date("2030-01-01"),
  perfil: Perfil.FINANCEIRO,
};

test("só administrador pode convidar e o convite não cria conta nem vínculo", async () => {
  const negado = transacao({ gestor: false });
  await assert.rejects(() => convidarUsuarioEmpresa(
    negado, "empresa", "gestor", dadosConvite,
  ));
  assert.deepEqual(negado.chamadas, ["bloqueio"]);

  const tx = transacao();
  assert.equal(
    (await convidarUsuarioEmpresa(tx, "empresa", "gestor", dadosConvite)).status,
    "salvo",
  );
  assert.equal(tx.chamadas.some((chamada) => chamada === "criar-conta"), false);
  assert.equal(
    tx.chamadas.some((chamada) => Array.isArray(chamada) && chamada[0] === "vincular-direto"),
    false,
  );
  const convite = tx.chamadas.find((chamada) => Array.isArray(chamada) && chamada[0] === "convidar");
  assert.equal(convite[1].create.tokenHash, "hash-do-token");
  assert.equal("senhaHash" in convite[1].create, false);
});

test("respeita limite e reserva de convites pendentes", async () => {
  const cheio = transacao({ limite: 2, total: 1, convites: 1 });
  assert.equal(
    (await convidarUsuarioEmpresa(cheio, "empresa", "gestor", dadosConvite)).status,
    "limite",
  );
  assert.deepEqual(cheio.chamadas, ["bloqueio"]);

  const reenviar = transacao({
    limite: 2,
    total: 1,
    convites: 1,
    conviteAtual: { aceitoEm: null, expiraEm: new Date("2030-01-01") },
  });
  assert.equal(
    (await convidarUsuarioEmpresa(reenviar, "empresa", "gestor", dadosConvite)).status,
    "salvo",
  );
});

test("impede convite de superadministrador e de conta já vinculada", async () => {
  const superadmin = transacao({ usuario: { id: "admin", ativo: true, isSuperAdmin: true, empresas: [] } });
  assert.equal(
    (await convidarUsuarioEmpresa(superadmin, "empresa", "gestor", dadosConvite)).status,
    "usuario_indisponivel",
  );
  const vinculado = transacao({
    usuario: { id: "outro", ativo: true, isSuperAdmin: false, empresas: [{ ativo: true }] },
  });
  assert.equal(
    (await convidarUsuarioEmpresa(vinculado, "empresa", "gestor", dadosConvite)).status,
    "ja_vinculado",
  );
});

test("impede remover o próprio acesso e reserva convites ao reativar", async () => {
  const proprio = transacao({ vinculo: { usuarioId: "gestor", ativo: true, usuario: { ativo: true, isSuperAdmin: false } } });
  assert.equal(await atualizarUsuarioEmpresa(proprio, "empresa", "gestor", "vinculo", Perfil.GERENTE, true), "proprio_acesso");
  assert.equal(await atualizarUsuarioEmpresa(proprio, "empresa", "gestor", "vinculo", Perfil.ADMIN_EMPRESA, false), "proprio_acesso");
  const cheio = transacao({ limite: 2, total: 1, convites: 1, vinculo: { usuarioId: "outro", ativo: false, usuario: { ativo: true, isSuperAdmin: false } } });
  assert.equal(await atualizarUsuarioEmpresa(cheio, "empresa", "gestor", "vinculo", Perfil.FINANCEIRO, true), "limite");
  assert.deepEqual(cheio.chamadas, ["bloqueio"]);
});
