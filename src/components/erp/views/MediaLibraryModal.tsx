import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Image as ImageIcon,
  Link as LinkIcon,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { STATIC_CATALOG_MEDIA_ASSETS } from '../../../data/storefrontDefaults';
import { MediaFolder, StorefrontMediaDoc } from '../../../types/erp';
import { formatUiError } from '../../../lib/firebase';
import {
  deleteStorefrontMedia,
  registerExternalMediaUrl,
  uploadStorefrontMediaFile,
} from '../../../services/cmsService';

interface MediaLibraryModalProps {
  user: User;
  mediaList: StorefrontMediaDoc[];
  defaultFolder?: MediaFolder;
  onSelect: (url: string) => void;
  onClose: () => void;
}

const FOLDERS: Array<{ id: 'todos' | MediaFolder; label: string }> = [
  { id: 'todos', label: 'Todas' },
  { id: 'geral', label: 'Geral' },
  { id: 'produtos', label: 'Produtos' },
  { id: 'banners', label: 'Banners' },
  { id: 'categorias', label: 'Categorias' },
  { id: 'ofertas', label: 'Ofertas' },
];

export function MediaLibraryModal({
  user,
  mediaList,
  defaultFolder = 'geral',
  onSelect,
  onClose,
}: MediaLibraryModalProps) {
  const [activeFolder, setActiveFolder] = useState<'todos' | MediaFolder>('todos');
  const [uploadFolder, setUploadFolder] = useState<MediaFolder>(defaultFolder);
  const [externalUrl, setExternalUrl] = useState('');
  const [externalName, setExternalName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const combinedItems = useMemo(() => {
    const uploaded = mediaList.map((m) => ({
      id: m.id,
      name: m.name,
      url: m.url,
      folder: m.folder,
      source: m.source,
      deletable: true,
    }));
    const staticAssets = STATIC_CATALOG_MEDIA_ASSETS.map((a) => ({
      id: a.id,
      name: a.name,
      url: a.url,
      folder: a.folder,
      source: 'catalogo' as const,
      deletable: false,
    }));
    const all = [...uploaded, ...staticAssets];
    if (activeFolder === 'todos') return all;
    return all.filter((item) => item.folder === activeFolder);
  }, [mediaList, activeFolder]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const created = await uploadStorefrontMediaFile(user, file, uploadFolder);
      onSelect(created.url);
    } catch (err) {
      setError(formatUiError(err, 'Erro ao enviar imagem.'));
    } finally {
      setBusy(false);
    }
  };

  const handleAddUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!externalUrl.trim()) return;
    setBusy(true);
    setError('');
    try {
      const created = await registerExternalMediaUrl(user, {
        name: externalName.trim() || 'Imagem externa',
        url: externalUrl.trim(),
        folder: uploadFolder,
      });
      setExternalUrl('');
      setExternalName('');
      onSelect(created.url);
    } catch (err) {
      setError(formatUiError(err, 'Erro ao salvar URL.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    setError('');
    try {
      await deleteStorefrontMedia(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(formatUiError(err, 'Erro ao excluir imagem.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-100">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <ImageIcon className="h-5 w-5 text-[#C9A227]" />
            <div>
              <h3 className="font-display text-base font-bold">
                Biblioteca de Imagens da Vitrine
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Envie novas fotos (JPG, PNG, WebP, SVG, GIF até 5 MB) ou selecione do acervo.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar biblioteca de imagens"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:text-zinc-900 dark:border-zinc-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3 dark:border-zinc-800 dark:bg-[#09090B]/60">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value as MediaFolder)}
                className="min-h-[38px] rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium dark:border-zinc-700 dark:bg-[#18181B]"
              >
                <option value="geral">Pasta: Geral</option>
                <option value="produtos">Pasta: Produtos</option>
                <option value="banners">Pasta: Banners</option>
                <option value="categorias">Pasta: Categorias</option>
                <option value="ofertas">Pasta: Ofertas</option>
              </select>

              <label className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#C9A227] px-3.5 text-xs font-bold text-black hover:bg-[#DFBE4D] cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                <span>{busy ? 'Enviando...' : 'Fazer Upload de Imagem'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/svg+xml,image/gif"
                  disabled={busy}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <form onSubmit={handleAddUrl} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={externalName}
                onChange={(e) => setExternalName(e.target.value)}
                placeholder="Nome (opcional)"
                className="min-h-[36px] w-32 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs dark:border-zinc-700 dark:bg-[#18181B]"
              />
              <input
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="Ou cole uma URL de imagem https://..."
                className="min-h-[36px] w-56 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs dark:border-zinc-700 dark:bg-[#18181B]"
              />
              <button
                type="submit"
                disabled={busy || !externalUrl.trim()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-300 px-3 text-xs font-semibold hover:border-[#C9A227] disabled:opacity-50 dark:border-zinc-700 cursor-pointer"
              >
                <LinkIcon className="h-3.5 w-3.5" />
                Usar URL
              </button>
            </form>
          </div>

          {error && (
            <p className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-500">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-zinc-200 px-5 py-2.5 dark:border-zinc-800">
          {FOLDERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setActiveFolder(f.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                activeFolder === f.id
                  ? 'bg-[#C9A227] text-black'
                  : 'text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {combinedItems.map((item) => (
              <div
                key={item.id}
                className="group relative flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-[#18181B]"
              >
                <button
                  type="button"
                  onClick={() => onSelect(item.url)}
                  className="aspect-square w-full overflow-hidden bg-white p-2 cursor-pointer"
                >
                  <img
                    src={item.url}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain transition-transform group-hover:scale-105"
                  />
                </button>
                <div className="flex items-center justify-between gap-2 p-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold">{item.name}</p>
                    <p className="text-[10px] uppercase text-zinc-400">
                      {item.folder}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSelect(item.url)}
                      title="Selecionar imagem"
                      className="flex h-7 w-7 items-center justify-center rounded-md bg-[#C9A227] text-black hover:bg-[#DFBE4D] cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    {item.deletable && (
                      confirmDeleteId === item.id ? (
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="rounded-md bg-red-600 px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                        >
                          Confirmar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          title="Excluir da biblioteca"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-zinc-300 text-zinc-500 hover:border-red-500 hover:text-red-500 dark:border-zinc-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
