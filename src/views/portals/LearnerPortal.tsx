import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Globe,
  GraduationCap,
  LogOut,
  Printer,
  Receipt,
  User,
  Wallet,
} from 'lucide-react';
import { getExternalToken, portalRequest, setExternalToken } from '../../lib/api.ts';
import {
  CATEGORY_LABELS,
  DAY_LABELS,
  formatDzd,
  labelOf,
  LEVEL_LABELS,
  METHOD_LABELS,
  t,
  type Lang,
} from '../../lib/i18n.ts';
import {
  btnPrimary,
  btnSecondary,
  EmptyState,
  ErrorBanner,
  inputCls,
  KpiTile,
  labelCls,
  SuccessBanner,
} from '../../components/UI.tsx';
import type { PrintPayload } from '../../components/PrintSheet.tsx';
import { ExternalAuthPanel } from './ExternalAuthPanel.tsx';

interface Props {
  lang: Lang;
  onToggleLang: () => void;
  onBackPublic: () => void;
  onPrint: (payload: PrintPayload) => void;
}

const ATTENDANCE_LABELS: Record<string, { ar: string; fr: string; cls: string }> = {
  present: { ar: 'حاضر', fr: 'Présent', cls: 'text-emerald-700' },
  late: { ar: 'متأخر', fr: 'En retard', cls: 'text-amber-700' },
  absent: { ar: 'غائب', fr: 'Absent', cls: 'text-red-700' },
  excused: { ar: 'غياب مبرر', fr: 'Excusé', cls: 'text-slate-600' },
};

export const LearnerPortal: React.FC<Props> = ({ lang, onToggleLang, onBackPublic, onPrint }) => {
  const [user, setUser] = useState<any | null>(null);
  const [checking, setChecking] = useState(Boolean(getExternalToken()));
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [tab, setTab] = useState<'overview' | 'courses' | 'attendance' | 'payments' | 'certificates' | 'profile'>('overview');

  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await portalRequest('/api/portal/learner/overview');
      setData(res);
      setPhone(res.student?.phone || '');
      setAddress(res.student?.address || '');
    } catch (err: any) {
      setError(err.message || 'Failed to load portal');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!getExternalToken()) {
      setChecking(false);
      return;
    }
    portalRequest('/api/portal/auth/me')
      .then((res) => {
        if (res.user?.role === 'student' || res.user?.role === 'trainee') {
          setUser(res.user);
        } else {
          setExternalToken(null);
        }
      })
      .catch(() => setExternalToken(null))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (user) loadOverview();
  }, [user]);

  const handleLogout = () => {
    setExternalToken(null);
    setUser(null);
    setData(null);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    setSuccess(null);
    try {
      await portalRequest('/api/portal/learner/profile', {
        method: 'PATCH',
        body: JSON.stringify({ phone: phone.trim(), address: address.trim() }),
      });
      setSuccess(t(lang, 'تم تحديث بيانات الاتصال بنجاح.', 'Coordonnées mises à jour.'));
      await loadOverview();
    } catch (err: any) {
      setError(err.message || 'Update failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePrintReceipt = async (payment: any) => {
    setError(null);
    try {
      // Server-side ownership verification before displaying printable receipt
      const res = await portalRequest(`/api/portal/learner/payments/${payment.id}/receipt`);
      onPrint({
        kind: 'receipt',
        payment: res.payment,
        branchName: data?.branch ? (lang === 'ar' ? data.branch.nameAr : data.branch.nameFr) : undefined,
      });
    } catch (err: any) {
      setError(err.message || 'Receipt access denied');
    }
  };

  const handlePrintCertificate = async (cert: any) => {
    setError(null);
    try {
      // Server-side ownership verification before displaying official certificate
      const res = await portalRequest(`/api/portal/learner/certificates/${cert.id}`);
      onPrint({
        kind: 'certificate',
        certificate: {
          ...res.certificate,
          studentNameAr: cert.studentNameAr,
          studentNameFr: cert.studentNameFr,
          programTitleAr: cert.programTitleAr,
          programTitleFr: cert.programTitleFr,
        },
      });
    } catch (err: any) {
      setError(err.message || 'Certificate access denied');
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-[#0B1E45] text-white flex items-center justify-center text-sm">
        {t(lang, 'جاري التحقق من الجلسة...', 'Vérification de session...')}
      </div>
    );
  }

  if (!user) {
    return (
      <ExternalAuthPanel
        lang={lang}
        portalKind="learner"
        onToggleLang={onToggleLang}
        onBackPublic={onBackPublic}
        onAuthenticated={(u) => setUser(u)}
      />
    );
  }

  const isTrainee = user.role === 'trainee';
  const student = data?.student;
  const summary = data?.summary;

  return (
    <div className="min-h-screen bg-[#F4F6FA] flex flex-col">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/assets/aistudio/1798226099480_e15a4b7e.jpg"
            alt="Atheer"
            className="w-9 h-9 rounded-md object-cover border border-slate-200 shrink-0"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-[#0B1E45] truncate">
              {isTrainee
                ? t(lang, 'بوابة المتربص — التكوين المهني', 'Portail Stagiaire — Formation')
                : t(lang, 'بوابة الطالب والتلميذ — أثير', 'Portail Élève & Étudiant')}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {lang === 'ar' ? user.fullNameAr : user.fullNameFr}
              {student?.studentCode ? ` · ${student.studentCode}` : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[#1342C4]" />
            <span>{lang === 'ar' ? 'FR' : 'عربي'}</span>
          </button>
          <button type="button" onClick={handleLogout} className={btnSecondary}>
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t(lang, 'خروج', 'Déconnexion')}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
        {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 border-b border-slate-200 mb-6 overflow-x-auto">
          {(
            [
              { key: 'overview', icon: GraduationCap, label: t(lang, 'نظرة عامة', 'Aperçu') },
              { key: 'courses', icon: BookOpen, label: isTrainee ? t(lang, 'التكوينات والجدول', 'Formations & Planning') : t(lang, 'الدروس والجدول', 'Cours & Planning') },
              { key: 'attendance', icon: CalendarDays, label: t(lang, 'الحضور والنتائج', 'Présences & Notes') },
              { key: 'payments', icon: Wallet, label: t(lang, 'المدفوعات والوصولات', 'Paiements & Reçus') },
              { key: 'certificates', icon: Award, label: t(lang, 'الشهادات', 'Certificats') },
              { key: 'profile', icon: User, label: t(lang, 'الملف الشخصي', 'Profil') },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  tab === item.key
                    ? isTrainee
                      ? 'border-[#5B4BE0] text-[#5B4BE0]'
                      : 'border-[#1342C4] text-[#1342C4]'
                    : 'border-transparent text-slate-600 hover:text-[#0B1E45]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {loading || !data ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 bg-white border border-slate-200 rounded-md animate-pulse" />
            ))}
          </div>
        ) : !data.linked ? (
          <EmptyState
            title={t(lang, 'حسابك قيد الربط الإداري', 'Dossier en attente de liaison')}
            description={t(
              lang,
              'لم يتم ربط ملف متكون بهذا الحساب بعد. يرجى التواصل مع إدارة مجمع أثير تيارت لاستكمال الربط.',
              'Aucun dossier apprenant n’est encore relié à ce compte.'
            )}
          />
        ) : tab === 'overview' ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <KpiTile
                label={isTrainee ? t(lang, 'تكوينات نشطة', 'Formations actives') : t(lang, 'برامج مسجلة', 'Cours actifs')}
                value={summary.activeCourses}
                tone={isTrainee ? 'violet' : 'royal'}
                onClick={() => setTab('courses')}
              />
              <KpiTile
                label={t(lang, 'نسبة الحضور', 'Taux de présence')}
                value={`${summary.attendanceRate}%`}
                onClick={() => setTab('attendance')}
              />
              <KpiTile
                label={t(lang, 'إجمالي المدفوع', 'Total payé')}
                value={formatDzd(summary.totalPaidDzd, lang)}
                onClick={() => setTab('payments')}
              />
              <KpiTile
                label={t(lang, 'الرصيد المتبقي', 'Reste à payer')}
                value={formatDzd(summary.balanceDzd, lang)}
                tone={summary.balanceDzd > 0 ? 'danger' : 'default'}
                onClick={() => setTab('payments')}
              />
            </div>

            {data.enrollments.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-md p-6 text-xs text-slate-600">
                <div className="font-bold text-[#0B1E45] mb-1">
                  {t(lang, 'ملفك مقبول — بانتظار تأكيد الاشتراك في فوج', 'Dossier approuvé — inscription au groupe en attente')}
                </div>
                <p>
                  {t(
                    lang,
                    'لا توجد تسجيلات مالية أو أفواج مؤكدة حالياً. يتم إدراجك في الفوج المناسب وتأكيد الدفع عبر سكرتارية مجمع أثير.',
                    'Aucune inscription de groupe confirmée pour le moment. Contactez le secrétariat pour finaliser.'
                  )}
                </p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-md p-5">
                <h2 className="text-sm font-bold text-[#0B1E45] mb-4">
                  {t(lang, 'جدولك الحالي', 'Votre planning en cours')}
                </h2>
                <div className="divide-y divide-slate-100">
                  {data.enrollments.map((e: any) => (
                    <div key={e.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-semibold text-[#0B1E45]">
                          {lang === 'ar' ? e.programTitleAr : e.programTitleFr}
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          {lang === 'ar' ? e.groupNameAr : e.groupNameFr}
                          {e.trainerNameAr ? ` · ${lang === 'ar' ? e.trainerNameAr : e.trainerNameFr}` : ''}
                          {e.roomNameAr ? ` · ${lang === 'ar' ? e.roomNameAr : e.roomNameFr}` : ''}
                        </div>
                      </div>
                      <div className="font-mono tabular-nums text-slate-700 text-end">
                        {e.dayOfWeek ? (
                          <>
                            {labelOf(DAY_LABELS, e.dayOfWeek, lang)}
                            {e.secondaryDay ? ` + ${labelOf(DAY_LABELS, e.secondaryDay, lang)}` : ''} · {e.startTime}–{e.endTime}
                          </>
                        ) : (
                          '—'
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {data.announcements?.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-md p-5">
                <h2 className="text-sm font-bold text-[#0B1E45] mb-4">
                  {t(lang, 'الإشعارات والإعلانات', 'Annonces & notifications')}
                </h2>
                <div className="space-y-3">
                  {data.announcements.map((a: any) => (
                    <div key={a.id} className="border-b border-slate-100 last:border-0 pb-3 last:pb-0">
                      <div className="flex justify-between gap-2 text-[11px] text-slate-500 font-mono tabular-nums">
                        <span>{a.category}</span>
                        <span>{a.publishedAt}</span>
                      </div>
                      <div className="text-xs font-bold text-[#0B1E45] mt-1">
                        {lang === 'ar' ? a.titleAr : a.titleFr}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {lang === 'ar' ? a.bodyAr : a.bodyFr}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : tab === 'courses' ? (
          data.enrollments.length === 0 ? (
            <EmptyState
              title={t(lang, 'لا توجد برامج مؤكدة بعد', 'Aucun cours confirmé')}
              description={t(lang, 'تظهر هنا جميع الدورات والأفواج والمكونين والقاعات بمجرد تأكيد الإدارة.', 'Vos cours et horaires apparaîtront ici dès confirmation administrative.')}
            />
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {data.enrollments.map((e: any) => (
                <div key={e.id} className="bg-white border border-slate-200 rounded-md p-5 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] text-slate-500">{e.enrolledDate}</div>
                      <h3 className="text-base font-bold text-[#0B1E45] mt-0.5">
                        {lang === 'ar' ? e.programTitleAr : e.programTitleFr}
                      </h3>
                    </div>
                    <span className="font-mono font-bold tabular-nums text-[#1342C4]">
                      {e.completionPercent}%
                    </span>
                  </div>

                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${isTrainee ? 'bg-[#5B4BE0]' : 'bg-[#1342C4]'}`}
                      style={{ width: `${Math.min(100, e.completionPercent)}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                    <div>
                      <div className="text-slate-500">{t(lang, 'الفوج', 'Groupe')}</div>
                      <div className="font-medium mt-0.5">{lang === 'ar' ? e.groupNameAr || '—' : e.groupNameFr || '—'}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">{t(lang, 'القاعة', 'Salle')}</div>
                      <div className="font-medium mt-0.5">{lang === 'ar' ? e.roomNameAr || '—' : e.roomNameFr || '—'}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">{t(lang, 'الأستاذ / المكون', 'Formateur')}</div>
                      <div className="font-medium mt-0.5">{lang === 'ar' ? e.trainerNameAr || '—' : e.trainerNameFr || '—'}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">{t(lang, 'التوقيت', 'Horaire')}</div>
                      <div className="font-mono tabular-nums mt-0.5">
                        {e.dayOfWeek ? `${labelOf(DAY_LABELS, e.dayOfWeek, lang)} ${e.startTime}–${e.endTime}` : '—'}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === 'attendance' ? (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 font-bold text-xs text-[#0B1E45]">
                {t(lang, 'سجل الحضور والغياب', 'Historique des présences')}
              </div>
              {data.attendance.length === 0 ? (
                <div className="p-6 text-xs text-slate-500 text-center">{t(lang, 'لا توجد حصص مسجلة بعد.', 'Aucune séance enregistrée.')}</div>
              ) : (
                <table className="w-full text-xs">
                  <thead className="bg-[#F4F6FA] text-slate-600">
                    <tr>
                      <th className="text-start px-4 py-2.5">{t(lang, 'التاريخ', 'Date')}</th>
                      <th className="text-start px-4 py-2.5">{t(lang, 'الفوج', 'Groupe')}</th>
                      <th className="text-end px-4 py-2.5">{t(lang, 'الحالة', 'Statut')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.attendance.map((a: any) => {
                      const st = ATTENDANCE_LABELS[a.status] || { ar: a.status, fr: a.status, cls: 'text-slate-600' };
                      return (
                        <tr key={a.id}>
                          <td className="px-4 py-2.5 font-mono tabular-nums">{a.sessionDate}</td>
                          <td className="px-4 py-2.5">{lang === 'ar' ? a.groupNameAr : a.groupNameFr}</td>
                          <td className={`px-4 py-2.5 text-end font-semibold ${st.cls}`}>{st[lang]}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 font-bold text-xs text-[#0B1E45]">
                {t(lang, 'النتائج والتقييمات', 'Notes & évaluations')}
              </div>
              {data.exams.length === 0 ? (
                <div className="p-6 text-xs text-slate-500 text-center">{t(lang, 'لا توجد نتائج امتحانات منشورة حالياً.', 'Aucun résultat publié pour l’instant.')}</div>
              ) : (
                <table className="w-full text-xs">
                  <thead className="bg-[#F4F6FA] text-slate-600">
                    <tr>
                      <th className="text-start px-4 py-2.5">{t(lang, 'الامتحان', 'Évaluation')}</th>
                      <th className="text-start px-4 py-2.5">{t(lang, 'التاريخ', 'Date')}</th>
                      <th className="text-end px-4 py-2.5">{t(lang, 'العلامة', 'Note')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.exams.map((ex: any) => (
                      <tr key={ex.id}>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[#0B1E45]">{ex.examTitle}</div>
                          <div className="text-[11px] text-slate-500">{ex.subject}</div>
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">{ex.examDate}</td>
                        <td className="px-4 py-2.5 text-end font-mono font-bold tabular-nums text-[#1342C4]">
                          {ex.score} / {ex.maxScore}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ) : tab === 'payments' ? (
          data.payments.length === 0 ? (
            <EmptyState
              title={t(lang, 'لا توجد مدفوعات مسجلة', 'Aucun paiement enregistré')}
              description={t(lang, 'تظهر هنا جميع الدفعات والوصولات الرسمية فور تسجيلها لدى المحاسبة.', 'Vos paiements et reçus imprimables apparaîtront ici.')}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F4F6FA] text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-start px-4 py-3">{t(lang, 'رقم الوصل', 'Référence')}</th>
                    <th className="text-start px-4 py-3">{t(lang, 'البيان', 'Description')}</th>
                    <th className="text-start px-4 py-3">{t(lang, 'الطريقة', 'Mode')}</th>
                    <th className="text-start px-4 py-3">{t(lang, 'التاريخ', 'Date')}</th>
                    <th className="text-end px-4 py-3">{t(lang, 'المبلغ', 'Montant')}</th>
                    <th className="text-end px-4 py-3">{t(lang, 'الوصل', 'Reçu')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.payments.map((p: any) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono font-bold tabular-nums">{p.reference}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#0B1E45]">{p.description}</div>
                        <div className="text-[11px] text-slate-500">{labelOf(CATEGORY_LABELS, p.category, lang)}</div>
                      </td>
                      <td className="px-4 py-3">{labelOf(METHOD_LABELS, p.paymentMethod, lang)}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">{p.paidDate}</td>
                      <td className="px-4 py-3 text-end font-mono font-bold tabular-nums text-[#0B1E45]">
                        {formatDzd(p.amountDzd, lang)}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <button type="button" onClick={() => handlePrintReceipt(p)} className={btnSecondary}>
                          <Receipt className="w-3.5 h-3.5" />
                          <span>{t(lang, 'طباعة', 'Imprimer')}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : tab === 'certificates' ? (
          data.certificates.length === 0 ? (
            <EmptyState
              title={t(lang, 'لا توجد شهادات صادرة بعد', 'Aucun certificat émis')}
              description={t(lang, 'تظهر شهاداتك الرسمية القابلة للطباعة والتحميل فور اعتمادها وإصدارها من إدارة مجمع أثير.', 'Vos certificats officiels apparaîtront ici dès leur délivrance.')}
            />
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {data.certificates.map((c: any) => (
                <div key={c.id} className="bg-white border border-slate-200 rounded-md p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1 text-xs">
                    <div className="font-mono text-[11px] text-[#1342C4] font-semibold">{c.certificateCode}</div>
                    <h3 className="text-sm font-bold text-[#0B1E45]">
                      {lang === 'ar' ? c.programTitleAr : c.programTitleFr}
                    </h3>
                    <p className="text-slate-600">
                      {c.levelLabel ? `${c.levelLabel} · ` : ''}
                      {c.language.toUpperCase()} · <span className="font-mono tabular-nums">{c.issuedDate}</span>
                    </p>
                  </div>
                  <button type="button" onClick={() => handlePrintCertificate(c)} className={btnPrimary}>
                    <Printer className="w-3.5 h-3.5" />
                    <span>{t(lang, 'عرض وطباعة', 'Imprimer')}</span>
                  </button>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="bg-white border border-slate-200 rounded-md p-6 max-w-2xl">
            <div className="grid sm:grid-cols-2 gap-4 text-xs border-b border-slate-200 pb-5 mb-5">
              <div>
                <div className="text-slate-500">{t(lang, 'الاسم الكامل', 'Nom complet')}</div>
                <div className="font-bold text-[#0B1E45] mt-0.5">{student.fullNameAr} / {student.fullNameFr}</div>
              </div>
              <div>
                <div className="text-slate-500">{t(lang, 'رمز الملف', 'Matricule')}</div>
                <div className="font-mono font-bold tabular-nums mt-0.5">{student.studentCode}</div>
              </div>
              <div>
                <div className="text-slate-500">{t(lang, 'المستوى الدراسي', 'Niveau')}</div>
                <div className="mt-0.5">{labelOf(LEVEL_LABELS, student.schoolLevel, lang)}</div>
              </div>
              <div>
                <div className="text-slate-500">{t(lang, 'تاريخ التسجيل', 'Inscrit le')}</div>
                <div className="font-mono tabular-nums mt-0.5">{student.registeredAt}</div>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className={labelCls}>{t(lang, 'رقم الهاتف', 'Téléphone')}</label>
                <input required value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} dir="ltr" />
              </div>
              <div>
                <label className={labelCls}>{t(lang, 'العنوان', 'Adresse')}</label>
                <input value={address} onChange={(e) => setAddress(e.target.value)} className={inputCls} />
              </div>
              <button type="submit" disabled={savingProfile} className={btnPrimary}>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{savingProfile ? t(lang, 'جاري الحفظ...', 'Enregistrement...') : t(lang, 'حفظ التعديلات', 'Enregistrer')}</span>
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
};
