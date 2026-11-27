import { CartItem } from '../types/store';
import { STORE_CONFIG } from '../data/products';

/**
 * Formata valores numéricos para Real Brasileiro (R$ 0,00)
 */
export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export interface WhatsAppLinkOptions {
  storeName?: string;
  whatsappNumber?: string;
  defaultMessage?: string;
}

/**
 * Monta a mensagem formatada do pedido e gera o link direto para o WhatsApp da A.S IMPORTS
 */
export function buildWhatsAppOrderUrl(
  items: CartItem[],
  total: number,
  options?: WhatsAppLinkOptions
): string {
  const storeName = options?.storeName?.trim() || STORE_CONFIG.storeName;
  const cleanNumber =
    (options?.whatsappNumber ?? STORE_CONFIG.whatsappNumber).replace(/\D/g, '') ||
    STORE_CONFIG.whatsappNumber;

  const lines = items.map((item) => {
    const itemSubtotal = formatBRL(item.product.price * item.quantity);
    const details = [
      `Tam: ${item.size}`,
      item.color ? `Cor: ${item.color}` : null,
      item.brand ? `Marca: ${item.brand}` : null,
      item.model ? `Modelo: ${item.model}` : null,
    ]
      .filter(Boolean)
      .join(', ');
    return `- ${item.quantity}x ${item.product.name} (${details}) - ${itemSubtotal}`;
  });

  const message = [
    `Olá, ${storeName}! Gostaria de fazer o seguinte pedido pelo site:`,
    '',
    ...lines,
    '',
    `Total: ${formatBRL(total)}`,
    'Combinar entrega/retirada pelo WhatsApp.',
  ].join('\n');

  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}

/**
 * Gera link direto para dúvidas rápidas no WhatsApp da loja
 */
export function buildWhatsAppSupportUrl(options?: WhatsAppLinkOptions): string {
  const storeName = options?.storeName?.trim() || STORE_CONFIG.storeName;
  const cleanNumber =
    (options?.whatsappNumber ?? STORE_CONFIG.whatsappNumber).replace(/\D/g, '') ||
    STORE_CONFIG.whatsappNumber;
  const message =
    options?.defaultMessage?.trim() ||
    `Olá, ${storeName}! Vim pelo site e gostaria de tirar uma dúvida sobre os produtos.`;
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}
