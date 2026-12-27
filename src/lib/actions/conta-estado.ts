'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getUser } from '@/lib/auth'
import { createClient } from '@supabase/supabase-js'
import { registarErro } from '@/lib/log-seguro'

const PAGINA_ELIMINAR = '/conta/configuracoes/eliminar-conta'

async function requireUser() {
  const user = await getUser()
  if (!user) redirect('/login')
  return user
}

async function signOutAndRedirect(destination: string) {
  const supabase = await createSupabaseServerClient()
  await supabase.auth.signOut()
  redirect(destination)
}

export async function desativarContaPropria() {
  await requireUser()
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.rpc('deactivate_own_account')
  if (error) redirect(`${PAGINA_ELIMINAR}?erro=estado`)
  revalidatePath('/conta')
  await signOutAndRedirect('/login?conta=desativada')
}

export async function desativarContaComConfirmacao(formData: FormData) {
  await requireUser()
  if (String(formData.get('confirmacao') ?? '') !== 'DESACTIVAR') redirect(`${PAGINA_ELIMINAR}?erro=confirmacao`)
  await desativarContaPropria()
}

export async function reativarContaPropria() {
  await requireUser()
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.rpc('reactivate_own_account')
  if (error) redirect('/login?erro=reativacao')
  revalidatePath('/conta')
  redirect('/conta?reativada=1')
}

export async function suspenderContaPropria(formData: FormData) {
  await requireUser()
  const motivo = String(formData.get('motivo') ?? '').trim()
  if (motivo.length < 10) redirect('/conta/configuracoes?erro=motivo')
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.rpc('suspend_own_account', { p_reason: motivo })
  if (error) redirect('/conta/configuracoes?erro=estado')
  revalidatePath('/conta')
  await signOutAndRedirect('/login?conta=suspensa')
}

export async function restaurarContaPropria() {
  await requireUser()
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.rpc('restore_own_account')
  if (error) redirect('/conta/configuracoes?erro=estado')
  revalidatePath('/conta')
  redirect('/conta?restaurada=1')
}

export async function pedirEliminacaoPropria() {
  await requireUser()
  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.rpc('request_delete_own_account')
  if (error) redirect('/conta/configuracoes?erro=estado')
  revalidatePath('/conta/configuracoes')
  redirect('/conta/configuracoes?pedido=1')
}

type ObjectoStorage = { bucket_id: string; name: string }

function ficheirosValidos(valor: unknown): ObjectoStorage[] | null {
  if (!Array.isArray(valor)) return null
  const resultado: ObjectoStorage[] = []
  for (const item of valor) {
    if (!item || typeof item.bucket_id !== 'string' || typeof item.name !== 'string') return null
    resultado.push({ bucket_id: item.bucket_id, name: item.name })
  }
  return resultado
}

// Chamada depois de a conta já ter sido eliminada na base de dados.
// Falhas aqui deixam ficheiros órfãos (consultáveis pelo id do dono), nunca uma conta a meio.
// Os registos incluem apenas o bucket e a contagem, nunca os nomes dos ficheiros.
async function removerFicheirosStorage(objetos: ObjectoStorage[]) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const storageSecret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !storageSecret) {
    console.error('Falta configurar SUPABASE_SECRET_KEY ou SUPABASE_SERVICE_ROLE_KEY para a limpeza do Storage.', { ficheiros: objetos.length })
    return
  }

  const storageAdmin = createClient(supabaseUrl, storageSecret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  })
  const porBucket = new Map<string, Set<string>>()
  for (const objeto of objetos) {
    const caminhos = porBucket.get(objeto.bucket_id) ?? new Set<string>()
    caminhos.add(objeto.name)
    porBucket.set(objeto.bucket_id, caminhos)
  }

  for (const [bucket, caminhosSet] of porBucket) {
    const caminhos = [...caminhosSet]
    for (let inicio = 0; inicio < caminhos.length; inicio += 1000) {
      const { error } = await storageAdmin.storage.from(bucket).remove(caminhos.slice(inicio, inicio + 1000))
      if (error) console.error('Erro ao remover ficheiros do Storage após eliminação da conta:', { bucket, ficheiros: caminhos.length })
    }
  }
}

export async function eliminarContaPropria(formData: FormData) {
  const user = await requireUser()
  const confirmacao = String(formData.get('confirmacao') ?? '')
  if (confirmacao !== 'ELIMINAR') redirect(`${PAGINA_ELIMINAR}?erro=confirmacao`)

  // Reautenticação: a palavra-passe actual tem de estar correcta antes de eliminar a conta.
  // O token do captcha (quando activo) é de uso único e vem do formulário.
  const palavraPasse = String(formData.get('palavra_passe') ?? '')
  const captchaToken = String(formData.get('captchaToken') ?? '') || undefined
  if (!palavraPasse || !user.email) redirect(`${PAGINA_ELIMINAR}?erro=palavra-passe`)

  const supabase = await createSupabaseServerClient()
  const { error: erroReautenticacao } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: palavraPasse,
    options: { captchaToken },
  })
  if (erroReautenticacao) redirect(`${PAGINA_ELIMINAR}?erro=palavra-passe`)

  // Uma única chamada RPC: valida o estado, obtém o manifesto de Storage e elimina os dados numa transacção.
  // Se a RPC falhar, nada é alterado e a conta continua activa.
  const { data, error } = await supabase.rpc('eliminar_conta_propria_completa', { p_confirmation: confirmacao })
  if (error) {
    registarErro('Erro ao eliminar a conta própria:', error)
    redirect(`${PAGINA_ELIMINAR}?erro=${error.code === '22023' ? 'estado' : 'eliminar'}`)
  }

  const objetos = ficheirosValidos((data as { objects?: unknown } | null)?.objects)
  if (objetos && objetos.length > 0) await removerFicheirosStorage(objetos)

  revalidatePath('/')
  await supabase.auth.signOut({ scope: 'local' })
  redirect('/?conta=eliminada')
}

// Endpoint legado mantido para formulários e ligações existentes.
export async function confirmarEliminacaoPropria(formData: FormData) {
  await eliminarContaPropria(formData)
}
