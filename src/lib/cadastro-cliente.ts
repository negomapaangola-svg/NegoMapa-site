// Regra única de cadastro de cliente: nome, morada e telefone preenchidos.
export type CamposCadastroCliente = {
  nome: string | null
  morada: string | null
  telefone: string | null
}

export function cadastroClienteCompleto(campos: CamposCadastroCliente | null | undefined): boolean {
  return Boolean(campos?.nome?.trim() && campos?.morada?.trim() && campos?.telefone?.trim())
}
