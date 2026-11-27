import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import {
  db,
  handleFirestoreError,
  OperationType,
  storage,
} from '../lib/firebase';
import { PRODUCTS } from '../data/products';
import {
  getDefaultAppearanceConfig,
  getDefaultBannerSeed,
  getDefaultCategoriesSeed,
  getDefaultContactsConfig,
  getDefaultHomeConfig,
  getDefaultTextsConfig,
  isWithinScheduleWindow,
} from '../data/storefrontDefaults';
import {
  KitDoc,
  MediaFolder,
  ProductDoc,
  PublicBannerSanitized,
  PublicCatalogItem,
  PublicCategorySanitized,
  PublicStorefrontDoc,
  StorefrontBannerDoc,
  StorefrontCategoryDoc,
  StorefrontCmsDraftDoc,
  StorefrontMediaDoc,
  StorefrontRevisionDoc,
} from '../types/erp';
import { Product } from '../types/store';
import {
  makeId,
  buildSanitizedPublicItemPayload,
  sanitizeBrandColorImagesMap,
} from './erpService';
import { round2 } from '../utils/erpCalculations';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'image/gif',
]);

function trunc(val: string | undefined, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function buildCompactRevisionJson(draft: Partial<StorefrontCmsDraftDoc>): string {
  const compact = {
    publishStatus: draft.publishStatus,
    scheduledPublishAt: draft.scheduledPublishAt ?? '',
    hiddenBaseProductIds: draft.hiddenBaseProductIds ?? [],
    home: draft.home,
    texts: draft.texts,
    appearance: draft.appearance,
    contacts: draft.contacts,
  };
  const json = JSON.stringify(compact);
  if (json.length <= 195000) return json;
  return JSON.stringify({
    publishStatus: draft.publishStatus,
    hiddenBaseProductIds: draft.hiddenBaseProductIds ?? [],
    home: { ...draft.home, heroImage: '' },
    texts: draft.texts,
    appearance: { ...draft.appearance, logoUrl: '', faviconUrl: '' },
    contacts: draft.contacts,
  }).slice(0, 195000);
}

export interface CmsAdminCallbacks {
  onDraft: (draft: StorefrontCmsDraftDoc | null) => void;
  onPublished: (pub: PublicStorefrontDoc | null) => void;
  onBanners: (banners: StorefrontBannerDoc[]) => void;
  onCategories: (categories: StorefrontCategoryDoc[]) => void;
  onMedia: (media: StorefrontMediaDoc[]) => void;
  onRevisions: (revisions: StorefrontRevisionDoc[]) => void;
}

export function subscribeCmsAdminData(
  _ownerId: string,
  cb: CmsAdminCallbacks,
  onError: (err: Error) => void
): () => void {
  const unsubs: Array<() => void> = [];

  const handleErr = (path: string, err: unknown) => {
    try {
      handleFirestoreError(err, OperationType.LIST, path);
    } catch (wrapped) {
      onError(wrapped as Error);
    }
  };

  unsubs.push(
    onSnapshot(
      doc(db, 'storefront_draft', 'main'),
      (snap) => {
        cb.onDraft(snap.exists() ? (snap.data() as StorefrontCmsDraftDoc) : null);
      },
      (err) => handleErr('storefront_draft/main', err)
    )
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'public_storefront', 'published'),
      (snap) => {
        cb.onPublished(
          snap.exists() ? (snap.data() as PublicStorefrontDoc) : null
        );
      },
      (err) => handleErr('public_storefront/published', err)
    )
  );

  const watchList = <T>(
    colName: string,
    setter: (items: T[]) => void,
    sorter?: (a: T, b: T) => number
  ) => {
    const colRef = collection(db, colName);
    unsubs.push(
      onSnapshot(
        colRef,
        (snap) => {
          const docs = snap.docs.map((d) => d.data() as T);
          if (sorter) docs.sort(sorter);
          setter(docs);
        },
        (err) => handleErr(colName, err)
      )
    );
  };

  watchList<StorefrontBannerDoc>(
    'storefront_banners',
    cb.onBanners,
    (a, b) => a.order - b.order
  );
  watchList<StorefrontCategoryDoc>(
    'storefront_categories',
    cb.onCategories,
    (a, b) => a.order - b.order
  );
  watchList<StorefrontMediaDoc>('storefront_media', cb.onMedia);
  watchList<StorefrontRevisionDoc>('storefront_revisions', cb.onRevisions);

  return () => unsubs.forEach((u) => u());
}

export function buildEmptyDraft(ownerId: string): Omit<StorefrontCmsDraftDoc, 'createdAt' | 'updatedAt'> {
  return {
    id: 'main',
    ownerId,
    publishStatus: 'publicado',
    scheduledPublishAt: '',
    publishedVersion: 1,
    lastPublishedAt: new Date().toISOString(),
    hiddenBaseProductIds: [],
    home: getDefaultHomeConfig(),
    texts: getDefaultTextsConfig(),
    appearance: getDefaultAppearanceConfig(),
    contacts: getDefaultContactsConfig(),
  };
}

const DRAFT_ALLOWED_KEYS = new Set([
  'id',
  'ownerId',
  'publishStatus',
  'scheduledPublishAt',
  'publishedVersion',
  'lastPublishedAt',
  'hiddenBaseProductIds',
  'home',
  'texts',
  'appearance',
  'contacts',
  'createdAt',
  'updatedAt',
]);

const PUB_SF_ALLOWED_KEYS = new Set([
  'id',
  'ownerId',
  'publishedVersion',
  'cacheTimestamp',
  'hiddenBaseProductIds',
  'home',
  'texts',
  'appearance',
  'contacts',
  'banners',
  'categories',
  'createdAt',
  'updatedAt',
]);

const PRODUCT_ALLOWED_KEYS = new Set([
  'id',
  'ownerId',
  'name',
  'sku',
  'barcode',
  'category',
  'brand',
  'description',
  'imageUrl',
  'supplierId',
  'supplierName',
  'unitCost',
  'salePrice',
  'stockQty',
  'minStock',
  'unit',
  'status',
  'published',
  'publicName',
  'publicDescription',
  'publicImages',
  'promoPrice',
  'promoBadge',
  'promoBadgeColor',
  'promoBadgeStyle',
  'availability',
  'featured',
  'isNew',
  'isOffer',
  'isBestSeller',
  'displayOrder',
  'scheduledPublishAt',
  'showOnHome',
  'showInCategory',
  'showInOffers',
  'showInNewArrivals',
  'showInFeatured',
  'colors',
  'sizes',
  'brands',
  'models',
  'pairCount',
  'priceNote',
  'stockInformed',
  'useBrandColorImages',
  'brandColorImages',
  'createdAt',
  'updatedAt',
]);

const PUBLIC_CAT_ALLOWED_KEYS = new Set([
  'id',
  'ownerId',
  'tipo',
  'publicado',
  'nomeComercial',
  'descricaoComercial',
  'imagem',
  'imagens',
  'precoVenda',
  'precoPromocional',
  'etiqueta',
  'etiquetaCor',
  'etiquetaEstilo',
  'disponibilidade',
  'categoria',
  'marca',
  'destaque',
  'novidade',
  'oferta',
  'maisVendido',
  'exibirNaHome',
  'exibirNaCategoria',
  'exibirEmOfertas',
  'exibirEmNovidades',
  'exibirEmDestaques',
  'ordem',
  'linkCompra',
  'componentesResumo',
  'dataInicio',
  'dataFim',
  'agendadoPara',
  'sku',
  'cores',
  'tamanhos',
  'marcas',
  'modelos',
  'pairCount',
  'priceNote',
  'usarFotosPorMarcaCor',
  'brandColorImages',
  'createdAt',
  'updatedAt',
]);

function isPlainMap(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function isValidFirestoreId(v: unknown): v is string {
  return typeof v === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(v);
}

function isValidDraftDocShape(data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  const req = [
    'id',
    'ownerId',
    'publishStatus',
    'publishedVersion',
    'hiddenBaseProductIds',
    'home',
    'texts',
    'appearance',
    'contacts',
    'createdAt',
    'updatedAt',
  ];
  for (const k of req) {
    if (data[k] === undefined || data[k] === null) return false;
  }
  for (const k of Object.keys(data)) {
    if (!DRAFT_ALLOWED_KEYS.has(k)) return false;
  }
  const hidden = data.hiddenBaseProductIds;
  return (
    data.id === 'main' &&
    isValidFirestoreId(data.ownerId) &&
    (data.publishStatus === 'rascunho' ||
      data.publishStatus === 'publicado' ||
      data.publishStatus === 'agendado') &&
    (!('scheduledPublishAt' in data) ||
      (typeof data.scheduledPublishAt === 'string' && data.scheduledPublishAt.length <= 40)) &&
    (!('lastPublishedAt' in data) ||
      (typeof data.lastPublishedAt === 'string' && data.lastPublishedAt.length <= 40)) &&
    Array.isArray(hidden) &&
    hidden.length <= 100 &&
    (hidden.length === 0 || (typeof hidden[0] === 'string' && hidden[0].length <= 128)) &&
    typeof data.publishedVersion === 'number' &&
    Number.isFinite(data.publishedVersion) &&
    data.publishedVersion >= 0 &&
    isPlainMap(data.home) &&
    isPlainMap(data.texts) &&
    isPlainMap(data.appearance) &&
    isPlainMap(data.contacts)
  );
}

function isValidPublicSfDocShape(data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  const req = [
    'id',
    'ownerId',
    'publishedVersion',
    'cacheTimestamp',
    'hiddenBaseProductIds',
    'home',
    'texts',
    'appearance',
    'contacts',
    'banners',
    'categories',
    'createdAt',
    'updatedAt',
  ];
  for (const k of req) {
    if (data[k] === undefined || data[k] === null) return false;
  }
  for (const k of Object.keys(data)) {
    if (!PUB_SF_ALLOWED_KEYS.has(k)) return false;
  }
  const hidden = data.hiddenBaseProductIds;
  const banners = data.banners;
  const categories = data.categories;
  return (
    data.id === 'published' &&
    isValidFirestoreId(data.ownerId) &&
    Array.isArray(hidden) &&
    hidden.length <= 100 &&
    (hidden.length === 0 || (typeof hidden[0] === 'string' && hidden[0].length <= 128)) &&
    Array.isArray(banners) &&
    banners.length <= 30 &&
    (banners.length === 0 || isPlainMap(banners[0])) &&
    Array.isArray(categories) &&
    categories.length <= 40 &&
    (categories.length === 0 || isPlainMap(categories[0])) &&
    typeof data.publishedVersion === 'number' &&
    Number.isFinite(data.publishedVersion) &&
    data.publishedVersion >= 0 &&
    typeof data.cacheTimestamp === 'number' &&
    Number.isFinite(data.cacheTimestamp) &&
    data.cacheTimestamp >= 0 &&
    isPlainMap(data.home) &&
    isPlainMap(data.texts) &&
    isPlainMap(data.appearance) &&
    isPlainMap(data.contacts)
  );
}

const STORE_INFO_ALLOWED_KEYS = new Set([
  'id',
  'ownerId',
  'storeName',
  'logoUrl',
  'whatsappNumber',
  'whatsappDisplay',
  'instagramUrl',
  'facebookUrl',
  'deliveryInfo',
  'createdAt',
  'updatedAt',
]);

function isValidStoreInfoDocShape(data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  const req = ['id', 'ownerId', 'storeName', 'createdAt', 'updatedAt'];
  for (const k of req) {
    if (data[k] === undefined || data[k] === null) return false;
  }
  for (const k of Object.keys(data)) {
    if (!STORE_INFO_ALLOWED_KEYS.has(k)) return false;
  }
  return (
    data.id === 'store_main' &&
    isValidFirestoreId(data.ownerId) &&
    typeof data.storeName === 'string' &&
    data.storeName.length >= 1
  );
}

const BANNER_ALLOWED_KEYS = new Set([
  'id',
  'ownerId',
  'title',
  'subtitle',
  'desktopImage',
  'mobileImage',
  'buttonText',
  'buttonLink',
  'startDate',
  'endDate',
  'status',
  'order',
  'isPrimary',
  'createdAt',
  'updatedAt',
]);

function isValidBannerDocShape(snapId: string, data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  const req = ['id', 'ownerId', 'title', 'desktopImage', 'status', 'order', 'createdAt', 'updatedAt'];
  for (const k of req) {
    if (data[k] === undefined || data[k] === null) return false;
  }
  for (const k of Object.keys(data)) {
    if (!BANNER_ALLOWED_KEYS.has(k)) return false;
  }
  return (
    data.id === snapId &&
    isValidFirestoreId(data.ownerId) &&
    typeof data.title === 'string' &&
    data.title.length >= 1 &&
    typeof data.desktopImage === 'string' &&
    typeof data.order === 'number' &&
    Number.isFinite(data.order) &&
    ['ativo', 'inativo', 'agendado', 'expirado'].includes(String(data.status))
  );
}

const CATEGORY_ALLOWED_KEYS = new Set([
  'id',
  'ownerId',
  'name',
  'description',
  'imageUrl',
  'order',
  'active',
  'createdAt',
  'updatedAt',
]);

function isValidCategoryDocShape(snapId: string, data: Record<string, unknown> | undefined): boolean {
  if (!data) return false;
  const req = ['id', 'ownerId', 'name', 'order', 'active', 'createdAt', 'updatedAt'];
  for (const k of req) {
    if (data[k] === undefined || data[k] === null) return false;
  }
  for (const k of Object.keys(data)) {
    if (!CATEGORY_ALLOWED_KEYS.has(k)) return false;
  }
  return (
    data.id === snapId &&
    isValidFirestoreId(data.ownerId) &&
    typeof data.name === 'string' &&
    data.name.length >= 1 &&
    typeof data.order === 'number' &&
    Number.isFinite(data.order) &&
    typeof data.active === 'boolean'
  );
}

function getSafeAdminEmail(user: User): string {
  const clean = trunc(user.email ?? '', 160);
  return clean.length >= 3 ? clean : 'admin@asimports.local';
}

function sanitizeDraftSections(draft: Partial<StorefrontCmsDraftDoc>) {
  const defHome = getDefaultHomeConfig();
  const defTexts = getDefaultTextsConfig();
  const defApp = getDefaultAppearanceConfig();
  const defContacts = getDefaultContactsConfig();

  const homeSrc = isPlainMap(draft.home) ? draft.home : defHome;
  const textsSrc = isPlainMap(draft.texts) ? draft.texts : defTexts;
  const appSrc = isPlainMap(draft.appearance) ? draft.appearance : defApp;
  const contactsSrc = isPlainMap(draft.contacts) ? draft.contacts : defContacts;

  const hiddenIds = Array.isArray(draft.hiddenBaseProductIds)
    ? draft.hiddenBaseProductIds
        .filter((x): x is string => typeof x === 'string' && x.length > 0)
        .map((x) => x.slice(0, 128))
        .slice(0, 100)
    : [];

  return {
    hiddenBaseProductIds: hiddenIds,
    home: {
      ...defHome,
      ...homeSrc,
      heroTitle: trunc(homeSrc.heroTitle ?? defHome.heroTitle, 200),
      heroSubtitle: trunc(homeSrc.heroSubtitle ?? defHome.heroSubtitle, 240),
      heroPresentationText: trunc(homeSrc.heroPresentationText ?? defHome.heroPresentationText, 1200),
      heroImage: trunc(homeSrc.heroImage ?? defHome.heroImage, 400000),
      ctaText: trunc(homeSrc.ctaText ?? defHome.ctaText, 80),
      ctaLink: trunc(homeSrc.ctaLink ?? defHome.ctaLink, 400),
      sections: (Array.isArray(homeSrc.sections) ? homeSrc.sections : (defHome.sections ?? [])).slice(0, 30),
      menuItems: (Array.isArray(homeSrc.menuItems) ? homeSrc.menuItems : (defHome.menuItems ?? [])).slice(0, 20),
      collections: (Array.isArray(homeSrc.collections) ? homeSrc.collections : (defHome.collections ?? [])).slice(0, 20),
    },
    texts: {
      ...defTexts,
      ...textsSrc,
      commercialName: trunc(textsSrc.commercialName || defTexts.commercialName, 150) || 'A.S IMPORTS',
      deliveryInfo: trunc(textsSrc.deliveryInfo ?? defTexts.deliveryInfo, 400),
      faqItems: (Array.isArray(textsSrc.faqItems) ? textsSrc.faqItems : (defTexts.faqItems ?? [])).slice(0, 20),
    },
    appearance: {
      ...defApp,
      ...appSrc,
      logoUrl: trunc(appSrc.logoUrl ?? '', 400000),
      faviconUrl: trunc(appSrc.faviconUrl ?? '', 400000),
    },
    contacts: {
      ...defContacts,
      ...contactsSrc,
      whatsappNumber: trunc(contactsSrc.whatsappNumber ?? defContacts.whatsappNumber, 30),
      whatsappDisplay: trunc(contactsSrc.whatsappDisplay ?? defContacts.whatsappDisplay, 40),
      instagramUrl: trunc(contactsSrc.instagramUrl ?? defContacts.instagramUrl, 300),
      facebookUrl: trunc(contactsSrc.facebookUrl ?? defContacts.facebookUrl, 300),
    },
  };
}

function isOptStr(data: Record<string, unknown>, key: string, maxLen: number): boolean {
  return !(key in data) || (typeof data[key] === 'string' && data[key].length <= maxLen);
}

function isOptNum(data: Record<string, unknown>, key: string, min?: number): boolean {
  if (!(key in data)) return true;
  const v = data[key];
  return typeof v === 'number' && Number.isFinite(v) && (min === undefined || v >= min);
}

function isOptBool(data: Record<string, unknown>, key: string): boolean {
  return !(key in data) || typeof data[key] === 'boolean';
}

function isOptMap(data: Record<string, unknown>, key: string): boolean {
  return !(key in data) || isPlainMap(data[key]);
}

function isOptStrArr(
  data: Record<string, unknown>,
  key: string,
  maxItems: number,
  maxItemLen: number
): boolean {
  if (!(key in data)) return true;
  const arr = data[key];
  if (!Array.isArray(arr) || arr.length > maxItems) return false;
  return arr.length === 0 || (typeof arr[0] === 'string' && arr[0].length <= maxItemLen);
}

function isValidProductDocShape(snapId: string, data: Record<string, unknown>): boolean {
  if (!isValidFirestoreId(snapId)) return false;
  const req = [
    'id',
    'ownerId',
    'name',
    'sku',
    'category',
    'brand',
    'unitCost',
    'salePrice',
    'stockQty',
    'minStock',
    'unit',
    'status',
    'createdAt',
    'updatedAt',
  ];
  for (const k of req) {
    if (data[k] === undefined || data[k] === null) return false;
  }
  for (const k of Object.keys(data)) {
    if (!PRODUCT_ALLOWED_KEYS.has(k)) return false;
  }
  return (
    data.id === snapId &&
    isValidFirestoreId(data.ownerId) &&
    typeof data.name === 'string' &&
    data.name.length >= 1 &&
    data.name.length <= 180 &&
    typeof data.sku === 'string' &&
    data.sku.length >= 1 &&
    data.sku.length <= 80 &&
    isOptStr(data, 'barcode', 80) &&
    typeof data.category === 'string' &&
    data.category.length >= 1 &&
    data.category.length <= 80 &&
    typeof data.brand === 'string' &&
    data.brand.length >= 1 &&
    data.brand.length <= 80 &&
    isOptStr(data, 'description', 1000) &&
    isOptStr(data, 'imageUrl', 400000) &&
    isOptStr(data, 'supplierId', 128) &&
    isOptStr(data, 'supplierName', 150) &&
    typeof data.unitCost === 'number' &&
    Number.isFinite(data.unitCost) &&
    data.unitCost >= 0 &&
    typeof data.salePrice === 'number' &&
    Number.isFinite(data.salePrice) &&
    data.salePrice >= 0 &&
    typeof data.stockQty === 'number' &&
    Number.isFinite(data.stockQty) &&
    typeof data.minStock === 'number' &&
    Number.isFinite(data.minStock) &&
    data.minStock >= 0 &&
    typeof data.unit === 'string' &&
    data.unit.length >= 1 &&
    data.unit.length <= 20 &&
    (data.status === 'ativo' || data.status === 'inativo') &&
    isOptBool(data, 'published') &&
    isOptStr(data, 'publicName', 180) &&
    isOptStr(data, 'publicDescription', 1000) &&
    isOptStrArr(data, 'publicImages', 30, 400000) &&
    isOptNum(data, 'promoPrice', 0) &&
    isOptStr(data, 'promoBadge', 60) &&
    isOptStr(data, 'promoBadgeColor', 30) &&
    (!('promoBadgeStyle' in data) ||
      data.promoBadgeStyle === 'solido' ||
      data.promoBadgeStyle === 'contorno' ||
      data.promoBadgeStyle === 'suave') &&
    (!('availability' in data) ||
      data.availability === 'disponivel' ||
      data.availability === 'sob_encomenda' ||
      data.availability === 'indisponivel') &&
    isOptBool(data, 'featured') &&
    isOptBool(data, 'isNew') &&
    isOptBool(data, 'isOffer') &&
    isOptBool(data, 'isBestSeller') &&
    isOptNum(data, 'displayOrder') &&
    isOptStr(data, 'scheduledPublishAt', 40) &&
    isOptBool(data, 'showOnHome') &&
    isOptBool(data, 'showInCategory') &&
    isOptBool(data, 'showInOffers') &&
    isOptBool(data, 'showInNewArrivals') &&
    isOptBool(data, 'showInFeatured') &&
    isOptStrArr(data, 'colors', 30, 60) &&
    isOptStrArr(data, 'sizes', 30, 60) &&
    isOptStrArr(data, 'brands', 30, 60) &&
    isOptStrArr(data, 'models', 30, 60) &&
    isOptNum(data, 'pairCount') &&
    isOptStr(data, 'priceNote', 120) &&
    isOptBool(data, 'stockInformed') &&
    isOptBool(data, 'useBrandColorImages') &&
    isOptMap(data, 'brandColorImages')
  );
}

function isValidPublicCatDocShape(snapId: string, data: Record<string, unknown>): boolean {
  if (!isValidFirestoreId(snapId)) return false;
  const req = [
    'id',
    'ownerId',
    'tipo',
    'publicado',
    'nomeComercial',
    'precoVenda',
    'disponibilidade',
    'categoria',
    'destaque',
    'sku',
    'createdAt',
    'updatedAt',
  ];
  for (const k of req) {
    if (data[k] === undefined || data[k] === null) return false;
  }
  for (const k of Object.keys(data)) {
    if (!PUBLIC_CAT_ALLOWED_KEYS.has(k)) return false;
  }
  return (
    data.id === snapId &&
    isValidFirestoreId(data.ownerId) &&
    (data.tipo === 'produto' || data.tipo === 'kit') &&
    typeof data.publicado === 'boolean' &&
    typeof data.nomeComercial === 'string' &&
    data.nomeComercial.length >= 1 &&
    data.nomeComercial.length <= 180 &&
    isOptStr(data, 'descricaoComercial', 1000) &&
    isOptStr(data, 'imagem', 400000) &&
    isOptStrArr(data, 'imagens', 30, 400000) &&
    typeof data.precoVenda === 'number' &&
    Number.isFinite(data.precoVenda) &&
    data.precoVenda >= 0 &&
    isOptNum(data, 'precoPromocional', 0) &&
    isOptStr(data, 'etiqueta', 60) &&
    isOptStr(data, 'etiquetaCor', 30) &&
    (!('etiquetaEstilo' in data) ||
      data.etiquetaEstilo === 'solido' ||
      data.etiquetaEstilo === 'contorno' ||
      data.etiquetaEstilo === 'suave') &&
    (data.disponibilidade === 'disponivel' ||
      data.disponibilidade === 'sob_encomenda' ||
      data.disponibilidade === 'indisponivel') &&
    typeof data.categoria === 'string' &&
    data.categoria.length >= 1 &&
    data.categoria.length <= 80 &&
    isOptStr(data, 'marca', 80) &&
    typeof data.destaque === 'boolean' &&
    isOptBool(data, 'novidade') &&
    isOptBool(data, 'oferta') &&
    isOptBool(data, 'maisVendido') &&
    isOptBool(data, 'exibirNaHome') &&
    isOptBool(data, 'exibirNaCategoria') &&
    isOptBool(data, 'exibirEmOfertas') &&
    isOptBool(data, 'exibirEmNovidades') &&
    isOptBool(data, 'exibirEmDestaques') &&
    isOptNum(data, 'ordem') &&
    isOptStr(data, 'linkCompra', 500) &&
    isOptStrArr(data, 'componentesResumo', 20, 120) &&
    isOptStr(data, 'dataInicio', 30) &&
    isOptStr(data, 'dataFim', 30) &&
    isOptStr(data, 'agendadoPara', 40) &&
    typeof data.sku === 'string' &&
    data.sku.length >= 1 &&
    data.sku.length <= 80 &&
    isOptStrArr(data, 'cores', 30, 60) &&
    isOptStrArr(data, 'tamanhos', 30, 60) &&
    isOptStrArr(data, 'marcas', 30, 60) &&
    isOptStrArr(data, 'modelos', 30, 60) &&
    isOptNum(data, 'pairCount') &&
    isOptStr(data, 'priceNote', 120) &&
    isOptBool(data, 'usarFotosPorMarcaCor') &&
    isOptMap(data, 'brandColorImages')
  );
}

let bootstrapInFlight: { uid: string; promise: Promise<void> } | null = null;
let autoSyncInFlight: { uid: string; promise: Promise<number> } | null = null;

export async function ensureCmsDraftBootstrap(user: User): Promise<void> {
  if (bootstrapInFlight && bootstrapInFlight.uid === user.uid) {
    return bootstrapInFlight.promise;
  }
  const promise = runEnsureCmsDraftBootstrap(user).finally(() => {
    if (bootstrapInFlight?.promise === promise) {
      bootstrapInFlight = null;
    }
  });
  bootstrapInFlight = { uid: user.uid, promise };
  return promise;
}

async function runEnsureCmsDraftBootstrap(user: User): Promise<void> {
  const ownerId = user.uid;
  const draftRef = doc(db, 'storefront_draft', 'main');
  const pubRef = doc(db, 'public_storefront', 'published');

  const [draftSnap, pubSnap] = await Promise.all([
    getDoc(draftRef),
    getDoc(pubRef),
  ]);

  const catSeed = getDefaultCategoriesSeed(ownerId);
  const bannerSeed = getDefaultBannerSeed(ownerId);

  const draftRaw = draftSnap.exists()
    ? (draftSnap.data() as Record<string, unknown>)
    : undefined;
  const pubRaw = pubSnap.exists()
    ? (pubSnap.data() as Record<string, unknown>)
    : undefined;

  const draftNeedsCreateOrRepair = !draftSnap.exists() || !isValidDraftDocShape(draftRaw);
  const pubNeedsCreateOrRepair = !pubSnap.exists() || !isValidPublicSfDocShape(pubRaw);

  if (draftNeedsCreateOrRepair) {
    const baseDraft = buildEmptyDraft(ownerId);
    const mergedDraft = {
      ...baseDraft,
      publishStatus:
        draftRaw?.publishStatus === 'rascunho' ||
        draftRaw?.publishStatus === 'publicado' ||
        draftRaw?.publishStatus === 'agendado'
          ? draftRaw.publishStatus
          : baseDraft.publishStatus,
      scheduledPublishAt: trunc(String(draftRaw?.scheduledPublishAt ?? ''), 40),
      publishedVersion:
        typeof draftRaw?.publishedVersion === 'number' &&
        Number.isFinite(draftRaw.publishedVersion) &&
        draftRaw.publishedVersion >= 0
          ? draftRaw.publishedVersion
          : baseDraft.publishedVersion,
      lastPublishedAt: trunc(String(draftRaw?.lastPublishedAt ?? baseDraft.lastPublishedAt), 40),
      hiddenBaseProductIds: Array.isArray(draftRaw?.hiddenBaseProductIds)
        ? (draftRaw.hiddenBaseProductIds as unknown[])
            .filter((x): x is string => typeof x === 'string' && x.length > 0)
            .map((x) => x.slice(0, 128))
            .slice(0, 100)
        : [],
      home: isPlainMap(draftRaw?.home)
        ? { ...baseDraft.home, ...(draftRaw.home as Record<string, unknown>) }
        : baseDraft.home,
      texts: isPlainMap(draftRaw?.texts)
        ? { ...baseDraft.texts, ...(draftRaw.texts as Record<string, unknown>) }
        : baseDraft.texts,
      appearance: isPlainMap(draftRaw?.appearance)
        ? { ...baseDraft.appearance, ...(draftRaw.appearance as Record<string, unknown>) }
        : baseDraft.appearance,
      contacts: isPlainMap(draftRaw?.contacts)
        ? { ...baseDraft.contacts, ...(draftRaw.contacts as Record<string, unknown>) }
        : baseDraft.contacts,
    };

    try {
      if (draftSnap.exists()) {
        await deleteDoc(draftRef);
      }
      const batch = writeBatch(db);
      batch.set(draftRef, {
        ...mergedDraft,
        id: 'main',
        ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (!draftSnap.exists()) {
        const [existingCatsSnap, existingBannersSnap] = await Promise.all([
          getDocs(collection(db, 'storefront_categories')),
          getDocs(collection(db, 'storefront_banners')),
        ]);
        if (existingCatsSnap.empty) {
          for (const cat of catSeed) {
            batch.set(doc(db, 'storefront_categories', cat.id), {
              ...cat,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
        if (existingBannersSnap.empty) {
          batch.set(doc(db, 'storefront_banners', bannerSeed.id), {
            ...bannerSeed,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'storefront_draft/main');
    }
  }

  if (pubNeedsCreateOrRepair) {
    const baseDraft = buildEmptyDraft(ownerId);
    const sourceHome = isPlainMap(pubRaw?.home)
      ? { ...baseDraft.home, ...(pubRaw.home as Record<string, unknown>) }
      : isPlainMap(draftRaw?.home)
        ? { ...baseDraft.home, ...(draftRaw.home as Record<string, unknown>) }
        : baseDraft.home;
    const sourceTexts = isPlainMap(pubRaw?.texts)
      ? { ...baseDraft.texts, ...(pubRaw.texts as Record<string, unknown>) }
      : isPlainMap(draftRaw?.texts)
        ? { ...baseDraft.texts, ...(draftRaw.texts as Record<string, unknown>) }
        : baseDraft.texts;
    const sourceAppearance = isPlainMap(pubRaw?.appearance)
      ? { ...baseDraft.appearance, ...(pubRaw.appearance as Record<string, unknown>) }
      : isPlainMap(draftRaw?.appearance)
        ? { ...baseDraft.appearance, ...(draftRaw.appearance as Record<string, unknown>) }
        : baseDraft.appearance;
    const sourceContacts = isPlainMap(pubRaw?.contacts)
      ? { ...baseDraft.contacts, ...(pubRaw.contacts as Record<string, unknown>) }
      : isPlainMap(draftRaw?.contacts)
        ? { ...baseDraft.contacts, ...(draftRaw.contacts as Record<string, unknown>) }
        : baseDraft.contacts;

    const initialCategories: PublicCategorySanitized[] = Array.isArray(pubRaw?.categories)
      ? (pubRaw.categories as unknown[])
          .filter((c): c is PublicCategorySanitized => isPlainMap(c))
          .slice(0, 40)
      : catSeed.map((c) => ({
          id: c.id,
          name: c.name,
          description: c.description,
          imageUrl: c.imageUrl,
          order: c.order,
        }));

    const initialBanners: PublicBannerSanitized[] = Array.isArray(pubRaw?.banners)
      ? (pubRaw.banners as unknown[])
          .filter((b): b is PublicBannerSanitized => isPlainMap(b))
          .slice(0, 30)
      : [
          {
            id: bannerSeed.id,
            title: bannerSeed.title,
            subtitle: bannerSeed.subtitle,
            desktopImage: bannerSeed.desktopImage,
            mobileImage: bannerSeed.mobileImage,
            buttonText: bannerSeed.buttonText,
            buttonLink: bannerSeed.buttonLink,
            isPrimary: bannerSeed.isPrimary,
            order: bannerSeed.order,
          },
        ];

    try {
      if (pubSnap.exists()) {
        await deleteDoc(pubRef);
      }
      const batch = writeBatch(db);
      batch.set(pubRef, {
        id: 'published',
        ownerId,
        publishedVersion:
          typeof pubRaw?.publishedVersion === 'number' &&
          Number.isFinite(pubRaw.publishedVersion) &&
          pubRaw.publishedVersion >= 0
            ? pubRaw.publishedVersion
            : 1,
        cacheTimestamp: Date.now(),
        hiddenBaseProductIds: Array.isArray(pubRaw?.hiddenBaseProductIds)
          ? (pubRaw.hiddenBaseProductIds as unknown[])
              .filter((x): x is string => typeof x === 'string' && x.length > 0)
              .map((x) => x.slice(0, 128))
              .slice(0, 100)
          : Array.isArray(draftRaw?.hiddenBaseProductIds)
            ? (draftRaw.hiddenBaseProductIds as unknown[])
                .filter((x): x is string => typeof x === 'string' && x.length > 0)
                .map((x) => x.slice(0, 128))
                .slice(0, 100)
            : [],
        home: sourceHome,
        texts: sourceTexts,
        appearance: sourceAppearance,
        contacts: sourceContacts,
        banners: initialBanners,
        categories: initialCategories,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'public_storefront/published');
    }
  }
}

export async function saveCmsDraft(
  user: User,
  nextDraft: StorefrontCmsDraftDoc,
  previousDraft: StorefrontCmsDraftDoc | null,
  summary: string
): Promise<void> {
  const ownerId = user.uid;
  const draftRef = doc(db, 'storefront_draft', 'main');
  const existing = await getDoc(draftRef);
  const existingValid =
    existing.exists() && isValidDraftDocShape(existing.data() as Record<string, unknown>);

  if (existing.exists() && !existingValid) {
    try {
      await deleteDoc(draftRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'storefront_draft/main');
    }
  }

  const batch = writeBatch(db);
  const cleanSections = sanitizeDraftSections(nextDraft);
  const safeVersion =
    typeof nextDraft.publishedVersion === 'number' &&
    Number.isFinite(nextDraft.publishedVersion) &&
    nextDraft.publishedVersion >= 0
      ? nextDraft.publishedVersion
      : 1;

  const payload = {
    publishStatus: 'rascunho' as const,
    scheduledPublishAt: trunc(nextDraft.scheduledPublishAt, 40),
    publishedVersion: safeVersion,
    lastPublishedAt: trunc(nextDraft.lastPublishedAt, 40),
    ...cleanSections,
  };

  if (existingValid) {
    batch.update(draftRef, {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(draftRef, {
      id: 'main',
      ownerId,
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const revId = makeId('rev');
  batch.set(doc(db, 'storefront_revisions', revId), {
    id: revId,
    ownerId,
    adminUid: user.uid,
    adminEmail: getSafeAdminEmail(user),
    actionType: 'rascunho_vitrine',
    summary: trunc(summary, 500) || 'Rascunho da vitrine atualizado.',
    publishStatus: 'rascunho',
    previousSnapshotJson: previousDraft ? buildCompactRevisionJson(previousDraft) : '{}',
    nextSnapshotJson: buildCompactRevisionJson({ ...nextDraft, ...payload }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'storefront_draft/main');
  }
}

export async function publishStorefrontChanges(
  user: User,
  draft: StorefrontCmsDraftDoc,
  banners: StorefrontBannerDoc[],
  categories: StorefrontCategoryDoc[],
  options?: { scheduledAt?: string; summary?: string }
): Promise<{ scheduled: boolean; version: number }> {
  const ownerId = user.uid;
  const scheduledAt = options?.scheduledAt?.trim();
  const isFutureSchedule =
    Boolean(scheduledAt) && Date.parse(scheduledAt as string) > Date.now();

  const draftRef = doc(db, 'storefront_draft', 'main');
  const pubRef = doc(db, 'public_storefront', 'published');
  const storeInfoRef = doc(db, 'public_store_info', 'store_main');

  const [draftSnap, pubSnap, storeInfoSnap] = await Promise.all([
    getDoc(draftRef),
    getDoc(pubRef),
    getDoc(storeInfoRef),
  ]);

  const draftValid =
    draftSnap.exists() && isValidDraftDocShape(draftSnap.data() as Record<string, unknown>);
  const pubValid =
    pubSnap.exists() && isValidPublicSfDocShape(pubSnap.data() as Record<string, unknown>);
  const storeInfoValid =
    storeInfoSnap.exists() && isValidStoreInfoDocShape(storeInfoSnap.data() as Record<string, unknown>);

  try {
    if (draftSnap.exists() && !draftValid) await deleteDoc(draftRef);
    if (!isFutureSchedule && pubSnap.exists() && !pubValid) await deleteDoc(pubRef);
    if (!isFutureSchedule && storeInfoSnap.exists() && !storeInfoValid) await deleteDoc(storeInfoRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'public_storefront/published');
  }

  const batch = writeBatch(db);
  const currentVersion =
    typeof draft.publishedVersion === 'number' &&
    Number.isFinite(draft.publishedVersion) &&
    draft.publishedVersion >= 0
      ? draft.publishedVersion
      : 1;
  const nextVersion = currentVersion + (isFutureSchedule ? 0 : 1);
  const nowIso = new Date().toISOString();
  const cleanSections = sanitizeDraftSections(draft);

  const cleanDraftPayload = {
    publishStatus: isFutureSchedule ? ('agendado' as const) : ('publicado' as const),
    scheduledPublishAt: isFutureSchedule ? trunc(scheduledAt, 40) : '',
    publishedVersion: nextVersion,
    lastPublishedAt: isFutureSchedule ? trunc(draft.lastPublishedAt, 40) : nowIso,
    ...cleanSections,
  };

  if (draftValid) {
    batch.update(draftRef, { ...cleanDraftPayload, updatedAt: serverTimestamp() });
  } else {
    batch.set(draftRef, {
      id: 'main',
      ownerId,
      ...cleanDraftPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (!isFutureSchedule) {
    const activeBanners: PublicBannerSanitized[] = banners
      .filter(
        (b) =>
          b.status === 'ativo' &&
          isWithinScheduleWindow(b.startDate, b.endDate)
      )
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .slice(0, 30)
      .map((b, idx) => ({
        id: b.id,
        title: trunc(b.title, 180) || 'Banner A.S IMPORTS',
        subtitle: trunc(b.subtitle, 400),
        desktopImage: trunc(b.desktopImage, 400000),
        mobileImage: trunc(b.mobileImage, 400000),
        buttonText: trunc(b.buttonText, 80),
        buttonLink: trunc(b.buttonLink, 400),
        isPrimary: Boolean(b.isPrimary),
        order: Number.isFinite(b.order) ? Math.round(b.order) : idx + 1,
      }));

    const activeCategories: PublicCategorySanitized[] = categories
      .filter((c) => c.active)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .slice(0, 40)
      .map((c, idx) => ({
        id: c.id,
        name: trunc(c.name, 80) || 'Categoria',
        description: trunc(c.description, 500),
        imageUrl: trunc(c.imageUrl, 400000),
        order: Number.isFinite(c.order) ? Math.round(c.order) : idx + 1,
      }));

    const pubPayload = {
      publishedVersion: nextVersion,
      cacheTimestamp: Date.now(),
      hiddenBaseProductIds: cleanDraftPayload.hiddenBaseProductIds,
      home: cleanDraftPayload.home,
      texts: cleanDraftPayload.texts,
      appearance: cleanDraftPayload.appearance,
      contacts: cleanDraftPayload.contacts,
      banners: activeBanners,
      categories: activeCategories,
    };

    if (pubValid) {
      batch.update(pubRef, { ...pubPayload, updatedAt: serverTimestamp() });
    } else {
      batch.set(pubRef, {
        id: 'published',
        ownerId,
        ...pubPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const storeInfoPayload = {
      storeName: cleanSections.texts.commercialName || 'A.S IMPORTS',
      logoUrl: cleanSections.appearance.logoUrl,
      whatsappNumber: trunc(cleanSections.contacts.whatsappNumber.replace(/\D/g, ''), 30),
      whatsappDisplay: cleanSections.contacts.whatsappDisplay,
      instagramUrl: cleanSections.contacts.instagramActive
        ? cleanSections.contacts.instagramUrl
        : '',
      facebookUrl: cleanSections.contacts.facebookActive
        ? cleanSections.contacts.facebookUrl
        : '',
      deliveryInfo: cleanSections.texts.deliveryInfo,
    };

    if (storeInfoValid) {
      batch.update(storeInfoRef, { ...storeInfoPayload, updatedAt: serverTimestamp() });
    } else {
      batch.set(storeInfoRef, {
        id: 'store_main',
        ownerId,
        ...storeInfoPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  const revId = makeId('rev');
  batch.set(doc(db, 'storefront_revisions', revId), {
    id: revId,
    ownerId,
    adminUid: user.uid,
    adminEmail: getSafeAdminEmail(user),
    actionType: isFutureSchedule ? 'agendamento_publicacao' : 'publicacao_vitrine',
    summary: trunc(
      options?.summary ||
        (isFutureSchedule
          ? `Publicação agendada para ${scheduledAt}`
          : `Vitrine publicada (versão v${nextVersion})`),
      500
    ),
    publishStatus: isFutureSchedule ? 'agendado' : 'publicado',
    previousSnapshotJson: buildCompactRevisionJson(draft),
    nextSnapshotJson: buildCompactRevisionJson({
      ...draft,
      ...cleanDraftPayload,
    }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const logId = makeId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    id: logId,
    ownerId,
    operationType: isFutureSchedule ? 'vitrine_agendada' : 'vitrine_publicada',
    entityType: 'public_storefront',
    entityId: 'published',
    userId: user.uid,
    userEmail: trunc(user.email ?? '', 160),
    description: trunc(
      isFutureSchedule
        ? `Publicação da vitrine agendada para ${scheduledAt}.`
        : `Alterações da vitrine publicadas ao vivo (versão v${nextVersion}).`,
      600
    ),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { scheduled: isFutureSchedule, version: nextVersion };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'public_storefront/published');
  }
}

export async function unpublishScheduledOrRevertToDraft(
  user: User,
  draft: StorefrontCmsDraftDoc
): Promise<void> {
  await saveCmsDraft(
    user,
    { ...draft, publishStatus: 'rascunho', scheduledPublishAt: '' },
    draft,
    'Agendamento cancelado; alterações mantidas como rascunho.'
  );
}

export async function restoreCmsRevision(
  user: User,
  revision: StorefrontRevisionDoc,
  currentDraft: StorefrontCmsDraftDoc
): Promise<void> {
  let parsed: Partial<StorefrontCmsDraftDoc> = {};
  try {
    const rawJson =
      revision.nextSnapshotJson && revision.nextSnapshotJson !== '{}'
        ? revision.nextSnapshotJson
        : revision.previousSnapshotJson;
    parsed = JSON.parse(rawJson) as Partial<StorefrontCmsDraftDoc>;
  } catch {
    throw new Error('Não foi possível interpretar o snapshot desta revisão.');
  }

  const mergedCandidate: Partial<StorefrontCmsDraftDoc> = {
    ...currentDraft,
    hiddenBaseProductIds: parsed.hiddenBaseProductIds ?? currentDraft.hiddenBaseProductIds,
    home: parsed.home ? { ...currentDraft.home, ...parsed.home } : currentDraft.home,
    texts: parsed.texts ? { ...currentDraft.texts, ...parsed.texts } : currentDraft.texts,
    appearance: parsed.appearance
      ? {
          ...currentDraft.appearance,
          ...parsed.appearance,
          logoUrl: parsed.appearance.logoUrl || currentDraft.appearance.logoUrl,
          faviconUrl: parsed.appearance.faviconUrl || currentDraft.appearance.faviconUrl,
        }
      : currentDraft.appearance,
    contacts: parsed.contacts
      ? { ...currentDraft.contacts, ...parsed.contacts }
      : currentDraft.contacts,
  };
  const cleanSections = sanitizeDraftSections(mergedCandidate);

  const ownerId = user.uid;
  const draftRef = doc(db, 'storefront_draft', 'main');
  const existingSnap = await getDoc(draftRef);
  const existingValid =
    existingSnap.exists() && isValidDraftDocShape(existingSnap.data() as Record<string, unknown>);

  if (existingSnap.exists() && !existingValid) {
    try {
      await deleteDoc(draftRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'storefront_draft/main');
    }
  }

  const batch = writeBatch(db);
  const draftPayload = {
    publishStatus: 'rascunho' as const,
    scheduledPublishAt: '',
    publishedVersion:
      typeof currentDraft.publishedVersion === 'number' &&
      Number.isFinite(currentDraft.publishedVersion) &&
      currentDraft.publishedVersion >= 0
        ? currentDraft.publishedVersion
        : 1,
    lastPublishedAt: trunc(currentDraft.lastPublishedAt, 40),
    ...cleanSections,
  };

  if (existingValid) {
    batch.update(draftRef, {
      ...draftPayload,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(draftRef, {
      id: 'main',
      ownerId,
      ...draftPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const revId = makeId('rev');
  batch.set(doc(db, 'storefront_revisions', revId), {
    id: revId,
    ownerId,
    adminUid: user.uid,
    adminEmail: getSafeAdminEmail(user),
    actionType: 'restauracao_versao',
    summary: trunc(`Versão restaurada para rascunho a partir de: ${revision.summary}`, 500),
    publishStatus: 'restaurado',
    previousSnapshotJson: buildCompactRevisionJson(currentDraft),
    nextSnapshotJson: buildCompactRevisionJson({ ...currentDraft, ...draftPayload }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'storefront_draft/main');
  }
}

// ============================================================================
// Banners CRUD
// ============================================================================
export async function saveStorefrontBanner(
  user: User,
  payload: Omit<StorefrontBannerDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existing?: StorefrontBannerDoc
): Promise<string> {
  const id = existing?.id ?? makeId('ban');
  const safeStatus: StorefrontBannerDoc['status'] =
    payload.status === 'inativo' || payload.status === 'agendado' || payload.status === 'expirado'
      ? payload.status
      : 'ativo';
  const data = {
    title: trunc(payload.title, 180) || 'Banner A.S IMPORTS',
    subtitle: trunc(payload.subtitle, 400),
    desktopImage: trunc(payload.desktopImage, 400000),
    mobileImage: trunc(payload.mobileImage, 400000),
    buttonText: trunc(payload.buttonText, 80),
    buttonLink: trunc(payload.buttonLink, 400),
    startDate: trunc(payload.startDate, 30),
    endDate: trunc(payload.endDate, 30),
    status: safeStatus,
    order: Number.isFinite(payload.order) ? Math.round(payload.order) : 1,
    isPrimary: Boolean(payload.isPrimary),
  };

  const bannerRef = doc(db, 'storefront_banners', id);
  try {
    const snap = await getDoc(bannerRef);
    const valid = snap.exists() && isValidBannerDocShape(id, snap.data() as Record<string, unknown>);
    if (snap.exists() && !valid) {
      await deleteDoc(bannerRef);
    }
    if (valid) {
      await updateDoc(bannerRef, {
        ...data,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(bannerRef, {
        id,
        ownerId: user.uid,
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `storefront_banners/${id}`);
  }
}

export async function deleteStorefrontBanner(bannerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'storefront_banners', bannerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `storefront_banners/${bannerId}`);
  }
}

export async function reorderStorefrontBanners(
  banners: StorefrontBannerDoc[]
): Promise<void> {
  if (banners.length === 0) return;
  const batch = writeBatch(db);
  banners.forEach((b, idx) => {
    batch.update(doc(db, 'storefront_banners', b.id), {
      order: idx + 1,
      updatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'storefront_banners');
  }
}

// ============================================================================
// Categorias CRUD
// ============================================================================
export async function saveStorefrontCategory(
  user: User,
  payload: Omit<StorefrontCategoryDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existing?: StorefrontCategoryDoc
): Promise<string> {
  const id = existing?.id ?? makeId('cat');
  const data = {
    name: trunc(payload.name, 80),
    description: trunc(payload.description, 500),
    imageUrl: trunc(payload.imageUrl, 400000),
    order: Number.isFinite(payload.order) ? Math.round(payload.order) : 1,
    active: Boolean(payload.active),
  };
  if (!data.name) throw new Error('Informe o nome da categoria.');

  const catRef = doc(db, 'storefront_categories', id);
  try {
    const snap = await getDoc(catRef);
    const valid = snap.exists() && isValidCategoryDocShape(id, snap.data() as Record<string, unknown>);
    if (snap.exists() && !valid) {
      await deleteDoc(catRef);
    }
    if (valid) {
      await updateDoc(catRef, {
        ...data,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(catRef, {
        id,
        ownerId: user.uid,
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `storefront_categories/${id}`);
  }
}

export async function deleteStorefrontCategory(catId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'storefront_categories', catId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `storefront_categories/${catId}`);
  }
}

export async function reorderStorefrontCategories(
  categories: StorefrontCategoryDoc[]
): Promise<void> {
  if (categories.length === 0) return;
  const batch = writeBatch(db);
  categories.forEach((c, idx) => {
    batch.update(doc(db, 'storefront_categories', c.id), {
      order: idx + 1,
      updatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'storefront_categories');
  }
}

// ============================================================================
// Biblioteca de Imagens (Firebase Storage + Compressão Inteligente Fallback)
// ============================================================================
async function compressImageToDataUrl(file: File, maxDim = 1200): Promise<string> {
  if (file.type === 'image/svg+xml') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result ?? '');
        if (res.length > 360000) {
          reject(new Error('Arquivo SVG muito grande para armazenamento direto.'));
          return;
        }
        resolve(res);
      };
      reader.onerror = () => reject(new Error('Erro ao ler arquivo SVG.'));
      reader.readAsDataURL(file);
    });
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Imagem inválida ou corrompida.'));
      el.src = bitmapUrl;
    });

    const maxChars = 360000;
    let currentMaxDim = maxDim;

    for (let attempt = 0; attempt < 4; attempt++) {
      const scale = Math.min(1, currentMaxDim / Math.max(img.width, img.height, 1));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Não foi possível processar a imagem no navegador.');
      ctx.drawImage(img, 0, 0, width, height);

      let quality = 0.82;
      let out = canvas.toDataURL('image/webp', quality);
      while (out.length > maxChars && quality > 0.35) {
        quality -= 0.15;
        out = canvas.toDataURL('image/webp', quality);
      }
      if (out.length > maxChars) {
        out = canvas.toDataURL('image/jpeg', 0.65);
      }
      if (out.length <= maxChars) {
        return out;
      }
      currentMaxDim = Math.max(320, Math.round(currentMaxDim * 0.65));
    }

    throw new Error('Imagem ainda excede o limite após compressão. Reduza a resolução.');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function uploadStorefrontMediaFile(
  user: User,
  file: File,
  folder: MediaFolder
): Promise<StorefrontMediaDoc> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error(
      'Formato não suportado. Envie imagens JPG, PNG, WebP, GIF ou SVG.'
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Arquivo excede o limite máximo de 5 MB.');
  }

  const mediaId = makeId('med');
  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const path = `storefront/${user.uid}/${folder}/${mediaId}_${safeFileName}`;

  let finalUrl = '';
  let storagePath = '';
  let source: StorefrontMediaDoc['source'] = 'storage';

  try {
    const fileRef = storageRef(storage, path);
    await Promise.race([
      uploadBytes(fileRef, file, { contentType: file.type }),
      new Promise((_, reject) =>
        window.setTimeout(() => reject(new Error('storage_timeout')), 8000)
      ),
    ]);
    finalUrl = await getDownloadURL(fileRef);
    storagePath = path;
  } catch {
    // Fallback otimizado em WebP comprimido para que o upload funcione mesmo sem regras CORS no bucket
    finalUrl = await compressImageToDataUrl(file);
    source = 'inline';
  }

  const docData: Omit<StorefrontMediaDoc, 'createdAt' | 'updatedAt'> = {
    id: mediaId,
    ownerId: user.uid,
    name: trunc(file.name, 160) || 'imagem',
    url: trunc(finalUrl, 500000),
    storagePath: trunc(storagePath, 400),
    mimeType: trunc(file.type, 80),
    sizeBytes: file.size,
    folder,
    source,
  };

  try {
    await setDoc(doc(db, 'storefront_media', mediaId), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docData;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `storefront_media/${mediaId}`);
  }
}

export async function registerExternalMediaUrl(
  user: User,
  params: { name: string; url: string; folder: MediaFolder }
): Promise<StorefrontMediaDoc> {
  const cleanUrl = trunc(params.url, 500000);
  if (!cleanUrl) throw new Error('Informe uma URL válida para a imagem.');

  const mediaId = makeId('med');
  const docData: Omit<StorefrontMediaDoc, 'createdAt' | 'updatedAt'> = {
    id: mediaId,
    ownerId: user.uid,
    name: trunc(params.name || 'Imagem externa', 160),
    url: cleanUrl,
    storagePath: '',
    mimeType: 'image/external',
    sizeBytes: 0,
    folder: params.folder,
    source: 'url',
  };

  try {
    await setDoc(doc(db, 'storefront_media', mediaId), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docData;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `storefront_media/${mediaId}`);
  }
}

export async function deleteStorefrontMedia(mediaId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'storefront_media', mediaId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `storefront_media/${mediaId}`);
  }
}

// ============================================================================
// Importação automática & lossless dos produtos da vitrine para a administração
// ============================================================================
function extractAllRealImages(base: Product): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (url?: string) => {
    const clean = (url ?? '').trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push(trunc(clean, 400000));
  };

  push(base.imageUrl);
  (base.images ?? []).forEach(push);
  if (base.brandColorImages) {
    Object.values(base.brandColorImages).forEach((colorMap) => {
      Object.values(colorMap).forEach(push);
    });
  }
  return out.slice(0, 30);
}

function buildAdminProductFromBase(
  ownerId: string,
  base: Product,
  idx: number
): Omit<ProductDoc, 'createdAt' | 'updatedAt'> {
  const id = base.id.replace(/[^a-zA-Z0-9_-]/g, '_');
  const skuUpper = base.id.toUpperCase();
  const allImages = extractAllRealImages(base);
  const defaultImg =
    base.imageUrl?.trim() ||
    base.brandColorImages?.Nike?.Preto ||
    allImages[0] ||
    '';

  const hasOldPrice = typeof base.oldPrice === 'number' && base.oldPrice > base.price;
  const salePrice = hasOldPrice ? round2(base.oldPrice as number) : round2(base.price);
  const promoPrice = hasOldPrice ? round2(base.price) : 0;
  const hasBrandMatrix = Boolean(
    base.brandColorImages && Object.keys(base.brandColorImages).length > 0
  );
  const brandLabel =
    base.brands && base.brands.length === 1
      ? base.brands[0]
      : base.brands && base.brands.length > 1
        ? 'Multimarcas'
        : 'Não informada';

  return {
    id,
    ownerId,
    name: trunc(base.name, 180),
    sku: trunc(skuUpper, 80),
    barcode: '',
    category: trunc(base.category || 'Meias', 80),
    brand: trunc(brandLabel, 80),
    description: trunc(base.description, 1000),
    imageUrl: trunc(defaultImg, 400000),
    supplierId: '',
    supplierName: '',
    unitCost: 0,
    salePrice,
    stockQty: 0,
    minStock: 0,
    stockInformed: false,
    unit: base.pairCount && base.pairCount > 1 ? 'kit' : 'par',
    status: 'ativo',
    published: true,
    publicName: trunc(base.name, 180),
    publicDescription: trunc(base.description, 1000),
    publicImages: allImages,
    promoPrice,
    promoBadge: trunc(base.badge ?? '', 60),
    promoBadgeColor: trunc(base.badgeColor || '#C85A0D', 30),
    promoBadgeStyle: base.badgeStyle ?? 'solido',
    availability: base.availability ?? 'disponivel',
    featured: Boolean(base.featured),
    isNew: Boolean(base.isNew),
    isOffer: Boolean(base.isOffer || hasOldPrice),
    isBestSeller: Boolean(base.isBestSeller),
    displayOrder: base.displayOrder ?? idx + 1,
    scheduledPublishAt: '',
    showOnHome: base.showOnHome ?? true,
    showInCategory: base.showInCategory ?? true,
    showInOffers: base.showInOffers ?? Boolean(base.isOffer || hasOldPrice),
    showInNewArrivals: base.showInNewArrivals ?? Boolean(base.isNew),
    showInFeatured: base.showInFeatured ?? Boolean(base.featured),
    colors: base.colors ?? [],
    sizes: base.sizes ?? [],
    brands: base.brands ?? [],
    models: base.models ?? [],
    pairCount: base.pairCount ?? 1,
    priceNote: trunc(base.priceNote ?? '', 120),
    useBrandColorImages: hasBrandMatrix,
    ...(hasBrandMatrix ? { brandColorImages: base.brandColorImages } : {}),
  };
}

interface SyncWriteOp {
  docId: string;
  ref: ReturnType<typeof doc>;
  kind: 'set' | 'update';
  data: Record<string, unknown>;
  fullSetFallback?: Record<string, unknown>;
}

function dedupeRefs(refs: ReturnType<typeof doc>[]): ReturnType<typeof doc>[] {
  const seen = new Set<string>();
  const out: ReturnType<typeof doc>[] = [];
  for (const r of refs) {
    if (seen.has(r.path)) continue;
    seen.add(r.path);
    out.push(r);
  }
  return out;
}

function dedupeSyncOps(ops: SyncWriteOp[]): SyncWriteOp[] {
  const byPath = new Map<string, SyncWriteOp>();
  for (const op of ops) {
    byPath.set(op.ref.path, op);
  }
  return Array.from(byPath.values());
}

async function commitResilientSyncOps(
  preDeletes: ReturnType<typeof doc>[],
  ops: SyncWriteOp[],
  collectionName: 'products' | 'public_catalog',
  ownerId: string
): Promise<void> {
  const uniqueDeletes = dedupeRefs(preDeletes);
  const uniqueOps = dedupeSyncOps(ops);

  for (let i = 0; i < uniqueDeletes.length; i += 200) {
    const chunk = uniqueDeletes.slice(i, i + 200);
    try {
      const b = writeBatch(db);
      chunk.forEach((r) => b.delete(r));
      await b.commit();
    } catch {
      for (const r of chunk) {
        try {
          await deleteDoc(r);
        } catch (delErr) {
          handleFirestoreError(delErr, OperationType.DELETE, `${collectionName}/${r.id}`);
        }
      }
    }
  }

  for (let i = 0; i < uniqueOps.length; i += 200) {
    const chunk = uniqueOps.slice(i, i + 200);
    try {
      const b = writeBatch(db);
      chunk.forEach((op) => {
        if (op.kind === 'set') {
          b.set(op.ref, op.data);
        } else {
          b.update(op.ref, op.data);
        }
      });
      await b.commit();
    } catch {
      for (const op of chunk) {
        try {
          if (op.kind === 'set') {
            await setDoc(op.ref, op.data);
          } else {
            await updateDoc(op.ref, op.data);
          }
        } catch (opErr) {
          const fallbackPayload =
            op.fullSetFallback ?? (op.kind === 'set' ? op.data : undefined);
          if (fallbackPayload) {
            try {
              await deleteDoc(op.ref);
            } catch {
              // Se não existir ou não puder deletar antes, tenta recriar e reporta erro real abaixo
            }
            try {
              await setDoc(op.ref, {
                ...fallbackPayload,
                id: op.docId,
                ownerId,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              continue;
            } catch (retryErr) {
              handleFirestoreError(
                retryErr,
                OperationType.WRITE,
                `${collectionName}/${op.docId}`
              );
            }
          }
          handleFirestoreError(opErr, OperationType.WRITE, `${collectionName}/${op.docId}`);
        }
      }
    }
  }
}

export async function autoSyncStorefrontProducts(user: User): Promise<number> {
  if (autoSyncInFlight && autoSyncInFlight.uid === user.uid) {
    return autoSyncInFlight.promise;
  }
  const promise = runAutoSyncStorefrontProducts(user).finally(() => {
    if (autoSyncInFlight?.promise === promise) {
      autoSyncInFlight = null;
    }
  });
  autoSyncInFlight = { uid: user.uid, promise };
  return promise;
}

async function runAutoSyncStorefrontProducts(user: User): Promise<number> {
  const ownerId = user.uid;
  await ensureCmsDraftBootstrap(user);

  const [prodSnap, kitSnap, pubCatSnap, draftSnap, pubSfSnap] = await Promise.all([
    getDocs(collection(db, 'products')),
    getDocs(collection(db, 'kits')),
    getDocs(collection(db, 'public_catalog')),
    getDoc(doc(db, 'storefront_draft', 'main')),
    getDoc(doc(db, 'public_storefront', 'published')),
  ]);

  const existingProducts: Array<{ snapId: string; doc: ProductDoc; raw: Record<string, unknown> }> =
    prodSnap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      return {
        snapId: d.id,
        doc: { ...(raw as unknown as ProductDoc), id: String(raw.id || d.id) },
        raw,
      };
    });

  const existingKitIds = new Set(
    kitSnap.docs.map((d) => String((d.data() as Partial<KitDoc>).id || d.id).toLowerCase())
  );
  const existingPubCatalogMap = new Map<
    string,
    { snapId: string; item: PublicCatalogItem; raw: Record<string, unknown> }
  >();
  pubCatSnap.docs.forEach((d) => {
    const raw = d.data() as Record<string, unknown>;
    const item = { ...(raw as unknown as PublicCatalogItem), id: String(raw.id || d.id) };
    existingPubCatalogMap.set(d.id.toLowerCase(), { snapId: d.id, item, raw });
    if (item.id.toLowerCase() !== d.id.toLowerCase()) {
      existingPubCatalogMap.set(item.id.toLowerCase(), { snapId: d.id, item, raw });
    }
  });

  const existingById = new Map<string, { snapId: string; doc: ProductDoc; raw: Record<string, unknown> }>();
  const existingBySku = new Map<string, { snapId: string; doc: ProductDoc; raw: Record<string, unknown> }>();
  const existingByName = new Map<string, { snapId: string; doc: ProductDoc; raw: Record<string, unknown> }>();
  existingProducts.forEach((entry) => {
    existingById.set(entry.snapId.toLowerCase(), entry);
    existingById.set(entry.doc.id.toLowerCase(), entry);
    const skuKey = String(entry.doc.sku ?? '').trim().toLowerCase();
    if (skuKey) existingBySku.set(skuKey, entry);
    const nameKey = String(entry.doc.name ?? '').trim().toLowerCase();
    if (nameKey) existingByName.set(nameKey, entry);
  });

  const draftHidden = Array.isArray(draftSnap.data()?.hiddenBaseProductIds)
    ? (draftSnap.data()?.hiddenBaseProductIds as string[])
    : [];
  const pubHidden = Array.isArray(pubSfSnap.data()?.hiddenBaseProductIds)
    ? (pubSfSnap.data()?.hiddenBaseProductIds as string[])
    : [];
  const rawHiddenSet = new Set([...draftHidden, ...pubHidden]);
  // Se a coleção products estiver vazia, ignora hiddenBaseProductIds antigo para restaurar automaticamente os produtos da vitrine no painel
  const hiddenSet = existingProducts.length === 0 ? new Set<string>() : rawHiddenSet;

  const prodPreDeletes: ReturnType<typeof doc>[] = [];
  const pubCatPreDeletes: ReturnType<typeof doc>[] = [];
  const prodOps: SyncWriteOp[] = [];
  const pubCatOps: SyncWriteOp[] = [];
  let importedCount = 0;
  const hiddenToAdd = new Set<string>();

  PRODUCTS.forEach((base, idx) => {
    const sanitizedId = base.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    const matchedEntry =
      existingById.get(base.id.toLowerCase()) ||
      existingById.get(sanitizedId.toLowerCase()) ||
      existingBySku.get(base.id.toLowerCase()) ||
      existingBySku.get(sanitizedId.toLowerCase()) ||
      existingByName.get(base.name.trim().toLowerCase());

    if (matchedEntry) {
      const match = matchedEntry.doc;
      const matchRef = doc(db, 'products', matchedEntry.snapId);
      const matchIsValid = isValidProductDocShape(matchedEntry.snapId, matchedEntry.raw);

      const needsPairCount = match.pairCount === undefined && base.pairCount !== undefined;
      const needsPriceNote = match.priceNote === undefined && base.priceNote !== undefined;
      const needsMatrix =
        match.brandColorImages === undefined &&
        match.useBrandColorImages !== false &&
        Boolean(base.brandColorImages);
      const allBaseImgs = extractAllRealImages(base);
      const needsGallery =
        (match.publicImages?.length ?? 0) <= 1 &&
        allBaseImgs.length > 1 &&
        match.useBrandColorImages !== false;

      const fallbackBase = buildAdminProductFromBase(ownerId, base, idx);
      const safeSnapId = isValidFirestoreId(matchedEntry.snapId)
        ? matchedEntry.snapId
        : fallbackBase.id;

      const cleanStrArr = (arr: unknown, maxItems: number, maxLen: number, fallback: string[]) =>
        Array.isArray(arr)
          ? arr
              .filter((x): x is string => typeof x === 'string')
              .map((x) => trunc(x, maxLen))
              .filter(Boolean)
              .slice(0, maxItems)
          : fallback;

      const safePubImages = cleanStrArr(match.publicImages, 30, 400000, fallbackBase.publicImages ?? []);
      const safeBrandMap =
        match.useBrandColorImages === false
          ? undefined
          : sanitizeBrandColorImagesMap(
              isPlainMap(match.brandColorImages)
                ? (match.brandColorImages as Record<string, Record<string, string>>)
                : isPlainMap(base.brandColorImages)
                  ? (base.brandColorImages as Record<string, Record<string, string>>)
                  : undefined
            );

      const safeSalePrice =
        typeof match.salePrice === 'number' && Number.isFinite(match.salePrice) && match.salePrice >= 0
          ? round2(match.salePrice)
          : fallbackBase.salePrice;
      const safePromoPriceRaw =
        typeof match.promoPrice === 'number' && Number.isFinite(match.promoPrice) && match.promoPrice >= 0
          ? round2(match.promoPrice)
          : fallbackBase.promoPrice ?? 0;
      const safePromoPrice =
        safePromoPriceRaw > 0 && safePromoPriceRaw < safeSalePrice ? safePromoPriceRaw : 0;

      const { brandColorImages: _dropBaseMatrix, ...fallbackWithoutMatrix } = fallbackBase;
      const repairedBase: Record<string, unknown> = {
        ...fallbackWithoutMatrix,
        id: safeSnapId,
        ownerId,
        name: trunc(String(match.name || fallbackBase.name), 180) || fallbackBase.name,
        sku: trunc(String(match.sku || fallbackBase.sku), 80) || fallbackBase.sku,
        barcode: trunc(typeof match.barcode === 'string' ? match.barcode : '', 80),
        category: trunc(String(match.category || fallbackBase.category), 80) || fallbackBase.category,
        brand: trunc(String(match.brand || fallbackBase.brand), 80) || fallbackBase.brand,
        description: trunc(
          typeof match.description === 'string' ? match.description : fallbackBase.description ?? '',
          1000
        ),
        imageUrl: trunc(
          typeof match.imageUrl === 'string' ? match.imageUrl : fallbackBase.imageUrl ?? '',
          400000
        ),
        supplierId: trunc(typeof match.supplierId === 'string' ? match.supplierId : '', 128),
        supplierName: trunc(typeof match.supplierName === 'string' ? match.supplierName : '', 150),
        unit: trunc(String(match.unit || fallbackBase.unit), 20) || fallbackBase.unit,
        unitCost:
          typeof match.unitCost === 'number' && Number.isFinite(match.unitCost) && match.unitCost >= 0
            ? round2(match.unitCost)
            : 0,
        salePrice: safeSalePrice,
        stockQty:
          typeof match.stockQty === 'number' && Number.isFinite(match.stockQty)
            ? match.stockQty
            : 0,
        minStock:
          typeof match.minStock === 'number' && Number.isFinite(match.minStock) && match.minStock >= 0
            ? match.minStock
            : 0,
        status: match.status === 'inativo' ? 'inativo' : 'ativo',
        published: typeof match.published === 'boolean' ? match.published : true,
        publicName:
          trunc(String(match.publicName || match.name || fallbackBase.name), 180) || fallbackBase.name,
        publicDescription: trunc(
          typeof match.publicDescription === 'string'
            ? match.publicDescription
            : typeof match.description === 'string'
              ? match.description
              : fallbackBase.publicDescription ?? '',
          1000
        ),
        publicImages: safePubImages.length > 0 ? safePubImages : fallbackBase.publicImages,
        promoPrice: safePromoPrice,
        promoBadge: trunc(typeof match.promoBadge === 'string' ? match.promoBadge : fallbackBase.promoBadge ?? '', 60),
        promoBadgeColor:
          trunc(
            typeof match.promoBadgeColor === 'string' && match.promoBadgeColor.trim()
              ? match.promoBadgeColor
              : fallbackBase.promoBadgeColor || '#C85A0D',
            30
          ) || '#C85A0D',
        promoBadgeStyle:
          match.promoBadgeStyle === 'contorno' || match.promoBadgeStyle === 'suave'
            ? match.promoBadgeStyle
            : 'solido',
        availability:
          match.availability === 'sob_encomenda' || match.availability === 'indisponivel'
            ? match.availability
            : 'disponivel',
        featured: typeof match.featured === 'boolean' ? match.featured : Boolean(fallbackBase.featured),
        isNew: typeof match.isNew === 'boolean' ? match.isNew : Boolean(fallbackBase.isNew),
        isOffer: typeof match.isOffer === 'boolean' ? match.isOffer : Boolean(fallbackBase.isOffer),
        isBestSeller:
          typeof match.isBestSeller === 'boolean' ? match.isBestSeller : Boolean(fallbackBase.isBestSeller),
        displayOrder:
          typeof match.displayOrder === 'number' && Number.isFinite(match.displayOrder)
            ? Math.round(match.displayOrder)
            : fallbackBase.displayOrder ?? idx + 1,
        scheduledPublishAt: trunc(
          typeof match.scheduledPublishAt === 'string' ? match.scheduledPublishAt : '',
          40
        ),
        showOnHome: typeof match.showOnHome === 'boolean' ? match.showOnHome : fallbackBase.showOnHome ?? true,
        showInCategory:
          typeof match.showInCategory === 'boolean' ? match.showInCategory : fallbackBase.showInCategory ?? true,
        showInOffers:
          typeof match.showInOffers === 'boolean' ? match.showInOffers : Boolean(fallbackBase.showInOffers),
        showInNewArrivals:
          typeof match.showInNewArrivals === 'boolean'
            ? match.showInNewArrivals
            : Boolean(fallbackBase.showInNewArrivals),
        showInFeatured:
          typeof match.showInFeatured === 'boolean'
            ? match.showInFeatured
            : Boolean(fallbackBase.showInFeatured),
        colors: cleanStrArr(match.colors, 30, 60, fallbackBase.colors ?? []),
        sizes: cleanStrArr(match.sizes, 30, 60, fallbackBase.sizes ?? []),
        brands: cleanStrArr(match.brands, 30, 60, fallbackBase.brands ?? []),
        models: cleanStrArr(match.models, 30, 60, fallbackBase.models ?? []),
        pairCount:
          typeof match.pairCount === 'number' && Number.isFinite(match.pairCount) && match.pairCount > 0
            ? Math.round(match.pairCount)
            : fallbackBase.pairCount ?? 1,
        priceNote: trunc(
          typeof match.priceNote === 'string' ? match.priceNote : fallbackBase.priceNote ?? '',
          120
        ),
        stockInformed:
          typeof match.stockInformed === 'boolean' ? match.stockInformed : Boolean(fallbackBase.stockInformed),
        useBrandColorImages:
          typeof match.useBrandColorImages === 'boolean'
            ? match.useBrandColorImages && Boolean(safeBrandMap)
            : Boolean(safeBrandMap),
        ...(safeBrandMap ? { brandColorImages: safeBrandMap } : {}),
      };

      if (!matchIsValid || needsPairCount || needsPriceNote || needsMatrix || needsGallery) {
        if (!matchIsValid) {
          const targetRef = doc(db, 'products', safeSnapId);
          if (isValidFirestoreId(matchedEntry.snapId)) {
            prodPreDeletes.push(matchRef);
          }
          prodOps.push({
            docId: safeSnapId,
            ref: targetRef,
            kind: 'set',
            data: {
              ...repairedBase,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            fullSetFallback: repairedBase,
          });
        } else {
          const patch: Record<string, unknown> = {
            updatedAt: serverTimestamp(),
          };
          if (needsPairCount) patch.pairCount = base.pairCount;
          if (needsPriceNote) patch.priceNote = trunc(base.priceNote, 120);
          if (needsMatrix && base.brandColorImages) {
            const sanitizedMatrix = sanitizeBrandColorImagesMap(base.brandColorImages);
            if (sanitizedMatrix) {
              patch.brandColorImages = sanitizedMatrix;
              patch.useBrandColorImages = true;
            }
          }
          if (needsGallery) patch.publicImages = allBaseImgs;

          prodOps.push({
            docId: matchedEntry.snapId,
            ref: matchRef,
            kind: 'update',
            data: patch,
            fullSetFallback: {
              ...repairedBase,
              ...(patch.pairCount !== undefined ? { pairCount: patch.pairCount } : {}),
              ...(patch.priceNote !== undefined ? { priceNote: patch.priceNote } : {}),
              ...(patch.brandColorImages !== undefined
                ? { brandColorImages: patch.brandColorImages, useBrandColorImages: true }
                : {}),
              ...(patch.publicImages !== undefined ? { publicImages: patch.publicImages } : {}),
            },
          });
        }
      }

      // Garante sincronização contínua com public_catalog para produtos publicados/ativos
      const pubEntry =
        existingPubCatalogMap.get(matchedEntry.snapId.toLowerCase()) ||
        existingPubCatalogMap.get(safeSnapId.toLowerCase());
      const effectiveStatus = match.status === 'inativo' ? 'inativo' : 'ativo';
      const effectivePublished =
        typeof match.published === 'boolean' ? match.published : true;

      const targetPubId =
        pubEntry && isValidFirestoreId(pubEntry.snapId) ? pubEntry.snapId : safeSnapId;
      const pubRef = doc(db, 'public_catalog', targetPubId);
      const rebuiltPub = buildSanitizedPublicItemPayload({
        tipo: (match.pairCount ?? base.pairCount ?? 1) > 1 ? 'kit' : 'produto',
        published: true,
        status: 'ativo',
        nomeComercial: trunc(String(match.publicName || match.name || fallbackBase.name), 180),
        descricaoComercial: trunc(
          String(match.publicDescription ?? match.description ?? fallbackBase.publicDescription ?? ''),
          1000
        ),
        imagem: trunc(String(match.imageUrl || fallbackBase.imageUrl || ''), 400000),
        imagens: needsGallery ? allBaseImgs : safePubImages.length > 0 ? safePubImages : fallbackBase.publicImages,
        precoVenda: safeSalePrice,
        precoPromocional: safePromoPrice,
        etiqueta: match.promoBadge ?? fallbackBase.promoBadge,
        etiquetaCor: match.promoBadgeColor ?? fallbackBase.promoBadgeColor,
        etiquetaEstilo: match.promoBadgeStyle ?? fallbackBase.promoBadgeStyle,
        disponibilidade: match.availability ?? fallbackBase.availability,
        categoria: match.category || fallbackBase.category,
        marca: match.brand || fallbackBase.brand,
        destaque: match.featured ?? fallbackBase.featured,
        novidade: match.isNew ?? fallbackBase.isNew,
        oferta: match.isOffer ?? fallbackBase.isOffer,
        maisVendido: match.isBestSeller ?? fallbackBase.isBestSeller,
        exibirNaHome: match.showOnHome ?? true,
        exibirNaCategoria: match.showInCategory ?? true,
        exibirEmOfertas: match.showInOffers ?? fallbackBase.showInOffers,
        exibirEmNovidades: match.showInNewArrivals ?? fallbackBase.showInNewArrivals,
        exibirEmDestaques: match.showInFeatured ?? fallbackBase.showInFeatured,
        ordem: match.displayOrder ?? fallbackBase.displayOrder,
        sku: match.sku || fallbackBase.sku,
        cores: cleanStrArr(match.colors, 30, 60, fallbackBase.colors ?? []),
        tamanhos: cleanStrArr(match.sizes, 30, 60, fallbackBase.sizes ?? []),
        marcas: cleanStrArr(match.brands, 30, 60, fallbackBase.brands ?? []),
        modelos: cleanStrArr(match.models, 30, 60, fallbackBase.models ?? []),
        pairCount: match.pairCount ?? base.pairCount,
        priceNote: match.priceNote ?? base.priceNote,
        usarFotosPorMarcaCor: match.useBrandColorImages ?? fallbackBase.useBrandColorImages,
        brandColorImages: safeBrandMap,
      });

      if (effectivePublished && effectiveStatus === 'ativo') {
        const needsPubCreateOrRepair =
          !pubEntry || !isValidPublicCatDocShape(pubEntry.snapId, pubEntry.raw);
        if (needsPubCreateOrRepair) {
          if (pubEntry && isValidFirestoreId(pubEntry.snapId)) {
            pubCatPreDeletes.push(pubRef);
          }
          pubCatOps.push({
            docId: targetPubId,
            ref: pubRef,
            kind: 'set',
            data: {
              id: targetPubId,
              ownerId,
              ...rebuiltPub,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            fullSetFallback: {
              id: targetPubId,
              ...rebuiltPub,
            },
          });
        } else if (needsPairCount || needsPriceNote || needsMatrix || needsGallery) {
          const pubPatch: Record<string, unknown> = {
            updatedAt: serverTimestamp(),
          };
          if (needsPairCount) {
            pubPatch.pairCount = base.pairCount;
            pubPatch.tipo = base.pairCount && base.pairCount > 1 ? 'kit' : 'produto';
          }
          if (needsPriceNote) pubPatch.priceNote = trunc(base.priceNote, 120);
          if (needsMatrix && base.brandColorImages) {
            const sanitizedMatrix = sanitizeBrandColorImagesMap(base.brandColorImages);
            if (sanitizedMatrix) {
              pubPatch.brandColorImages = sanitizedMatrix;
              pubPatch.usarFotosPorMarcaCor = true;
            }
          }
          if (needsGallery) pubPatch.imagens = allBaseImgs;
          pubCatOps.push({
            docId: pubEntry.snapId,
            ref: doc(db, 'public_catalog', pubEntry.snapId),
            kind: 'update',
            data: pubPatch,
            fullSetFallback: {
              id: pubEntry.snapId,
              ...rebuiltPub,
            },
          });
        }
      } else if (pubEntry && isValidFirestoreId(pubEntry.snapId)) {
        pubCatPreDeletes.push(doc(db, 'public_catalog', pubEntry.snapId));
      }

      if (!rawHiddenSet.has(base.id)) {
        hiddenToAdd.add(base.id);
      }
      return;
    }

    // Se já foi marcado como oculto/excluído manualmente (com outros produtos já existentes), não recria
    if (hiddenSet.has(base.id)) {
      return;
    }

    const prodData = buildAdminProductFromBase(ownerId, base, idx);
    prodOps.push({
      docId: prodData.id,
      ref: doc(db, 'products', prodData.id),
      kind: 'set',
      data: {
        ...prodData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      fullSetFallback: prodData,
    });

    const pubPayload = buildSanitizedPublicItemPayload({
      tipo: prodData.pairCount && prodData.pairCount > 1 ? 'kit' : 'produto',
      published: true,
      status: 'ativo',
      nomeComercial: prodData.publicName ?? prodData.name,
      descricaoComercial: prodData.publicDescription,
      imagem: prodData.imageUrl,
      imagens: prodData.publicImages,
      precoVenda: prodData.salePrice,
      precoPromocional: prodData.promoPrice,
      etiqueta: prodData.promoBadge,
      etiquetaCor: prodData.promoBadgeColor,
      etiquetaEstilo: prodData.promoBadgeStyle,
      disponibilidade: prodData.availability,
      categoria: prodData.category,
      marca: prodData.brand,
      destaque: prodData.featured,
      novidade: prodData.isNew,
      oferta: prodData.isOffer,
      maisVendido: prodData.isBestSeller,
      exibirNaHome: prodData.showOnHome,
      exibirNaCategoria: prodData.showInCategory,
      exibirEmOfertas: prodData.showInOffers,
      exibirEmNovidades: prodData.showInNewArrivals,
      exibirEmDestaques: prodData.showInFeatured,
      ordem: prodData.displayOrder,
      sku: prodData.sku,
      cores: prodData.colors,
      tamanhos: prodData.sizes,
      marcas: prodData.brands,
      modelos: prodData.models,
      pairCount: prodData.pairCount,
      priceNote: prodData.priceNote,
      usarFotosPorMarcaCor: prodData.useBrandColorImages,
      brandColorImages: prodData.brandColorImages,
    });

    const pubExisting = existingPubCatalogMap.get(prodData.id.toLowerCase());
    if (pubExisting && isValidPublicCatDocShape(pubExisting.snapId, pubExisting.raw)) {
      pubCatOps.push({
        docId: pubExisting.snapId,
        ref: doc(db, 'public_catalog', pubExisting.snapId),
        kind: 'update',
        data: {
          ...pubPayload,
          updatedAt: serverTimestamp(),
        },
        fullSetFallback: {
          id: pubExisting.snapId,
          ...pubPayload,
        },
      });
    } else {
      if (pubExisting && isValidFirestoreId(pubExisting.snapId)) {
        pubCatPreDeletes.push(doc(db, 'public_catalog', pubExisting.snapId));
      }
      pubCatOps.push({
        docId: prodData.id,
        ref: doc(db, 'public_catalog', prodData.id),
        kind: 'set',
        data: {
          id: prodData.id,
          ownerId,
          ...pubPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        fullSetFallback: {
          id: prodData.id,
          ...pubPayload,
        },
      });
    }

    existingById.set(prodData.id.toLowerCase(), {
      snapId: prodData.id,
      doc: prodData as ProductDoc,
      raw: prodData as unknown as Record<string, unknown>,
    });
    hiddenToAdd.add(base.id);
    importedCount += 1;
  });

  // Garante também que qualquer item existente em public_catalog sem registro em products/kits apareça no admin
  pubCatSnap.docs.forEach((d) => {
    const rawPub = d.data() as Record<string, unknown>;
    const pubItem = rawPub as unknown as PublicCatalogItem;
    const rawId = String(pubItem.id || d.id).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    if (!rawId) return;
    const key = rawId.toLowerCase();
    if (
      existingById.has(key) ||
      existingById.has(d.id.toLowerCase()) ||
      existingKitIds.has(key) ||
      existingKitIds.has(d.id.toLowerCase())
    ) {
      return;
    }

    const safeSalePrice =
      typeof pubItem.precoVenda === 'number' && Number.isFinite(pubItem.precoVenda)
        ? round2(Math.max(0, pubItem.precoVenda))
        : 0;
    const safePromo =
      typeof pubItem.precoPromocional === 'number' && Number.isFinite(pubItem.precoPromocional)
        ? round2(Math.max(0, pubItem.precoPromocional))
        : 0;

    const cleanPubArr = (arr: unknown, maxLen: number) =>
      Array.isArray(arr)
        ? arr
            .filter((x): x is string => typeof x === 'string')
            .map((x) => trunc(x, maxLen))
            .filter(Boolean)
            .slice(0, 30)
        : [];

    const firstPubGalleryImg = Array.isArray(pubItem.imagens)
      ? pubItem.imagens.find((x): x is string => typeof x === 'string' && x.trim().length > 0) ?? ''
      : '';
    const sanitizedPubMatrix = isPlainMap(pubItem.brandColorImages)
      ? sanitizeBrandColorImagesMap(pubItem.brandColorImages as Record<string, Record<string, string>>)
      : undefined;

    const prodFromPub: Omit<ProductDoc, 'createdAt' | 'updatedAt'> = {
      id: rawId,
      ownerId,
      name: trunc(String(pubItem.nomeComercial ?? ''), 180) || `Produto ${rawId}`,
      sku: trunc(String(pubItem.sku || rawId.toUpperCase()), 80) || rawId.toUpperCase(),
      barcode: '',
      category: trunc(String(pubItem.categoria || 'Meias'), 80) || 'Meias',
      brand: trunc(String(pubItem.marca || 'Não informada'), 80) || 'Não informada',
      description: trunc(String(pubItem.descricaoComercial ?? ''), 1000),
      imageUrl: trunc(String(pubItem.imagem || firstPubGalleryImg || ''), 400000),
      supplierId: '',
      supplierName: '',
      unitCost: 0,
      salePrice: safeSalePrice,
      stockQty: 0,
      minStock: 0,
      stockInformed: false,
      unit: pubItem.pairCount && pubItem.pairCount > 1 ? 'kit' : 'par',
      status: 'ativo',
      published: Boolean(pubItem.publicado),
      publicName: trunc(String(pubItem.nomeComercial ?? ''), 180) || `Produto ${rawId}`,
      publicDescription: trunc(String(pubItem.descricaoComercial ?? ''), 1000),
      publicImages: cleanPubArr(pubItem.imagens, 400000),
      promoPrice: safePromo > 0 && safePromo < safeSalePrice ? safePromo : 0,
      promoBadge: trunc(String(pubItem.etiqueta ?? ''), 60),
      promoBadgeColor: trunc(String(pubItem.etiquetaCor || '#C85A0D'), 30) || '#C85A0D',
      promoBadgeStyle:
        pubItem.etiquetaEstilo === 'contorno' || pubItem.etiquetaEstilo === 'suave'
          ? pubItem.etiquetaEstilo
          : 'solido',
      availability:
        pubItem.disponibilidade === 'sob_encomenda' || pubItem.disponibilidade === 'indisponivel'
          ? pubItem.disponibilidade
          : 'disponivel',
      featured: Boolean(pubItem.destaque),
      isNew: Boolean(pubItem.novidade),
      isOffer: Boolean(pubItem.oferta),
      isBestSeller: Boolean(pubItem.maisVendido),
      displayOrder:
        typeof pubItem.ordem === 'number' && Number.isFinite(pubItem.ordem)
          ? Math.round(pubItem.ordem)
          : 100,
      scheduledPublishAt: trunc(String(pubItem.agendadoPara ?? ''), 40),
      showOnHome: pubItem.exibirNaHome ?? true,
      showInCategory: pubItem.exibirNaCategoria ?? true,
      showInOffers: pubItem.exibirEmOfertas ?? Boolean(pubItem.oferta),
      showInNewArrivals: pubItem.exibirEmNovidades ?? Boolean(pubItem.novidade),
      showInFeatured: pubItem.exibirEmDestaques ?? Boolean(pubItem.destaque),
      colors: cleanPubArr(pubItem.cores, 60),
      sizes: cleanPubArr(pubItem.tamanhos, 60),
      brands: cleanPubArr(pubItem.marcas, 60),
      models: cleanPubArr(pubItem.modelos, 60),
      ...(typeof pubItem.pairCount === 'number' && Number.isFinite(pubItem.pairCount) && pubItem.pairCount > 0
        ? { pairCount: Math.round(pubItem.pairCount) }
        : {}),
      ...(pubItem.priceNote ? { priceNote: trunc(String(pubItem.priceNote), 120) } : {}),
      ...(pubItem.usarFotosPorMarcaCor !== undefined
        ? { useBrandColorImages: Boolean(pubItem.usarFotosPorMarcaCor) && Boolean(sanitizedPubMatrix) }
        : {}),
      ...(sanitizedPubMatrix ? { brandColorImages: sanitizedPubMatrix } : {}),
    };

    existingById.set(key, {
      snapId: prodFromPub.id,
      doc: prodFromPub as ProductDoc,
      raw: prodFromPub as unknown as Record<string, unknown>,
    });

    prodOps.push({
      docId: prodFromPub.id,
      ref: doc(db, 'products', prodFromPub.id),
      kind: 'set',
      data: {
        ...prodFromPub,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      fullSetFallback: prodFromPub,
    });
    importedCount += 1;
  });

  await commitResilientSyncOps(prodPreDeletes, prodOps, 'products', ownerId);
  await commitResilientSyncOps(pubCatPreDeletes, pubCatOps, 'public_catalog', ownerId);

  if (hiddenToAdd.size > 0) {
    const mergedHidden = Array.from(new Set([...rawHiddenSet, ...hiddenToAdd])).slice(0, 100);
    if (draftSnap.exists() && isValidDraftDocShape(draftSnap.data() as Record<string, unknown>)) {
      try {
        await updateDoc(doc(db, 'storefront_draft', 'main'), {
          hiddenBaseProductIds: mergedHidden,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'storefront_draft/main');
      }
    }
    if (pubSfSnap.exists() && isValidPublicSfDocShape(pubSfSnap.data() as Record<string, unknown>)) {
      try {
        await updateDoc(doc(db, 'public_storefront', 'published'), {
          hiddenBaseProductIds: mergedHidden,
          cacheTimestamp: Date.now(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'public_storefront/published');
      }
    }
  }

  return importedCount;
}

export async function importBaseProductsToCms(
  user: User,
  existingProducts: ProductDoc[],
  currentDraft: StorefrontCmsDraftDoc | null
): Promise<number> {
  const ownerId = user.uid;
  await ensureCmsDraftBootstrap(user);

  const [pubCatSnap, prodSnap] = await Promise.all([
    getDocs(collection(db, 'public_catalog')),
    getDocs(collection(db, 'products')),
  ]);
  const existingPubMap = new Map<string, { snapId: string; raw: Record<string, unknown> }>();
  pubCatSnap.docs.forEach((d) => {
    existingPubMap.set(d.id.toLowerCase(), {
      snapId: d.id,
      raw: d.data() as Record<string, unknown>,
    });
  });

  const existingIds = new Set(existingProducts.map((p) => String(p.id ?? '').toLowerCase()));
  const existingSkus = new Set(existingProducts.map((p) => String(p.sku ?? '').toLowerCase()));
  const existingNames = new Set(existingProducts.map((p) => String(p.name ?? '').trim().toLowerCase()));

  const existingFirestoreSnapById = new Map<string, { snapId: string; raw: Record<string, unknown> }>();
  prodSnap.docs.forEach((d) => {
    const raw = d.data() as Record<string, unknown>;
    existingIds.add(d.id.toLowerCase());
    if (typeof raw.id === 'string') existingIds.add(raw.id.toLowerCase());
    if (typeof raw.sku === 'string' && raw.sku.trim()) existingSkus.add(raw.sku.toLowerCase());
    if (typeof raw.name === 'string' && raw.name.trim()) existingNames.add(raw.name.trim().toLowerCase());
    existingFirestoreSnapById.set(d.id.toLowerCase(), { snapId: d.id, raw });
  });

  const prodPreDeletes: ReturnType<typeof doc>[] = [];
  const prodOps: SyncWriteOp[] = [];
  const pubCatPreDeletes: ReturnType<typeof doc>[] = [];
  const pubCatOps: SyncWriteOp[] = [];
  let importedCount = 0;

  PRODUCTS.forEach((base, idx) => {
    const sanitizedId = base.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    const alreadyExists =
      existingIds.has(base.id.toLowerCase()) ||
      existingIds.has(sanitizedId.toLowerCase()) ||
      existingSkus.has(base.id.toLowerCase()) ||
      existingSkus.has(sanitizedId.toLowerCase()) ||
      existingNames.has(base.name.trim().toLowerCase());

    if (alreadyExists) {
      // Se já existe em products mas está faltando ou inválido em public_catalog (quando publicado), garante sincronia
      const remoteEntry =
        existingFirestoreSnapById.get(base.id.toLowerCase()) ||
        existingFirestoreSnapById.get(sanitizedId.toLowerCase());
      const existingPub = existingPubMap.get(sanitizedId.toLowerCase());
      if (remoteEntry) {
        const raw = remoteEntry.raw;
        const shouldBePub = raw.published !== false && raw.status !== 'inativo';
        if (shouldBePub && (!existingPub || !isValidPublicCatDocShape(existingPub.snapId, existingPub.raw))) {
          const fallbackBase = buildAdminProductFromBase(ownerId, base, idx);
          const sanitizedMatrix = isPlainMap(raw.brandColorImages)
            ? sanitizeBrandColorImagesMap(raw.brandColorImages as Record<string, Record<string, string>>)
            : fallbackBase.brandColorImages;
          const pubPayload = buildSanitizedPublicItemPayload({
            tipo: (typeof raw.pairCount === 'number' ? raw.pairCount : fallbackBase.pairCount ?? 1) > 1 ? 'kit' : 'produto',
            published: true,
            status: 'ativo',
            nomeComercial: String(raw.publicName || raw.name || fallbackBase.name),
            descricaoComercial: String(raw.publicDescription ?? raw.description ?? fallbackBase.publicDescription ?? ''),
            imagem: String(raw.imageUrl || fallbackBase.imageUrl || ''),
            imagens: Array.isArray(raw.publicImages) ? (raw.publicImages as string[]) : fallbackBase.publicImages,
            precoVenda: typeof raw.salePrice === 'number' ? raw.salePrice : fallbackBase.salePrice,
            precoPromocional: typeof raw.promoPrice === 'number' ? raw.promoPrice : fallbackBase.promoPrice,
            etiqueta: typeof raw.promoBadge === 'string' ? raw.promoBadge : fallbackBase.promoBadge,
            etiquetaCor: typeof raw.promoBadgeColor === 'string' ? raw.promoBadgeColor : fallbackBase.promoBadgeColor,
            etiquetaEstilo: raw.promoBadgeStyle === 'contorno' || raw.promoBadgeStyle === 'suave' ? raw.promoBadgeStyle : 'solido',
            disponibilidade: raw.availability === 'sob_encomenda' || raw.availability === 'indisponivel' ? raw.availability : 'disponivel',
            categoria: String(raw.category || fallbackBase.category),
            marca: String(raw.brand || fallbackBase.brand),
            destaque: typeof raw.featured === 'boolean' ? raw.featured : Boolean(fallbackBase.featured),
            novidade: typeof raw.isNew === 'boolean' ? raw.isNew : Boolean(fallbackBase.isNew),
            oferta: typeof raw.isOffer === 'boolean' ? raw.isOffer : Boolean(fallbackBase.isOffer),
            maisVendido: typeof raw.isBestSeller === 'boolean' ? raw.isBestSeller : Boolean(fallbackBase.isBestSeller),
            exibirNaHome: typeof raw.showOnHome === 'boolean' ? raw.showOnHome : true,
            exibirNaCategoria: typeof raw.showInCategory === 'boolean' ? raw.showInCategory : true,
            exibirEmOfertas: typeof raw.showInOffers === 'boolean' ? raw.showInOffers : Boolean(fallbackBase.showInOffers),
            exibirEmNovidades: typeof raw.showInNewArrivals === 'boolean' ? raw.showInNewArrivals : Boolean(fallbackBase.showInNewArrivals),
            exibirEmDestaques: typeof raw.showInFeatured === 'boolean' ? raw.showInFeatured : Boolean(fallbackBase.showInFeatured),
            ordem: typeof raw.displayOrder === 'number' ? raw.displayOrder : fallbackBase.displayOrder,
            sku: String(raw.sku || fallbackBase.sku),
            cores: Array.isArray(raw.colors) ? (raw.colors as string[]) : fallbackBase.colors,
            tamanhos: Array.isArray(raw.sizes) ? (raw.sizes as string[]) : fallbackBase.sizes,
            marcas: Array.isArray(raw.brands) ? (raw.brands as string[]) : fallbackBase.brands,
            modelos: Array.isArray(raw.models) ? (raw.models as string[]) : fallbackBase.models,
            pairCount: typeof raw.pairCount === 'number' ? raw.pairCount : fallbackBase.pairCount,
            priceNote: typeof raw.priceNote === 'string' ? raw.priceNote : fallbackBase.priceNote,
            usarFotosPorMarcaCor: typeof raw.useBrandColorImages === 'boolean' ? raw.useBrandColorImages : fallbackBase.useBrandColorImages,
            brandColorImages: sanitizedMatrix,
          });
          if (existingPub && isValidFirestoreId(existingPub.snapId)) {
            pubCatPreDeletes.push(doc(db, 'public_catalog', existingPub.snapId));
          }
          const targetPubId = isValidFirestoreId(remoteEntry.snapId) ? remoteEntry.snapId : fallbackBase.id;
          pubCatOps.push({
            docId: targetPubId,
            ref: doc(db, 'public_catalog', targetPubId),
            kind: 'set',
            data: {
              id: targetPubId,
              ownerId,
              ...pubPayload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            fullSetFallback: {
              id: targetPubId,
              ...pubPayload,
            },
          });
        }
      }
      return;
    }

    const prodData = buildAdminProductFromBase(ownerId, base, idx);
    const existingRemote = existingFirestoreSnapById.get(prodData.id.toLowerCase());
    if (existingRemote) {
      if (isValidProductDocShape(existingRemote.snapId, existingRemote.raw)) {
        const { id: _id, ownerId: _ownerId, ...updatable } = prodData;
        prodOps.push({
          docId: existingRemote.snapId,
          ref: doc(db, 'products', existingRemote.snapId),
          kind: 'update',
          data: {
            ...updatable,
            updatedAt: serverTimestamp(),
          },
          fullSetFallback: {
            ...prodData,
            id: existingRemote.snapId,
          },
        });
      } else {
        if (isValidFirestoreId(existingRemote.snapId)) {
          prodPreDeletes.push(doc(db, 'products', existingRemote.snapId));
        }
        prodOps.push({
          docId: prodData.id,
          ref: doc(db, 'products', prodData.id),
          kind: 'set',
          data: {
            ...prodData,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          fullSetFallback: prodData,
        });
      }
    } else {
      prodOps.push({
        docId: prodData.id,
        ref: doc(db, 'products', prodData.id),
        kind: 'set',
        data: {
          ...prodData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        fullSetFallback: prodData,
      });
    }

    const pubPayload = buildSanitizedPublicItemPayload({
      tipo: prodData.pairCount && prodData.pairCount > 1 ? 'kit' : 'produto',
      published: true,
      status: 'ativo',
      nomeComercial: prodData.publicName ?? prodData.name,
      descricaoComercial: prodData.publicDescription,
      imagem: prodData.imageUrl,
      imagens: prodData.publicImages,
      precoVenda: prodData.salePrice,
      precoPromocional: prodData.promoPrice,
      etiqueta: prodData.promoBadge,
      etiquetaCor: prodData.promoBadgeColor,
      etiquetaEstilo: prodData.promoBadgeStyle,
      disponibilidade: prodData.availability,
      categoria: prodData.category,
      marca: prodData.brand,
      destaque: prodData.featured,
      novidade: prodData.isNew,
      oferta: prodData.isOffer,
      maisVendido: prodData.isBestSeller,
      exibirNaHome: prodData.showOnHome,
      exibirNaCategoria: prodData.showInCategory,
      exibirEmOfertas: prodData.showInOffers,
      exibirEmNovidades: prodData.showInNewArrivals,
      exibirEmDestaques: prodData.showInFeatured,
      ordem: prodData.displayOrder,
      sku: prodData.sku,
      cores: prodData.colors,
      tamanhos: prodData.sizes,
      marcas: prodData.brands,
      modelos: prodData.models,
      pairCount: prodData.pairCount,
      priceNote: prodData.priceNote,
      usarFotosPorMarcaCor: prodData.useBrandColorImages,
      brandColorImages: prodData.brandColorImages,
    });

    const existingPub = existingPubMap.get(prodData.id.toLowerCase());
    if (existingPub && isValidPublicCatDocShape(existingPub.snapId, existingPub.raw)) {
      pubCatOps.push({
        docId: existingPub.snapId,
        ref: doc(db, 'public_catalog', existingPub.snapId),
        kind: 'update',
        data: {
          ...pubPayload,
          updatedAt: serverTimestamp(),
        },
        fullSetFallback: {
          id: existingPub.snapId,
          ...pubPayload,
        },
      });
    } else {
      if (existingPub && isValidFirestoreId(existingPub.snapId)) {
        pubCatPreDeletes.push(doc(db, 'public_catalog', existingPub.snapId));
      }
      pubCatOps.push({
        docId: prodData.id,
        ref: doc(db, 'public_catalog', prodData.id),
        kind: 'set',
        data: {
          id: prodData.id,
          ownerId,
          ...pubPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        fullSetFallback: {
          id: prodData.id,
          ...pubPayload,
        },
      });
    }

    importedCount += 1;
  });

  await commitResilientSyncOps(prodPreDeletes, prodOps, 'products', ownerId);
  await commitResilientSyncOps(pubCatPreDeletes, pubCatOps, 'public_catalog', ownerId);

  if (currentDraft && (importedCount > 0 || existingProducts.length > 0 || prodSnap.size > 0)) {
    const mergedHidden = Array.from(
      new Set([...(currentDraft.hiddenBaseProductIds ?? []), ...PRODUCTS.map((p) => p.id)])
    ).slice(0, 100);
    const draftRef = doc(db, 'storefront_draft', 'main');
    const draftSnap = await getDoc(draftRef);
    if (draftSnap.exists() && isValidDraftDocShape(draftSnap.data() as Record<string, unknown>)) {
      try {
        await updateDoc(draftRef, {
          hiddenBaseProductIds: mergedHidden,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'storefront_draft/main');
      }
    }
    const pubRef = doc(db, 'public_storefront', 'published');
    const pubSnap = await getDoc(pubRef);
    if (pubSnap.exists() && isValidPublicSfDocShape(pubSnap.data() as Record<string, unknown>)) {
      try {
        await updateDoc(pubRef, {
          hiddenBaseProductIds: mergedHidden,
          cacheTimestamp: Date.now(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'public_storefront/published');
      }
    }
  }

  return importedCount;
}
