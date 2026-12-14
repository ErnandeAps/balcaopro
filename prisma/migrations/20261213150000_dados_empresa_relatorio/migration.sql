BEGIN;
SELECT set_config('app.is_super_admin', 'true', true);

ALTER TABLE "empresas" ADD COLUMN "inscricao_estadual" TEXT;
ALTER TABLE "empresas" ADD COLUMN "whatsapp" TEXT;

COMMIT;
