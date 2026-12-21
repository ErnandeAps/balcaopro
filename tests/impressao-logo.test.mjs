import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { linhasEnderecoEmpresa } from "../src/lib/empresa-endereco.ts";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("../src/app/ordens-impressao/[id]/page.tsx", import.meta.url), "utf8");
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText;
const id = "00000000-0000-4000-8000-000000000001";
const cabecalhoSource = readFileSync(new URL("../src/app/ordens-impressao/[id]/cabecalho-empresa.tsx", import.meta.url), "utf8");
const cabecalhoCode = ts.transpileModule(cabecalhoSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const cabecalhoModule = { exports: {} };
vm.runInNewContext(cabecalhoCode, {
  module: cabecalhoModule, exports: cabecalhoModule.exports,
  require: (name) => name === "@/lib/empresa-endereco" ? { linhasEnderecoEmpresa } : require(name),
});
const { CabecalhoEmpresa } = cabecalhoModule.exports;

async function render(formato, logo, itens = []) {
  const consultas = [];
  const tx = { empresa: { async findFirstOrThrow(args) { consultas.push(args); return { logo }; } } };
  const dados = {
    ordem: { numeroSequencial: 42, status: "ABERTA", dataEntrada: new Date("2026-01-01"), itens, valorServicos: 0, valorPecas: 0, desconto: { gt: () => false }, valorTotal: 0 },
    empresa: { razaoSocial: "Empresa Teste" },
    cliente: { nomeRazao: "Cliente" },
    objeto: null, tecnico: null,
  };
  const modules = {
    "next/image": { __esModule: true, default: ({ src, alt, className }) => React.createElement("img", { src, alt, className }) },
    "next/link": { __esModule: true, default: ({ children, href }) => React.createElement("a", { href }, children) },
    "next/navigation": { notFound: () => { throw new Error("notFound"); } },
    "@/lib/dashboard": { dashboardContext: async () => ({ usuarioId: "usuario", empresaId: "empresa-ativa" }) },
    "@/lib/tenant-page": { withTenantPageRole: async (usuario, empresa, perfis, callback) => {
      assert.equal(usuario, "usuario");
      assert.equal(empresa, "empresa-ativa");
      return callback(tx);
    } },
    "@/lib/perfis-acesso": { perfisOrdens: [] },
    "@/lib/ordem-relatorio": { buscarRelatorioOs: async () => dados },
    "@/lib/formats": { currency: { format: (value) => String(value) } },
    "./cabecalho-empresa": { CabecalhoEmpresa: () => React.createElement("h1", null, "Empresa Teste") },
    "./imprimir": { Imprimir: () => null },
    "./relatorio.module.css": { __esModule: true, default: new Proxy({}, { get: (_, name) => name }) },
  };
  const mod = { exports: {} };
  vm.runInNewContext(code, { module: mod, exports: mod.exports, Buffer, require: (name) => modules[name] ?? require(name) });
  const page = await mod.exports.default({ params: Promise.resolve({ id }), searchParams: Promise.resolve({ formato }) });
  return { html: renderToStaticMarkup(page), consultas };
}

test("impressão A4 exibe a logo da empresa ativa quando cadastrada", async () => {
  const { html, consultas } = await render("a4", Buffer.from("imagem"));
  assert.match(html, /data:image\/png;base64,aW1hZ2Vt/);
  assert.match(html, /alt="Logo de Empresa Teste"/);
  assert.match(html, /class="cabecalhoComLogo"><img [^>]*class="logo"/);
  assert.match(html, /<h2>Ordem de serviço 42<\/h2>/);
  assert.equal(consultas.length, 1);
  assert.equal(consultas[0].where.id, "empresa-ativa");
});

test("sem logo ou no formato térmico não exibe imagem", async () => {
  const semLogo = await render("a4", null);
  assert.doesNotMatch(semLogo.html, /data:image\/png/);
  const termica = await render("80mm", Buffer.from("imagem"));
  assert.doesNotMatch(termica.html, /data:image\/png/);
  assert.match(termica.html, /<h2>Ordem de serviço #42<\/h2>/);
  assert.equal(termica.consultas.length, 0);
});

test("A4 apresenta itens em tabela e mantém o formato térmico existente", async () => {
  const itens = [{ id: "1", tipo: "PECA", descricao: "Fonte", quantidade: 2, valorUnitario: 10, valorTotal: 20 }];
  const a4 = await render("a4", null, itens);
  assert.match(a4.html, /<table class="tabelaItens">/);
  assert.match(a4.html, /Peça<\/span>Fonte/);
  assert.match(a4.html, /<td>2<\/td><td>10<\/td><td>20<\/td>/);
  const termica = await render("80mm", null, itens);
  assert.doesNotMatch(termica.html, /<table/);
  assert.match(termica.html, /<strong>Peça:<\/strong> Fonte/);
  assert.match(termica.html, /2 × 10 = 20/);
});

test("histórico incorpora a logo da empresa ativa nos dois formatos sem mudar os dados", async () => {
  const historicoSource = readFileSync(new URL("../src/app/ordens-impressao/[id]/historico/page.tsx", import.meta.url), "utf8");
  const historicoCode = ts.transpileModule(historicoSource, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  for (const [formato, logo] of [["a4", Buffer.from("imagem")], ["80mm", Buffer.from("imagem")], ["a4", null]]) {
    const consultas = [];
    const tx = { empresa: { async findFirstOrThrow(args) { consultas.push(args); return { logo }; } } };
    const relatorio = {
      ordem: { numeroSequencial: 42 },
      empresa: {
        nomeFantasia: "Nome Fantasia", razaoSocial: "Empresa Teste", cnpj: "123", inscricaoEstadual: "456",
        telefone: "555-0123", whatsapp: "555-9999", email: "empresa@example.com",
        endereco: { logradouro: "Rua A", numero: "10", bairro: "Centro", cidade: "Natal", uf: "RN", cep: "59000-000" },
      },
      objeto: { tipo: "EQUIPAMENTO", identificadorPrincipal: "SERIE-1", descricao: "Impressora", marca: "Marca", modelo: "Modelo" },
    };
    const modules = {
      "next/image": { __esModule: true, default: ({ src, alt, className }) => React.createElement("img", { src, alt, className }) },
      "next/link": { __esModule: true, default: ({ children, href }) => React.createElement("a", { href }, children) },
      "next/navigation": { notFound: () => { throw new Error("notFound"); } },
      "@/lib/dashboard": { dashboardContext: async () => ({ usuarioId: "usuario", empresaId: "empresa-ativa" }) },
      "@/lib/tenant-page": { withTenantPageRole: async (usuario, empresa, perfis, callback) => callback(tx) },
      "@/lib/perfis-acesso": { perfisOrdens: [] },
      "@/lib/ordem-relatorio": {
        buscarRelatorioOs: async () => relatorio,
        buscarHistoricoEquipamento: async () => [{ id: "1", numeroSequencial: 42, dataEntrada: new Date("2026-01-01"), cliente: { nomeRazao: "Cliente" }, status: "ABERTA", defeitoRelatado: "Falha", laudoTecnico: null }],
      },
      "../cabecalho-empresa": { CabecalhoEmpresa },
      "../imprimir": { Imprimir: () => null },
      "../relatorio.module.css": { __esModule: true, default: new Proxy({}, { get: (_, name) => name }) },
    };
    const mod = { exports: {} };
    vm.runInNewContext(historicoCode, { module: mod, exports: mod.exports, Buffer, require: (name) => modules[name] ?? require(name) });
    const page = await mod.exports.default({ params: Promise.resolve({ id }), searchParams: Promise.resolve({ formato }) });
    const html = renderToStaticMarkup(page);
    assert.equal(consultas[0].where.id, "empresa-ativa");
    assert.match(html, /Histórico do equipamento/);
    assert.match(html, /<h1>Empresa Teste<\/h1><p>CNPJ: 123 - IE: 456<\/p><p>Rua A, 10 - Centro<\/p><p>Natal \/ RN - CEP: 59000-000<\/p>/);
    assert.match(html, /Fone: 555-0123 - WhatsApp: 555-9999/);
    assert.doesNotMatch(html, /Nome Fantasia|empresa@example\.com/);
    assert.match(html, /SERIE-1/);
    assert.match(html, /Defeito:<\/strong> Falha/);
    if (logo) assert.match(html, /data:image\/png;base64,aW1hZ2Vt/);
    else assert.doesNotMatch(html, /data:image\/png/);
  }
});

test("cabeçalho compartilhado mantém telefone e WhatsApp nos demais relatórios", () => {
  const empresa = { razaoSocial: "Empresa", cnpj: "123", inscricaoEstadual: null, endereco: null, telefone: "555-0123", whatsapp: "555-9999" };
  const html = renderToStaticMarkup(React.createElement(CabecalhoEmpresa, { empresa }));
  assert.match(html, /IE: Não informada/);
  assert.match(html, /Endereço não informado/);
  assert.match(html, /Fone: 555-0123 - WhatsApp: 555-9999/);
});
