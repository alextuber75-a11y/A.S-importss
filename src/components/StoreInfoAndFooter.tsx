import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  Clock,
  CreditCard,
  Facebook,
  Globe,
  Instagram,
  Mail,
  MapPin,
  Music2,
  Phone,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { PublicStorefrontDoc } from '../types/erp';
import { buildWhatsAppSupportUrl } from '../utils/formatters';

export function StoreInfoSection({
  storefront,
}: {
  storefront: PublicStorefrontDoc;
}) {
  const { texts, contacts, appearance } = storefront;
  const isDark = appearance.themeMode === 'escuro';
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    texts.faqItems?.[0]?.id ?? null
  );
  const cardRadius =
    appearance.borderRadiusScale === 'quadrado'
      ? 'rounded-none'
      : appearance.borderRadiusScale === 'arredondado' ||
          appearance.cardStyle === 'arredondado'
        ? 'rounded-2xl'
        : 'rounded-xl';
  const iconStroke =
    appearance.iconStyle === 'minimal'
      ? 1.5
      : appearance.iconStyle === 'destacado'
        ? 2.4
        : 2;

  return (
    <section
      id="sobre"
      className={`border-t py-14 sm:py-16 ${
        isDark
          ? 'border-white/10 bg-[#0E1728] text-white'
          : 'border-[#132B45]/12 bg-[var(--sf-secondary)] text-[#132B45]'
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {texts.commercialWarning?.trim() && (
          <div
            className={`mb-8 flex items-start gap-3 rounded-xl border p-4 text-xs sm:text-sm ${
              isDark
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                : 'border-amber-600/25 bg-amber-50 text-amber-950'
            }`}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <p className="font-medium">{texts.commercialWarning}</p>
          </div>
        )}

        <div className="grid gap-8 md:grid-cols-3 md:gap-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--sf-btn)]">
              {texts.slogan}
            </p>
            <h2 className="font-display mt-1.5 text-2xl font-bold tracking-tight">
              {texts.commercialName}
            </h2>
            <p
              className={`mt-3 text-sm leading-relaxed ${
                isDark ? 'text-slate-300' : 'text-[#3D556E]'
              }`}
            >
              {texts.companyDescription}
            </p>
          </div>

          <div
            className={`border-t pt-6 md:border-l md:border-t-0 md:pl-8 md:pt-0 ${
              isDark ? 'border-white/10' : 'border-[#132B45]/10'
            }`}
          >
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[var(--sf-btn)]" />
              <h3 className="font-display text-base font-bold">
                Pagamento &amp; Atendimento
              </h3>
            </div>
            <p
              className={`mt-2 text-sm leading-relaxed ${
                isDark ? 'text-slate-300' : 'text-[#3D556E]'
              }`}
            >
              {texts.paymentInfo}
            </p>
            {contacts.businessHoursActive && contacts.businessHours && (
              <p
                className={`mt-3 flex items-center gap-1.5 text-xs font-semibold ${
                  isDark ? 'text-slate-300' : 'text-[#223C56]'
                }`}
              >
                <Clock className="h-3.5 w-3.5 text-[var(--sf-btn)]" />
                <span>{contacts.businessHours}</span>
              </p>
            )}
          </div>

          <div
            className={`border-t pt-6 md:border-l md:border-t-0 md:pl-8 md:pt-0 ${
              isDark ? 'border-white/10' : 'border-[#132B45]/10'
            }`}
          >
            <h3 className="font-display text-base font-bold">
              Entrega &amp; Retirada
            </h3>
            <p
              className={`mt-2 text-sm leading-relaxed ${
                isDark ? 'text-slate-300' : 'text-[#3D556E]'
              }`}
            >
              {texts.deliveryInfo}
            </p>
            <div className="mt-3 space-y-1 text-xs font-semibold">
              {contacts.whatsappActive && contacts.whatsappDisplay && (
                <p>WhatsApp: {contacts.whatsappDisplay}</p>
              )}
              {contacts.addressActive && contacts.address && (
                <p className="flex items-center gap-1.5 opacity-90">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--sf-btn)]" />
                  <span>{contacts.address}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        {(texts.exchangePolicy?.trim() || texts.privacyPolicy?.trim()) && (
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {texts.exchangePolicy?.trim() && (
              <div
                className={`${cardRadius} border p-4 ${
                  isDark
                    ? 'border-white/10 bg-white/5'
                    : 'border-[#132B45]/10 bg-white/75'
                }`}
              >
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--sf-btn)]">
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={iconStroke} />
                  Política de Trocas e Devoluções
                </p>
                <p
                  className={`mt-2 text-xs leading-relaxed sm:text-sm ${
                    isDark ? 'text-slate-300' : 'text-[#3D556E]'
                  }`}
                >
                  {texts.exchangePolicy}
                </p>
              </div>
            )}

            {texts.privacyPolicy?.trim() && (
              <div
                className={`${cardRadius} border p-4 ${
                  isDark
                    ? 'border-white/10 bg-white/5'
                    : 'border-[#132B45]/10 bg-white/75'
                }`}
              >
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--sf-btn)]">
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={iconStroke} />
                  Política de Privacidade
                </p>
                <p
                  className={`mt-2 text-xs leading-relaxed sm:text-sm ${
                    isDark ? 'text-slate-300' : 'text-[#3D556E]'
                  }`}
                >
                  {texts.privacyPolicy}
                </p>
              </div>
            )}
          </div>
        )}

        {texts.faqItems && texts.faqItems.length > 0 && (
          <div className="mt-10">
            <h3 className="font-display text-lg font-bold">
              Perguntas Frequentes
            </h3>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {texts.faqItems.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className={`overflow-hidden ${cardRadius} border ${
                      isDark
                        ? 'border-white/10 bg-white/5'
                        : 'border-[#132B45]/10 bg-white/85'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-bold sm:text-sm cursor-pointer"
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div
                        className={`border-t px-4 py-3 text-xs leading-relaxed ${
                          isDark
                            ? 'border-white/10 text-slate-300'
                            : 'border-[#132B45]/10 text-[#3D556E]'
                        }`}
                      >
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function Footer({ storefront }: { storefront: PublicStorefrontDoc }) {
  const { texts, contacts, home, appearance } = storefront;
  const storeName = texts.commercialName || 'A.S IMPORTS';
  const supportUrl = buildWhatsAppSupportUrl({
    storeName,
    whatsappNumber: contacts.whatsappNumber,
    defaultMessage: contacts.whatsappDefaultMessage,
  });

  const btnRadius =
    appearance.buttonStyle === 'quadrado' ||
    appearance.borderRadiusScale === 'quadrado'
      ? 'rounded-none'
      : appearance.buttonStyle === 'pilula' ||
          appearance.borderRadiusScale === 'arredondado'
        ? 'rounded-full'
        : 'rounded-md';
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

  const footerMenuLinks = (home.menuItems ?? [])
    .filter((m) => {
      if (
        !m.visible ||
        (m.location !== 'footer' && m.location !== 'ambos') ||
        !m.label.trim() ||
        !m.href.trim()
      ) {
        return false;
      }
      const mappedKind = anchorToKind[m.href.trim().toLowerCase()];
      if (
        mappedKind &&
        !visibleKinds.has(mappedKind as (typeof home.sections)[number]['kind'])
      ) {
        return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => a.order - b.order);

  return (
    <footer
      id="contato"
      className="border-t border-white/10 bg-[var(--sf-primary)] py-9 text-sm text-slate-200"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <span className="font-display text-base font-bold tracking-tight text-white">
              {storeName}
            </span>
            {texts.footerText?.trim() && (
              <p className="mt-1 text-xs text-slate-300">{texts.footerText}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
            {contacts.whatsappActive && contacts.whatsappDisplay && (
              <a
                href={supportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-white transition-colors hover:text-[var(--sf-highlight)]"
              >
                WhatsApp: {contacts.whatsappDisplay}
              </a>
            )}
            {contacts.phoneActive && contacts.phone && (
              <span className="inline-flex items-center gap-1 text-slate-200">
                <Phone className="h-3.5 w-3.5" strokeWidth={iconStroke} />
                {contacts.phone}
              </span>
            )}
            {contacts.emailActive && contacts.email && (
              <a
                href={`mailto:${contacts.email}`}
                className="inline-flex items-center gap-1 text-slate-200 hover:text-white"
              >
                <Mail className="h-3.5 w-3.5" strokeWidth={iconStroke} />
                {contacts.email}
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {contacts.instagramActive && contacts.instagramUrl && (
              <a
                href={contacts.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1 ${btnRadius} border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white hover:border-[var(--sf-highlight)]`}
              >
                <Instagram className="h-3.5 w-3.5" strokeWidth={iconStroke} />
                {contacts.instagramLabel || 'Instagram'}
              </a>
            )}
            {contacts.facebookActive && contacts.facebookUrl && (
              <a
                href={contacts.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1 ${btnRadius} border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white hover:border-[var(--sf-highlight)]`}
              >
                <Facebook className="h-3.5 w-3.5" strokeWidth={iconStroke} />
                {contacts.facebookLabel || 'Facebook'}
              </a>
            )}
            {contacts.tiktokActive && contacts.tiktokUrl && (
              <a
                href={contacts.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1 ${btnRadius} border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white hover:border-[var(--sf-highlight)]`}
              >
                <Music2 className="h-3.5 w-3.5" strokeWidth={iconStroke} />
                {contacts.tiktokLabel || 'TikTok'}
              </a>
            )}
            {contacts.otherSocialActive && contacts.otherSocialUrl && (
              <a
                href={contacts.otherSocialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1 ${btnRadius} border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-white hover:border-[var(--sf-highlight)]`}
              >
                <Globe className="h-3.5 w-3.5" strokeWidth={iconStroke} />
                {contacts.otherSocialLabel || 'Canal'}
              </a>
            )}
            <span className="text-xs text-slate-300">
              © {new Date().getFullYear()} {storeName}
            </span>
          </div>
        </div>

        {footerMenuLinks.length > 0 && (
          <nav
            aria-label="Links do rodapé"
            className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-xs text-slate-300"
          >
            {footerMenuLinks.map((link) => (
              <a
                key={link.id}
                href={link.href}
                target={link.openInNewTab || link.href.startsWith('http') ? '_blank' : undefined}
                rel={
                  link.openInNewTab || link.href.startsWith('http')
                    ? 'noopener noreferrer'
                    : undefined
                }
                className="transition-colors hover:text-[var(--sf-highlight)]"
              >
                {link.label}
              </a>
            ))}
          </nav>
        )}
      </div>
    </footer>
  );
}
