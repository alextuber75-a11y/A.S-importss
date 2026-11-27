import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CompanyDoc,
  ErpDataState,
  KitDoc,
  ProductAvailability,
  ProductDoc,
  PublicStorefrontDoc,
  SettingsDoc,
  StorefrontCmsDraftDoc,
} from '../types/erp';
import { round2 } from '../utils/erpCalculations';
import {
  getDefaultAppearanceConfig,
  getDefaultContactsConfig,
  getDefaultHomeConfig,
  getDefaultTextsConfig,
} from '../data/storefrontDefaults';

export const AUTHORIZED_ADMIN_EMAILS = [
  'a.simports373@gmail.com',
  'alextuber75@gmail.com',
];
export const ADMIN_BOOTSTRAP_EMAIL = 'a.simports373@gmail.com';

export function isAuthorizedAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return AUTHORIZED_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function trunc(val: string | undefined, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function safeFinite(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function safeFiniteNonNeg(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(0, val) : fallback;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function isValidEntityBase(
  snapId: string,
  data: Record<string, unknown> | undefined,
  requiredKeys: string[],
  allowedKeys: Set<string>
): boolean {
  if (!data) return false;
  for (const k of requiredKeys) {
    if (data[k] === undefined || data[k] === null) return false;
  }
  for (const k of Object.keys(data)) {
    if (!allowedKeys.has(k)) return false;
  }
  return (
    data.id === snapId &&
    typeof data.ownerId === 'string' &&
    /^[a-zA-Z0-9_-]{1,128}$/.test(data.ownerId)
  );
}

function ensureNonEmptyStringList(val: unknown, fallback: string[], maxItems: number): string[] {
  if (!Array.isArray(val)) return fallback;
  const cleaned = val
    .filter((x): x is string => typeof x === 'string')
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, maxItems);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function getDefaultSettingsPayload(ownerId: string): Omit<SettingsDoc, 'createdAt' | 'updatedAt'> {
  return {
    id: `settings_${ownerId}`,
    ownerId,
    reservePercent: 20,
    reinvestPercent: 80,
    workingCapitalGoal: 15000,
    reserveOptionalGoal: 5000,
    defaultMinStock: 10,
    categories: ['Meias', 'Vestuário', 'Bonés', 'Acessórios', 'Kits'],
    paymentMethods: [
      'Pix',
      'Dinheiro',
      'Cartão de Crédito',
      'Cartão de Débito',
      'Boleto',
      'Transferência',
      'Parcelado',
      'Outros',
    ],
    salesChannels: [
      'WhatsApp',
      'Instagram',
      'Facebook',
      'Mercado Livre',
      'Shopee',
      'Venda presencial',
      'Venda porta a porta',
      'Outros',
    ],
    expenseCategories: [
      'Compras de mercadorias',
      'Frete',
      'Taxas de marketplace',
      'Embalagens',
      'Marketing',
      'Internet',
      'Combustível',
      'Despesas operacionais',
      'Impostos',
      'Outras despesas',
    ],
    theme: 'dark',
    lastBackupAt: '',
  };
}

export async function checkIsAdmin(user: User): Promise<boolean> {
  if (!user.emailVerified) return false;
  if (isAuthorizedAdminEmail(user.email)) return true;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function ensureUserBootstrap(user: User): Promise<void> {
  const uid = user.uid;
  const email = user.email ?? `${uid}@asimports.local`;
  const isAdminEmail = isAuthorizedAdminEmail(email);

  try {
    if (isAdminEmail) {
      const adminRef = doc(db, 'admins', uid);
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid,
          createdAt: serverTimestamp(),
        });
      }
    }

    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName: trunc(user.displayName || email.split('@')[0], 120) || 'Administrador',
        role: isAdminEmail ? 'admin' : 'operator',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const privRef = doc(db, 'users', uid, 'private', 'profile');
    await setDoc(privRef, {
      email: trunc(email, 200) || `${uid}@asimports.local`,
      phone: trunc(user.phoneNumber ?? '', 40),
      updatedAt: serverTimestamp(),
    });

    const existingSettingsSnap = await getDocs(query(collection(db, 'settings'), limit(1)));
    if (existingSettingsSnap.empty) {
      const settingsRef = doc(db, 'settings', `settings_${uid}`);
      await setDoc(settingsRef, {
        ...getDefaultSettingsPayload(uid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

function pickCanonicalDoc<T extends { id?: string; initialized?: boolean }>(
  colName: string,
  docs: T[]
): T | null {
  if (docs.length === 0) return null;
  const sorted = [...docs].sort((a, b) => String(a.id ?? '').localeCompare(String(b.id ?? '')));
  if (colName === 'company') {
    return sorted.find((d) => d.initialized) ?? sorted[0];
  }
  return sorted[0];
}

export function subscribeErpData(
  _ownerId: string,
  onData: (updater: (prev: ErpDataState) => ErpDataState) => void,
  onError: (err: Error) => void
): () => void {
  const unsubs: Array<() => void> = [];

  const watchCol = <T extends { id?: string; initialized?: boolean }>(
    colName: string,
    key: keyof ErpDataState,
    single = false
  ) => {
    const colRef = collection(db, colName);
    const unsub = onSnapshot(
      colRef,
      (snap) => {
        const docs = snap.docs.map((d) => d.data() as T);
        onData((prev) => ({
          ...prev,
          [key]: single ? pickCanonicalDoc(colName, docs) : docs,
        }));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, colName);
        } catch (wrapped) {
          onError(wrapped as Error);
        }
      }
    );
    unsubs.push(unsub);
  };

  watchCol<CompanyDoc>('company', 'company', true);
  watchCol<SettingsDoc>('settings', 'settings', true);
  watchCol<ProductDoc>('products', 'products');
  watchCol<KitDoc>('kits', 'kits');

  return () => unsubs.forEach((u) => u());
}

function addAuditToBatch(
  batch: ReturnType<typeof writeBatch>,
  user: User,
  ownerId: string,
  params: {
    operationType: string;
    entityType: string;
    entityId: string;
    productName?: string;
    quantity?: number;
    amount?: number;
    description: string;
  }
) {
  const id = makeId('log');
  batch.set(doc(db, 'audit_logs', id), {
    id,
    ownerId,
    operationType: trunc(params.operationType, 60),
    entityType: trunc(params.entityType, 60),
    entityId: trunc(params.entityId, 128),
    productName: trunc(params.productName, 180),
    quantity: params.quantity ?? 0,
    amount: round2(params.amount ?? 0),
    userId: user.uid,
    userEmail: trunc(user.email ?? '', 160),
    description: trunc(params.description, 600),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function sanitizeBrandColorImagesMap(
  raw?: Record<string, Record<string, string>>
): Record<string, Record<string, string>> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, Record<string, string>> = {};
  const brandKeys = Object.keys(raw).slice(0, 30);
  for (const b of brandKeys) {
    const cleanB = trunc(b, 60);
    if (!cleanB) continue;
    const colorMap = raw[b];
    if (!colorMap || typeof colorMap !== 'object') continue;
    const cleanedColors: Record<string, string> = {};
    for (const c of Object.keys(colorMap).slice(0, 20)) {
      const cleanC = trunc(c, 60);
      const cleanUrl = trunc(colorMap[c], 400000);
      if (cleanC && cleanUrl) {
        cleanedColors[cleanC] = cleanUrl;
      }
    }
    if (Object.keys(cleanedColors).length > 0) {
      out[cleanB] = cleanedColors;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

// ============================================================================
// Produtos & Kits da Vitrine
// ============================================================================
export function buildSanitizedPublicItemPayload(params: {
  tipo: 'produto' | 'kit';
  published: boolean;
  status: 'ativo' | 'inativo';
  nomeComercial: string;
  descricaoComercial?: string;
  imagem?: string;
  imagens?: string[];
  precoVenda: number;
  precoPromocional?: number;
  etiqueta?: string;
  etiquetaCor?: string;
  etiquetaEstilo?: 'solido' | 'contorno' | 'suave';
  disponibilidade?: 'disponivel' | 'sob_encomenda' | 'indisponivel';
  categoria: string;
  marca?: string;
  destaque?: boolean;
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
}) {
  const safeImages = (params.imagens ?? [])
    .map((img) => trunc(img, 400000))
    .filter(Boolean)
    .slice(0, 30);
  const mainImg = trunc(params.imagem || safeImages[0] || '', 400000);
  const safeBadgeStyle: 'solido' | 'contorno' | 'suave' =
    params.etiquetaEstilo === 'contorno' || params.etiquetaEstilo === 'suave'
      ? params.etiquetaEstilo
      : 'solido';

  const cleanStrList = (arr?: string[]) =>
    (arr ?? []).map((x) => trunc(x, 60)).filter(Boolean).slice(0, 30);

  const safeBrandColorImages =
    params.usarFotosPorMarcaCor === false
      ? undefined
      : sanitizeBrandColorImagesMap(params.brandColorImages);

  const safeSku = trunc(params.sku, 80) || 'AS-ITEM';
  const safeName = trunc(params.nomeComercial, 180) || 'Produto A.S IMPORTS';
  const safeCat = trunc(params.categoria, 80) || 'Meias';
  const safeSalePrice = round2(safeFiniteNonNeg(params.precoVenda, 0));
  const safePromoPrice = round2(safeFiniteNonNeg(params.precoPromocional, 0));

  const safeDisponibilidade: ProductAvailability =
    params.disponibilidade === 'sob_encomenda' || params.disponibilidade === 'indisponivel'
      ? params.disponibilidade
      : 'disponivel';

  return {
    tipo: params.tipo,
    publicado: Boolean(params.published && params.status === 'ativo'),
    nomeComercial: safeName,
    descricaoComercial: trunc(params.descricaoComercial, 1000),
    imagem: mainImg,
    imagens: safeImages.length > 0 ? safeImages : mainImg ? [mainImg] : [],
    precoVenda: safeSalePrice,
    precoPromocional: safePromoPrice,
    etiqueta: trunc(params.etiqueta, 60),
    etiquetaCor: trunc(params.etiquetaCor || '#C85A0D', 30) || '#C85A0D',
    etiquetaEstilo: safeBadgeStyle,
    disponibilidade: safeDisponibilidade,
    categoria: safeCat,
    marca: trunc(params.marca, 80),
    destaque: Boolean(params.destaque),
    novidade: Boolean(params.novidade),
    oferta: Boolean(params.oferta),
    maisVendido: Boolean(params.maisVendido),
    exibirNaHome: params.exibirNaHome ?? true,
    exibirNaCategoria: params.exibirNaCategoria ?? true,
    exibirEmOfertas: Boolean(params.exibirEmOfertas ?? params.oferta ?? safePromoPrice > 0),
    exibirEmNovidades: Boolean(params.exibirEmNovidades ?? params.novidade),
    exibirEmDestaques: Boolean(params.exibirEmDestaques ?? params.destaque),
    ordem: Number.isFinite(params.ordem) ? Math.round(params.ordem as number) : 100,
    linkCompra: trunc(params.linkCompra, 500),
    componentesResumo: (params.componentesResumo ?? [])
      .map((c) => trunc(c, 120))
      .filter(Boolean)
      .slice(0, 20),
    dataInicio: trunc(params.dataInicio, 30),
    dataFim: trunc(params.dataFim, 30),
    agendadoPara: trunc(params.agendadoPara, 40),
    sku: safeSku,
    cores: cleanStrList(params.cores),
    tamanhos: cleanStrList(params.tamanhos),
    marcas: cleanStrList(params.marcas),
    modelos: cleanStrList(params.modelos),
    ...(typeof params.pairCount === 'number' && Number.isFinite(params.pairCount) && params.pairCount > 0
      ? { pairCount: Math.round(params.pairCount) }
      : {}),
    ...(params.priceNote !== undefined ? { priceNote: trunc(params.priceNote, 120) } : {}),
    ...(params.usarFotosPorMarcaCor !== undefined
      ? { usarFotosPorMarcaCor: Boolean(params.usarFotosPorMarcaCor) }
      : {}),
    ...(safeBrandColorImages ? { brandColorImages: safeBrandColorImages } : {}),
  };
}

export async function saveProduct(
  user: User,
  payload: Omit<ProductDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingProduct?: ProductDoc
): Promise<string> {
  const ownerId = user.uid;
  const rawExistingId = existingProduct?.id;
  const id =
    rawExistingId && /^[a-zA-Z0-9_-]{1,128}$/.test(rawExistingId)
      ? rawExistingId
      : makeId('prod');
  const ref = doc(db, 'products', id);
  const pubRef = doc(db, 'public_catalog', id);
  const [prodSnap, pubSnap] = await Promise.all([
    existingProduct && rawExistingId === id ? getDoc(ref) : Promise.resolve(null),
    getDoc(pubRef),
  ]);
  const batch = writeBatch(db);

  const safeSalePrice = round2(safeFiniteNonNeg(payload.salePrice, 0));
  const promoPrice = round2(safeFiniteNonNeg(payload.promoPrice, 0));
  if (promoPrice > 0 && promoPrice >= safeSalePrice) {
    throw new Error('O preço promocional deve ser menor que o preço de venda.');
  }

  const safeUnitCost = round2(safeFiniteNonNeg(payload.unitCost, 0));
  const safeStockQty = safeFinite(payload.stockQty, 0);
  const safeMinStock = safeFiniteNonNeg(payload.minStock, 0);
  const safeName = trunc(payload.name, 180) || 'Produto A.S IMPORTS';
  const safeSku = trunc(payload.sku, 80) || id.toUpperCase();
  const safeCategory = trunc(payload.category, 80) || 'Meias';
  const safeBrand = trunc(payload.brand, 80) || 'Não informada';
  const safeUnit = trunc(payload.unit, 20) || 'par';
  const safeStatus: 'ativo' | 'inativo' = payload.status === 'inativo' ? 'inativo' : 'ativo';

  const isPublished = Boolean(payload.published);
  const nextStockInformed =
    payload.stockInformed !== undefined
      ? payload.stockInformed
      : existingProduct
        ? existingProduct.stockQty !== safeStockQty
          ? true
          : existingProduct.stockInformed ?? true
        : safeStockQty > 0;

  let availability: ProductAvailability = payload.availability ?? 'disponivel';
  if (nextStockInformed && availability !== 'sob_encomenda') {
    if (existingProduct) {
      if (safeStockQty <= 0 && (existingProduct.stockQty > 0 || !payload.availability)) {
        availability = 'indisponivel';
      } else if (safeStockQty > 0 && existingProduct.stockQty <= 0 && availability === 'indisponivel') {
        availability = 'disponivel';
      }
    } else if (safeStockQty <= 0 && payload.stockInformed === true) {
      availability = 'indisponivel';
    }
  }

  const publicName = trunc(payload.publicName || safeName, 180) || safeName;
  const publicDescription = trunc(payload.publicDescription ?? payload.description, 1000);
  const safeImages = (payload.publicImages ?? [])
    .map((u) => trunc(u, 400000))
    .filter(Boolean)
    .slice(0, 30);
  const mainImage = trunc(payload.imageUrl || safeImages[0] || '', 400000);
  const badgeStyle =
    payload.promoBadgeStyle === 'contorno' || payload.promoBadgeStyle === 'suave'
      ? payload.promoBadgeStyle
      : 'solido';

  const cleanStrList = (arr?: string[]) =>
    (arr ?? []).map((x) => trunc(x, 60)).filter(Boolean).slice(0, 30);

  const safeBrandColorImages =
    payload.useBrandColorImages === false
      ? undefined
      : sanitizeBrandColorImagesMap(payload.brandColorImages ?? existingProduct?.brandColorImages);
  const useBrandMatrix =
    payload.useBrandColorImages !== undefined
      ? payload.useBrandColorImages
      : Boolean(safeBrandColorImages);

  const resolvedPairCount =
    typeof payload.pairCount === 'number' && Number.isFinite(payload.pairCount) && payload.pairCount > 0
      ? Math.round(payload.pairCount)
      : existingProduct?.pairCount;
  const resolvedPriceNote =
    payload.priceNote !== undefined
      ? trunc(payload.priceNote, 120)
      : existingProduct?.priceNote ?? '';

  const cmsFields = {
    published: isPublished,
    publicName,
    publicDescription,
    publicImages: safeImages.length > 0 ? safeImages : mainImage ? [mainImage] : [],
    promoPrice,
    promoBadge: trunc(payload.promoBadge, 60),
    promoBadgeColor: trunc(payload.promoBadgeColor || '#C85A0D', 30) || '#C85A0D',
    promoBadgeStyle: badgeStyle,
    availability,
    featured: Boolean(payload.featured),
    isNew: Boolean(payload.isNew),
    isOffer: Boolean(payload.isOffer ?? promoPrice > 0),
    isBestSeller: Boolean(payload.isBestSeller),
    displayOrder: Number.isFinite(payload.displayOrder) ? Math.round(payload.displayOrder as number) : 100,
    scheduledPublishAt: trunc(payload.scheduledPublishAt, 40),
    showOnHome: payload.showOnHome ?? true,
    showInCategory: payload.showInCategory ?? true,
    showInOffers: payload.showInOffers ?? Boolean(payload.isOffer ?? promoPrice > 0),
    showInNewArrivals: payload.showInNewArrivals ?? Boolean(payload.isNew),
    showInFeatured: payload.showInFeatured ?? Boolean(payload.featured),
    colors: cleanStrList(payload.colors),
    sizes: cleanStrList(payload.sizes),
    brands: cleanStrList(payload.brands),
    models: cleanStrList(payload.models),
    stockInformed: nextStockInformed,
    useBrandColorImages: useBrandMatrix,
    ...(resolvedPairCount ? { pairCount: resolvedPairCount } : {}),
    priceNote: resolvedPriceNote,
    ...(safeBrandColorImages ? { brandColorImages: safeBrandColorImages } : {}),
  };

  const baseProdFields = {
    name: safeName,
    sku: safeSku,
    barcode: trunc(payload.barcode, 80),
    category: safeCategory,
    brand: safeBrand,
    description: trunc(payload.description, 1000),
    imageUrl: mainImage,
    supplierId: trunc(payload.supplierId, 128),
    supplierName: trunc(payload.supplierName, 150),
    unitCost: safeUnitCost,
    salePrice: safeSalePrice,
    stockQty: safeStockQty,
    minStock: safeMinStock,
    unit: safeUnit,
    status: safeStatus,
    ...cmsFields,
  };

  const preDeleteRefs: ReturnType<typeof doc>[] = [];

  if (existingProduct) {
    const prodAllowed = new Set([
      'id', 'ownerId', 'name', 'sku', 'barcode', 'category', 'brand', 'description',
      'imageUrl', 'supplierId', 'supplierName', 'unitCost', 'salePrice', 'stockQty',
      'minStock', 'unit', 'status', 'published', 'publicName', 'publicDescription',
      'publicImages', 'promoPrice', 'promoBadge', 'promoBadgeColor', 'promoBadgeStyle',
      'availability', 'featured', 'isNew', 'isOffer', 'isBestSeller', 'displayOrder',
      'scheduledPublishAt', 'showOnHome', 'showInCategory', 'showInOffers',
      'showInNewArrivals', 'showInFeatured', 'colors', 'sizes', 'brands', 'models',
      'pairCount', 'priceNote', 'stockInformed', 'useBrandColorImages', 'brandColorImages',
      'createdAt', 'updatedAt',
    ]);
    const prodData = prodSnap?.exists() ? (prodSnap.data() as Record<string, unknown>) : undefined;
    const canUpdateExisting =
      Boolean(prodData) &&
      isValidEntityBase(
        id,
        prodData,
        ['id', 'ownerId', 'name', 'sku', 'category', 'brand', 'unitCost', 'salePrice', 'stockQty', 'minStock', 'unit', 'status', 'createdAt', 'updatedAt'],
        prodAllowed
      ) &&
      typeof prodData?.name === 'string' &&
      prodData.name.length >= 1 &&
      typeof prodData?.sku === 'string' &&
      prodData.sku.length >= 1 &&
      typeof prodData?.category === 'string' &&
      prodData.category.length >= 1 &&
      typeof prodData?.brand === 'string' &&
      prodData.brand.length >= 1 &&
      typeof prodData?.unit === 'string' &&
      prodData.unit.length >= 1 &&
      typeof prodData?.unitCost === 'number' &&
      prodData.unitCost >= 0 &&
      typeof prodData?.salePrice === 'number' &&
      prodData.salePrice >= 0 &&
      typeof prodData?.stockQty === 'number' &&
      Number.isFinite(prodData.stockQty) &&
      typeof prodData?.minStock === 'number' &&
      prodData.minStock >= 0 &&
      (prodData?.status === 'ativo' || prodData?.status === 'inativo') &&
      Boolean(prodData?.createdAt);

    if (canUpdateExisting) {
      batch.update(ref, {
        ...baseProdFields,
        ...(useBrandMatrix === false && prodData?.brandColorImages
          ? { brandColorImages: deleteField() }
          : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      if (prodSnap?.exists()) {
        preDeleteRefs.push(ref);
      }
      batch.set(ref, {
        id,
        ownerId,
        ...baseProdFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const changes: string[] = [];
    if (existingProduct.salePrice !== safeSalePrice) {
      changes.push(`preço R$ ${safeFiniteNonNeg(existingProduct.salePrice).toFixed(2)} -> R$ ${safeSalePrice.toFixed(2)}`);
    }
    if (Boolean(existingProduct.published) !== isPublished) {
      changes.push(isPublished ? 'publicado na vitrine' : 'removido da vitrine');
    }
    addAuditToBatch(batch, user, ownerId, {
      operationType: 'edicao_produto',
      entityType: 'product',
      entityId: id,
      productName: safeName,
      quantity: safeStockQty,
      amount: safeSalePrice,
      description: `Produto ${safeName} atualizado na vitrine${changes.length ? ` (${changes.join(', ')})` : ''}.`,
    });
  } else {
    batch.set(ref, {
      id,
      ownerId,
      ...baseProdFields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    addAuditToBatch(batch, user, ownerId, {
      operationType: 'cadastro_produto',
      entityType: 'product',
      entityId: id,
      productName: safeName,
      quantity: safeStockQty,
      amount: safeSalePrice,
      description: `Produto ${safeName} (${safeSku}) cadastrado no gerenciamento da vitrine.`,
    });
  }

  // Sincroniza coleção pública estritamente comercial
  const shouldExposePublicly = isPublished && safeStatus === 'ativo';
  if (shouldExposePublicly) {
    const publicPayload = buildSanitizedPublicItemPayload({
      tipo: resolvedPairCount && resolvedPairCount > 1 ? 'kit' : 'produto',
      published: true,
      status: safeStatus,
      nomeComercial: publicName,
      descricaoComercial: publicDescription,
      imagem: mainImage,
      imagens: cmsFields.publicImages,
      precoVenda: safeSalePrice,
      precoPromocional: promoPrice,
      etiqueta: cmsFields.promoBadge,
      etiquetaCor: cmsFields.promoBadgeColor,
      etiquetaEstilo: badgeStyle,
      disponibilidade: availability,
      categoria: safeCategory,
      marca: safeBrand,
      destaque: cmsFields.featured,
      novidade: cmsFields.isNew,
      oferta: cmsFields.isOffer,
      maisVendido: cmsFields.isBestSeller,
      exibirNaHome: cmsFields.showOnHome,
      exibirNaCategoria: cmsFields.showInCategory,
      exibirEmOfertas: cmsFields.showInOffers,
      exibirEmNovidades: cmsFields.showInNewArrivals,
      exibirEmDestaques: cmsFields.showInFeatured,
      ordem: cmsFields.displayOrder,
      agendadoPara: cmsFields.scheduledPublishAt,
      sku: safeSku,
      cores: cmsFields.colors,
      tamanhos: cmsFields.sizes,
      marcas: cmsFields.brands,
      modelos: cmsFields.models,
      pairCount: resolvedPairCount,
      priceNote: resolvedPriceNote,
      usarFotosPorMarcaCor: useBrandMatrix,
      brandColorImages: safeBrandColorImages,
    });
    const pubAllowed = new Set([
      'id', 'ownerId', 'tipo', 'publicado', 'nomeComercial', 'descricaoComercial',
      'imagem', 'imagens', 'precoVenda', 'precoPromocional', 'etiqueta', 'etiquetaCor',
      'etiquetaEstilo', 'disponibilidade', 'categoria', 'marca', 'destaque', 'novidade',
      'oferta', 'maisVendido', 'exibirNaHome', 'exibirNaCategoria', 'exibirEmOfertas',
      'exibirEmNovidades', 'exibirEmDestaques', 'ordem', 'linkCompra', 'componentesResumo',
      'dataInicio', 'dataFim', 'agendadoPara', 'sku', 'cores', 'tamanhos', 'marcas',
      'modelos', 'pairCount', 'priceNote', 'usarFotosPorMarcaCor', 'brandColorImages',
      'createdAt', 'updatedAt',
    ]);
    const pubData = pubSnap.exists() ? (pubSnap.data() as Record<string, unknown>) : undefined;
    const canUpdatePub =
      Boolean(pubData) &&
      isValidEntityBase(
        id,
        pubData,
        ['id', 'ownerId', 'tipo', 'publicado', 'nomeComercial', 'precoVenda', 'disponibilidade', 'categoria', 'destaque', 'sku', 'createdAt', 'updatedAt'],
        pubAllowed
      ) &&
      typeof pubData?.nomeComercial === 'string' &&
      pubData.nomeComercial.length >= 1 &&
      typeof pubData?.precoVenda === 'number' &&
      pubData.precoVenda >= 0 &&
      typeof pubData?.categoria === 'string' &&
      pubData.categoria.length >= 1 &&
      typeof pubData?.sku === 'string' &&
      pubData.sku.length >= 1 &&
      typeof pubData?.destaque === 'boolean' &&
      typeof pubData?.publicado === 'boolean' &&
      Boolean(pubData?.createdAt);

    if (pubSnap.exists() && canUpdatePub) {
      batch.update(pubRef, {
        ...publicPayload,
        ...(useBrandMatrix === false && pubData?.brandColorImages
          ? { brandColorImages: deleteField() }
          : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      if (pubSnap.exists()) {
        preDeleteRefs.push(pubRef);
      }
      batch.set(pubRef, {
        id,
        ownerId,
        ...publicPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } else if (pubSnap.exists()) {
    batch.delete(pubRef);
  }

  try {
    if (preDeleteRefs.length > 0) {
      await Promise.all(preDeleteRefs.map((r) => deleteDoc(r)));
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
  }

  if (!shouldExposePublicly) {
    try {
      const [draftSnap, sfPubSnap] = await Promise.all([
        getDoc(doc(db, 'storefront_draft', 'main')),
        getDoc(doc(db, 'public_storefront', 'published')),
      ]);
      if (draftSnap.exists() && Array.isArray(draftSnap.data()?.hiddenBaseProductIds)) {
        const prevHidden = draftSnap.data()?.hiddenBaseProductIds as string[];
        if (!prevHidden.includes(id)) {
          await updateDoc(doc(db, 'storefront_draft', 'main'), {
            hiddenBaseProductIds: Array.from(new Set([...prevHidden, id])).slice(0, 100),
            updatedAt: serverTimestamp(),
          });
        }
      }
      if (sfPubSnap.exists() && Array.isArray(sfPubSnap.data()?.hiddenBaseProductIds)) {
        const prevHidden = sfPubSnap.data()?.hiddenBaseProductIds as string[];
        if (!prevHidden.includes(id)) {
          await updateDoc(doc(db, 'public_storefront', 'published'), {
            hiddenBaseProductIds: Array.from(new Set([...prevHidden, id])).slice(0, 100),
            cacheTimestamp: Date.now(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch {
      // Sincronização auxiliar da lista de ocultos não bloqueia salvamento do produto
    }
  }

  return id;
}

export async function deleteProductWithAudit(user: User, product: ProductDoc): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'products', product.id));
  batch.delete(doc(db, 'public_catalog', product.id));
  addAuditToBatch(batch, user, user.uid, {
    operationType: 'exclusao_produto',
    entityType: 'product',
    entityId: product.id,
    productName: product.name || product.id,
    quantity: safeFinite(product.stockQty, 0),
    description: `Produto ${product.name || product.id} (${product.sku || product.id}) excluído.`,
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${product.id}`);
  }

  try {
    const [draftSnap, sfPubSnap] = await Promise.all([
      getDoc(doc(db, 'storefront_draft', 'main')),
      getDoc(doc(db, 'public_storefront', 'published')),
    ]);
    if (draftSnap.exists() && Array.isArray(draftSnap.data()?.hiddenBaseProductIds)) {
      const prevHidden = draftSnap.data()?.hiddenBaseProductIds as string[];
      await updateDoc(doc(db, 'storefront_draft', 'main'), {
        hiddenBaseProductIds: Array.from(new Set([...prevHidden, product.id])).slice(0, 100),
        updatedAt: serverTimestamp(),
      });
    }
    if (sfPubSnap.exists() && Array.isArray(sfPubSnap.data()?.hiddenBaseProductIds)) {
      const prevHidden = sfPubSnap.data()?.hiddenBaseProductIds as string[];
      await updateDoc(doc(db, 'public_storefront', 'published'), {
        hiddenBaseProductIds: Array.from(new Set([...prevHidden, product.id])).slice(0, 100),
        cacheTimestamp: Date.now(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Atualização auxiliar de lista oculta não bloqueia exclusão do produto
  }
}

export async function saveKit(
  user: User,
  payload: Omit<KitDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existing?: KitDoc
): Promise<string> {
  if (!Array.isArray(payload.components) || payload.components.length === 0) {
    throw new Error('Adicione pelo menos um produto válido ao kit.');
  }
  const ownerId = user.uid;
  const rawKitId = existing?.id;
  const id =
    rawKitId && /^[a-zA-Z0-9_-]{1,128}$/.test(rawKitId) ? rawKitId : makeId('kit');
  const kitRef = doc(db, 'kits', id);
  const pubRef = doc(db, 'public_catalog', id);
  const [kitSnap, pubSnap] = await Promise.all([getDoc(kitRef), getDoc(pubRef)]);

  const safeSalePrice = round2(safeFiniteNonNeg(payload.salePrice, 0));
  const promoPrice = round2(
    safeFiniteNonNeg(
      payload.promoPrice ??
        (payload.promoDiscount && payload.promoDiscount > 0
          ? Math.max(0, safeSalePrice - payload.promoDiscount)
          : 0),
      0
    )
  );
  if (promoPrice > 0 && promoPrice >= safeSalePrice) {
    throw new Error('O preço promocional do kit deve ser menor que o preço normal.');
  }

  const safeComponents = payload.components.slice(0, 20).map((c) => ({
    productId: trunc(c.productId, 128) || 'item',
    productName: trunc(c.productName, 180) || 'Item do Kit',
    sku: trunc(c.sku, 80) || 'KIT-ITEM',
    quantity: Math.max(1, Math.round(safeFiniteNonNeg(c.quantity, 1))),
  }));

  const isPublished = Boolean(payload.published);
  const safeStatus: 'ativo' | 'inativo' = payload.status === 'inativo' ? 'inativo' : 'ativo';
  const availability: ProductAvailability =
    payload.availability === 'sob_encomenda' || payload.availability === 'indisponivel'
      ? payload.availability
      : 'disponivel';
  const safeName = trunc(payload.name, 180) || 'Kit A.S IMPORTS';
  const safeSku = trunc(payload.sku, 80) || id.toUpperCase();
  const publicName = trunc(payload.publicName || safeName, 180) || safeName;
  const publicDescription = trunc(payload.publicDescription ?? '', 1000);
  const category = trunc(payload.category || 'Kits', 80) || 'Kits';
  const safeImages = (payload.publicImages ?? [])
    .map((u) => trunc(u, 400000))
    .filter(Boolean)
    .slice(0, 10);
  const mainImage = trunc(payload.imageUrl || safeImages[0] || '', 400000);
  const badgeStyle =
    payload.promoBadgeStyle === 'contorno' || payload.promoBadgeStyle === 'suave'
      ? payload.promoBadgeStyle
      : 'solido';
  const componentesResumo = safeComponents.map((c) => `${c.quantity}x ${c.productName}`);

  const data = {
    name: safeName,
    sku: safeSku,
    components: safeComponents,
    salePrice: safeSalePrice,
    promoDiscount: round2(safeFiniteNonNeg(payload.promoDiscount, 0)),
    imageUrl: mainImage,
    status: safeStatus,
    assembledQty: safeFiniteNonNeg(payload.assembledQty, 0),
    category,
    published: isPublished,
    publicName,
    publicDescription,
    publicImages: safeImages.length > 0 ? safeImages : mainImage ? [mainImage] : [],
    promoPrice,
    promoBadge: trunc(payload.promoBadge, 60),
    promoBadgeColor: trunc(payload.promoBadgeColor || '#C85A0D', 30) || '#C85A0D',
    promoBadgeStyle: badgeStyle,
    availability,
    featured: Boolean(payload.featured),
    startDate: trunc(payload.startDate, 30),
    endDate: trunc(payload.endDate, 30),
    purchaseLink: trunc(payload.purchaseLink, 500),
    displayOrder: Number.isFinite(payload.displayOrder) ? Math.round(payload.displayOrder as number) : 100,
  };

  const kitAllowed = new Set(['id', 'ownerId', 'name', 'sku', 'components', 'salePrice', 'promoDiscount', 'imageUrl', 'status', 'assembledQty', 'category', 'published', 'publicName', 'publicDescription', 'publicImages', 'promoPrice', 'promoBadge', 'promoBadgeColor', 'promoBadgeStyle', 'availability', 'featured', 'startDate', 'endDate', 'purchaseLink', 'displayOrder', 'createdAt', 'updatedAt']);
  const kitValid =
    kitSnap.exists() &&
    isValidEntityBase(id, kitSnap.data() as Record<string, unknown>, ['id', 'ownerId', 'name', 'sku', 'components', 'salePrice', 'status', 'createdAt', 'updatedAt'], kitAllowed);

  const pubData = pubSnap.exists() ? (pubSnap.data() as Record<string, unknown>) : undefined;
  const pubValid =
    Boolean(pubData) &&
    pubData?.id === id &&
    typeof pubData?.ownerId === 'string' &&
    Boolean(pubData?.createdAt) &&
    typeof pubData?.nomeComercial === 'string' &&
    typeof pubData?.sku === 'string';

  try {
    if (kitSnap.exists() && !kitValid) await deleteDoc(kitRef);
    const shouldExposePublicly = isPublished && safeStatus === 'ativo';
    if (shouldExposePublicly && pubSnap.exists() && !pubValid) await deleteDoc(pubRef);

    const batch = writeBatch(db);
    if (kitValid) {
      batch.update(kitRef, { ...data, updatedAt: serverTimestamp() });
    } else {
      batch.set(kitRef, {
        id,
        ownerId,
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (shouldExposePublicly) {
      const totalUnits = safeComponents.reduce((sum, c) => sum + c.quantity, 0);
      const publicPayload = buildSanitizedPublicItemPayload({
        tipo: 'kit',
        published: true,
        status: safeStatus,
        nomeComercial: publicName,
        descricaoComercial: publicDescription,
        imagem: mainImage,
        imagens: data.publicImages,
        precoVenda: safeSalePrice,
        precoPromocional: promoPrice,
        etiqueta: data.promoBadge,
        etiquetaCor: data.promoBadgeColor,
        etiquetaEstilo: badgeStyle,
        disponibilidade: availability,
        categoria: category,
        marca: 'Kit A.S IMPORTS',
        destaque: data.featured,
        oferta: promoPrice > 0 || (payload.promoDiscount ?? 0) > 0,
        exibirNaHome: true,
        exibirNaCategoria: true,
        exibirEmOfertas: promoPrice > 0 || (payload.promoDiscount ?? 0) > 0,
        exibirEmDestaques: data.featured,
        ordem: data.displayOrder,
        linkCompra: data.purchaseLink,
        componentesResumo,
        pairCount: totalUnits > 0 ? totalUnits : undefined,
        dataInicio: data.startDate,
        dataFim: data.endDate,
        sku: safeSku,
      });
      if (pubValid) {
        batch.update(pubRef, { ...publicPayload, updatedAt: serverTimestamp() });
      } else {
        batch.set(pubRef, {
          id,
          ownerId,
          ...publicPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else if (pubSnap.exists()) {
      batch.delete(pubRef);
    }

    await batch.commit();
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `kits/${id}`);
  }
}

export async function saveSettingsAndCompany(
  user: User,
  settings: Partial<SettingsDoc>,
  company?: Partial<CompanyDoc>
): Promise<void> {
  const ownerId = user.uid;
  const pubStoreRef = doc(db, 'public_store_info', 'store_main');
  const draftRef = doc(db, 'storefront_draft', 'main');
  const pubSfRef = doc(db, 'public_storefront', 'published');
  const hasCompanyUpdate = Boolean(company && Object.keys(company).length > 0);
  const hasSettingsUpdate = Object.keys(settings).length > 0;

  const [settingsColSnap, companyColSnap, pubStoreSnap, draftSnap, pubSfSnap] = await Promise.all([
    hasSettingsUpdate ? getDocs(collection(db, 'settings')) : Promise.resolve(null),
    hasCompanyUpdate ? getDocs(collection(db, 'company')) : Promise.resolve(null),
    hasCompanyUpdate ? getDoc(pubStoreRef) : Promise.resolve(null),
    hasCompanyUpdate ? getDoc(draftRef) : Promise.resolve(null),
    hasCompanyUpdate ? getDoc(pubSfRef) : Promise.resolve(null),
  ]);

  const existingSettingsSnap = settingsColSnap
    ? [...settingsColSnap.docs].sort((a, b) => a.id.localeCompare(b.id))[0]
    : undefined;
  const settingsId = existingSettingsSnap?.id ?? `settings_${ownerId}`;

  const existingCompanySnap = companyColSnap
    ? (companyColSnap.docs.find((d) => (d.data() as CompanyDoc).initialized) ??
       [...companyColSnap.docs].sort((a, b) => a.id.localeCompare(b.id))[0])
    : undefined;
  const companyId = existingCompanySnap?.id ?? `company_${ownerId}`;

  const settingsAllowed = new Set(['id', 'ownerId', 'reservePercent', 'reinvestPercent', 'workingCapitalGoal', 'reserveOptionalGoal', 'defaultMinStock', 'categories', 'paymentMethods', 'salesChannels', 'expenseCategories', 'theme', 'lastBackupAt', 'createdAt', 'updatedAt']);
  const companyAllowed = new Set(['id', 'ownerId', 'name', 'cnpj', 'phone', 'address', 'logoUrl', 'currency', 'timezone', 'initialized', 'createdAt', 'updatedAt']);
  const storeInfoAllowed = new Set(['id', 'ownerId', 'storeName', 'logoUrl', 'whatsappNumber', 'whatsappDisplay', 'instagramUrl', 'facebookUrl', 'deliveryInfo', 'createdAt', 'updatedAt']);
  const draftAllowed = new Set(['id', 'ownerId', 'publishStatus', 'scheduledPublishAt', 'publishedVersion', 'lastPublishedAt', 'hiddenBaseProductIds', 'home', 'texts', 'appearance', 'contacts', 'createdAt', 'updatedAt']);
  const pubSfAllowed = new Set(['id', 'ownerId', 'publishedVersion', 'cacheTimestamp', 'hiddenBaseProductIds', 'home', 'texts', 'appearance', 'contacts', 'banners', 'categories', 'createdAt', 'updatedAt']);

  const settingsValid =
    Boolean(existingSettingsSnap) &&
    isValidEntityBase(
      existingSettingsSnap!.id,
      existingSettingsSnap!.data() as Record<string, unknown>,
      ['id', 'ownerId', 'reservePercent', 'reinvestPercent', 'workingCapitalGoal', 'defaultMinStock', 'categories', 'paymentMethods', 'salesChannels', 'expenseCategories', 'theme', 'createdAt', 'updatedAt'],
      settingsAllowed
    );
  const companyValid =
    Boolean(existingCompanySnap) &&
    isValidEntityBase(
      existingCompanySnap!.id,
      existingCompanySnap!.data() as Record<string, unknown>,
      ['id', 'ownerId', 'name', 'currency', 'timezone', 'createdAt', 'updatedAt'],
      companyAllowed
    );
  const pubStoreValid =
    Boolean(pubStoreSnap?.exists()) &&
    isValidEntityBase(
      'store_main',
      pubStoreSnap!.data() as Record<string, unknown>,
      ['id', 'ownerId', 'storeName', 'createdAt', 'updatedAt'],
      storeInfoAllowed
    );
  const draftValid =
    Boolean(draftSnap?.exists()) &&
    isValidEntityBase(
      'main',
      draftSnap!.data() as Record<string, unknown>,
      ['id', 'ownerId', 'publishStatus', 'publishedVersion', 'hiddenBaseProductIds', 'home', 'texts', 'appearance', 'contacts', 'createdAt', 'updatedAt'],
      draftAllowed
    );
  const pubSfValid =
    Boolean(pubSfSnap?.exists()) &&
    isValidEntityBase(
      'published',
      pubSfSnap!.data() as Record<string, unknown>,
      ['id', 'ownerId', 'publishedVersion', 'cacheTimestamp', 'hiddenBaseProductIds', 'home', 'texts', 'appearance', 'contacts', 'banners', 'categories', 'createdAt', 'updatedAt'],
      pubSfAllowed
    );

  try {
    if (hasSettingsUpdate && existingSettingsSnap && !settingsValid) await deleteDoc(existingSettingsSnap.ref);
    if (hasCompanyUpdate && existingCompanySnap && !companyValid) await deleteDoc(existingCompanySnap.ref);
    if (hasCompanyUpdate && pubStoreSnap?.exists() && !pubStoreValid) await deleteDoc(pubStoreRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `settings/${settingsId}`);
  }

  const batch = writeBatch(db);

  if (hasSettingsUpdate) {
    const defSettings = getDefaultSettingsPayload(ownerId);
    const curData = existingSettingsSnap?.data() as Partial<SettingsDoc> | undefined;
    const mergedRaw = { ...defSettings, ...curData, ...settings };
    const cleanPatch = {
      reservePercent: Math.min(100, Math.max(0, round2(safeFinite(mergedRaw.reservePercent, 20)))),
      reinvestPercent: Math.min(100, Math.max(0, round2(safeFinite(mergedRaw.reinvestPercent, 80)))),
      workingCapitalGoal: round2(safeFiniteNonNeg(mergedRaw.workingCapitalGoal, 15000)),
      reserveOptionalGoal: round2(safeFiniteNonNeg(mergedRaw.reserveOptionalGoal, 5000)),
      defaultMinStock: Math.round(safeFiniteNonNeg(mergedRaw.defaultMinStock, 10)),
      categories: ensureNonEmptyStringList(mergedRaw.categories, defSettings.categories, 40),
      paymentMethods: ensureNonEmptyStringList(mergedRaw.paymentMethods, defSettings.paymentMethods, 30),
      salesChannels: ensureNonEmptyStringList(mergedRaw.salesChannels, defSettings.salesChannels, 30),
      expenseCategories: ensureNonEmptyStringList(mergedRaw.expenseCategories, defSettings.expenseCategories, 40),
      theme: mergedRaw.theme === 'light' ? ('light' as const) : ('dark' as const),
      lastBackupAt: trunc(mergedRaw.lastBackupAt, 60),
    };
    if (existingSettingsSnap && settingsValid) {
      batch.update(existingSettingsSnap.ref, {
        ...cleanPatch,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'settings', settingsId), {
        id: settingsId,
        ownerId,
        ...cleanPatch,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  if (hasCompanyUpdate && company) {
    const cleanName = trunc(company.name || 'A.S IMPORTS', 150) || 'A.S IMPORTS';
    const cleanPhone = trunc(company.phone, 40);
    const cleanPhoneDigits = trunc((company.phone ?? '').replace(/\D/g, ''), 30);
    const cleanLogo = trunc(company.logoUrl, 400000);

    if (existingCompanySnap && companyValid) {
      batch.update(existingCompanySnap.ref, {
        name: cleanName,
        cnpj: trunc(company.cnpj, 30),
        phone: cleanPhone,
        address: trunc(company.address, 300),
        logoUrl: cleanLogo,
        currency: 'BRL',
        timezone: 'America/Sao_Paulo',
        initialized: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'company', companyId), {
        id: companyId,
        ownerId,
        name: cleanName,
        cnpj: trunc(company.cnpj, 30),
        phone: cleanPhone,
        address: trunc(company.address, 300),
        logoUrl: cleanLogo,
        currency: 'BRL',
        timezone: 'America/Sao_Paulo',
        initialized: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const safeStoreInfo = {
      storeName: cleanName,
      logoUrl: cleanLogo,
      whatsappDisplay: cleanPhone,
      whatsappNumber: cleanPhoneDigits,
    };
    if (pubStoreSnap?.exists() && pubStoreValid) {
      batch.update(pubStoreRef, {
        ...safeStoreInfo,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(pubStoreRef, {
        id: 'store_main',
        ownerId,
        ...safeStoreInfo,
        instagramUrl: 'https://www.instagram.com/a.s_imports23?utm_source=qr&jplx=dGJ1a3J5Mml6enhn',
        facebookUrl: 'https://www.facebook.com/share/1BZ5PNTwB6/',
        deliveryInfo: 'Entrega combinada diretamente pelo WhatsApp.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const defTexts = getDefaultTextsConfig();
    const defApp = getDefaultAppearanceConfig();
    const defContacts = getDefaultContactsConfig();

    if (draftSnap?.exists() && draftValid) {
      const draftData = draftSnap.data() as Partial<StorefrontCmsDraftDoc>;
      const baseTexts = isPlainObject(draftData.texts) ? draftData.texts : {};
      const baseApp = isPlainObject(draftData.appearance) ? draftData.appearance : {};
      const baseContacts: Partial<typeof defContacts> = isPlainObject(draftData.contacts)
        ? (draftData.contacts as Partial<typeof defContacts>)
        : {};
      batch.update(draftRef, {
        texts: {
          ...defTexts,
          ...baseTexts,
          commercialName: cleanName,
        },
        ...(cleanLogo
          ? {
              appearance: {
                ...defApp,
                ...baseApp,
                logoUrl: cleanLogo,
              },
            }
          : {}),
        ...(cleanPhone
          ? {
              contacts: {
                ...defContacts,
                ...baseContacts,
                whatsappDisplay: cleanPhone,
                whatsappNumber:
                  cleanPhoneDigits ||
                  (typeof baseContacts.whatsappNumber === 'string' && baseContacts.whatsappNumber) ||
                  defContacts.whatsappNumber,
              },
            }
          : {}),
        updatedAt: serverTimestamp(),
      });
    }

    if (pubSfSnap?.exists() && pubSfValid) {
      const pubSfData = pubSfSnap.data() as Partial<PublicStorefrontDoc>;
      const baseTexts = isPlainObject(pubSfData.texts) ? pubSfData.texts : {};
      const baseApp = isPlainObject(pubSfData.appearance) ? pubSfData.appearance : {};
      const baseContacts: Partial<typeof defContacts> = isPlainObject(pubSfData.contacts)
        ? (pubSfData.contacts as Partial<typeof defContacts>)
        : {};
      batch.update(pubSfRef, {
        texts: {
          ...defTexts,
          ...baseTexts,
          commercialName: cleanName,
        },
        ...(cleanLogo
          ? {
              appearance: {
                ...defApp,
                ...baseApp,
                logoUrl: cleanLogo,
              },
            }
          : {}),
        ...(cleanPhone
          ? {
              contacts: {
                ...defContacts,
                ...baseContacts,
                whatsappDisplay: cleanPhone,
                whatsappNumber:
                  cleanPhoneDigits ||
                  (typeof baseContacts.whatsappNumber === 'string' && baseContacts.whatsappNumber) ||
                  defContacts.whatsappNumber,
              },
            }
          : {}),
        cacheTimestamp: Date.now(),
        updatedAt: serverTimestamp(),
      });
    } else if (pubSfSnap?.exists() && !pubSfValid) {
      const defHome = getDefaultHomeConfig();
      batch.set(pubSfRef, {
        id: 'published',
        ownerId,
        publishedVersion: 1,
        cacheTimestamp: Date.now(),
        hiddenBaseProductIds: [],
        home: defHome,
        texts: { ...defTexts, commercialName: cleanName },
        appearance: cleanLogo ? { ...defApp, logoUrl: cleanLogo } : defApp,
        contacts: cleanPhone
          ? {
              ...defContacts,
              whatsappDisplay: cleanPhone,
              whatsappNumber: cleanPhoneDigits || defContacts.whatsappNumber,
            }
          : defContacts,
        banners: [],
        categories: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  addAuditToBatch(batch, user, ownerId, {
    operationType: 'alteracao_configuracoes',
    entityType: 'settings',
    entityId: settingsId,
    description: 'Configurações do painel atualizadas.',
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `settings/${settingsId}`);
  }
}

export async function deleteEntityDoc(collectionName: string, docId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, collectionName, docId));
    if (collectionName === 'kits' || collectionName === 'products') {
      await deleteDoc(doc(db, 'public_catalog', docId));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${docId}`);
  }
}
