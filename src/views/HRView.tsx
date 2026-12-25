import React, { useEffect, useState } from 'react';
import { UserPlus, Printer, Check, X } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { formatDzd, t, type Lang } from '../lib/i18n.ts';
import { canManageHR } from '../shared/rbac.ts';
import {
  ErrorBanner,
  Modal,
  SectionHeader,
  SuccessBanner,
  TableSkeleton,
  btnPrimary,
  btnSecondary,
  inputCls,
  labelCls,
} from '../components/UI.tsx';
import type { PrintPayload } from '../components/PrintSheet.tsx';

interface Props {
  lang: Lang;
  role: string;
  branchFilter: string;
  branches: any[];
  onPrint: (payload: PrintPayload) => void;
}

export const HRView: React.FC<Props> = ({ lang, role, branchFilter, branches, onPrint }) => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const activeBranches = branches.filter((b) => b.status === 'active');
  const [form, setForm] = useState({
    branchId: activeBranches[0]?.id ?? 1,
    fullNameAr: '',
    fullNameFr: '',
    department: 'training',
    positionAr: '',
    positionFr: '',
    isTeacher: true,
    contractType: 'permanent',
    compensationType: 'monthly',
    baseSalaryDzd: '55000',
    phone: '',
    email: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/api/hr?branchId=${branchFilter}`);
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/hr/employees', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          branchId: Number(form.branchId),
          baseSalaryDzd: Number(form.baseSalaryDzd),
        }),
      });
      setShowCreate(false);
      setSuccess(t(lang, 'تمت إضافة الموظف / الأستاذ بنجاح', 'Employé / enseignant ajouté'));
      setForm({ ...form, fullNameAr: '', fullNameFr: '', positionAr: '', positionFr: '', phone: '', email: '' });
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleLeave = async (id: number, status: 'approved' | 'rejected') => {
    setError(null);
    try {
      await apiRequest(`/api/hr/leaves/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setSuccess(t(lang, 'تم تحديث قرار الإجازة', 'Demande de congé traitée'));
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const editable = canManageHR(role);

  return (
    <div className="animate-atheer-in">
      <SectionHeader
        title={t(lang, 'الموارد البشرية والأساتذة', 'Ressources humaines & Enseignants')}
        subtitle={t(lang, 'ملفات الموظفين، الأساتذة والمكونين، العقود، التعويضات، الحضور وطلبات الإجازات', 'Personnel, enseignants, contrats, rémunérations, présences et congés')}
        actions={
          <>
            {data && (
              <button
                type="button"
                onClick={() =>
                  onPrint({
                    kind: 'report',
                    title: t(lang, 'تقرير الموارد البشرية — مجمع أثير', 'Rapport RH — Complexe Atheer'),
                    generatedAt: new Date().toISOString().slice(0, 10),
                    rows: data.employees.map((e: any) => ({
                      label: `${e.employeeCode} · ${lang === 'ar' ? e.fullNameAr : e.fullNameFr} (${lang === 'ar' ? e.positionAr : e.positionFr})`,
                      value: formatDzd(e.baseSalaryDzd, lang),
                    })),
                  })
                }
                className={btnSecondary}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t(lang, 'تقرير الموظفين', 'Imprimer RH')}</span>
              </button>
            )}
            {editable && (
              <button type="button" onClick={() => setShowCreate(true)} className={btnPrimary}>
                <UserPlus className="w-3.5 h-3.5" />
                <span>{t(lang, 'إضافة موظف / أستاذ', 'Nouvel employé')}</span>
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
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-3 px-4 text-start">{t(lang, 'الرمز / الاسم', 'Code / Nom')}</th>
                    <th className="py-3 px-4 text-start">{t(lang, 'المنصب / القسم', 'Poste / Département')}</th>
                    <th className="py-3 px-4 text-start">{t(lang, 'العقد', 'Contrat')}</th>
                    <th className="py-3 px-4 text-start">{t(lang, 'الهاتف', 'Téléphone')}</th>
                    <th className="py-3 px-4 text-end">{t(lang, 'الراتب / التقدير', 'Base / Estimé')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.employees.map((em: any) => (
                    <tr key={em.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                      <td className="py-3 px-4 flex items-center gap-3">
                        {em.photoUrl ? (
                          <img src={em.photoUrl} alt={em.fullNameFr} className="w-9 h-9 rounded object-cover border border-slate-200 shrink-0" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="w-9 h-9 rounded bg-[#EBF1FE] text-[#1342C4] flex items-center justify-center font-bold text-xs shrink-0">
                            {(em.fullNameFr || 'A').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-[#0B1E45]">{lang === 'ar' ? em.fullNameAr : em.fullNameFr}</div>
                          <div className="text-[11px] font-mono text-slate-500">{em.employeeCode}</div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800">{lang === 'ar' ? em.positionAr : em.positionFr}</div>
                        <div className="text-[11px] text-slate-500">{em.department}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{em.contractType} · {em.compensationType}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700" dir="ltr">{em.phone}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-end font-semibold text-[#0B1E45]">{formatDzd(em.baseSalaryDzd, lang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-bold text-[#0B1E45]">
              {t(lang, 'طلبات الإجازات والعطل', 'Demandes de congés')}
            </div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2.5 px-4 text-start">{t(lang, 'الموظف', 'Employé')}</th>
                  <th className="py-2.5 px-4 text-start">{t(lang, 'الفترة', 'Période')}</th>
                  <th className="py-2.5 px-4 text-start">{t(lang, 'السبب', 'Motif')}</th>
                  <th className="py-2.5 px-4 text-end">{t(lang, 'القرار', 'Statut')}</th>
                </tr>
              </thead>
              <tbody>
                {data.leaves.map((lv: any) => (
                  <tr key={lv.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-2.5 px-4 font-semibold">{lang === 'ar' ? lv.employeeNameAr : lv.employeeNameFr}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">{lv.startDate} → {lv.endDate} ({lv.daysCount}d)</td>
                    <td className="py-2.5 px-4 text-slate-600">{lv.reason || '—'}</td>
                    <td className="py-2.5 px-4 text-end">
                      {lv.status === 'pending' && editable ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button type="button" onClick={() => handleLeave(lv.id, 'approved')} className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer" title="Approve">
                            <Check className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => handleLeave(lv.id, 'rejected')} className="p-1 text-red-700 hover:bg-red-50 rounded cursor-pointer" title="Reject">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="font-semibold text-slate-600">
                          {lv.status === 'approved' ? t(lang, 'مقبول', 'Approuvé') : lv.status === 'rejected' ? t(lang, 'مرفوض', 'Refusé') : t(lang, 'قيد المراجعة', 'En attente')}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title={t(lang, 'إضافة موظف أو أستاذ', 'Ajouter un employé / enseignant')}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'الاسم (عربي) *', 'Nom (Arabe) *')}</label>
              <input required value={form.fullNameAr} onChange={(e) => setForm({ ...form, fullNameAr: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الاسم (فرنسي) *', 'Nom (Français) *')}</label>
              <input required value={form.fullNameFr} onChange={(e) => setForm({ ...form, fullNameFr: e.target.value })} className={inputCls} dir="ltr" />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'المنصب (عربي) *', 'Poste (Arabe) *')}</label>
              <input required value={form.positionAr} onChange={(e) => setForm({ ...form, positionAr: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'المنصب (فرنسي) *', 'Poste (Français) *')}</label>
              <input required value={form.positionFr} onChange={(e) => setForm({ ...form, positionFr: e.target.value })} className={inputCls} dir="ltr" />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الهاتف *', 'Téléphone *')}</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} dir="ltr" />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الراتب / التقدير (دج)', 'Rémunération (DZD)')}</label>
              <input type="number" min="0" required value={form.baseSalaryDzd} onChange={(e) => setForm({ ...form, baseSalaryDzd: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setShowCreate(false)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
            <button type="submit" className={btnPrimary}>{t(lang, 'حفظ الموظف', 'Enregistrer')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
