import type { OpcoesConfirmacao } from '@/components/ui/ConfirmarAcao'

/**
 * Textos de confirmação partilhados. Ficheiro sem 'use client' para poder ser
 * importado tanto por componentes de cliente como por páginas de servidor.
 */
export const CONFIRMAR_TERMINAR_SESSAO: OpcoesConfirmacao = {
  titulo: 'Terminar sessão?',
  descricao: 'Vai sair da sua conta neste dispositivo. Pode voltar a entrar a qualquer momento.',
  textoConfirmar: 'Terminar sessão',
}
