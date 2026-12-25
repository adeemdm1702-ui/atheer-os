import React, { useEffect, useState } from 'react';
import { Plus, Archive, RotateCcw, Award } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { CATEGORY_LABELS, formatDzd, labelOf, t, type Lang } from '../lib/i18n.ts';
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
import { canManagePrograms } from '../shared/rbac.ts';

interface Props {
  lang: Lang;
  role: string;
  branchFilter: string;
  branches: any[];
  openCreateSignal?: number;
  onNavigateDocuments?: () => void;
}

const TRAINING_CATEGORIES = [
  'sewing', 'pastry', 'cooking', 'computer_science', 'programming',
  'photography', 'graphic_design', 'beauty', 'childcare', 'grh',
  'plumbing', 'ba13', 'languages', 'bac_prep', 'school_support',
];

export const TrainingView: React.FC<Props> = ({ lang, role, branchFilter, branches, openCreateSignal, onNavigateDocuments }) => {
  const [programs, setPrograms] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const activeBranches = branches.filter((b) => b.status === 'active');
  const [form, setForm] = useState({
    branchId: activeBranches[0]?.id ?? 1,
    programType: 'training',
    category: 'sewing',
    titleAr: '',
    titleFr: '',
    feeDzd: '18000',
    billingCycle: 'course',
    durationWeeks: '10',
    totalHours: '60',
    maxSeats: '16',
    trainerId: '',
    descriptionAr: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const [pRes, hRes] = await Promise.all([
        apiRequest(`/api/programs?branchId=${branchFilter}`),
        apiRequest(`/api/hr?branchId=${branchFilter}`),
      ]);
      setPrograms(pRes.programs || []);
      setEmployees((hRes.employees || []).filter((e: any) => e.isTeacher));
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
    if (openCreateSignal && openCreateSignal > 0) setShowCreate(true);
  }, [openCreateSignal]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiRequest('/api/programs', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          branchId: Number(form.branchId),
          feeDzd: Number(form.feeDzd),
          durationWeeks: Number(form.durationWeeks),
          totalHours: Number(form.totalHours),
          maxSeats: Number(form.maxSeats),
          trainerId: form.trainerId ? Number(form.trainerId) : null,
        }),
      });
      setShowCreate(false);
      setSuccess(t(lang, `تم إنشاء البرنامج الجديد بنجاح (${res.program.code})`, `Programme créé (${res.program.code})`));
      setForm({ ...form, titleAr: '', titleFr: '', descriptionAr: '' });
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const toggleStatus = async (prog: any, status: string) => {
    setError(null);
    try {
      await apiRequest(`/api/programs/${prog.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setSuccess(t(lang, 'تم تحديث حالة البرنامج', 'Statut du programme mis à jour'));
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const visible = programs.filter((p) => {
    if (!showArchived && p.status === 'archived') return false;
    if (showArchived && p.status !== 'archived') return false;
    if (typeFilter !== 'all' && p.programType !== typeFilter) return false;
    return true;
  });

  const editable = canManagePrograms(role);

  return (
    <div className="animate-atheer-in">
      <SectionHeader
        title={t(lang, 'التكوين المهني والبرامج الديناميكية', 'Formation professionnelle & programmes')}
        subtitle={t(
          lang,
          'إنشاء وتسيير دورات الخياطة، الحلويات، الطبخ، الإعلام الآلي، البرمجة، التصوير، التجميل، اللغات، GRH وغيرها دون تعديل الكود',
          'Création dynamique de formations (couture, pâtisserie, cuisine, informatique, photo, langues, GRH...)'
        )}
        actions={
          editable && (
            <button type="button" onClick={() => setShowCreate(true)} className={btnPrimary}>
              <Plus className="w-3.5 h-3.5" />
              <span>{t(lang, 'إنشاء برنامج جديد', 'Nouvelle formation')}</span>
            </button>
          )
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md border border-slate-200">
          {[
            { k: 'all', ar: 'جميع البرامج', fr: 'Tous' },
            { k: 'training', ar: 'التكوين المهني', fr: 'Formation Pro' },
            { k: 'education', ar: 'الدعم والبكالوريا', fr: 'Éducation' },
            { k: 'languages', ar: 'اللغات الحية', fr: 'Langues' },
          ].map((tab) => (
            <button
              key={tab.k}
              type="button"
              onClick={() => setTypeFilter(tab.k)}
              className={`px-3 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                typeFilter === tab.k ? 'bg-white text-[#0B1E45] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'ar' ? tab.ar : tab.fr}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowArchived(!showArchived)}
          className={btnSecondary}
        >
          {showArchived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
          <span>{showArchived ? t(lang, 'عرض البرامج النشطة', 'Voir actifs') : t(lang, 'الأرشيف', 'Archives')}</span>
        </button>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map((p) => {
            const pct = p.maxSeats > 0 ? Math.min(100, Math.round((p.enrolledCount / p.maxSeats) * 100)) : 0;
            return (
              <div key={p.id} className="bg-white border border-slate-200 rounded-md p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-[11px] font-mono text-slate-500">{p.code} · {labelOf(CATEGORY_LABELS, p.category, lang)}</span>
                    <span className="text-[11px] font-semibold text-[#5B4BE0]">
                      {p.status === 'archived' ? t(lang, 'مؤرشف', 'Archivé') : t(lang, 'نشط', 'Actif')}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#0B1E45]">{lang === 'ar' ? p.titleAr : p.titleFr}</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {p.durationWeeks} {t(lang, 'أسابيع', 'sem.')} · {p.totalHours} {t(lang, 'ساعة', 'h')}
                    {p.trainerNameAr ? ` · ${lang === 'ar' ? p.trainerNameAr : p.trainerNameFr}` : ''}
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-500">{t(lang, 'المقاعد المحجوزة', 'Places occupées')}</span>
                      <span className="font-mono tabular-nums font-semibold">{p.enrolledCount} / {p.maxSeats}</span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-[#1342C4]" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-xs mt-2.5">
                      <span className="text-slate-500">{t(lang, 'معدل التقدم', 'Avancement')}</span>
                      <span className="font-mono tabular-nums">{p.avgCompletion}%</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-base font-bold font-mono tabular-nums text-[#1342C4]">{formatDzd(p.feeDzd, lang)}</div>
                    <div className="text-[10px] text-slate-400">
                      {p.billingCycle === 'monthly' ? t(lang, 'اشتراك شهري', 'Mensuel') : t(lang, 'كامل الدورة', 'Session complète')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {onNavigateDocuments && (
                      <button
                        type="button"
                        onClick={onNavigateDocuments}
                        className="p-1.5 text-slate-500 hover:text-[#1342C4] hover:bg-slate-100 rounded cursor-pointer"
                        title={t(lang, 'إصدار شهادات', 'Certificats')}
                      >
                        <Award className="w-4 h-4" />
                      </button>
                    )}
                    {editable && (
                      <button
                        type="button"
                        onClick={() => toggleStatus(p, p.status === 'archived' ? 'active' : 'archived')}
                        className="text-xs font-semibold text-slate-600 hover:text-[#0B1E45] hover:underline cursor-pointer"
                      >
                        {p.status === 'archived' ? t(lang, 'استعادة', 'Restaurer') : t(lang, 'أرشفة', 'Archiver')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Dynamic Training Creation Modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title={t(lang, 'إنشاء برنامج تكوين أو تعليم جديد', 'Créer une nouvelle formation')}
        subtitle={t(lang, 'يُحفظ البرنامج مباشرة في قاعدة البيانات ويصبح متاحاً للتسجيل والفوترة فوراً', 'Ajouté dynamiquement au catalogue et disponible immédiatement')}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>{t(lang, 'عنوان البرنامج (عربي) *', 'Titre (Arabe) *')}</label>
              <input required value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'عنوان البرنامج (فرنسي) *', 'Titre (Français) *')}</label>
              <input required value={form.titleFr} onChange={(e) => setForm({ ...form, titleFr: e.target.value })} className={inputCls} dir="ltr" />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'النوع', 'Type')}</label>
              <select value={form.programType} onChange={(e) => setForm({ ...form, programType: e.target.value })} className={inputCls}>
                <option value="training">{t(lang, 'تكوين مهني', 'Formation professionnelle')}</option>
                <option value="languages">{t(lang, 'لغات حية', 'Langues')}</option>
                <option value="education">{t(lang, 'تعليم ودعم مدرسي', 'Soutien scolaire')}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'التخصص', 'Catégorie')}</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls}>
                {TRAINING_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{labelOf(CATEGORY_LABELS, c, lang)}</option>
                ))}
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
              <label className={labelCls}>{t(lang, 'المكون / الأستاذ', 'Formateur / Enseignant')}</label>
              <select value={form.trainerId} onChange={(e) => setForm({ ...form, trainerId: e.target.value })} className={inputCls}>
                <option value="">{t(lang, '— غير محدد بعد —', '— À assigner —')}</option>
                {employees.map((em) => (
                  <option key={em.id} value={em.id}>{lang === 'ar' ? em.fullNameAr : em.fullNameFr}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الرسوم (دج) *', 'Tarif (DZD) *')}</label>
              <input type="number" min="0" required value={form.feeDzd} onChange={(e) => setForm({ ...form, feeDzd: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'نمط الفوترة', 'Facturation')}</label>
              <select value={form.billingCycle} onChange={(e) => setForm({ ...form, billingCycle: e.target.value })} className={inputCls}>
                <option value="course">{t(lang, 'رسوم كاملة للدورة', 'Forfait session')}</option>
                <option value="monthly">{t(lang, 'اشتراك شهري', 'Mensuel')}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'المدة (أسابيع)', 'Durée (semaines)')}</label>
              <input type="number" min="1" required value={form.durationWeeks} onChange={(e) => setForm({ ...form, durationWeeks: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الحجم الساعي', 'Volume horaire')}</label>
              <input type="number" min="1" required value={form.totalHours} onChange={(e) => setForm({ ...form, totalHours: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'عدد المقاعد', 'Capacité (places)')}</label>
              <input type="number" min="1" required value={form.maxSeats} onChange={(e) => setForm({ ...form, maxSeats: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'وصف مختصر', 'Description')}</label>
            <textarea rows={2} value={form.descriptionAr} onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setShowCreate(false)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
            <button type="submit" className={btnPrimary}>{t(lang, 'إنشاء البرنامج', 'Créer')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
