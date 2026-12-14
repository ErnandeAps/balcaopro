import { test } from "node:test";
import assert from "node:assert/strict";
import { compare, hash } from "bcryptjs";
import { dadosEstabelecimentoSchema, salvarEstabelecimento, senhaPropriaSchema, trocarSenhaPropria } from "../src/lib/estabelecimento.ts";
import { sessaoSenhaValida } from "../src/lib/sessao-senha.ts";

const campos = {
  nomeFantasia: "Loja", telefone: "", whatsapp: "123", email: "CONTATO@example.com",
  logradouro: "Rua", numero: "1", complemento: "", bairro: "", cidade: "", uf: "rn", cep: "",
};

test("salva somente dados permitidos na empresa ativa e preserva outros campos do endereço", async () => {
  let update;
  const tx = { empresa: {
    async findFirstOrThrow(args) {
      assert.deepEqual(args.where, { id: "empresa-ativa" });
      return { endereco: { referencia: "perto da praça" } };
    },
    async update(args) { update = args; },
  } };
  const dados = dadosEstabelecimentoSchema.parse({
    ...campos, razaoSocial: "Tentativa", cnpj: "123", inscricaoEstadual: "1", inscricaoMunicipal: "2", empresaId: "outra",
  });
  await salvarEstabelecimento(tx, "empresa-ativa", dados);
  assert.deepEqual(update.where, { id: "empresa-ativa" });
  assert.equal(update.data.razaoSocial, undefined);
  assert.equal(update.data.cnpj, undefined);
  assert.equal(update.data.inscricaoEstadual, undefined);
  assert.equal(update.data.inscricaoMunicipal, undefined);
  assert.equal(update.data.endereco.referencia, "perto da praça");
  assert.equal(update.data.endereco.uf, "RN");
  assert.equal(update.data.email, "contato@example.com");
});

test("não sobrescreve endereço em formato inválido", async () => {
  const tx = { empresa: { async findFirstOrThrow() { return { endereco: "inválido" }; } } };
  await assert.rejects(() => salvarEstabelecimento(tx, "empresa", dadosEstabelecimentoSchema.parse(campos)), /endereço/);
});

test("valida confirmação e limites de bytes da senha", () => {
  const senha = { senhaAtual: "antiga", novaSenha: "nova senha segura", confirmacao: "nova senha segura" };
  assert.equal(senhaPropriaSchema.safeParse(senha).success, true);
  assert.equal(senhaPropriaSchema.safeParse({ ...senha, confirmacao: "diferente" }).success, false);
  assert.equal(senhaPropriaSchema.safeParse({ ...senha, novaSenha: "a".repeat(11), confirmacao: "a".repeat(11) }).success, false);
  assert.equal(senhaPropriaSchema.safeParse({ ...senha, novaSenha: "é".repeat(37), confirmacao: "é".repeat(37) }).success, false);
});

test("troca somente a senha própria com comparação atômica e invalida as sessões", async () => {
  const anterior = await hash("senha anterior segura", 4);
  let atualizacao;
  const tx = { user: {
    async findUnique(args) { assert.deepEqual(args.where, { id: "usuario" }); return { ativo: true, passwordHash: anterior }; },
    async updateMany(args) { atualizacao = args; return { count: 1 }; },
  } };
  const dados = { senhaAtual: "senha anterior segura", novaSenha: "nova senha segura", confirmacao: "nova senha segura" };
  assert.equal(await trocarSenhaPropria(tx, "usuario", dados), "salva");
  assert.deepEqual(atualizacao.where, { id: "usuario", ativo: true, passwordHash: anterior });
  assert.deepEqual(atualizacao.data.senhaVersao, { increment: 1 });
  assert.equal(await compare(dados.novaSenha, atualizacao.data.passwordHash), true);
  assert.equal(await trocarSenhaPropria(tx, "usuario", { ...dados, senhaAtual: "incorreta" }), "senha_atual_incorreta");
  tx.user.updateMany = async () => ({ count: 0 });
  assert.equal(await trocarSenhaPropria(tx, "usuario", dados), "senha_alterada");
});

test("aceita token anterior à migração até trocar a senha e rejeita sessões revogadas", () => {
  assert.equal(sessaoSenhaValida(undefined, { ativo: true, senhaVersao: 0 }), true);
  assert.equal(sessaoSenhaValida(undefined, { ativo: true, senhaVersao: 1 }), false);
  assert.equal(sessaoSenhaValida(1, { ativo: true, senhaVersao: 1 }), true);
  assert.equal(sessaoSenhaValida("1", { ativo: true, senhaVersao: 1 }), false);
  assert.equal(sessaoSenhaValida(1, { ativo: false, senhaVersao: 1 }), false);
  assert.equal(sessaoSenhaValida(1, null), false);
});
