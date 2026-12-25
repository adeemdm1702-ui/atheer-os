import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Globe, KeyRound, Lock, Mail, UserCheck } from 'lucide-react';
import { portalRequest, setExternalToken } from '../../lib/api.ts';
import { t, type Lang } from '../../lib/i18n.ts';
import { btnPrimary, ErrorBanner, inputCls, labelCls, SuccessBanner } from '../../components/UI.tsx';

interface Props {
  lang: Lang;
  portalKind: 'learner' | 'parent';
  onToggleLang: () => void;
  onBackPublic: () => void;
  onAuthenticated: (user: any) => void;
}

type AuthMode = 'login' | 'claim' | 'from_app' | 'forgot' | 'reset';

export const ExternalAuthPanel: React.FC<Props> = ({
  lang,
  portalKind,
  onToggleLang,
  onBackPublic,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [reference, setReference] = useState('');
  const [phone, setPhone] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isParent = portalKind === 'parent';
  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const sideBg = isParent ? 'bg-[#0C2D48]' : 'bg-[#0B1E45]';
  const accentBtn = isParent
    ? 'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-md transition-colors cursor-pointer disabled:opacity-50 w-full'
    : `${btnPrimary} w-full py-2.5`;

  const resetMessages = () => {
    setError(null);
    setNotice(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    resetMessages();
    try {
      const res = await portalRequest('/api/portal/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (isParent && res.user?.role !== 'parent') {
        setError(
          t(
            lang,
            'هذا الحساب ليس حساب ولي أمر للروضة. يرجى استخدام بوابة الطالب والمتربص.',
            'Ce compte n’est pas un compte parent. Utilisez le portail élève/stagiaire.'
          )
        );
        return;
      }
      if (!isParent && res.user?.role === 'parent') {
        setError(
          t(
            lang,
            'هذا حساب ولي أمر للروضة. يرجى الدخول من بوابة أولياء الأمور.',
            'Ce compte est un compte parent. Utilisez le portail parents.'
          )
        );
        return;
      }
      setExternalToken(res.token);
      onAuthenticated(res.user);
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    resetMessages();
    try {
      const res = await portalRequest('/api/portal/auth/claim-account', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), setupToken: setupToken.trim(), password }),
      });
      if (isParent && res.user?.role !== 'parent') {
        setError(t(lang, 'تم تفعيل الحساب بنجاح، لكنه مخصص لبوابة الطالب والمتربص.', 'Compte activé pour le portail apprenant.'));
        return;
      }
      if (!isParent && res.user?.role === 'parent') {
        setError(t(lang, 'تم تفعيل الحساب بنجاح، لكنه مخصص لبوابة أولياء الأمور.', 'Compte activé pour le portail parents.'));
        return;
      }
      setExternalToken(res.token);
      onAuthenticated(res.user);
    } catch (err: any) {
      setError(err.message || 'Activation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterFromApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    resetMessages();
    try {
      const res = await portalRequest('/api/portal/auth/register-from-application', {
        method: 'POST',
        body: JSON.stringify({
          reference: reference.trim(),
          phone: phone.trim(),
          email: email.trim(),
          password,
        }),
      });
      if (isParent && res.user?.role !== 'parent') {
        setError(t(lang, 'هذا الطلب مخصص لبوابة الطالب والمتربص.', 'Cette demande correspond au portail apprenant.'));
        return;
      }
      if (!isParent && res.user?.role === 'parent') {
        setError(t(lang, 'هذا الطلب مخصص لبوابة أولياء أمور الروضة.', 'Cette demande correspond au portail parents.'));
        return;
      }
      setExternalToken(res.token);
      onAuthenticated(res.user);
    } catch (err: any) {
      setError(err.message || 'Activation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    resetMessages();
    try {
      const res = await portalRequest('/api/portal/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setNotice(res.message);
    } catch (err: any) {
      setError(err.message || 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    resetMessages();
    try {
      await portalRequest('/api/portal/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), resetToken: resetToken.trim(), newPassword: password }),
      });
      setNotice(t(lang, 'تم تحديث كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.', 'Mot de passe mis à jour. Vous pouvez vous connecter.'));
      setMode('login');
      setPassword('');
    } catch (err: any) {
      setError(err.message || 'Reset failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F4F6FA]">
      {/* Brand Panel */}
      <div className={`lg:col-span-5 ${sideBg} text-white p-8 lg:p-12 flex flex-col justify-between`}>
        <div>
          <button
            type="button"
            onClick={onBackPublic}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-200 hover:text-white cursor-pointer mb-10"
          >
            <BackIcon className="w-4 h-4" />
            <span>{t(lang, 'العودة للموقع العام', 'Retour au site public')}</span>
          </button>

          <img
            src="/assets/aistudio/1798226099480_e15a4b7e.jpg"
            alt="Atheer Complex"
            className="w-14 h-14 rounded-md object-cover border border-white/20 mb-6"
            referrerPolicy="no-referrer"
          />

          <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight leading-snug">
            {isParent
              ? t(lang, 'بوابة أولياء أمور روضة أثير', 'Portail Parents — Crèche Atheer')
              : t(lang, 'بوابة الطالب والمتربص', 'Portail Élève & Stagiaire')}
          </h1>
          <p className="text-sm text-blue-100/85 mt-3 leading-relaxed">
            {isParent
              ? t(
                  lang,
                  'مساحة خاصة وآمنة لمتابعة حضور وانصراف طفلك، المخولين بالاستلام، إعلانات الروضة، ووصولات الدفع. يتم التحقق من ملكية كل سجل على مستوى الخادم.',
                  'Espace strictement privé pour suivre le pointage entrée/sortie de vos enfants liés, les personnes autorisées et les reçus.'
                )
              : t(
                  lang,
                  'اطّلع على أفواجك وجدولك الزمني، سجل الحضور والنتائج، الوصولات المالية القابلة للطباعة، والشهادات الرسمية الصادرة عن مجمع أثير.',
                  'Consultez vos cours, plannings, présences, notes, reçus imprimables et certificats officiels délivrés par Atheer.'
                )}
          </p>
        </div>

        <div className="pt-8 border-t border-white/15 mt-8 text-xs text-blue-200/85 space-y-1.5">
          <p>
            {t(
              lang,
              'حماية أمنية: لا توجد كلمات مرور افتراضية مشتركة؛ يتم التفعيل عبر رمز دعوة أحادي الاستخدام أو طلب موافق عليه.',
              'Sécurité : aucun mot de passe partagé. Activation via code unique ou demande approuvée.'
            )}
          </p>
          <p className="font-mono tabular-nums" dir="ltr">
            Tiaret · 06.74.77.96.39
          </p>
        </div>
      </div>

      {/* Form Panel */}
      <div className="lg:col-span-7 flex flex-col justify-center p-6 sm:p-12">
        <div className="max-w-md w-full mx-auto">
          <div className="flex justify-end mb-6">
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#1342C4]" />
              <span>{lang === 'ar' ? 'FR' : 'عربي'}</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 shadow-sm">
            {/* Mode Switcher */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-4 mb-6 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  resetMessages();
                }}
                className={`px-2.5 py-1.5 rounded cursor-pointer ${mode === 'login' ? 'bg-[#0B1E45] text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {t(lang, 'تسجيل الدخول', 'Connexion')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('claim');
                  resetMessages();
                }}
                className={`px-2.5 py-1.5 rounded cursor-pointer ${mode === 'claim' ? 'bg-[#0B1E45] text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {t(lang, 'تفعيل برمز الدعوة', 'Code d’activation')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('from_app');
                  resetMessages();
                }}
                className={`px-2.5 py-1.5 rounded cursor-pointer ${mode === 'from_app' ? 'bg-[#0B1E45] text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {t(lang, 'طلب مقبول', 'Demande approuvée')}
              </button>
            </div>

            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
            {notice && <SuccessBanner message={notice} onDismiss={() => setNotice(null)} />}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className={labelCls}>{t(lang, 'البريد الإلكتروني', 'E-mail')}</label>
                  <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} dir="ltr" />
                </div>
                <div>
                  <label className={labelCls}>{t(lang, 'كلمة المرور', 'Mot de passe')}</label>
                  <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} dir="ltr" />
                </div>
                <button type="submit" disabled={busy} className={accentBtn}>
                  <Lock className="w-3.5 h-3.5" />
                  <span>{busy ? t(lang, 'جاري الدخول...', 'Connexion...') : t(lang, 'دخول آمن', 'Se connecter')}</span>
                </button>
                <div className="flex items-center justify-between pt-2 text-[11px] text-slate-500">
                  <button type="button" onClick={() => { setMode('forgot'); resetMessages(); }} className="hover:text-[#1342C4] cursor-pointer">
                    {t(lang, 'نسيت كلمة المرور؟', 'Mot de passe oublié ?')}
                  </button>
                  <button type="button" onClick={() => { setMode('reset'); resetMessages(); }} className="hover:text-[#1342C4] cursor-pointer">
                    {t(lang, 'لدي رمز إعادة تعيين', 'J’ai un code')}
                  </button>
                </div>
              </form>
            )}

            {mode === 'claim' && (
              <form onSubmit={handleClaim} className="space-y-4">
                <p className="text-xs text-slate-600">
                  {t(
                    lang,
                    'أدخل البريد الإلكتروني ورمز الدعوة الذي سلّمته لك إدارة مجمع أثير واختر كلمة مرور خاصة (8 أحرف على الأقل).',
                    'Saisissez votre e-mail, le code unique remis par l’administration et choisissez un mot de passe (8 car. min.).'
                  )}
                </p>
                <div>
                  <label className={labelCls}>{t(lang, 'البريد الإلكتروني', 'E-mail')}</label>
                  <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} dir="ltr" />
                </div>
                <div>
                  <label className={labelCls}>{t(lang, 'رمز التفعيل (من الإدارة)', 'Code d’activation')}</label>
                  <input required value={setupToken} onChange={(e) => setSetupToken(e.target.value)} className={`${inputCls} font-mono`} dir="ltr" />
                </div>
                <div>
                  <label className={labelCls}>{t(lang, 'كلمة المرور الجديدة (8 أحرف فأكثر)', 'Nouveau mot de passe (min 8 car.)')}</label>
                  <input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} dir="ltr" />
                </div>
                <button type="submit" disabled={busy} className={accentBtn}>
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{busy ? t(lang, 'جاري التفعيل...', 'Activation...') : t(lang, 'تفعيل الحساب والدخول', 'Activer mon compte')}</span>
                </button>
              </form>
            )}

            {mode === 'from_app' && (
              <form onSubmit={handleRegisterFromApp} className="space-y-4">
                <p className="text-xs text-slate-600">
                  {t(
                    lang,
                    'إذا تمت الموافقة على طلبك الإلكتروني، يمكنك إنشاء كلمة مرورك باستخدام رقم المرجع ورقم الهاتف المسجلين.',
                    'Si votre demande est approuvée, créez votre mot de passe grâce à votre référence et téléphone.'
                  )}
                </p>
                <div>
                  <label className={labelCls}>{t(lang, 'رقم مرجع الطلب', 'Référence du dossier')}</label>
                  <input required value={reference} onChange={(e) => setReference(e.target.value)} placeholder="APP-TRT-2026-..." className={`${inputCls} font-mono`} dir="ltr" />
                </div>
                <div>
                  <label className={labelCls}>{t(lang, 'رقم الهاتف المطابق', 'Téléphone associé')}</label>
                  <input required value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputCls} font-mono`} dir="ltr" />
                </div>
                <div>
                  <label className={labelCls}>{t(lang, 'البريد الإلكتروني', 'E-mail')}</label>
                  <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} dir="ltr" />
                </div>
                <div>
                  <label className={labelCls}>{t(lang, 'كلمة المرور (8 أحرف فأكثر)', 'Mot de passe (min 8 car.)')}</label>
                  <input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} dir="ltr" />
                </div>
                <button type="submit" disabled={busy} className={accentBtn}>
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>{busy ? t(lang, 'جاري الإنشاء...', 'Création...') : t(lang, 'تفعيل الحساب من الطلب', 'Activer depuis le dossier')}</span>
                </button>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleForgot} className="space-y-4">
                <p className="text-xs text-slate-600">
                  {t(
                    lang,
                    'أدخل بريدك الإلكتروني لإنشاء طلب استعادة كلمة المرور. (في بيئة العرض لا يتوفر خادم SMTP؛ يمكن للإدارة تسليمك رمزاً مؤقتاً).',
                    'Saisissez votre e-mail pour générer une demande de récupération. (SMTP non configuré dans la démo ; la direction peut fournir un code unique).'
                  )}
                </p>
                <div>
                  <label className={labelCls}>{t(lang, 'البريد الإلكتروني', 'E-mail')}</label>
                  <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} dir="ltr" />
                </div>
                <button type="submit" disabled={busy} className={accentBtn}>
                  <Mail className="w-3.5 h-3.5" />
                  <span>{busy ? t(lang, 'جاري الإرسال...', 'Envoi...') : t(lang, 'طلب الاستعادة', 'Demander la récupération')}</span>
                </button>
                <button type="button" onClick={() => setMode('reset')} className="text-xs text-[#1342C4] hover:underline cursor-pointer">
                  {t(lang, 'إدخال رمز إعادة التعيين المستلم من الإدارة', 'Saisir le code reçu de l’administration')}
                </button>
              </form>
            )}

            {mode === 'reset' && (
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className={labelCls}>{t(lang, 'البريد الإلكتروني', 'E-mail')}</label>
                  <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} dir="ltr" />
                </div>
                <div>
                  <label className={labelCls}>{t(lang, 'رمز إعادة التعيين', 'Code de réinitialisation')}</label>
                  <input required value={resetToken} onChange={(e) => setResetToken(e.target.value)} className={`${inputCls} font-mono`} dir="ltr" />
                </div>
                <div>
                  <label className={labelCls}>{t(lang, 'كلمة المرور الجديدة', 'Nouveau mot de passe')}</label>
                  <input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} dir="ltr" />
                </div>
                <button type="submit" disabled={busy} className={accentBtn}>
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{busy ? t(lang, 'جاري الحفظ...', 'Mise à jour...') : t(lang, 'تحديث كلمة المرور', 'Réinitialiser')}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
