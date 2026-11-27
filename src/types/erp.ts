export type ErpPageId = 'storefront-cms';

export interface CompanyDoc {
  id: string;
  ownerId: string;
  name: string;
  cnpj?: string;
  phone?: string;
  address?: string;
  logoUrl?: string;
  currency: string;
  timezone: string;
  initialized?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ProductAvailability = 'disponivel' | 'sob_encomenda' | 'indisponivel';

export interface ProductDoc {
  id: string;
  ownerId: string;
  name: string;
  sku: string;
  barcode?: string;
  category: string;
  brand: string;
  description?: string;
  imageUrl?: string;
  supplierId?: string;
  supplierName?: string;
  unitCost: number;
  salePrice: number;
  stockQty: number;
  minStock: number;
  unit: string;
  status: 'ativo' | 'inativo';
  published?: boolean;
  publicName?: string;
  publicDescription?: string;
  publicImages?: string[];
  promoPrice?: number;
  promoBadge?: string;
  promoBadgeColor?: string;
  promoBadgeStyle?: 'solido' | 'contorno' | 'suave';
  availability?: ProductAvailability;
  featured?: boolean;
  isNew?: boolean;
  isOffer?: boolean;
  isBestSeller?: boolean;
  displayOrder?: number;
  scheduledPublishAt?: string;
  showOnHome?: boolean;
  showInCategory?: boolean;
  showInOffers?: boolean;
  showInNewArrivals?: boolean;
  showInFeatured?: boolean;
  colors?: string[];
  sizes?: string[];
  brands?: string[];
  models?: string[];
  pairCount?: number;
  priceNote?: string;
  stockInformed?: boolean;
  useBrandColorImages?: boolean;
  brandColorImages?: Record<string, Record<string, string>>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface KitComponent {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
}

export interface KitDoc {
  id: string;
  ownerId: string;
  name: string;
  sku: string;
  components: KitComponent[];
  salePrice: number;
  promoDiscount?: number;
  imageUrl?: string;
  status: 'ativo' | 'inativo';
  assembledQty?: number;
  category?: string;
  published?: boolean;
  publicName?: string;
  publicDescription?: string;
  publicImages?: string[];
  promoPrice?: number;
  promoBadge?: string;
  promoBadgeColor?: string;
  promoBadgeStyle?: 'solido' | 'contorno' | 'suave';
  availability?: ProductAvailability;
  featured?: boolean;
  startDate?: string;
  endDate?: string;
  purchaseLink?: string;
  displayOrder?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicCatalogItem {
  id: string;
  ownerId: string;
  tipo: 'produto' | 'kit';
  publicado: boolean;
  nomeComercial: string;
  descricaoComercial?: string;
  imagem?: string;
  imagens?: string[];
  precoVenda: number;
  precoPromocional?: number;
  etiqueta?: string;
  etiquetaCor?: string;
  etiquetaEstilo?: 'solido' | 'contorno' | 'suave';
  disponibilidade: ProductAvailability;
  categoria: string;
  marca?: string;
  destaque: boolean;
  novidade?: boolean;
  oferta?: boolean;
  maisVendido?: boolean;
  exibirNaHome?: boolean;
  exibirNaCategoria?: boolean;
  exibirEmOfertas?: boolean;
  exibirEmNovidades?: boolean;
  exibirEmDestaques?: boolean;
  ordem?: number;
  linkCompra?: string;
  componentesResumo?: string[];
  dataInicio?: string;
  dataFim?: string;
  agendadoPara?: string;
  sku: string;
  cores?: string[];
  tamanhos?: string[];
  marcas?: string[];
  modelos?: string[];
  pairCount?: number;
  priceNote?: string;
  usarFotosPorMarcaCor?: boolean;
  brandColorImages?: Record<string, Record<string, string>>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicStoreInfoDoc {
  id: string;
  ownerId: string;
  storeName: string;
  logoUrl?: string;
  whatsappNumber?: string;
  whatsappDisplay?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  deliveryInfo?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// ============================================================================
// CMS Gerenciar Vitrine Types
// ============================================================================
export type HomeSectionKind =
  | 'hero'
  | 'banners'
  | 'destaques'
  | 'ofertas'
  | 'novidades'
  | 'kits'
  | 'colecoes'
  | 'categorias'
  | 'catalogo'
  | 'sobre'
  | 'personalizada';

export interface HomeSectionConfig {
  id: string;
  kind: HomeSectionKind;
  title: string;
  subtitle?: string;
  content?: string;
  visible: boolean;
  order: number;
}

export type BannerStatus = 'ativo' | 'inativo' | 'agendado' | 'expirado';

export interface StorefrontBannerDoc {
  id: string;
  ownerId: string;
  title: string;
  subtitle?: string;
  desktopImage: string;
  mobileImage?: string;
  buttonText?: string;
  buttonLink?: string;
  startDate?: string;
  endDate?: string;
  status: BannerStatus;
  order: number;
  isPrimary?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StorefrontCategoryDoc {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  imageUrl?: string;
  order: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type MediaFolder = 'geral' | 'produtos' | 'banners' | 'categorias' | 'ofertas';

export interface StorefrontMediaDoc {
  id: string;
  ownerId: string;
  name: string;
  url: string;
  storagePath?: string;
  mimeType: string;
  sizeBytes: number;
  folder: MediaFolder;
  source: 'storage' | 'inline' | 'url' | 'catalogo';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FaqItemConfig {
  id: string;
  question: string;
  answer: string;
}

export interface StorefrontMenuItem {
  id: string;
  label: string;
  href: string;
  visible: boolean;
  order: number;
  openInNewTab?: boolean;
  location?: 'header' | 'footer' | 'ambos';
}

export interface StorefrontCollectionConfig {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl?: string;
  productIds: string[];
  visible: boolean;
  order: number;
}

export interface StorefrontHomeConfig {
  heroTitle: string;
  heroSubtitle: string;
  heroPresentationText: string;
  heroImage: string;
  primaryBannerId?: string;
  ctaText: string;
  ctaLink: string;
  sections: HomeSectionConfig[];
  menuItems?: StorefrontMenuItem[];
  collections?: StorefrontCollectionConfig[];
}

export interface StorefrontTextsConfig {
  commercialName: string;
  slogan: string;
  companyDescription: string;
  homeSectionEyebrow: string;
  homeSectionTitle: string;
  promoSectionTitle: string;
  promoSectionText: string;
  deliveryInfo: string;
  paymentInfo: string;
  exchangePolicy: string;
  privacyPolicy: string;
  footerText: string;
  topNoticeText: string;
  topNoticeActive: boolean;
  commercialWarning: string;
  faqItems: FaqItemConfig[];
  addToCartText?: string;
  addedToCartText?: string;
  unavailableText?: string;
  buyButtonText?: string;
  cartTitleText?: string;
  checkoutWhatsappText?: string;
  emptyCartTitleText?: string;
  emptyCartSubtitleText?: string;
  searchPlaceholderText?: string;
  catalogAllLabel?: string;
}

export interface StorefrontAppearanceConfig {
  logoUrl: string;
  faviconUrl: string;
  primaryColor: string;
  secondaryColor: string;
  buttonColor: string;
  highlightColor: string;
  backgroundColor: string;
  themeMode: 'claro' | 'escuro';
  cardStyle: 'padrao' | 'arredondado' | 'minimalista' | 'elevado';
  buttonStyle: 'arredondado' | 'quadrado' | 'pilula';
  fontFamily: 'Plus Jakarta Sans' | 'Space Grotesk' | 'Inter' | 'Poppins' | 'Montserrat';
  spacing: 'compacto' | 'padrao' | 'amplo';
  productLayout: 'grid-4' | 'grid-3' | 'lista';
  bannerLayout: 'hero' | 'carrossel' | 'split';
  titleScale?: 'pequeno' | 'padrao' | 'grande';
  bodyScale?: 'pequeno' | 'padrao' | 'grande';
  borderRadiusScale?: 'quadrado' | 'suave' | 'arredondado';
  iconStyle?: 'padrao' | 'minimal' | 'destacado';
  sectionCardStyle?: 'limpo' | 'bordado' | 'destacado';
}

export interface StorefrontContactsConfig {
  whatsappNumber: string;
  whatsappDisplay: string;
  whatsappActive: boolean;
  whatsappDefaultMessage: string;
  phone: string;
  phoneActive: boolean;
  email: string;
  emailActive: boolean;
  address: string;
  addressActive: boolean;
  businessHours: string;
  businessHoursActive: boolean;
  instagramUrl: string;
  instagramLabel: string;
  instagramActive: boolean;
  facebookUrl: string;
  facebookLabel: string;
  facebookActive: boolean;
  tiktokUrl: string;
  tiktokLabel: string;
  tiktokActive: boolean;
  otherSocialUrl: string;
  otherSocialLabel: string;
  otherSocialActive: boolean;
}

export interface StorefrontCmsDraftDoc {
  id: string;
  ownerId: string;
  publishStatus: 'rascunho' | 'publicado' | 'agendado';
  scheduledPublishAt?: string;
  publishedVersion: number;
  lastPublishedAt?: string;
  hiddenBaseProductIds: string[];
  home: StorefrontHomeConfig;
  texts: StorefrontTextsConfig;
  appearance: StorefrontAppearanceConfig;
  contacts: StorefrontContactsConfig;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicBannerSanitized {
  id: string;
  title: string;
  subtitle?: string;
  desktopImage: string;
  mobileImage?: string;
  buttonText?: string;
  buttonLink?: string;
  isPrimary?: boolean;
  order: number;
}

export interface PublicCategorySanitized {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  order: number;
}

export interface PublicStorefrontDoc {
  id: string;
  ownerId: string;
  publishedVersion: number;
  cacheTimestamp: number;
  hiddenBaseProductIds: string[];
  home: StorefrontHomeConfig;
  texts: StorefrontTextsConfig;
  appearance: StorefrontAppearanceConfig;
  contacts: StorefrontContactsConfig;
  banners: PublicBannerSanitized[];
  categories: PublicCategorySanitized[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StorefrontRevisionDoc {
  id: string;
  ownerId: string;
  adminUid: string;
  adminEmail: string;
  actionType: string;
  summary: string;
  publishStatus: 'rascunho' | 'publicado' | 'agendado' | 'restaurado';
  previousSnapshotJson: string;
  nextSnapshotJson: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SettingsDoc {
  id: string;
  ownerId: string;
  reservePercent: number;
  reinvestPercent: number;
  workingCapitalGoal: number;
  reserveOptionalGoal?: number;
  defaultMinStock: number;
  categories: string[];
  paymentMethods: string[];
  salesChannels: string[];
  expenseCategories: string[];
  theme: 'dark' | 'light';
  lastBackupAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ErpDataState {
  company: CompanyDoc | null;
  settings: SettingsDoc | null;
  products: ProductDoc[];
  kits: KitDoc[];
}
