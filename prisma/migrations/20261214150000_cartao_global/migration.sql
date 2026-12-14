CREATE TABLE "cartao_global" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "titulo" TEXT NOT NULL,
  "descricao" TEXT NOT NULL,
  "texto_link" TEXT NOT NULL,
  "destino" TEXT NOT NULL,
  CONSTRAINT "cartao_global_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "cartao_global_id_unico" CHECK ("id" = 1)
);

INSERT INTO "cartao_global" ("id", "titulo", "descricao", "texto_link", "destino")
VALUES (1, 'BalcãoPro', 'Gestão integrada para sua operação.', 'Ver resumo', '/dashboard');

ALTER TABLE "cartao_global" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cartao_global" FORCE ROW LEVEL SECURITY;
CREATE POLICY "cartao_global_leitura" ON "cartao_global" FOR SELECT USING (true);
CREATE POLICY "cartao_global_edicao" ON "cartao_global" FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM "usuarios"
    WHERE "id" = NULLIF(current_setting('app.cartao_editor_id', true), '')::uuid
      AND "ativo" = true AND "is_super_admin" = true AND "email" = 'admin@bp.com'
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM "usuarios"
    WHERE "id" = NULLIF(current_setting('app.cartao_editor_id', true), '')::uuid
      AND "ativo" = true AND "is_super_admin" = true AND "email" = 'admin@bp.com'
  ));
