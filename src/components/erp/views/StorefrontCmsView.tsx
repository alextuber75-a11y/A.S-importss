import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  FolderKanban,
  Globe,
  History,
  Image as ImageIcon,
  Layers,
  Layout,
  Link2,
  Monitor,
  Package,
  Palette,
  Phone,
  Plus,
  Rocket,
  RotateCcw,
  Save,
  Search,
  Share2,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatUiError } from '../../../lib/firebase';
import { PRODUCTS } from '../../../data/products';
import {
  getDefaultAppearanceConfig,
  getDefaultContactsConfig,
  getDefaultHomeConfig,
  getDefaultTextsConfig,
} from '../../../data/storefrontDefaults';
import {
  ErpDataState,
  HomeSectionConfig,
  KitDoc,
  MediaFolder,
  ProductDoc,
  PublicCatalogItem,
  PublicStorefrontDoc,
  StorefrontBannerDoc,
  StorefrontCategoryDoc,
  StorefrontCmsDraftDoc,
  StorefrontCollectionConfig,
  StorefrontMediaDoc,
  StorefrontMenuItem,
  StorefrontRevisionDoc,
} from '../../../types/erp';
import {
  buildEmptyDraft,
  deleteStorefrontBanner,
  deleteStorefrontCategory,
  ensureCmsDraftBootstrap,
  importBaseProductsToCms,
  publishStorefrontChanges,
  reorderStorefrontBanners,
  reorderStorefrontCategories,
  restoreCmsRevision,
  saveCmsDraft,
  saveStorefrontBanner,
  saveStorefrontCategory,
  subscribeCmsAdminData,
  unpublishScheduledOrRevertToDraft,
  uploadStorefrontMediaFile,
} from '../../../services/cmsService';
import {
  buildSanitizedPublicItemPayload,
  deleteEntityDoc,
  deleteProductWithAudit,
  makeId,
  saveKit,
  saveProduct,
} from '../../../services/erpService';
import { PublicStorefront } from '../../PublicStorefront';
import { MediaLibraryModal } from './MediaLibraryModal';

type CmsTabId =
  | 'home'
  | 'banners'
  | 'produtos'
  | 'categorias'
  | 'kits'
  | 'menus'
  | 'textos'
  | 'aparencia'
  | 'contatos'
  | 'redes'
  | 'publicacao';

const CMS_TABS: Array<{ id: CmsTabId; label: string; icon: typeof Layout }> = [
  { id: 'home', label: 'Página inicial', icon: Layout },
  { id: 'banners', label: 'Banners', icon: ImageIcon },
  { id: 'produtos', label: 'Produtos', icon: Package },
  { id: 'categorias', label: 'Categorias & Coleções', icon: FolderKanban },
  { id: 'kits', label: 'Kits e ofertas', icon: Layers },
  { id: 'menus', label: 'Menu e navegação', icon: Link2 },
  { id: 'textos', label: 'Textos e UX', icon: FileText },
  { id: 'aparencia', label: 'Aparência', icon: Palette },
  { id: 'contatos', label: 'Contatos', icon: Phone },
  { id: 'redes', label: 'Redes sociais', icon: Share2 },
  { id: 'publicacao', label: 'Publicação e histórico', icon: History },
];

const CMS_SEARCH_INDEX: Array<{ tab: CmsTabId; title: string; keywords: string }> = [
  { tab: 'home', title: 'Capa Hero, Título, Subtítulo e Botão CTA', keywords: 'hero capa banner inicial titulo subtitulo botao' },
  { tab: 'home', title: 'Seções da Página Inicial & Seções Personalizadas', keywords: 'secoes ordem ocultar visivel personalizada' },
  { tab: 'banners', title: 'Banners Promocionais Desktop/Mobile e Agendamento', keywords: 'banner imagens campanha data agendar' },
  { tab: 'produtos', title: 'Produtos, Preços, Variantes (Cores/Tamanhos/Marcas/Modelos)', keywords: 'produto novo duplicar excluir preco promocao cores tamanhos marcas modelos estoque' },
  { tab: 'categorias', title: 'Categorias da Vitrine', keywords: 'categoria filtro imagem ordem' },
  { tab: 'categorias', title: 'Coleções de Produtos Selecionadas', keywords: 'colecao grupo curadoria produtos' },
  { tab: 'kits', title: 'Kits de 3, 6 e 12 Pares, Composição e Ofertas', keywords: 'kit combo 3 6 12 pares composicao oferta desconto' },
  { tab: 'menus', title: 'Menu do Cabeçalho, Links do Rodapé e Navegação', keywords: 'menu navegacao link cabecalho rodape header footer' },
  { tab: 'textos', title: 'Identidade Comercial, Slogan, Avisos, Entrega e FAQ', keywords: 'nome slogan aviso frete entrega troca privacidade faq rodape' },
  { tab: 'textos', title: 'Textos de Botões, Carrinho e Experiência do Cliente (UX)', keywords: 'ux botao adicionar carrinho sacola whatsapp busca' },
  { tab: 'aparencia', title: 'Logo, Favicon, Cores, Tema Claro/Escuro e Fontes', keywords: 'logo favicon cor paleta fonte tema escuro claro' },
  { tab: 'aparencia', title: 'Escala de Textos, Bordas, Cards, Ícones e Layout', keywords: 'escala borda icone card grid lista layout' },
  { tab: 'contatos', title: 'WhatsApp Oficial, Telefone, E-mail e Horário', keywords: 'whatsapp telefone email endereco horario atendimento' },
  { tab: 'redes', title: 'Instagram, Facebook, TikTok e Outras Redes', keywords: 'instagram facebook tiktok rede social link' },
  { tab: 'publicacao', title: 'Publicação ao Vivo, Agendamento e Histórico de Versões', keywords: 'publicar agendar restaurar historico versao' },
];

const PRESET_PROMO_BADGES = [
  'Oferta relâmpago',
  'Mais vendido',
  'Novidade',
  'Exclusivo',
  'Maior economia',
  'Últimas unidades',
  'Promoção especial',
];

const INPUT_CLS =
  'w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#C9A227] focus:outline-none dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100';

const LABEL_CLS =
  'mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400';

const CARD_CLS =
  'rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-[#111114] sm:p-5';

interface StorefrontCmsViewProps {
  user: User;
  data: ErpDataState;
  onSyncSuccess?: () => void;
}

export function StorefrontCmsView({
  user,
  data,
  onSyncSuccess,
}: StorefrontCmsViewProps) {
  const [activeTab, setActiveTab] = useState<CmsTabId>('home');
  const [remoteDraft, setRemoteDraft] = useState<StorefrontCmsDraftDoc | null>(null);
  const [localDraft, setLocalDraft] = useState<StorefrontCmsDraftDoc>(() =>
    buildEmptyDraft(user.uid)
  );
  const [hasUnsavedLocalEdits, setHasUnsavedLocalEdits] = useState(false);
  const hasUnsavedRef = useRef(false);
  hasUnsavedRef.current = hasUnsavedLocalEdits;
  const [publishedDoc, setPublishedDoc] = useState<PublicStorefrontDoc | null>(null);
  const [banners, setBanners] = useState<StorefrontBannerDoc[]>([]);
  const [categories, setCategories] = useState<StorefrontCategoryDoc[]>([]);
  const [mediaList, setMediaList] = useState<StorefrontMediaDoc[]>([]);
  const [revisions, setRevisions] = useState<StorefrontRevisionDoc[]>([]);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>(
    'desktop'
  );
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);
  const [scheduleInput, setScheduleInput] = useState('');

  // Media Picker Callback State
  const [mediaPicker, setMediaPicker] = useState<{
    folder: MediaFolder;
    onPick: (url: string) => void;
  } | null>(null);

  // Banner Editor State
  const [editingBanner, setEditingBanner] =
    useState<Partial<StorefrontBannerDoc> | null>(null);
  const [confirmDeleteBannerId, setConfirmDeleteBannerId] = useState<string | null>(
    null
  );

  // Category Editor State
  const [editingCategory, setEditingCategory] =
    useState<Partial<StorefrontCategoryDoc> | null>(null);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);

  // Settings Search
  const [settingsQuery, setSettingsQuery] = useState('');

  // Product Commercial Editor State
  const [editingProduct, setEditingProduct] = useState<Partial<ProductDoc> | null>(null);
  const [variantColorsText, setVariantColorsText] = useState('');
  const [variantSizesText, setVariantSizesText] = useState('');
  const [variantBrandsText, setVariantBrandsText] = useState('');
  const [variantModelsText, setVariantModelsText] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);

  // Kit Commercial Editor State
  const [editingKit, setEditingKit] = useState<Partial<KitDoc> | null>(null);
  const [confirmDeleteKitId, setConfirmDeleteKitId] = useState<string | null>(null);

  // Collection Editor State
  const [editingCollection, setEditingCollection] = useState<StorefrontCollectionConfig | null>(null);

  // New Custom Home Section State
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [newSectionSubtitle, setNewSectionSubtitle] = useState('');
  const [newSectionContent, setNewSectionContent] = useState('');

  // Modal inline feedback & upload state
  const [modalError, setModalError] = useState('');
  const [uploadingProductImg, setUploadingProductImg] = useState(false);

  const openProductEditor = (prod: Partial<ProductDoc>) => {
    setModalError('');
    setEditingProduct({ ...prod });
    setVariantColorsText((prod.colors ?? []).join(', '));
    setVariantSizesText((prod.sizes ?? []).join(', '));
    setVariantBrandsText((prod.brands ?? []).join(', '));
    setVariantModelsText((prod.models ?? []).join(', '));
  };

  const settingsMatches = useMemo(() => {
    const q = settingsQuery.trim().toLowerCase();
    if (!q) return [];
    return CMS_SEARCH_INDEX.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [settingsQuery]);

  useEffect(() => {
    let active = true;
    let unsub: (() => void) | null = null;
    const init = async () => {
      try {
        await ensureCmsDraftBootstrap(user);
      } catch (err) {
        if (active) {
          setFeedback({
            type: 'err',
            text: formatUiError(err, 'Não foi possível inicializar o gerenciador da vitrine.'),
          });
        }
      }
      if (!active) return;
      unsub = subscribeCmsAdminData(
        user.uid,
        {
          onDraft: (d) => {
            setRemoteDraft(d);
            if (d && !hasUnsavedRef.current) {
              const def = buildEmptyDraft(user.uid) as StorefrontCmsDraftDoc;
              setLocalDraft({
                ...def,
                ...d,
                home: {
                  ...def.home,
                  ...(d.home ?? {}),
                  sections: Array.isArray(d.home?.sections) ? d.home.sections : def.home.sections,
                  menuItems: Array.isArray(d.home?.menuItems) ? d.home.menuItems : def.home.menuItems,
                  collections: Array.isArray(d.home?.collections) ? d.home.collections : def.home.collections,
                },
                texts: {
                  ...def.texts,
                  ...(d.texts ?? {}),
                  faqItems: Array.isArray(d.texts?.faqItems) ? d.texts.faqItems : def.texts.faqItems,
                },
                appearance: { ...def.appearance, ...(d.appearance ?? {}) },
                contacts: { ...def.contacts, ...(d.contacts ?? {}) },
              });
            }
          },
          onPublished: setPublishedDoc,
          onBanners: setBanners,
          onCategories: setCategories,
          onMedia: setMediaList,
          onRevisions: (revs) => {
            const sorted = revs.slice().sort((a, b) => {
              const ta =
                (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
              const tb =
                (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
              return tb - ta;
            });
            setRevisions(sorted);
          },
        },
        (err) => setFeedback({ type: 'err', text: formatUiError(err) })
      );
    };
    void init();
    return () => {
      active = false;
      unsub?.();
    };
  }, [user]);

  const showOk = (text: string) => {
    setFeedback({ type: 'ok', text });
  };

  const showErr = (err: unknown) => {
    setFeedback({
      type: 'err',
      text: formatUiError(err, 'Erro ao executar operação.'),
    });
  };

  const updateDraftField = <K extends keyof StorefrontCmsDraftDoc>(
    key: K,
    val: StorefrontCmsDraftDoc[K]
  ) => {
    setHasUnsavedLocalEdits(true);
    setLocalDraft((prev) => ({ ...prev, [key]: val }));
  };

  const handleSaveDraft = async (summary = 'Alterações salvas no rascunho') => {
    setBusy(true);
    setFeedback(null);
    try {
      await saveCmsDraft(user, localDraft, remoteDraft, summary);
      setHasUnsavedLocalEdits(false);
      showOk('Rascunho salvo com sucesso. A vitrine pública só mudará ao publicar.');
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleDiscardLocalEdits = () => {
    const def = buildEmptyDraft(user.uid) as StorefrontCmsDraftDoc;
    const d = remoteDraft;
    setLocalDraft(
      d
        ? {
            ...def,
            ...d,
            home: {
              ...def.home,
              ...(d.home ?? {}),
              sections: Array.isArray(d.home?.sections) ? d.home.sections : def.home.sections,
              menuItems: Array.isArray(d.home?.menuItems) ? d.home.menuItems : def.home.menuItems,
              collections: Array.isArray(d.home?.collections) ? d.home.collections : def.home.collections,
            },
            texts: {
              ...def.texts,
              ...(d.texts ?? {}),
              faqItems: Array.isArray(d.texts?.faqItems) ? d.texts.faqItems : def.texts.faqItems,
            },
            appearance: { ...def.appearance, ...(d.appearance ?? {}) },
            contacts: { ...def.contacts, ...(d.contacts ?? {}) },
          }
        : def
    );
    setHasUnsavedLocalEdits(false);
    showOk('Alterações não salvas foram descartadas.');
  };

  const handlePublishNow = async (scheduledAt?: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await publishStorefrontChanges(
        user,
        localDraft,
        banners,
        categories,
        { scheduledAt }
      );
      setHasUnsavedLocalEdits(false);
      setShowPublishConfirm(false);
      setScheduleInput('');
      if (res.scheduled) {
        showOk(`Publicação agendada para ${scheduledAt}.`);
      } else {
        showOk(
          `Vitrine publicada ao vivo (versão v${res.version})! Todas as alterações já estão no site.`
        );
      }
    } catch (err) {
      setShowPublishConfirm(false);
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleCancelSchedule = async () => {
    setBusy(true);
    try {
      await unpublishScheduledOrRevertToDraft(user, localDraft);
      setHasUnsavedLocalEdits(false);
      showOk('Agendamento cancelado e mantido como rascunho.');
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreRevision = async (rev: StorefrontRevisionDoc) => {
    setBusy(true);
    setFeedback(null);
    try {
      await restoreCmsRevision(user, rev, localDraft);
      setHasUnsavedLocalEdits(false);
      showOk(
        'Versão restaurada para o Rascunho! Revise ou clique em PUBLICAR ALTERAÇÕES para colocar no ar.'
      );
    } catch (err) {
      showErr(err);
    } finally {
      setBusy(false);
    }
  };

  const handleResetDefaults = () => {
    setHasUnsavedLocalEdits(true);
    setLocalDraft((prev) => ({
      ...prev,
      home: getDefaultHomeConfig(),
      texts: getDefaultTextsConfig(),
      appearance: getDefaultAppearanceConfig(),
      contacts: getDefaultContactsConfig(),
    }));
    showOk(
      'Configurações padrão restauradas no editor. Salve o rascunho ou publique para aplicar.'
    );
  };

  // Preview payload built dynamically from localDraft + banners + categories + ERP published products/kits
  const previewPayload = useMemo<{
    storefront: PublicStorefrontDoc;
    catalogItems: PublicCatalogItem[];
  }>(() => {
    const activeBanners = banners
      .filter((b) => b.status === 'ativo')
      .sort((a, b) => a.order - b.order)
      .map((b) => ({
        id: b.id,
        title: b.title,
        subtitle: b.subtitle,
        desktopImage: b.desktopImage,
        mobileImage: b.mobileImage,
        buttonText: b.buttonText,
        buttonLink: b.buttonLink,
        isPrimary: b.isPrimary,
        order: b.order,
      }));

    const activeCats = categories
      .filter((c) => c.active)
      .sort((a, b) => a.order - b.order)
      .map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        imageUrl: c.imageUrl,
        order: c.order,
      }));

    const prodItems: PublicCatalogItem[] = data.products
      .filter((p) => p.published && p.status === 'ativo')
      .map((p) => ({
        id: p.id,
        ownerId: p.ownerId,
        ...buildSanitizedPublicItemPayload({
          tipo: 'produto',
          published: true,
          status: p.status,
          nomeComercial: p.publicName || p.name,
          descricaoComercial: p.publicDescription ?? p.description,
          imagem: p.imageUrl,
          imagens: p.publicImages,
          precoVenda: p.salePrice,
          precoPromocional: p.promoPrice,
          etiqueta: p.promoBadge,
          etiquetaCor: p.promoBadgeColor,
          etiquetaEstilo: p.promoBadgeStyle,
          disponibilidade: p.availability,
          categoria: p.category,
          marca: p.brand,
          destaque: p.featured,
          novidade: p.isNew,
          oferta: p.isOffer,
          maisVendido: p.isBestSeller,
          exibirNaHome: p.showOnHome,
          exibirNaCategoria: p.showInCategory,
          exibirEmOfertas: p.showInOffers,
          exibirEmNovidades: p.showInNewArrivals,
          exibirEmDestaques: p.showInFeatured,
          ordem: p.displayOrder,
          agendadoPara: p.scheduledPublishAt,
          sku: p.sku,
          cores: p.colors,
          tamanhos: p.sizes,
          marcas: p.brands,
          modelos: p.models,
          pairCount: p.pairCount,
          priceNote: p.priceNote,
          usarFotosPorMarcaCor: p.useBrandColorImages,
          brandColorImages: p.brandColorImages,
        }),
      }));

    const kitItems: PublicCatalogItem[] = data.kits
      .filter((k) => k.published && k.status === 'ativo')
      .map((k) => ({
        id: k.id,
        ownerId: k.ownerId,
        ...buildSanitizedPublicItemPayload({
          tipo: 'kit',
          published: true,
          status: k.status,
          nomeComercial: k.publicName || k.name,
          descricaoComercial: k.publicDescription,
          imagem: k.imageUrl,
          imagens: k.publicImages,
          precoVenda: k.salePrice,
          precoPromocional: k.promoPrice,
          etiqueta: k.promoBadge,
          etiquetaCor: k.promoBadgeColor,
          etiquetaEstilo: k.promoBadgeStyle,
          disponibilidade: k.availability,
          categoria: k.category || 'Kits',
          marca: 'Kit A.S IMPORTS',
          destaque: k.featured,
          oferta: (k.promoPrice ?? 0) > 0 || (k.promoDiscount ?? 0) > 0,
          exibirNaHome: true,
          exibirNaCategoria: true,
          exibirEmOfertas: (k.promoPrice ?? 0) > 0,
          exibirEmDestaques: k.featured,
          ordem: k.displayOrder,
          linkCompra: k.purchaseLink,
          componentesResumo: k.components.map(
            (c) => `${c.quantity}x ${c.productName}`
          ),
          pairCount:
            k.components.reduce((sum, c) => sum + Math.max(0, c.quantity || 0), 0) ||
            undefined,
          dataInicio: k.startDate,
          dataFim: k.endDate,
          sku: k.sku,
        }),
      }));

    return {
      storefront: {
        id: 'preview',
        ownerId: user.uid,
        publishedVersion: localDraft.publishedVersion,
        cacheTimestamp: Date.now(),
        hiddenBaseProductIds: localDraft.hiddenBaseProductIds ?? [],
        home: localDraft.home,
        texts: localDraft.texts,
        appearance: localDraft.appearance,
        contacts: localDraft.contacts,
        banners: activeBanners,
        categories: activeCats,
      },
      catalogItems: [...prodItems, ...kitItems],
    };
  }, [localDraft, banners, categories, data.products, data.kits, user.uid]);

  const unimportedBaseCount = useMemo(() => {
    const existingIds = new Set(data.products.map((p) => String(p.id ?? '').toLowerCase()));
    const existingSkus = new Set(data.products.map((p) => String(p.sku ?? '').toLowerCase()));
    const existingNames = new Set(data.products.map((p) => String(p.name ?? '').trim().toLowerCase()));
    return PRODUCTS.filter((bp) => {
      const sanitizedId = bp.id.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
      return !(
        existingIds.has(bp.id.toLowerCase()) ||
        existingIds.has(sanitizedId) ||
        existingSkus.has(bp.id.toLowerCase()) ||
        existingSkus.has(sanitizedId) ||
        existingNames.has(bp.name.trim().toLowerCase())
      );
    }).length;
  }, [data.products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return data.products
      .slice()
      .sort((a, b) => (a.displayOrder ?? 100) - (b.displayOrder ?? 100))
      .filter(
        (p) =>
          !q ||
          (p.name ?? '').toLowerCase().includes(q) ||
          (p.publicName ?? '').toLowerCase().includes(q) ||
          (p.sku ?? '').toLowerCase().includes(q) ||
          (p.category ?? '').toLowerCase().includes(q)
      );
  }, [data.products, productSearch]);

  const moveHomeSection = (idx: number, delta: -1 | 1) => {
    const sorted = (localDraft.home.sections ?? [])
      .slice()
      .sort((a, b) => a.order - b.order);
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;
    const copy = sorted.slice();
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    const reindexed = copy.map((sec, i) => ({ ...sec, order: i + 1 }));
    updateDraftField('home', { ...localDraft.home, sections: reindexed });
  };

  const handleAddCustomSection = () => {
    if (!newSectionTitle.trim()) return;
    const currentSections = localDraft.home.sections ?? [];
    const nextOrder =
      currentSections.reduce((m, s) => Math.max(m, s.order), 0) + 1;
    const newSec: HomeSectionConfig = {
      id: makeId('sec'),
      kind: 'personalizada',
      title: newSectionTitle.trim(),
      subtitle: newSectionSubtitle.trim(),
      content: newSectionContent.trim(),
      visible: true,
      order: nextOrder,
    };
    updateDraftField('home', {
      ...localDraft.home,
      sections: [...currentSections, newSec],
    });
    setNewSectionTitle('');
    setNewSectionSubtitle('');
    setNewSectionContent('');
  };

  const statusBadge = () => {
    const st = hasUnsavedLocalEdits ? 'rascunho' : localDraft.publishStatus;
    if (st === 'publicado') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-500">
          <CheckCircle2 className="h-3.5 w-3.5" />
          PUBLICADO · v{publishedDoc?.publishedVersion ?? localDraft.publishedVersion}
        </span>
      );
    }
    if (st === 'agendado') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-400">
          <Calendar className="h-3.5 w-3.5" />
          AGENDADO ({localDraft.scheduledPublishAt?.replace('T', ' ')})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-500">
        <Sparkles className="h-3.5 w-3.5" />
        RASCUNHO {hasUnsavedLocalEdits ? '(edições pendentes)' : '(não publicado)'}
      </span>
    );
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Sticky Top Command Bar */}
      <div className="sticky top-16 z-20 rounded-xl border border-zinc-200 bg-white/95 p-4 shadow-md backdrop-blur-md dark:border-zinc-800 dark:bg-[#111114]/95">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-lg font-bold tracking-tight sm:text-xl">
                Gerenciar Vitrine
              </h1>
              {statusBadge()}
            </div>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Centro completo de controle do site público A.S IMPORTS. Edite textos, banners, produtos, aparência, contatos e publique ao vivo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasUnsavedLocalEdits && (
              <button
                type="button"
                disabled={busy}
                onClick={handleDiscardLocalEdits}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 text-xs font-bold text-red-500 hover:bg-red-500/15 disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Descartar Alterações</span>
              </button>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() => handleSaveDraft()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-bold text-zinc-800 hover:border-[#C9A227] disabled:opacity-50 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5 text-[#C9A227]" />
              <span>SALVAR RASCUNHO</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPreviewModal(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-bold text-zinc-800 hover:border-[#C9A227] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-sky-400" />
              <span>Pré-visualizar Rascunho</span>
            </button>

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-bold text-zinc-800 hover:border-[#C9A227] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
            >
              <Globe className="h-3.5 w-3.5 text-emerald-400" />
              <span>VISUALIZAR VITRINE</span>
              <ExternalLink className="h-3 w-3 opacity-70" />
            </a>

            <button
              type="button"
              disabled={busy}
              onClick={() => setShowPublishConfirm(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#C9A227] px-4 text-xs font-extrabold text-black hover:bg-[#DFBE4D] disabled:opacity-50 cursor-pointer"
            >
              <Rocket className="h-3.5 w-3.5" />
              <span>PUBLICAR ALTERAÇÕES</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`mt-3 flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
              feedback.type === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
                : 'border-red-500/30 bg-red-500/10 text-red-500'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="ml-2 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Pesquisa de Configurações + Tabs Strip */}
      <div className="space-y-2.5">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={settingsQuery}
            onChange={(e) => setSettingsQuery(e.target.value)}
            placeholder="Pesquisar configuração (ex: cores, kits, menu, whatsapp, frete)..."
            className="min-h-[36px] w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-xs text-zinc-900 focus:border-[#C9A227] focus:outline-none dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-100"
          />
          {settingsMatches.length > 0 && (
            <div className="absolute left-0 right-0 top-10 z-30 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-800 dark:bg-[#111114]">
              {settingsMatches.map((m, idx) => (
                <button
                  key={`${m.tab}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveTab(m.tab);
                    setSettingsQuery('');
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <span className="font-semibold">{m.title}</span>
                  <span className="ml-2 shrink-0 text-[10px] font-bold uppercase text-[#C9A227]">
                    {CMS_TABS.find((t) => t.id === m.tab)?.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-zinc-200 bg-white p-1.5 dark:border-zinc-800 dark:bg-[#111114]">
          {CMS_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C9A227] font-bold text-black'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* ABA 1: PÁGINA INICIAL */}
      {/* ===================================================================== */}
      {activeTab === 'home' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className={CARD_CLS}>
            <h2 className="font-display text-sm font-bold">
              Abertura &amp; Chamada Principal (Hero)
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className={LABEL_CLS}>Título Principal</label>
                <input
                  type="text"
                  value={localDraft.home.heroTitle}
                  onChange={(e) =>
                    updateDraftField('home', {
                      ...localDraft.home,
                      heroTitle: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Subtítulo</label>
                <input
                  type="text"
                  value={localDraft.home.heroSubtitle}
                  onChange={(e) =>
                    updateDraftField('home', {
                      ...localDraft.home,
                      heroSubtitle: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Texto de Apresentação</label>
                <textarea
                  rows={3}
                  value={localDraft.home.heroPresentationText}
                  onChange={(e) =>
                    updateDraftField('home', {
                      ...localDraft.home,
                      heroPresentationText: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS}>Texto do Botão Principal</label>
                  <input
                    type="text"
                    value={localDraft.home.ctaText}
                    onChange={(e) =>
                      updateDraftField('home', {
                        ...localDraft.home,
                        ctaText: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Destino do Botão</label>
                  <input
                    type="text"
                    value={localDraft.home.ctaLink}
                    onChange={(e) =>
                      updateDraftField('home', {
                        ...localDraft.home,
                        ctaLink: e.target.value,
                      })
                    }
                    placeholder="#vitrine ou https://..."
                    className={INPUT_CLS}
                  />
                </div>
              </div>
              <div>
                <label className={LABEL_CLS}>Imagem de Destaque / Capa</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={localDraft.home.heroImage}
                    onChange={(e) =>
                      updateDraftField('home', {
                        ...localDraft.home,
                        heroImage: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setMediaPicker({
                        folder: 'banners',
                        onPick: (url) => {
                          updateDraftField('home', {
                            ...localDraft.home,
                            heroImage: url,
                          });
                          setMediaPicker(null);
                        },
                      })
                    }
                    className="shrink-0 rounded-lg border border-zinc-300 px-3 text-xs font-semibold hover:border-[#C9A227] dark:border-zinc-700 cursor-pointer"
                  >
                    Biblioteca
                  </button>
                </div>
                {localDraft.home.heroImage && (
                  <img
                    src={localDraft.home.heroImage}
                    alt="Prévia capa"
                    className="mt-2 h-28 w-full rounded-lg border border-zinc-200 object-cover dark:border-zinc-800"
                  />
                )}
              </div>
              <div>
                <label className={LABEL_CLS}>Banner Principal Associado</label>
                <select
                  value={localDraft.home.primaryBannerId ?? ''}
                  onChange={(e) =>
                    updateDraftField('home', {
                      ...localDraft.home,
                      primaryBannerId: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                >
                  <option value="">Usar imagem de destaque configurada acima</option>
                  {banners.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({b.status})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className={CARD_CLS}>
            <h2 className="font-display text-sm font-bold">
              Seções da Página Inicial (Ativar, Ordenar e Editar)
            </h2>
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              Reordene a sequência em que os blocos aparecem para os clientes e ative/desative qualquer seção.
            </p>
            <div className="mt-4 space-y-2">
              {localDraft.home.sections
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((sec, idx, arr) => (
                  <div
                    key={sec.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 p-2.5 dark:border-zinc-800"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase dark:bg-zinc-800">
                          {sec.kind}
                        </span>
                        <input
                          type="text"
                          value={sec.title}
                          onChange={(e) => {
                            const updated = localDraft.home.sections.map((s) =>
                              s.id === sec.id
                                ? { ...s, title: e.target.value }
                                : s
                            );
                            updateDraftField('home', {
                              ...localDraft.home,
                              sections: updated,
                            });
                          }}
                          className="min-w-0 flex-1 bg-transparent text-xs font-bold focus:outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        value={sec.subtitle ?? ''}
                        placeholder="Subtítulo opcional..."
                        onChange={(e) => {
                          const updated = localDraft.home.sections.map((s) =>
                            s.id === sec.id
                              ? { ...s, subtitle: e.target.value }
                              : s
                          );
                          updateDraftField('home', {
                            ...localDraft.home,
                            sections: updated,
                          });
                        }}
                        className="mt-0.5 w-full bg-transparent text-[11px] text-zinc-500 focus:outline-none"
                      />
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const updated = localDraft.home.sections.map((s) =>
                            s.id === sec.id ? { ...s, visible: !s.visible } : s
                          );
                          updateDraftField('home', {
                            ...localDraft.home,
                            sections: updated,
                          });
                        }}
                        className={`rounded-md px-2 py-1 text-[10px] font-bold cursor-pointer ${
                          sec.visible
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-zinc-200 text-zinc-500 dark:bg-zinc-800'
                        }`}
                      >
                        {sec.visible ? 'Visível' : 'Oculta'}
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveHomeSection(idx, -1)}
                        className="rounded p-1 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === arr.length - 1}
                        onClick={() => moveHomeSection(idx, 1)}
                        className="rounded p-1 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      {sec.kind === 'personalizada' && (
                        <button
                          type="button"
                          onClick={() => {
                            updateDraftField('home', {
                              ...localDraft.home,
                              sections: localDraft.home.sections.filter(
                                (s) => s.id !== sec.id
                              ),
                            });
                          }}
                          className="rounded p-1 text-red-500 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>

            <div className="mt-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <p className="text-xs font-bold">Adicionar Nova Seção Personalizada</p>
              <div className="mt-2 space-y-2">
                <input
                  type="text"
                  value={newSectionTitle}
                  onChange={(e) => setNewSectionTitle(e.target.value)}
                  placeholder="Título da seção (ex: Atacado & Revenda)"
                  className={INPUT_CLS}
                />
                <input
                  type="text"
                  value={newSectionSubtitle}
                  onChange={(e) => setNewSectionSubtitle(e.target.value)}
                  placeholder="Subtítulo / chamada curta"
                  className={INPUT_CLS}
                />
                <textarea
                  rows={2}
                  value={newSectionContent}
                  onChange={(e) => setNewSectionContent(e.target.value)}
                  placeholder="Conteúdo exibido na vitrine..."
                  className={INPUT_CLS}
                />
                <button
                  type="button"
                  onClick={handleAddCustomSection}
                  disabled={!newSectionTitle.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A227] px-3 py-1.5 text-xs font-bold text-black disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar Seção
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ABA 2: BANNERS */}
      {/* ===================================================================== */}
      {activeTab === 'banners' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold">
                Banners Promocionais da Vitrine ({banners.length})
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Cadastre banners para desktop e celular com agendamento por data. Publique para atualizar a vitrine.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setModalError('');
                setEditingBanner({
                  title: '',
                  subtitle: '',
                  desktopImage: '',
                  mobileImage: '',
                  buttonText: 'Ver Ofertas',
                  buttonLink: '#vitrine',
                  startDate: '',
                  endDate: '',
                  status: 'ativo',
                  order: banners.length + 1,
                  isPrimary: banners.length === 0,
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A227] px-3.5 py-2 text-xs font-bold text-black hover:bg-[#DFBE4D] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Novo Banner
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {banners.map((b, idx) => (
              <div key={b.id} className={CARD_CLS}>
                <div className="relative aspect-[16/7] w-full overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-900">
                  {b.desktopImage ? (
                    <img
                      src={b.desktopImage}
                      alt={b.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-zinc-400">
                      Sem imagem
                    </div>
                  )}
                  <span
                    className={`absolute left-2 top-2 rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                      b.status === 'ativo'
                        ? 'bg-emerald-600 text-white'
                        : b.status === 'agendado'
                          ? 'bg-sky-600 text-white'
                          : 'bg-zinc-700 text-zinc-200'
                    }`}
                  >
                    {b.status}
                  </span>
                  {b.isPrimary && (
                    <span className="absolute right-2 top-2 rounded bg-[#C9A227] px-2 py-0.5 text-[10px] font-bold text-black">
                      Principal
                    </span>
                  )}
                </div>

                <div className="mt-3">
                  <p className="font-display text-sm font-bold">{b.title}</p>
                  {b.subtitle && (
                    <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500">
                      {b.subtitle}
                    </p>
                  )}
                  {(b.startDate || b.endDate) && (
                    <p className="mt-1 text-[11px] text-zinc-400">
                      Período: {b.startDate || 'agora'} até {b.endDate || 'sem fim'}
                    </p>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busy || idx === 0}
                      onClick={async () => {
                        const copy = banners.slice();
                        const [m] = copy.splice(idx, 1);
                        copy.splice(idx - 1, 0, m);
                        setBusy(true);
                        try {
                          await reorderStorefrontBanners(copy);
                          showOk('Ordem dos banners atualizada. Publique para aplicar na vitrine.');
                        } catch (err) {
                          showErr(err);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="rounded border border-zinc-200 p-1.5 disabled:opacity-30 dark:border-zinc-700 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy || idx === banners.length - 1}
                      onClick={async () => {
                        const copy = banners.slice();
                        const [m] = copy.splice(idx, 1);
                        copy.splice(idx + 1, 0, m);
                        setBusy(true);
                        try {
                          await reorderStorefrontBanners(copy);
                          showOk('Ordem dos banners atualizada. Publique para aplicar na vitrine.');
                        } catch (err) {
                          showErr(err);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="rounded border border-zinc-200 p-1.5 disabled:opacity-30 dark:border-zinc-700 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await saveStorefrontBanner(user, {
                            title: `${b.title} (Cópia)`,
                            subtitle: b.subtitle,
                            desktopImage: b.desktopImage,
                            mobileImage: b.mobileImage,
                            buttonText: b.buttonText,
                            buttonLink: b.buttonLink,
                            startDate: b.startDate,
                            endDate: b.endDate,
                            status: 'inativo',
                            order: banners.length + 1,
                            isPrimary: false,
                          });
                          showOk('Banner duplicado.');
                        } catch (err) {
                          showErr(err);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      title="Duplicar banner"
                      className="rounded border border-zinc-200 p-1.5 disabled:opacity-40 dark:border-zinc-700 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setModalError('');
                        setEditingBanner({ ...b });
                      }}
                      className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-semibold hover:border-[#C9A227] dark:border-zinc-700 cursor-pointer"
                    >
                      Editar
                    </button>
                    {confirmDeleteBannerId === b.id ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await deleteStorefrontBanner(b.id);
                            setConfirmDeleteBannerId(null);
                            showOk('Banner excluído.');
                          } catch (err) {
                            showErr(err);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded-lg bg-red-600 px-3 py-1 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                      >
                        Confirmar Exclusão
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteBannerId(b.id)}
                        className="rounded-lg border border-red-500/30 px-2.5 py-1 text-xs text-red-500 hover:bg-red-500/10 cursor-pointer"
                      >
                        Excluir
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ABA 3: PRODUTOS */}
      {/* ===================================================================== */}
      {activeTab === 'produtos' && (
        <div className="space-y-4">
          {unimportedBaseCount > 0 && (
            <div className="flex flex-col gap-3 rounded-xl border border-[#C9A227]/40 bg-[#C9A227]/10 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold text-[#C9A227]">
                  Produtos da vitrine prontos para cadastrar/sincronizar ({unimportedBaseCount})
                </p>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-300">
                  Importe os produtos do catálogo para gerenciar nomes, preços, promoções, fotos e publicação 100% pelo painel.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setFeedback(null);
                  try {
                    const count = await importBaseProductsToCms(
                      user,
                      data.products,
                      localDraft
                    );
                    onSyncSuccess?.();
                    showOk(
                      count > 0
                        ? `${count} produto(s) cadastrado(s) e publicado(s) no gerenciamento da vitrine!`
                        : 'Catálogo da vitrine sincronizado!'
                    );
                  } catch (err) {
                    showErr(err);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="shrink-0 rounded-lg bg-[#C9A227] px-4 py-2 text-xs font-bold text-black hover:bg-[#DFBE4D] cursor-pointer"
              >
                Cadastrar Produtos da Vitrine no CMS
              </button>
            </div>
          )}

          <div className={CARD_CLS}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-sm font-bold">
                  Gestão Comercial dos Produtos na Vitrine ({data.products.length})
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Crie, duplique, edite variantes (cores, tamanhos, marcas, modelos), preços, etiquetas e seções sem alterar custos internos.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Buscar produto ou SKU..."
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-[#18181B] sm:w-56"
                />
                <button
                  type="button"
                  onClick={() =>
                    openProductEditor({
                      name: '',
                      publicName: '',
                      sku: `PROD-${Date.now().toString(36).toUpperCase().slice(-4)}`,
                      category: categories[0]?.name || 'Meias',
                      brand: 'Nike',
                      description: '',
                      publicDescription: '',
                      unitCost: 0,
                      salePrice: 19.9,
                      promoPrice: 0,
                      stockQty: 10,
                      minStock: 3,
                      unit: 'par',
                      status: 'ativo',
                      published: true,
                      availability: 'disponivel',
                      displayOrder: data.products.length + 1,
                      showOnHome: true,
                      showInCategory: true,
                      colors: ['Preto', 'Branco'],
                      sizes: ['36-44'],
                      brands: ['Nike'],
                      models: [],
                    })
                  }
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#C9A227] px-3.5 py-2 text-xs font-bold text-black hover:bg-[#DFBE4D] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Novo Produto
                </button>
              </div>
            </div>

            <div className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-800">
              {filteredProducts.map((p) => {
                const hasPromo =
                  typeof p.promoPrice === 'number' &&
                  p.promoPrice > 0 &&
                  p.promoPrice < p.salePrice;
                return (
                  <div
                    key={p.id}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={
                          p.imageUrl ||
                          p.publicImages?.[0] ||
                          p.brandColorImages?.Nike?.Preto ||
                          '/icon.svg'
                        }
                        alt={p.publicName || p.name}
                        className="h-12 w-12 shrink-0 rounded-lg border border-zinc-200 bg-white object-contain p-1 dark:border-zinc-800"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-xs font-bold sm:text-sm">
                            {p.publicName || p.name}
                          </p>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              p.published && p.status === 'ativo'
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                            }`}
                          >
                            {p.published && p.status === 'ativo'
                              ? 'Publicado'
                              : 'Oculto'}
                          </span>
                          {p.promoBadge && (
                            <span className="rounded bg-[#C9A227]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#C9A227]">
                              {p.promoBadge}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-zinc-500">
                          {p.category} · Preço: R$ {(Number.isFinite(p.salePrice) ? p.salePrice : 0).toFixed(2)}
                          {hasPromo && ` → Promo: R$ ${(Number.isFinite(p.promoPrice) ? (p.promoPrice as number) : 0).toFixed(2)}`}
                          {p.pairCount && p.pairCount > 1 ? ` · Kit ${p.pairCount} un.` : ''} · Estoque:{' '}
                          {p.stockInformed === false ? 'Não informado' : `${p.stockQty ?? 0} ${p.unit}`} · Ordem:{' '}
                          {p.displayOrder ?? 100}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const safePromo =
                              typeof p.promoPrice === 'number' &&
                              p.promoPrice > 0 &&
                              p.promoPrice < p.salePrice
                                ? p.promoPrice
                                : 0;
                            await saveProduct(
                              user,
                              { ...p, promoPrice: safePromo, published: !p.published },
                              p
                            );
                            showOk(
                              !p.published
                                ? `${p.publicName || p.name} publicado na vitrine.`
                                : `${p.publicName || p.name} ocultado da vitrine.`
                            );
                          } catch (err) {
                            showErr(err);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold hover:border-[#C9A227] dark:border-zinc-700 cursor-pointer"
                      >
                        {p.published ? 'Ocultar' : 'Publicar'}
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        title="Duplicar produto"
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const { id: _ignored, createdAt: _c, updatedAt: _u, ...rest } = p;
                            const safePromo =
                              typeof p.promoPrice === 'number' &&
                              p.promoPrice > 0 &&
                              p.promoPrice < p.salePrice
                                ? p.promoPrice
                                : 0;
                            await saveProduct(user, {
                              ...rest,
                              promoPrice: safePromo,
                              name: `${p.name} (Cópia)`,
                              publicName: `${p.publicName || p.name} (Cópia)`,
                              sku: `${p.sku}-CP-${Date.now().toString(36).toUpperCase().slice(-3)}`,
                              published: false,
                              displayOrder: (p.displayOrder ?? 100) + 1,
                            });
                            showOk(`Produto "${p.publicName || p.name}" duplicado como rascunho oculto.`);
                          } catch (err) {
                            showErr(err);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded-lg border border-zinc-300 p-1.5 text-xs hover:border-[#C9A227] dark:border-zinc-700 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openProductEditor(p)}
                        className="rounded-lg bg-[#C9A227] px-3 py-1.5 text-xs font-bold text-black hover:bg-[#DFBE4D] cursor-pointer"
                      >
                        Editar Vitrine
                      </button>

                      {confirmDeleteProductId === p.id ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await deleteProductWithAudit(user, p);
                              setConfirmDeleteProductId(null);
                              showOk(`Produto "${p.publicName || p.name}" excluído.`);
                            } catch (err) {
                              showErr(err);
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          Confirmar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProductId(p.id)}
                          className="rounded-lg border border-red-500/30 p-1.5 text-red-500 hover:bg-red-500/10 cursor-pointer"
                          title="Excluir produto"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {filteredProducts.length === 0 && (
                <p className="py-8 text-center text-xs text-zinc-500">
                  Nenhum produto cadastrado ainda. Cadastre em Produtos ou importe os itens base acima.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ABA 4: CATEGORIAS */}
      {/* ===================================================================== */}
      {activeTab === 'categorias' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold">
                Categorias da Vitrine ({categories.length})
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Organize, ative/desative e edite as categorias exibidas nos filtros e seções da vitrine.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setModalError('');
                setEditingCategory({
                  name: '',
                  description: '',
                  imageUrl: '',
                  order: categories.length + 1,
                  active: true,
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A227] px-3.5 py-2 text-xs font-bold text-black hover:bg-[#DFBE4D] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Nova Categoria
            </button>
          </div>

          <div className={CARD_CLS}>
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {categories.map((cat, idx) => {
                const linkedCount = data.products.filter(
                  (p) => (p.category ?? '').toLowerCase() === (cat.name ?? '').toLowerCase()
                ).length;
                return (
                  <div
                    key={cat.id}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3">
                      {cat.imageUrl ? (
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="h-11 w-11 rounded-lg border border-zinc-200 bg-white object-cover dark:border-zinc-800"
                        />
                      ) : (
                        <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 text-zinc-400 dark:border-zinc-800">
                          <FolderKanban className="h-4 w-4" />
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold">{cat.name}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              cat.active
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : 'bg-zinc-200 text-zinc-500 dark:bg-zinc-800'
                            }`}
                          >
                            {cat.active ? 'Ativa' : 'Inativa'}
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            {linkedCount} produto(s)
                          </span>
                        </div>
                        {cat.description && (
                          <p className="text-xs text-zinc-500">{cat.description}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy || idx === 0}
                        onClick={async () => {
                          const copy = categories.slice();
                          const [m] = copy.splice(idx, 1);
                          copy.splice(idx - 1, 0, m);
                          setBusy(true);
                          try {
                            await reorderStorefrontCategories(copy);
                            showOk('Ordem das categorias atualizada. Publique para aplicar na vitrine.');
                          } catch (err) {
                            showErr(err);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded border border-zinc-200 p-1.5 disabled:opacity-30 dark:border-zinc-700 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy || idx === categories.length - 1}
                        onClick={async () => {
                          const copy = categories.slice();
                          const [m] = copy.splice(idx, 1);
                          copy.splice(idx + 1, 0, m);
                          setBusy(true);
                          try {
                            await reorderStorefrontCategories(copy);
                            showOk('Ordem das categorias atualizada. Publique para aplicar na vitrine.');
                          } catch (err) {
                            showErr(err);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded border border-zinc-200 p-1.5 disabled:opacity-30 dark:border-zinc-700 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setModalError('');
                          setEditingCategory({ ...cat });
                        }}
                        className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-semibold hover:border-[#C9A227] dark:border-zinc-700 cursor-pointer"
                      >
                        Editar
                      </button>
                      {confirmDeleteCatId === cat.id ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await deleteStorefrontCategory(cat.id);
                              setConfirmDeleteCatId(null);
                              showOk('Categoria excluída.');
                            } catch (err) {
                              showErr(err);
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="rounded-lg bg-red-600 px-3 py-1 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                        >
                          Confirmar ({linkedCount} prod.)
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCatId(cat.id)}
                          className="rounded-lg border border-red-500/30 px-2.5 py-1 text-xs text-red-500 hover:bg-red-500/10 cursor-pointer"
                        >
                          Excluir
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Coleções de Produtos Curadas */}
          <div className="pt-2 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-sm font-bold">
                  Coleções de Produtos ({(localDraft.home.collections ?? []).length})
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Agrupe produtos e kits em vitrines temáticas (ex: Linha Sport, Essentials, Promoção Semana).
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setEditingCollection({
                    id: '',
                    title: '',
                    subtitle: '',
                    description: '',
                    imageUrl: '',
                    productIds: [],
                    visible: true,
                    order: (localDraft.home.collections ?? []).length + 1,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A227] px-3.5 py-2 text-xs font-bold text-black hover:bg-[#DFBE4D] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Nova Coleção
              </button>
            </div>

            <div className={CARD_CLS}>
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {(localDraft.home.collections ?? [])
                  .slice()
                  .sort((a, b) => a.order - b.order)
                  .map((col, idx, arr) => (
                    <div
                      key={col.id}
                      className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3">
                        {col.imageUrl ? (
                          <img
                            src={col.imageUrl}
                            alt={col.title}
                            className="h-11 w-11 rounded-lg border border-zinc-200 bg-white object-cover dark:border-zinc-800"
                          />
                        ) : (
                          <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 text-zinc-400 dark:border-zinc-800">
                            <Sparkles className="h-4 w-4" />
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold">{col.title}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                col.visible
                                  ? 'bg-emerald-500/15 text-emerald-500'
                                  : 'bg-zinc-200 text-zinc-500 dark:bg-zinc-800'
                              }`}
                            >
                              {col.visible ? 'Visível' : 'Oculta'}
                            </span>
                            <span className="text-[11px] text-zinc-400">
                              {(col.productIds ?? []).length} item(ns)
                            </span>
                          </div>
                          {col.subtitle && (
                            <p className="text-xs text-zinc-500">{col.subtitle}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const copy = arr.slice();
                            const [m] = copy.splice(idx, 1);
                            copy.splice(idx - 1, 0, m);
                            updateDraftField('home', {
                              ...localDraft.home,
                              collections: copy.map((c, i) => ({ ...c, order: i + 1 })),
                            });
                          }}
                          className="rounded border border-zinc-200 p-1.5 disabled:opacity-30 dark:border-zinc-700 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === arr.length - 1}
                          onClick={() => {
                            const copy = arr.slice();
                            const [m] = copy.splice(idx, 1);
                            copy.splice(idx + 1, 0, m);
                            updateDraftField('home', {
                              ...localDraft.home,
                              collections: copy.map((c, i) => ({ ...c, order: i + 1 })),
                            });
                          }}
                          className="rounded border border-zinc-200 p-1.5 disabled:opacity-30 dark:border-zinc-700 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCollection({ ...col })}
                          className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-semibold hover:border-[#C9A227] dark:border-zinc-700 cursor-pointer"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraftField('home', {
                              ...localDraft.home,
                              collections: (localDraft.home.collections ?? []).filter(
                                (c) => c.id !== col.id
                              ),
                            })
                          }
                          className="rounded-lg border border-red-500/30 px-2.5 py-1 text-xs text-red-500 hover:bg-red-500/10 cursor-pointer"
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  ))}
                {(localDraft.home.collections ?? []).length === 0 && (
                  <p className="py-6 text-center text-xs text-zinc-500">
                    Nenhuma coleção criada ainda. Clique em &quot;Nova Coleção&quot; para agrupar produtos em destaque.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ABA 5: KITS E OFERTAS */}
      {/* ===================================================================== */}
      {activeTab === 'kits' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold">
                Kits &amp; Combos Promocionais ({data.kits.length})
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Gerencie preço normal, preço promocional, descontos, período de vigência e etiquetas de oferta sem expor custos.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setModalError('');
                setEditingKit({
                  name: '',
                  publicName: '',
                  sku: `KIT-${Date.now().toString(36).toUpperCase().slice(-4)}`,
                  components: data.products[0]
                    ? [
                        {
                          productId: data.products[0].id,
                          productName: data.products[0].name,
                          sku: data.products[0].sku,
                          quantity: 3,
                        },
                      ]
                    : [
                        {
                          productId: 'prod-01',
                          productName: 'Meia Cano Alto',
                          sku: 'PROD-01',
                          quantity: 3,
                        },
                      ],
                  salePrice: 39.9,
                  promoPrice: 34.9,
                  promoBadge: 'Maior economia',
                  promoBadgeColor: '#16A34A',
                  promoBadgeStyle: 'solido',
                  status: 'ativo',
                  category: 'Kits',
                  published: true,
                  availability: 'disponivel',
                  featured: true,
                  displayOrder: data.kits.length + 1,
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A227] px-3.5 py-2 text-xs font-bold text-black hover:bg-[#DFBE4D] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Novo Kit / Oferta
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {data.kits.map((kit) => {
              const kitPrice = Number.isFinite(kit.salePrice) ? kit.salePrice : 0;
              const kitPromo = Number.isFinite(kit.promoPrice) ? (kit.promoPrice as number) : 0;
              const hasPromo = kitPromo > 0 && kitPrice > 0 && kitPromo < kitPrice;
              const pct = hasPromo
                ? Math.round(((kitPrice - kitPromo) / kitPrice) * 100)
                : 0;
              return (
                <div key={kit.id} className={CARD_CLS}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={kit.imageUrl || kit.publicImages?.[0] || '/icon.svg'}
                        alt={kit.publicName || kit.name}
                        className="h-14 w-14 rounded-lg border border-zinc-200 bg-white object-contain p-1 dark:border-zinc-800"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold">
                            {kit.publicName || kit.name}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              kit.published && kit.status === 'ativo'
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : 'bg-zinc-200 text-zinc-500 dark:bg-zinc-800'
                            }`}
                          >
                            {kit.published && kit.status === 'ativo'
                              ? 'Publicado'
                              : 'Oculto'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          Normal: R$ {kitPrice.toFixed(2)}
                          {hasPromo &&
                            ` | Promo: R$ ${kitPromo.toFixed(2)} (-${pct}%)`}
                        </p>
                        {kit.promoBadge && (
                          <span className="mt-1 inline-block rounded bg-[#C9A227]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#C9A227]">
                            <Tag className="mr-1 inline h-3 w-3" />
                            {kit.promoBadge}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setModalError('');
                          setEditingKit({ ...kit });
                        }}
                        className="rounded-lg bg-[#C9A227] px-3 py-1.5 text-xs font-bold text-black hover:bg-[#DFBE4D] cursor-pointer"
                      >
                        Editar
                      </button>
                      {confirmDeleteKitId === kit.id ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await deleteEntityDoc('kits', kit.id);
                              setConfirmDeleteKitId(null);
                              showOk(`Kit "${kit.publicName || kit.name}" excluído.`);
                            } catch (err) {
                              showErr(err);
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          Confirmar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKitId(kit.id)}
                          className="rounded-lg border border-red-500/30 p-1.5 text-red-500 hover:bg-red-500/10 cursor-pointer"
                          title="Excluir kit"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {data.kits.length === 0 && (
              <div className={`${CARD_CLS} md:col-span-2 text-center text-xs text-zinc-500`}>
                Nenhum kit cadastrado. Clique em &quot;Novo Kit / Oferta&quot; para criar combos promocionais para a vitrine.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ABA 5.5: MENU E NAVEGAÇÃO */}
      {/* ===================================================================== */}
      {activeTab === 'menus' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-sm font-bold">
                Menus, Links &amp; Navegação ({(localDraft.home.menuItems ?? []).length})
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Controle os links exibidos no cabeçalho e no rodapé. Use âncoras (#vitrine, #destaques, #ofertas, #kits, #colecoes, #categorias, #sobre, #contato) ou URLs externas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const list = localDraft.home.menuItems ?? [];
                const nextItem: StorefrontMenuItem = {
                  id: makeId('menu'),
                  label: 'Novo Link',
                  href: '#vitrine',
                  visible: true,
                  order: list.length + 1,
                  location: 'header',
                  openInNewTab: false,
                };
                updateDraftField('home', {
                  ...localDraft.home,
                  menuItems: [...list, nextItem],
                });
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#C9A227] px-3.5 py-2 text-xs font-bold text-black hover:bg-[#DFBE4D] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Novo Link de Menu
            </button>
          </div>

          <div className={CARD_CLS}>
            <div className="space-y-3">
              {(localDraft.home.menuItems ?? [])
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((item, idx, arr) => (
                  <div
                    key={item.id}
                    className="grid gap-2.5 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800 md:grid-cols-12 md:items-center"
                  >
                    <div className="md:col-span-3">
                      <label className={LABEL_CLS}>Rótulo</label>
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) => {
                          const updated = (localDraft.home.menuItems ?? []).map((m) =>
                            m.id === item.id ? { ...m, label: e.target.value } : m
                          );
                          updateDraftField('home', { ...localDraft.home, menuItems: updated });
                        }}
                        className={INPUT_CLS}
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className={LABEL_CLS}>Destino (Link ou #seção)</label>
                      <input
                        type="text"
                        value={item.href}
                        onChange={(e) => {
                          const updated = (localDraft.home.menuItems ?? []).map((m) =>
                            m.id === item.id ? { ...m, href: e.target.value } : m
                          );
                          updateDraftField('home', { ...localDraft.home, menuItems: updated });
                        }}
                        className={INPUT_CLS}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className={LABEL_CLS}>Local</label>
                      <select
                        value={item.location ?? 'header'}
                        onChange={(e) => {
                          const updated = (localDraft.home.menuItems ?? []).map((m) =>
                            m.id === item.id
                              ? { ...m, location: e.target.value as StorefrontMenuItem['location'] }
                              : m
                          );
                          updateDraftField('home', { ...localDraft.home, menuItems: updated });
                        }}
                        className={INPUT_CLS}
                      >
                        <option value="header">Cabeçalho</option>
                        <option value="footer">Rodapé</option>
                        <option value="ambos">Ambos</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 md:col-span-4 md:justify-end md:pt-4">
                      <label className="flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(item.openInNewTab)}
                          onChange={(e) => {
                            const updated = (localDraft.home.menuItems ?? []).map((m) =>
                              m.id === item.id
                                ? { ...m, openInNewTab: e.target.checked }
                                : m
                            );
                            updateDraftField('home', { ...localDraft.home, menuItems: updated });
                          }}
                        />
                        Nova aba
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = (localDraft.home.menuItems ?? []).map((m) =>
                            m.id === item.id ? { ...m, visible: !m.visible } : m
                          );
                          updateDraftField('home', { ...localDraft.home, menuItems: updated });
                        }}
                        className={`rounded-md px-2 py-1 text-[10px] font-bold cursor-pointer ${
                          item.visible
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-zinc-200 text-zinc-500 dark:bg-zinc-800'
                        }`}
                      >
                        {item.visible ? 'Visível' : 'Oculto'}
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const copy = arr.slice();
                          const [m] = copy.splice(idx, 1);
                          copy.splice(idx - 1, 0, m);
                          updateDraftField('home', {
                            ...localDraft.home,
                            menuItems: copy.map((c, i) => ({ ...c, order: i + 1 })),
                          });
                        }}
                        className="rounded border border-zinc-200 p-1.5 disabled:opacity-30 dark:border-zinc-700 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === arr.length - 1}
                        onClick={() => {
                          const copy = arr.slice();
                          const [m] = copy.splice(idx, 1);
                          copy.splice(idx + 1, 0, m);
                          updateDraftField('home', {
                            ...localDraft.home,
                            menuItems: copy.map((c, i) => ({ ...c, order: i + 1 })),
                          });
                        }}
                        className="rounded border border-zinc-200 p-1.5 disabled:opacity-30 dark:border-zinc-700 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraftField('home', {
                            ...localDraft.home,
                            menuItems: (localDraft.home.menuItems ?? []).filter(
                              (m) => m.id !== item.id
                            ),
                          })
                        }
                        className="rounded p-1.5 text-red-500 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ABA 6: TEXTOS E CONTEÚDO */}
      {/* ===================================================================== */}
      {activeTab === 'textos' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className={CARD_CLS}>
            <h2 className="font-display text-sm font-bold">
              Identidade Comercial &amp; Avisos
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className={LABEL_CLS}>Nome Comercial da Loja</label>
                <input
                  type="text"
                  value={localDraft.texts.commercialName}
                  onChange={(e) =>
                    updateDraftField('texts', {
                      ...localDraft.texts,
                      commercialName: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Slogan</label>
                <input
                  type="text"
                  value={localDraft.texts.slogan}
                  onChange={(e) =>
                    updateDraftField('texts', {
                      ...localDraft.texts,
                      slogan: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Descrição da Empresa (Sobre)</label>
                <textarea
                  rows={3}
                  value={localDraft.texts.companyDescription}
                  onChange={(e) =>
                    updateDraftField('texts', {
                      ...localDraft.texts,
                      companyDescription: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS}>Subtítulo Catálogo</label>
                  <input
                    type="text"
                    value={localDraft.texts.homeSectionEyebrow}
                    onChange={(e) =>
                      updateDraftField('texts', {
                        ...localDraft.texts,
                        homeSectionEyebrow: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Título Catálogo</label>
                  <input
                    type="text"
                    value={localDraft.texts.homeSectionTitle}
                    onChange={(e) =>
                      updateDraftField('texts', {
                        ...localDraft.texts,
                        homeSectionTitle: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
              </div>
              <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={localDraft.texts.topNoticeActive}
                    onChange={(e) =>
                      updateDraftField('texts', {
                        ...localDraft.texts,
                        topNoticeActive: e.target.checked,
                      })
                    }
                  />
                  Exibir Barra de Aviso no Topo da Vitrine
                </label>
                <input
                  type="text"
                  value={localDraft.texts.topNoticeText}
                  onChange={(e) =>
                    updateDraftField('texts', {
                      ...localDraft.texts,
                      topNoticeText: e.target.value,
                    })
                  }
                  placeholder="Ex: Frete grátis acima de R$ 150 ou Promoção relâmpago!"
                  className={`${INPUT_CLS} mt-2`}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Aviso Comercial (Destaque)</label>
                <input
                  type="text"
                  value={localDraft.texts.commercialWarning}
                  onChange={(e) =>
                    updateDraftField('texts', {
                      ...localDraft.texts,
                      commercialWarning: e.target.value,
                    })
                  }
                  placeholder="Aviso opcional exibido na seção institucional"
                  className={INPUT_CLS}
                />
              </div>
            </div>
          </div>

          <div className={CARD_CLS}>
            <h2 className="font-display text-sm font-bold">
              Políticas, Entrega, Pagamento &amp; FAQ
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className={LABEL_CLS}>Informações de Entrega</label>
                <textarea
                  rows={2}
                  value={localDraft.texts.deliveryInfo}
                  onChange={(e) =>
                    updateDraftField('texts', {
                      ...localDraft.texts,
                      deliveryInfo: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Formas de Pagamento</label>
                <textarea
                  rows={2}
                  value={localDraft.texts.paymentInfo}
                  onChange={(e) =>
                    updateDraftField('texts', {
                      ...localDraft.texts,
                      paymentInfo: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Política de Trocas</label>
                <textarea
                  rows={2}
                  value={localDraft.texts.exchangePolicy}
                  onChange={(e) =>
                    updateDraftField('texts', {
                      ...localDraft.texts,
                      exchangePolicy: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Política de Privacidade</label>
                <textarea
                  rows={2}
                  value={localDraft.texts.privacyPolicy}
                  onChange={(e) =>
                    updateDraftField('texts', {
                      ...localDraft.texts,
                      privacyPolicy: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Texto do Rodapé</label>
                <input
                  type="text"
                  value={localDraft.texts.footerText}
                  onChange={(e) =>
                    updateDraftField('texts', {
                      ...localDraft.texts,
                      footerText: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>

              <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">
                    Perguntas Frequentes (FAQ)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraftField('texts', {
                        ...localDraft.texts,
                        faqItems: [
                          ...(localDraft.texts.faqItems ?? []),
                          {
                            id: makeId('faq'),
                            question: 'Nova pergunta frequente?',
                            answer: 'Resposta comercial...',
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded bg-[#C9A227] px-2.5 py-1 text-[11px] font-bold text-black cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    Adicionar FAQ
                  </button>
                </div>
                <div className="mt-2 space-y-2">
                  {(localDraft.texts.faqItems ?? []).map((faq) => (
                    <div
                      key={faq.id}
                      className="rounded-lg border border-zinc-200 p-2.5 dark:border-zinc-800"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={faq.question}
                          onChange={(e) =>
                            updateDraftField('texts', {
                              ...localDraft.texts,
                              faqItems: localDraft.texts.faqItems.map((f) =>
                                f.id === faq.id
                                  ? { ...f, question: e.target.value }
                                  : f
                              ),
                            })
                          }
                          className={`${INPUT_CLS} font-semibold`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateDraftField('texts', {
                              ...localDraft.texts,
                              faqItems: localDraft.texts.faqItems.filter(
                                (f) => f.id !== faq.id
                              ),
                            })
                          }
                          className="text-red-500 hover:opacity-80 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={faq.answer}
                        onChange={(e) =>
                          updateDraftField('texts', {
                            ...localDraft.texts,
                            faqItems: localDraft.texts.faqItems.map((f) =>
                              f.id === faq.id
                                ? { ...f, answer: e.target.value }
                                : f
                            ),
                          })
                        }
                        className={`${INPUT_CLS} mt-1.5`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className={`${CARD_CLS} lg:col-span-2`}>
            <h2 className="font-display text-sm font-bold">
              Experiência do Cliente &amp; Textos dos Botões (UX)
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Personalize todos os botões de ação, rótulos da sacola, barra de busca e filtros da vitrine.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ['addToCartText', 'Botão Adicionar ao Carrinho', 'Adicionar ao Carrinho'],
                  ['addedToCartText', 'Botão após Adicionar', 'Adicionado'],
                  ['unavailableText', 'Botão Produto Indisponível', 'Indisponível no momento'],
                  ['buyButtonText', 'Botão Link Externo / Oferta', 'Comprar / Consultar Oferta'],
                  ['cartTitleText', 'Título do Carrinho', 'Seu Carrinho'],
                  ['checkoutWhatsappText', 'Botão Finalizar no WhatsApp', 'Finalizar Pedido no WhatsApp'],
                  ['emptyCartTitleText', 'Título Carrinho Vazio', 'Sua sacola está vazia'],
                  ['searchPlaceholderText', 'Placeholder da Busca', 'Buscar meia, kit ou oferta...'],
                  ['catalogAllLabel', 'Aba Todos do Catálogo', 'Todos'],
                ] as const
              ).map(([field, label, placeholder]) => (
                <div key={field}>
                  <label className={LABEL_CLS}>{label}</label>
                  <input
                    type="text"
                    value={localDraft.texts[field] ?? ''}
                    onChange={(e) =>
                      updateDraftField('texts', {
                        ...localDraft.texts,
                        [field]: e.target.value,
                      })
                    }
                    placeholder={placeholder}
                    className={INPUT_CLS}
                  />
                </div>
              ))}
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={LABEL_CLS}>Subtítulo Carrinho Vazio</label>
                <input
                  type="text"
                  value={localDraft.texts.emptyCartSubtitleText ?? ''}
                  onChange={(e) =>
                    updateDraftField('texts', {
                      ...localDraft.texts,
                      emptyCartSubtitleText: e.target.value,
                    })
                  }
                  placeholder="Escolha suas peças na vitrine e selecione o tamanho desejado..."
                  className={INPUT_CLS}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ABA 7: APARÊNCIA */}
      {/* ===================================================================== */}
      {activeTab === 'aparencia' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className={CARD_CLS}>
            <h2 className="font-display text-sm font-bold">
              Logo, Favicon &amp; Paleta de Cores
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className={LABEL_CLS}>Logo da Loja</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={localDraft.appearance.logoUrl}
                    onChange={(e) =>
                      updateDraftField('appearance', {
                        ...localDraft.appearance,
                        logoUrl: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setMediaPicker({
                        folder: 'geral',
                        onPick: (url) => {
                          updateDraftField('appearance', {
                            ...localDraft.appearance,
                            logoUrl: url,
                          });
                          setMediaPicker(null);
                        },
                      })
                    }
                    className="shrink-0 rounded-lg border border-zinc-300 px-3 text-xs font-semibold hover:border-[#C9A227] dark:border-zinc-700 cursor-pointer"
                  >
                    Biblioteca
                  </button>
                </div>
              </div>

              <div>
                <label className={LABEL_CLS}>Favicon</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={localDraft.appearance.faviconUrl}
                    onChange={(e) =>
                      updateDraftField('appearance', {
                        ...localDraft.appearance,
                        faviconUrl: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setMediaPicker({
                        folder: 'geral',
                        onPick: (url) => {
                          updateDraftField('appearance', {
                            ...localDraft.appearance,
                            faviconUrl: url,
                          });
                          setMediaPicker(null);
                        },
                      })
                    }
                    className="shrink-0 rounded-lg border border-zinc-300 px-3 text-xs font-semibold hover:border-[#C9A227] dark:border-zinc-700 cursor-pointer"
                  >
                    Biblioteca
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {(
                  [
                    ['primaryColor', 'Cor Principal'],
                    ['secondaryColor', 'Cor Secundária'],
                    ['buttonColor', 'Cor dos Botões'],
                    ['highlightColor', 'Cor de Destaque'],
                    ['backgroundColor', 'Fundo da Página'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key}>
                    <label className={LABEL_CLS}>{label}</label>
                    <div className="flex items-center gap-2 rounded-lg border border-zinc-200 px-2 py-1.5 dark:border-zinc-700">
                      <input
                        type="color"
                        value={localDraft.appearance[key]}
                        onChange={(e) =>
                          updateDraftField('appearance', {
                            ...localDraft.appearance,
                            [key]: e.target.value,
                          })
                        }
                        className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                      />
                      <span className="font-mono text-[11px]">
                        {localDraft.appearance[key]}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      primaryColor: '#132B45',
                      secondaryColor: '#CFE0F2',
                      buttonColor: '#C85A0D',
                      highlightColor: '#E87A24',
                      backgroundColor: '#DCE8F5',
                      themeMode: 'claro',
                    })
                  }
                  className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                >
                  Preset: Padrão Azul A.S
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      primaryColor: '#C9A227',
                      secondaryColor: '#18181B',
                      buttonColor: '#C9A227',
                      highlightColor: '#DFBE4D',
                      backgroundColor: '#09090B',
                      themeMode: 'escuro',
                    })
                  }
                  className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                >
                  Preset: Preto &amp; Dourado
                </button>
              </div>
            </div>
          </div>

          <div className={CARD_CLS}>
            <h2 className="font-display text-sm font-bold">
              Tipografia, Estilos &amp; Layouts
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLS}>Modo de Tema</label>
                <select
                  value={localDraft.appearance.themeMode}
                  onChange={(e) =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      themeMode: e.target.value as 'claro' | 'escuro',
                    })
                  }
                  className={INPUT_CLS}
                >
                  <option value="claro">Claro</option>
                  <option value="escuro">Escuro</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Fonte Principal</label>
                <select
                  value={localDraft.appearance.fontFamily}
                  onChange={(e) =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      fontFamily: e.target
                        .value as StorefrontCmsDraftDoc['appearance']['fontFamily'],
                    })
                  }
                  className={INPUT_CLS}
                >
                  <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                  <option value="Space Grotesk">Space Grotesk</option>
                  <option value="Inter">Inter</option>
                  <option value="Poppins">Poppins</option>
                  <option value="Montserrat">Montserrat</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Estilo dos Cards</label>
                <select
                  value={localDraft.appearance.cardStyle}
                  onChange={(e) =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      cardStyle: e.target
                        .value as StorefrontCmsDraftDoc['appearance']['cardStyle'],
                    })
                  }
                  className={INPUT_CLS}
                >
                  <option value="padrao">Padrão</option>
                  <option value="arredondado">Arredondado</option>
                  <option value="minimalista">Minimalista</option>
                  <option value="elevado">Elevado (Sombra)</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Estilo dos Botões</label>
                <select
                  value={localDraft.appearance.buttonStyle}
                  onChange={(e) =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      buttonStyle: e.target
                        .value as StorefrontCmsDraftDoc['appearance']['buttonStyle'],
                    })
                  }
                  className={INPUT_CLS}
                >
                  <option value="arredondado">Arredondado</option>
                  <option value="quadrado">Reto / Quadrado</option>
                  <option value="pilula">Pílula</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Layout dos Produtos</label>
                <select
                  value={localDraft.appearance.productLayout}
                  onChange={(e) =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      productLayout: e.target
                        .value as StorefrontCmsDraftDoc['appearance']['productLayout'],
                    })
                  }
                  className={INPUT_CLS}
                >
                  <option value="grid-4">Grade 4 Colunas</option>
                  <option value="grid-3">Grade 3 Colunas</option>
                  <option value="lista">Lista Horizontal</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Layout do Banner Principal</label>
                <select
                  value={localDraft.appearance.bannerLayout}
                  onChange={(e) =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      bannerLayout: e.target
                        .value as StorefrontCmsDraftDoc['appearance']['bannerLayout'],
                    })
                  }
                  className={INPUT_CLS}
                >
                  <option value="hero">Capa Full Width (Hero)</option>
                  <option value="split">Dividido (Texto + Imagem)</option>
                  <option value="carrossel">Carrossel</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Espaçamento entre Seções</label>
                <select
                  value={localDraft.appearance.spacing}
                  onChange={(e) =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      spacing: e.target
                        .value as StorefrontCmsDraftDoc['appearance']['spacing'],
                    })
                  }
                  className={INPUT_CLS}
                >
                  <option value="compacto">Compacto</option>
                  <option value="padrao">Padrão</option>
                  <option value="amplo">Amplo</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Tamanho dos Títulos</label>
                <select
                  value={localDraft.appearance.titleScale ?? 'padrao'}
                  onChange={(e) =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      titleScale: e.target
                        .value as StorefrontCmsDraftDoc['appearance']['titleScale'],
                    })
                  }
                  className={INPUT_CLS}
                >
                  <option value="pequeno">Discreto</option>
                  <option value="padrao">Padrão</option>
                  <option value="grande">Impacto (Grande)</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Tamanho dos Textos</label>
                <select
                  value={localDraft.appearance.bodyScale ?? 'padrao'}
                  onChange={(e) =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      bodyScale: e.target
                        .value as StorefrontCmsDraftDoc['appearance']['bodyScale'],
                    })
                  }
                  className={INPUT_CLS}
                >
                  <option value="pequeno">Compacto</option>
                  <option value="padrao">Padrão</option>
                  <option value="grande">Ampliado</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Arredondamento Global</label>
                <select
                  value={localDraft.appearance.borderRadiusScale ?? 'suave'}
                  onChange={(e) =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      borderRadiusScale: e.target
                        .value as StorefrontCmsDraftDoc['appearance']['borderRadiusScale'],
                    })
                  }
                  className={INPUT_CLS}
                >
                  <option value="quadrado">Reto / Geométrico</option>
                  <option value="suave">Suave (Padrão)</option>
                  <option value="arredondado">Bem Arredondado</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Traço dos Ícones</label>
                <select
                  value={localDraft.appearance.iconStyle ?? 'padrao'}
                  onChange={(e) =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      iconStyle: e.target
                        .value as StorefrontCmsDraftDoc['appearance']['iconStyle'],
                    })
                  }
                  className={INPUT_CLS}
                >
                  <option value="minimal">Fino / Minimalista</option>
                  <option value="padrao">Padrão</option>
                  <option value="destacado">Espesso / Destacado</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Estilo das Seções</label>
                <select
                  value={localDraft.appearance.sectionCardStyle ?? 'limpo'}
                  onChange={(e) =>
                    updateDraftField('appearance', {
                      ...localDraft.appearance,
                      sectionCardStyle: e.target
                        .value as StorefrontCmsDraftDoc['appearance']['sectionCardStyle'],
                    })
                  }
                  className={INPUT_CLS}
                >
                  <option value="limpo">Limpo (Sem bloco)</option>
                  <option value="bordado">Com Borda Sutil</option>
                  <option value="destacado">Cartão Elevado</option>
                </select>
              </div>
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={() => setShowPreviewModal(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#C9A227] px-4 py-2 text-xs font-bold text-black hover:bg-[#DFBE4D] cursor-pointer"
              >
                <Eye className="h-4 w-4" />
                Pré-visualizar Aparência antes de Publicar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ABA 8: CONTATOS */}
      {/* ===================================================================== */}
      {activeTab === 'contatos' && (
        <div className={CARD_CLS}>
          <h2 className="font-display text-sm font-bold">
            Canais de Atendimento &amp; WhatsApp Oficial
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Ative ou desative cada canal individualmente. O carrinho e o botão flutuante utilizam este WhatsApp automaticamente.
          </p>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">WhatsApp da Loja</span>
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={localDraft.contacts.whatsappActive}
                    onChange={(e) =>
                      updateDraftField('contacts', {
                        ...localDraft.contacts,
                        whatsappActive: e.target.checked,
                      })
                    }
                  />
                  Ativo
                </label>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={localDraft.contacts.whatsappNumber}
                  onChange={(e) =>
                    updateDraftField('contacts', {
                      ...localDraft.contacts,
                      whatsappNumber: e.target.value,
                    })
                  }
                  placeholder="Ex: 5515996669642"
                  className={INPUT_CLS}
                />
                <input
                  type="text"
                  value={localDraft.contacts.whatsappDisplay}
                  onChange={(e) =>
                    updateDraftField('contacts', {
                      ...localDraft.contacts,
                      whatsappDisplay: e.target.value,
                    })
                  }
                  placeholder="Ex: (15) 99666-9642"
                  className={INPUT_CLS}
                />
              </div>
              <input
                type="text"
                value={localDraft.contacts.whatsappDefaultMessage}
                onChange={(e) =>
                  updateDraftField('contacts', {
                    ...localDraft.contacts,
                    whatsappDefaultMessage: e.target.value,
                  })
                }
                placeholder="Mensagem padrão ao clicar no WhatsApp..."
                className={`${INPUT_CLS} mt-2`}
              />
            </div>

            <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Telefone Comercial</span>
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={localDraft.contacts.phoneActive}
                    onChange={(e) =>
                      updateDraftField('contacts', {
                        ...localDraft.contacts,
                        phoneActive: e.target.checked,
                      })
                    }
                  />
                  Ativo
                </label>
              </div>
              <input
                type="text"
                value={localDraft.contacts.phone}
                onChange={(e) =>
                  updateDraftField('contacts', {
                    ...localDraft.contacts,
                    phone: e.target.value,
                  })
                }
                className={`${INPUT_CLS} mt-2`}
              />
            </div>

            <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">E-mail de Atendimento</span>
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={localDraft.contacts.emailActive}
                    onChange={(e) =>
                      updateDraftField('contacts', {
                        ...localDraft.contacts,
                        emailActive: e.target.checked,
                      })
                    }
                  />
                  Ativo
                </label>
              </div>
              <input
                type="email"
                value={localDraft.contacts.email}
                onChange={(e) =>
                  updateDraftField('contacts', {
                    ...localDraft.contacts,
                    email: e.target.value,
                  })
                }
                placeholder="contato@asimports.com.br"
                className={`${INPUT_CLS} mt-2`}
              />
            </div>

            <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Endereço / Região</span>
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={localDraft.contacts.addressActive}
                    onChange={(e) =>
                      updateDraftField('contacts', {
                        ...localDraft.contacts,
                        addressActive: e.target.checked,
                      })
                    }
                  />
                  Ativo
                </label>
              </div>
              <input
                type="text"
                value={localDraft.contacts.address}
                onChange={(e) =>
                  updateDraftField('contacts', {
                    ...localDraft.contacts,
                    address: e.target.value,
                  })
                }
                className={`${INPUT_CLS} mt-2`}
              />
            </div>

            <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800 md:col-span-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Horário de Atendimento</span>
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={localDraft.contacts.businessHoursActive}
                    onChange={(e) =>
                      updateDraftField('contacts', {
                        ...localDraft.contacts,
                        businessHoursActive: e.target.checked,
                      })
                    }
                  />
                  Ativo
                </label>
              </div>
              <input
                type="text"
                value={localDraft.contacts.businessHours}
                onChange={(e) =>
                  updateDraftField('contacts', {
                    ...localDraft.contacts,
                    businessHours: e.target.value,
                  })
                }
                className={`${INPUT_CLS} mt-2`}
              />
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ABA 9: REDES SOCIAIS */}
      {/* ===================================================================== */}
      {activeTab === 'redes' && (
        <div className={CARD_CLS}>
          <h2 className="font-display text-sm font-bold">
            Redes Sociais no Cabeçalho e Rodapé
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {(
              [
                ['Instagram', 'instagramActive', 'instagramUrl', 'instagramLabel'],
                ['Facebook', 'facebookActive', 'facebookUrl', 'facebookLabel'],
                ['TikTok', 'tiktokActive', 'tiktokUrl', 'tiktokLabel'],
                [
                  'Outra Rede / Canal',
                  'otherSocialActive',
                  'otherSocialUrl',
                  'otherSocialLabel',
                ],
              ] as const
            ).map(([title, activeKey, urlKey, labelKey]) => (
              <div
                key={title}
                className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{title}</span>
                  <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(localDraft.contacts[activeKey])}
                      onChange={(e) =>
                        updateDraftField('contacts', {
                          ...localDraft.contacts,
                          [activeKey]: e.target.checked,
                        })
                      }
                    />
                    Exibir na vitrine
                  </label>
                </div>
                <div className="mt-2 space-y-2">
                  <input
                    type="text"
                    value={String(localDraft.contacts[labelKey] ?? '')}
                    onChange={(e) =>
                      updateDraftField('contacts', {
                        ...localDraft.contacts,
                        [labelKey]: e.target.value,
                      })
                    }
                    placeholder="Texto do botão"
                    className={INPUT_CLS}
                  />
                  <input
                    type="url"
                    value={String(localDraft.contacts[urlKey] ?? '')}
                    onChange={(e) =>
                      updateDraftField('contacts', {
                        ...localDraft.contacts,
                        [urlKey]: e.target.value,
                      })
                    }
                    placeholder="https://..."
                    className={INPUT_CLS}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ABA 10: PUBLICAÇÃO E HISTÓRICO */}
      {/* ===================================================================== */}
      {activeTab === 'publicacao' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className={CARD_CLS}>
            <h2 className="font-display text-sm font-bold">
              Controle de Publicação &amp; Agendamento
            </h2>
            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <p className="text-zinc-500">Status Atual</p>
                <div className="mt-1">{statusBadge()}</div>
                {localDraft.lastPublishedAt &&
                  !Number.isNaN(Date.parse(localDraft.lastPublishedAt)) && (
                    <p className="mt-2 text-[11px] text-zinc-400">
                      Última publicação:{' '}
                      {new Date(localDraft.lastPublishedAt).toLocaleString('pt-BR')}
                    </p>
                  )}
              </div>

              <div>
                <label className={LABEL_CLS}>
                  Agendar Publicação (Opcional)
                </label>
                <input
                  type="datetime-local"
                  value={scheduleInput}
                  onChange={(e) => setScheduleInput(e.target.value)}
                  className={INPUT_CLS}
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || !scheduleInput}
                    onClick={() => handlePublishNow(scheduleInput)}
                    className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-bold text-sky-400 disabled:opacity-40 cursor-pointer"
                  >
                    Agendar Publicação
                  </button>
                  {localDraft.publishStatus === 'agendado' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleCancelSchedule}
                      className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs font-semibold text-red-400 cursor-pointer"
                    >
                      Cancelar Agendamento
                    </button>
                  )}
                </div>
              </div>

              <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-2 text-xs font-semibold text-zinc-600 hover:border-[#C9A227] dark:border-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restaurar Padrão Inicial da Vitrine
                </button>
              </div>
            </div>
          </div>

          <div className={`${CARD_CLS} lg:col-span-2`}>
            <h2 className="font-display text-sm font-bold">
              Histórico de Alterações &amp; Versões ({revisions.length})
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Registro automático de edições de rascunho e publicações. Restaure qualquer versão anterior para o rascunho em 1 clique.
            </p>
            <div className="mt-4 max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
              {revisions.map((rev) => {
                const sec = (rev.createdAt as { seconds?: number } | undefined)
                  ?.seconds;
                const dateLabel = sec
                  ? new Date(sec * 1000).toLocaleString('pt-BR')
                  : 'Agora';
                return (
                  <div
                    key={rev.id}
                    className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase dark:bg-zinc-800">
                          {rev.publishStatus}
                        </span>
                        <span className="text-xs font-bold">{rev.summary}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-500">
                        {dateLabel} · por {rev.adminEmail}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRestoreRevision(rev)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:border-[#C9A227] dark:border-zinc-700 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-[#C9A227]" />
                      Restaurar versão
                    </button>
                  </div>
                );
              })}

              {revisions.length === 0 && (
                <p className="py-8 text-center text-xs text-zinc-500">
                  Nenhuma revisão registrada ainda. Salve um rascunho ou publique alterações para iniciar o histórico.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: CONFIRMAÇÃO DE PUBLICAÇÃO */}
      {/* ===================================================================== */}
      {showPublishConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111114]">
            <h3 className="font-display text-base font-bold">
              Confirmar Publicação na Vitrine Pública
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Ao publicar agora, todas as configurações da página inicial, banners ativos ({banners.filter((b) => b.status === 'ativo').length}), categorias ativas ({categories.filter((c) => c.active).length}), textos, cores e contatos ficarão imediatamente visíveis para os clientes em <strong>/</strong>.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPublishConfirm(false)}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handlePublishNow()}
                className="rounded-lg bg-[#C9A227] px-4 py-2 text-xs font-extrabold text-black hover:bg-[#DFBE4D] cursor-pointer"
              >
                {busy ? 'Publicando...' : 'Confirmar e Publicar Agora'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: PRÉ-VISUALIZAÇÃO INTERATIVA DO RASCUNHO */}
      {/* ===================================================================== */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/85">
          <div className="flex items-center justify-between border-b border-zinc-800 bg-[#111114] px-4 py-3 text-white">
            <div className="flex items-center gap-3">
              <Eye className="h-4 w-4 text-[#C9A227]" />
              <span className="text-xs font-bold sm:text-sm">
                Pré-visualização do Rascunho (Não publicado ainda)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewViewport('desktop')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  previewViewport === 'desktop'
                    ? 'bg-[#C9A227] text-black'
                    : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                Computador
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport('mobile')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  previewViewport === 'mobile'
                    ? 'bg-[#C9A227] text-black'
                    : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Celular
              </button>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="ml-2 flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 text-white hover:bg-zinc-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="flex flex-1 justify-center overflow-y-auto p-3 sm:p-6">
            <div
              className={`h-fit overflow-hidden rounded-2xl border border-zinc-700 shadow-2xl transition-all ${
                previewViewport === 'mobile' ? 'w-[390px] max-w-full' : 'w-full max-w-7xl'
              }`}
            >
              <PublicStorefront previewOverride={previewPayload} />
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: EDITOR DE BANNER */}
      {/* ===================================================================== */}
      {editingBanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111114]">
            <h3 className="font-display text-base font-bold">
              {editingBanner.id ? 'Editar Banner' : 'Novo Banner'}
            </h3>
            {modalError && (
              <div className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
                {modalError}
              </div>
            )}
            <div className="mt-4 space-y-3">
              <div>
                <label className={LABEL_CLS}>Título</label>
                <input
                  type="text"
                  value={editingBanner.title ?? ''}
                  onChange={(e) =>
                    setEditingBanner({ ...editingBanner, title: e.target.value })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Subtítulo</label>
                <input
                  type="text"
                  value={editingBanner.subtitle ?? ''}
                  onChange={(e) =>
                    setEditingBanner({
                      ...editingBanner,
                      subtitle: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Imagem Desktop</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editingBanner.desktopImage ?? ''}
                    onChange={(e) =>
                      setEditingBanner({
                        ...editingBanner,
                        desktopImage: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setMediaPicker({
                        folder: 'banners',
                        onPick: (url) => {
                          setEditingBanner((prev) =>
                            prev ? { ...prev, desktopImage: url } : prev
                          );
                          setMediaPicker(null);
                        },
                      })
                    }
                    className="shrink-0 rounded-lg border border-zinc-300 px-3 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                  >
                    Biblioteca
                  </button>
                </div>
              </div>
              <div>
                <label className={LABEL_CLS}>Imagem Mobile (Opcional)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editingBanner.mobileImage ?? ''}
                    onChange={(e) =>
                      setEditingBanner({
                        ...editingBanner,
                        mobileImage: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setMediaPicker({
                        folder: 'banners',
                        onPick: (url) => {
                          setEditingBanner((prev) =>
                            prev ? { ...prev, mobileImage: url } : prev
                          );
                          setMediaPicker(null);
                        },
                      })
                    }
                    className="shrink-0 rounded-lg border border-zinc-300 px-3 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                  >
                    Biblioteca
                  </button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS}>Texto do Botão</label>
                  <input
                    type="text"
                    value={editingBanner.buttonText ?? ''}
                    onChange={(e) =>
                      setEditingBanner({
                        ...editingBanner,
                        buttonText: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Link do Botão</label>
                  <input
                    type="text"
                    value={editingBanner.buttonLink ?? ''}
                    onChange={(e) =>
                      setEditingBanner({
                        ...editingBanner,
                        buttonLink: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Data Início</label>
                  <input
                    type="date"
                    value={editingBanner.startDate ?? ''}
                    onChange={(e) =>
                      setEditingBanner({
                        ...editingBanner,
                        startDate: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Data Fim</label>
                  <input
                    type="date"
                    value={editingBanner.endDate ?? ''}
                    onChange={(e) =>
                      setEditingBanner({
                        ...editingBanner,
                        endDate: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Status</label>
                  <select
                    value={editingBanner.status ?? 'ativo'}
                    onChange={(e) =>
                      setEditingBanner({
                        ...editingBanner,
                        status: e.target.value as StorefrontBannerDoc['status'],
                      })
                    }
                    className={INPUT_CLS}
                  >
                    <option value="ativo">Ativo</option>
                    <option value="inativo">Inativo</option>
                    <option value="agendado">Agendado</option>
                    <option value="expirado">Expirado</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Ordem de Exibição</label>
                  <input
                    type="number"
                    value={editingBanner.order ?? 1}
                    onChange={(e) =>
                      setEditingBanner({
                        ...editingBanner,
                        order: Number(e.target.value) || 1,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingBanner.isPrimary)}
                  onChange={(e) =>
                    setEditingBanner({
                      ...editingBanner,
                      isPrimary: e.target.checked,
                    })
                  }
                />
                Banner Principal
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalError('');
                  setEditingBanner(null);
                }}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setModalError('');
                  try {
                    const existing = editingBanner.id
                      ? banners.find((b) => b.id === editingBanner.id)
                      : undefined;
                    await saveStorefrontBanner(
                      user,
                      {
                        title: editingBanner.title || 'Banner A.S IMPORTS',
                        subtitle: editingBanner.subtitle ?? '',
                        desktopImage: editingBanner.desktopImage ?? '',
                        mobileImage: editingBanner.mobileImage ?? '',
                        buttonText: editingBanner.buttonText ?? '',
                        buttonLink: editingBanner.buttonLink ?? '#vitrine',
                        startDate: editingBanner.startDate ?? '',
                        endDate: editingBanner.endDate ?? '',
                        status: editingBanner.status ?? 'ativo',
                        order: editingBanner.order ?? 1,
                        isPrimary: Boolean(editingBanner.isPrimary),
                      },
                      existing
                    );
                    setEditingBanner(null);
                    showOk('Banner salvo. Clique em PUBLICAR ALTERAÇÕES para atualizar o site.');
                  } catch (err) {
                    const msg = formatUiError(err);
                    setModalError(msg);
                    showErr(err);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-lg bg-[#C9A227] px-4 py-2 text-xs font-bold text-black cursor-pointer"
              >
                Salvar Banner
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: EDITOR DE CATEGORIA */}
      {/* ===================================================================== */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111114]">
            <h3 className="font-display text-base font-bold">
              {editingCategory.id ? 'Editar Categoria' : 'Nova Categoria'}
            </h3>
            {modalError && (
              <div className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
                {modalError}
              </div>
            )}
            <div className="mt-4 space-y-3">
              <div>
                <label className={LABEL_CLS}>Nome</label>
                <input
                  type="text"
                  value={editingCategory.name ?? ''}
                  onChange={(e) =>
                    setEditingCategory({
                      ...editingCategory,
                      name: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Descrição</label>
                <textarea
                  rows={2}
                  value={editingCategory.description ?? ''}
                  onChange={(e) =>
                    setEditingCategory({
                      ...editingCategory,
                      description: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Imagem da Categoria</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editingCategory.imageUrl ?? ''}
                    onChange={(e) =>
                      setEditingCategory({
                        ...editingCategory,
                        imageUrl: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setMediaPicker({
                        folder: 'categorias',
                        onPick: (url) => {
                          setEditingCategory((prev) =>
                            prev ? { ...prev, imageUrl: url } : prev
                          );
                          setMediaPicker(null);
                        },
                      })
                    }
                    className="shrink-0 rounded-lg border border-zinc-300 px-3 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                  >
                    Biblioteca
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLS}>Ordem</label>
                  <input
                    type="number"
                    value={editingCategory.order ?? 1}
                    onChange={(e) =>
                      setEditingCategory({
                        ...editingCategory,
                        order: Number(e.target.value) || 1,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingCategory.active ?? true}
                      onChange={(e) =>
                        setEditingCategory({
                          ...editingCategory,
                          active: e.target.checked,
                        })
                      }
                    />
                    Categoria Ativa
                  </label>
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalError('');
                  setEditingCategory(null);
                }}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setModalError('');
                  try {
                    const existing = editingCategory.id
                      ? categories.find((c) => c.id === editingCategory.id)
                      : undefined;
                    await saveStorefrontCategory(
                      user,
                      {
                        name: editingCategory.name ?? '',
                        description: editingCategory.description ?? '',
                        imageUrl: editingCategory.imageUrl ?? '',
                        order: editingCategory.order ?? 1,
                        active: editingCategory.active ?? true,
                      },
                      existing
                    );
                    setEditingCategory(null);
                    showOk('Categoria salva. Publique as alterações para refletir na vitrine.');
                  } catch (err) {
                    const msg = formatUiError(err);
                    setModalError(msg);
                    showErr(err);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-lg bg-[#C9A227] px-4 py-2 text-xs font-bold text-black cursor-pointer"
              >
                Salvar Categoria
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: EDITOR COMERCIAL DE PRODUTO NA VITRINE */}
      {/* ===================================================================== */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111114]">
            <h3 className="font-display text-base font-bold">
              {editingProduct.id
                ? `Editar Produto na Vitrine — ${editingProduct.publicName || editingProduct.name}`
                : 'Novo Produto na Vitrine'}
            </h3>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              {editingProduct.id
                ? 'Edição comercial completa: variantes, imagens, etiquetas e preços.'
                : 'Crie um novo produto diretamente pelo painel e publique quando estiver pronto.'}
            </p>

            {modalError && (
              <div className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
                {modalError}
              </div>
            )}

            <div className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS}>Nome Comercial *</label>
                  <input
                    type="text"
                    placeholder="Ex: Meia Nike Cano Alto"
                    value={editingProduct.publicName ?? editingProduct.name ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditingProduct((prev) => {
                        if (!prev) return prev;
                        const shouldSyncName =
                          !prev.id ||
                          !prev.name ||
                          prev.name === (prev.publicName ?? '');
                        return {
                          ...prev,
                          name: shouldSyncName ? val : prev.name,
                          publicName: val,
                        };
                      });
                    }}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Categoria</label>
                  <select
                    value={editingProduct.category ?? 'Meias'}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        category: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  >
                    {Array.from(
                      new Set([
                        editingProduct.category || 'Meias',
                        ...categories.map((c) => c.name),
                        'Meias',
                        'Vestuário',
                        'Bonés',
                        'Acessórios',
                        'Kits',
                      ])
                    ).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className={LABEL_CLS}>Código / SKU</label>
                  <input
                    type="text"
                    value={editingProduct.sku ?? ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, sku: e.target.value })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Marca Principal</label>
                  <input
                    type="text"
                    value={editingProduct.brand ?? ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, brand: e.target.value })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>
                    Estoque {editingProduct.stockInformed === false ? '(não informado)' : ''}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editingProduct.stockQty ?? 0}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        stockQty: Math.max(0, Number(e.target.value) || 0),
                        stockInformed: true,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS}>Qtd. de Pares / Kit (opcional)</label>
                  <input
                    type="number"
                    min="1"
                    value={editingProduct.pairCount ?? 1}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        pairCount: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Observação do Preço (ex: referente ao par)</label>
                  <input
                    type="text"
                    value={editingProduct.priceNote ?? ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        priceNote: e.target.value,
                      })
                    }
                    placeholder="Ex: referente ao par, R$ 11,63 por par"
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLS}>Descrição Comercial</label>
                <textarea
                  rows={2}
                  value={
                    editingProduct.publicDescription ??
                    editingProduct.description ??
                    ''
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditingProduct((prev) => {
                      if (!prev) return prev;
                      const shouldSyncDesc =
                        !prev.id ||
                        !prev.description ||
                        prev.description === (prev.publicDescription ?? '');
                      return {
                        ...prev,
                        description: shouldSyncDesc ? val : prev.description,
                        publicDescription: val,
                      };
                    });
                  }}
                  className={INPUT_CLS}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className={LABEL_CLS}>Preço de Venda (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingProduct.salePrice ?? 0}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        salePrice: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Preço Promocional (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingProduct.promoPrice ?? 0}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        promoPrice: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className={INPUT_CLS}
                  />
                  {(editingProduct.promoPrice ?? 0) > 0 &&
                    (editingProduct.promoPrice as number) <
                      (editingProduct.salePrice ?? 0) && (
                      <span className="text-[10px] font-bold text-emerald-500">
                        Desconto de{' '}
                        {Math.round(
                          (((editingProduct.salePrice ?? 0) -
                            (editingProduct.promoPrice as number)) /
                            (editingProduct.salePrice || 1)) *
                            100
                        )}
                        %
                      </span>
                    )}
                </div>
                <div>
                  <label className={LABEL_CLS}>Disponibilidade</label>
                  <select
                    value={editingProduct.availability ?? 'disponivel'}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        availability: e.target
                          .value as ProductDoc['availability'],
                      })
                    }
                    className={INPUT_CLS}
                  >
                    <option value="disponivel">Disponível</option>
                    <option value="sob_encomenda">Sob encomenda</option>
                    <option value="indisponivel">Indisponível</option>
                  </select>
                </div>
              </div>

              {/* Variantes do Produto na Vitrine */}
              <div className="grid gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS}>Cores (separadas por vírgula)</label>
                  <input
                    type="text"
                    value={variantColorsText}
                    onChange={(e) => setVariantColorsText(e.target.value)}
                    placeholder="Ex: Preto, Branco, Cinza"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Tamanhos (separados por vírgula)</label>
                  <input
                    type="text"
                    value={variantSizesText}
                    onChange={(e) => setVariantSizesText(e.target.value)}
                    placeholder="Ex: 36-44, P, M, G, GG"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Marcas disponíveis (vírgula)</label>
                  <input
                    type="text"
                    value={variantBrandsText}
                    onChange={(e) => setVariantBrandsText(e.target.value)}
                    placeholder="Ex: Nike, Adidas, Puma"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Modelos (separados por vírgula)</label>
                  <input
                    type="text"
                    value={variantModelsText}
                    onChange={(e) => setVariantModelsText(e.target.value)}
                    placeholder="Ex: Cano Alto, Sapatilha, Crew"
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className={LABEL_CLS}>Etiqueta / Tag Promocional</label>
                  <input
                    type="text"
                    list="promo-badge-presets"
                    value={editingProduct.promoBadge ?? ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        promoBadge: e.target.value,
                      })
                    }
                    placeholder="Ex: Oferta relâmpago"
                    className={INPUT_CLS}
                  />
                  <datalist id="promo-badge-presets">
                    {PRESET_PROMO_BADGES.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className={LABEL_CLS}>Cor da Etiqueta</label>
                  <div className="flex items-center gap-2 rounded-lg border border-zinc-200 px-2 py-1 dark:border-zinc-700">
                    <input
                      type="color"
                      value={editingProduct.promoBadgeColor || '#C85A0D'}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          promoBadgeColor: e.target.value,
                        })
                      }
                      className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                    />
                    <span className="font-mono text-[11px]">
                      {editingProduct.promoBadgeColor || '#C85A0D'}
                    </span>
                  </div>
                </div>
                <div>
                  <label className={LABEL_CLS}>Estilo da Etiqueta</label>
                  <select
                    value={editingProduct.promoBadgeStyle ?? 'solido'}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        promoBadgeStyle: e.target.value as
                          | 'solido'
                          | 'contorno'
                          | 'suave',
                      })
                    }
                    className={INPUT_CLS}
                  >
                    <option value="solido">Sólido</option>
                    <option value="contorno">Contorno</option>
                    <option value="suave">Suave</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Ordem na Vitrine</label>
                  <input
                    type="number"
                    value={editingProduct.displayOrder ?? 100}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        displayOrder: Number(e.target.value) || 100,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className={LABEL_CLS}>
                    Galeria de Imagens (Principal + Extras)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1 rounded border border-zinc-300 px-2.5 py-1 text-[11px] font-semibold hover:border-[#C9A227] dark:border-zinc-700 cursor-pointer">
                      <Upload className="h-3 w-3" />
                      {uploadingProductImg ? 'Enviando...' : 'Enviar do Celular/PC'}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingProductImg}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          setUploadingProductImg(true);
                          setModalError('');
                          try {
                            const uploaded = await uploadStorefrontMediaFile(user, file, 'produtos');
                            setEditingProduct((prev) => {
                              if (!prev) return prev;
                              const nextList = [
                                uploaded.url,
                                ...(prev.publicImages ?? []).filter((u) => u !== uploaded.url),
                              ].slice(0, 30);
                              return {
                                ...prev,
                                imageUrl: uploaded.url,
                                publicImages: nextList,
                                useBrandColorImages: false,
                              };
                            });
                          } catch (err) {
                            setModalError(formatUiError(err, 'Erro ao enviar foto.'));
                          } finally {
                            setUploadingProductImg(false);
                          }
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setMediaPicker({
                          folder: 'produtos',
                          onPick: (url) => {
                            setEditingProduct((prev) => {
                              if (!prev) return prev;
                              const nextList = [
                                url,
                                ...(prev.publicImages ?? []).filter((u) => u !== url),
                              ].slice(0, 30);
                              return {
                                ...prev,
                                imageUrl: url,
                                publicImages: nextList,
                                useBrandColorImages: false,
                              };
                            });
                            setMediaPicker(null);
                          },
                        })
                      }
                      className="rounded bg-[#C9A227] px-2.5 py-1 text-[11px] font-bold text-black cursor-pointer"
                    >
                      + Biblioteca
                    </button>
                  </div>
                </div>
                {editingProduct.brandColorImages && (
                  <label className="mt-2 flex items-center gap-2 rounded-lg border border-[#C9A227]/30 bg-[#C9A227]/5 px-3 py-2 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingProduct.useBrandColorImages !== false}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          useBrandColorImages: e.target.checked,
                        })
                      }
                      className="accent-[#C9A227]"
                    />
                    <span>
                      Usar galeria dinâmica por Marca × Cor ({Object.keys(editingProduct.brandColorImages).length} marcas). Desmarque para exibir apenas a foto personalizada acima.
                    </span>
                  </label>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  {(editingProduct.publicImages?.length
                    ? editingProduct.publicImages
                    : editingProduct.imageUrl
                      ? [editingProduct.imageUrl]
                      : []
                  ).map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className={`relative h-16 w-16 overflow-hidden rounded-lg border bg-white dark:border-zinc-700 ${
                        url === editingProduct.imageUrl
                          ? 'border-[#C9A227] ring-1 ring-[#C9A227]'
                          : 'border-zinc-200'
                      }`}
                    >
                      <img
                        src={url}
                        alt=""
                        onClick={() =>
                          setEditingProduct({
                            ...editingProduct,
                            imageUrl: url,
                          })
                        }
                        title="Clique para definir como principal"
                        className="h-full w-full cursor-pointer object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const current = editingProduct.publicImages ?? [
                            editingProduct.imageUrl ?? '',
                          ];
                          const next = current.filter((u) => u !== url);
                          setEditingProduct({
                            ...editingProduct,
                            publicImages: next,
                            imageUrl: next[0] ?? '',
                          });
                        }}
                        className="absolute right-0.5 top-0.5 rounded bg-black/70 p-0.5 text-white cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-lg border border-zinc-200 p-3 text-xs dark:border-zinc-800 sm:grid-cols-3">
                {(
                  [
                    ['published', 'Publicado na vitrine'],
                    ['featured', 'Destaque'],
                    ['isNew', 'Novidade'],
                    ['isOffer', 'Oferta'],
                    ['isBestSeller', 'Mais vendido'],
                    ['showOnHome', 'Exibir na Home'],
                    ['showInFeatured', 'Seção Destaques'],
                    ['showInOffers', 'Seção Ofertas'],
                    ['showInNewArrivals', 'Seção Novidades'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingProduct[key])}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          [key]: e.target.checked,
                        })
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalError('');
                  setEditingProduct(null);
                }}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy || uploadingProductImg}
                onClick={async () => {
                  setBusy(true);
                  setModalError('');
                  try {
                    const cleanPublicName = (
                      editingProduct.publicName ||
                      editingProduct.name ||
                      ''
                    ).trim();
                    if (!cleanPublicName) {
                      throw new Error('Informe o nome comercial do produto.');
                    }
                    const safeSale = Number.isFinite(editingProduct.salePrice)
                      ? Math.max(0, editingProduct.salePrice!)
                      : 0;
                    const safePromo = Number.isFinite(editingProduct.promoPrice)
                      ? Math.max(0, editingProduct.promoPrice!)
                      : 0;
                    if (safePromo > 0 && safePromo >= safeSale) {
                      throw new Error('O preço promocional deve ser menor que o preço de venda.');
                    }
                    const splitList = (raw: string) =>
                      raw
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                    const original = editingProduct.id
                      ? data.products.find((x) => x.id === editingProduct.id)
                      : undefined;
                    const cleanInternalName = (
                      editingProduct.name || cleanPublicName
                    ).trim();
                    const payload = {
                      name: cleanInternalName,
                      sku:
                        (editingProduct.sku ?? '').trim() ||
                        `SKU-${Date.now().toString(36).toUpperCase()}`,
                      barcode: editingProduct.barcode ?? '',
                      category: editingProduct.category || 'Meias',
                      brand: editingProduct.brand || 'A.S IMPORTS',
                      description:
                        editingProduct.description ??
                        editingProduct.publicDescription ??
                        '',
                      imageUrl:
                        editingProduct.imageUrl ??
                        editingProduct.publicImages?.[0] ??
                        '',
                      supplierId: editingProduct.supplierId ?? '',
                      supplierName: editingProduct.supplierName ?? '',
                      unitCost: Number.isFinite(editingProduct.unitCost)
                        ? Math.max(0, editingProduct.unitCost!)
                        : 0,
                      salePrice: safeSale,
                      stockQty: Number.isFinite(editingProduct.stockQty)
                        ? editingProduct.stockQty!
                        : 0,
                      minStock: Number.isFinite(editingProduct.minStock)
                        ? Math.max(0, editingProduct.minStock!)
                        : 3,
                      unit: editingProduct.unit || 'par',
                      status: editingProduct.status ?? 'ativo',
                      published: Boolean(editingProduct.published),
                      publicName: cleanPublicName,
                      publicDescription:
                        editingProduct.publicDescription ??
                        editingProduct.description ??
                        '',
                      publicImages: editingProduct.publicImages ?? [],
                      promoPrice: safePromo,
                      promoBadge: editingProduct.promoBadge ?? '',
                      promoBadgeColor:
                        editingProduct.promoBadgeColor ?? '#C85A0D',
                      promoBadgeStyle:
                        editingProduct.promoBadgeStyle ?? 'solido',
                      availability:
                        editingProduct.availability ?? 'disponivel',
                      featured: Boolean(editingProduct.featured),
                      isNew: Boolean(editingProduct.isNew),
                      isOffer: Boolean(editingProduct.isOffer),
                      isBestSeller: Boolean(editingProduct.isBestSeller),
                      displayOrder: Number.isFinite(editingProduct.displayOrder)
                        ? editingProduct.displayOrder!
                        : 100,
                      scheduledPublishAt:
                        editingProduct.scheduledPublishAt ?? '',
                      showOnHome: editingProduct.showOnHome ?? true,
                      showInCategory: editingProduct.showInCategory ?? true,
                      showInOffers: Boolean(editingProduct.showInOffers),
                      showInNewArrivals: Boolean(
                        editingProduct.showInNewArrivals
                      ),
                      showInFeatured: Boolean(editingProduct.showInFeatured),
                      colors: splitList(variantColorsText),
                      sizes: splitList(variantSizesText),
                      brands: splitList(variantBrandsText),
                      models: splitList(variantModelsText),
                      pairCount: editingProduct.pairCount,
                      priceNote: editingProduct.priceNote,
                      stockInformed: editingProduct.stockInformed,
                      useBrandColorImages: editingProduct.useBrandColorImages,
                      brandColorImages: editingProduct.brandColorImages,
                    };
                    await saveProduct(user, payload, original);
                    onSyncSuccess?.();
                    setEditingProduct(null);
                    showOk('Produto salvo e sincronizado com a vitrine!');
                  } catch (err) {
                    const msg = formatUiError(err, 'Erro ao salvar produto.');
                    setModalError(msg);
                    showErr(err);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-lg bg-[#C9A227] px-4 py-2 text-xs font-bold text-black disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Salvando...' : 'Salvar Produto na Vitrine'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: EDITOR DE KIT / OFERTA */}
      {/* ===================================================================== */}
      {editingKit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111114]">
            <h3 className="font-display text-base font-bold">
              {editingKit.id ? 'Editar Kit / Oferta' : 'Novo Kit / Oferta'}
            </h3>
            {modalError && (
              <div className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
                {modalError}
              </div>
            )}
            <div className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS}>Nome Comercial do Kit</label>
                  <input
                    type="text"
                    value={editingKit.publicName ?? editingKit.name ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditingKit((prev) => {
                        if (!prev) return prev;
                        const shouldSyncName =
                          !prev.id ||
                          !prev.name ||
                          prev.name === (prev.publicName ?? '');
                        return {
                          ...prev,
                          name: shouldSyncName ? val : prev.name,
                          publicName: val,
                        };
                      });
                    }}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>SKU / Código</label>
                  <input
                    type="text"
                    value={editingKit.sku ?? ''}
                    onChange={(e) =>
                      setEditingKit({ ...editingKit, sku: e.target.value })
                    }
                    className={INPUT_CLS}
                  />
                </div>
              </div>
              <div>
                <label className={LABEL_CLS}>Descrição Comercial</label>
                <textarea
                  rows={2}
                  value={editingKit.publicDescription ?? ''}
                  onChange={(e) =>
                    setEditingKit({
                      ...editingKit,
                      publicDescription: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS}>Preço Normal (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingKit.salePrice ?? 0}
                    onChange={(e) =>
                      setEditingKit({
                        ...editingKit,
                        salePrice: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Preço Promocional (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingKit.promoPrice ?? 0}
                    onChange={(e) =>
                      setEditingKit({
                        ...editingKit,
                        promoPrice: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Etiqueta de Oferta</label>
                  <input
                    type="text"
                    list="promo-badge-presets"
                    value={editingKit.promoBadge ?? ''}
                    onChange={(e) =>
                      setEditingKit({
                        ...editingKit,
                        promoBadge: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Cor &amp; Estilo da Etiqueta</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={editingKit.promoBadgeColor || '#C85A0D'}
                      onChange={(e) =>
                        setEditingKit({
                          ...editingKit,
                          promoBadgeColor: e.target.value,
                        })
                      }
                      className="h-8 w-10 shrink-0 cursor-pointer rounded border border-zinc-200 bg-transparent p-0.5 dark:border-zinc-700"
                    />
                    <select
                      value={editingKit.promoBadgeStyle ?? 'solido'}
                      onChange={(e) =>
                        setEditingKit({
                          ...editingKit,
                          promoBadgeStyle: e.target.value as
                            | 'solido'
                            | 'contorno'
                            | 'suave',
                        })
                      }
                      className={INPUT_CLS}
                    >
                      <option value="solido">Sólido</option>
                      <option value="contorno">Contorno</option>
                      <option value="suave">Suave</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className={LABEL_CLS}>Categoria na Vitrine</label>
                  <input
                    type="text"
                    value={editingKit.category ?? 'Kits'}
                    onChange={(e) =>
                      setEditingKit({
                        ...editingKit,
                        category: e.target.value,
                      })
                    }
                    placeholder="Ex: Kits ou Meias"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Disponibilidade &amp; Ordem</label>
                  <div className="flex gap-2">
                    <select
                      value={editingKit.availability ?? 'disponivel'}
                      onChange={(e) =>
                        setEditingKit({
                          ...editingKit,
                          availability: e.target.value as ProductDoc['availability'],
                        })
                      }
                      className={INPUT_CLS}
                    >
                      <option value="disponivel">Disponível</option>
                      <option value="sob_encomenda">Sob encomenda</option>
                      <option value="indisponivel">Indisponível</option>
                    </select>
                    <input
                      type="number"
                      value={editingKit.displayOrder ?? 100}
                      onChange={(e) =>
                        setEditingKit({
                          ...editingKit,
                          displayOrder: Number(e.target.value) || 100,
                        })
                      }
                      title="Ordem de exibição na vitrine"
                      className="w-20 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLS}>Link de Compra / WhatsApp</label>
                  <input
                    type="text"
                    value={editingKit.purchaseLink ?? ''}
                    onChange={(e) =>
                      setEditingKit({
                        ...editingKit,
                        purchaseLink: e.target.value,
                      })
                    }
                    placeholder="Opcional"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Data Início Promoção</label>
                  <input
                    type="date"
                    value={editingKit.startDate ?? ''}
                    onChange={(e) =>
                      setEditingKit({
                        ...editingKit,
                        startDate: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Data Fim Promoção</label>
                  <input
                    type="date"
                    value={editingKit.endDate ?? ''}
                    onChange={(e) =>
                      setEditingKit({
                        ...editingKit,
                        endDate: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
              </div>
              <div>
                <label className={LABEL_CLS}>Imagem do Kit</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editingKit.imageUrl ?? ''}
                    onChange={(e) =>
                      setEditingKit({
                        ...editingKit,
                        imageUrl: e.target.value,
                        publicImages: e.target.value ? [e.target.value] : [],
                      })
                    }
                    className={INPUT_CLS}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setMediaPicker({
                        folder: 'ofertas',
                        onPick: (url) => {
                          setEditingKit((prev) =>
                            prev
                              ? { ...prev, imageUrl: url, publicImages: [url] }
                              : prev
                          );
                          setMediaPicker(null);
                        },
                      })
                    }
                    className="shrink-0 rounded-lg border border-zinc-300 px-3 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                  >
                    Biblioteca
                  </button>
                </div>
              </div>

              {/* Composição do Kit (qualquer quantidade) */}
              <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold">Composição do Kit</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[3, 6, 12].map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => {
                          const current = editingKit.components ?? [];
                          if (current.length > 0) {
                            const updated = current.map((c, idx) =>
                              idx === 0 ? { ...c, quantity: qty } : c
                            );
                            setEditingKit({ ...editingKit, components: updated });
                          } else {
                            const p0 = data.products[0];
                            setEditingKit({
                              ...editingKit,
                              components: [
                                {
                                  productId: p0?.id ?? 'prod-01',
                                  productName: p0?.name ?? 'Meia Cano Alto',
                                  sku: p0?.sku ?? 'PROD-01',
                                  quantity: qty,
                                },
                              ],
                            });
                          }
                        }}
                        className="rounded border border-zinc-300 px-2 py-0.5 text-[11px] font-semibold hover:border-[#C9A227] dark:border-zinc-700 cursor-pointer"
                      >
                        Preset {qty} pares
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const p0 = data.products[0];
                        setEditingKit({
                          ...editingKit,
                          components: [
                            ...(editingKit.components ?? []),
                            {
                              productId: p0?.id ?? 'custom',
                              productName: p0?.name ?? 'Peça do Kit',
                              sku: p0?.sku ?? 'KIT-ITEM',
                              quantity: 1,
                            },
                          ],
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded bg-[#C9A227] px-2 py-0.5 text-[11px] font-bold text-black cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> Item
                    </button>
                  </div>
                </div>
                <div className="mt-2 space-y-2">
                  {(editingKit.components ?? []).map((comp, idx) => (
                    <div key={`${comp.productId}-${idx}`} className="flex items-center gap-2">
                      {data.products.length > 0 ? (
                        <select
                          value={comp.productId}
                          onChange={(e) => {
                            const prod = data.products.find((p) => p.id === e.target.value);
                            const next = (editingKit.components ?? []).map((c, ci) =>
                              ci === idx && prod
                                ? {
                                    ...c,
                                    productId: prod.id,
                                    productName: prod.publicName || prod.name,
                                    sku: prod.sku,
                                  }
                                : c
                            );
                            setEditingKit({ ...editingKit, components: next });
                          }}
                          className={`${INPUT_CLS} flex-1`}
                        >
                          {data.products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.publicName || p.name} ({p.sku})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={comp.productName}
                          onChange={(e) => {
                            const next = (editingKit.components ?? []).map((c, ci) =>
                              ci === idx ? { ...c, productName: e.target.value } : c
                            );
                            setEditingKit({ ...editingKit, components: next });
                          }}
                          className={`${INPUT_CLS} flex-1`}
                        />
                      )}
                      <input
                        type="number"
                        min="1"
                        value={comp.quantity}
                        onChange={(e) => {
                          const qty = Math.max(1, Number(e.target.value) || 1);
                          const next = (editingKit.components ?? []).map((c, ci) =>
                            ci === idx ? { ...c, quantity: qty } : c
                          );
                          setEditingKit({ ...editingKit, components: next });
                        }}
                        className="w-20 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditingKit({
                            ...editingKit,
                            components: (editingKit.components ?? []).filter(
                              (_, ci) => ci !== idx
                            ),
                          })
                        }
                        className="text-red-500 hover:opacity-80 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingKit.published)}
                    onChange={(e) =>
                      setEditingKit({
                        ...editingKit,
                        published: e.target.checked,
                      })
                    }
                  />
                  Publicado na vitrine
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingKit.featured)}
                    onChange={(e) =>
                      setEditingKit({
                        ...editingKit,
                        featured: e.target.checked,
                      })
                    }
                  />
                  Destacar na Home
                </label>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalError('');
                  setEditingKit(null);
                }}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setModalError('');
                  try {
                    const existing = editingKit.id
                      ? data.kits.find((k) => k.id === editingKit.id)
                      : undefined;
                    const rawComponents = (editingKit.components ?? []).filter(
                      (c) => c && c.productId && (c.quantity ?? 0) >= 1
                    );
                    const safeComponents =
                      rawComponents.length > 0
                        ? rawComponents
                        : [
                            {
                              productId: data.products[0]?.id ?? 'prod-01',
                              productName: data.products[0]?.name ?? 'Meia Cano Alto',
                              sku: data.products[0]?.sku ?? 'PROD-01',
                              quantity: 3,
                            },
                          ];
                    const safeSalePrice = Number.isFinite(editingKit.salePrice)
                      ? Math.max(0, editingKit.salePrice!)
                      : 0;
                    const safePromoPrice = Number.isFinite(editingKit.promoPrice)
                      ? Math.max(0, editingKit.promoPrice!)
                      : 0;
                    await saveKit(
                      user,
                      {
                        name:
                          editingKit.name ||
                          editingKit.publicName ||
                          'Kit Promocional',
                        sku: editingKit.sku || 'KIT-PROMO',
                        components: safeComponents,
                        salePrice: safeSalePrice,
                        promoPrice: safePromoPrice,
                        promoDiscount:
                          safeSalePrice > safePromoPrice && safePromoPrice > 0
                            ? safeSalePrice - safePromoPrice
                            : 0,
                        imageUrl: editingKit.imageUrl ?? '',
                        publicImages: editingKit.publicImages ?? [],
                        status: editingKit.status ?? 'ativo',
                        category: editingKit.category || 'Kits',
                        published: Boolean(editingKit.published),
                        publicName: editingKit.publicName || editingKit.name,
                        publicDescription: editingKit.publicDescription ?? '',
                        promoBadge: editingKit.promoBadge ?? '',
                        promoBadgeColor:
                          editingKit.promoBadgeColor ?? '#C85A0D',
                        promoBadgeStyle:
                          editingKit.promoBadgeStyle ?? 'solido',
                        availability: editingKit.availability ?? 'disponivel',
                        featured: Boolean(editingKit.featured),
                        startDate: editingKit.startDate ?? '',
                        endDate: editingKit.endDate ?? '',
                        purchaseLink: editingKit.purchaseLink ?? '',
                        displayOrder: Number.isFinite(editingKit.displayOrder)
                          ? editingKit.displayOrder!
                          : 100,
                      },
                      existing
                    );
                    setEditingKit(null);
                    showOk('Kit / oferta salvo e atualizado na vitrine!');
                  } catch (err) {
                    const msg = formatUiError(err);
                    setModalError(msg);
                    showErr(err);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-lg bg-[#C9A227] px-4 py-2 text-xs font-bold text-black cursor-pointer"
              >
                Salvar Kit / Oferta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: EDITOR DE COLEÇÃO DE PRODUTOS */}
      {/* ===================================================================== */}
      {editingCollection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111114]">
            <h3 className="font-display text-base font-bold">
              {editingCollection.id ? 'Editar Coleção' : 'Nova Coleção de Produtos'}
            </h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className={LABEL_CLS}>Título da Coleção</label>
                <input
                  type="text"
                  value={editingCollection.title}
                  onChange={(e) =>
                    setEditingCollection({ ...editingCollection, title: e.target.value })
                  }
                  placeholder="Ex: Linha Sport Streetwear"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Subtítulo (Opcional)</label>
                <input
                  type="text"
                  value={editingCollection.subtitle ?? ''}
                  onChange={(e) =>
                    setEditingCollection({ ...editingCollection, subtitle: e.target.value })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Descrição</label>
                <textarea
                  rows={2}
                  value={editingCollection.description ?? ''}
                  onChange={(e) =>
                    setEditingCollection({
                      ...editingCollection,
                      description: e.target.value,
                    })
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Imagem de Capa</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editingCollection.imageUrl ?? ''}
                    onChange={(e) =>
                      setEditingCollection({
                        ...editingCollection,
                        imageUrl: e.target.value,
                      })
                    }
                    className={INPUT_CLS}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setMediaPicker({
                        folder: 'categorias',
                        onPick: (url) => {
                          setEditingCollection((prev) =>
                            prev ? { ...prev, imageUrl: url } : prev
                          );
                          setMediaPicker(null);
                        },
                      })
                    }
                    className="shrink-0 rounded-lg border border-zinc-300 px-3 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                  >
                    Biblioteca
                  </button>
                </div>
              </div>
              <div>
                <label className={LABEL_CLS}>Selecionar Produtos / Kits da Coleção</label>
                <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-zinc-200 p-2.5 text-xs dark:border-zinc-800">
                  {(() => {
                    const seen = new Set<string>();
                    const combined = [
                      ...data.products.map((p) => ({
                        id: p.id,
                        label: `${p.publicName || p.name} (Produto)`,
                      })),
                      ...data.kits.map((k) => ({
                        id: k.id,
                        label: `${k.publicName || k.name} (Kit)`,
                      })),
                      ...PRODUCTS.map((bp) => ({
                        id: bp.id,
                        label: `${bp.name} (Catálogo Base)`,
                      })),
                    ].filter((item) => {
                      const key = item.id.toLowerCase();
                      if (seen.has(key)) return false;
                      seen.add(key);
                      return true;
                    });
                    return combined.map((item) => {
                      const checked = editingCollection.productIds.includes(item.id);
                      return (
                        <label key={item.id} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const nextIds = e.target.checked
                                ? Array.from(new Set([...editingCollection.productIds, item.id]))
                                : editingCollection.productIds.filter((id) => id !== item.id);
                              setEditingCollection({
                                ...editingCollection,
                                productIds: nextIds,
                              });
                            }}
                          />
                          <span className="truncate">{item.label}</span>
                        </label>
                      );
                    });
                  })()}
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingCollection.visible}
                  onChange={(e) =>
                    setEditingCollection({
                      ...editingCollection,
                      visible: e.target.checked,
                    })
                  }
                />
                Coleção Visível na Vitrine
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCollection(null)}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!editingCollection.title.trim()}
                onClick={() => {
                  const list = localDraft.home.collections ?? [];
                  const saved: StorefrontCollectionConfig = {
                    ...editingCollection,
                    id: editingCollection.id || makeId('col'),
                    title: editingCollection.title.trim(),
                  };
                  const exists = list.some((c) => c.id === saved.id);
                  updateDraftField('home', {
                    ...localDraft.home,
                    collections: exists
                      ? list.map((c) => (c.id === saved.id ? saved : c))
                      : [...list, saved],
                  });
                  setEditingCollection(null);
                  showOk('Coleção salva no rascunho. Salve ou publique para exibir no site.');
                }}
                className="rounded-lg bg-[#C9A227] px-4 py-2 text-xs font-bold text-black disabled:opacity-50 cursor-pointer"
              >
                Salvar Coleção
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: BIBLIOTECA DE IMAGENS */}
      {/* ===================================================================== */}
      {mediaPicker && (
        <MediaLibraryModal
          user={user}
          mediaList={mediaList}
          defaultFolder={mediaPicker.folder}
          onSelect={mediaPicker.onPick}
          onClose={() => setMediaPicker(null)}
        />
      )}
    </div>
  );
}
