'use server'

import { createClient } from '@supabase/supabase-js'

export type ContactoResult = {
  success: boolean
  error?: string
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Cliente com chave de serviço, só no servidor. Desde a migração 20261217130000, os papéis
// anon e authenticated não têm privilégios de escrita em contact_submissions.
function clienteServico() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !chave) {
    throw new Error('Variáveis do Supabase em falta')
  }
  return createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

const LIMITE_POR_EMAIL_HORA = 3

export async function enviarContacto(formData: FormData): Promise<ContactoResult> {
  // Campo de isco (honeypot): preenchido só por robôs. Responde como sucesso sem gravar.
  if (String(formData.get('website') ?? '').trim() !== '') {
    return { success: true }
  }

  const nome = String(formData.get('nome') ?? '').trim()
  const email = String(formData.get('email') ?? '').trim()
  const telefone = String(formData.get('telefone') ?? '').trim()
  const mensagem = String(formData.get('mensagem') ?? '').trim()

  if (nome.length < 2 || nome.length > 120) {
    return { success: false, error: 'Indique o seu nome (entre 2 e 120 caracteres).' }
  }
  if (email.length > 254 || !EMAIL_REGEX.test(email)) {
    return { success: false, error: 'Indique um correio eletrónico válido.' }
  }
  if (telefone.length > 30) {
    return { success: false, error: 'O número de telefone é demasiado longo.' }
  }
  if (mensagem.length < 10 || mensagem.length > 2000) {
    return { success: false, error: 'A mensagem deve ter entre 10 e 2000 caracteres.' }
  }

  const emailNormalizado = email.toLowerCase()
  const supabase = clienteServico()

  // Limite simples por correio eletrónico: evita rajadas do mesmo remetente.
  const desde = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { count, error: erroContagem } = await supabase
    .from('contact_submissions')
    .select('id', { count: 'exact', head: true })
    .eq('email', emailNormalizado)
    .gte('created_at', desde)

  if (erroContagem) {
    console.error('Erro ao verificar limite de contacto. Código:', erroContagem.code)
    return { success: false, error: 'Não foi possível enviar a mensagem. Tente novamente mais tarde.' }
  }
  if ((count ?? 0) >= LIMITE_POR_EMAIL_HORA) {
    return { success: false, error: 'Já recebemos várias mensagens deste correio eletrónico. Tente mais tarde.' }
  }

  const { error } = await supabase.from('contact_submissions').insert({
    name: nome,
    email: emailNormalizado,
    phone: telefone || null,
    message: mensagem,
  })

  if (error) {
    console.error('Erro ao gravar contacto. Código:', error.code)
    return { success: false, error: 'Não foi possível enviar a mensagem. Tente novamente mais tarde.' }
  }

  return { success: true }
}
