import { lazy, Suspense } from 'react';
import { PublicStorefront } from './components/PublicStorefront';
import { OfflineIndicator } from './components/erp/PWAInstallButton';

const AdminPortal = lazy(() => import('./components/erp/AdminPortal'));

function AdminLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090B] text-zinc-200">
      <div className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#C9A227]/40 bg-[#111114] font-display text-lg font-bold text-[#C9A227]">
          AS
        </div>
        <p className="mt-3 text-xs tracking-wider text-zinc-400">
          Carregando área administrativa A.S IMPORTS...
        </p>
      </div>
    </div>
  );
}

export default function App() {
  const isAdminRoute =
    typeof window !== 'undefined' &&
    window.location.pathname.startsWith('/admin');

  if (isAdminRoute) {
    return (
      <>
        <Suspense fallback={<AdminLoadingFallback />}>
          <AdminPortal />
        </Suspense>
        <OfflineIndicator />
      </>
    );
  }

  return (
    <>
      <PublicStorefront />
      <OfflineIndicator />
    </>
  );
}
