import {
  ALL_BRAND_COLOR_IMAGES,
  STORE_CONFIG,
} from './products';
import {
  HomeSectionConfig,
  MediaFolder,
  PublicBannerSanitized,
  PublicCategorySanitized,
  PublicStorefrontDoc,
  StorefrontAppearanceConfig,
  StorefrontBannerDoc,
  StorefrontCategoryDoc,
  StorefrontContactsConfig,
  StorefrontHomeConfig,
  StorefrontTextsConfig,
} from '../types/erp';

export const DEFAULT_HOME_SECTIONS: HomeSectionConfig[] = [
  {
    id: 'sec_hero',
    kind: 'hero',
    title: 'Destaque Principal',
    subtitle: 'Seção de abertura da vitrine',
    visible: true,
    order: 1,
  },
  {
    id: 'sec_banners',
    kind: 'banners',
    title: 'Banners Promocionais',
    subtitle: 'Campanhas e ofertas em destaque',
    visible: true,
    order: 2,
  },
  {
    id: 'sec_destaques',
    kind: 'destaques',
    title: 'Destaques da Vitrine',
    subtitle: 'Peças selecionadas com mais procura',
    visible: true,
    order: 3,
  },
  {
    id: 'sec_ofertas',
    kind: 'ofertas',
    title: 'Ofertas Especiais',
    subtitle: 'Preços promocionais por tempo limitado',
    visible: true,
    order: 4,
  },
  {
    id: 'sec_novidades',
    kind: 'novidades',
    title: 'Novidades',
    subtitle: 'Lançamentos e reposições recentes',
    visible: true,
    order: 5,
  },
  {
    id: 'sec_kits',
    kind: 'kits',
    title: 'Kits e Combos',
    subtitle: 'Mais economia por par nos pacotes fechados',
    visible: true,
    order: 6,
  },
  {
    id: 'sec_colecoes',
    kind: 'colecoes',
    title: 'Coleções Selecionadas',
    subtitle: 'Combinações e linhas exclusivas',
    visible: true,
    order: 7,
  },
  {
    id: 'sec_categorias',
    kind: 'categorias',
    title: 'Categorias',
    subtitle: 'Navegue por linha de produto',
    visible: true,
    order: 8,
  },
  {
    id: 'sec_catalogo',
    kind: 'catalogo',
    title: 'Catálogo Completo',
    subtitle: 'Busca e filtros completos',
    visible: true,
    order: 9,
  },
  {
    id: 'sec_sobre',
    kind: 'sobre',
    title: 'Sobre, Pagamento & Atendimento',
    subtitle: 'Informações comerciais, políticas e perguntas frequentes',
    visible: true,
    order: 10,
  },
];

export function getDefaultHomeConfig(): StorefrontHomeConfig {
  return {
    heroTitle: 'Estilo & Exclusividade na A.S IMPORTS',
    heroSubtitle: 'Streetwear & Importados com Padrão Premium',
    heroPresentationText:
      'Peças selecionadas com caimento impecável, acabamento premium e envio ágil. Monte sua sacola e finalize seu pedido direto no WhatsApp.',
    heroImage: STORE_CONFIG.heroCoverImageUrl,
    primaryBannerId: 'banner_principal',
    ctaText: 'Ver Coleção',
    ctaLink: '#vitrine',
    sections: DEFAULT_HOME_SECTIONS.map((s) => ({ ...s })),
    menuItems: [
      { id: 'menu_colecao', label: 'Coleção', href: '#vitrine', visible: true, order: 1, location: 'header' },
      { id: 'menu_destaques', label: 'Destaques', href: '#destaques', visible: true, order: 2, location: 'header' },
      { id: 'menu_ofertas', label: 'Ofertas', href: '#ofertas', visible: true, order: 3, location: 'header' },
      { id: 'menu_sobre', label: 'Sobre', href: '#sobre', visible: true, order: 4, location: 'header' },
      { id: 'menu_contato', label: 'Atendimento', href: '#contato', visible: true, order: 5, location: 'header' },
    ],
    collections: [],
  };
}

export function getDefaultTextsConfig(): StorefrontTextsConfig {
  return {
    commercialName: STORE_CONFIG.storeName,
    slogan: 'Estilo & Exclusividade em Streetwear e Importados',
    companyDescription:
      'Cada peça da A.S IMPORTS passa por seleção rigorosa de modelagem, gramatura e acabamento para entregar presença e durabilidade no dia a dia.',
    homeSectionEyebrow: 'Catálogo Atualizado',
    homeSectionTitle: 'Vitrine A.S IMPORTS',
    promoSectionTitle: 'Kits com Economia Progressiva',
    promoSectionText:
      'Monte seu kit de 3, 6 ou 12 pares com desconto progressivo e escolha suas marcas e cores favoritas.',
    deliveryInfo:
      'Nossa equipe confirma a disponibilidade imediata e combina a melhor forma de entrega ou retirada diretamente com você pelo WhatsApp.',
    paymentInfo:
      'Aceitamos Pix, dinheiro, cartão de débito e crédito. Pagamento combinado com segurança no atendimento.',
    exchangePolicy:
      'Trocas por defeito de fabricação ou erro de envio em até 7 dias corridos após o recebimento, com a peça sem uso e embalagem original.',
    privacyPolicy:
      'Seus dados de contato são utilizados exclusivamente para atendimento do pedido e entrega via WhatsApp, sem compartilhamento com terceiros.',
    footerText: 'A.S IMPORTS — Atendimento direto e peças selecionadas.',
    topNoticeText: '',
    topNoticeActive: false,
    commercialWarning: '',
    faqItems: [
      {
        id: 'faq_1',
        question: 'Como faço para finalizar meu pedido?',
        answer:
          'Escolha os produtos, selecione cor, marca e tamanho, adicione ao carrinho e clique em Finalizar Pedido no WhatsApp.',
      },
      {
        id: 'faq_2',
        question: 'Como funciona a entrega ou retirada?',
        answer:
          'Combinamos entrega local, envio pelos Correios ou retirada diretamente pelo WhatsApp após a confirmação dos itens.',
      },
    ],
    addToCartText: 'Adicionar ao Carrinho',
    addedToCartText: 'Adicionado',
    unavailableText: 'Indisponível no momento',
    buyButtonText: 'Comprar / Consultar Oferta',
    cartTitleText: 'Seu Carrinho',
    checkoutWhatsappText: 'Finalizar Pedido no WhatsApp',
    emptyCartTitleText: 'Sua sacola está vazia',
    emptyCartSubtitleText:
      'Escolha suas peças na vitrine e selecione o tamanho desejado para adicionar ao pedido.',
    searchPlaceholderText: 'Buscar meia, kit ou oferta...',
    catalogAllLabel: 'Todos',
  };
}

export function getDefaultAppearanceConfig(): StorefrontAppearanceConfig {
  return {
    logoUrl: STORE_CONFIG.logoImageUrl,
    faviconUrl: '/icon.svg',
    primaryColor: '#132B45',
    secondaryColor: '#CFE0F2',
    buttonColor: '#C85A0D',
    highlightColor: '#E87A24',
    backgroundColor: '#DCE8F5',
    themeMode: 'claro',
    cardStyle: 'padrao',
    buttonStyle: 'arredondado',
    fontFamily: 'Plus Jakarta Sans',
    spacing: 'padrao',
    productLayout: 'grid-4',
    bannerLayout: 'hero',
    titleScale: 'padrao',
    bodyScale: 'padrao',
    borderRadiusScale: 'suave',
    iconStyle: 'padrao',
    sectionCardStyle: 'limpo',
  };
}

export function getDefaultContactsConfig(): StorefrontContactsConfig {
  return {
    whatsappNumber: STORE_CONFIG.whatsappNumber,
    whatsappDisplay: STORE_CONFIG.whatsappDisplay,
    whatsappActive: true,
    whatsappDefaultMessage:
      'Olá, A.S IMPORTS! Vim pelo site e gostaria de tirar uma dúvida sobre os produtos.',
    phone: STORE_CONFIG.whatsappDisplay,
    phoneActive: true,
    email: '',
    emailActive: false,
    address: 'Atendimento e envios para toda a região',
    addressActive: true,
    businessHours: 'Seg a Sáb · 09h às 19h',
    businessHoursActive: true,
    instagramUrl: STORE_CONFIG.instagramUrl,
    instagramLabel: 'Instagram',
    instagramActive: true,
    facebookUrl: STORE_CONFIG.facebookUrl,
    facebookLabel: 'Facebook',
    facebookActive: true,
    tiktokUrl: '',
    tiktokLabel: 'TikTok',
    tiktokActive: false,
    otherSocialUrl: '',
    otherSocialLabel: 'Canal Oficial',
    otherSocialActive: false,
  };
}

export function getDefaultCategoriesSeed(
  ownerId: string
): Omit<StorefrontCategoryDoc, 'createdAt' | 'updatedAt'>[] {
  return [
    {
      id: 'cat_meias',
      ownerId,
      name: 'Meias',
      description: 'Meias cano alto selecionadas por marca, cor e kits promocionais.',
      imageUrl: '/assets/aistudio/meia_prata_bbb7c830.jpeg',
      order: 1,
      active: true,
    },
  ];
}

export function getDefaultBannerSeed(
  ownerId: string
): Omit<StorefrontBannerDoc, 'createdAt' | 'updatedAt'> {
  return {
    id: 'banner_principal',
    ownerId,
    title: 'Coleção Streetwear & Importados',
    subtitle: 'Meias cano alto avulsas e kits de 3, 6 e 12 pares com acabamento premium.',
    desktopImage: STORE_CONFIG.heroCoverImageUrl,
    mobileImage: STORE_CONFIG.heroCoverImageUrl,
    buttonText: 'Explorar Ofertas',
    buttonLink: '#vitrine',
    startDate: '',
    endDate: '',
    status: 'ativo',
    order: 1,
    isPrimary: true,
  };
}

export function getDefaultPublicStorefront(): PublicStorefrontDoc {
  const defaultBanners: PublicBannerSanitized[] = [];
  const defaultCategories: PublicCategorySanitized[] = [
    {
      id: 'cat_meias',
      name: 'Meias',
      description: 'Meias cano alto por marca e cor.',
      imageUrl: '/assets/aistudio/meia_prata_bbb7c830.jpeg',
      order: 1,
    },
  ];

  return {
    id: 'published',
    ownerId: 'default',
    publishedVersion: 1,
    cacheTimestamp: 0,
    hiddenBaseProductIds: [],
    home: getDefaultHomeConfig(),
    texts: getDefaultTextsConfig(),
    appearance: getDefaultAppearanceConfig(),
    contacts: getDefaultContactsConfig(),
    banners: defaultBanners,
    categories: defaultCategories,
  };
}

export function isWithinScheduleWindow(
  startDate?: string,
  endDate?: string,
  scheduledAt?: string,
  nowMs: number = Date.now()
): boolean {
  if (scheduledAt && scheduledAt.trim()) {
    const t = Date.parse(scheduledAt);
    if (!Number.isNaN(t) && t > nowMs) return false;
  }
  if (startDate && startDate.trim()) {
    const startStr = startDate.includes('T') ? startDate : `${startDate}T00:00:00`;
    const s = Date.parse(startStr);
    if (!Number.isNaN(s) && s > nowMs) return false;
  }
  if (endDate && endDate.trim()) {
    const endStr = endDate.includes('T') ? endDate : `${endDate}T23:59:59`;
    const e = Date.parse(endStr);
    if (!Number.isNaN(e) && e < nowMs) return false;
  }
  return true;
}

export interface StaticCatalogAsset {
  id: string;
  name: string;
  url: string;
  folder: MediaFolder;
}

export const STATIC_CATALOG_MEDIA_ASSETS: StaticCatalogAsset[] = [
  {
    id: 'asset_logo',
    name: 'Logo Oficial A.S IMPORTS',
    url: STORE_CONFIG.logoImageUrl,
    folder: 'geral',
  },
  {
    id: 'asset_hero',
    name: 'Capa Principal Vitrine',
    url: STORE_CONFIG.heroCoverImageUrl,
    folder: 'banners',
  },
  ...Object.entries(ALL_BRAND_COLOR_IMAGES).flatMap(([brand, colors]) =>
    Object.entries(colors).map(([color, url]) => ({
      id: `asset_${brand.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${color.toLowerCase()}`,
      name: `Meia ${brand} — ${color}`,
      url,
      folder: 'produtos' as MediaFolder,
    }))
  ),
];
