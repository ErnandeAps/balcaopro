import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

const plans = [
  {
    nome: "Básico",
    descricao: "Essencial para iniciar a operação.",
    valorMensal: "99.90",
    limiteUsuarios: 3,
    limiteOsMes: 150,
    modulosHabilitados: ["ASSISTENCIA"],
  },
  {
    nome: "Profissional",
    descricao: "Gestão completa para equipes em crescimento.",
    valorMensal: "199.90",
    limiteUsuarios: 10,
    limiteOsMes: 1000,
    modulosHabilitados: ["ASSISTENCIA", "AUTO_PECAS", "PDV"],
  },
];

async function main() {
  for (const plan of plans) {
    const existing = await prisma.planoAssinatura.findFirst({
      where: { nome: plan.nome },
      select: { id: true },
    });
    const data = {
      descricao: plan.descricao,
      valorMensal: plan.valorMensal,
      limiteUsuarios: plan.limiteUsuarios,
      limiteOsMes: plan.limiteOsMes,
      modulosHabilitados: plan.modulosHabilitados,
      ativo: true,
    };
    if (existing) {
      await prisma.planoAssinatura.update({ where: { id: existing.id }, data });
    } else {
      await prisma.planoAssinatura.create({ data: plan });
    }
  }

  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (email || password) {
    if (!email || !password || password.length < 12 || Buffer.byteLength(password, "utf8") > 72) {
      throw new Error(
        "Defina BOOTSTRAP_ADMIN_EMAIL e uma BOOTSTRAP_ADMIN_PASSWORD com 12 a 72 bytes.",
      );
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    const passwordHash = await hash(password, 12);
    if (!existingUser) {
      await prisma.user.create({
        data: {
          name: "Administrador",
          email,
          passwordHash,
          isSuperAdmin: true,
          ativo: true,
        },
      });
    } else if (!existingUser.isSuperAdmin) {
      throw new Error("O e-mail do administrador inicial já pertence a um usuário comum.");
    } else {
      await prisma.user.update({
        where: { id: existingUser.id },
        data: {
          passwordHash,
          ativo: true,
          senhaVersao: { increment: 1 },
        },
      });
    }
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
