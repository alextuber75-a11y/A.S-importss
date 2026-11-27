import React, { useState } from 'react';
import { User, signOut } from 'firebase/auth';
import {
  ChevronRight,
  Globe,
  LogOut,
  Menu,
  Moon,
  Store,
  Sun,
  X,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import { ErpDataState, ErpPageId } from '../../types/erp';
import { PWAInstallButton } from './PWAInstallButton';

export const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ id: ErpPageId; label: string; icon: typeof Globe }>;
}> = [
  {
    title: 'Vitrine Pública',
    items: [
      { id: 'storefront-cms', label: 'Gerenciar Vitrine', icon: Globe },
    ],
  },
];

interface ErpLayoutProps {
  user: User;
  data: ErpDataState;
  activePage: ErpPageId;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onNavigate: (page: ErpPageId) => void;
  onOpenStorefront: () => void;
  children: React.ReactNode;
}

export function ErpLayout({
  user,
  data,
  activePage,
  theme,
  onToggleTheme,
  onNavigate,
  onOpenStorefront,
  children,
}: ErpLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeLabel = 'Gerenciar Vitrine';
  const brandTitle = data.company?.name || 'A.S IMPORTS';

  const renderNav = () => (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            {group.title}
          </p>
          <div className="mt-1.5 space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#C9A227] font-semibold text-black'
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800/80 dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-zinc-50 text-zinc-900 dark:bg-[#09090B] dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111114] lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-zinc-200 px-5 dark:border-zinc-800">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#C9A227]/40 bg-[#09090B] font-display text-sm font-bold text-[#C9A227]">
            AS
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold tracking-tight">
              {brandTitle}
            </p>
            <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
              Gerência da Vitrine
            </p>
          </div>
        </div>

        {renderNav()}

        <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={onOpenStorefront}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Store className="h-4 w-4 text-[#C9A227]" />
            <span>Abrir Vitrine Pública</span>
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sair do sistema</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white dark:bg-[#111114]">
            <div className="flex h-16 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
              <span className="font-display text-sm font-bold text-[#C9A227]">
                {brandTitle}
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Fechar menu"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNav()}
            <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  onOpenStorefront();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <Store className="h-4 w-4 text-[#C9A227]" />
                Abrir Vitrine Pública
              </button>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-500 hover:bg-red-500/10 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Sair do sistema
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-2 sm:gap-4 border-b border-zinc-200 bg-white/95 px-3 backdrop-blur-md dark:border-zinc-800 dark:bg-[#09090B]/95 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:text-zinc-300 lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="hidden sm:inline">{brandTitle}</span>
              <ChevronRight className="hidden h-3.5 w-3.5 sm:inline" />
              <span className="font-semibold text-zinc-900 dark:text-white">{activeLabel}</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <PWAInstallButton />

            <button
              type="button"
              onClick={onOpenStorefront}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 sm:px-3 text-xs font-semibold text-zinc-700 hover:border-[#C9A227] dark:border-zinc-800 dark:text-zinc-200 cursor-pointer"
            >
              <Store className="h-3.5 w-3.5 text-[#C9A227]" />
              <span className="hidden sm:inline">Vitrine Pública</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Alternar tema"
              title={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
              className="flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:border-[#C9A227] dark:border-zinc-800 dark:text-zinc-300 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <span
              className="hidden max-w-[160px] truncate text-xs font-medium text-zinc-500 dark:text-zinc-400 xl:inline"
              title={user.email ?? ''}
            >
              {user.displayName || user.email}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
