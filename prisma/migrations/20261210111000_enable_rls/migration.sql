ALTER TABLE "empresas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "empresas" FORCE ROW LEVEL SECURITY;
CREATE POLICY "empresa_tenant_isolation" ON "empresas"
  USING (
    current_setting('app.is_super_admin', true) = 'true'
    OR "id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid
    OR EXISTS (
      SELECT 1 FROM "usuarios_empresas" AS "membership"
      WHERE "membership"."empresa_id" = "empresas"."id"
        AND "membership"."usuario_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        AND "membership"."ativo" = true
    )
  )
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "mensalidades_revenda" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mensalidades_revenda" FORCE ROW LEVEL SECURITY;
CREATE POLICY "mensalidade_tenant_isolation" ON "mensalidades_revenda"
  USING (
    current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid
  )
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "usuarios_empresas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "usuarios_empresas" FORCE ROW LEVEL SECURITY;
CREATE POLICY "membership_self_read" ON "usuarios_empresas"
  FOR SELECT USING (
    "usuario_id" = NULLIF(current_setting('app.current_user_id', true), '')::uuid
  );
CREATE POLICY "membership_tenant_manage" ON "usuarios_empresas"
  USING (
    current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid
  );

ALTER TABLE "clientes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "clientes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "clientes_tenant_isolation" ON "clientes"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "objetos_atendimento" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "objetos_atendimento" FORCE ROW LEVEL SECURITY;
CREATE POLICY "objetos_tenant_isolation" ON "objetos_atendimento"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "servicos_catalogo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "servicos_catalogo" FORCE ROW LEVEL SECURITY;
CREATE POLICY "servicos_tenant_isolation" ON "servicos_catalogo"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "pecas_produtos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pecas_produtos" FORCE ROW LEVEL SECURITY;
CREATE POLICY "pecas_tenant_isolation" ON "pecas_produtos"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "orcamentos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "orcamentos" FORCE ROW LEVEL SECURITY;
CREATE POLICY "orcamentos_tenant_isolation" ON "orcamentos"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "orcamento_itens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "orcamento_itens" FORCE ROW LEVEL SECURITY;
CREATE POLICY "orcamento_itens_tenant_isolation" ON "orcamento_itens"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "ordens_servico" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ordens_servico" FORCE ROW LEVEL SECURITY;
CREATE POLICY "os_tenant_isolation" ON "ordens_servico"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "os_itens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "os_itens" FORCE ROW LEVEL SECURITY;
CREATE POLICY "os_itens_tenant_isolation" ON "os_itens"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "vendas_balcao" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "vendas_balcao" FORCE ROW LEVEL SECURITY;
CREATE POLICY "vendas_tenant_isolation" ON "vendas_balcao"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "venda_balcao_itens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "venda_balcao_itens" FORCE ROW LEVEL SECURITY;
CREATE POLICY "venda_itens_tenant_isolation" ON "venda_balcao_itens"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "movimentacoes_estoque" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "movimentacoes_estoque" FORCE ROW LEVEL SECURITY;
CREATE POLICY "movimentacoes_tenant_isolation" ON "movimentacoes_estoque"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "categorias_financeiras" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "categorias_financeiras" FORCE ROW LEVEL SECURITY;
CREATE POLICY "categorias_tenant_isolation" ON "categorias_financeiras"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "contas_financeiras" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "contas_financeiras" FORCE ROW LEVEL SECURITY;
CREATE POLICY "contas_tenant_isolation" ON "contas_financeiras"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);

ALTER TABLE "lancamentos_financeiros" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lancamentos_financeiros" FORCE ROW LEVEL SECURITY;
CREATE POLICY "lancamentos_tenant_isolation" ON "lancamentos_financeiros"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);
