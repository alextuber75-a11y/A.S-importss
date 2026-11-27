import { useEffect, useId, useState } from 'react';
import { Check, ChevronDown, ExternalLink, ShoppingBag } from 'lucide-react';
import { PublicStorefrontDoc } from '../types/erp';
import { Product } from '../types/store';
import {
  resolveProductGalleryImages,
  resolveProductImage,
} from '../data/products';
import { formatBRL } from '../utils/formatters';
import { StoreImage } from './StudioArtwork';

interface ProductCardProps {
  product: Product;
  appearance: PublicStorefrontDoc['appearance'];
  texts?: PublicStorefrontDoc['texts'];
  onAddToCart: (
    product: Product,
    size: string,
    color?: string,
    brand?: string,
    model?: string
  ) => void;
}

const COLOR_DOT_CLASSES: Record<string, string> = {
  Preto: 'bg-[#18181B] border-[#132B45]/30',
  Branco: 'bg-white border-[#132B45]/35',
  Cinza: 'bg-[#94A3B8] border-[#132B45]/30',
  Todos: 'bg-gradient-to-tr from-[#18181B] via-[#94A3B8] to-white border-[#132B45]/35',
};

export function ProductCard({
  product,
  appearance,
  texts,
  onAddToCart,
}: ProductCardProps) {
  const brandSelectId = useId();
  const modelSelectId = useId();
  const [selectedSize, setSelectedSize] = useState<string>(
    (product.sizes ?? [])[0] ?? 'Único'
  );
  const [selectedColor, setSelectedColor] = useState<string | undefined>(
    product.colors?.[0]
  );
  const [selectedBrand, setSelectedBrand] = useState<string | undefined>(
    product.brands?.[0]
  );
  const [selectedModel, setSelectedModel] = useState<string | undefined>(
    product.models?.[0]
  );
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    const safeSizes = product.sizes ?? [];
    setSelectedSize((prev) =>
      safeSizes.length === 0
        ? 'Único'
        : safeSizes.includes(prev)
          ? prev
          : safeSizes[0]
    );
    setSelectedColor((prev) =>
      !product.colors || product.colors.length === 0
        ? undefined
        : prev && product.colors.includes(prev)
          ? prev
          : product.colors[0]
    );
    setSelectedBrand((prev) =>
      !product.brands || product.brands.length === 0
        ? undefined
        : prev && product.brands.includes(prev)
          ? prev
          : product.brands[0]
    );
    setSelectedModel((prev) =>
      !product.models || product.models.length === 0
        ? undefined
        : prev && product.models.includes(prev)
          ? prev
          : product.models[0]
    );
    setActivePhotoIdx((prev) =>
      product.images && prev < product.images.length ? prev : 0
    );
  }, [
    product.id,
    product.sizes,
    product.colors,
    product.brands,
    product.models,
    product.images,
  ]);

  const isDark = appearance.themeMode === 'escuro';
  const isList = appearance.productLayout === 'lista';

  const cardRadius =
    appearance.borderRadiusScale === 'quadrado'
      ? 'rounded-none'
      : appearance.borderRadiusScale === 'arredondado' || appearance.cardStyle === 'arredondado'
        ? 'rounded-2xl'
        : appearance.cardStyle === 'minimalista'
          ? 'rounded-lg border-transparent shadow-none'
          : appearance.cardStyle === 'elevado'
            ? 'rounded-xl shadow-lg'
            : 'rounded-xl shadow-xs';

  const btnRadius =
    appearance.buttonStyle === 'quadrado' || appearance.borderRadiusScale === 'quadrado'
      ? 'rounded-none'
      : appearance.buttonStyle === 'pilula' || appearance.borderRadiusScale === 'arredondado'
        ? 'rounded-full'
        : 'rounded-lg';

  const iconStroke =
    appearance.iconStyle === 'minimal'
      ? 1.5
      : appearance.iconStyle === 'destacado'
        ? 2.4
        : 2;

  const extraImages = product.images ?? [];
  const brandColorImg =
    selectedBrand && selectedColor
      ? product.brandColorImages?.[selectedBrand]?.[selectedColor]
      : undefined;
  const baseImageUrl =
    brandColorImg ||
    extraImages[activePhotoIdx] ||
    resolveProductImage(product, selectedColor, selectedBrand) ||
    extraImages[0];
  const resolvedGalleryImages = resolveProductGalleryImages(
    product,
    selectedColor,
    selectedBrand
  );

  const handleAdd = () => {
    onAddToCart(product, selectedSize, selectedColor, selectedBrand, selectedModel);
    setJustAdded(true);
    window.setTimeout(() => {
      setJustAdded(false);
    }, 1200);
  };

  const activeBadge =
    product.badge ||
    (product.featured ? 'DESTAQUE' : product.isNew ? 'NOVIDADE' : undefined);
  const isUnavailable = product.availability === 'indisponivel';

  const customBadgeColor =
    product.badgeColor &&
    product.badgeColor.trim() !== '' &&
    product.badgeColor.trim().toUpperCase() !== '#C85A0D'
      ? product.badgeColor.trim()
      : undefined;

  const badgeToneClass =
    product.badgeStyle === 'contorno'
      ? 'border border-[var(--sf-btn)] bg-white/95 text-[var(--sf-btn)]'
      : product.badgeStyle === 'suave'
        ? 'bg-[#E9F1FA] text-[#132B45]'
        : 'bg-[var(--sf-btn)] text-white';

  const customBadgeInlineStyle = customBadgeColor
    ? product.badgeStyle === 'contorno'
      ? { borderColor: customBadgeColor, color: customBadgeColor }
      : product.badgeStyle === 'suave'
        ? { backgroundColor: `${customBadgeColor}22`, color: customBadgeColor }
        : { backgroundColor: customBadgeColor, color: '#FFFFFF' }
    : undefined;

  return (
    <article
      className={`group flex overflow-hidden border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${cardRadius} ${
        isList ? 'flex-col sm:flex-row' : 'flex-col'
      } ${
        isDark
          ? 'border-white/10 bg-[#121C2E] text-white'
          : 'border-[#132B45]/10 bg-white text-[#132B45]'
      }`}
    >
      <div
        className={`relative overflow-hidden ${
          isDark ? 'bg-[#172338]' : 'bg-[#E9F1FA]'
        } ${
          isList
            ? 'aspect-[4/3] w-full sm:aspect-square sm:w-52 sm:shrink-0'
            : 'aspect-[4/3] w-full'
        }`}
      >
        <div className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-105">
          <StoreImage
            src={baseImageUrl}
            gallerySrcs={resolvedGalleryImages}
            pairCount={product.pairCount}
            alt={
              selectedBrand && selectedColor
                ? `${product.name} ${selectedBrand} ${selectedColor}`
                : product.name
            }
            variant={product.artworkVariant}
            selectedColor={selectedColor}
            objectFit="contain"
          />
        </div>

        {activeBadge && (
          <span
            style={customBadgeInlineStyle}
            className={`absolute left-2.5 top-2.5 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:left-3 sm:top-3 sm:text-[11px] ${badgeToneClass}`}
          >
            {activeBadge}
          </span>
        )}

        {!resolvedGalleryImages && extraImages.length > 1 && (
          <div className="absolute bottom-2 left-2 right-2 flex justify-center gap-1">
            {extraImages.slice(0, 5).map((imgUrl, idx) => (
              <button
                key={`${imgUrl}-${idx}`}
                type="button"
                aria-label={`Ver imagem ${idx + 1}`}
                onClick={() => setActivePhotoIdx(idx)}
                className={`h-6 w-6 overflow-hidden rounded border bg-white cursor-pointer ${
                  idx === activePhotoIdx
                    ? 'border-[var(--sf-btn)] ring-1 ring-[var(--sf-btn)]'
                    : 'border-black/20 opacity-80 hover:opacity-100'
                }`}
              >
                <img
                  src={imgUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p
              className={`text-[11px] font-semibold uppercase tracking-wider ${
                isDark ? 'text-slate-400' : 'text-[#526A84]'
              }`}
            >
              {product.category}
            </p>
            {product.availability === 'sob_encomenda' && (
              <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--sf-btn)]">
                Sob encomenda
              </span>
            )}
            {isUnavailable && (
              <span className="text-[10px] font-bold uppercase tracking-wide text-red-500">
                Indisponível
              </span>
            )}
          </div>

          <h3 className="font-display mt-1 line-clamp-2 text-sm font-bold leading-snug sm:text-base">
            {product.name}
          </h3>

          <p
            className={`mt-1 line-clamp-2 text-xs leading-relaxed ${
              isDark ? 'text-slate-300' : 'text-[#526A84]'
            }`}
          >
            {product.description}
          </p>

          {product.componentsSummary && product.componentsSummary.length > 0 && (
            <p
              className={`mt-1.5 line-clamp-2 text-[11px] font-medium ${
                isDark ? 'text-slate-400' : 'text-[#3D556E]'
              }`}
            >
              Inclui: {product.componentsSummary.join(' · ')}
            </p>
          )}

          <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="tabular-nums text-base font-extrabold text-[var(--sf-btn)] sm:text-lg">
              {formatBRL(Number.isFinite(product.price) ? product.price : 0)}
            </span>
            {product.priceNote && (
              <span
                className={`text-xs font-semibold ${
                  isDark ? 'text-slate-400' : 'text-[#526A84]'
                }`}
              >
                {product.priceNote}
              </span>
            )}
            {product.oldPrice && product.oldPrice > product.price && (
              <span className="tabular-nums text-xs text-slate-400 line-through">
                {formatBRL(product.oldPrice)}
              </span>
            )}
          </div>
        </div>

        <div
          className={`mt-3 border-t pt-3 ${
            isDark ? 'border-white/10' : 'border-[#132B45]/8'
          }`}
        >
          {product.colors && product.colors.length > 0 && (
            <div className="mb-3">
              <span
                className={`mb-1.5 block text-[11px] font-semibold ${
                  isDark ? 'text-slate-400' : 'text-[#526A84]'
                }`}
              >
                Cor
              </span>
              <div
                className="flex flex-wrap gap-1.5"
                role="radiogroup"
                aria-label={`Cor para ${product.name}`}
              >
                {product.colors.map((color) => {
                  const isActive = selectedColor === color;
                  const dotClass =
                    COLOR_DOT_CLASSES[color] ?? 'bg-slate-400 border-[#132B45]/25';
                  return (
                    <button
                      key={color}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      onClick={() => setSelectedColor(color)}
                      className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-2 text-xs font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                        isActive
                          ? 'bg-[var(--sf-primary)] text-white'
                          : isDark
                            ? 'border border-white/15 bg-white/5 text-slate-200 hover:border-white/40'
                            : 'border border-[#132B45]/15 bg-[#E6EFF9] text-[#2F4862] hover:border-[#132B45]/40'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-2.5 w-2.5 shrink-0 rounded-full border ${dotClass}`}
                      />
                      <span>{color}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {product.brands && product.brands.length > 0 && (
            <div className="mb-3">
              <label
                htmlFor={brandSelectId}
                className={`mb-1.5 block text-[11px] font-semibold ${
                  isDark ? 'text-slate-400' : 'text-[#526A84]'
                }`}
              >
                Marca
              </label>
              <div className="relative">
                <select
                  id={brandSelectId}
                  value={selectedBrand}
                  onChange={(e) => setSelectedBrand(e.target.value)}
                  className={`min-h-[38px] w-full appearance-none rounded-md border pl-2.5 pr-8 text-xs font-semibold transition-colors focus:border-[var(--sf-btn)] focus:outline-none cursor-pointer ${
                    isDark
                      ? 'border-white/15 bg-[#172338] text-white'
                      : 'border-[#132B45]/15 bg-[#E6EFF9] text-[#132B45]'
                  }`}
                >
                  {product.brands.map((brand) => (
                    <option
                      key={brand}
                      value={brand}
                      className={isDark ? 'bg-[#172338] text-white' : 'bg-white text-[#132B45]'}
                    >
                      {brand}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-70"
                  aria-hidden="true"
                />
              </div>
            </div>
          )}

          {product.models && product.models.length > 0 && (
            <div className="mb-3">
              <label
                htmlFor={modelSelectId}
                className={`mb-1.5 block text-[11px] font-semibold ${
                  isDark ? 'text-slate-400' : 'text-[#526A84]'
                }`}
              >
                Modelo
              </label>
              <div className="relative">
                <select
                  id={modelSelectId}
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className={`min-h-[38px] w-full appearance-none rounded-md border pl-2.5 pr-8 text-xs font-semibold transition-colors focus:border-[var(--sf-btn)] focus:outline-none cursor-pointer ${
                    isDark
                      ? 'border-white/15 bg-[#172338] text-white'
                      : 'border-[#132B45]/15 bg-[#E6EFF9] text-[#132B45]'
                  }`}
                >
                  {product.models.map((model) => (
                    <option
                      key={model}
                      value={model}
                      className={isDark ? 'bg-[#172338] text-white' : 'bg-white text-[#132B45]'}
                    >
                      {model}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-70"
                  aria-hidden="true"
                />
              </div>
            </div>
          )}

          {product.sizes && product.sizes.length > 0 && (
            <div className="mb-3">
              <span
                className={`mb-1.5 block text-[11px] font-semibold ${
                  isDark ? 'text-slate-400' : 'text-[#526A84]'
                }`}
              >
                Tamanho
              </span>
              <div
                className="flex flex-wrap gap-1.5"
                role="radiogroup"
                aria-label={`Tamanho para ${product.name}`}
              >
                {product.sizes.map((size) => {
                  const isActive = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      onClick={() => setSelectedSize(size)}
                      className={`min-h-[34px] min-w-[34px] rounded-md px-2 text-xs font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                        isActive
                          ? 'bg-[var(--sf-primary)] text-white'
                          : isDark
                            ? 'border border-white/15 bg-white/5 text-slate-200 hover:border-white/40'
                            : 'border border-[#132B45]/15 bg-[#E6EFF9] text-[#2F4862] hover:border-[#132B45]/40'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={isUnavailable}
              onClick={handleAdd}
              className={`flex min-h-[44px] w-full items-center justify-center gap-2 px-3 py-2.5 text-xs font-bold whitespace-nowrap transition-colors duration-150 sm:text-sm ${btnRadius} ${
                isUnavailable
                  ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                  : justAdded
                    ? 'cursor-pointer bg-[#16A34A] text-white'
                    : 'cursor-pointer bg-[var(--sf-btn)] text-white hover:opacity-90 active:scale-[0.99]'
              }`}
            >
              {isUnavailable ? (
                <span className="truncate">
                  {texts?.unavailableText?.trim() || 'Indisponível no momento'}
                </span>
              ) : justAdded ? (
                <>
                  <Check className="h-4 w-4 shrink-0" strokeWidth={iconStroke} aria-hidden="true" />
                  <span>{texts?.addedToCartText?.trim() || 'Adicionado'}</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4 shrink-0" strokeWidth={iconStroke} aria-hidden="true" />
                  <span className="truncate">
                    {texts?.addToCartText?.trim() || 'Adicionar ao Carrinho'}
                  </span>
                </>
              )}
            </button>

            {product.purchaseLink && product.purchaseLink.trim() && (
              <a
                href={product.purchaseLink}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 border px-3 text-xs font-semibold transition-colors ${btnRadius} ${
                  isDark
                    ? 'border-white/15 text-slate-200 hover:border-white/40'
                    : 'border-[#132B45]/15 text-[#132B45] hover:border-[var(--sf-btn)]'
                }`}
              >
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={iconStroke} />
                <span>{texts?.buyButtonText?.trim() || 'Comprar / Consultar Oferta'}</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
