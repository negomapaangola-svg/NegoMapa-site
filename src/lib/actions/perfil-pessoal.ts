'use server'
import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { PROVINCIAS_ANGOLA } from '@/lib/listas-selecao'
import { isAdmin } from '@/lib/auth'
import { cadastroClienteCompleto } from '@/lib/cadastro-cliente'

type PerfilInput = { nome: string; telefone: string; whatsapp: string; avatar_url: string }
const emailValido = (v: string) => v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
function contactoValido(v: string) { return !v || (v.length <= 20 && /^\+?[0-9\s().-]{7,20}$/.test(v) && v.replace(/\D/g, '').length >= 7 && v.replace(/\D/g, '').length <= 15) }

// Cadastro de cliente concluído = nome, telefone, província e município preenchidos.
// Mantém profiles.profile_completed_at alinhado com esses campos: data quando completo, NULL quando não.
async function sincronizarCadastroCliente(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, userId: string) {
  const { data } = await supabase.from('profiles')
    .select('account_type,nome,telefone,localizacao_provincia,localizacao_municipio,profile_completed_at')
    .eq('id', userId).maybeSingle()
  if (!data || data.account_type !== 'cliente') return
  const completo = cadastroClienteCompleto(data)
  const jaConcluido = data.profile_completed_at != null
  if (completo === jaConcluido) return
  await supabase.from('profiles').update({ profile_completed_at: completo ? new Date().toISOString() : null }).eq('id', userId)
}

async function sessao() {
  const supabase = await createSupabaseServerClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user || !user.email || !emailValido(user.email)) throw new Error('Sessão inválida ou email da conta inválido.')
  if (await isAdmin()) throw new Error('Contas administrativas não podem utilizar operações de perfil de utilizador.')
  return { supabase, user }
}

export async function obterPerfilPessoal() {
  const { supabase, user } = await sessao()
  const { data, error } = await supabase.from('profiles').select('id,nome,telefone,whatsapp,avatar_url,account_type,updated_at,localizacao_provincia,localizacao_municipio,localizacao_bairro,consentimento_localizacao,consentimento_actualizado_em').eq('id', user.id).maybeSingle()
  if (error) throw new Error('Não foi possível carregar o perfil pessoal.')
  return {
    email: user.email!, nome: data?.nome ?? '', telefone: data?.telefone ?? '',
    whatsapp: data?.whatsapp ?? '', avatar_url: data?.avatar_url ?? null,
    account_type: data?.account_type ?? null, updated_at: data?.updated_at ?? null,
    localizacao_provincia: data?.localizacao_provincia ?? '',
    localizacao_municipio: data?.localizacao_municipio ?? '',
    localizacao_bairro: data?.localizacao_bairro ?? '',
    consentimento_localizacao: data?.consentimento_localizacao ?? false,
    consentimento_actualizado_em: data?.consentimento_actualizado_em ?? null,
  }
}

export async function actualizarPerfilPessoal(input: PerfilInput) {
  try {
    const { supabase, user } = await sessao()
    const nome = typeof input?.nome === 'string' ? input.nome.trim() : ''
    const telefone = typeof input?.telefone === 'string' ? input.telefone.trim() : ''
    const whatsapp = typeof input?.whatsapp === 'string' ? input.whatsapp.trim() : ''
    const avatar = typeof input?.avatar_url === 'string' ? input.avatar_url.trim() : ''
    if (nome.length < 2 || nome.length > 80 || /[<>]/.test(nome)) return { ok: false, message: 'O nome deve ter entre 2 e 80 caracteres.' }
    if (!contactoValido(telefone) || !contactoValido(whatsapp)) return { ok: false, message: 'Telefone ou WhatsApp inválido. Use 7 a 15 dígitos.' }
    let avatar_url: string | null = null
    if (avatar) {
      let url: URL
      try { url = new URL(avatar) } catch { return { ok: false, message: 'O endereço do avatar não é válido.' } }
      const base = process.env.NEXT_PUBLIC_SUPABASE_URL
      if (avatar.length > 2048 || !base || url.protocol !== 'https:' || url.origin !== new URL(base).origin || !url.pathname.startsWith('/storage/v1/object/public/')) return { ok: false, message: 'O avatar deve ser um ficheiro HTTPS do armazenamento da NegóMapa.' }
      avatar_url = url.toString()
    }
    const { data, error } = await supabase.from('profiles').update({ nome, telefone: telefone || null, whatsapp: whatsapp || null, avatar_url }).eq('id', user.id).select('id').maybeSingle()
    if (error || !data) return { ok: false, message: 'Não foi possível guardar o perfil. Verifique a sessão e tente novamente.' }
    await sincronizarCadastroCliente(supabase, user.id)
    revalidatePath('/perfil')
    return { ok: true, message: 'Perfil pessoal actualizado.' }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Erro ao actualizar o perfil.' }
  }
}


export async function obterLocalizacaoCliente(): Promise<{ provincia: string | null; municipio: string | null; bairro: string | null } | null> {
  try {
    const { supabase, user } = await sessao();
    const { data, error } = await supabase.from('profiles')
      .select('localizacao_provincia,localizacao_municipio,localizacao_bairro')
      .eq('id', user.id).maybeSingle();
    if (error || !data) return null;
    return { provincia: data.localizacao_provincia ?? null, municipio: data.localizacao_municipio ?? null, bairro: data.localizacao_bairro ?? null };
  } catch { return null; }
}

export async function actualizarLocalizacaoCliente(input: { provincia: unknown; municipio: unknown; bairro: unknown }) {
  try {
    const { supabase, user } = await sessao();
    const provincia = typeof input?.provincia === 'string' ? input.provincia.trim() : '';
    const municipio = typeof input?.municipio === 'string' ? input.municipio.trim() : '';
    const bairro = typeof input?.bairro === 'string' ? input.bairro.trim() : '';
    if (!provincia || !(PROVINCIAS_ANGOLA as readonly string[]).includes(provincia) ||
      !municipio || municipio.length > 100 || bairro.length > 100) {
      return { ok: false, message: 'Seleccione uma província e indique um município válidos.' };
    }
    const { data: perfil, error: perfilError } = await supabase.from('profiles').select('account_type').eq('id', user.id).maybeSingle();
    if (perfilError || perfil?.account_type !== 'cliente') return { ok: false, message: 'Esta opção está disponível apenas para contas de cliente.' };
    const { data: actualizado, error } = await supabase.from('profiles').update({
      localizacao_provincia: provincia, localizacao_municipio: municipio, localizacao_bairro: bairro || null,
      latitude_aproximada: null, longitude_aproximada: null,
      consentimento_localizacao: false, consentimento_actualizado_em: null,
    }).eq('id', user.id).select('id').maybeSingle();
    if (error || !actualizado) {
      if (error) console.error('Erro ao guardar localização do cliente. Código:', error.code);
      return { ok: false, message: 'Não foi possível guardar a localização. Verifique as permissões da conta e tente novamente.' };
    }
    await sincronizarCadastroCliente(supabase, user.id);
    revalidatePath('/perfil'); revalidatePath('/servicos'); revalidatePath('/descobrir'); revalidatePath('/profissionais'); revalidatePath('/empresas');
    return { ok: true, message: 'Localização administrativa guardada.' };
  } catch (e) { return { ok: false, message: e instanceof Error ? e.message : 'Erro ao guardar a localização.' }; }
}

export async function removerLocalizacaoCliente() {
  try {
    const { supabase, user } = await sessao();
    const { data: perfil, error: perfilError } = await supabase.from('profiles').select('account_type').eq('id', user.id).maybeSingle();
    if (perfilError || perfil?.account_type !== 'cliente') return { ok: false, message: 'Esta opção está disponível apenas para contas de cliente.' };
    // Uma única instrução UPDATE limpa todos os campos de localização e consentimento.
    // O filtro por user.id, a política RLS e os privilégios de coluna limitados
    // impedem que esta acção altere perfis de terceiros ou account_type.
    const { data: actualizado, error } = await supabase.from('profiles').update({
      localizacao_provincia: null,
      localizacao_municipio: null,
      localizacao_bairro: null,
      consentimento_localizacao: false,
      consentimento_actualizado_em: null,
      latitude_aproximada: null,
      longitude_aproximada: null,
    }).eq('id', user.id).select('id').maybeSingle();
    if (error || !actualizado) {
      if (error) console.error('Erro ao remover localização do cliente. Código:', error.code);
      return { ok: false, message: 'Não foi possível remover a localização. Verifique as permissões da conta e tente novamente.' };
    }
    await sincronizarCadastroCliente(supabase, user.id);
    revalidatePath('/perfil'); revalidatePath('/servicos'); revalidatePath('/descobrir'); revalidatePath('/profissionais'); revalidatePath('/empresas');
    return { ok: true, message: 'Localização e consentimento removidos.' };
  } catch (e) { return { ok: false, message: e instanceof Error ? e.message : 'Erro ao remover a localização.' }; }
}

export async function guardarPreferenciasCliente(categoriaIds: unknown) {
  try {
    const { supabase, user } = await sessao();
    const { data: perfil, error: perfilError } = await supabase.from('profiles').select('account_type').eq('id', user.id).maybeSingle();
    if (perfilError || perfil?.account_type !== 'cliente') return { ok: false, message: 'As preferências estão disponíveis apenas para contas de cliente.' };
    if (!Array.isArray(categoriaIds) || categoriaIds.length > 30 ||
      categoriaIds.some((id) => typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) {
      return { ok: false, message: 'A selecção de categorias é inválida.' };
    }
    const ids = [...new Set(categoriaIds as string[])];
    if (ids.length) {
      const { data: categorias, error: categoriasError } = await supabase.from('categorias').select('id').eq('ativo', true).in('id', ids);
      if (categoriasError || (categorias ?? []).length !== ids.length) return { ok: false, message: 'Uma ou mais categorias já não estão disponíveis.' };
      const { error: upsertError } = await supabase.from('preferencias_cliente').upsert(
        ids.map((categoria_id) => ({ user_id: user.id, categoria_id })),
        { onConflict: 'user_id,categoria_id', ignoreDuplicates: true },
      );
      if (upsertError) return { ok: false, message: 'Não foi possível guardar as preferências.' };
      const { error: deleteError } = await supabase.from('preferencias_cliente').delete()
        .eq('user_id', user.id).not('categoria_id', 'in', `(${ids.join(',')})`);
      if (deleteError) return { ok: false, message: 'As novas preferências foram guardadas, mas não foi possível remover as anteriores. Tente novamente.' };
    } else {
      const { error } = await supabase.from('preferencias_cliente').delete().eq('user_id', user.id);
      if (error) return { ok: false, message: 'Não foi possível limpar as preferências.' };
    }
    revalidatePath('/perfil'); revalidatePath('/descobrir');
    return { ok: true, message: 'Preferências de categorias guardadas.' };
  } catch (e) { return { ok: false, message: e instanceof Error ? e.message : 'Erro ao guardar as preferências.' }; }
}

export async function escolherTipoConta(tipo: unknown): Promise<{ ok: boolean; message: string }> {
  try {
    if (tipo !== 'cliente' && tipo !== 'profissional' && tipo !== 'empresa') {
      return { ok: false, message: 'Tipo de conta inválido.' }
    }

    const { supabase, user } = await sessao()

    // Pedidos de profissional/empresa não alteram profiles.account_type.
    // A alteração só é feita pela RPC administrativa depois da aprovação.
    if (tipo === 'profissional' || tipo === 'empresa') {
      const { data: perfil, error: perfilError } = await supabase
        .from('profiles')
        .select('account_type,nome')
        .eq('id', user.id)
        .maybeSingle()

      if (perfilError) {
        return { ok: false, message: 'Não foi possível verificar a sua conta.' }
      }
      if (!perfil || perfil.account_type !== 'cliente') {
        return { ok: false, message: 'Conclua primeiro a escolha inicial da conta de cliente.' }
      }
      const perfilActual = perfil
      if (perfilActual.account_type !== 'cliente') {
        return { ok: false, message: 'Apenas contas de cliente podem pedir mudança de tipo.' }
      }

      const nome = typeof perfilActual.nome === 'string' ? perfilActual.nome.trim() : ''
      const nomePedido = nome.length >= 2 ? nome : (user.email?.split('@')[0] ?? '')
      if (nomePedido.length < 2 || nomePedido.length > 160) {
        return { ok: false, message: 'Actualize primeiro o seu nome no perfil para pedir a mudança.' }
      }

      const { data, error } = await supabase.rpc('request_account_type_change', {
        p_requested_type: tipo,
        p_display_name: nomePedido,
      })
      if (error || !data) {
        console.error('Erro ao criar pedido de mudança de tipo. Código:', error?.code)
        return { ok: false, message: 'Não foi possível enviar o pedido. Verifique se já existe um pedido pendente.' }
      }

      revalidatePath('/perfil')
      revalidatePath('/conta')
      revalidatePath('/conta/configuracoes')
      revalidatePath('/admin')
      return { ok: true, message: 'Pedido enviado. A sua conta continua como cliente até à aprovação administrativa.' }
    }

    // A escolha inicial de cliente mantém-se directa; não é uma conversão de papel.
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) {
      return { ok: false, message: 'A escolha segura do tipo de conta não está configurada neste ambiente.' }
    }

    const admin = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data: registoAdmin, error: erroAdmin } = await admin
      .from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle()
    if (erroAdmin || registoAdmin) {
      return { ok: false, message: 'Contas administrativas não podem escolher um papel de utilizador.' }
    }

    const { data: perfil, error: leituraError } = await admin
      .from('profiles').select('account_type,account_status').eq('id', user.id).maybeSingle()

    if (leituraError) {
      console.error('Erro ao verificar o tipo de conta. Código:', leituraError.code)
      return { ok: false, message: 'Não foi possível verificar a conta.' }
    }
    if (perfil && perfil.account_status !== 'active') {
      return { ok: false, message: 'A conta não está activa. Regularize o estado da conta antes de continuar.' }
    }
    if (perfil?.account_type === 'cliente') {
      return { ok: true, message: 'A sua conta já está configurada como cliente.' }
    }
    if (perfil?.account_type !== null && perfil?.account_type !== undefined) {
      return { ok: false, message: 'O tipo de conta já foi escolhido e não pode ser alterado sem aprovação.' }
    }

    if (perfil) {
      const { data, error: updateError } = await admin
        .from('profiles').update({ account_type: 'cliente' })
        .eq('id', user.id).eq('account_status', 'active').is('account_type', null).select('id').maybeSingle()
      if (updateError || !data) {
        return { ok: false, message: 'A escolha já foi efectuada ou não pôde ser guardada.' }
      }
    } else {
      const { error: insertError } = await admin
        .from('profiles').insert({ id: user.id, account_type: 'cliente', account_status: 'active' })
      if (insertError) {
        console.error('Erro ao criar perfil pessoal. Código:', insertError.code)
        return { ok: false, message: 'Não foi possível criar o perfil pessoal. Actualize a página e tente novamente.' }
      }
    }

    revalidatePath('/', 'layout')
    revalidatePath('/perfil')
    revalidatePath('/escolher-tipo')
    return { ok: true, message: 'Tipo de conta guardado.' }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Erro ao guardar a escolha.' }
  }
}

/** Guarda GPS aproximado do cliente apenas após consentimento explícito no browser. */
export async function guardarLocalizacaoGpsCliente(input: { latitude: unknown; longitude: unknown }) {
  try {
    const { supabase, user } = await sessao();
    if (typeof input?.latitude !== 'number' || typeof input?.longitude !== 'number') {
      return { ok: false, message: 'A localização recebida não é válida.' };
    }
    const latitude = input.latitude;
    const longitude = input.longitude;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return { ok: false, message: 'A localização recebida não é válida.' };
    }

    const { data: perfil, error: perfilError } = await supabase
      .from('profiles').select('account_type').eq('id', user.id).maybeSingle();
    if (perfilError || perfil?.account_type !== 'cliente') {
      return { ok: false, message: 'A localização GPS está disponível apenas para contas de cliente.' };
    }

    // O arredondamento é feito no servidor antes de qualquer gravação.
    const latitudeAproximada = Math.round(latitude * 100) / 100;
    const longitudeAproximada = Math.round(longitude * 100) / 100;
    const { data, error } = await supabase.from('profiles').update({
      latitude_aproximada: latitudeAproximada,
      longitude_aproximada: longitudeAproximada,
      consentimento_localizacao: true,
      consentimento_actualizado_em: new Date().toISOString(),
    }).eq('id', user.id).select('id').maybeSingle();

    if (error || !data) {
      if (error) console.error('Erro ao guardar GPS aproximado. Código:', error.code);
      return { ok: false, message: 'Não foi possível guardar a localização. Pode continuar a pesquisar sem GPS.' };
    }
    revalidatePath('/perfil');
    revalidatePath('/servicos');
    revalidatePath('/descobrir');
    revalidatePath('/profissionais');
    revalidatePath('/empresas');
    return { ok: true, message: 'Localização aproximada guardada com o seu consentimento.' };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Não foi possível guardar a localização.' };
  }
}
