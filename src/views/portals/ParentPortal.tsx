import React, { useEffect, useState } from 'react';
import {
  Baby,
  Bell,
  Clock,
  Globe,
  LogOut,
  Phone,
  Receipt,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { getExternalToken, portalRequest, setExternalToken } from '../../lib/api.ts';
import { formatDzd, labelOf, METHOD_LABELS, t, type Lang } from '../../lib/i18n.ts';
import { btnSecondary, EmptyState, ErrorBanner } from '../../components/UI.tsx';
import type { PrintPayload } from '../../components/PrintSheet.tsx';
import { ExternalAuthPanel } from './ExternalAuthPanel.tsx';

interface Props {
  lang: Lang;
  onToggleLang: () => void;
  onBackPublic: () => void;
  onPrint: (payload: PrintPayload) => void;
}

const KG_STATUS_LABELS: Record<string, { ar: string; fr: string; cls: string }> = {
  present: { ar: 'حاضر بالروضة', fr: 'Présent', cls: 'text-emerald-700' },
  absent: { ar: 'غائب', fr: 'Absent', cls: 'text-red-700' },
  excused: { ar: 'غياب مبرر', fr: 'Excusé', cls: 'text-slate-600' },
};

export const ParentPortal: React.FC<Props> = ({ lang, onToggleLang, onBackPublic, onPrint }) => {
  const [user, setUser] = useState<any | null>(null);
  const [checking, setChecking] = useState(Boolean(getExternalToken()));
  const [children, setChildren] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await portalRequest('/api/portal/parent/overview');
      const list = res.children || [];
      setChildren(list);
      setAnnouncements(res.announcements || []);
      if (list.length > 0) {
        setSelectedChildId((prev) => (prev && list.some((c: any) => c.id === prev) ? prev : list[0].id));
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load parent portal');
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
        if (res.user?.role === 'parent') {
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
    setChildren([]);
    setSelectedChildId(null);
  };

  const handlePrintChildReceipt = async (childId: number, payment: any) => {
    setError(null);
    try {
      // Strict server-side parent->child->payment ownership verification
      const res = await portalRequest(`/api/portal/parent/children/${childId}/payments/${payment.id}/receipt`);
      onPrint({
        kind: 'receipt',
        payment: res.payment,
        branchName: t(lang, 'روضة أثير — تيارت', 'Crèche Atheer — Tiaret'),
      });
    } catch (err: any) {
      setError(err.message || 'Access denied');
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-[#0C2D48] text-white flex items-center justify-center text-sm">
        {t(lang, 'جاري التحقق من الجلسة...', 'Vérification de session...')}
      </div>
    );
  }

  if (!user) {
    return (
      <ExternalAuthPanel
        lang={lang}
        portalKind="parent"
        onToggleLang={onToggleLang}
        onBackPublic={onBackPublic}
        onAuthenticated={(u) => setUser(u)}
      />
    );
  }

  const activeChild = children.find((c) => c.id === selectedChildId) || null;

  return (
    <div className="min-h-screen bg-[#F2F7FA] flex flex-col">
      {/* Dedicated Kindergarten Parent Header */}
      <header className="no-print sticky top-0 z-30 h-16 bg-[#0C2D48] text-white px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/assets/aistudio/1798226099480_e15a4b7e.jpg"
            alt="Atheer Crèche"
            className="w-9 h-9 rounded-md object-cover border border-white/20 shrink-0"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0">
            <div className="text-sm font-extrabold truncate">
              {t(lang, 'بوابة أولياء أمور روضة أثير', 'Portail Parents — Crèche Atheer')}
            </div>
            <div className="text-[11px] text-sky-200 truncate">
              {lang === 'ar' ? user.fullNameAr : user.fullNameFr}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 rounded-md cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'FR' : 'عربي'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white text-[#0C2D48] hover:bg-sky-50 rounded-md cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t(lang, 'خروج', 'Déconnexion')}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        {/* Privacy notice */}
        <div className="flex items-center gap-2 text-xs text-[#0C2D48] bg-sky-50 border border-sky-200 rounded-md px-4 py-2.5">
          <ShieldCheck className="w-4 h-4 text-[#0284C7] shrink-0" />
          <span>
            {t(
              lang,
              'خصوصية صارمة: لا يعرض هذا الحساب إلا بيانات الأطفال المرتبطين به رسمياً من قبل إدارة روضة أثير.',
              'Confidentialité stricte : cet espace affiche uniquement les enfants officiellement liés à votre compte.'
            )}
          </span>
        </div>

        {loading ? (
          <div className="h-48 bg-white border border-slate-200 rounded-md animate-pulse" />
        ) : children.length === 0 ? (
          <EmptyState
            title={t(lang, 'لا يوجد أطفال مرتبطون بهذا الحساب بعد', 'Aucun enfant lié à ce compte')}
            description={t(
              lang,
              'يرجى مراجعة مشرفة روضة أثير لربط ملف طفلك بحساب ولي الأمر.',
              'Veuillez contacter la direction de la crèche pour lier le dossier de votre enfant.'
            )}
          />
        ) : (
          <>
            {/* Linked Child Selector */}
            {children.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {children.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedChildId(c.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md border cursor-pointer ${
                      c.id === selectedChildId
                        ? 'bg-[#0C2D48] text-white border-[#0C2D48]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-sky-400'
                    }`}
                  >
                    <Baby className="w-4 h-4" />
                    <span>{lang === 'ar' ? c.fullNameAr : c.fullNameFr}</span>
                  </button>
                ))}
              </div>
            )}

            {activeChild && (
              <div className="grid lg:grid-cols-12 gap-6">
                {/* Child Profile + Pickup Security */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                      <div>
                        <div className="font-mono text-[11px] text-[#0284C7] font-semibold">
                          {activeChild.childCode}
                        </div>
                        <h2 className="text-lg font-bold text-[#0C2D48] mt-0.5">
                          {lang === 'ar' ? activeChild.fullNameAr : activeChild.fullNameFr}
                        </h2>
                        <div className="text-xs text-slate-500 mt-0.5">{activeChild.groupName}</div>
                      </div>
                      <Baby className="w-6 h-6 text-[#0284C7] shrink-0" />
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">{t(lang, 'تاريخ الميلاد', 'Naissance')}</span>
                        <span className="font-mono tabular-nums">{activeChild.birthDate}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">{t(lang, 'الاشتراك الشهري', 'Mensualité')}</span>
                        <span className="font-mono font-bold tabular-nums">{formatDzd(activeChild.monthlyFeeDzd, lang)}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">{t(lang, 'الرصيد المتبقي', 'Reste à payer')}</span>
                        <span className={`font-mono font-bold tabular-nums ${activeChild.balanceDzd > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                          {formatDzd(activeChild.balanceDzd, lang)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">{t(lang, 'تاريخ التسجيل', 'Inscrit le')}</span>
                        <span className="font-mono tabular-nums">{activeChild.enrolledDate}</span>
                      </div>
                    </div>

                    {activeChild.medicalNotes && (
                      <div className="pt-3 border-t border-slate-100 text-xs">
                        <div className="font-semibold text-[#0C2D48] mb-1">
                          {t(lang, 'ملاحظات صحية مسجلة', 'Notes médicales')}
                        </div>
                        <p className="text-slate-600">{activeChild.medicalNotes}</p>
                      </div>
                    )}
                  </div>

                  {/* Authorized Pickup Card */}
                  <div className="bg-white border border-slate-200 rounded-md p-5 space-y-3 text-xs">
                    <div className="font-bold text-[#0C2D48] flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-[#0284C7]" />
                      <span>{t(lang, 'الأشخاص المخولون باستلام الطفل', 'Personnes autorisées')}</span>
                    </div>
                    <p className="text-slate-700 leading-relaxed bg-[#F2F7FA] border border-sky-100 rounded p-3">
                      {activeChild.authorizedPickup || activeChild.guardianName}
                    </p>
                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      <div className="text-slate-500">{t(lang, 'جهة اتصال الطوارئ', 'Contact d’urgence')}</div>
                      <div className="font-semibold text-[#0C2D48]">{activeChild.emergencyContactName || activeChild.guardianName}</div>
                      <div className="font-mono tabular-nums flex items-center gap-1.5 text-slate-700" dir="ltr">
                        <Phone className="w-3.5 h-3.5 text-[#0284C7]" />
                        <span>{activeChild.emergencyContactPhone || activeChild.guardianPhone}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Check-In / Check-Out + Payments */}
                <div className="lg:col-span-8 space-y-6">
                  <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2 font-bold text-xs text-[#0C2D48]">
                      <Clock className="w-4 h-4 text-[#0284C7]" />
                      <span>{t(lang, 'سجل الدخول والخروج اليومي', 'Pointage entrée / sortie')}</span>
                    </div>
                    {activeChild.attendanceHistory.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">
                        {t(lang, 'لا توجد سجلات حضور مسجلة بعد.', 'Aucun pointage enregistré.')}
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-[#F2F7FA] text-slate-600">
                            <tr>
                              <th className="text-start px-4 py-2.5">{t(lang, 'التاريخ', 'Date')}</th>
                              <th className="text-start px-4 py-2.5">{t(lang, 'الحالة', 'Statut')}</th>
                              <th className="text-start px-4 py-2.5">{t(lang, 'الدخول', 'Arrivée')}</th>
                              <th className="text-start px-4 py-2.5">{t(lang, 'الخروج', 'Départ')}</th>
                              <th className="text-start px-4 py-2.5">{t(lang, 'المستلم', 'Récupéré par')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {activeChild.attendanceHistory.map((a: any) => {
                              const st = KG_STATUS_LABELS[a.status] || { ar: a.status, fr: a.status, cls: 'text-slate-600' };
                              return (
                                <tr key={a.id}>
                                  <td className="px-4 py-2.5 font-mono tabular-nums">{a.attendanceDate}</td>
                                  <td className={`px-4 py-2.5 font-semibold ${st.cls}`}>{st[lang]}</td>
                                  <td className="px-4 py-2.5 font-mono tabular-nums">{a.checkInTime || '—'}</td>
                                  <td className="px-4 py-2.5 font-mono tabular-nums">{a.checkOutTime || '—'}</td>
                                  <td className="px-4 py-2.5">{a.pickedUpBy || '—'}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Kindergarten Payments & Verified Receipts */}
                  <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2 font-bold text-xs text-[#0C2D48]">
                      <Receipt className="w-4 h-4 text-[#0284C7]" />
                      <span>{t(lang, 'سجل الدفعات والوصولات', 'Paiements & reçus crèche')}</span>
                    </div>
                    {activeChild.payments.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">
                        {t(lang, 'لا توجد مدفوعات مسجلة لهذا الطفل.', 'Aucun paiement enregistré.')}
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-[#F2F7FA] text-slate-600">
                            <tr>
                              <th className="text-start px-4 py-2.5">{t(lang, 'المرجع', 'Référence')}</th>
                              <th className="text-start px-4 py-2.5">{t(lang, 'البيان', 'Description')}</th>
                              <th className="text-start px-4 py-2.5">{t(lang, 'التاريخ', 'Date')}</th>
                              <th className="text-end px-4 py-2.5">{t(lang, 'المبلغ', 'Montant')}</th>
                              <th className="text-end px-4 py-2.5">{t(lang, 'الوصل', 'Reçu')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {activeChild.payments.map((p: any) => (
                              <tr key={p.id}>
                                <td className="px-4 py-2.5 font-mono font-bold tabular-nums">{p.reference}</td>
                                <td className="px-4 py-2.5">
                                  <div>{p.description}</div>
                                  <div className="text-[11px] text-slate-500">{labelOf(METHOD_LABELS, p.paymentMethod, lang)}</div>
                                </td>
                                <td className="px-4 py-2.5 font-mono tabular-nums">{p.paidDate}</td>
                                <td className="px-4 py-2.5 text-end font-mono font-bold tabular-nums">{formatDzd(p.amountDzd, lang)}</td>
                                <td className="px-4 py-2.5 text-end">
                                  <button type="button" onClick={() => handlePrintChildReceipt(activeChild.id, p)} className={btnSecondary}>
                                    <Receipt className="w-3.5 h-3.5" />
                                    <span>{t(lang, 'طباعة', 'Imprimer')}</span>
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* Kindergarten Announcements */}
        {announcements.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-md p-5">
            <div className="font-bold text-xs text-[#0C2D48] flex items-center gap-2 mb-4">
              <Bell className="w-4 h-4 text-[#0284C7]" />
              <span>{t(lang, 'إعلانات وملاحظات روضة أثير', 'Annonces de la crèche')}</span>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              {announcements.map((a: any) => (
                <div key={a.id} className="bg-[#F2F7FA] border border-sky-100 rounded-md p-4">
                  <div className="text-[11px] font-mono tabular-nums text-slate-500 mb-1">{a.publishedAt}</div>
                  <div className="text-xs font-bold text-[#0C2D48]">{lang === 'ar' ? a.titleAr : a.titleFr}</div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{lang === 'ar' ? a.bodyAr : a.bodyFr}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
