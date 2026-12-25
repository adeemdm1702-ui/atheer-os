import React, { useEffect, useState } from 'react';
import { Globe, Lock, ShieldCheck, ArrowRight, ArrowLeft } from 'lucide-react';
import { publicRequest, setDemoToken } from '../lib/api.ts';
import { signInWithGoogle } from '../lib/firebase.ts';
import { ROLE_LABELS, type UserRole } from '../shared/rbac.ts';
import { t, type Lang } from '../lib/i18n.ts';
import { ErrorBanner, inputCls, labelCls } from './UI.tsx';

interface DemoAccount {
  id: number;
  email: string;
  fullNameAr: string;
  fullNameFr: string;
  role: UserRole;
  branchId: number | null;
}

interface LoginViewProps {
  lang: Lang;
  onToggleLang: () => void;
  onAuthenticated: () => Promise<void>;
  onBackPublic?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ lang, onToggleLang, onAuthenticated, onBackPublic }) => {
  const [accounts, setAccounts] = useState<DemoAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [email, setEmail] = useState('director@atheer-demo.dz');
  const [password, setPassword] = useState('atheer2026');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    publicRequest<{ accounts: DemoAccount[] }>('/api/auth/demo-accounts')
      .then((res) => setAccounts(res.accounts || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoadingAccounts(false));
  }, []);

  const handleDemoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy('form');
    try {
      const res = await publicRequest<{ token: string }>('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setDemoToken(res.token);
      await onAuthenticated();
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setBusy(null);
    }
  };

  const handleQuickRole = async (acc: DemoAccount) => {
    setError(null);
    setBusy(acc.email);
    try {
      const res = await publicRequest<{ token: string }>('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ email: acc.email, presentationSwitch: true }),
      });
      setDemoToken(res.token);
      await onAuthenticated();
    } catch (err: any) {
      setError(err.message || 'Role switch failed');
    } finally {
      setBusy(null);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setBusy('google');
    try {
      setDemoToken(null);
      await signInWithGoogle();
      await onAuthenticated();
    } catch (err: any) {
      setError(err?.message || t(lang, 'تعذر تسجيل الدخول عبر Google', 'Échec de la connexion Google'));
    } finally {
      setBusy(null);
    }
  };

  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="min-h-screen bg-[#F4F6FA] grid lg:grid-cols-12">
      {/* Brand Panel using real Atheer Complex building photo */}
      <div className="relative hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#0B1E45] text-white overflow-hidden">
        <img
          src="/assets/aistudio/1798226111592_ae92678c.jpg"
          alt="Complexe Atheer Tiaret"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#071431] via-[#0B1E45]/85 to-[#0B1E45]/80" />

        <div className="relative z-10 p-10">
          <div className="flex items-center gap-4">
            <img
              src="/assets/aistudio/1798226099480_e15a4b7e.jpg"
              alt="Atheer Logo"
              className="w-14 h-14 rounded-lg object-cover border border-white/20"
              referrerPolicy="no-referrer"
            />
            <div>
              <div className="text-xl font-extrabold tracking-tight">ATHEER OS</div>
              <div className="text-xs text-blue-200">{t(lang, 'منظومة أثير للتسيير الذكي', 'Système de gestion Atheer')}</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 p-10 space-y-6">
          <div>
            <h1 className="text-3xl font-bold leading-snug text-balance">
              {t(
                lang,
                'المنصة المؤسسية الموحدة لتسيير مجمع أثير — تيارت',
                'La plateforme ERP unifiée du Complexe Atheer — Tiaret'
              )}
            </h1>
            <p className="text-sm text-blue-100/85 mt-3 leading-relaxed">
              {t(
                lang,
                'إدارة متكاملة للتعليم والدعم المدرسي، البكالوريا، التكوين المهني، روضة أثير، المالية، الموارد البشرية، القاعات والشهادات.',
                "Gestion intégrée : éducation & soutien BAC, formation professionnelle, crèche, finances DZD, RH, planning et certificats."
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/15 text-xs">
            <div>
              <div className="text-blue-300 font-medium">{t(lang, 'الفروع النشطة', 'Agences actives')}</div>
              <div className="font-semibold mt-1">{t(lang, 'تيارت المقر الرئيسي · طريق الجزائر', "Tiaret Siège · Route d'Alger")}</div>
            </div>
            <div>
              <div className="text-blue-300 font-medium">{t(lang, 'التوسعة المبرمجة', 'Extensions prêtes')}</div>
              <div className="font-semibold mt-1">{t(lang, 'فرع السوقر 01 · حي دلاس', 'Sougueur 01 · Cité Dallas')}</div>
            </div>
          </div>

          <div className="text-[11px] text-blue-200/75 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'نسخة العرض التجريبية 1.0 — تيارت · بيانات افتراضية لأغراض العرض', 'Édition Démo 1.0 — Tiaret · Données fictives de démonstration')}</span>
          </div>
        </div>
      </div>

      {/* Login Form & Role Switcher */}
      <div className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-10 lg:p-12 bg-white lg:bg-[#F4F6FA]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 lg:hidden">
            <img
              src="/assets/aistudio/1798226099480_e15a4b7e.jpg"
              alt="Atheer"
              className="w-10 h-10 rounded object-cover"
              referrerPolicy="no-referrer"
            />
            <div>
              <div className="text-base font-bold text-[#0B1E45]">ATHEER OS</div>
              <div className="text-[11px] text-slate-500">{t(lang, 'مجمع أثير — تيارت', 'Complexe Atheer — Tiaret')}</div>
            </div>
          </div>
          <div className="hidden lg:block text-xs text-slate-500">
            {t(lang, 'نسخة العرض التجريبية · مجمع أثير تيارت', 'Édition Démonstration · Complexe Atheer Tiaret')}
          </div>
          <div className="flex items-center gap-3">
            {onBackPublic && (
              <button
                type="button"
                onClick={onBackPublic}
                className="text-xs font-semibold text-[#1342C4] hover:underline cursor-pointer whitespace-nowrap"
              >
                {t(lang, 'الموقع العام', 'Site public')}
              </button>
            )}
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-[#0B1E45] bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'Français (LTR)' : 'العربية (RTL)'}</span>
            </button>
          </div>
        </div>

        <div className="max-w-2xl w-full mx-auto my-8">
          <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8">
            <h2 className="text-xl font-bold text-[#0B1E45]">
              {t(lang, 'تسجيل الدخول إلى المنظومة', 'Connexion à la plateforme')}
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              {t(
                lang,
                'استخدم حساب Google الرسمي أو اختر أحد حسابات العرض التجريبية حسب الدور الوظيفي.',
                'Connectez-vous avec Google ou sélectionnez un compte de démonstration par rôle.'
              )}
            </p>

            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

            {/* Real Google Auth */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={busy !== null}
              className="w-full py-2.5 px-4 border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 rounded-md flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4 text-[#1342C4]" />
              <span>
                {busy === 'google'
                  ? t(lang, 'جاري المصادقة...', 'Authentification...')
                  : t(lang, 'الدخول عبر حساب Google (المصادقة الرسمية)', 'Continuer avec Google')}
              </span>
            </button>

            <div className="flex items-center gap-3 my-5 text-[11px] text-slate-400">
              <div className="flex-1 h-px bg-slate-200" />
              <span>{t(lang, 'أو دخول العرض التجريبي بكلمة المرور', 'Ou connexion démo par mot de passe')}</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            <form onSubmit={handleDemoSubmit} className="grid sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <label className={labelCls}>{t(lang, 'البريد الإلكتروني', 'E-mail')}</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputCls}
                  dir="ltr"
                />
              </div>
              <div className="sm:col-span-4">
                <label className={labelCls}>{t(lang, 'كلمة المرور التجريبية', 'Mot de passe démo')}</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputCls}
                  dir="ltr"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={busy !== null}
                  className="w-full py-2 px-4 bg-[#1342C4] hover:bg-[#0F35A3] text-white text-sm font-semibold rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{t(lang, 'دخول', 'Entrer')}</span>
                </button>
              </div>
            </form>
            <p className="text-[11px] text-slate-500 mt-2">
              {t(lang, 'كلمة المرور لحسابات العرض التجريبية:', 'Mot de passe des comptes démo :')}{' '}
              <span className="font-mono font-semibold text-slate-700" dir="ltr">atheer2026</span>
            </p>
          </div>

          {/* Clearly Labeled Presentation Demo Accounts (8 Roles) */}
          <div className="mt-5">
            <div className="flex items-center justify-between mb-2.5 px-1">
              <h3 className="text-xs font-bold text-[#0B1E45]">
                {t(lang, 'حسابات العرض التجريبية حسب الصلاحية (8 أدوار)', 'Comptes de présentation par rôle (8 profils)')}
              </h3>
              <span className="text-[11px] text-slate-500">{t(lang, 'وصول مباشر للعرض', 'Accès rapide démo')}</span>
            </div>

            {loadingAccounts ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-16 bg-white border border-slate-200 rounded-md animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {accounts.map((acc) => {
                  const roleLabel = ROLE_LABELS[acc.role]?.[lang] ?? acc.role;
                  const isBusy = busy === acc.email;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      disabled={busy !== null}
                      onClick={() => handleQuickRole(acc)}
                      className="text-start bg-white border border-slate-200 hover:border-[#1342C4] hover:bg-[#F8FAFF] rounded-md p-3 transition-colors group cursor-pointer disabled:opacity-50"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-[#0B1E45] truncate">{roleLabel}</span>
                        <ArrowIcon className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#1342C4] shrink-0" />
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-1">
                        {isBusy ? t(lang, 'جاري الفتح...', 'Ouverture...') : lang === 'ar' ? acc.fullNameAr : acc.fullNameFr}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>© 2026 {t(lang, 'مجمع أثير للتعليم والتكوين — تيارت', "Complexe Atheer — Tiaret")}</span>
          <span className="font-mono tabular-nums">06.74.77.96.39 · 06.96.72.28.41</span>
        </div>
      </div>
    </div>
  );
};
