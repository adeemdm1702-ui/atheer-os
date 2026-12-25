import React, { useEffect, useState } from 'react';
import { Award, Printer, FileCheck } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { formatDzd, t, type Lang } from '../lib/i18n.ts';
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
  branchFilter: string;
  onPrint: (payload: PrintPayload) => void;
}

export const DocumentsView: React.FC<Props> = ({ lang, branchFilter, onPrint }) => {
  const [data, setData] = useState<any | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showIssue, setShowIssue] = useState(false);

  const [form, setForm] = useState({
    studentId: '',
    programId: '',
    language: 'ar',
    certType: 'training',
    levelLabel: 'ممتاز',
    trainerName: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const [dRes, sRes, pRes] = await Promise.all([
        apiRequest(`/api/documents?branchId=${branchFilter}`),
        apiRequest(`/api/students?branchId=${branchFilter}`),
        apiRequest(`/api/programs?branchId=${branchFilter}`),
      ]);
      setData(dRes);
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

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiRequest('/api/certificates', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          studentId: Number(form.studentId),
          programId: Number(form.programId),
        }),
      });
      setShowIssue(false);
      setSuccess(t(lang, `تم إصدار الشهادة: ${res.certificate.certificateCode}`, `Certificat émis : ${res.certificate.certificateCode}`));
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="animate-atheer-in">
      <SectionHeader
        title={t(lang, 'الوثائق والشهادات الرسمية', 'Documents & Certificats')}
        subtitle={t(lang, 'إصدار وطباعة الشهادات (عربية، فرنسية، ألمانية، إنجليزية) وإيصالات الدفع ووثائق التسجيل', 'Certificats multilingues (AR/FR/DE/EN), reçus de paiement et attestations')}
        actions={
          <button
            type="button"
            onClick={() => {
              setForm((prev) => ({
                ...prev,
                studentId: students[0]?.id ? String(students[0].id) : '',
                programId: programs[0]?.id ? String(programs[0].id) : '',
              }));
              setShowIssue(true);
            }}
            className={btnPrimary}
          >
            <Award className="w-3.5 h-3.5" />
            <span>{t(lang, 'إصدار شهادة جديدة', 'Émettre un certificat')}</span>
          </button>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {/* Reference Preview Card inspired by Atheer's real German B2 certificate */}
      <div className="bg-white border border-slate-200 rounded-md p-4 mb-6 flex flex-col sm:flex-row items-center gap-4">
        <img
          src="/assets/aistudio/1798226304298_3754371f.jpg"
          alt="Athir Schule Certificates"
          className="w-36 h-24 rounded object-cover border border-slate-200 shrink-0"
          referrerPolicy="no-referrer"
        />
        <div>
          <h3 className="text-sm font-bold text-[#0B1E45]">
            {t(lang, 'نماذج شهادات مجمع أثير المعتمدة (Athir Schule Tiaret)', 'Modèles de certificats officiels Atheer')}
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            {t(
              lang,
              'تدعم المنظومة طباعة شهادات اللغات الألمانية والإنجليزية والفرنسية وشهادات التكوين المهني باللغة العربية مباشرة بتنسيق A4 جاهز للطباعة.',
              'Impression directe au format A4 des certificats en arabe, français, allemand (Zertifikat) et anglais.'
            )}
          </p>
        </div>
      </div>

      {loading || !data ? (
        <TableSkeleton rows={5} />
      ) : (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-bold text-[#0B1E45] flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-[#1342C4]" />
              <span>{t(lang, 'سجل الشهادات الصادرة', 'Certificats émis')}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4 text-start">{t(lang, 'الرمز', 'Code')}</th>
                    <th className="py-2.5 px-4 text-start">{t(lang, 'الطالب / البرنامج', 'Apprenant / Programme')}</th>
                    <th className="py-2.5 px-4 text-start">{t(lang, 'اللغة', 'Langue')}</th>
                    <th className="py-2.5 px-4 text-end">{t(lang, 'طباعة', 'Action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.certificates.map((c: any) => (
                    <tr key={c.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">{c.certificateCode}</td>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-[#0B1E45]">{lang === 'ar' ? c.studentNameAr : c.studentNameFr}</div>
                        <div className="text-[11px] text-slate-500">{lang === 'ar' ? c.programTitleAr : c.programTitleFr}</div>
                      </td>
                      <td className="py-2.5 px-4 font-mono uppercase">{c.language}{c.levelLabel ? ` · ${c.levelLabel}` : ''}</td>
                      <td className="py-2.5 px-4 text-end">
                        <button
                          type="button"
                          onClick={() => onPrint({ kind: 'certificate', certificate: c })}
                          className="text-[#1342C4] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          {t(lang, 'معاينة وطباعة', 'Imprimer')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-bold text-[#0B1E45]">
              {t(lang, 'إيصالات الدفع الجاهزة للطباعة', 'Reçus de paiement récents')}
            </div>
            <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto text-xs">
              {data.recentReceipts.slice(0, 12).map((p: any) => (
                <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono font-semibold text-slate-700">{p.reference}</div>
                    <div className="text-[11px] text-slate-500 truncate max-w-[180px]">{p.payerName} · {p.paidDate}</div>
                  </div>
                  <div className="text-end shrink-0">
                    <div className="font-mono font-bold tabular-nums">{formatDzd(p.amountDzd, lang)}</div>
                    <button
                      type="button"
                      onClick={() => onPrint({ kind: 'receipt', payment: p })}
                      className="text-[#1342C4] font-semibold hover:underline cursor-pointer"
                    >
                      {t(lang, 'طباعة الوصل', 'Imprimer')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <Modal open={showIssue} onClose={() => setShowIssue(false)} title={t(lang, 'إصدار شهادة رسمية جديدة', 'Émettre un certificat')} size="md">
        <form onSubmit={handleIssue} className="space-y-4">
          <div>
            <label className={labelCls}>{t(lang, 'الطالب / المتربص *', 'Apprenant *')}</label>
            <select required value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} className={inputCls}>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.fullNameAr} — {s.fullNameFr}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'البرنامج *', 'Programme *')}</label>
            <select required value={form.programId} onChange={(e) => setForm({ ...form, programId: e.target.value })} className={inputCls}>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>{lang === 'ar' ? p.titleAr : p.titleFr}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'لغة الشهادة', 'Langue')}</label>
              <select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} className={inputCls}>
                <option value="ar">العربية (AR)</option>
                <option value="fr">Français (FR)</option>
                <option value="de">Deutsch (Zertifikat)</option>
                <option value="en">English (Certificate)</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'المستوى / التقدير', 'Niveau / Mention')}</label>
              <input value={form.levelLabel} onChange={(e) => setForm({ ...form, levelLabel: e.target.value })} className={inputCls} placeholder="B2 / ممتاز" />
            </div>
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'اسم الأستاذ / المكون', 'Nom du formateur')}</label>
            <input value={form.trainerName} onChange={(e) => setForm({ ...form, trainerName: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setShowIssue(false)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
            <button type="submit" className={btnPrimary}>{t(lang, 'إصدار وحفظ الشهادة', 'Émettre')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
