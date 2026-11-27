import { useEffect, useMemo, useState } from 'react';
import { Search, Sparkles, Tag, X } from 'lucide-react';
import { PRODUCTS } from '../data/products';
import {
  getDefaultPublicStorefront,
  isWithinScheduleWindow,
} from '../data/storefrontDefaults';
import {
  HomeSectionConfig,
  PublicCatalogItem,
  PublicStoreInfoDoc,
  PublicStorefrontDoc,
} from '../types/erp';
import { CartItem, Category, Product } from '../types/store';
import { subscribePublicCatalog } from '../services/publicCatalogService';
import { Header } from './Header';
import { Hero, PromotionalBannersSection } from './Hero';
import { ProductCard } from './ProductCard';
import { CartDrawer } from './CartDrawer';
import { WhatsAppFloat } from './WhatsAppFloat';
import { Footer, StoreInfoSection } from './StoreInfoAndFooter';

const CART_STORAGE_KEY = 'as_imports_cart_v1';

function mapPublicCatalogItemToProduct(item: PublicCatalogItem): Product {
  const hasPromo =
    typeof item.precoPromocional === 'number' &&
    item.precoPromocional > 0 &&
    item.precoPromocional < item.precoVenda;

  const baseMatch = PRODUCTS.find(
    (p) =>
      p.id.toLowerCase() === (item.id ?? '').toLowerCase() ||
      p.id.toLowerCase() === (item.sku ?? '').toLowerCase()
  );

  const images = (item.imagens ?? []).filter(Boolean);
  const primaryImage = item.imagem || images[0] || baseMatch?.imageUrl || '';

  return {
    id: item.id,
    name: item.nomeComercial,
    category: item.categoria || (item.tipo === 'kit' ? 'Kits' : 'Meias'),
    price: hasPromo
      ? (item.precoPromocional as number)
      : Number.isFinite(item.precoVenda)
        ? item.precoVenda
        : 0,
    oldPrice: hasPromo && Number.isFinite(item.precoVenda) ? item.precoVenda : undefined,
    priceNote:
      item.priceNote !== undefined
        ? item.priceNote || undefined
        : baseMatch?.priceNote ??
          (item.tipo === 'kit' ? 'kit promocional' : undefined),
    pairCount: item.pairCount ?? baseMatch?.pairCount,
    sizes:
      item.tamanhos && item.tamanhos.length > 0
        ? item.tamanhos
        : baseMatch?.sizes ?? [],
    colors:
      item.cores && item.cores.length > 0
        ? item.cores
        : baseMatch?.colors,
    brands:
      item.marcas && item.marcas.length > 0
        ? item.marcas
        : item.marca && item.marca !== 'Multimarcas' && item.marca !== 'Não informada'
          ? [item.marca]
          : baseMatch?.brands,
    models:
      item.modelos && item.modelos.length > 0
        ? item.modelos
        : baseMatch?.models,
    brandColorImages:
      item.usarFotosPorMarcaCor === false
        ? undefined
        : item.brandColorImages ?? baseMatch?.brandColorImages,
    badge: item.etiqueta || (item.destaque ? 'DESTAQUE' : undefined),
    badgeColor: item.etiquetaCor,
    badgeStyle: item.etiquetaEstilo,
    featured: Boolean(item.destaque),
    isNew: Boolean(item.novidade),
    isOffer: Boolean(item.oferta || hasPromo),
    isBestSeller: Boolean(item.maisVendido),
    displayOrder: item.ordem ?? 100,
    showOnHome: item.exibirNaHome ?? true,
    showInCategory: item.exibirNaCategoria ?? true,
    showInOffers: item.exibirEmOfertas ?? Boolean(item.oferta || hasPromo),
    showInNewArrivals: item.exibirEmNovidades ?? Boolean(item.novidade),
    showInFeatured: item.exibirEmDestaques ?? Boolean(item.destaque),
    purchaseLink: item.linkCompra,
    componentsSummary: item.componentesResumo,
    kind: item.tipo,
    availability: item.disponibilidade ?? 'disponivel',
    description: item.descricaoComercial || item.nomeComercial,
    imageUrl: primaryImage,
    images: images.length > 0 ? images : primaryImage ? [primaryImage] : [],
    artworkVariant:
      baseMatch?.artworkVariant ??
      (item.tipo === 'kit' ? 'sock-kit-trio' : 'sock-sport-brand'),
  };
}

export interface PublicStorefrontProps {
  previewOverride?: {
    storefront: PublicStorefrontDoc;
    catalogItems?: PublicCatalogItem[];
  };
}

export function PublicStorefront({ previewOverride }: PublicStorefrontProps = {}) {
  const [selectedCategory, setSelectedCategory] = useState<Category>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [dynamicItems, setDynamicItems] = useState<PublicCatalogItem[]>([]);
  const [storeInfo, setStoreInfo] = useState<PublicStoreInfoDoc | null>(null);
  const [publishedStorefront, setPublishedStorefront] =
    useState<PublicStorefrontDoc | null>(null);

  useEffect(() => {
    if (previewOverride) return;
    return subscribePublicCatalog(
      setDynamicItems,
      setStoreInfo,
      setPublishedStorefront
    );
  }, [previewOverride]);

  const storefront = useMemo<PublicStorefrontDoc>(() => {
    if (previewOverride?.storefront) return previewOverride.storefront;
    const base = getDefaultPublicStorefront();
    if (!publishedStorefront) {
      if (!storeInfo) return base;
      return {
        ...base,
        texts: {
          ...base.texts,
          commercialName: storeInfo.storeName || base.texts.commercialName,
          deliveryInfo: storeInfo.deliveryInfo || base.texts.deliveryInfo,
        },
        appearance: {
          ...base.appearance,
          logoUrl: storeInfo.logoUrl || base.appearance.logoUrl,
        },
        contacts: {
          ...base.contacts,
          whatsappNumber:
            storeInfo.whatsappNumber || base.contacts.whatsappNumber,
          whatsappDisplay:
            storeInfo.whatsappDisplay || base.contacts.whatsappDisplay,
          instagramUrl: storeInfo.instagramUrl || base.contacts.instagramUrl,
          facebookUrl: storeInfo.facebookUrl || base.contacts.facebookUrl,
        },
      };
    }
    const pubHome = publishedStorefront.home;
    const pubTexts = publishedStorefront.texts;
    return {
      ...base,
      ...publishedStorefront,
      home: {
        ...base.home,
        ...(pubHome ?? {}),
        sections: Array.isArray(pubHome?.sections) ? pubHome.sections : base.home.sections,
        menuItems: Array.isArray(pubHome?.menuItems) ? pubHome.menuItems : base.home.menuItems,
        collections: Array.isArray(pubHome?.collections)
          ? pubHome.collections
          : base.home.collections,
      },
      texts: {
        ...base.texts,
        ...(pubTexts ?? {}),
        faqItems: Array.isArray(pubTexts?.faqItems) ? pubTexts.faqItems : base.texts.faqItems,
      },
      appearance: {
        ...base.appearance,
        ...(publishedStorefront.appearance ?? {}),
      },
      contacts: { ...base.contacts, ...(publishedStorefront.contacts ?? {}) },
      banners: Array.isArray(publishedStorefront.banners)
        ? publishedStorefront.banners
        : base.banners,
      categories: Array.isArray(publishedStorefront.categories)
        ? publishedStorefront.categories
        : base.categories,
    };
  }, [previewOverride, publishedStorefront, storeInfo]);

  useEffect(() => {
    if (previewOverride) return;
    const prevTitle = document.title;
    if (storefront.texts.commercialName) {
      document.title = `${storefront.texts.commercialName} | ${storefront.texts.slogan || 'Catálogo Oficial'}`;
    }
    const fav = storefront.appearance.faviconUrl?.trim();
    const iconEl = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const prevHref = iconEl?.getAttribute('href') ?? '';
    if (fav && iconEl) {
      iconEl.setAttribute('href', fav);
    }
    return () => {
      document.title = prevTitle;
      if (fav && iconEl && prevHref) {
        iconEl.setAttribute('href', prevHref);
      }
    };
  }, [
    previewOverride,
    storefront.texts.commercialName,
    storefront.texts.slogan,
    storefront.appearance.faviconUrl,
  ]);

  const activeCatalogItems = previewOverride?.catalogItems ?? dynamicItems;

  const catalogProducts = useMemo<Product[]>(() => {
    const hiddenSet = new Set(storefront.hiddenBaseProductIds ?? []);
    const baseVisible = PRODUCTS.filter((p) => !hiddenSet.has(p.id));

    const publishedProducts = activeCatalogItems
      .filter(
        (item) =>
          item.publicado === true &&
          isWithinScheduleWindow(item.dataInicio, item.dataFim, item.agendadoPara)
      )
      .sort((a, b) => {
        const ordDiff = (a.ordem ?? 100) - (b.ordem ?? 100);
        if (ordDiff !== 0) return ordDiff;
        return Number(Boolean(b.destaque)) - Number(Boolean(a.destaque));
      })
      .map(mapPublicCatalogItemToProduct);

    const seenIds = new Set(publishedProducts.map((p) => p.id.toLowerCase()));
    const filteredBase = baseVisible.filter(
      (p) => !seenIds.has(p.id.toLowerCase())
    );

    return [...filteredBase, ...publishedProducts].sort(
      (a, b) => (a.displayOrder ?? 100) - (b.displayOrder ?? 100)
    );
  }, [activeCatalogItems, storefront.hiddenBaseProductIds]);

  const availableCategories = useMemo<Category[]>(() => {
    const ordered: string[] = [];
    const seen = new Set<string>();
    const addCat = (name?: string) => {
      const clean = name?.trim();
      if (!clean || seen.has(clean.toLowerCase())) return;
      seen.add(clean.toLowerCase());
      ordered.push(clean);
    };

    (storefront.categories ?? [])
      .slice()
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .forEach((c) => addCat(c.name));

    catalogProducts.forEach((p) => addCat(p.category));

    if (ordered.length === 0) addCat('Meias');
    return ordered.length > 1 ? ['Todos', ...ordered] : ['Todos', ...ordered];
  }, [storefront.categories, catalogProducts]);

  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (!saved) return [];
      return JSON.parse(saved) as CartItem[];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (catalogProducts.length === 0) return;
    setCartItems((prev) => {
      let changed = false;
      const next = prev.map((item) => {
        const live = catalogProducts.find((p) => p.id === item.product.id);
        if (!live) return item;
        if (
          live.price !== item.product.price ||
          live.oldPrice !== item.product.oldPrice ||
          live.name !== item.product.name ||
          (live.imageUrl || live.images?.[0] || '') !==
            (item.product.imageUrl || item.product.images?.[0] || '') ||
          live.description !== item.product.description ||
          live.availability !== item.product.availability
        ) {
          changed = true;
          return { ...item, product: live };
        }
        return item;
      });
      return changed ? next : prev;
    });
  }, [catalogProducts]);

  useEffect(() => {
    if (previewOverride) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignora erros de armazenamento
    }
  }, [cartItems, previewOverride]);

  useEffect(() => {
    if (!isCartOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsCartOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCartOpen]);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return catalogProducts.filter((product) => {
      const matchesCategory =
        selectedCategory === 'Todos' ||
        product.category.toLowerCase() === selectedCategory.toLowerCase();
      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;
      return (
        product.name.toLowerCase().includes(normalizedQuery) ||
        product.category.toLowerCase().includes(normalizedQuery) ||
        product.description.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [catalogProducts, selectedCategory, searchQuery]);

  const featuredProducts = useMemo(
    () =>
      catalogProducts
        .filter((p) => p.showInFeatured || p.featured)
        .slice(0, 8),
    [catalogProducts]
  );

  const offerProducts = useMemo(
    () =>
      catalogProducts
        .filter(
          (p) =>
            p.showInOffers ||
            p.isOffer ||
            (typeof p.oldPrice === 'number' && p.oldPrice > p.price)
        )
        .slice(0, 8),
    [catalogProducts]
  );

  const newProducts = useMemo(
    () =>
      catalogProducts
        .filter((p) => p.showInNewArrivals || p.isNew)
        .slice(0, 8),
    [catalogProducts]
  );

  const kitProducts = useMemo(
    () =>
      catalogProducts
        .filter((p) => p.kind === 'kit' || (p.pairCount && p.pairCount > 1))
        .slice(0, 8),
    [catalogProducts]
  );

  const totalItemsInCart = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const handleAddToCart = (
    product: Product,
    size: string,
    color?: string,
    brand?: string,
    model?: string
  ) => {
    if (product.availability === 'indisponivel') return;
    const cartItemId = [
      product.id,
      size,
      color ?? 'padrao',
      brand ?? 'padrao',
      model ?? 'padrao',
    ].join('__');

    setCartItems((prev) => {
      const existing = prev.find((item) => item.cartItemId === cartItemId);
      if (existing) {
        return prev.map((item) =>
          item.cartItemId === cartItemId
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { cartItemId, product, size, color, brand, model, quantity: 1 }];
    });
  };

  const handleUpdateQuantity = (cartItemId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.cartItemId === cartItemId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (cartItemId: string) => {
    setCartItems((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  };

  const handleClearCart = () => setCartItems([]);

  const handleResetFilters = () => {
    setSelectedCategory('Todos');
    setSearchQuery('');
  };

  const { appearance, texts } = storefront;
  const isDark = appearance.themeMode === 'escuro';

  const gridColsClass =
    appearance.productLayout === 'lista'
      ? 'grid-cols-1 gap-4'
      : appearance.productLayout === 'grid-3'
        ? 'grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 lg:gap-6'
        : 'grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 lg:gap-6';

  const sectionSpacingClass =
    appearance.spacing === 'compacto'
      ? 'py-7 sm:py-9'
      : appearance.spacing === 'amplo'
        ? 'py-14 sm:py-20'
        : 'py-10 sm:py-14';

  const orderedSections = useMemo(
    () =>
      (storefront.home?.sections ?? [])
        .filter((s) => s.visible)
        .slice()
        .sort((a, b) => a.order - b.order),
    [storefront.home?.sections]
  );

  const cardRadius =
    appearance.borderRadiusScale === 'quadrado'
      ? 'rounded-none'
      : appearance.borderRadiusScale === 'arredondado' ||
          appearance.cardStyle === 'arredondado'
        ? 'rounded-2xl'
        : appearance.cardStyle === 'minimalista'
          ? 'rounded-lg'
          : 'rounded-xl';

  const containerRadius =
    appearance.borderRadiusScale === 'quadrado'
      ? 'rounded-none'
      : appearance.borderRadiusScale === 'arredondado'
        ? 'rounded-3xl'
        : 'rounded-2xl';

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

  const titleScale = appearance.titleScale;
  const bodyScaleCss =
    appearance.bodyScale === 'pequeno'
      ? '0.92'
      : appearance.bodyScale === 'grande'
        ? '1.08'
        : '1';
  const sectionCardClass =
    appearance.sectionCardStyle === 'bordado'
      ? `${containerRadius} border p-5 sm:p-8 ${isDark ? 'border-white/15 bg-white/[0.02]' : 'border-[#132B45]/12 bg-white/40'}`
      : appearance.sectionCardStyle === 'destacado'
        ? `${containerRadius} border p-5 sm:p-8 shadow-sm ${isDark ? 'border-[var(--sf-highlight)]/30 bg-[#121C2E]/70' : 'border-[#132B45]/12 bg-white/85'}`
        : '';

  const customFontFamily =
    appearance.fontFamily && appearance.fontFamily !== 'Plus Jakarta Sans'
      ? appearance.fontFamily
      : '';

  const themeVarsCss = `
    .as-storefront-root {
      --sf-primary: ${appearance.primaryColor || '#132B45'};
      --sf-secondary: ${appearance.secondaryColor || '#CFE0F2'};
      --sf-btn: ${appearance.buttonColor || '#C85A0D'};
      --sf-highlight: ${appearance.highlightColor || '#E87A24'};
      --sf-bg: ${isDark ? '#0B1220' : appearance.backgroundColor || '#DCE8F5'};
      font-family: "${appearance.fontFamily || 'Plus Jakarta Sans'}", ui-sans-serif, system-ui, sans-serif;
      ${appearance.bodyScale && appearance.bodyScale !== 'padrao' ? `font-size: calc(16px * ${bodyScaleCss});` : ''}
    }
    ${
      customFontFamily
        ? `.as-storefront-root h1, .as-storefront-root h2, .as-storefront-root h3, .as-storefront-root .font-display {
      font-family: "${customFontFamily}", ui-sans-serif, system-ui, sans-serif;
    }`
        : ''
    }
    ${
      titleScale === 'pequeno'
        ? `.as-storefront-root h1 { font-size: clamp(1.65rem, 3.6vw, 2.5rem); }
    .as-storefront-root h2 { font-size: clamp(1.25rem, 2.5vw, 1.65rem); }`
        : titleScale === 'grande'
          ? `.as-storefront-root h1 { font-size: clamp(2.15rem, 5vw, 3.45rem); }
    .as-storefront-root h2 { font-size: clamp(1.65rem, 3.4vw, 2.25rem); }`
          : ''
    }
  `;

  const renderShowcaseRow = (
    section: HomeSectionConfig,
    items: Product[],
    anchorId: string,
    icon: 'sparkle' | 'tag'
  ) => {
    if (items.length === 0) return null;
    return (
      <section
        key={section.id}
        id={anchorId}
        className={`mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 ${sectionSpacingClass}`}
      >
        <div className={sectionCardClass}>
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[var(--sf-btn)]">
                {icon === 'sparkle' ? (
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={iconStroke} />
                ) : (
                  <Tag className="h-3.5 w-3.5" strokeWidth={iconStroke} />
                )}
                {section.subtitle || texts.homeSectionEyebrow}
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                {section.title}
              </h2>
            </div>
          </div>
          <div className={`grid ${gridColsClass}`}>
            {items.map((product) => (
              <ProductCard
                key={`${section.id}-${product.id}`}
                product={product}
                appearance={appearance}
                texts={texts}
                onAddToCart={handleAddToCart}
              />
            ))}
          </div>
        </div>
      </section>
    );
  };

  const renderSection = (section: HomeSectionConfig) => {
    switch (section.kind) {
      case 'hero':
        return <Hero key={section.id} storefront={storefront} />;

      case 'banners':
        return (
          <PromotionalBannersSection
            key={section.id}
            banners={storefront.banners}
            appearance={appearance}
          />
        );

      case 'destaques':
        return renderShowcaseRow(section, featuredProducts, 'destaques', 'sparkle');

      case 'ofertas':
        return renderShowcaseRow(
          {
            ...section,
            title: section.title?.trim() || texts.promoSectionTitle,
            subtitle: section.subtitle?.trim() || texts.promoSectionText,
          },
          offerProducts,
          'ofertas',
          'tag'
        );

      case 'novidades':
        return renderShowcaseRow(section, newProducts, 'novidades', 'sparkle');

      case 'kits':
        return renderShowcaseRow(section, kitProducts, 'kits', 'tag');

      case 'colecoes': {
        const visibleCollections = (storefront.home.collections ?? [])
          .filter((c) => c.visible)
          .slice()
          .sort((a, b) => a.order - b.order);
        if (visibleCollections.length === 0) return null;
        return (
          <section
            key={section.id}
            id="colecoes"
            className={`mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 ${sectionSpacingClass}`}
          >
            <div className={sectionCardClass}>
              <div className="mb-6">
                <p className="text-xs font-bold uppercase tracking-widest text-[var(--sf-btn)]">
                  {section.subtitle || 'Seleção especial'}
                </p>
                <h2 className="font-display mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                  {section.title}
                </h2>
              </div>
              <div className="space-y-8">
                {visibleCollections.map((col) => {
                  const idSet = new Set((col.productIds ?? []).map((id) => String(id).toLowerCase()));
                  const matched = catalogProducts.filter((p) =>
                    idSet.has((p.id ?? '').toLowerCase())
                  );
                  if (matched.length === 0) return null;
                  return (
                    <div
                      key={col.id}
                      className={`${containerRadius} border p-4 sm:p-6 ${
                        isDark
                          ? 'border-white/10 bg-[#121C2E]/60'
                          : 'border-[#132B45]/10 bg-white/65'
                      }`}
                    >
                      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3.5">
                          {col.imageUrl && (
                            <img
                              src={col.imageUrl}
                              alt={col.title}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                              className="h-14 w-14 shrink-0 rounded-xl border border-black/10 object-cover bg-white"
                            />
                          )}
                          <div>
                            {col.subtitle && (
                              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--sf-btn)]">
                                {col.subtitle}
                              </p>
                            )}
                            <h3 className="font-display text-lg font-bold">
                              {col.title}
                            </h3>
                            {col.description && (
                              <p
                                className={`mt-0.5 text-xs ${
                                  isDark ? 'text-slate-300' : 'text-[#526A84]'
                                }`}
                              >
                                {col.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className={`grid ${gridColsClass}`}>
                        {matched.map((product) => (
                          <ProductCard
                            key={`${col.id}-${product.id}`}
                            product={product}
                            appearance={appearance}
                            texts={texts}
                            onAddToCart={handleAddToCart}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );
      }

      case 'categorias':
        if (storefront.categories.length === 0) return null;
        return (
          <section
            key={section.id}
            id="categorias"
            className={`mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 ${sectionSpacingClass}`}
          >
            <div className="mb-5">
              <p className="text-xs font-bold uppercase tracking-widest text-[var(--sf-btn)]">
                {section.subtitle || 'Explore por linha'}
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                {section.title}
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
              {storefront.categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.name);
                    document
                      .getElementById('vitrine')
                      ?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`flex items-center gap-3 ${cardRadius} border p-3 text-left transition-all hover:-translate-y-0.5 cursor-pointer ${
                    isDark
                      ? 'border-white/10 bg-[#121C2E] text-white hover:border-[var(--sf-highlight)]'
                      : 'border-[#132B45]/10 bg-white text-[#132B45] hover:border-[var(--sf-btn)]'
                  }`}
                >
                  {cat.imageUrl && (
                    <img
                      src={cat.imageUrl}
                      alt={cat.name}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="h-12 w-12 shrink-0 rounded-lg object-cover bg-white"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-display truncate text-sm font-bold">
                      {cat.name}
                    </p>
                    {cat.description && (
                      <p
                        className={`line-clamp-1 text-[11px] ${
                          isDark ? 'text-slate-400' : 'text-[#526A84]'
                        }`}
                      >
                        {cat.description}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </section>
        );

      case 'catalogo':
        return (
          <section
            key={section.id}
            id="vitrine"
            className={`mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 ${sectionSpacingClass}`}
          >
            <div
              className={`flex flex-col gap-5 border-b pb-6 md:flex-row md:items-end md:justify-between ${
                isDark ? 'border-white/10' : 'border-[#132B45]/10'
              }`}
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[var(--sf-btn)]">
                  {section.subtitle && section.subtitle !== 'Busca e filtros completos'
                    ? section.subtitle
                    : texts.homeSectionEyebrow || 'Catálogo Atualizado'}
                </p>
                <h2 className="font-display mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                  {section.title && section.title !== 'Catálogo Completo'
                    ? section.title
                    : texts.homeSectionTitle || section.title}
                </h2>
              </div>

              <div className="relative w-full md:w-80">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60"
                  strokeWidth={iconStroke}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={texts.searchPlaceholderText?.trim() || 'Buscar meia, kit ou oferta...'}
                  aria-label="Pesquisar nome da peça"
                  className={`min-h-[44px] w-full ${btnRadius} border pl-10 pr-9 text-sm shadow-xs transition-colors focus:border-[var(--sf-btn)] focus:outline-none ${
                    isDark
                      ? 'border-white/15 bg-[#121C2E] text-white placeholder:text-slate-400'
                      : 'border-[#132B45]/15 bg-white text-[#132B45] placeholder:text-[#6B8096]'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Limpar busca"
                    className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="h-4 w-4" strokeWidth={iconStroke} />
                  </button>
                )}
              </div>
            </div>

            <div
              className="mt-5 flex items-center gap-2 overflow-x-auto pb-2"
              role="tablist"
              aria-label="Filtrar por categoria"
            >
              {availableCategories.map((category) => {
                const isActive =
                  selectedCategory.toLowerCase() === category.toLowerCase();
                const displayLabel =
                  category === 'Todos'
                    ? texts.catalogAllLabel?.trim() || 'Todos'
                    : category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSelectedCategory(category)}
                    className={`min-h-[40px] shrink-0 ${btnRadius} px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer sm:text-sm ${
                      isActive
                        ? 'bg-[var(--sf-primary)] text-white shadow-xs'
                        : isDark
                          ? 'border border-white/15 bg-[#121C2E] text-slate-200 hover:border-white/40'
                          : 'border border-[#132B45]/12 bg-white text-[#334E68] hover:border-[#132B45]/30'
                    }`}
                  >
                    {displayLabel}
                  </button>
                );
              })}
            </div>

            <div
              className={`mt-4 flex items-center justify-between text-xs ${
                isDark ? 'text-slate-400' : 'text-[#526A84]'
              }`}
            >
              <span>
                Mostrando{' '}
                <strong className="tabular-nums font-bold">
                  {filteredProducts.length}
                </strong>{' '}
                {filteredProducts.length === 1 ? 'item' : 'itens'} em{' '}
                {selectedCategory === 'Todos'
                  ? texts.catalogAllLabel?.trim() || 'Todos'
                  : selectedCategory}
              </span>

              {(searchQuery.trim() !== '' || selectedCategory !== 'Todos') && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="font-semibold text-[var(--sf-btn)] hover:underline cursor-pointer"
                >
                  Limpar filtros
                </button>
              )}
            </div>

            {filteredProducts.length > 0 ? (
              <div className={`mt-5 grid ${gridColsClass}`}>
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    appearance={appearance}
                    texts={texts}
                    onAddToCart={handleAddToCart}
                  />
                ))}
              </div>
            ) : (
              <div
                className={`mt-8 ${cardRadius} border px-6 py-14 text-center shadow-xs ${
                  isDark
                    ? 'border-white/10 bg-[#121C2E] text-white'
                    : 'border-[#132B45]/10 bg-white text-[#132B45]'
                }`}
              >
                <p className="font-display text-lg font-bold">
                  Nenhuma peça encontrada
                </p>
                <p
                  className={`mt-1.5 text-sm ${
                    isDark ? 'text-slate-400' : 'text-[#526A84]'
                  }`}
                >
                  Não encontramos resultados para a busca ou categoria selecionada.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className={`mt-5 min-h-[44px] ${btnRadius} bg-[var(--sf-primary)] px-5 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 cursor-pointer`}
                >
                  Ver Todos os Produtos
                </button>
              </div>
            )}
          </section>
        );

      case 'sobre':
        return <StoreInfoSection key={section.id} storefront={storefront} />;

      case 'personalizada':
        return (
          <section
            key={section.id}
            className={`mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 ${sectionSpacingClass}`}
          >
            <div
              className={`${containerRadius} border p-6 sm:p-8 ${
                isDark
                  ? 'border-white/10 bg-[#121C2E] text-white'
                  : 'border-[#132B45]/10 bg-white text-[#132B45]'
              }`}
            >
              {section.subtitle && (
                <p className="text-xs font-bold uppercase tracking-widest text-[var(--sf-btn)]">
                  {section.subtitle}
                </p>
              )}
              <h2 className="font-display mt-1 text-2xl font-bold tracking-tight">
                {section.title}
              </h2>
              {section.content && (
                <p
                  className={`mt-3 whitespace-pre-line text-sm leading-relaxed ${
                    isDark ? 'text-slate-300' : 'text-[#3D556E]'
                  }`}
                >
                  {section.content}
                </p>
              )}
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <div
      className={`as-storefront-root min-h-screen bg-[var(--sf-bg)] ${
        isDark ? 'text-white' : 'text-[#132B45]'
      }`}
    >
      <style>{themeVarsCss}</style>

      <Header
        storefront={storefront}
        totalItems={totalItemsInCart}
        onOpenCart={() => setIsCartOpen(true)}
      />

      <main>{orderedSections.map(renderSection)}</main>

      <Footer storefront={storefront} />

      <CartDrawer
        isOpen={isCartOpen}
        items={cartItems}
        storefront={storefront}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
      />

      <WhatsAppFloat
        storefront={storefront}
        isPreview={Boolean(previewOverride)}
      />
    </div>
  );
}
