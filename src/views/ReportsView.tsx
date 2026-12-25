import React, { useEffect, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Download, Printer } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { CATEGORY_LABELS, formatDzd, labelOf, t, type Lang } from '../lib/i18n.ts';
import { ErrorBanner, KpiTile, SectionHeader, TableSkeleton, btnPrimary, btnSecondary } from '../components/UI.tsx';
import type { PrintPayload } from '../components/PrintSheet.tsx';

interface Props {
  lang: Lang;
  branchFilter: string;
  onPrint: (payload: PrintPayload) => void;
}

export const ReportsView: React.FC<Props> = ({ lang, branchFilter, onPrint }) => {
  const [from, setFrom] = useState('2026-01-01');
  const [to, setTo] = useState('2027-12-31');
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ branchId: branchFilter, from, to });
      const res = await apiRequest(`/api/reports?${qs.toString()}`);
      setData(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [branchFilter, from, to]);

  const exportCsv = () => {
    if (!data) return;
    const headers = ['Code', 'Program', 'Type', 'Enrolled', 'Seats', 'Occupancy%', 'CollectedDZD', 'OutstandingDZD'];
    const lines = [headers.join(',')];
    for (const p of data.programPerformance) {
      lines.push([p.code, `"${p.titleFr}"`, p.programType, p.enrolled, p.seats, p.occupancy, p.collectedDzd, p.outstandingDzd].join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atheer-os-report-${from}-${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-atheer-in">
      <SectionHeader
        title={t(lang, 'التقارير والتحليلات المؤسسية', 'Rapports & Analyses')}
        subtitle={t(lang, 'تحليل الإيرادات، المصاريف، أداء التكوينات، حضور الروضة ومقارنة الفروع', 'Revenus, charges, occupation formations, présences crèche et comparaison agences')}
        actions={
          <>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md" />
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md" />
            <button type="button" onClick={exportCsv} disabled={!data} className={btnSecondary}>
              <Download className="w-3.5 h-3.5" />
              <span>{t(lang, 'تصدير CSV', 'Export CSV')}</span>
            </button>
            <button
              type="button"
              disabled={!data}
              onClick={() =>
                data &&
                onPrint({
                  kind: 'report',
                  title: t(lang, 'التقرير المالي والتشغيلي — مجمع أثير', 'Rapport financier & opérationnel — Atheer'),
                  subtitle: `${from} → ${to}`,
                  generatedAt: new Date().toISOString().slice(0, 10),
                  rows: [
                    { label: t(lang, 'إجمالي الإيرادات', 'Revenus totaux'), value: formatDzd(data.totals.revenueDzd, lang) },
                    { label: t(lang, 'إجمالي المصاريف', 'Dépenses totales'), value: formatDzd(data.totals.expensesDzd, lang) },
                    { label: t(lang, 'صافي النتيجة', 'Résultat net'), value: formatDzd(data.totals.revenueDzd - data.totals.expensesDzd, lang) },
                    { label: t(lang, 'الأرصدة المتبقية', 'Restes à recouvrer'), value: formatDzd(data.totals.outstandingDzd, lang) },
                    { label: t(lang, 'عدد الطلبة', 'Apprenants'), value: String(data.totals.students) },
                    { label: t(lang, 'نسبة الحضور', 'Taux présence'), value: `${data.totals.attendanceRate}%` },
                  ],
                })
              }
              className={btnPrimary}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t(lang, 'طباعة A4', 'Imprimer A4')}</span>
            </button>
          </>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading || !data ? (
        <TableSkeleton rows={6} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KpiTile label={t(lang, 'الإيرادات للفترة', 'Revenus période')} value={formatDzd(data.totals.revenueDzd, lang)} tone="royal" />
            <KpiTile label={t(lang, 'المصاريف للفترة', 'Dépenses période')} value={formatDzd(data.totals.expensesDzd, lang)} />
            <KpiTile label={t(lang, 'معدل حضور الطلبة', 'Présence élèves')} value={`${data.totals.attendanceRate}%`} />
            <KpiTile label={t(lang, 'معدل حضور الروضة', 'Présence crèche')} value={`${data.totals.kgAttendanceRate}%`} tone="violet" />
          </div>

          <div className="grid lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-md p-5">
              <h3 className="text-sm font-bold text-[#0B1E45] mb-3">{t(lang, 'الإيرادات حسب النشاط', 'Revenus par activité')}</h3>
              <div className="h-56 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.revenueByCategory.map((r: any) => ({ ...r, label: labelOf(CATEGORY_LABELS, r.category, lang) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                    <Tooltip formatter={(val: any) => formatDzd(Number(val), lang)} />
                    <Bar dataKey="amount" fill="#1342C4" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-md p-5">
              <h3 className="text-sm font-bold text-[#0B1E45] mb-3">{t(lang, 'المصاريف حسب الفئة', 'Dépenses par catégorie')}</h3>
              <div className="h-56 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.expensesByCategory.map((r: any) => ({ ...r, label: labelOf(CATEGORY_LABELS, r.category, lang) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                    <Tooltip formatter={(val: any) => formatDzd(Number(val), lang)} />
                    <Bar dataKey="amount" fill="#5B4BE0" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-bold text-[#0B1E45]">
              {t(lang, 'أداء البرامج ونسب الامتلاء والتحصيل', 'Performance & taux d’occupation par programme')}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4 text-start">{t(lang, 'البرنامج', 'Programme')}</th>
                    <th className="py-2.5 px-4 text-end">{t(lang, 'المسجلون / السعة', 'Inscrits')}</th>
                    <th className="py-2.5 px-4 text-end">{t(lang, 'نسبة الامتلاء', 'Occupation')}</th>
                    <th className="py-2.5 px-4 text-end">{t(lang, 'المحصل', 'Encaissé')}</th>
                    <th className="py-2.5 px-4 text-end">{t(lang, 'المتبقي', 'Reste')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.programPerformance.map((p: any) => (
                    <tr key={p.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-2.5 px-4 font-semibold text-[#0B1E45]">{lang === 'ar' ? p.titleAr : p.titleFr}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-end">{p.enrolled} / {p.seats}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-end">{p.occupancy}%</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-end text-emerald-700 font-semibold">{formatDzd(p.collectedDzd, lang)}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-end text-red-700">{formatDzd(p.outstandingDzd, lang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
