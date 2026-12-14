import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("../src/app/ordens-impressao/[id]/page.tsx", import.meta.url), "utf8");
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText;
const id = "00000000-0000-4000-8000-000000000001";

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
    "@/lib/tenant": { withTenant: async (usuario, empresa, callback) => {
      assert.equal(usuario, "usuario");
      assert.equal(empresa, "empresa-ativa");
      return callback(tx);
    } },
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
