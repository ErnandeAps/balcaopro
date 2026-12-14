BEGIN;
SELECT set_config('app.is_super_admin', 'true', true);

ALTER TABLE "empresas" ADD COLUMN "inscricao_municipal" TEXT;
ALTER TABLE "usuarios" ADD COLUMN "senha_versao" INTEGER NOT NULL DEFAULT 0;

COMMIT;
