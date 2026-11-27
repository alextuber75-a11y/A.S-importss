import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
  isQuotaError: boolean;
}

export class ErpErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '', isQuotaError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    let msg = error.message;
    try {
      const parsed = JSON.parse(msg) as { error?: string; operationType?: string; path?: string };
      if (parsed.error) {
        msg = `${parsed.error} (Operação: ${parsed.operationType ?? '-'}, Coleção: ${parsed.path ?? '-'})`;
      }
    } catch {
      // keep raw message
    }
    const isQuotaError = msg.toLowerCase().includes('quota exceeded');
    return { hasError: true, errorMessage: msg, isQuotaError };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#09090B] p-6 text-zinc-100">
          <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-[#111114] p-6 shadow-xl">
            <div className="flex items-center gap-3 text-amber-400">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <h1 className="font-display text-lg font-bold">
                {this.state.isQuotaError
                  ? 'Limite diário do Firestore atingido'
                  : 'Erro ao processar operação no sistema'}
              </h1>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">
              {this.state.isQuotaError
                ? 'A cota gratuita diária de leituras/gravações do Firestore foi atingida e será reiniciada no próximo dia.'
                : this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#C9A227] px-4 py-2 text-sm font-semibold text-black hover:bg-[#DFBE4D] cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Recarregar sistema
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
