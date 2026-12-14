-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Segmento" AS ENUM ('ASSISTENCIA_TECNICA', 'AUTO_PECAS_OFICINA', 'MISTO');

-- CreateEnum
CREATE TYPE "StatusAssinatura" AS ENUM ('TRIAL', 'ATIVA', 'INADIMPLENTE_AVISO', 'BLOQUEADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "StatusMensalidade" AS ENUM ('PENDENTE', 'PAGO', 'ATRASADO', 'ISENTO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "Perfil" AS ENUM ('ADMIN_EMPRESA', 'GERENTE', 'TECNICO_MECANICO', 'ATENDENTE_BALCAO', 'FINANCEIRO');

-- CreateEnum
CREATE TYPE "TipoPessoa" AS ENUM ('PF', 'PJ');

-- CreateEnum
CREATE TYPE "TipoObjeto" AS ENUM ('EQUIPAMENTO', 'VEICULO');

-- CreateEnum
CREATE TYPE "StatusOrcamento" AS ENUM ('RASCUNHO', 'ENVIADO', 'APROVADO', 'REJEITADO', 'CONVERTIDO_OS');

-- CreateEnum
CREATE TYPE "TipoItem" AS ENUM ('SERVICO', 'PECA');

-- CreateEnum
CREATE TYPE "StatusOS" AS ENUM ('ABERTA', 'EM_ANALISE', 'AGUARDANDO_PECA', 'AGUARDANDO_APROVACAO', 'EM_EXECUCAO', 'CONCLUIDA', 'ENTREGUE', 'CANCELADA');

-- CreateEnum
CREATE TYPE "StatusVenda" AS ENUM ('CONCLUIDA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "TipoMovimentacao" AS ENUM ('ENTRADA_COMPRA', 'SAIDA_OS', 'SAIDA_BALCAO', 'ESTORNO', 'AJUSTE_MANUAL');

-- CreateEnum
CREATE TYPE "TipoCategoriaFinanceira" AS ENUM ('RECEITA', 'DESPESA');

-- CreateEnum
CREATE TYPE "TipoLancamento" AS ENUM ('RECEBER', 'PAGAR');

-- CreateEnum
CREATE TYPE "StatusLancamento" AS ENUM ('PENDENTE', 'PAGO', 'ATRASADO', 'CANCELADO');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" UUID NOT NULL,
    "nome" TEXT,
    "email" TEXT,
    "email_verificado_em" TIMESTAMP(3),
    "image" TEXT,
    "senha_hash" TEXT,
    "is_super_admin" BOOLEAN NOT NULL DEFAULT false,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "userId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("provider","providerAccountId")
);

-- CreateTable
CREATE TABLE "sessions" (
    "sessionToken" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "verification_tokens" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_tokens_pkey" PRIMARY KEY ("identifier","token")
);

-- CreateTable
CREATE TABLE "planos_assinatura" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "valor_mensal" DECIMAL(10,2) NOT NULL,
    "limite_usuarios" INTEGER NOT NULL,
    "limite_os_mes" INTEGER NOT NULL,
    "modulos_habilitados" JSONB NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "planos_assinatura_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "empresas" (
    "id" UUID NOT NULL,
    "plano_id" UUID NOT NULL,
    "razao_social" TEXT NOT NULL,
    "nome_fantasia" TEXT NOT NULL,
    "cnpj" TEXT NOT NULL,
    "segmento" "Segmento" NOT NULL,
    "telefone" TEXT,
    "email" TEXT,
    "endereco_json" JSONB,
    "status_assinatura" "StatusAssinatura" NOT NULL DEFAULT 'TRIAL',
    "dia_vencimento" INTEGER NOT NULL DEFAULT 5,
    "data_proximo_vencimento" DATE,
    "dias_tolerancia" INTEGER NOT NULL DEFAULT 5,
    "motivo_bloqueio" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "empresas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mensalidades_revenda" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "plano_id" UUID NOT NULL,
    "competencia" TEXT NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "data_vencimento" DATE NOT NULL,
    "data_pagamento" DATE,
    "status" "StatusMensalidade" NOT NULL DEFAULT 'PENDENTE',
    "forma_pagamento" TEXT,
    "gateway_id" TEXT,
    "link_pagamento" TEXT,
    "observacoes" TEXT,

    CONSTRAINT "mensalidades_revenda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuarios_empresas" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "perfil" "Perfil" NOT NULL,
    "comissao_percentual" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "usuarios_empresas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clientes" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "tipo_pessoa" "TipoPessoa" NOT NULL,
    "nome_razao" TEXT NOT NULL,
    "documento" TEXT,
    "telefone" TEXT,
    "whatsapp" TEXT,
    "email" TEXT,
    "endereco_json" JSONB,
    "limite_credito" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "observacoes" TEXT,

    CONSTRAINT "clientes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "objetos_atendimento" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "tipo" "TipoObjeto" NOT NULL,
    "marca" TEXT,
    "modelo" TEXT,
    "ano_fabricacao" INTEGER,
    "cor" TEXT,
    "identificador_principal" TEXT NOT NULL,
    "identificador_secundario" TEXT,
    "quilometragem_horimetro" INTEGER,
    "acessorios_padrao" TEXT,
    "observacoes" TEXT,

    CONSTRAINT "objetos_atendimento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "servicos_catalogo" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "valor_padrao" DECIMAL(10,2) NOT NULL,
    "tempo_estimado_min" INTEGER NOT NULL,
    "garantia_dias" INTEGER NOT NULL DEFAULT 90,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "servicos_catalogo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pecas_produtos" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "codigo_sku" TEXT NOT NULL,
    "codigo_fabricante" TEXT,
    "codigo_barras_ean" TEXT,
    "nome" TEXT NOT NULL,
    "marca_peca" TEXT,
    "aplicacao_veiculos_modelos" JSONB,
    "localizacao_fisica" TEXT,
    "unidade" TEXT NOT NULL DEFAULT 'UN',
    "preco_custo" DECIMAL(10,2) NOT NULL,
    "margem_lucro" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "preco_venda" DECIMAL(10,2) NOT NULL,
    "estoque_atual" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "estoque_minimo" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "pecas_produtos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orcamentos" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "numero_sequencial" INTEGER NOT NULL,
    "cliente_id" UUID NOT NULL,
    "objeto_id" UUID,
    "usuario_id" UUID NOT NULL,
    "status" "StatusOrcamento" NOT NULL DEFAULT 'RASCUNHO',
    "validade_ate" DATE,
    "valor_servicos" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "valor_pecas" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "desconto" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "valor_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "observacoes" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orcamentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orcamento_itens" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "orcamento_id" UUID NOT NULL,
    "tipo" "TipoItem" NOT NULL,
    "servico_id" UUID,
    "peca_id" UUID,
    "descricao" TEXT NOT NULL,
    "quantidade" DECIMAL(12,3) NOT NULL,
    "valor_unitario" DECIMAL(10,2) NOT NULL,
    "valor_total" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "orcamento_itens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ordens_servico" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "numero_sequencial" INTEGER NOT NULL,
    "orcamento_id" UUID,
    "cliente_id" UUID NOT NULL,
    "objeto_id" UUID,
    "tecnico_id" UUID,
    "quilometragem_entrada" INTEGER,
    "checklist_entrada_json" JSONB,
    "defeito_relatado" TEXT NOT NULL,
    "laudo_tecnico" TEXT,
    "status" "StatusOS" NOT NULL DEFAULT 'ABERTA',
    "data_entrada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "data_previsao" TIMESTAMP(3),
    "data_conclusao" TIMESTAMP(3),
    "data_garantia_ate" TIMESTAMP(3),
    "valor_servicos" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "valor_pecas" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "desconto" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "valor_total" DECIMAL(10,2) NOT NULL DEFAULT 0,

    CONSTRAINT "ordens_servico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "os_itens" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "os_id" UUID NOT NULL,
    "tipo" "TipoItem" NOT NULL,
    "servico_id" UUID,
    "peca_id" UUID,
    "tecnico_executor_id" UUID,
    "descricao" TEXT NOT NULL,
    "quantidade" DECIMAL(12,3) NOT NULL,
    "valor_unitario" DECIMAL(10,2) NOT NULL,
    "valor_total" DECIMAL(10,2) NOT NULL,
    "estoque_baixado" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "os_itens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vendas_balcao" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "numero_sequencial" INTEGER NOT NULL,
    "cliente_id" UUID,
    "vendedor_id" UUID NOT NULL,
    "status" "StatusVenda" NOT NULL DEFAULT 'CONCLUIDA',
    "subtotal" DECIMAL(10,2) NOT NULL,
    "desconto" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "valor_total" DECIMAL(10,2) NOT NULL,
    "forma_pagamento" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vendas_balcao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venda_balcao_itens" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "venda_id" UUID NOT NULL,
    "peca_id" UUID NOT NULL,
    "quantidade" DECIMAL(12,3) NOT NULL,
    "valor_unitario" DECIMAL(10,2) NOT NULL,
    "valor_total" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "venda_balcao_itens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimentacoes_estoque" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "peca_id" UUID NOT NULL,
    "os_id" UUID,
    "venda_balcao_id" UUID,
    "tipo" "TipoMovimentacao" NOT NULL,
    "quantidade" DECIMAL(12,3) NOT NULL,
    "custo_unitario" DECIMAL(10,2) NOT NULL,
    "observacao" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimentacoes_estoque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categorias_financeiras" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "tipo" "TipoCategoriaFinanceira" NOT NULL,

    CONSTRAINT "categorias_financeiras_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contas_financeiras" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "saldo_inicial" DECIMAL(10,2) NOT NULL DEFAULT 0,

    CONSTRAINT "contas_financeiras_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lancamentos_financeiros" (
    "id" UUID NOT NULL,
    "empresa_id" UUID NOT NULL,
    "os_id" UUID,
    "venda_balcao_id" UUID,
    "cliente_id" UUID,
    "categoria_id" UUID NOT NULL,
    "conta_id" UUID NOT NULL,
    "tipo" "TipoLancamento" NOT NULL,
    "descricao" TEXT NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "data_vencimento" DATE NOT NULL,
    "data_pagamento" DATE,
    "status" "StatusLancamento" NOT NULL DEFAULT 'PENDENTE',
    "forma_pagamento" TEXT,

    CONSTRAINT "lancamentos_financeiros_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_sessionToken_key" ON "sessions"("sessionToken");

-- CreateIndex
CREATE UNIQUE INDEX "verification_tokens_token_key" ON "verification_tokens"("token");

-- CreateIndex
CREATE UNIQUE INDEX "empresas_cnpj_key" ON "empresas"("cnpj");

-- CreateIndex
CREATE INDEX "empresas_status_assinatura_idx" ON "empresas"("status_assinatura");

-- CreateIndex
CREATE INDEX "mensalidades_revenda_status_data_vencimento_idx" ON "mensalidades_revenda"("status", "data_vencimento");

-- CreateIndex
CREATE UNIQUE INDEX "mensalidades_revenda_empresa_id_competencia_key" ON "mensalidades_revenda"("empresa_id", "competencia");

-- CreateIndex
CREATE INDEX "usuarios_empresas_empresa_id_idx" ON "usuarios_empresas"("empresa_id");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_empresas_usuario_id_empresa_id_key" ON "usuarios_empresas"("usuario_id", "empresa_id");

-- CreateIndex
CREATE INDEX "clientes_empresa_id_nome_razao_idx" ON "clientes"("empresa_id", "nome_razao");

-- CreateIndex
CREATE UNIQUE INDEX "clientes_empresa_id_documento_key" ON "clientes"("empresa_id", "documento");

-- CreateIndex
CREATE INDEX "objetos_atendimento_empresa_id_identificador_principal_idx" ON "objetos_atendimento"("empresa_id", "identificador_principal");

-- CreateIndex
CREATE UNIQUE INDEX "servicos_catalogo_empresa_id_codigo_key" ON "servicos_catalogo"("empresa_id", "codigo");

-- CreateIndex
CREATE INDEX "pecas_produtos_empresa_id_codigo_fabricante_idx" ON "pecas_produtos"("empresa_id", "codigo_fabricante");

-- CreateIndex
CREATE UNIQUE INDEX "pecas_produtos_empresa_id_codigo_sku_key" ON "pecas_produtos"("empresa_id", "codigo_sku");

-- CreateIndex
CREATE UNIQUE INDEX "orcamentos_empresa_id_numero_sequencial_key" ON "orcamentos"("empresa_id", "numero_sequencial");

-- CreateIndex
CREATE INDEX "orcamento_itens_empresa_id_orcamento_id_idx" ON "orcamento_itens"("empresa_id", "orcamento_id");

-- CreateIndex
CREATE INDEX "ordens_servico_empresa_id_status_idx" ON "ordens_servico"("empresa_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ordens_servico_empresa_id_numero_sequencial_key" ON "ordens_servico"("empresa_id", "numero_sequencial");

-- CreateIndex
CREATE INDEX "os_itens_empresa_id_os_id_idx" ON "os_itens"("empresa_id", "os_id");

-- CreateIndex
CREATE UNIQUE INDEX "vendas_balcao_empresa_id_numero_sequencial_key" ON "vendas_balcao"("empresa_id", "numero_sequencial");

-- CreateIndex
CREATE INDEX "venda_balcao_itens_empresa_id_venda_id_idx" ON "venda_balcao_itens"("empresa_id", "venda_id");

-- CreateIndex
CREATE INDEX "movimentacoes_estoque_empresa_id_criado_em_idx" ON "movimentacoes_estoque"("empresa_id", "criado_em");

-- CreateIndex
CREATE UNIQUE INDEX "categorias_financeiras_empresa_id_nome_tipo_key" ON "categorias_financeiras"("empresa_id", "nome", "tipo");

-- CreateIndex
CREATE UNIQUE INDEX "contas_financeiras_empresa_id_nome_key" ON "contas_financeiras"("empresa_id", "nome");

-- CreateIndex
CREATE INDEX "lancamentos_financeiros_empresa_id_status_data_vencimento_idx" ON "lancamentos_financeiros"("empresa_id", "status", "data_vencimento");

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "empresas" ADD CONSTRAINT "empresas_plano_id_fkey" FOREIGN KEY ("plano_id") REFERENCES "planos_assinatura"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensalidades_revenda" ADD CONSTRAINT "mensalidades_revenda_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensalidades_revenda" ADD CONSTRAINT "mensalidades_revenda_plano_id_fkey" FOREIGN KEY ("plano_id") REFERENCES "planos_assinatura"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuarios_empresas" ADD CONSTRAINT "usuarios_empresas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuarios_empresas" ADD CONSTRAINT "usuarios_empresas_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "objetos_atendimento" ADD CONSTRAINT "objetos_atendimento_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "objetos_atendimento" ADD CONSTRAINT "objetos_atendimento_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servicos_catalogo" ADD CONSTRAINT "servicos_catalogo_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pecas_produtos" ADD CONSTRAINT "pecas_produtos_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_objeto_id_fkey" FOREIGN KEY ("objeto_id") REFERENCES "objetos_atendimento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orcamento_itens" ADD CONSTRAINT "orcamento_itens_orcamento_id_fkey" FOREIGN KEY ("orcamento_id") REFERENCES "orcamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orcamento_itens" ADD CONSTRAINT "orcamento_itens_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos_catalogo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orcamento_itens" ADD CONSTRAINT "orcamento_itens_peca_id_fkey" FOREIGN KEY ("peca_id") REFERENCES "pecas_produtos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordens_servico" ADD CONSTRAINT "ordens_servico_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordens_servico" ADD CONSTRAINT "ordens_servico_orcamento_id_fkey" FOREIGN KEY ("orcamento_id") REFERENCES "orcamentos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordens_servico" ADD CONSTRAINT "ordens_servico_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordens_servico" ADD CONSTRAINT "ordens_servico_objeto_id_fkey" FOREIGN KEY ("objeto_id") REFERENCES "objetos_atendimento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordens_servico" ADD CONSTRAINT "ordens_servico_tecnico_id_fkey" FOREIGN KEY ("tecnico_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "os_itens" ADD CONSTRAINT "os_itens_os_id_fkey" FOREIGN KEY ("os_id") REFERENCES "ordens_servico"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "os_itens" ADD CONSTRAINT "os_itens_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos_catalogo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "os_itens" ADD CONSTRAINT "os_itens_peca_id_fkey" FOREIGN KEY ("peca_id") REFERENCES "pecas_produtos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "os_itens" ADD CONSTRAINT "os_itens_tecnico_executor_id_fkey" FOREIGN KEY ("tecnico_executor_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendas_balcao" ADD CONSTRAINT "vendas_balcao_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendas_balcao" ADD CONSTRAINT "vendas_balcao_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendas_balcao" ADD CONSTRAINT "vendas_balcao_vendedor_id_fkey" FOREIGN KEY ("vendedor_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venda_balcao_itens" ADD CONSTRAINT "venda_balcao_itens_venda_id_fkey" FOREIGN KEY ("venda_id") REFERENCES "vendas_balcao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venda_balcao_itens" ADD CONSTRAINT "venda_balcao_itens_peca_id_fkey" FOREIGN KEY ("peca_id") REFERENCES "pecas_produtos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimentacoes_estoque" ADD CONSTRAINT "movimentacoes_estoque_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimentacoes_estoque" ADD CONSTRAINT "movimentacoes_estoque_peca_id_fkey" FOREIGN KEY ("peca_id") REFERENCES "pecas_produtos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimentacoes_estoque" ADD CONSTRAINT "movimentacoes_estoque_os_id_fkey" FOREIGN KEY ("os_id") REFERENCES "ordens_servico"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimentacoes_estoque" ADD CONSTRAINT "movimentacoes_estoque_venda_balcao_id_fkey" FOREIGN KEY ("venda_balcao_id") REFERENCES "vendas_balcao"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categorias_financeiras" ADD CONSTRAINT "categorias_financeiras_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contas_financeiras" ADD CONSTRAINT "contas_financeiras_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lancamentos_financeiros" ADD CONSTRAINT "lancamentos_financeiros_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lancamentos_financeiros" ADD CONSTRAINT "lancamentos_financeiros_os_id_fkey" FOREIGN KEY ("os_id") REFERENCES "ordens_servico"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lancamentos_financeiros" ADD CONSTRAINT "lancamentos_financeiros_venda_balcao_id_fkey" FOREIGN KEY ("venda_balcao_id") REFERENCES "vendas_balcao"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lancamentos_financeiros" ADD CONSTRAINT "lancamentos_financeiros_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lancamentos_financeiros" ADD CONSTRAINT "lancamentos_financeiros_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categorias_financeiras"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lancamentos_financeiros" ADD CONSTRAINT "lancamentos_financeiros_conta_id_fkey" FOREIGN KEY ("conta_id") REFERENCES "contas_financeiras"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

