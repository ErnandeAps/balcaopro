ALTER TABLE "objetos_atendimento" ADD COLUMN "descricao" TEXT;

CREATE TABLE "equipamentos_catalogo" (
  "id" UUID NOT NULL,
  "empresa_id" UUID NOT NULL,
  "descricao" TEXT NOT NULL,
  "marca" TEXT NOT NULL,
  "modelo" TEXT NOT NULL,
  "ativo" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "equipamentos_catalogo_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "equipamentos_catalogo_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "equipamentos_catalogo_empresa_id_descricao_marca_modelo_key" ON "equipamentos_catalogo"("empresa_id", "descricao", "marca", "modelo");
CREATE INDEX "equipamentos_catalogo_empresa_id_idx" ON "equipamentos_catalogo"("empresa_id");
ALTER TABLE "equipamentos_catalogo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "equipamentos_catalogo" FORCE ROW LEVEL SECURITY;
CREATE POLICY "equipamentos_catalogo_tenant_isolation" ON "equipamentos_catalogo"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);
