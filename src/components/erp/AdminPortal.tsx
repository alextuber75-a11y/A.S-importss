import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { ShieldAlert, Store, LogOut } from 'lucide-react';
import { auth, formatUiError, testConnection } from '../../lib/firebase';
import { ErpDataState, ErpPageId } from '../../types/erp';
import {
  checkIsAdmin,
  ensureUserBootstrap,
  saveSettingsAndCompany,
  subscribeErpData,
} from '../../services/erpService';
import { autoSyncStorefrontProducts } from '../../services/cmsService';
import { ErpErrorBoundary } from './ErpErrorBoundary';
import { LoginScreen } from './LoginScreen';
import { ErpLayout } from './ErpLayout';
import { StorefrontCmsView } from './views/StorefrontCmsView';

const INITIAL_DATA: ErpDataState = {
  company: null,
  settings: null,
  products: [],
  kits: [],
};

function navigateToStorefront() {
  window.location.assign('/');
}

function AdminPortalInner() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState<boolean | null>(null);
  const [data, setData] = useState<ErpDataState>(INITIAL_DATA);
  const [dataError, setDataError] = useState<string>('');
  const [activePage, setActivePage] = useState<ErpPageId>('storefront-cms');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [syncRetry, setSyncRetry] = useState(0);
  const [, setAuthReloadTick] = useState(0);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    if (data.settings?.theme) {
      setTheme(data.settings.theme);
    }
  }, [data.settings?.theme]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setIsAuthorizedAdmin(null);
        setData(INITIAL_DATA);
        setDataError('');
      } else if (!u.emailVerified) {
        setIsAuthorizedAdmin(false);
      } else {
        setIsAuthorizedAdmin(null);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || !user.emailVerified) return;

    let cancelled = false;
    let unsubData: (() => void) | null = null;

    const init = async () => {
      let authorized = false;
      try {
        authorized = await checkIsAdmin(user);
      } catch (err) {
        if (!cancelled) {
          setIsAuthorizedAdmin(false);
          setDataError(
            formatUiError(err, 'Erro ao validar permissões de administrador.')
          );
        }
        return;
      }

      if (cancelled) return;
      setIsAuthorizedAdmin(authorized);
      if (!authorized) return;

      setDataError('');

      try {
        await ensureUserBootstrap(user);
      } catch (err) {
        if (!cancelled) {
          setDataError(
            formatUiError(err, 'Erro ao preparar perfil de administrador.')
          );
        }
      }
      if (cancelled) return;

      unsubData = subscribeErpData(
        user.uid,
        (updater) => setData(updater),
        (err) => setDataError(formatUiError(err))
      );

      try {
        await autoSyncStorefrontProducts(user);
      } catch (err) {
        if (!cancelled) {
          setDataError(
            formatUiError(
              err,
              'Aviso ao sincronizar catálogo da vitrine com o painel.'
            )
          );
        }
      }
    };

    void init();
    return () => {
      cancelled = true;
      unsubData?.();
    };
  }, [user, syncRetry]);

  const handleToggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (user && user.emailVerified && isAuthorizedAdmin) {
      try {
        await saveSettingsAndCompany(user, { theme: next });
      } catch {
        // Tema aplicado localmente
      }
    }
  };

  if (!authReady || (user && user.emailVerified && isAuthorizedAdmin === null)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090B] text-zinc-200">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#C9A227]/40 bg-[#111114] font-display text-lg font-bold text-[#C9A227]">
            AS
          </div>
          <p className="mt-3 text-xs tracking-wider text-zinc-400">
            Verificando credenciais de administração A.S IMPORTS...
          </p>
        </div>
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    return (
      <LoginScreen
        unverifiedUser={user && !user.emailVerified ? user : null}
        onRefreshUser={async () => {
          if (!auth.currentUser) return;
          await auth.currentUser.reload();
          setUser(auth.currentUser);
          setAuthReloadTick((n) => n + 1);
        }}
        onOpenStorefront={navigateToStorefront}
      />
    );
  }

  if (isAuthorizedAdmin === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090B] px-4 text-zinc-100">
        <div className="w-full max-w-md rounded-2xl border border-red-500/30 bg-[#111114] p-7 text-center shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-display mt-4 text-xl font-bold text-white">
            Acesso Restrito ao Administrador
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            A conta <strong className="text-zinc-200">{user.email}</strong> não possui autorização para acessar os dados administrativos da A.S IMPORTS.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#C9A227] px-4 text-xs font-bold text-black hover:bg-[#DFBE4D] cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Sair e entrar com conta administradora
            </button>
            <button
              type="button"
              onClick={navigateToStorefront}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 px-4 text-xs font-semibold text-zinc-200 hover:border-[#C9A227] cursor-pointer"
            >
              <Store className="h-4 w-4 text-[#C9A227]" />
              Ir para a Vitrine Pública
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ErpLayout
      user={user}
      data={data}
      activePage={activePage}
      theme={theme}
      onToggleTheme={handleToggleTheme}
      onNavigate={setActivePage}
      onOpenStorefront={navigateToStorefront}
    >
      {dataError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
          <span>Erro de sincronização Firestore: {dataError}</span>
          <button
            type="button"
            onClick={() => setSyncRetry((n) => n + 1)}
            className="rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-1 text-[11px] font-semibold text-red-200 hover:bg-red-500/25 cursor-pointer"
          >
            Tentar sincronizar novamente
          </button>
        </div>
      )}
      <StorefrontCmsView
        user={user}
        data={data}
        onSyncSuccess={() => setDataError('')}
      />
    </ErpLayout>
  );
}

export default function AdminPortal() {
  return (
    <ErpErrorBoundary>
      <AdminPortalInner />
    </ErpErrorBoundary>
  );
}
