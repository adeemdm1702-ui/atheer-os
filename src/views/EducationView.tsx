import React, { useEffect, useState } from 'react';
import { CheckSquare, ClipboardList, Award } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { DAY_LABELS, labelOf, t, type Lang } from '../lib/i18n.ts';
import {
  EmptyState,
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
  branchFilter: string;
}

export const EducationView: React.FC<Props> = ({ lang, branchFilter }) => {
  const [groups, setGroups] = useState<any[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().slice(0, 10));
  const [rosterData, setRosterData] = useState<any | null>(null);
  const [attendanceDraft, setAttendanceDraft] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [examModal, setExamModal] = useState(false);
  const [examForm, setExamForm] = useState({ studentId: '', examTitle: '', subject: 'الفيزياء', scoreOutOf20: '15' });

  const loadGroups = async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/api/scheduling?branchId=${branchFilter}`);
      const all = res.groups || [];
      setGroups(all);
      if (all.length > 0 && !selectedGroupId) {
        setSelectedGroupId(all[0].id);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadRoster = async (gId: number, d: string) => {
    setError(null);
    try {
      const res = await apiRequest(`/api/groups/${gId}/roster?date=${d}`);
      setRosterData(res);
      const map: Record<number, string> = {};
      for (const r of res.roster || []) {
        map[r.studentId] = r.status === 'unmarked' ? 'present' : r.status;
      }
      setAttendanceDraft(map);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadGroups();
  }, [branchFilter]);

  useEffect(() => {
    if (selectedGroupId) loadRoster(selectedGroupId, sessionDate);
  }, [selectedGroupId, sessionDate]);

  const saveAttendance = async () => {
    if (!selectedGroupId || !rosterData) return;
    setError(null);
    try {
      const records = rosterData.roster.map((r: any) => ({
        studentId: r.studentId,
        status: attendanceDraft[r.studentId] || 'present',
      }));
      await apiRequest('/api/attendance/bulk', {
        method: 'POST',
        body: JSON.stringify({ groupId: selectedGroupId, sessionDate, records }),
      });
      setSuccess(t(lang, 'تم حفظ سجل الحضور والغياب بنجاح', 'Présences enregistrées avec succès'));
      await loadRoster(selectedGroupId, sessionDate);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const saveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroupId || !examForm.studentId) return;
    setError(null);
    try {
      await apiRequest('/api/exams', {
        method: 'POST',
        body: JSON.stringify({
          studentId: Number(examForm.studentId),
          groupId: selectedGroupId,
          examTitle: examForm.examTitle,
          subject: examForm.subject,
          scoreOutOf20: Number(examForm.scoreOutOf20),
          examDate: sessionDate,
        }),
      });
      setExamModal(false);
      setExamForm({ ...examForm, examTitle: '', scoreOutOf20: '15' });
      setSuccess(t(lang, 'تم تسجيل علامة الامتحان', 'Note d’examen enregistrée'));
      await loadRoster(selectedGroupId, sessionDate);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const selectedGroup = groups.find((g) => g.id === selectedGroupId);

  return (
    <div className="animate-atheer-in">
      <SectionHeader
        title={t(lang, 'التعليم والدعم المدرسي — بكالوريا 2027', 'Éducation, Soutien scolaire & BAC 2027')}
        subtitle={t(lang, 'إدارة الأفواج الدراسية، الحضور اليومي، متابعة الغيابات ونتائج الفروض والامتحانات', 'Groupes pédagogiques, appel de présence, absences et résultats d’examens')}
        actions={
          <button type="button" onClick={() => setExamModal(true)} disabled={!rosterData?.roster?.length} className={btnSecondary}>
            <Award className="w-3.5 h-3.5" />
            <span>{t(lang, 'إدخال علامة امتحان', 'Saisir une note')}</span>
          </button>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {/* Featured Real Atheer Teachers Showcase Strip */}
      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        {[
          {
            nameAr: 'الأستاذ تواتي صالح',
            nameFr: 'Pr. Salah Touati',
            subAr: 'مادة الفيزياء · بكالوريا 2027 · 3 أفواج',
            subFr: 'Physique · BAC 2027 · 3 groupes',
            img: '/assets/aistudio/1798226163590_ea1187f8.jpg',
          },
          {
            nameAr: 'الأستاذ عيسى محمد',
            nameFr: 'Pr. Mohamed Aissa',
            subAr: 'مادة الرياضيات · الجمعة والسبت · فوجان',
            subFr: 'Mathématiques · Ven/Sam · 2 groupes',
            img: '/assets/aistudio/1798226171349_227fa57b.jpg',
          },
          {
            nameAr: 'الأستاذة عايد حليمة',
            nameFr: 'Pr. Halima Aid',
            subAr: 'مادة الفلسفة · بكالوريا 2027',
            subFr: 'Philosophie · BAC 2027',
            img: '/assets/aistudio/1798226222580_236a5ea6.jpg',
          },
        ].map((tc, i) => (
          <div key={i} className="bg-white border border-slate-200 rounded-md overflow-hidden flex items-center gap-3 p-3">
            <img src={tc.img} alt={tc.nameFr} className="w-16 h-16 rounded object-cover shrink-0 border border-slate-200" referrerPolicy="no-referrer" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#0B1E45] truncate">{lang === 'ar' ? tc.nameAr : tc.nameFr}</div>
              <div className="text-xs text-slate-500 mt-0.5">{lang === 'ar' ? tc.subAr : tc.subFr}</div>
            </div>
          </div>
        ))}
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : groups.length === 0 ? (
        <EmptyState title={t(lang, 'لا توجد أفواج', 'Aucun groupe')} description={t(lang, 'قم بإنشاء فوج من وحدة القاعات والجدولة.', 'Créez un groupe depuis le module Planning.')} />
      ) : (
        <div className="grid lg:grid-cols-12 gap-5">
          {/* Groups List */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 text-xs font-bold text-[#0B1E45] flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#1342C4]" />
              <span>{t(lang, 'الأفواج النشطة', 'Groupes actifs')} ({groups.length})</span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGroupId(g.id)}
                  className={`w-full text-start px-4 py-3 transition-colors cursor-pointer ${
                    selectedGroupId === g.id ? 'bg-[#EBF1FE]' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0B1E45] truncate">{lang === 'ar' ? g.nameAr : g.nameFr}</span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">{g.enrolledCount}/{g.maxSeats}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {labelOf(DAY_LABELS, g.dayOfWeek, lang)}
                    {g.secondaryDay ? ` + ${labelOf(DAY_LABELS, g.secondaryDay, lang)}` : ''} · <span className="font-mono tabular-nums">{g.startTime}–{g.endTime}</span>
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    {lang === 'ar' ? g.teacherNameAr : g.teacherNameFr} · {lang === 'ar' ? g.roomNameAr : g.roomNameFr}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Attendance Roster & Exams */}
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0B1E45]">
                    {selectedGroup ? (lang === 'ar' ? selectedGroup.nameAr : selectedGroup.nameFr) : ''}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {t(lang, 'قائمة الحضور والغياب للحصة المحددة', 'Feuille d’émargement de la séance')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={sessionDate}
                    onChange={(e) => setSessionDate(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                  <button type="button" onClick={saveAttendance} disabled={!rosterData?.roster?.length} className={btnPrimary}>
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>{t(lang, 'حفظ الحضور', 'Enregistrer')}</span>
                  </button>
                </div>
              </div>

              {!rosterData || rosterData.roster.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  {t(lang, 'لا يوجد طلبة مسجلون في هذا الفوج بعد.', 'Aucun apprenant inscrit dans ce groupe.')}
                </div>
              ) : (
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4 text-start">{t(lang, 'الرمز', 'Code')}</th>
                      <th className="py-2.5 px-4 text-start">{t(lang, 'الطالب', 'Apprenant')}</th>
                      <th className="py-2.5 px-4 text-end">{t(lang, 'وضعية الحضور', 'Statut de présence')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rosterData.roster.map((r: any) => (
                      <tr key={r.studentId} className="border-b border-slate-100 last:border-0">
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">{r.studentCode}</td>
                        <td className="py-2.5 px-4 font-semibold text-[#0B1E45]">{lang === 'ar' ? r.fullNameAr : r.fullNameFr}</td>
                        <td className="py-2.5 px-4 text-end">
                          <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded">
                            {[
                              { k: 'present', ar: 'حاضر', fr: 'Présent', cls: 'bg-emerald-600 text-white' },
                              { k: 'absent', ar: 'غائب', fr: 'Absent', cls: 'bg-red-600 text-white' },
                              { k: 'late', ar: 'متأخر', fr: 'Retard', cls: 'bg-amber-600 text-white' },
                              { k: 'excused', ar: 'مبرر', fr: 'Excusé', cls: 'bg-slate-700 text-white' },
                            ].map((opt) => (
                              <button
                                key={opt.k}
                                type="button"
                                onClick={() => setAttendanceDraft({ ...attendanceDraft, [r.studentId]: opt.k })}
                                className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                                  attendanceDraft[r.studentId] === opt.k ? opt.cls : 'text-slate-600 hover:bg-slate-200'
                                }`}
                              >
                                {lang === 'ar' ? opt.ar : opt.fr}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Exam Results */}
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 text-sm font-bold text-[#0B1E45]">
                {t(lang, 'نتائج الفروض والامتحانات', 'Résultats des examens')}
              </div>
              {!rosterData || rosterData.exams.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  {t(lang, 'لم يتم تسجيل نتائج لهذا الفوج بعد.', 'Aucune note saisie pour ce groupe.')}
                </div>
              ) : (
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4 text-start">{t(lang, 'الطالب', 'Apprenant')}</th>
                      <th className="py-2.5 px-4 text-start">{t(lang, 'الامتحان', 'Examen')}</th>
                      <th className="py-2.5 px-4 text-start">{t(lang, 'التاريخ', 'Date')}</th>
                      <th className="py-2.5 px-4 text-end">{t(lang, 'العلامة', 'Note')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rosterData.exams.map((ex: any) => (
                      <tr key={ex.id} className="border-b border-slate-100 last:border-0">
                        <td className="py-2.5 px-4 font-semibold text-[#0B1E45]">{lang === 'ar' ? ex.studentNameAr : ex.studentNameFr}</td>
                        <td className="py-2.5 px-4">{ex.examTitle} · {ex.subject}</td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">{ex.examDate}</td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-end font-bold text-[#1342C4]">
                          {(ex.score / 10).toFixed(1)} / 20
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      <Modal
        open={examModal}
        onClose={() => setExamModal(false)}
        title={t(lang, 'إدخال علامة امتحان', 'Saisir une note d’examen')}
        size="md"
      >
        <form onSubmit={saveExam} className="space-y-4">
          <div>
            <label className={labelCls}>{t(lang, 'الطالب *', 'Apprenant *')}</label>
            <select required value={examForm.studentId} onChange={(e) => setExamForm({ ...examForm, studentId: e.target.value })} className={inputCls}>
              <option value="">{t(lang, 'اختر الطالب', 'Choisir un élève')}</option>
              {rosterData?.roster?.map((r: any) => (
                <option key={r.studentId} value={r.studentId}>{lang === 'ar' ? r.fullNameAr : r.fullNameFr}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'عنوان الفرض / الامتحان *', 'Titre de l’examen *')}</label>
            <input required value={examForm.examTitle} onChange={(e) => setExamForm({ ...examForm, examTitle: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'المادة *', 'Matière *')}</label>
              <input required value={examForm.subject} onChange={(e) => setExamForm({ ...examForm, subject: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'العلامة (/20) *', 'Note (/20) *')}</label>
              <input type="number" step="0.5" min="0" max="20" required value={examForm.scoreOutOf20} onChange={(e) => setExamForm({ ...examForm, scoreOutOf20: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setExamModal(false)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
            <button type="submit" className={btnPrimary}>{t(lang, 'حفظ العلامة', 'Enregistrer')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
