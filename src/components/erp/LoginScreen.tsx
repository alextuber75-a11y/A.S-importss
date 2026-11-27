import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { Eye, EyeOff, Lock, Mail, RefreshCw, ShieldCheck, Store } from 'lucide-react';
import { auth, googleProvider } from '../../lib/firebase';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginScreenProps {
  unverifiedUser: User | null;
  onRefreshUser: () => Promise<void>;
  onOpenStorefront: () => void;
}

export function LoginScreen({ unverifiedUser, onRefreshUser, onOpenStorefront }: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'auth/operation-not-allowed') {
      return 'O login por E-mail/Senha ainda não foi ativado no Console do Firebase (Authentication > Sign-in method > E-mail/senha). Use o botão "Entrar com Google" abaixo ou ative o provedor no console.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'E-mail ou senha incorretos. Verifique os dados ou use "Recuperar senha".';
    }
    if (code === 'auth/email-already-in-use') {
      return 'Este e-mail já possui cadastro. Faça login ou recupere sua senha.';
    }
    if (code === 'auth/weak-password') {
      return 'A senha deve ter pelo menos 6 caracteres.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Janela de login fechada antes da conclusão.';
    }
    return err instanceof Error ? err.message : 'Não foi possível autenticar. Tente novamente.';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg('Informe seu e-mail.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setSuccessMsg('Enviamos um link de recuperação de senha para o seu e-mail.');
      } else if (mode === 'register') {
        if (password.length < 6) {
          setErrorMsg('A senha precisa ter no mínimo 6 caracteres.');
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await sendEmailVerification(cred.user);
        setSuccessMsg('Conta criada. Verifique seu e-mail para liberar o acesso ao painel.');
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedUser) return;
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await sendEmailVerification(unverifiedUser);
      setSuccessMsg('Novo e-mail de verificação enviado. Após confirmar no seu e-mail, clique em "Já verifiquei".');
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between bg-zinc-50 px-4 py-8 text-zinc-900 dark:bg-[#09090B] dark:text-zinc-100">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#C9A227]/40 bg-[#111114] font-display text-lg font-bold text-[#C9A227]">
            AS
          </div>
          <div>
            <span className="font-display text-base font-bold tracking-tight">A.S IMPORTS</span>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Gerência da Vitrine</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenStorefront}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:border-[#C9A227] dark:border-zinc-800 dark:bg-[#111114] dark:text-zinc-200 cursor-pointer"
          >
            <Store className="h-3.5 w-3.5 text-[#C9A227]" />
            <span>Vitrine Pública</span>
          </button>
        </div>
      </div>

      <main className="mx-auto my-auto w-full max-w-md py-8">
        <div className="rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm dark:border-zinc-800 dark:bg-[#111114]">
          {unverifiedUser ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[#C9A227]">
                <ShieldCheck className="h-5 w-5" />
                <h1 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                  Confirme seu e-mail
                </h1>
              </div>
              <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                Por segurança, apenas contas com e-mail verificado podem gravar ou consultar dados da empresa no Firestore. Enviamos um link para{' '}
                <strong className="text-zinc-900 dark:text-white">{unverifiedUser.email}</strong>.
              </p>
              {errorMsg && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
                  {errorMsg}
                </div>
              )}
              {successMsg && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-400">
                  {successMsg}
                </div>
              )}
              <div className="flex flex-col gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={onRefreshUser}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#C9A227] px-4 py-2.5 text-sm font-bold text-black hover:bg-[#DFBE4D] disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  Já verifiquei meu e-mail
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleResendVerification}
                  className="min-h-[42px] w-full rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  Reenviar e-mail de verificação
                </button>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="text-xs font-medium text-zinc-500 hover:text-zinc-300 cursor-pointer"
                >
                  Sair e entrar com outra conta
                </button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#C9A227]">
                  Acesso Restrito
                </p>
                <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                  {mode === 'login' && 'Entrar no Painel'}
                  {mode === 'register' && 'Cadastrar Administrador'}
                  {mode === 'reset' && 'Recuperar Senha'}
                </h1>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Ambiente privado de administração da A.S IMPORTS.
                </p>
              </div>

              {errorMsg && (
                <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs leading-relaxed text-red-600 dark:text-red-400">
                  {errorMsg}
                </div>
              )}
              {successMsg && (
                <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-700 dark:text-emerald-400">
                  {successMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="erp-email" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    E-mail
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                    <input
                      id="erp-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="a.simports373@gmail.com"
                      className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-zinc-50 pl-10 pr-3 text-sm text-zinc-900 focus:border-[#C9A227] focus:outline-none dark:border-zinc-700 dark:bg-[#09090B] dark:text-white"
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="erp-password" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        Senha
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('reset');
                            setErrorMsg('');
                            setSuccessMsg('');
                          }}
                          className="text-xs font-medium text-[#C9A227] hover:underline cursor-pointer"
                        >
                          Recuperar senha
                        </button>
                      )}
                    </div>
                    <div className="relative mt-1.5">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                      <input
                        id="erp-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-zinc-50 pl-10 pr-10 text-sm text-zinc-900 focus:border-[#C9A227] focus:outline-none dark:border-zinc-700 dark:bg-[#09090B] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                        className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-zinc-400 hover:text-zinc-200 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[44px] w-full rounded-lg bg-[#C9A227] px-4 py-2.5 text-sm font-bold text-black transition-colors hover:bg-[#DFBE4D] disabled:opacity-50 cursor-pointer"
                >
                  {loading
                    ? 'Processando...'
                    : mode === 'login'
                      ? 'Entrar'
                      : mode === 'register'
                        ? 'Criar conta'
                        : 'Enviar link de recuperação'}
                </button>
              </form>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                <span className="text-xs text-zinc-400">ou</span>
                <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleLogin}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 transition-colors hover:border-[#C9A227] dark:border-zinc-700 dark:bg-[#09090B] dark:text-zinc-100 cursor-pointer"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
                  />
                </svg>
                <span>Entrar com Google</span>
              </button>

              <div className="mt-5 flex items-center justify-center gap-4 text-xs text-zinc-500">
                {mode !== 'login' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setErrorMsg('');
                      setSuccessMsg('');
                    }}
                    className="font-semibold text-[#C9A227] hover:underline cursor-pointer"
                  >
                    Voltar ao login
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setErrorMsg('');
                      setSuccessMsg('');
                    }}
                    className="hover:text-zinc-300 cursor-pointer"
                  >
                    Primeiro acesso por e-mail? Cadastrar
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl items-center justify-between text-xs text-zinc-500">
        <span>A.S IMPORTS — Gerência da Vitrine</span>
        <span>Dados criptografados via Firebase</span>
      </footer>
    </div>
  );
}
