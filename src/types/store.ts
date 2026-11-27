export type Category = string;

export type ProductBadge = string;

export type ArtworkVariant =
  | 'sock-black-ribbed'
  | 'sock-offwhite-stripe'
  | 'sock-kit-trio'
  | 'sock-sport-brand'
  | 'sock-gray-mid'
  | 'sock-ankle-kit'
  | 'sock-skate-graphite'
  | 'sock-premium-pack';

export interface Product {
  id: string;
  name: string;
  category: Category;
  price: number;
  oldPrice?: number;
  /** Observação exibida ao lado do preço (ex: "referente ao par") */
  priceNote?: string;
  /** Quantidade de pares do item/kit para exibição na vitrine (1, 3, 6, 12 ou personalizada) */
  pairCount?: number;
  badge?: ProductBadge;
  badgeColor?: string;
  badgeStyle?: 'solido' | 'contorno' | 'suave';
  featured?: boolean;
  isNew?: boolean;
  isOffer?: boolean;
  isBestSeller?: boolean;
  displayOrder?: number;
  showOnHome?: boolean;
  showInCategory?: boolean;
  showInOffers?: boolean;
  showInNewArrivals?: boolean;
  showInFeatured?: boolean;
  purchaseLink?: string;
  componentsSummary?: string[];
  kind?: 'produto' | 'kit';
  availability?: 'disponivel' | 'sob_encomenda' | 'indisponivel';
  sizes: string[];
  /** Opções de cores disponíveis para escolha (opcional) */
  colors?: string[];
  /** Opções de marcas disponíveis para escolha (opcional) */
  brands?: string[];
  /** Opções de modelos disponíveis para escolha (opcional) */
  models?: string[];
  description: string;
  /**
   * URL ou caminho da foto padrão do produto (ex: "/imagens/meia-01.jpg").
   */
  imageUrl?: string;
  /** Múltiplas imagens do produto para galeria */
  images?: string[];
  /**
   * Fotos específicas por Marca e Cor (ex: { Nike: { Preto: '...', Branco: '...', Cinza: '...' } })
   */
  brandColorImages?: Record<string, Record<string, string>>;
  artworkVariant: ArtworkVariant;
}

export interface CartItem {
  cartItemId: string;
  product: Product;
  size: string;
  color?: string;
  brand?: string;
  model?: string;
  quantity: number;
}
