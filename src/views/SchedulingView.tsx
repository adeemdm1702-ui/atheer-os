import React, { useEffect, useState } from 'react';
import { CalendarPlus, Building2 } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { DAY_LABELS, labelOf, t, type Lang } from '../lib/i18n.ts';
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

interface Props {
  lang: Lang;
  role: string;
  branchFilter: string;
  branches: any[];
}

const WEEK_DAYS = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

export const SchedulingView: React.FC<Props> = ({ lang, role, branchFilter, branches }) => {
  const [data, setData] = useState<any | null>(null);
  const [programs, setPrograms] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const activeBranches = branches.filter((b) => b.status === 'active');
  const [groupModal, setGroupModal] = useState(false);
  const [roomModal, setRoomModal] = useState(false);

  const [gForm, setGForm] = useState({
    branchId: activeBranches[0]?.id ?? 1,
    programId: '',
    roomId: '',
    teacherId: '',
    nameAr: '',
    nameFr: '',
    dayOfWeek: 'friday',
    secondaryDay: '',
    startTime: '08:00',
    endTime: '09:30',
    maxSeats: '20',
  });

  const [rForm, setRForm] = useState({
    branchId: activeBranches[0]?.id ?? 1,
    code: '',
    nameAr: '',
    nameFr: '',
    floor: '1',
    roomType: 'classroom',
    capacity: '20',
    equipment: '',
  });

  const canSchedule = ['general_director', 'branch_manager', 'secretary', 'training_manager'].includes(role);

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, pRes, hRes] = await Promise.all([
        apiRequest(`/api/scheduling?branchId=${branchFilter}`),
        apiRequest(`/api/programs?branchId=${branchFilter}`),
        apiRequest(`/api/hr?branchId=${branchFilter}`),
      ]);
      setData(sRes);
      setPrograms(pRes.programs || []);
      setTeachers((hRes.employees || []).filter((e: any) => e.isTeacher));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [branchFilter]);

  const handleScheduleGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/groups', {
        method: 'POST',
        body: JSON.stringify({
          ...gForm,
          branchId: Number(gForm.branchId),
          programId: Number(gForm.programId),
          roomId: Number(gForm.roomId),
          teacherId: Number(gForm.teacherId),
          secondaryDay: gForm.secondaryDay || null,
          maxSeats: Number(gForm.maxSeats),
        }),
      });
      setGroupModal(false);
      setSuccess(t(lang, 'تمت برمجة الفوج بنجاح دون أي تعارض في القاعات أو الأساتذة', 'Séance planifiée sans conflit'));
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({
          ...rForm,
          branchId: Number(rForm.branchId),
          capacity: Number(rForm.capacity),
        }),
      });
      setRoomModal(false);
      setRForm({ ...rForm, code: '', nameAr: '', nameFr: '', equipment: '' });
      setSuccess(t(lang, 'تمت إضافة القاعة بنجاح', 'Salle ajoutée'));
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="animate-atheer-in">
      <SectionHeader
        title={t(lang, 'القاعات والجدولة الزمنية', 'Salles & Planification')}
        subtitle={t(lang, 'جدول أسبوعي موحد مع كشف تلقائي لمنع تعارض القاعات أو تداخل حصص الأساتذة', 'Planning hebdomadaire avec détection automatique des conflits salles et enseignants')}
        actions={
          canSchedule && (
            <>
              <button type="button" onClick={() => setRoomModal(true)} className={btnSecondary}>
                <Building2 className="w-3.5 h-3.5" />
                <span>{t(lang, 'إضافة قاعة', 'Ajouter salle')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setGForm((prev) => ({
                    ...prev,
                    programId: programs[0]?.id ? String(programs[0].id) : '',
                    roomId: data?.rooms?.[0]?.id ? String(data.rooms[0].id) : '',
                    teacherId: teachers[0]?.id ? String(teachers[0].id) : '',
                  }));
                  setGroupModal(true);
                }}
                className={btnPrimary}
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>{t(lang, 'برمجة فوج جديد', 'Planifier un groupe')}</span>
              </button>
            </>
          )
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {loading || !data ? (
        <TableSkeleton rows={6} />
      ) : (
        <div className="space-y-6">
          {/* Weekly Schedule Grid */}
          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 text-sm font-bold text-[#0B1E45]">
              {t(lang, 'الجدول الأسبوعي للحصص والورشات', 'Emploi du temps hebdomadaire')}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {WEEK_DAYS.map((day) => {
                const dayGroups = data.groups.filter((g: any) => g.dayOfWeek === day || g.secondaryDay === day);
                return (
                  <div key={day} className="p-3 min-h-[180px]">
                    <div className="text-xs font-bold text-[#0B1E45] pb-2 mb-2 border-b border-slate-100 flex items-center justify-between">
                      <span>{labelOf(DAY_LABELS, day, lang)}</span>
                      <span className="font-mono text-[11px] text-slate-400">{dayGroups.length}</span>
                    </div>
                    <div className="space-y-2">
                      {dayGroups.length === 0 ? (
                        <div className="text-[11px] text-slate-400 py-3">{t(lang, 'لا توجد حصص', 'Libre')}</div>
                      ) : (
                        dayGroups.map((g: any) => (
                          <div key={`${day}-${g.id}`} className="p-2.5 bg-[#F8FAFF] border border-slate-200 rounded text-[11px]">
                            <div className="font-mono font-bold tabular-nums text-[#1342C4]">{g.startTime}–{g.endTime}</div>
                            <div className="font-semibold text-[#0B1E45] mt-0.5 leading-snug">{lang === 'ar' ? g.nameAr : g.nameFr}</div>
                            <div className="text-slate-500 mt-0.5">{lang === 'ar' ? g.roomNameAr : g.roomNameFr}</div>
                            <div className="text-slate-500">{lang === 'ar' ? g.teacherNameAr : g.teacherNameFr}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rooms Directory */}
          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 text-sm font-bold text-[#0B1E45]">
              {t(lang, 'دليل القاعات والورشات والاستديوهات', 'Salles, ateliers & studios')}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4 text-start">{t(lang, 'الرمز', 'Code')}</th>
                    <th className="py-2.5 px-4 text-start">{t(lang, 'القاعة / الورشة', 'Salle / Atelier')}</th>
                    <th className="py-2.5 px-4 text-start">{t(lang, 'النوع / الطابق', 'Type / Étage')}</th>
                    <th className="py-2.5 px-4 text-start">{t(lang, 'التجهيزات', 'Équipements')}</th>
                    <th className="py-2.5 px-4 text-end">{t(lang, 'السعة', 'Capacité')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rooms.map((r: any) => (
                    <tr key={r.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-2.5 px-4 font-mono tabular-nums font-semibold text-slate-600">{r.code}</td>
                      <td className="py-2.5 px-4 font-semibold text-[#0B1E45]">{lang === 'ar' ? r.nameAr : r.nameFr}</td>
                      <td className="py-2.5 px-4 text-slate-600">{r.roomType} · {t(lang, `طابق ${r.floor}`, `Étage ${r.floor}`)}</td>
                      <td className="py-2.5 px-4 text-slate-500">{r.equipment || '—'}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-end font-semibold">{r.capacity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Group Modal with Server Conflict Detection */}
      <Modal
        open={groupModal}
        onClose={() => setGroupModal(false)}
        title={t(lang, 'برمجة فوج وحصة زمنية', 'Planifier un groupe')}
        subtitle={t(lang, 'يتحقق الخادم تلقائياً من عدم وجود تعارض في القاعة أو توقيت الأستاذ', 'Vérification automatique anti-conflit (salle & enseignant)')}
      >
        <form onSubmit={handleScheduleGroup} className="space-y-4">
          {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'اسم الفوج (عربي) *', 'Nom groupe (AR) *')}</label>
              <input required value={gForm.nameAr} onChange={(e) => setGForm({ ...gForm, nameAr: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'اسم الفوج (فرنسي) *', 'Nom groupe (FR) *')}</label>
              <input required value={gForm.nameFr} onChange={(e) => setGForm({ ...gForm, nameFr: e.target.value })} className={inputCls} dir="ltr" />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'البرنامج *', 'Programme *')}</label>
              <select required value={gForm.programId} onChange={(e) => setGForm({ ...gForm, programId: e.target.value })} className={inputCls}>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>{lang === 'ar' ? p.titleAr : p.titleFr}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'القاعة *', 'Salle *')}</label>
              <select required value={gForm.roomId} onChange={(e) => setGForm({ ...gForm, roomId: e.target.value })} className={inputCls}>
                {data?.rooms?.map((r: any) => (
                  <option key={r.id} value={r.id}>{r.code} — {lang === 'ar' ? r.nameAr : r.nameFr}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الأستاذ / المكون *', 'Enseignant *')}</label>
              <select required value={gForm.teacherId} onChange={(e) => setGForm({ ...gForm, teacherId: e.target.value })} className={inputCls}>
                {teachers.map((tc) => (
                  <option key={tc.id} value={tc.id}>{lang === 'ar' ? tc.fullNameAr : tc.fullNameFr}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'السعة القصوى', 'Places')}</label>
              <input type="number" min="1" required value={gForm.maxSeats} onChange={(e) => setGForm({ ...gForm, maxSeats: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'اليوم الأول *', 'Jour principal *')}</label>
              <select value={gForm.dayOfWeek} onChange={(e) => setGForm({ ...gForm, dayOfWeek: e.target.value })} className={inputCls}>
                {WEEK_DAYS.map((d) => <option key={d} value={d}>{labelOf(DAY_LABELS, d, lang)}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'يوم إضافي (اختياري)', '2ème jour (optionnel)')}</label>
              <select value={gForm.secondaryDay} onChange={(e) => setGForm({ ...gForm, secondaryDay: e.target.value })} className={inputCls}>
                <option value="">{t(lang, '— يوم واحد فقط —', '— Un seul jour —')}</option>
                {WEEK_DAYS.map((d) => <option key={d} value={d}>{labelOf(DAY_LABELS, d, lang)}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'وقت البدء *', 'Début *')}</label>
              <input type="time" required value={gForm.startTime} onChange={(e) => setGForm({ ...gForm, startTime: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'وقت النهاية *', 'Fin *')}</label>
              <input type="time" required value={gForm.endTime} onChange={(e) => setGForm({ ...gForm, endTime: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setGroupModal(false)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
            <button type="submit" className={btnPrimary}>{t(lang, 'فحص التعارض وحفظ البرمجة', 'Vérifier & planifier')}</button>
          </div>
        </form>
      </Modal>

      <Modal open={roomModal} onClose={() => setRoomModal(false)} title={t(lang, 'إضافة قاعة أو ورشة جديدة', 'Ajouter une salle / atelier')} size="md">
        <form onSubmit={handleCreateRoom} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'الرمز *', 'Code *')}</label>
              <input required value={rForm.code} onChange={(e) => setRForm({ ...rForm, code: e.target.value })} className={inputCls} dir="ltr" placeholder="TRT-301" />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'السعة *', 'Capacité *')}</label>
              <input type="number" min="1" required value={rForm.capacity} onChange={(e) => setRForm({ ...rForm, capacity: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الاسم (عربي) *', 'Nom (AR) *')}</label>
              <input required value={rForm.nameAr} onChange={(e) => setRForm({ ...rForm, nameAr: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الاسم (فرنسي) *', 'Nom (FR) *')}</label>
              <input required value={rForm.nameFr} onChange={(e) => setRForm({ ...rForm, nameFr: e.target.value })} className={inputCls} dir="ltr" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setRoomModal(false)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
            <button type="submit" className={btnPrimary}>{t(lang, 'حفظ القاعة', 'Enregistrer')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
