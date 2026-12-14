export function sessaoSenhaValida(versao: unknown, usuario: { ativo: boolean; senhaVersao: number } | null) {
  if (!usuario?.ativo) return false;
  const versaoSessao = versao === undefined ? 0 : versao;
  return Number.isInteger(versaoSessao) && versaoSessao === usuario.senhaVersao;
}
