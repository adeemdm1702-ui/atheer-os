import React, { useEffect, useMemo, useState } from 'react';
import { Search, UserPlus, IdCard, Eye, Receipt, Plus } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { CATEGORY_LABELS, formatDzd, labelOf, LEVEL_LABELS, t, type Lang } from '../lib/i18n.ts';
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
import type { PrintPayload } from '../components/PrintSheet.tsx';

interface Props {
  lang: Lang;
  branchFilter: string;
  branches: any[];
  openCreateSignal?: number;
  onPrint: (payload: PrintPayload) => void;
  onOpenPayment?: (prefill: { studentId: number; enrollmentId?: number; payerName: string; amountDzd: number; category: string; description: string }) => void;
}

export const StudentsView: React.FC<Props> = ({ lang, branchFilter, branches, openCreateSignal, onPrint, onOpenPayment }) => {
  const [students, setStudents] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [trackFilter, setTrackFilter] = useState('all');
  const [balanceFilter, setBalanceFilter] = useState('all');

  const [showCreate, setShowCreate] = useState(false);
  const [profile, setProfile] = useState<any | null>(null);
  const [enrollModalStudent, setEnrollModalStudent] = useState<any | null>(null);
  const [enrollProgramId, setEnrollProgramId] = useState('');
  const [enrollDiscount, setEnrollDiscount] = useState('0');

  const activeBranches = branches.filter((b) => b.status === 'active');
  const [form, setForm] = useState({
    branchId: activeBranches[0]?.id ?? 1,
    fullNameAr: '',
    fullNameFr: '',
    gender: 'male',
    birthDate: '2006-05-15',
    phone: '',
    email: '',
    address: 'تيارت',
    schoolLevel: 'bac',
    track: 'education',
    guardianName: '',
    guardianPhone: '',
    notes: '',
    initialProgramId: '',
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [sRes, pRes] = await Promise.all([
        apiRequest(`/api/students?branchId=${branchFilter}`),
        apiRequest(`/api/programs?branchId=${branchFilter}`),
      ]);
      setStudents(sRes.students || []);
      setPrograms(pRes.programs || []);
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
    if (openCreateSignal && openCreateSignal > 0) {
      setShowCreate(true);
    }
  }, [openCreateSignal]);

  const filtered = useMemo(() => {
    return students.filter((st) => {
      const q = query.trim().toLowerCase();
      if (q) {
        const hay = `${st.studentCode} ${st.fullNameAr} ${st.fullNameFr} ${st.phone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (trackFilter !== 'all' && st.track !== trackFilter) return false;
      if (balanceFilter === 'owing' && st.balanceDzd <= 0) return false;
      if (balanceFilter === 'settled' && st.balanceDzd > 0) return false;
      return true;
    });
  }, [students, query, trackFilter, balanceFilter]);

  const openProfile = async (id: number) => {
    setError(null);
    try {
      const res = await apiRequest(`/api/students/${id}`);
      setProfile(res);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiRequest('/api/students', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          branchId: Number(form.branchId),
          initialProgramId: form.initialProgramId ? Number(form.initialProgramId) : null,
        }),
      });
      setShowCreate(false);
      setSuccess(
        t(lang, `تم تسجيل المتكون بنجاح: ${res.student.studentCode}`, `Apprenant inscrit avec succès : ${res.student.studentCode}`)
      );
      setForm({
        ...form,
        fullNameAr: '',
        fullNameFr: '',
        phone: '',
        email: '',
        guardianName: '',
        guardianPhone: '',
        notes: '',
        initialProgramId: '',
      });
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollModalStudent || !enrollProgramId) return;
    setError(null);
    try {
      await apiRequest('/api/enrollments', {
        method: 'POST',
        body: JSON.stringify({
          studentId: enrollModalStudent.id,
          programId: Number(enrollProgramId),
          discountDzd: Number(enrollDiscount) || 0,
        }),
      });
      setEnrollModalStudent(null);
      setEnrollProgramId('');
      setEnrollDiscount('0');
      setSuccess(t(lang, 'تم تسجيل الطالب في البرنامج بنجاح', 'Inscription au programme confirmée'));
      await load();
      if (profile?.student?.id === enrollModalStudent.id) {
        await openProfile(enrollModalStudent.id);
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  const branchName = (id: number) => {
    const b = branches.find((x) => x.id === id);
    return b ? (lang === 'ar' ? b.nameAr : b.nameFr) : '';
  };

  return (
    <div className="animate-atheer-in">
      <SectionHeader
        title={t(lang, 'إدارة الطلبة والمتكونين', 'Gestion des apprenants')}
        subtitle={t(lang, 'ملفات التسجيل، المسارات، الحضور، الأرصدة المالية وبطاقات الطلبة القابلة للطباعة', 'Dossiers complets, parcours, présences, soldes DZD et cartes imprimables')}
        actions={
          <button type="button" onClick={() => setShowCreate(true)} className={btnPrimary}>
            <UserPlus className="w-3.5 h-3.5" />
            <span>{t(lang, 'تسجيل طالب جديد', 'Nouvel apprenant')}</span>
          </button>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-md p-3.5 mb-5 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(lang, 'بحث بالاسم، الرمز، أو رقم الهاتف...', 'Rechercher par nom, matricule ou téléphone...')}
            className={`${inputCls} ps-9`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {[
              { k: 'all', ar: 'الكل', fr: 'Tous' },
              { k: 'education', ar: 'تعليم', fr: 'Éducation' },
              { k: 'training', ar: 'تكوين', fr: 'Formation' },
              { k: 'languages', ar: 'لغات', fr: 'Langues' },
            ].map((tab) => (
              <button
                key={tab.k}
                type="button"
                onClick={() => setTrackFilter(tab.k)}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  trackFilter === tab.k ? 'bg-white text-[#0B1E45] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'ar' ? tab.ar : tab.fr}
              </button>
            ))}
          </div>
          <select value={balanceFilter} onChange={(e) => setBalanceFilter(e.target.value)} className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-700">
            <option value="all">{t(lang, 'كل الوضعيات المالية', 'Tous les soldes')}</option>
            <option value="owing">{t(lang, 'لديهم رصيد متبقي', 'Avec solde dû')}</option>
            <option value="settled">{t(lang, 'مسدد بالكامل', 'Soldés')}</option>
          </select>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t(lang, 'لا توجد سجلات مطابقة', 'Aucun apprenant trouvé')}
          description={t(lang, 'جرب تغيير معايير البحث أو قم بتسجيل متكون جديد في المنظومة.', 'Modifiez vos filtres ou inscrivez un nouvel apprenant.')}
          action={
            <button type="button" onClick={() => setShowCreate(true)} className={btnPrimary}>
              <UserPlus className="w-3.5 h-3.5" />
              <span>{t(lang, 'تسجيل طالب', 'Inscrire')}</span>
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="py-3 px-4 text-start font-semibold">{t(lang, 'الرمز', 'Matricule')}</th>
                  <th className="py-3 px-4 text-start font-semibold">{t(lang, 'الاسم واللقب', 'Nom complet')}</th>
                  <th className="py-3 px-4 text-start font-semibold">{t(lang, 'المستوى / المسار', 'Niveau / Filière')}</th>
                  <th className="py-3 px-4 text-start font-semibold">{t(lang, 'الهاتف', 'Téléphone')}</th>
                  <th className="py-3 px-4 text-end font-semibold">{t(lang, 'المدفوع', 'Payé')}</th>
                  <th className="py-3 px-4 text-end font-semibold">{t(lang, 'المتبقي', 'Reste dû')}</th>
                  <th className="py-3 px-4 text-end font-semibold">{t(lang, 'إجراءات', 'Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((st) => (
                  <tr key={st.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono tabular-nums font-medium text-slate-600">{st.studentCode}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#0B1E45]">{st.fullNameAr}</div>
                      <div className="text-[11px] text-slate-500">{st.fullNameFr}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {labelOf(LEVEL_LABELS, st.schoolLevel, lang)} · {labelOf(CATEGORY_LABELS, st.track, lang)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700" dir="ltr">{st.phone}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-end text-slate-800">{formatDzd(st.totalPaidDzd, lang)}</td>
                    <td className={`py-3 px-4 font-mono tabular-nums text-end font-semibold ${st.balanceDzd > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                      {formatDzd(st.balanceDzd, lang)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openProfile(st.id)}
                          className="p-1.5 text-slate-600 hover:text-[#1342C4] hover:bg-slate-100 rounded cursor-pointer"
                          title={t(lang, 'الملف التفصيلي', 'Profil')}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => { setEnrollModalStudent(st); setEnrollProgramId(programs[0]?.id ? String(programs[0].id) : ''); }}
                          className="p-1.5 text-slate-600 hover:text-[#5B4BE0] hover:bg-slate-100 rounded cursor-pointer"
                          title={t(lang, 'تسجيل في برنامج', 'Inscrire à un programme')}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onPrint({ kind: 'student_card', student: st, branchName: branchName(st.branchId) })}
                          className="p-1.5 text-slate-600 hover:text-[#0B1E45] hover:bg-slate-100 rounded cursor-pointer"
                          title={t(lang, 'بطاقة الطالب', 'Carte étudiant')}
                        >
                          <IdCard className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between">
            <span>{filtered.length} {t(lang, 'سجل ظاهر', 'enregistrements affichés')}</span>
            <span>{t(lang, 'بيانات العرض التجريبية — تيارت', 'Données de démonstration — Tiaret')}</span>
          </div>
        </div>
      )}

      {/* Register Student Modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title={t(lang, 'تسجيل متكون / طالب جديد', 'Inscrire un nouvel apprenant')}
        subtitle={t(lang, 'إنشاء ملف رسمي في قاعدة البيانات مع إمكانية الإدماج الفوري في برنامج', 'Création du dossier avec inscription directe optionnelle')}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>{t(lang, 'الاسم الكامل (بالعربية) *', 'Nom complet (Arabe) *')}</label>
              <input required value={form.fullNameAr} onChange={(e) => setForm({ ...form, fullNameAr: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الاسم الكامل (باللاتينية) *', 'Nom complet (Français) *')}</label>
              <input required value={form.fullNameFr} onChange={(e) => setForm({ ...form, fullNameFr: e.target.value })} className={inputCls} dir="ltr" />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'رقم الهاتف *', 'Téléphone *')}</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} dir="ltr" placeholder="06.XX.XX.XX.XX" />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'تاريخ الميلاد *', 'Date de naissance *')}</label>
              <input type="date" required value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الجنس', 'Genre')}</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className={inputCls}>
                <option value="male">{t(lang, 'ذكر', 'Homme')}</option>
                <option value="female">{t(lang, 'أنثى', 'Femme')}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الفرع', 'Agence')}</label>
              <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: Number(e.target.value) })} className={inputCls}>
                {activeBranches.map((b) => (
                  <option key={b.id} value={b.id}>{lang === 'ar' ? b.nameAr : b.nameFr}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'المستوى الدراسي', 'Niveau scolaire')}</label>
              <select value={form.schoolLevel} onChange={(e) => setForm({ ...form, schoolLevel: e.target.value })} className={inputCls}>
                {Object.entries(LEVEL_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v[lang]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'المسار الرئيسي', 'Filière principale')}</label>
              <select value={form.track} onChange={(e) => setForm({ ...form, track: e.target.value })} className={inputCls}>
                <option value="education">{t(lang, 'التعليم والدعم المدرسي', 'Éducation & Soutien')}</option>
                <option value="training">{t(lang, 'التكوين المهني', 'Formation Pro')}</option>
                <option value="languages">{t(lang, 'اللغات الحية', 'Langues')}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'اسم ولي الأمر (للقُصّر)', 'Nom tuteur (mineurs)')}</label>
              <input value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'هاتف ولي الأمر', 'Tél. tuteur')}</label>
              <input value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} className={inputCls} dir="ltr" />
            </div>
          </div>

          <div>
            <label className={labelCls}>{t(lang, 'إدماج فوري في برنامج (اختياري)', 'Inscription directe à un programme (optionnel)')}</label>
            <select value={form.initialProgramId} onChange={(e) => setForm({ ...form, initialProgramId: e.target.value })} className={inputCls}>
              <option value="">{t(lang, '— بدون تسجيل فوري —', '— Aucune inscription immédiate —')}</option>
              {programs.filter((p) => p.status === 'active').map((p) => (
                <option key={p.id} value={p.id}>
                  {lang === 'ar' ? p.titleAr : p.titleFr} ({formatDzd(p.feeDzd, lang)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>{t(lang, 'العنوان', 'Adresse')}</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setShowCreate(false)} className={btnSecondary}>
              {t(lang, 'إلغاء', 'Annuler')}
            </button>
            <button type="submit" className={btnPrimary}>
              {t(lang, 'حفظ وتسجيل المتكون', 'Enregistrer l’apprenant')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Enroll in Program Modal */}
      <Modal
        open={Boolean(enrollModalStudent)}
        onClose={() => setEnrollModalStudent(null)}
        title={t(lang, 'تسجيل في برنامج تكوين أو تعليم', 'Inscrire à un programme')}
        subtitle={enrollModalStudent ? `${enrollModalStudent.fullNameAr} — ${enrollModalStudent.studentCode}` : ''}
        size="md"
      >
        <form onSubmit={handleEnroll} className="space-y-4">
          <div>
            <label className={labelCls}>{t(lang, 'البرنامج *', 'Programme *')}</label>
            <select required value={enrollProgramId} onChange={(e) => setEnrollProgramId(e.target.value)} className={inputCls}>
              <option value="">{t(lang, 'اختر البرنامج', 'Choisir un programme')}</option>
              {programs.filter((p) => p.status === 'active').map((p) => (
                <option key={p.id} value={p.id}>
                  {lang === 'ar' ? p.titleAr : p.titleFr} — {formatDzd(p.feeDzd, lang)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'تخفيض (دج)', 'Remise (DZD)')}</label>
            <input type="number" min="0" value={enrollDiscount} onChange={(e) => setEnrollDiscount(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setEnrollModalStudent(null)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
            <button type="submit" className={btnPrimary}>{t(lang, 'تأكيد التسجيل', 'Confirmer')}</button>
          </div>
        </form>
      </Modal>

      {/* Student Profile Modal */}
      <Modal
        open={Boolean(profile)}
        onClose={() => setProfile(null)}
        title={profile ? `${profile.student.fullNameAr} (${profile.student.studentCode})` : ''}
        subtitle={profile ? `${profile.student.fullNameFr} · ${profile.student.phone} · ${branchName(profile.student.branchId)}` : ''}
        size="xl"
      >
        {profile && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-slate-200">
              <button
                type="button"
                onClick={() => onPrint({ kind: 'student_card', student: profile.student, branchName: branchName(profile.student.branchId) })}
                className={btnSecondary}
              >
                <IdCard className="w-3.5 h-3.5" />
                <span>{t(lang, 'طباعة بطاقة الطالب', 'Carte étudiant')}</span>
              </button>
              <button
                type="button"
                onClick={() => { setEnrollModalStudent(profile.student); setEnrollProgramId(programs[0]?.id ? String(programs[0].id) : ''); }}
                className={btnPrimary}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t(lang, 'إضافة اشتراك في برنامج', 'Ajouter un programme')}</span>
              </button>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#0B1E45] mb-2">{t(lang, 'الاشتراكات والتسجيلات', 'Inscriptions & soldes')}</h3>
              {profile.enrollments.length === 0 ? (
                <p className="text-xs text-slate-500">{t(lang, 'لا توجد تسجيلات حالية.', 'Aucune inscription.')}</p>
              ) : (
                <div className="border border-slate-200 rounded-md overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 px-3 text-start">{t(lang, 'البرنامج', 'Programme')}</th>
                        <th className="py-2 px-3 text-end">{t(lang, 'الرسوم', 'Tarif')}</th>
                        <th className="py-2 px-3 text-end">{t(lang, 'المدفوع', 'Payé')}</th>
                        <th className="py-2 px-3 text-end">{t(lang, 'المتبقي', 'Reste')}</th>
                        <th className="py-2 px-3 text-end">{t(lang, 'إجراءات', 'Actions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profile.enrollments.map((en: any) => (
                        <tr key={en.id} className="border-b border-slate-100 last:border-0">
                          <td className="py-2 px-3 font-medium">{lang === 'ar' ? en.programTitleAr : en.programTitleFr}</td>
                          <td className="py-2 px-3 font-mono tabular-nums text-end">{formatDzd(en.agreedFeeDzd - en.discountDzd, lang)}</td>
                          <td className="py-2 px-3 font-mono tabular-nums text-end">{formatDzd(en.paidTotalDzd, lang)}</td>
                          <td className={`py-2 px-3 font-mono tabular-nums text-end font-semibold ${en.balanceDzd > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                            {formatDzd(en.balanceDzd, lang)}
                          </td>
                          <td className="py-2 px-3 text-end whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onPrint({ kind: 'enrollment', student: profile.student, enrollment: en, branchName: branchName(profile.student.branchId) })}
                              className="text-slate-600 hover:underline me-3 cursor-pointer"
                            >
                              {t(lang, 'شهادة تسجيل', 'Attestation')}
                            </button>
                            {en.balanceDzd > 0 && onOpenPayment && (
                              <button
                                type="button"
                                onClick={() => {
                                  setProfile(null);
                                  onOpenPayment({
                                    studentId: profile.student.id,
                                    enrollmentId: en.id,
                                    payerName: profile.student.fullNameAr,
                                    amountDzd: en.balanceDzd,
                                    category: en.programType || 'training',
                                    description: en.programTitleAr,
                                  });
                                }}
                                className="text-[#1342C4] font-semibold hover:underline cursor-pointer inline-flex items-center gap-1"
                              >
                                <Receipt className="w-3 h-3" />
                                {t(lang, 'تحصيل', 'Payer')}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <h3 className="text-sm font-bold text-[#0B1E45] mb-2">{t(lang, 'سجل الدفعات', 'Historique paiements')}</h3>
                <div className="border border-slate-200 rounded-md divide-y divide-slate-100 text-xs">
                  {profile.payments.length === 0 ? (
                    <div className="p-3 text-slate-500">{t(lang, 'لا توجد دفعات مسجلة.', 'Aucun paiement.')}</div>
                  ) : (
                    profile.payments.map((p: any) => (
                      <div key={p.id} className="p-3 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono font-semibold text-slate-700">{p.reference}</div>
                          <div className="text-[11px] text-slate-500">{p.paidDate} · {p.description}</div>
                        </div>
                        <div className="text-end">
                          <div className="font-mono font-bold tabular-nums">{formatDzd(p.amountDzd, lang)}</div>
                          <button type="button" onClick={() => onPrint({ kind: 'receipt', payment: p })} className="text-[11px] text-[#1342C4] hover:underline cursor-pointer">
                            {t(lang, 'طباعة الوصل', 'Reçu')}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-[#0B1E45] mb-2">{t(lang, 'النتائج والشهادات', 'Résultats & Certificats')}</h3>
                <div className="border border-slate-200 rounded-md divide-y divide-slate-100 text-xs">
                  {profile.exams.map((ex: any) => (
                    <div key={ex.id} className="p-3 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-[#0B1E45]">{ex.examTitle}</div>
                        <div className="text-[11px] text-slate-500">{ex.subject} · {ex.examDate}</div>
                      </div>
                      <div className="font-mono font-bold tabular-nums text-[#1342C4]">{(ex.score / 10).toFixed(1)} / 20</div>
                    </div>
                  ))}
                  {profile.certificates.map((c: any) => (
                    <div key={c.id} className="p-3 flex items-center justify-between bg-[#F8FAFF]">
                      <div>
                        <div className="font-semibold text-[#0B1E45]">{c.certificateCode}</div>
                        <div className="text-[11px] text-slate-500">{c.issuedDate} · {c.language.toUpperCase()}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onPrint({ kind: 'certificate', certificate: { ...c, studentNameAr: profile.student.fullNameAr, studentNameFr: profile.student.fullNameFr, programTitleAr: '', programTitleFr: '' } })}
                        className="text-[#1342C4] font-semibold hover:underline cursor-pointer"
                      >
                        {t(lang, 'طباعة', 'PDF')}
                      </button>
                    </div>
                  ))}
                  {profile.exams.length === 0 && profile.certificates.length === 0 && (
                    <div className="p-3 text-slate-500">{t(lang, 'لا توجد امتحانات أو شهادات بعد.', 'Aucun examen ou certificat.')}</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
