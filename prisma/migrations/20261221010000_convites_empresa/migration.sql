CREATE TABLE "convites_empresas" (
  "id" UUID NOT NULL,
  "token_hash" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "nome" TEXT NOT NULL,
  "empresa_id" UUID NOT NULL,
  "convidado_por_id" UUID NOT NULL,
  "perfil" "Perfil" NOT NULL,
  "expira_em" TIMESTAMP(3) NOT NULL,
  "aceito_em" TIMESTAMP(3),
  "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "convites_empresas_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "convites_empresas_token_hash_key"
  ON "convites_empresas"("token_hash");
CREATE UNIQUE INDEX "convites_empresas_empresa_id_email_key"
  ON "convites_empresas"("empresa_id", "email");
CREATE INDEX "convites_empresas_empresa_id_expira_em_aceito_em_idx"
  ON "convites_empresas"("empresa_id", "expira_em", "aceito_em");

ALTER TABLE "convites_empresas"
  ADD CONSTRAINT "convites_empresas_empresa_id_fkey"
  FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "convites_empresas"
  ADD CONSTRAINT "convites_empresas_convidado_por_id_fkey"
  FOREIGN KEY ("convidado_por_id") REFERENCES "usuarios"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "convites_empresas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "convites_empresas" FORCE ROW LEVEL SECURITY;

CREATE POLICY "convites_tenant_manage" ON "convites_empresas"
  USING (
    "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid
    OR "token_hash" = NULLIF(current_setting('app.invite_token_hash', true), '')
  )
  WITH CHECK (
    "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid
    OR "token_hash" = NULLIF(current_setting('app.invite_token_hash', true), '')
  );
