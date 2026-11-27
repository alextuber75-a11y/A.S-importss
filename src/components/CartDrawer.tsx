import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { PublicStorefrontDoc } from '../types/erp';
import { CartItem } from '../types/store';
import {
  resolveProductGalleryImages,
  resolveProductImage,
} from '../data/products';
import { buildWhatsAppOrderUrl, formatBRL } from '../utils/formatters';
import { StoreImage } from './StudioArtwork';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  storefront: PublicStorefrontDoc;
  onClose: () => void;
  onUpdateQuantity: (cartItemId: string, delta: number) => void;
  onRemoveItem: (cartItemId: string) => void;
  onClearCart: () => void;
}

export function CartDrawer({
  isOpen,
  items,
  storefront,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}: CartDrawerProps) {
  if (!isOpen) return null;

  const { appearance } = storefront;
  const isDark = appearance.themeMode === 'escuro';
  const btnRadius =
    appearance.buttonStyle === 'quadrado' ||
    appearance.borderRadiusScale === 'quadrado'
      ? 'rounded-none'
      : appearance.buttonStyle === 'pilula' ||
          appearance.borderRadiusScale === 'arredondado'
        ? 'rounded-full'
        : 'rounded-lg';
  const iconStroke =
    appearance.iconStyle === 'minimal'
      ? 1.5
      : appearance.iconStyle === 'destacado'
        ? 2.4
        : 2;

  const totalAmount = items.reduce(
    (acc, item) => acc + item.product.price * item.quantity,
    0
  );
  const totalCount = items.reduce((acc, item) => acc + item.quantity, 0);
  const whatsappUrl = buildWhatsAppOrderUrl(items, totalAmount, {
    storeName: storefront.texts.commercialName,
    whatsappNumber: storefront.contacts.whatsappNumber,
  });

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Carrinho de compras"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#132B45]/45 backdrop-blur-xs transition-opacity"
        aria-hidden="true"
      />

      <aside
        className={`relative z-10 flex h-full w-full max-w-md flex-col border-l shadow-2xl ${
          isDark
            ? 'border-white/15 bg-[#0E1728] text-white'
            : 'border-[#132B45]/12 bg-white text-[#132B45]'
        }`}
      >
        <div
          className={`flex items-center justify-between border-b px-5 py-4 ${
            isDark ? 'border-white/10' : 'border-[#132B45]/10'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <ShoppingBag
              className="h-5 w-5 text-[var(--sf-btn)]"
              strokeWidth={iconStroke}
              aria-hidden="true"
            />
            <h2 className="font-display text-lg font-bold tracking-tight">
              {storefront.texts.cartTitleText?.trim() || 'Seu Carrinho'} ({totalCount})
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar carrinho"
            className={`flex h-10 w-10 items-center justify-center ${btnRadius} border transition-colors cursor-pointer ${
              isDark
                ? 'border-white/15 text-slate-300 hover:bg-white/10 hover:text-white'
                : 'border-[#132B45]/15 text-[#334E68] hover:bg-[#F2F4F7] hover:text-[#132B45]'
            }`}
          >
            <X className="h-5 w-5" strokeWidth={iconStroke} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div
                className={`mb-4 flex h-14 w-14 items-center justify-center rounded-full border ${
                  isDark
                    ? 'border-white/15 bg-white/5 text-slate-300'
                    : 'border-[#132B45]/12 bg-[#F2F4F7] text-[#526A84]'
                }`}
              >
                <ShoppingBag className="h-6 w-6" strokeWidth={iconStroke} aria-hidden="true" />
              </div>
              <p className="font-display text-base font-bold">
                {storefront.texts.emptyCartTitleText?.trim() || 'Sua sacola está vazia'}
              </p>
              <p className={`mt-1 max-w-xs text-sm ${isDark ? 'text-slate-300' : 'text-[#526A84]'}`}>
                {storefront.texts.emptyCartSubtitleText?.trim() ||
                  'Escolha suas peças na vitrine e selecione o tamanho desejado para adicionar ao pedido.'}
              </p>
              <button
                type="button"
                onClick={onClose}
                className={`mt-6 min-h-[44px] ${btnRadius} bg-[var(--sf-primary)] px-5 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 cursor-pointer`}
              >
                Explorar Catálogo
              </button>
            </div>
          ) : (
            <ul className={`divide-y ${isDark ? 'divide-white/10' : 'divide-[#132B45]/10'}`}>
              {items.map((item) => (
                <li key={item.cartItemId} className="flex gap-3.5 py-4">
                  <div
                    className={`h-20 w-24 shrink-0 overflow-hidden rounded-lg border ${
                      isDark ? 'border-white/10 bg-[#172338]' : 'border-[#132B45]/10 bg-[#EAEEF3]'
                    }`}
                  >
                    <StoreImage
                      src={
                        resolveProductImage(item.product, item.color, item.brand) ||
                        item.product.images?.[0]
                      }
                      gallerySrcs={resolveProductGalleryImages(
                        item.product,
                        item.color,
                        item.brand
                      )}
                      pairCount={item.product.pairCount}
                      alt={item.product.name}
                      variant={item.product.artworkVariant}
                      selectedColor={item.color}
                      objectFit="contain"
                    />
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="line-clamp-1 text-sm font-bold">
                          {item.product.name}
                        </h3>
                        <p className={`mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs ${isDark ? 'text-slate-300' : 'text-[#526A84]'}`}>
                          <span>
                            Tamanho: <span className="font-bold">{item.size}</span>
                          </span>
                          {item.color && (
                            <span>
                              · Cor: <span className="font-bold">{item.color}</span>
                            </span>
                          )}
                          {item.brand && (
                            <span>
                              · Marca: <span className="font-bold">{item.brand}</span>
                            </span>
                          )}
                          {item.model && (
                            <span>
                              · Modelo: <span className="font-bold">{item.model}</span>
                            </span>
                          )}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.cartItemId)}
                        aria-label={`Remover ${item.product.name}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-[#6B8096] transition-colors hover:bg-[#F2F4F7] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={iconStroke} />
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div
                        className={`inline-flex items-center ${btnRadius} border ${
                          isDark ? 'border-white/15 bg-white/5' : 'border-[#132B45]/15 bg-[#F2F4F7]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.cartItemId, -1)}
                          aria-label="Diminuir quantidade"
                          className={`flex h-8 w-8 items-center justify-center transition-colors cursor-pointer ${
                            isDark ? 'text-slate-200 hover:text-white' : 'text-[#334E68] hover:text-[#132B45]'
                          }`}
                        >
                          <Minus className="h-3.5 w-3.5" strokeWidth={iconStroke} />
                        </button>
                        <span className="tabular-nums min-w-[1.75rem] text-center text-xs font-bold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.cartItemId, 1)}
                          aria-label="Aumentar quantidade"
                          className={`flex h-8 w-8 items-center justify-center transition-colors cursor-pointer ${
                            isDark ? 'text-slate-200 hover:text-white' : 'text-[#334E68] hover:text-[#132B45]'
                          }`}
                        >
                          <Plus className="h-3.5 w-3.5" strokeWidth={iconStroke} />
                        </button>
                      </div>

                      <span className="tabular-nums text-sm font-extrabold text-[var(--sf-btn)]">
                        {formatBRL(item.product.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div
            className={`border-t px-5 py-4 ${
              isDark ? 'border-white/10 bg-[#121C2E]' : 'border-[#132B45]/12 bg-[#DCE8F5]'
            }`}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className={`text-sm font-medium ${isDark ? 'text-slate-300' : 'text-[#334E68]'}`}>
                Total do Pedido
              </span>
              <span className="tabular-nums font-display text-xl font-extrabold">
                {formatBRL(totalAmount)}
              </span>
            </div>

            <p className={`mb-4 text-xs font-medium ${isDark ? 'text-slate-300' : 'text-[#334E68]'}`}>
              {storefront.texts.deliveryInfo || 'Combinar entrega/retirada pelo WhatsApp.'}
            </p>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex min-h-[48px] w-full items-center justify-center gap-2.5 ${btnRadius} bg-[#16A34A] px-5 py-3 text-sm font-extrabold text-white shadow-sm transition-colors duration-150 hover:bg-[#15803D]`}
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.016-1.297-4.984-4.344-5.141-4.547-.141-.203-1.234-1.641-1.234-3.125s.781-2.219 1.063-2.516c.266-.297.594-.375.797-.375.203 0 .406.016.578.016.188 0 .438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.297.5-.156.172-.313.391-.453.516-.156.141-.313.297-.141.594.172.297.781 1.281 1.672 2.078 1.156 1.031 2.125 1.344 2.422 1.5.297.141.469.125.641-.078.172-.203.75-.875.953-1.172.203-.297.406-.25.672-.156.266.094 1.719.813 2.016.953.297.156.484.219.563.344.078.125.078.734-.172 1.438z" />
              </svg>
              <span>
                {storefront.texts.checkoutWhatsappText?.trim() ||
                  'Finalizar Pedido no WhatsApp'}
              </span>
            </a>

            <button
              type="button"
              onClick={onClearCart}
              className={`mt-2.5 w-full py-2 text-xs font-semibold transition-colors cursor-pointer ${
                isDark ? 'text-slate-400 hover:text-white' : 'text-[#526A84] hover:text-[#132B45]'
              }`}
            >
              Limpar sacola
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
