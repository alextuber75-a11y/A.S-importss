import { useEffect, useState } from 'react';
import { Facebook, Globe, Instagram, Music2, ShoppingBag } from 'lucide-react';
import { PublicStorefrontDoc } from '../types/erp';

interface HeaderProps {
  storefront: PublicStorefrontDoc;
  totalItems: number;
  onOpenCart: () => void;
}

export function Header({ storefront, totalItems, onOpenCart }: HeaderProps) {
  const { texts, appearance, contacts, home } = storefront;
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setLogoError(false);
  }, [appearance.logoUrl]);

  const logoUrl = appearance.logoUrl?.trim() ?? '';
  const hasCustomLogo = logoUrl.length > 0 && !logoError;
  const storeName = texts.commercialName?.trim() || 'A.S IMPORTS';
  const isDark = appearance.themeMode === 'escuro';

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

  const visibleKinds = new Set(
    (home?.sections ?? []).filter((s) => s.visible).map((s) => s.kind)
  );

  const anchorToKind: Record<string, string> = {
    '#topo': 'hero',
    '#hero': 'hero',
    '#banners': 'banners',
    '#destaques': 'destaques',
    '#ofertas': 'ofertas',
    '#novidades': 'novidades',
    '#kits': 'kits',
    '#colecoes': 'colecoes',
    '#categorias': 'categorias',
    '#vitrine': 'catalogo',
    '#sobre': 'sobre',
  };

  const customHeaderMenu = (home.menuItems ?? [])
    .filter((m) => {
      if (!m.visible || m.location === 'footer' || !m.label.trim() || !m.href.trim()) {
        return false;
      }
      const mappedKind = anchorToKind[m.href.trim().toLowerCase()];
      if (mappedKind && !visibleKinds.has(mappedKind as (typeof home.sections)[number]['kind'])) {
        return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => a.order - b.order);

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-md ${
        isDark
          ? 'border-white/10 bg-[#0B1220]/95 text-white'
          : 'border-[#132B45]/12 bg-[var(--sf-bg)]/95 text-[#132B45]'
      }`}
    >
      {texts.topNoticeActive && texts.topNoticeText?.trim() && (
        <div className="bg-[var(--sf-primary)] px-4 py-1.5 text-center text-xs font-semibold text-white">
          {texts.topNoticeText}
        </div>
      )}

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-8">
        <a
          href="#topo"
          className="font-display flex shrink-0 items-center gap-2.5 text-lg font-extrabold tracking-tight whitespace-nowrap sm:text-xl"
          aria-label={storeName}
        >
          {hasCustomLogo ? (
            <img
              src={logoUrl}
              alt={`Logo ${storeName}`}
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-10 w-10 shrink-0 rounded-lg border border-black/10 bg-white object-cover shadow-xs sm:h-11 sm:w-11"
            />
          ) : (
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="28" height="28" rx="6" fill="#132B45" />
              <path
                d="M7.5 20L12.1 8H15.2L19.8 20H16.8L15.9 17.4H11.4L10.5 20H7.5ZM12.1 15.1H15.2L13.65 10.6L12.1 15.1Z"
                fill="#F08328"
              />
            </svg>
          )}
          <span>{storeName}</span>
        </a>

        <nav
          aria-label="Navegação principal"
          className={`hidden items-center gap-6 text-sm font-medium md:flex ${
            isDark ? 'text-slate-300' : 'text-[#2A4560]'
          }`}
        >
          {customHeaderMenu.length > 0 ? (
            customHeaderMenu.map((item) => (
              <a
                key={item.id}
                href={item.href}
                target={item.openInNewTab || item.href.startsWith('http') ? '_blank' : undefined}
                rel={
                  item.openInNewTab || item.href.startsWith('http')
                    ? 'noopener noreferrer'
                    : undefined
                }
                className="whitespace-nowrap shrink-0 rounded transition-colors hover:text-[var(--sf-btn)]"
              >
                {item.label}
              </a>
            ))
          ) : (
            <>
              <a
                href="#vitrine"
                className="whitespace-nowrap shrink-0 rounded transition-colors hover:text-[var(--sf-btn)]"
              >
                Coleção
              </a>
              {visibleKinds.has('destaques') && (
                <a
                  href="#destaques"
                  className="whitespace-nowrap shrink-0 rounded transition-colors hover:text-[var(--sf-btn)]"
                >
                  Destaques
                </a>
              )}
              {visibleKinds.has('ofertas') && (
                <a
                  href="#ofertas"
                  className="whitespace-nowrap shrink-0 rounded transition-colors hover:text-[var(--sf-btn)]"
                >
                  Ofertas
                </a>
              )}
              {visibleKinds.has('sobre') && (
                <a
                  href="#sobre"
                  className="whitespace-nowrap shrink-0 rounded transition-colors hover:text-[var(--sf-btn)]"
                >
                  Sobre
                </a>
              )}
              <a
                href="#contato"
                className="whitespace-nowrap shrink-0 rounded transition-colors hover:text-[var(--sf-btn)]"
              >
                Atendimento
              </a>
            </>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {contacts.facebookActive && contacts.facebookUrl?.trim() && (
            <a
              href={contacts.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${contacts.facebookLabel || 'Facebook'} ${storeName}`}
              title={`${contacts.facebookLabel || 'Facebook'} ${storeName}`}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 border px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3 sm:text-sm ${btnRadius} ${
                isDark
                  ? 'border-white/15 bg-white/10 text-white hover:border-[var(--sf-highlight)]'
                  : 'border-[#132B45]/18 bg-white/90 text-[#132B45] hover:border-[var(--sf-btn)] hover:text-[var(--sf-btn)]'
              }`}
            >
              <Facebook className="h-4 w-4 shrink-0" strokeWidth={iconStroke} aria-hidden="true" />
              <span className="hidden sm:inline">
                {contacts.facebookLabel || 'Facebook'}
              </span>
            </a>
          )}

          {contacts.instagramActive && contacts.instagramUrl?.trim() && (
            <a
              href={contacts.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${contacts.instagramLabel || 'Instagram'} ${storeName}`}
              title={`${contacts.instagramLabel || 'Instagram'} ${storeName}`}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 border px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3 sm:text-sm ${btnRadius} ${
                isDark
                  ? 'border-white/15 bg-white/10 text-white hover:border-[var(--sf-highlight)]'
                  : 'border-[#132B45]/18 bg-white/90 text-[#132B45] hover:border-[var(--sf-btn)] hover:text-[var(--sf-btn)]'
              }`}
            >
              <Instagram className="h-4 w-4 shrink-0" strokeWidth={iconStroke} aria-hidden="true" />
              <span className="hidden sm:inline">
                {contacts.instagramLabel || 'Instagram'}
              </span>
            </a>
          )}

          {contacts.tiktokActive && contacts.tiktokUrl?.trim() && (
            <a
              href={contacts.tiktokUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${contacts.tiktokLabel || 'TikTok'} ${storeName}`}
              className={`hidden min-h-[40px] shrink-0 items-center gap-1.5 border px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors lg:inline-flex ${btnRadius} ${
                isDark
                  ? 'border-white/15 bg-white/10 text-white hover:border-[var(--sf-highlight)]'
                  : 'border-[#132B45]/18 bg-white/90 text-[#132B45] hover:border-[var(--sf-btn)] hover:text-[var(--sf-btn)]'
              }`}
            >
              <Music2 className="h-4 w-4 shrink-0" strokeWidth={iconStroke} aria-hidden="true" />
              <span>{contacts.tiktokLabel || 'TikTok'}</span>
            </a>
          )}

          {contacts.otherSocialActive && contacts.otherSocialUrl?.trim() && (
            <a
              href={contacts.otherSocialUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${contacts.otherSocialLabel || 'Rede Social'} ${storeName}`}
              className={`hidden min-h-[40px] shrink-0 items-center gap-1.5 border px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors xl:inline-flex ${btnRadius} ${
                isDark
                  ? 'border-white/15 bg-white/10 text-white hover:border-[var(--sf-highlight)]'
                  : 'border-[#132B45]/18 bg-white/90 text-[#132B45] hover:border-[var(--sf-btn)] hover:text-[var(--sf-btn)]'
              }`}
            >
              <Globe className="h-4 w-4 shrink-0" strokeWidth={iconStroke} aria-hidden="true" />
              <span>{contacts.otherSocialLabel || 'Canal'}</span>
            </a>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Abrir carrinho com ${totalItems} ${totalItems === 1 ? 'peça' : 'peças'}`}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 bg-[var(--sf-primary)] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-opacity hover:opacity-90 sm:px-4 sm:text-sm cursor-pointer ${btnRadius}`}
          >
            <ShoppingBag className="h-4 w-4 shrink-0" strokeWidth={iconStroke} aria-hidden="true" />
            <span>Carrinho</span>
            <span className="tabular-nums rounded bg-[var(--sf-highlight)] px-1.5 py-0.5 text-xs font-bold text-white">
              {totalItems}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
