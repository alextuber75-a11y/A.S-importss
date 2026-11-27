import { Category, Product } from '../types/store';

/**
 * ============================================================================
 * CONFIGURAÇÕES DA LOJA A.S IMPORTS
 * ============================================================================
 * Altere abaixo o número do WhatsApp, a Logo ou a Foto de Capa quando desejar.
 */
export const STORE_CONFIG = {
  storeName: 'A.S IMPORTS',
  /** Número do WhatsApp com DDI + DDD (sem espaços ou traços) */
  whatsappNumber: '5515996669642',
  /** Número formatado para exibição ao cliente */
  whatsappDisplay: '(15) 99666-9642',
  /** Link oficial do Instagram */
  instagramUrl: 'https://www.instagram.com/a.s_imports23?utm_source=qr&jplx=dGJ1a3J5Mml6enhn',
  /** Link oficial do Facebook */
  facebookUrl: 'https://www.facebook.com/share/1BZ5PNTwB6/',
  /**
   * <!-- COLOQUE SUA LOGO AQUI -->
   * Para usar uma imagem PNG ou SVG da sua logo, cole o caminho ou URL abaixo
   * (ex: "/logo-as-imports.png"). Enquanto estiver vazio, o site exibe a marca estilizada.
   */
  logoImageUrl: '/assets/aistudio/image_37e55b47.png',
  /**
   * <!-- SUBSTITUA PELA SUA FOTO DE CAPA AQUI -->
   * Cole o caminho ou URL da sua foto de capa principal (formato paisagem 16:9).
   * Exemplo: "/capa-as-imports.jpg" ou uma URL de imagem hospedada.
   */
  heroCoverImageUrl: '/assets/aistudio/WhatsApp_Image_2026-11-18_at_23.03.44_44891378.jpeg',
};

/**
 * Categoria exibida na barra de filtros da vitrine
 */
export const CATEGORIES: Category[] = ['Meias'];

/**
 * Cores e marcas padrão para as meias da vitrine
 */
export const SOCK_COLORS: string[] = ['Preto', 'Branco', 'Cinza'];
export const SOCK_KIT_COLORS: string[] = ['Preto', 'Branco', 'Cinza', 'Todos'];

export const SOCK_BRANDS: string[] = [
  'Nike',
  'Adidas',
  'New Balance',
  'Vans',
  'Puma',
  'Mizuno',
  'Alo',
  'On',
  'Olympikus',
  'Liso',
];

/**
 * ============================================================================
 * CATÁLOGO DE PRODUTOS (COMO ADICIONAR OU EDITAR NOVOS PRODUTOS)
 * ============================================================================
 * Para adicionar um novo produto:
 * 1. Copie um bloco { ... } abaixo e cole no final da lista.
 * 2. Altere "id" para um identificador único (ex: "prod-09").
 * 3. Defina "name", "category" ('Meias'), "price" (preço atual), "oldPrice" (opcional),
 *    "badge" ('LANÇAMENTO' | 'NOVIDADE' | 'EXCLUSIVO'), "sizes" e "imageUrl".
 */
/**
 * Fotos reais das meias Nike por cor
 */
export const NIKE_SOCK_IMAGES: Record<string, string> = {
  Preto: '/assets/aistudio/meia_prata_bbb7c830.jpeg',
  Branco: '/assets/aistudio/meia_branca_8793b179.jpeg',
  Cinza: '/assets/aistudio/meia_cinza_6e4ec41a.jpeg',
};

/**
 * Fotos reais das meias Vans por cor
 */
export const VANS_SOCK_IMAGES: Record<string, string> = {
  Preto: '/assets/aistudio/vandspreta_d87c6663.jpeg',
  Branco: '/assets/aistudio/vans_branca_d87781a6.jpeg',
  Cinza: '/assets/aistudio/vans_cinza_65b6cb7e.jpeg',
};

/**
 * Fotos reais das meias Adidas por cor
 */
export const ADIDAS_SOCK_IMAGES: Record<string, string> = {
  Preto: '/assets/aistudio/WhatsApp_Image_2026-11-19_at_18.11.28_4a9c9df6.jpeg',
  Branco: '/assets/aistudio/adidas_a4124564.jpeg',
  Cinza: '/assets/aistudio/s_7a30668b.jpeg',
};

/**
 * Fotos reais das meias Alo por cor
 */
export const ALO_SOCK_IMAGES: Record<string, string> = {
  Preto: '/assets/aistudio/sa_62e8f24d.jpeg',
  Branco: '/assets/aistudio/das_4eb4046f.jpeg',
  Cinza: '/assets/aistudio/ba_7b0052b6.jpeg',
};

/**
 * Fotos reais das meias Mizuno por cor
 */
export const MIZUNO_SOCK_IMAGES: Record<string, string> = {
  Preto: '/assets/aistudio/t_0a633775.jpeg',
  Branco: '/assets/aistudio/r_84c19619.jpeg',
  Cinza: '/assets/aistudio/e_8f9e8eb3.jpeg',
};

/**
 * Fotos reais das meias Puma por cor
 */
export const PUMA_SOCK_IMAGES: Record<string, string> = {
  Preto: '/assets/aistudio/u_5676b2c7.jpeg',
  Branco: '/assets/aistudio/g_04e5824b.jpeg',
  Cinza: '/assets/aistudio/y_96f2b29a.jpeg',
};

/**
 * Fotos reais das meias New Balance por cor
 */
export const NEW_BALANCE_SOCK_IMAGES: Record<string, string> = {
  Preto: '/assets/aistudio/hg_57bbf6db.jpeg',
  Branco: '/assets/aistudio/hf__73cd66bb.jpeg',
  Cinza: '/assets/aistudio/kj_53588ba2.jpeg',
};

/**
 * Fotos reais das meias On por cor
 */
export const ON_SOCK_IMAGES: Record<string, string> = {
  Preto: '/assets/aistudio/gs_cb55da3d.jpeg',
  Branco: '/assets/aistudio/ks_e0ce1771.jpeg',
  Cinza: '/assets/aistudio/ies_9ba934a9.jpeg',
};

/**
 * Fotos reais das meias Olympikus por cor
 */
export const OLYMPIKUS_SOCK_IMAGES: Record<string, string> = {
  Preto: '/assets/aistudio/WhatsApp_Image_2026-11-19_at_18.13.45_f05cd0b3.jpeg',
  Branco: '/assets/aistudio/ke_75e807d6.jpeg',
  Cinza: '/assets/aistudio/le_63edc1d4.jpeg',
};

/**
 * Fotos reais das meias Lisas (sem estampa) por cor
 */
export const LISO_SOCK_IMAGES: Record<string, string> = {
  Preto: '/assets/aistudio/ieas_81be65a1.jpeg',
  Branco: '/assets/aistudio/da_704e8145.jpeg',
  Cinza: '/assets/aistudio/liza_3945ee89.jpeg',
};

export const ALL_BRAND_COLOR_IMAGES: Record<string, Record<string, string>> = {
  Nike: NIKE_SOCK_IMAGES,
  Vans: VANS_SOCK_IMAGES,
  Adidas: ADIDAS_SOCK_IMAGES,
  Alo: ALO_SOCK_IMAGES,
  Mizuno: MIZUNO_SOCK_IMAGES,
  Puma: PUMA_SOCK_IMAGES,
  'New Balance': NEW_BALANCE_SOCK_IMAGES,
  On: ON_SOCK_IMAGES,
  Olympikus: OLYMPIKUS_SOCK_IMAGES,
  Liso: LISO_SOCK_IMAGES,
};

/**
 * Resolve a foto correta do produto considerando a Marca e a Cor selecionadas
 */
export function resolveProductImage(
  product: Product,
  color?: string,
  brand?: string
): string | undefined {
  if (brand && color && product.brandColorImages?.[brand]?.[color]) {
    return product.brandColorImages[brand][color];
  }
  return product.imageUrl;
}

/**
 * Retorna a lista exata de fotos (1, 3, 6 ou 12) de acordo com o kit, Marca e Cor escolhidas
 */
export function resolveProductGalleryImages(
  product: Product,
  color?: string,
  brand?: string
): string[] | undefined {
  const count = product.pairCount ?? 1;
  const brandMap = brand ? product.brandColorImages?.[brand] : undefined;
  if (!brandMap) return undefined;

  if (color === 'Todos') {
    const baseColors = ['Preto', 'Branco', 'Cinza'].filter((c) => Boolean(brandMap[c]));
    if (baseColors.length === 0) return undefined;

    if (count === 12 && baseColors.length === 3) {
      return [
        ...Array<string>(4).fill(brandMap[baseColors[0]]),
        ...Array<string>(4).fill(brandMap[baseColors[1]]),
        ...Array<string>(4).fill(brandMap[baseColors[2]]),
      ];
    }

    return Array.from({ length: count }, (_, idx) => {
      const c = baseColors[idx % baseColors.length];
      return brandMap[c];
    });
  }

  if (color && brandMap[color]) {
    return Array<string>(count).fill(brandMap[color]);
  }

  return undefined;
}

export const PRODUCTS: Product[] = [
  {
    id: 'prod-01',
    name: 'Meia Cano Alto',
    category: 'Meias',
    price: 14.9,
    priceNote: 'referente ao par',
    pairCount: 1,
    sizes: ['36-44'],
    colors: SOCK_COLORS,
    brands: SOCK_BRANDS,
    description: 'Meia cano alto.',
    imageUrl: '',
    brandColorImages: ALL_BRAND_COLOR_IMAGES,
    artworkVariant: 'sock-black-ribbed',
  },
  {
    id: 'prod-02',
    name: 'Kit 3 Pares de Meia Cano Alto',
    category: 'Meias',
    price: 34.9,
    priceNote: 'R$ 11,63 por par',
    pairCount: 3,
    sizes: ['36-44'],
    colors: SOCK_KIT_COLORS,
    brands: SOCK_BRANDS,
    description: 'Kit 3 pares de meia cano alto.',
    imageUrl: '',
    brandColorImages: ALL_BRAND_COLOR_IMAGES,
    artworkVariant: 'sock-kit-trio',
  },
  {
    id: 'prod-03',
    name: 'Kit 6 Pares de Meia Cano Alto',
    category: 'Meias',
    price: 59.9,
    priceNote: 'R$ 9,98 por par',
    pairCount: 6,
    sizes: ['36-44'],
    colors: SOCK_KIT_COLORS,
    brands: SOCK_BRANDS,
    description: 'Kit 6 pares de meia cano alto.',
    imageUrl: '',
    brandColorImages: ALL_BRAND_COLOR_IMAGES,
    artworkVariant: 'sock-offwhite-stripe',
  },
  {
    id: 'prod-04',
    name: 'Kit 12 Pares de Meia Cano Alto',
    category: 'Meias',
    price: 99.9,
    priceNote: 'R$ 8,33 por par',
    pairCount: 12,
    sizes: ['36-44'],
    colors: SOCK_KIT_COLORS,
    brands: SOCK_BRANDS,
    description: 'Kit 12 pares de meia cano alto.',
    imageUrl: '',
    brandColorImages: ALL_BRAND_COLOR_IMAGES,
    artworkVariant: 'sock-premium-pack',
  },
];
