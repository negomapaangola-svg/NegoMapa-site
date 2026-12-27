// Regra única de cadastro de cliente concluído: nome, telefone, província e município preenchidos.
// Usada pelas páginas (para decidir o cabeçalho) e pela sincronização de profile_completed_at.
export type CamposCadastroCliente = {
  nome: string | null
  telefone: string | null
  localizacao_provincia: string | null
  localizacao_municipio: string | null
}

export function cadastroClienteCompleto(campos: CamposCadastroCliente | null | undefined): boolean {
  return Boolean(
    campos?.nome?.trim() &&
    campos?.telefone?.trim() &&
    campos?.localizacao_provincia &&
    campos?.localizacao_municipio
  )
}
