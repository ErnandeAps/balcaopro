BEGIN;
SELECT set_config('app.is_super_admin', 'true', true);

ALTER TABLE "clientes" ADD COLUMN "inscricao_estadual" TEXT;

COMMIT;
