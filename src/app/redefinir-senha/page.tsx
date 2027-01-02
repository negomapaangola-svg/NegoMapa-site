"use client"

import { SENHA_MAXIMA, SENHA_MINIMA } from '@/lib/senha'

import * as React from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/Button"
import { createBrowserSupabaseClient } from "@/lib/supabase-browser"

export default function RedefinirSenhaPage() {
  const router = useRouter()
  const [senha, setSenha] = React.useState("")
  const [confirmarSenha, setConfirmarSenha] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)

    if (senha.length < SENHA_MINIMA || senha.length > SENHA_MAXIMA) {
      setError(`A nova senha deve ter entre ${SENHA_MINIMA} e ${SENHA_MAXIMA} caracteres.`)
      return
    }

    if (senha !== confirmarSenha) {
      setError('As senhas não coincidem.')
      return
    }

    setIsLoading(true)

    try {
      const supabase = createBrowserSupabaseClient()
      const { error } = await supabase.auth.updateUser({ password: senha })

      if (error) {
        setError('Não foi possível guardar a nova senha. Tente novamente.')
        return
      }

      router.push('/login?mensagem=senha-atualizada')
    } catch {
      setError('Não foi possível guardar a nova senha. Tente novamente.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen p-8 bg-white dark:bg-navy-dark flex items-center justify-center">
      <div className="max-w-md w-full bg-white rounded-lg p-8 dark:bg-neutral-800 border border-card-border">
        <h1 className="text-2xl font-semibold text-center mb-2 text-ink dark:text-cream">
          Redefinir senha
        </h1>

        {error ? (
          <div className="mb-4 p-3 bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 rounded-lg text-sm">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="nova-senha" className="block text-sm font-medium text-ink dark:text-cream mb-2">
              Nova senha
            </label>
            <input
              id="nova-senha"
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="w-full px-3 py-2 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-neutral-700 dark:text-cream"
              required
              minLength={SENHA_MINIMA}
              disabled={isLoading}
            />
          </div>

          <div>
            <label htmlFor="confirmar-senha" className="block text-sm font-medium text-ink dark:text-cream mb-2">
              Confirmar nova senha
            </label>
            <input
              id="confirmar-senha"
              type="password"
              value={confirmarSenha}
              onChange={(e) => setConfirmarSenha(e.target.value)}
              className="w-full px-3 py-2 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-neutral-700 dark:text-cream"
              required
              minLength={SENHA_MINIMA}
              disabled={isLoading}
            />
          </div>

          <Button type="submit" className="w-full" loading={isLoading} disabled={isLoading}>
            {isLoading ? 'A guardar...' : 'Guardar nova senha'}
          </Button>
        </form>
      </div>
    </div>
  )
}