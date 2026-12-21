"use client";

import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";

const loginSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z.string().min(1, "Informe sua senha."),
});

type LoginValues = z.input<typeof loginSchema>;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [erro, setErro] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  async function submit(values: LoginValues) {
    setErro("");
    let result;
    try {
      result = await signIn("credentials", {
        email: values.email,
        password: values.password,
        redirect: false,
      });
    } catch {
      setErro("Não foi possível conectar ao servidor. Verifique a conexão e tente novamente.");
      return;
    }
    if (!result?.ok || result.error) {
      setErro(result?.error === "CredentialsSignin"
        ? "E-mail ou senha inválidos."
        : "Não foi possível entrar. Tente novamente.");
      return;
    }

    const requestedUrl = searchParams.get("callbackUrl");
    const destination =
      requestedUrl && /^\/(?![\\/])/.test(requestedUrl)
        ? requestedUrl
        : "/";
    router.replace(destination);
    router.refresh();
  }

  return (
    <form className="space-y-5" method="post" onSubmit={handleSubmit(submit)}>
      <noscript>
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          Ative o JavaScript para entrar.
        </p>
      </noscript>
      {searchParams.get("senha_alterada") === "1" && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">
          Senha alterada. Entre novamente com a nova senha.
        </p>
      )}
      {searchParams.get("convite") === "aceito" && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">
          Conta confirmada. Entre com a senha que você criou.
        </p>
      )}
      <label className="block space-y-2 text-sm font-medium text-slate-700">
        E-mail
        <input
          autoComplete="email"
          className="form-input"
          placeholder="voce@empresa.com"
          required
          type="email"
          {...register("email")}
        />
        {errors.email && <span className="block text-xs text-rose-700">{errors.email.message}</span>}
      </label>
      <label className="block space-y-2 text-sm font-medium text-slate-700">
        Senha
        <input
          autoComplete="current-password"
          className="form-input"
          placeholder="Sua senha"
          required
          type="password"
          {...register("password")}
        />
        {errors.password && <span className="block text-xs text-rose-700">{errors.password.message}</span>}
      </label>
      {erro && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
          {erro}
        </p>
      )}
      <Button className="h-11 w-full" disabled={isSubmitting} type="submit">
        {isSubmitting ? "Entrando..." : "Entrar na plataforma"}
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center bg-[#f3f6f9] px-4 pb-6 pt-12">
      <section className="my-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/50">
        <div className="mb-8">
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-lg font-bold text-white">
            BP
          </div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">
            BalcãoPro
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
            Acesse sua conta
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Entre para acompanhar sua operação em um só lugar.
          </p>
        </div>
        <Suspense fallback={<div className="h-52 animate-pulse rounded-lg bg-slate-100" />}>
          <LoginForm />
        </Suspense>
      </section>
      <footer className="mt-8 text-center text-xs text-slate-500">
        Copyright (c) 2026 Suportech automação Ltda. Todos os direitos reservados.
      </footer>
    </main>
  );
}
