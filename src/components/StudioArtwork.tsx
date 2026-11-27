import { useEffect, useState } from 'react';
import { ArtworkVariant } from '../types/store';

interface StoreImageProps {
  src?: string;
  gallerySrcs?: string[];
  pairCount?: number;
  alt: string;
  variant: ArtworkVariant | 'hero';
  selectedColor?: string;
  objectFit?: 'cover' | 'contain';
  className?: string;
}

/**
 * Componente de imagem resiliente (Zero-Broken-Image):
 * - Quando `gallerySrcs` tem 1, 3, 6 ou 12 fotos reais, organiza em grade exata (1, 3, 6 ou 12).
 * - Quando `src` é preenchido, exibe a foto única.
 * - Caso contrário, renderiza a composição vetorial de estúdio correspondente ao `pairCount` e cor.
 */
export function StoreImage({
  src,
  gallerySrcs,
  pairCount = 1,
  alt,
  variant,
  selectedColor,
  objectFit = 'cover',
  className = '',
}: StoreImageProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src, gallerySrcs]);

  if (gallerySrcs && gallerySrcs.length > 0 && !hasError) {
    if (gallerySrcs.length === 1) {
      return (
        <img
          key={gallerySrcs[0]}
          src={gallerySrcs[0]}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className={`h-full w-full ${
            objectFit === 'contain' ? 'bg-white object-contain p-2' : 'object-cover'
          } ${className}`}
        />
      );
    }

    const gridLayoutClass =
      gallerySrcs.length >= 12
        ? 'grid-cols-4 grid-rows-3 gap-0.5 p-1.5'
        : gallerySrcs.length >= 6
          ? 'grid-cols-3 grid-rows-2 gap-1 p-1.5'
          : 'grid-cols-3 grid-rows-1 gap-1 p-2';

    return (
      <div
        className={`grid h-full w-full place-items-center bg-white ${gridLayoutClass} ${className}`}
      >
        {gallerySrcs.map((itemSrc, index) => (
          <img
            key={`${itemSrc}-${index}`}
            src={itemSrc}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setHasError(true)}
            className="h-full w-full min-h-0 min-w-0 object-contain"
          />
        ))}
      </div>
    );
  }

  if (src && src.trim().length > 0 && !hasError) {
    return (
      <img
        key={src}
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={`h-full w-full ${
          objectFit === 'contain' ? 'bg-white object-contain p-2' : 'object-cover'
        } ${className}`}
      />
    );
  }

  if (variant === 'hero') {
    return <HeroStudioBackdrop className={className} />;
  }

  return (
    <ProductStudioArtwork
      variant={variant}
      pairCount={pairCount}
      selectedColor={selectedColor}
      className={className}
    />
  );
}

/**
 * Composição visual urbana para a Capa Principal quando nenhuma foto externa é informada
 */
function HeroStudioBackdrop({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`relative h-full w-full overflow-hidden bg-[#DCE8F5] ${className}`}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 70% at 72% 40%, rgba(242,247,252,0.95) 0%, rgba(220,232,245,0.96) 65%, rgba(202,220,238,0.98) 100%)',
        }}
      />
    </div>
  );
}

/**
 * Desenho vetorial limpo de 1 meia em estilo estúdio
 */
function SingleSockSvg({
  mainColor,
  cuffColor,
  heelToeColor,
  stripeColor,
}: {
  mainColor: string;
  cuffColor: string;
  heelToeColor: string;
  stripeColor?: string;
}) {
  return (
    <svg viewBox="0 0 180 240" className="h-full w-full" fill="none" aria-hidden="true">
      <ellipse cx="94" cy="222" rx="46" ry="7" fill="#132B45" fillOpacity="0.14" />
      <path
        d="M52 24 L104 24 L104 148 C104 166 118 176 146 180 C162 182 170 194 164 206 C158 216 144 218 124 216 L68 206 C54 202 48 190 48 170 L48 28 C48 25.5 50 24 52 24 Z"
        fill={mainColor}
        stroke="#132B45"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <rect
        x="48"
        y="24"
        width="56"
        height="22"
        rx="3"
        fill={cuffColor}
        stroke="#132B45"
        strokeWidth="2"
      />
      <path
        d="M48 158 C68 158 78 170 74 194 C60 192 50 180 48 158 Z"
        fill={heelToeColor}
      />
      <path
        d="M138 179 C156 181 168 192 164 206 C158 216 144 218 132 216 C128 202 130 188 138 179 Z"
        fill={heelToeColor}
      />
      {stripeColor && (
        <>
          <rect x="49" y="56" width="54" height="5" fill={stripeColor} />
          <rect x="49" y="66" width="54" height="5" fill={stripeColor} />
        </>
      )}
    </svg>
  );
}

function getSockPalette(colorName?: string) {
  if (colorName === 'Branco') {
    return { main: '#F8FAFC', cuff: '#E2E8F0', heel: '#CBD5E1', stripe: '#132B45' };
  }
  if (colorName === 'Cinza') {
    return { main: '#94A3B8', cuff: '#64748B', heel: '#475569', stripe: '#F8FAFC' };
  }
  return { main: '#1E242D', cuff: '#14181F', heel: '#333C4A', stripe: '#E87A24' };
}

/**
 * Fallback vetorial quando a marca selecionada ainda não tem fotos reais cadastradas.
 * Respeita exatamente a quantidade (1, 3, 6 ou 12) e a cor selecionada (Preto, Branco, Cinza ou Todos).
 */
function ProductStudioArtwork({
  pairCount = 1,
  selectedColor,
  className = '',
}: {
  variant: ArtworkVariant;
  pairCount?: number;
  selectedColor?: string;
  className?: string;
}) {
  const colorSequence: string[] =
    selectedColor === 'Todos'
      ? pairCount === 12
        ? [
            'Preto', 'Preto', 'Preto', 'Preto',
            'Branco', 'Branco', 'Branco', 'Branco',
            'Cinza', 'Cinza', 'Cinza', 'Cinza',
          ]
        : Array.from({ length: pairCount }, (_, idx) =>
            ['Preto', 'Branco', 'Cinza'][idx % 3]
          )
      : Array<string>(pairCount).fill(selectedColor ?? 'Preto');

  const gridClass =
    pairCount >= 12
      ? 'grid-cols-4 grid-rows-3 gap-1 p-2'
      : pairCount >= 6
        ? 'grid-cols-3 grid-rows-2 gap-1.5 p-2.5'
        : pairCount >= 3
          ? 'grid-cols-3 grid-rows-1 gap-2 p-3'
          : 'grid-cols-1 grid-rows-1 p-3';

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-[#E9F1FA] ${className}`}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.85) 0%, rgba(225,236,248,0.95) 78%)',
        }}
      />

      <div className={`relative z-10 grid h-full w-full place-items-center ${gridClass}`}>
        {colorSequence.map((colorName, idx) => {
          const palette = getSockPalette(colorName);
          return (
            <div key={`${colorName}-${idx}`} className="h-full w-full min-h-0 min-w-0">
              <SingleSockSvg
                mainColor={palette.main}
                cuffColor={palette.cuff}
                heelToeColor={palette.heel}
                stripeColor={palette.stripe}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
