import nodemailer from "nodemailer";

export class ConviteEmailError extends Error {
  constructor() {
    super("Não foi possível enviar o convite por e-mail.");
    this.name = "ConviteEmailError";
  }
}

function appUrl() {
  const configured = process.env.APP_URL?.trim() || process.env.AUTH_URL?.trim();
  const value = configured || (process.env.NODE_ENV !== "production" ? "http://localhost:3000" : "");
  if (!value) throw new ConviteEmailError();

  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) throw new ConviteEmailError();
    if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
      throw new ConviteEmailError();
    }
    return url;
  } catch (error) {
    if (error instanceof ConviteEmailError) throw error;
    throw new ConviteEmailError();
  }
}

export async function enviarEmailConvite({
  token,
  email,
  nome,
  empresa,
}: {
  token: string;
  email: string;
  nome: string;
  empresa: string;
}) {
  const host = process.env.SMTP_HOST?.trim();
  const from = process.env.MAIL_FROM?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD;
  if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConviteEmailError();
  }
  if ((user && !password) || (!user && password)) throw new ConviteEmailError();

  const url = appUrl();
  url.pathname = "/convite";
  url.search = new URLSearchParams({ token }).toString();

  try {
    const transport = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      ...(user ? { auth: { user, pass: password } } : {}),
    });
    await transport.sendMail({
      from,
      to: email,
      subject: `Convite para acessar ${empresa} no BalcãoPro`,
      text: [
        `Olá, ${nome}.`,
        "",
        `Você recebeu um convite para acessar a empresa ${empresa} no BalcãoPro.`,
        "Para confirmar que este e-mail pertence a você, abra o link abaixo:",
        "",
        url.toString(),
        "",
        "O convite expira em 72 horas e só pode ser usado uma vez.",
        "Se você não reconhece este convite, ignore esta mensagem.",
      ].join("\n"),
    });
  } catch (error) {
    console.error("Falha no envio de convite por e-mail.", error);
    throw new ConviteEmailError();
  }
}
