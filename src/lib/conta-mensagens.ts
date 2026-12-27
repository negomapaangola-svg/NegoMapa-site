// Mensagens de erro das acções de conta, lidas de ?erro= nas páginas de configurações.
// Códigos fixos: nunca se mostra texto vindo do URL.
const MENSAGENS_ERRO_CONTA: Record<string, string> = {
  confirmacao: 'A confirmação não corresponde. Escreva exactamente o texto indicado.',
  estado: 'Não foi possível concluir a operação neste estado da conta. Tente novamente ou contacte o suporte.',
  eliminar: 'Não foi possível eliminar a conta agora. Nenhum dado foi removido; tente novamente mais tarde.',
  motivo: 'O motivo deve ter pelo menos 10 caracteres.',
  'palavra-passe': 'A palavra-passe actual não está correcta, ou a verificação de segurança expirou. Nenhum dado foi removido.',
}

export function mensagemErroConta(codigo: string | string[] | undefined): string | null {
  const valor = Array.isArray(codigo) ? codigo[0] : codigo
  if (!valor) return null
  return Object.prototype.hasOwnProperty.call(MENSAGENS_ERRO_CONTA, valor) ? MENSAGENS_ERRO_CONTA[valor] : null
}
