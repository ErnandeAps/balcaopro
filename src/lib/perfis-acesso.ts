import { Perfil } from "@prisma/client";

export const perfisResumo: Perfil[] = [Perfil.ADMIN_EMPRESA, Perfil.GERENTE];
export const perfisOperacionais: Perfil[] = [Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.ATENDENTE_BALCAO];
export const perfisOrdens: Perfil[] = [...perfisOperacionais, Perfil.TECNICO_MECANICO];
export const perfisFinanceiro: Perfil[] = [Perfil.ADMIN_EMPRESA, Perfil.GERENTE, Perfil.FINANCEIRO];
