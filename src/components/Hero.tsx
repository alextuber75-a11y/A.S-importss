import { useEffect, useState } from 'react';
import { ArrowDownRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { PublicBannerSanitized, PublicStorefrontDoc } from '../types/erp';
import { StoreImage } from './StudioArtwork';

interface HeroProps {
  storefront: PublicStorefrontDoc;
}

export function Hero({ storefront }: HeroProps) {
  const { home, appearance, contacts, banners } = storefront;
  const [slideIdx, setSlideIdx] = useState(0);
  const isDark = appearance.themeMode === 'escuro';
  const btnRadius =
    appearance.buttonStyle === 'quadrado' ||
    appearance.borderRadiusScale === 'quadrado'
      ? 'rounded-none'
      : appearance.buttonStyle === 'pilula' ||
          appearance.borderRadiusScale === 'arredondado'
        ? 'rounded-full'
        : 'rounded-lg';
  const frameRadius =
    appearance.borderRadiusScale === 'quadrado'
      ? 'rounded-none'
      : appearance.borderRadiusScale === 'arredondado'
        ? 'rounded-3xl'
        : 'rounded-2xl';
  const iconStroke =
    appearance.iconStyle === 'minimal'
      ? 1.5
      : appearance.iconStyle === 'destacado'
        ? 2.4
        : 2;

  const selectedBanner = home.primaryBannerId
    ? banners.find((b) => b.id === home.primaryBannerId)
    : undefined;
  const primaryBanner =
    selectedBanner ?? banners.find((b) => b.isPrimary) ?? banners[0];

  const useBannerOverDefaultHero =
    Boolean(selectedBanner && home.primaryBannerId !== 'banner_principal');

  const targetBanner = useBannerOverDefaultHero ? selectedBanner : primaryBanner;
  const heroImg = useBannerOverDefaultHero
    ? selectedBanner?.desktopImage || home.heroImage?.trim() || ''
    : home.heroImage?.trim() || primaryBanner?.desktopImage || '';
  const heroMobileImg =
    useBannerOverDefaultHero &&
    targetBanner?.mobileImage &&
    targetBanner.mobileImage !== targetBanner.desktopImage
      ? targetBanner.mobileImage
      : !home.heroImage?.trim() &&
          targetBanner?.mobileImage &&
          targetBanner.mobileImage !== targetBanner.desktopImage
        ? targetBanner.mobileImage
        : '';

  const ctaHref =
    (useBannerOverDefaultHero && selectedBanner?.buttonLink?.trim()) ||
    home.ctaLink?.trim() ||
    '#vitrine';
  const ctaLabel =
    (useBannerOverDefaultHero && selectedBanner?.buttonText?.trim()) ||
    home.ctaText ||
    'Ver Coleção';

  const carouselSlides = [
    {
      id: 'hero_main',
      title: home.heroTitle,
      subtitle: home.heroSubtitle,
      description: home.heroPresentationText,
      desktopImage: heroImg,
      mobileImage: heroMobileImg,
      buttonText: ctaLabel,
      buttonLink: ctaHref,
    },
    ...banners
      .filter(
        (b) =>
          b.id !== selectedBanner?.id &&
          (b.desktopImage || b.mobileImage || b.title)
      )
      .map((b) => ({
        id: b.id,
        title: b.title,
        subtitle: b.subtitle ? 'Campanha em Destaque' : home.heroSubtitle,
        description: b.subtitle || home.heroPresentationText,
        desktopImage: b.desktopImage || heroImg,
        mobileImage: b.mobileImage || '',
        buttonText: b.buttonText || ctaLabel,
        buttonLink: b.buttonLink || ctaHref,
      })),
  ];

  useEffect(() => {
    setSlideIdx(0);
  }, [appearance.bannerLayout, carouselSlides.length]);

  useEffect(() => {
    if (appearance.bannerLayout !== 'carrossel' || carouselSlides.length <= 1) {
      return;
    }
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % carouselSlides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [appearance.bannerLayout, carouselSlides.length]);

  const activeSlide =
    appearance.bannerLayout === 'carrossel'
      ? carouselSlides[slideIdx % carouselSlides.length]
      : carouselSlides[0];
  const isExternalCta = activeSlide.buttonLink.startsWith('http');

  if (appearance.bannerLayout === 'split') {
    return (
      <section
        id="topo"
        className={`relative w-full overflow-hidden border-b ${
          isDark
            ? 'border-white/10 bg-[#0B1220] text-white'
            : 'border-[#132B45]/12 bg-[var(--sf-bg)] text-[#132B45]'
        }`}
      >
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-14">
          <div>
            {home.heroSubtitle && (
              <p className="text-xs font-bold uppercase tracking-widest text-[var(--sf-btn)]">
                {home.heroSubtitle}
              </p>
            )}
            <h1 className="font-display mt-2 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              {home.heroTitle}
            </h1>
            <p
              className={`mt-4 max-w-lg text-sm font-medium leading-relaxed sm:text-base ${
                isDark ? 'text-slate-300' : 'text-[#223C56]'
              }`}
            >
              {home.heroPresentationText}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <a
                href={ctaHref}
                target={ctaHref.startsWith('http') ? '_blank' : undefined}
                rel={ctaHref.startsWith('http') ? 'noopener noreferrer' : undefined}
                className={`inline-flex min-h-[46px] items-center gap-2 bg-[var(--sf-primary)] px-6 py-3 text-sm font-bold text-white whitespace-nowrap shadow-sm transition-transform duration-150 hover:opacity-90 active:scale-[0.98] ${btnRadius}`}
              >
                <span>{ctaLabel}</span>
                <ArrowDownRight
                  className="h-4 w-4 shrink-0"
                  strokeWidth={iconStroke}
                  aria-hidden="true"
                />
              </a>
              {contacts.whatsappActive && contacts.whatsappDisplay && (
                <span
                  className={`text-xs font-semibold ${
                    isDark ? 'text-slate-300' : 'text-[#334E68]'
                  }`}
                >
                  Atendimento direto · {contacts.whatsappDisplay}
                </span>
              )}
            </div>
          </div>

          <div
            className={`aspect-[16/10] w-full overflow-hidden ${frameRadius} border border-black/10 shadow-md`}
          >
            {heroMobileImg && (
              <StoreImage
                src={heroMobileImg}
                alt={home.heroTitle}
                variant="hero"
                className="object-cover sm:hidden"
              />
            )}
            <StoreImage
              src={heroImg}
              alt={home.heroTitle}
              variant="hero"
              className={`object-cover ${heroMobileImg ? 'hidden sm:block' : ''}`}
            />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="topo"
      className={`relative w-full overflow-hidden border-b ${
        isDark
          ? 'border-white/10 bg-[#0B1220] text-white'
          : 'border-[#132B45]/12 bg-[var(--sf-bg)] text-[#132B45]'
      }`}
    >
      <div className="relative min-h-[430px] w-full sm:min-h-[490px] lg:min-h-[530px]">
        <div className="absolute inset-0">
          {activeSlide.mobileImage && (
            <StoreImage
              src={activeSlide.mobileImage}
              alt={activeSlide.title}
              variant="hero"
              className="object-cover object-center sm:hidden"
            />
          )}
          <StoreImage
            src={activeSlide.desktopImage}
            alt={activeSlide.title}
            variant="hero"
            className={`object-cover object-[72%_center] sm:object-center ${
              activeSlide.mobileImage ? 'hidden sm:block' : ''
            }`}
          />
        </div>

        <div
          aria-hidden="true"
          className={
            isDark
              ? 'absolute inset-0 bg-gradient-to-t from-[#0B1220]/95 via-[#0B1220]/80 to-[#0B1220]/25 sm:bg-gradient-to-r sm:from-[#0B1220]/95 sm:via-[#0B1220]/80 sm:to-transparent'
              : 'absolute inset-0 bg-gradient-to-t from-[var(--sf-bg)]/95 via-[var(--sf-bg)]/82 to-[var(--sf-bg)]/20 sm:bg-gradient-to-r sm:from-[var(--sf-bg)]/95 sm:via-[var(--sf-bg)]/80 sm:to-transparent'
          }
        />

        <div className="relative z-10 mx-auto flex min-h-[430px] max-w-7xl flex-col justify-end px-4 py-12 sm:min-h-[490px] sm:justify-center sm:px-6 lg:min-h-[530px] lg:px-8">
          <div className="max-w-xl">
            {activeSlide.subtitle && (
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-[var(--sf-btn)]">
                {activeSlide.subtitle}
              </p>
            )}
            <h1 className="font-display text-3xl font-extrabold leading-[1.06] tracking-tight sm:text-5xl">
              {activeSlide.title}
            </h1>

            <p
              className={`mt-4 max-w-md text-sm font-medium leading-relaxed sm:text-base ${
                isDark ? 'text-slate-200' : 'text-[#223C56]'
              }`}
            >
              {activeSlide.description}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <a
                href={activeSlide.buttonLink}
                target={isExternalCta ? '_blank' : undefined}
                rel={isExternalCta ? 'noopener noreferrer' : undefined}
                className={`inline-flex min-h-[46px] items-center gap-2 bg-[var(--sf-primary)] px-6 py-3 text-sm font-bold text-white whitespace-nowrap shadow-sm transition-transform duration-150 hover:opacity-90 active:scale-[0.98] ${btnRadius}`}
              >
                <span>{activeSlide.buttonText}</span>
                <ArrowDownRight
                  className="h-4 w-4 shrink-0"
                  strokeWidth={iconStroke}
                  aria-hidden="true"
                />
              </a>

              {contacts.whatsappActive && contacts.whatsappDisplay && (
                <span
                  className={`text-xs font-semibold ${
                    isDark ? 'text-slate-300' : 'text-[#334E68]'
                  }`}
                >
                  Atendimento direto · {contacts.whatsappDisplay}
                </span>
              )}
            </div>
          </div>
        </div>

        {appearance.bannerLayout === 'carrossel' && carouselSlides.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Slide anterior"
              onClick={() =>
                setSlideIdx(
                  (slideIdx - 1 + carouselSlides.length) % carouselSlides.length
                )
              }
              className="absolute left-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/70 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={iconStroke} />
            </button>
            <button
              type="button"
              aria-label="Próximo slide"
              onClick={() =>
                setSlideIdx((slideIdx + 1) % carouselSlides.length)
              }
              className="absolute right-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/70 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={iconStroke} />
            </button>
            <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 gap-1.5">
              {carouselSlides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Ir para slide ${idx + 1}`}
                  onClick={() => setSlideIdx(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === slideIdx % carouselSlides.length
                      ? 'w-6 bg-[var(--sf-primary)]'
                      : 'w-2 bg-[var(--sf-primary)]/35'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export function PromotionalBannersSection({
  banners,
  appearance,
}: {
  banners: PublicBannerSanitized[];
  appearance: PublicStorefrontDoc['appearance'];
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [failedBannerImgs, setFailedBannerImgs] = useState<Record<string, boolean>>({});
  const promoBanners = banners;

  useEffect(() => {
    if (promoBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % promoBanners.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [promoBanners.length]);

  if (promoBanners.length === 0) return null;

  const safeIdx = activeIdx % promoBanners.length;
  const current = promoBanners[safeIdx];
  const btnRadius =
    appearance.buttonStyle === 'quadrado' ||
    appearance.borderRadiusScale === 'quadrado'
      ? 'rounded-none'
      : appearance.buttonStyle === 'pilula' ||
          appearance.borderRadiusScale === 'arredondado'
        ? 'rounded-full'
        : 'rounded-lg';
  const frameRadius =
    appearance.borderRadiusScale === 'quadrado'
      ? 'rounded-none'
      : appearance.borderRadiusScale === 'arredondado'
        ? 'rounded-3xl'
        : 'rounded-2xl';
  const iconStroke =
    appearance.iconStyle === 'minimal'
      ? 1.5
      : appearance.iconStyle === 'destacado'
        ? 2.4
        : 2;

  const mobileSrc = current.mobileImage;
  const desktopSrc = current.desktopImage || current.mobileImage;
  const showMobileImg = Boolean(mobileSrc && !failedBannerImgs[`m:${current.id}:${mobileSrc}`]);
  const showDesktopImg = Boolean(desktopSrc && !failedBannerImgs[`d:${current.id}:${desktopSrc}`]);

  return (
    <section className="mx-auto max-w-7xl px-3.5 pt-8 sm:px-6 lg:px-8">
      <div
        className={`relative overflow-hidden ${frameRadius} border border-black/10 bg-[#132B45] text-white shadow-sm`}
      >
        <div className="relative aspect-[16/8] min-h-[210px] w-full sm:aspect-[21/7]">
          {showMobileImg && (
            <img
              src={mobileSrc}
              alt={current.title}
              referrerPolicy="no-referrer"
              onError={() =>
                setFailedBannerImgs((prev) => ({ ...prev, [`m:${current.id}:${mobileSrc}`]: true }))
              }
              className="h-full w-full object-cover sm:hidden"
            />
          )}
          {showDesktopImg && (
            <img
              src={desktopSrc}
              alt={current.title}
              referrerPolicy="no-referrer"
              onError={() =>
                setFailedBannerImgs((prev) => ({ ...prev, [`d:${current.id}:${desktopSrc}`]: true }))
              }
              className={`h-full w-full object-cover ${
                showMobileImg ? 'hidden sm:block' : 'block'
              }`}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-center px-6 py-6 sm:px-10">
            <div className="max-w-lg">
              <h2 className="font-display text-xl font-extrabold tracking-tight text-white sm:text-3xl">
                {current.title}
              </h2>
              {current.subtitle && (
                <p className="mt-2 line-clamp-2 text-xs text-slate-200 sm:text-sm">
                  {current.subtitle}
                </p>
              )}
              {current.buttonText && (
                <a
                  href={current.buttonLink || '#vitrine'}
                  target={
                    current.buttonLink?.startsWith('http') ? '_blank' : undefined
                  }
                  rel={
                    current.buttonLink?.startsWith('http')
                      ? 'noopener noreferrer'
                      : undefined
                  }
                  className={`mt-4 inline-flex min-h-[40px] items-center gap-2 bg-[var(--sf-btn)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 sm:text-sm ${btnRadius}`}
                >
                  {current.buttonText}
                </a>
              )}
            </div>
          </div>

          {promoBanners.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Banner anterior"
                onClick={() =>
                  setActiveIdx(
                    (safeIdx - 1 + promoBanners.length) % promoBanners.length
                  )
                }
                className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={iconStroke} />
              </button>
              <button
                type="button"
                aria-label="Próximo banner"
                onClick={() =>
                  setActiveIdx((safeIdx + 1) % promoBanners.length)
                }
                className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/75 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={iconStroke} />
              </button>
              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
                {promoBanners.map((b, i) => (
                  <button
                    key={b.id}
                    type="button"
                    aria-label={`Ir para banner ${i + 1}`}
                    onClick={() => setActiveIdx(i)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      i === safeIdx ? 'w-6 bg-white' : 'w-2 bg-white/50'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
