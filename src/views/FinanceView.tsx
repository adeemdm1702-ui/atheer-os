import React, { useEffect, useState } from 'react';
import { Receipt, RotateCcw, Plus, Wallet, Lock } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { CATEGORY_LABELS, formatDzd, labelOf, METHOD_LABELS, t, type Lang } from '../lib/i18n.ts';
import { canMutateFinance, canReverseFinance } from '../shared/rbac.ts';
import {
  ErrorBanner,
  KpiTile,
  Modal,
  SectionHeader,
  SuccessBanner,
  TableSkeleton,
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputCls,
  labelCls,
} from '../components/UI.tsx';
import type { PrintPayload } from '../components/PrintSheet.tsx';

interface PaymentPrefill {
  studentId?: number;
  childId?: number;
  enrollmentId?: number;
  payerName: string;
  amountDzd: number;
  category: string;
  description: string;
}

interface Props {
  lang: Lang;
  role: string;
  branchFilter: string;
  branches: any[];
  prefill?: PaymentPrefill | null;
  onClearPrefill?: () => void;
  openPaymentSignal?: number;
  onPrint: (payload: PrintPayload) => void;
}

export const FinanceView: React.FC<Props> = ({
  lang,
  role,
  branchFilter,
  branches,
  prefill,
  onClearPrefill,
  openPaymentSignal,
  onPrint,
}) => {
  const [tab, setTab] = useState<'payments' | 'outstanding' | 'expenses' | 'cash'>('payments');
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const activeBranches = branches.filter((b) => b.status === 'active');

  const [payModal, setPayModal] = useState(false);
  const [payForm, setPayForm] = useState({
    branchId: activeBranches[0]?.id ?? 1,
    studentId: null as number | null,
    childId: null as number | null,
    enrollmentId: null as number | null,
    payerName: '',
    category: 'training',
    amountDzd: '',
    paymentMethod: 'cash',
    description: '',
    idempotencyKey: '',
  });

  const [expModal, setExpModal] = useState(false);
  const [expForm, setExpForm] = useState({
    branchId: activeBranches[0]?.id ?? 1,
    category: 'supplies',
    vendor: '',
    amountDzd: '',
    paymentMethod: 'cash',
    description: '',
    expenseDate: new Date().toISOString().slice(0, 10),
  });

  const [revModal, setRevModal] = useState<any | null>(null);
  const [revReason, setRevReason] = useState('');

  const [closeSessionModal, setCloseSessionModal] = useState<any | null>(null);
  const [actualClosing, setActualClosing] = useState('');
  const [openBalance, setOpenBalance] = useState('25000');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest(`/api/finance?branchId=${branchFilter}`);
      setData(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [branchFilter]);

  useEffect(() => {
    if (prefill) {
      setPayForm({
        branchId: activeBranches[0]?.id ?? 1,
        studentId: prefill.studentId ?? null,
        childId: prefill.childId ?? null,
        enrollmentId: prefill.enrollmentId ?? null,
        payerName: prefill.payerName,
        category: prefill.category,
        amountDzd: String(prefill.amountDzd),
        paymentMethod: 'cash',
        description: prefill.description,
        idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
      setPayModal(true);
      onClearPrefill?.();
    }
  }, [prefill]);

  useEffect(() => {
    if (openPaymentSignal && openPaymentSignal > 0) {
      setPayForm((prev) => ({
        ...prev,
        idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      }));
      setPayModal(true);
    }
  }, [openPaymentSignal]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiRequest('/api/finance/payments', {
        method: 'POST',
        body: JSON.stringify({
          ...payForm,
          branchId: Number(payForm.branchId),
          amountDzd: Number(payForm.amountDzd),
          idempotencyKey: payForm.idempotencyKey || `idem-${Date.now()}`,
        }),
      });
      setPayModal(false);
      setSuccess(t(lang, `تم تسجيل الدفعة وإصدار المرجع: ${res.payment.reference}`, `Paiement validé : ${res.payment.reference}`));
      setPayForm({
        branchId: activeBranches[0]?.id ?? 1,
        studentId: null,
        childId: null,
        enrollmentId: null,
        payerName: '',
        category: 'training',
        amountDzd: '',
        paymentMethod: 'cash',
        description: '',
        idempotencyKey: '',
      });
      await load();
      onPrint({ kind: 'receipt', payment: res.payment });
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revModal) return;
    setError(null);
    try {
      const res = await apiRequest(`/api/finance/payments/${revModal.id}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reason: revReason }),
      });
      setRevModal(null);
      setRevReason('');
      setSuccess(t(lang, `تم عكس القيد المالي بأمان (${res.reversal.reference}) دون حذف السجل الأصلي`, `Contre-passation enregistrée (${res.reversal.reference})`));
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/finance/expenses', {
        method: 'POST',
        body: JSON.stringify({
          ...expForm,
          branchId: Number(expForm.branchId),
          amountDzd: Number(expForm.amountDzd),
        }),
      });
      setExpModal(false);
      setExpForm({ ...expForm, vendor: '', amountDzd: '', description: '' });
      setSuccess(t(lang, 'تم اعتماد وتسجيل المصروف', 'Dépense enregistrée'));
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleOpenCash = async () => {
    setError(null);
    try {
      await apiRequest('/api/finance/cash-sessions', {
        method: 'POST',
        body: JSON.stringify({
          branchId: activeBranches[0]?.id ?? 1,
          openingBalanceDzd: Number(openBalance) || 0,
        }),
      });
      setSuccess(t(lang, 'تم فتح جلسة صندوق جديدة', 'Nouvelle session de caisse ouverte'));
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCloseCash = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closeSessionModal) return;
    setError(null);
    try {
      await apiRequest(`/api/finance/cash-sessions/${closeSessionModal.id}/close`, {
        method: 'POST',
        body: JSON.stringify({ actualClosingDzd: Number(actualClosing) }),
      });
      setCloseSessionModal(null);
      setActualClosing('');
      setSuccess(t(lang, 'تم إغلاق الصندوق اليومي وتوثيق الرصيد', 'Caisse journalière clôturée'));
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="animate-atheer-in">
      <SectionHeader
        title={t(lang, 'الإدارة المالية والصندوق (دج)', 'Gestion financière & Caisse (DZD)')}
        subtitle={t(
          lang,
          'مراجع فريدة، منع التكرار، حظر الحذف الصامت، قيود عكسية موثقة، وإغلاق الصندوق اليومي',
          'Références uniques, anti-doublon, grand livre immuable, contre-passation et clôture de caisse'
        )}
        actions={
          <>
            {canReverseFinance(role) && (
              <button type="button" onClick={() => setExpModal(true)} className={btnSecondary}>
                <Plus className="w-3.5 h-3.5" />
                <span>{t(lang, 'تسجيل مصروف', 'Nouvelle dépense')}</span>
              </button>
            )}
            {canMutateFinance(role) && (
              <button
                type="button"
                onClick={() => {
                  setPayForm((p) => ({ ...p, idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` }));
                  setPayModal(true);
                }}
                className={btnPrimary}
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>{t(lang, 'تحصيل دفعة جديدة', 'Nouveau paiement')}</span>
              </button>
            )}
          </>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {loading || !data ? (
        <TableSkeleton rows={6} />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiTile label={t(lang, 'إجمالي الإيرادات الموثقة', 'Revenus vérifiés')} value={formatDzd(data.summary.revenueDzd, lang)} tone="royal" />
            <KpiTile label={t(lang, 'إجمالي المصاريف المعتمدة', 'Dépenses approuvées')} value={formatDzd(data.summary.expensesDzd, lang)} />
            <KpiTile label={t(lang, 'صافي الرصيد التشغيلي', 'Solde net')} value={formatDzd(data.summary.netDzd, lang)} tone="violet" />
            <KpiTile label={t(lang, 'الأرصدة المتبقية قيد التحصيل', 'Restes à recouvrer')} value={formatDzd(data.summary.outstandingDzd, lang)} tone={data.summary.outstandingDzd > 0 ? 'danger' : 'default'} />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md border border-slate-200 w-fit">
            {[
              { k: 'payments', ar: 'الدفعات والإيصالات', fr: 'Paiements & Reçus' },
              { k: 'outstanding', ar: 'الأرصدة المستحقة', fr: 'Impayés' },
              { k: 'expenses', ar: 'المصاريف', fr: 'Dépenses' },
              { k: 'cash', ar: 'جلسات الصندوق', fr: 'Caisses' },
            ].map((tb) => (
              <button
                key={tb.k}
                type="button"
                onClick={() => setTab(tb.k as any)}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  tab === tb.k ? 'bg-white text-[#0B1E45] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'ar' ? tb.ar : tb.fr}
              </button>
            ))}
          </div>

          {tab === 'payments' && (
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-3 px-4 text-start">{t(lang, 'المرجع', 'Référence')}</th>
                      <th className="py-3 px-4 text-start">{t(lang, 'الدافع / البيان', 'Payeur / Objet')}</th>
                      <th className="py-3 px-4 text-start">{t(lang, 'التاريخ / الطريقة', 'Date / Mode')}</th>
                      <th className="py-3 px-4 text-start">{t(lang, 'الموظف', 'Auteur')}</th>
                      <th className="py-3 px-4 text-end">{t(lang, 'المبلغ', 'Montant')}</th>
                      <th className="py-3 px-4 text-end">{t(lang, 'إجراءات', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payments.map((p: any) => (
                      <tr key={p.id} className={`border-b border-slate-100 last:border-0 ${p.status === 'reversed' ? 'bg-red-50/40' : 'hover:bg-slate-50/70'}`}>
                        <td className="py-2.5 px-4 font-mono tabular-nums font-medium">
                          {p.reference}
                          <div className="text-[10px] text-slate-500">
                            {p.status === 'verified' ? t(lang, 'موثق', 'Vérifié') : p.status === 'reversed' ? t(lang, 'معكوس', 'Annulé') : t(lang, 'قيد عكسي', 'Contre-passation')}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-[#0B1E45]">{p.payerName}</div>
                          <div className="text-[11px] text-slate-500 truncate max-w-xs">{p.description}</div>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">
                          <div className="font-mono tabular-nums">{p.paidDate}</div>
                          <div className="text-[11px] text-slate-500">{labelOf(METHOD_LABELS, p.paymentMethod, lang)}</div>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{p.authorName}</td>
                        <td className={`py-2.5 px-4 font-mono tabular-nums font-bold text-end ${p.amountDzd < 0 ? 'text-red-700' : p.status === 'reversed' ? 'line-through text-slate-400' : 'text-[#0B1E45]'}`}>
                          {formatDzd(p.amountDzd, lang)}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => onPrint({ kind: 'receipt', payment: p })}
                              className="text-[#1342C4] font-semibold hover:underline cursor-pointer"
                            >
                              {t(lang, 'إيصال', 'Reçu')}
                            </button>
                            {canReverseFinance(role) && p.status === 'verified' && (
                              <button
                                type="button"
                                onClick={() => setRevModal(p)}
                                className="text-red-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                                title={t(lang, 'عكس القيد (بدون حذف)', 'Contre-passer')}
                              >
                                <RotateCcw className="w-3 h-3" />
                                {t(lang, 'عكس', 'Inverser')}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'outstanding' && (
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-3 px-4 text-start">{t(lang, 'المتكون / الطفل', 'Apprenant / Enfant')}</th>
                    <th className="py-3 px-4 text-start">{t(lang, 'البرنامج / النشاط', 'Programme')}</th>
                    <th className="py-3 px-4 text-end">{t(lang, 'الرصيد المتبقي', 'Reste à payer')}</th>
                    <th className="py-3 px-4 text-end">{t(lang, 'إجراء', 'Action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.outstandingEnrollments.map((en: any) => (
                    <tr key={`en-${en.id}`} className="border-b border-slate-100 last:border-0">
                      <td className="py-3 px-4 font-semibold text-[#0B1E45]">
                        {lang === 'ar' ? en.studentNameAr : en.studentNameFr}
                        <span className="text-[11px] font-mono text-slate-500 ms-2">{en.studentCode}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{lang === 'ar' ? en.programTitleAr : en.programTitleFr}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-end font-bold text-red-700">{formatDzd(en.balanceDzd, lang)}</td>
                      <td className="py-3 px-4 text-end">
                        {canMutateFinance(role) && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayForm({
                                branchId: en.branchId,
                                studentId: en.studentId,
                                childId: null,
                                enrollmentId: en.id,
                                payerName: en.studentNameAr,
                                category: 'training',
                                amountDzd: String(en.balanceDzd),
                                paymentMethod: 'cash',
                                description: en.programTitleAr,
                                idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                              });
                              setPayModal(true);
                            }}
                            className="text-[#1342C4] font-semibold hover:underline cursor-pointer"
                          >
                            {t(lang, 'تحصيل الآن', 'Encaisser')}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {data.outstandingChildren.map((c: any) => (
                    <tr key={`kg-${c.id}`} className="border-b border-slate-100 last:border-0">
                      <td className="py-3 px-4 font-semibold text-[#0B1E45]">
                        {lang === 'ar' ? c.fullNameAr : c.fullNameFr}
                        <span className="text-[11px] font-mono text-slate-500 ms-2">{c.childCode}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{t(lang, 'روضة أثير', 'Crèche Atheer')} · {c.groupName}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-end font-bold text-red-700">{formatDzd(c.balanceDzd, lang)}</td>
                      <td className="py-3 px-4 text-end">
                        {canMutateFinance(role) && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayForm({
                                branchId: c.branchId,
                                studentId: null,
                                childId: c.id,
                                enrollmentId: null,
                                payerName: c.guardianName,
                                category: 'kindergarten',
                                amountDzd: String(c.balanceDzd),
                                paymentMethod: 'cash',
                                description: `اشتراك روضة أثير — ${c.fullNameAr}`,
                                idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                              });
                              setPayModal(true);
                            }}
                            className="text-[#1342C4] font-semibold hover:underline cursor-pointer"
                          >
                            {t(lang, 'تحصيل الآن', 'Encaisser')}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'expenses' && (
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-3 px-4 text-start">{t(lang, 'المرجع', 'Référence')}</th>
                    <th className="py-3 px-4 text-start">{t(lang, 'المورد / البيان', 'Fournisseur / Objet')}</th>
                    <th className="py-3 px-4 text-start">{t(lang, 'الفئة', 'Catégorie')}</th>
                    <th className="py-3 px-4 text-start">{t(lang, 'التاريخ', 'Date')}</th>
                    <th className="py-3 px-4 text-end">{t(lang, 'المبلغ', 'Montant')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.expenses.map((ex: any) => (
                    <tr key={ex.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">{ex.reference}</td>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-[#0B1E45]">{ex.vendor}</div>
                        <div className="text-[11px] text-slate-500">{ex.description}</div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{labelOf(CATEGORY_LABELS, ex.category, lang)}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">{ex.expenseDate}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-end text-[#0B1E45]">{formatDzd(ex.amountDzd, lang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'cash' && (
            <div className="space-y-4">
              {canReverseFinance(role) && (
                <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-wrap items-end gap-3">
                  <div>
                    <label className={labelCls}>{t(lang, 'الرصيد الافتتاحي لفتح صندوق جديد (دج)', 'Fond de caisse initial (DZD)')}</label>
                    <input type="number" min="0" value={openBalance} onChange={(e) => setOpenBalance(e.target.value)} className={`${inputCls} w-52`} />
                  </div>
                  <button type="button" onClick={handleOpenCash} className={btnPrimary}>
                    <Wallet className="w-3.5 h-3.5" />
                    <span>{t(lang, 'فتح جلسة صندوق', 'Ouvrir caisse')}</span>
                  </button>
                </div>
              )}
              <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-3 px-4 text-start">{t(lang, 'المرجع', 'Référence')}</th>
                      <th className="py-3 px-4 text-start">{t(lang, 'التاريخ', 'Date')}</th>
                      <th className="py-3 px-4 text-end">{t(lang, 'الافتتاحي', 'Ouverture')}</th>
                      <th className="py-3 px-4 text-end">{t(lang, 'المتوقع', 'Attendu')}</th>
                      <th className="py-3 px-4 text-end">{t(lang, 'الفعلي', 'Réel')}</th>
                      <th className="py-3 px-4 text-end">{t(lang, 'الحالة / إجراء', 'Statut')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.cashSessions.map((cs: any) => (
                      <tr key={cs.id} className="border-b border-slate-100 last:border-0">
                        <td className="py-3 px-4 font-mono tabular-nums font-semibold">{cs.reference}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-500">{cs.sessionDate}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-end">{formatDzd(cs.openingBalanceDzd, lang)}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-end font-semibold text-[#1342C4]">{formatDzd(cs.expectedClosingDzd, lang)}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-end">{cs.actualClosingDzd !== null ? formatDzd(cs.actualClosingDzd, lang) : '—'}</td>
                        <td className="py-3 px-4 text-end">
                          {cs.status === 'open' && canReverseFinance(role) ? (
                            <button
                              type="button"
                              onClick={() => { setCloseSessionModal(cs); setActualClosing(String(cs.expectedClosingDzd)); }}
                              className="text-[#0B1E45] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Lock className="w-3 h-3" />
                              {t(lang, 'إغلاق الصندوق', 'Clôturer')}
                            </button>
                          ) : (
                            <span className="text-slate-500">{cs.status === 'open' ? t(lang, 'مفتوح', 'Ouverte') : t(lang, 'مغلق', 'Clôturée')}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Record Payment Modal */}
      <Modal
        open={payModal}
        onClose={() => setPayModal(false)}
        title={t(lang, 'تسجيل دفعة مالية جديدة', 'Encaisser un paiement')}
        subtitle={t(lang, 'يتم توليد مرجع فريد ومنع الدفعات المكررة وإعادة احتساب الرصيد تلقائياً', 'Référence unique, protection anti-doublon et recalcul automatique du solde')}
        size="md"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className={labelCls}>{t(lang, 'اسم الدافع / المتكون *', 'Nom du payeur *')}</label>
            <input required value={payForm.payerName} onChange={(e) => setPayForm({ ...payForm, payerName: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'المبلغ (دج) *', 'Montant (DZD) *')}</label>
              <input type="number" min="1" required value={payForm.amountDzd} onChange={(e) => setPayForm({ ...payForm, amountDzd: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'طريقة الدفع', 'Mode')}</label>
              <select value={payForm.paymentMethod} onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })} className={inputCls}>
                {Object.entries(METHOD_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v[lang]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'النشاط', 'Activité')}</label>
              <select value={payForm.category} onChange={(e) => setPayForm({ ...payForm, category: e.target.value })} className={inputCls}>
                {['education', 'training', 'languages', 'kindergarten', 'registration', 'other'].map((k) => (
                  <option key={k} value={k}>{labelOf(CATEGORY_LABELS, k, lang)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الفرع', 'Agence')}</label>
              <select value={payForm.branchId} onChange={(e) => setPayForm({ ...payForm, branchId: Number(e.target.value) })} className={inputCls}>
                {activeBranches.map((b) => (
                  <option key={b.id} value={b.id}>{lang === 'ar' ? b.nameAr : b.nameFr}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'البيان *', 'Description *')}</label>
            <input required value={payForm.description} onChange={(e) => setPayForm({ ...payForm, description: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setPayModal(false)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
            <button type="submit" className={btnPrimary}>{t(lang, 'تأكيد وإصدار الوصل', 'Valider & imprimer reçu')}</button>
          </div>
        </form>
      </Modal>

      {/* Reversal Modal */}
      <Modal
        open={Boolean(revModal)}
        onClose={() => setRevModal(null)}
        title={t(lang, 'عكس قيد مالي (دون حذف)', 'Contre-passation comptable')}
        subtitle={revModal ? `${revModal.reference} — ${formatDzd(revModal.amountDzd, lang)}` : ''}
        size="md"
      >
        <form onSubmit={handleReverse} className="space-y-4">
          <p className="text-xs text-slate-600">
            {t(
              lang,
              'وفق القواعد المالية الصارمة لمنظومة أثير، لا يتم حذف أي عملية مالية نهائياً. سيتم إنشاء قيد عكسي موثق وإعادة احتساب رصيد الطالب تلقائياً.',
              'Aucune écriture financière n’est supprimée. Une écriture inverse est créée et les soldes sont recalculés.'
            )}
          </p>
          <div>
            <label className={labelCls}>{t(lang, 'سبب العكس / التصحيح *', 'Motif de contre-passation *')}</label>
            <input required minLength={4} value={revReason} onChange={(e) => setRevReason(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setRevModal(null)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
            <button type="submit" className={btnDanger}>{t(lang, 'تنفيذ العكس المحاسبي', 'Confirmer contre-passation')}</button>
          </div>
        </form>
      </Modal>

      {/* Expense Modal */}
      <Modal open={expModal} onClose={() => setExpModal(false)} title={t(lang, 'تسجيل مصروف تشغيلي', 'Enregistrer une dépense')} size="md">
        <form onSubmit={handleCreateExpense} className="space-y-4">
          <div>
            <label className={labelCls}>{t(lang, 'المورد / المستفيد *', 'Fournisseur / Bénéficiaire *')}</label>
            <input required value={expForm.vendor} onChange={(e) => setExpForm({ ...expForm, vendor: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'المبلغ (دج) *', 'Montant (DZD) *')}</label>
              <input type="number" min="1" required value={expForm.amountDzd} onChange={(e) => setExpForm({ ...expForm, amountDzd: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الفئة', 'Catégorie')}</label>
              <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className={inputCls}>
                {['salaries', 'teacher_comp', 'rent', 'utilities', 'supplies', 'marketing', 'maintenance', 'other'].map((c) => (
                  <option key={c} value={c}>{labelOf(CATEGORY_LABELS, c, lang)}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'التفاصيل *', 'Description *')}</label>
            <input required value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setExpModal(false)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
            <button type="submit" className={btnPrimary}>{t(lang, 'حفظ المصروف', 'Enregistrer')}</button>
          </div>
        </form>
      </Modal>

      {/* Close Cash Session Modal */}
      <Modal open={Boolean(closeSessionModal)} onClose={() => setCloseSessionModal(null)} title={t(lang, 'إغلاق الصندوق اليومي', 'Clôture de caisse')} size="md">
        <form onSubmit={handleCloseCash} className="space-y-4">
          <div className="p-3 bg-[#F4F6FA] border border-slate-200 rounded text-xs flex justify-between">
            <span>{t(lang, 'الرصيد النظري المتوقع:', 'Solde attendu :')}</span>
            <span className="font-mono font-bold tabular-nums">{formatDzd(closeSessionModal?.expectedClosingDzd ?? 0, lang)}</span>
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'المبلغ الفعلي في الصندوق (دج) *', 'Montant réel compté (DZD) *')}</label>
            <input type="number" min="0" required value={actualClosing} onChange={(e) => setActualClosing(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setCloseSessionModal(null)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
            <button type="submit" className={btnPrimary}>{t(lang, 'اعتماد الإغلاق', 'Clôturer')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
