'use server'

import { createSupabaseServerClient } from '@/lib/supabase-server'
import { telefoneAngolanoValido } from '@/lib/telefone'
import { registarErro } from '@/lib/log-seguro'
import { revalidatePath } from 'next/cache'

export type ResultadoDadosEmpresa = { ok: boolean; message: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function texto(valor: unknown, max: number): string {
  return typeof valor === 'string' ? valor.trim().slice(0, max) : ''
}

/** Atualiza os dados editáveis de uma empresa do próprio utilizador. A política de acesso confirma o dono. */
export async function atualizarDadosEmpresa(companyId: unknown, dados: unknown): Promise<ResultadoDadosEmpresa> {
  try {
    if (typeof companyId !== 'string' || !UUID.test(companyId)) return { ok: false, message: 'Empresa inválida.' }
    if (!dados || typeof dados !== 'object') return { ok: false, message: 'Dados inválidos.' }
    const campos = dados as Record<string, unknown>

    const name = texto(campos.name, 120)
    const sector = texto(campos.sector, 80)
    const province = texto(campos.province, 80)
    const city = texto(campos.city, 80)
    const email = texto(campos.email, 120).toLowerCase()
    const phone = texto(campos.phone, 30)
    const whatsapp = texto(campos.whatsapp, 30)
    const website = texto(campos.website, 200)
    const description = texto(campos.description, 2000)

    if (name.length < 2) return { ok: false, message: 'O nome deve ter entre 2 e 120 caracteres.' }
    if (!sector || !province || !city) return { ok: false, message: 'Indique o setor, a província e o município.' }
    if (email && !EMAIL.test(email)) return { ok: false, message: 'Indique um email válido.' }
    if (phone && !telefoneAngolanoValido(phone)) return { ok: false, message: 'Indique um telefone angolano válido.' }
    if (whatsapp && !telefoneAngolanoValido(whatsapp)) return { ok: false, message: 'Indique um WhatsApp angolano válido.' }

    const supabase = await createSupabaseServerClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { ok: false, message: 'Sessão expirada. Entre novamente.' }

    const { data, error } = await supabase
      .from('companies')
      .update({
        name,
        sector,
        province,
        city,
        email: email || null,
        phone: phone || null,
        whatsapp: whatsapp || null,
        website: website || null,
        description: description || null,
      })
      .eq('id', companyId)
      .eq('user_id', user.id)
      .select('id')
      .maybeSingle()

    if (error) {
      registarErro('atualizarDadosEmpresa', error)
      return { ok: false, message: 'Não foi possível guardar. Tente novamente.' }
    }
    if (!data) return { ok: false, message: 'Não encontrámos esta empresa na sua conta.' }

    revalidatePath('/empresa/painel')
    return { ok: true, message: 'Dados da empresa guardados.' }
  } catch (e) {
    registarErro('atualizarDadosEmpresa', e)
    return { ok: false, message: 'Não foi possível guardar. Tente novamente.' }
  }
}

export type DadosEditaveisEmpresa = {
  name: string
  sector: string | null
  province: string | null
  city: string | null
  email: string | null
  phone: string | null
  whatsapp: string | null
  website: string | null
  description: string | null
}

/** Lê os campos editáveis da empresa do próprio utilizador, para preencher o formulário do painel. */
export async function obterDadosEditaveisEmpresa(companyId: string): Promise<DadosEditaveisEmpresa | null> {
  if (!UUID.test(companyId)) return null
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data, error } = await supabase
    .from('companies')
    .select('name, sector, province, city, email, phone, whatsapp, website, description')
    .eq('id', companyId)
    .eq('user_id', user.id)
    .maybeSingle()
  if (error) {
    registarErro('obterDadosEditaveisEmpresa', error)
    return null
  }
  return (data as DadosEditaveisEmpresa | null) ?? null
}
