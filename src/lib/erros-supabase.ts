// Traduz os erros do Supabase (Auth e Storage) para mensagens em português.
// Nunca se mostra o texto original em inglês: códigos conhecidos têm mensagem própria
// e tudo o resto cai numa mensagem genérica.

type ErroSupabase = { code?: string | null; message?: string | null; status?: number | null } | null | undefined

const POR_CODIGO: Record<string, string> = {
  invalid_credentials: 'Email ou palavra-passe incorrectos.',
  email_not_confirmed: 'Confirme o seu email antes de entrar. Verifique a sua caixa de entrada.',
  user_already_exists: 'Já existe uma conta com este email. Entre na sua conta.',
  email_exists: 'Já existe uma conta com este email. Entre na sua conta.',
  email_address_invalid: 'O email não é válido.',
  same_password: 'A nova palavra-passe tem de ser diferente da actual.',
  over_email_send_rate_limit: 'Demasiados pedidos. Aguarde alguns minutos e tente novamente.',
  over_request_rate_limit: 'Demasiados pedidos. Aguarde alguns minutos e tente novamente.',
  over_sms_send_rate_limit: 'Demasiados pedidos. Aguarde alguns minutos e tente novamente.',
  captcha_failed: 'A verificação de segurança falhou. Tente novamente.',
  session_not_found: 'A sua sessão expirou. Entre novamente.',
  session_expired: 'A sua sessão expirou. Entre novamente.',
  refresh_token_not_found: 'A sua sessão expirou. Entre novamente.',
  otp_expired: 'O link expirou. Peça um novo.',
  reauthentication_needed: 'Confirme a sua identidade e tente novamente.',
  signup_disabled: 'O registo de novas contas está temporariamente indisponível.',
  user_banned: 'Esta conta está suspensa. Contacte a administração da plataforma.',
}

// Mensagens do Storage e casos sem código: procuradas pelo texto original.
const POR_TEXTO: Array<[RegExp, string]> = [
  [/known to be weak|data breach|leaked|pwned/i, 'Esta palavra-passe foi encontrada em fugas de dados. Escolha outra.'],
  [/password should be at least|weak password/i, 'A palavra-passe é fraca. Use pelo menos 10 caracteres.'],
  [/captcha/i, 'A verificação de segurança falhou. Tente novamente.'],
  [/payload too large|exceeded the maximum allowed size/i, 'O ficheiro é demasiado grande.'],
  [/mime type|invalid file type|not supported/i, 'Formato de ficheiro não suportado.'],
  [/already exists|duplicate/i, 'Já existe um registo com estes dados.'],
  [/rate limit|too many requests/i, 'Demasiados pedidos. Aguarde alguns minutos e tente novamente.'],
]

export function mensagemErroSupabase(erro: ErroSupabase, fallback = 'Não foi possível concluir a operação. Tente novamente.'): string {
  if (!erro) return fallback
  if (erro.code && Object.prototype.hasOwnProperty.call(POR_CODIGO, erro.code)) return POR_CODIGO[erro.code]
  const texto = erro.message ?? ''
  for (const [padrao, mensagem] of POR_TEXTO) {
    if (padrao.test(texto)) return mensagem
  }
  return fallback
}
