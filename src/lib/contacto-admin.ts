/** WhatsApp do admin da NegóMapa (forma canónica: 244 + 9 dígitos). Mesmo número da página /contacto. */
export const ADMIN_WHATSAPP = '244926311857'

export function linkWhatsAppAdmin(mensagem?: string): string {
  return `https://wa.me/${ADMIN_WHATSAPP}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ''}`
}
