import React, { useEffect, useState } from 'react';
import { Baby, ShieldCheck, LogIn, LogOut, Receipt } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { formatDzd, t, type Lang } from '../lib/i18n.ts';
import {
  ErrorBanner,
  KpiTile,
  Modal,
  SectionHeader,
  SuccessBanner,
  TableSkeleton,
  btnPrimary,
  btnSecondary,
  inputCls,
  labelCls,
} from '../components/UI.tsx';

interface Props {
  lang: Lang;
  role: string;
  branchFilter: string;
  branches: any[];
  onOpenPayment?: (prefill: { childId: number; payerName: string; amountDzd: number; category: string; description: string }) => void;
}

export const KindergartenView: React.FC<Props> = ({ lang, role, branchFilter, branches, onOpenPayment }) => {
  const [children, setChildren] = useState<any[]>([]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [groupFilter, setGroupFilter] = useState('all');

  const [showCreate, setShowCreate] = useState(false);
  const [pickupModal, setPickupModal] = useState<any | null>(null);
  const [pickedUpBy, setPickedUpBy] = useState('');
  const [selectedChild, setSelectedChild] = useState<any | null>(null);

  const activeBranches = branches.filter((b) => b.status === 'active');
  const [form, setForm] = useState({
    branchId: activeBranches[0]?.id ?? 1,
    fullNameAr: '',
    fullNameFr: '',
    birthDate: '2022-05-10',
    gender: 'male',
    groupName: 'فوج البراعم (3-4)',
    monthlyFeeDzd: '6500',
    guardianName: '',
    guardianPhone: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    authorizedPickup: '',
    medicalNotes: '',
  });

  const canAddChild = ['general_director', 'branch_manager', 'kindergarten_supervisor'].includes(role);
  const canCheckInOut = ['general_director', 'branch_manager', 'kindergarten_supervisor', 'receptionist'].includes(role);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest(`/api/kindergarten?branchId=${branchFilter}&date=${date}`);
      setChildren(res.children || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [branchFilter, date]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/kindergarten/children', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          branchId: Number(form.branchId),
          monthlyFeeDzd: Number(form.monthlyFeeDzd),
        }),
      });
      setShowCreate(false);
      setSuccess(t(lang, 'تم تسجيل ملف الطفل بالروضة بنجاح', 'Dossier enfant créé avec succès'));
      setForm({
        ...form,
        fullNameAr: '',
        fullNameFr: '',
        guardianName: '',
        guardianPhone: '',
        emergencyContactName: '',
        emergencyContactPhone: '',
        authorizedPickup: '',
        medicalNotes: '',
      });
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const recordAttendance = async (childId: number, status: 'present' | 'absent' | 'excused', extra: { checkInTime?: string; checkOutTime?: string; pickedUpBy?: string } = {}) => {
    setError(null);
    try {
      await apiRequest('/api/kindergarten/attendance', {
        method: 'POST',
        body: JSON.stringify({ childId, attendanceDate: date, status, ...extra }),
      });
      setSuccess(t(lang, 'تم تحديث سجل الدخول / الاستلام', 'Pointage mis à jour'));
      setPickupModal(null);
      setPickedUpBy('');
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const nowHHMM = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const groupsList = Array.from(new Set(children.map((c) => c.groupName)));
  const visible = groupFilter === 'all' ? children : children.filter((c) => c.groupName === groupFilter);
  const presentToday = children.filter((c) => c.todayAttendance?.status === 'present').length;
  const pickedUpToday = children.filter((c) => c.todayAttendance?.checkOutTime).length;
  const pendingBalance = children.reduce((acc, c) => acc + Math.max(0, c.balanceDzd), 0);

  return (
    <div className="animate-atheer-in">
      <SectionHeader
        title={t(lang, 'إدارة روضة أثير', 'Gestion de la Crèche Atheer')}
        subtitle={t(
          lang,
          'بيانات الأطفال محمية بصلاحيات صارمة · الحضور اليومي، الدخول/الخروج والأشخاص المخولون بالاستلام',
          'Données enfants strictement protégées · Présences, arrivées/départs et personnes autorisées'
        )}
        actions={
          <>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md" />
            {canAddChild && (
              <button type="button" onClick={() => setShowCreate(true)} className={btnPrimary}>
                <Baby className="w-3.5 h-3.5" />
                <span>{t(lang, 'تسجيل طفل جديد', 'Inscrire un enfant')}</span>
              </button>
            )}
          </>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <KpiTile label={t(lang, 'إجمالي أطفال الروضة', 'Enfants inscrits')} value={children.length} tone="royal" />
        <KpiTile label={t(lang, 'الحضور اليوم', 'Présents aujourd’hui')} value={presentToday} />
        <KpiTile label={t(lang, 'تم الاستلام (خروج)', 'Récupérés (sortis)')} value={pickedUpToday} />
        <KpiTile label={t(lang, 'مستحقات الاشتراكات', 'Soldes dus')} value={formatDzd(pendingBalance, lang)} tone={pendingBalance > 0 ? 'danger' : 'default'} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md border border-slate-200">
          <button
            type="button"
            onClick={() => setGroupFilter('all')}
            className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${groupFilter === 'all' ? 'bg-white text-[#0B1E45] shadow-sm' : 'text-slate-600'}`}
          >
            {t(lang, 'كل الأفواج', 'Tous')}
          </button>
          {groupsList.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupFilter(g)}
              className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${groupFilter === g ? 'bg-white text-[#0B1E45] shadow-sm' : 'text-slate-600'}`}
            >
              {g}
            </button>
          ))}
        </div>
        <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#1342C4]" />
          <span>{t(lang, 'وصول مقيد حسب الدور الوظيفي', 'Accès restreint par rôle')}</span>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-3 px-4 text-start">{t(lang, 'الطفل / الفوج', 'Enfant / Groupe')}</th>
                  <th className="py-3 px-4 text-start">{t(lang, 'ولي الأمر / الطوارئ', 'Tuteur / Urgence')}</th>
                  <th className="py-3 px-4 text-start">{t(lang, 'حالة اليوم', 'Présence du jour')}</th>
                  <th className="py-3 px-4 text-end">{t(lang, 'الرصيد المتبقي', 'Solde dû')}</th>
                  <th className="py-3 px-4 text-end">{t(lang, 'إجراءات', 'Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((c) => {
                  const att = c.todayAttendance;
                  return (
                    <tr key={c.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <button type="button" onClick={() => setSelectedChild(c)} className="text-start hover:underline cursor-pointer">
                          <div className="font-semibold text-[#0B1E45]">{lang === 'ar' ? c.fullNameAr : c.fullNameFr}</div>
                          <div className="text-[11px] text-slate-500">{c.childCode} · {c.groupName}</div>
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800">{c.guardianName}</div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500" dir="ltr">{c.guardianPhone}</div>
                      </td>
                      <td className="py-3 px-4">
                        {!att ? (
                          <span className="text-slate-400">{t(lang, 'غير مسجل بعد', 'Non pointé')}</span>
                        ) : att.status === 'absent' ? (
                          <span className="text-red-700 font-semibold">{t(lang, 'غائب', 'Absent')}</span>
                        ) : (
                          <div>
                            <span className="text-emerald-700 font-semibold">{t(lang, 'حاضر', 'Présent')}</span>
                            <span className="text-slate-500 font-mono tabular-nums ms-1.5">
                              {att.checkInTime || ''} {att.checkOutTime ? `→ ${att.checkOutTime}` : ''}
                            </span>
                            {att.pickedUpBy && <div className="text-[11px] text-slate-500">{t(lang, 'استلم بواسطة:', 'Récupéré par :')} {att.pickedUpBy}</div>}
                          </div>
                        )}
                      </td>
                      <td className={`py-3 px-4 font-mono tabular-nums text-end font-semibold ${c.balanceDzd > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                        {formatDzd(c.balanceDzd, lang)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {canCheckInOut && (
                            <>
                              <button
                                type="button"
                                onClick={() => recordAttendance(c.id, 'present', { checkInTime: nowHHMM() })}
                                className="px-2 py-1 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded hover:bg-emerald-100 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <LogIn className="w-3 h-3" />
                                {t(lang, 'دخول', 'Arrivée')}
                              </button>
                              <button
                                type="button"
                                onClick={() => { setPickupModal(c); setPickedUpBy(c.guardianName); }}
                                className="px-2 py-1 text-[11px] font-semibold bg-slate-50 text-[#0B1E45] border border-slate-300 rounded hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <LogOut className="w-3 h-3" />
                                {t(lang, 'استلام', 'Sortie')}
                              </button>
                            </>
                          )}
                          {c.balanceDzd > 0 && onOpenPayment && (
                            <button
                              type="button"
                              onClick={() => onOpenPayment({
                                childId: c.id,
                                payerName: c.guardianName,
                                amountDzd: c.balanceDzd,
                                category: 'kindergarten',
                                description: `اشتراك روضة أثير — ${c.fullNameAr}`,
                              })}
                              className="p-1.5 text-[#1342C4] hover:bg-blue-50 rounded cursor-pointer"
                              title={t(lang, 'تحصيل الاشتراك', 'Encaisser')}
                            >
                              <Receipt className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Child Profile Detail */}
      <Modal
        open={Boolean(selectedChild)}
        onClose={() => setSelectedChild(null)}
        title={selectedChild ? selectedChild.fullNameAr : ''}
        subtitle={selectedChild ? `${selectedChild.fullNameFr} · ${selectedChild.groupName}` : ''}
        size="md"
      >
        {selectedChild && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 pb-3 border-b border-slate-200">
              <div>
                <div className="text-slate-500">{t(lang, 'ولي الأمر', 'Tuteur')}</div>
                <div className="font-semibold mt-0.5">{selectedChild.guardianName}</div>
                <div className="font-mono tabular-nums" dir="ltr">{selectedChild.guardianPhone}</div>
              </div>
              <div>
                <div className="text-slate-500">{t(lang, 'جهة الطوارئ', 'Contact urgence')}</div>
                <div className="font-semibold mt-0.5">{selectedChild.emergencyContactName}</div>
                <div className="font-mono tabular-nums" dir="ltr">{selectedChild.emergencyContactPhone}</div>
              </div>
            </div>
            <div>
              <div className="text-slate-500 font-semibold">{t(lang, 'الأشخاص المخولون بالاستلام', 'Personnes autorisées au retrait')}</div>
              <div className="mt-1 p-3 bg-[#F4F6FA] border border-slate-200 rounded">{selectedChild.authorizedPickup}</div>
            </div>
            {selectedChild.medicalNotes && (
              <div>
                <div className="text-slate-500 font-semibold">{t(lang, 'ملاحظات طبية / حساسية', 'Notes médicales')}</div>
                <div className="mt-1 p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded">{selectedChild.medicalNotes}</div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Pickup Record Modal */}
      <Modal
        open={Boolean(pickupModal)}
        onClose={() => setPickupModal(null)}
        title={t(lang, 'تسجيل خروج / استلام الطفل', 'Enregistrer la sortie / retrait')}
        subtitle={pickupModal ? `${pickupModal.fullNameAr} — ${t(lang, 'تحقق من الهوية', 'Vérifier autorisation')}` : ''}
        size="md"
      >
        {pickupModal && (
          <div className="space-y-4">
            <div className="p-3 bg-[#F4F6FA] border border-slate-200 rounded text-xs">
              <div className="font-semibold text-[#0B1E45] mb-1">{t(lang, 'الأشخاص المخولون:', 'Personnes autorisées :')}</div>
              <div>{pickupModal.authorizedPickup}</div>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'اسم المستلم الفعلي *', 'Récupéré par *')}</label>
              <input value={pickedUpBy} onChange={(e) => setPickedUpBy(e.target.value)} className={inputCls} />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onClick={() => setPickupModal(null)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
              <button
                type="button"
                disabled={!pickedUpBy.trim()}
                onClick={() => recordAttendance(pickupModal.id, 'present', {
                  checkInTime: pickupModal.todayAttendance?.checkInTime || '08:00',
                  checkOutTime: nowHHMM(),
                  pickedUpBy: pickedUpBy.trim(),
                })}
                className={btnPrimary}
              >
                {t(lang, 'تأكيد التسليم والخروج', 'Confirmer la sortie')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Register Child Modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title={t(lang, 'تسجيل طفل جديد في روضة أثير', 'Inscrire un enfant — Crèche Atheer')}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'الاسم الكامل (عربي) *', 'Nom (Arabe) *')}</label>
              <input required value={form.fullNameAr} onChange={(e) => setForm({ ...form, fullNameAr: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الاسم الكامل (فرنسي) *', 'Nom (Français) *')}</label>
              <input required value={form.fullNameFr} onChange={(e) => setForm({ ...form, fullNameFr: e.target.value })} className={inputCls} dir="ltr" />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'تاريخ الميلاد', 'Date de naissance')}</label>
              <input type="date" required value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الفوج', 'Groupe')}</label>
              <select value={form.groupName} onChange={(e) => setForm({ ...form, groupName: e.target.value })} className={inputCls}>
                <option value="فوج البراعم (3-4)">فوج البراعم (3-4)</option>
                <option value="فوج النجوم (4-5)">فوج النجوم (4-5)</option>
                <option value="فوج التمهيدي (5-6)">فوج التمهيدي (5-6)</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'اسم ولي الأمر *', 'Nom tuteur *')}</label>
              <input required value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'هاتف ولي الأمر *', 'Tél. tuteur *')}</label>
              <input required value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} className={inputCls} dir="ltr" />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'جهة الطوارئ *', 'Contact urgence *')}</label>
              <input required value={form.emergencyContactName} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'هاتف الطوارئ *', 'Tél. urgence *')}</label>
              <input required value={form.emergencyContactPhone} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} className={inputCls} dir="ltr" />
            </div>
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'الأشخاص المخولون بالاستلام *', 'Personnes autorisées *')}</label>
            <input required value={form.authorizedPickup} onChange={(e) => setForm({ ...form, authorizedPickup: e.target.value })} className={inputCls} placeholder={t(lang, 'مثال: الأب، الأم، الجدة...', 'Ex: Père, Mère...')} />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'الاشتراك الشهري (دج)', 'Tarif mensuel (DZD)')}</label>
              <input type="number" required value={form.monthlyFeeDzd} onChange={(e) => setForm({ ...form, monthlyFeeDzd: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'ملاحظات طبية', 'Notes médicales')}</label>
              <input value={form.medicalNotes} onChange={(e) => setForm({ ...form, medicalNotes: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setShowCreate(false)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
            <button type="submit" className={btnPrimary}>{t(lang, 'حفظ الملف', 'Enregistrer')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
