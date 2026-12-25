import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Plus, Receipt, UserPlus, BookOpen, Calendar, ArrowUpRight, Bell } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { CATEGORY_LABELS, DAY_LABELS, formatDzd, labelOf, t, type Lang } from '../lib/i18n.ts';
import type { ModuleKey } from '../shared/rbac.ts';
import { ErrorBanner, KpiTile, SectionHeader, TableSkeleton, btnPrimary, btnSecondary } from '../components/UI.tsx';
import type { PrintPayload } from '../components/PrintSheet.tsx';

interface Props {
  lang: Lang;
  branchFilter: string;
  onNavigate: (mod: ModuleKey) => void;
  onPrint: (payload: PrintPayload) => void;
  onQuickAction: (action: 'new_student' | 'new_payment' | 'new_program') => void;
}

const PIE_COLORS = ['#1342C4', '#5B4BE0', '#0B1E45', '#3B82F6', '#64748B', '#0EA5E9'];

export const DashboardView: React.FC<Props> = ({ lang, branchFilter, onNavigate, onPrint, onQuickAction }) => {
  const [rangeDays, setRangeDays] = useState(180);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ branchId: branchFilter, rangeDays: String(rangeDays) });
      const res = await apiRequest(`/api/dashboard?${qs.toString()}`);
      setData(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [branchFilter, rangeDays]);

  return (
    <div className="animate-atheer-in">
      <SectionHeader
        title={t(lang, 'لوحة القيادة التنفيذية', 'Tableau de bord exécutif')}
        subtitle={t(
          lang,
          'ملخص الأداء المؤسسي لمجمع أثير تيارت · بيانات عرض تجريبية مترابطة',
          'Synthèse opérationnelle du Complexe Atheer Tiaret · Données de démonstration'
        )}
        actions={
          <>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md border border-slate-200">
              {[
                { v: 30, ar: '30 يوم', fr: '30 j' },
                { v: 90, ar: '90 يوم', fr: '90 j' },
                { v: 180, ar: '6 أشهر', fr: '6 mois' },
                { v: 365, ar: 'سنة', fr: '1 an' },
              ].map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setRangeDays(opt.v)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                    rangeDays === opt.v ? 'bg-white text-[#0B1E45] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang === 'ar' ? opt.ar : opt.fr}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => onQuickAction('new_student')} className={btnPrimary}>
              <UserPlus className="w-3.5 h-3.5" />
              <span>{t(lang, 'تسجيل طالب', 'Inscrire élève')}</span>
            </button>
            <button type="button" onClick={() => onQuickAction('new_payment')} className={btnSecondary}>
              <Receipt className="w-3.5 h-3.5" />
              <span>{t(lang, 'تحصيل دفعة', 'Encaisser')}</span>
            </button>
          </>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading || !data ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="h-24 bg-white border border-slate-200 rounded-md animate-pulse" />
            ))}
          </div>
          <TableSkeleton rows={5} />
        </div>
      ) : (
        <div className="space-y-6">
          {/* 10 KPIs linked directly to their detailed modules */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <KpiTile
              label={t(lang, 'إجمالي المتكونين النشطين', 'Apprenants actifs')}
              value={data.kpis.activeLearners}
              hint={t(lang, 'عرض قائمة الطلبة', 'Voir les apprenants')}
              onClick={() => onNavigate('students')}
              tone="royal"
            />
            <KpiTile
              label={t(lang, 'تسجيلات جديدة (30 يوم)', 'Nouvelles inscriptions')}
              value={data.kpis.newRegistrations}
              hint={t(lang, 'آخر شهر', '30 derniers jours')}
              onClick={() => onNavigate('students')}
            />
            <KpiTile
              label={t(lang, 'برامج التكوين والتعليم', 'Programmes actifs')}
              value={data.kpis.activePrograms}
              hint={t(lang, 'التعليم والتكوين', 'Éducation & Formation')}
              onClick={() => onNavigate('training')}
              tone="violet"
            />
            <KpiTile
              label={t(lang, 'الأساتذة والموظفون', 'Enseignants & staff')}
              value={data.kpis.totalStaff}
              hint={t(lang, 'الموارد البشرية', 'Ressources humaines')}
              onClick={() => onNavigate('hr')}
            />
            <KpiTile
              label={t(lang, 'أطفال روضة أثير', 'Enfants crèche')}
              value={data.kpis.kindergartenChildren}
              hint={t(lang, 'ملف الروضة', 'Module crèche')}
              onClick={() => onNavigate('kindergarten')}
            />
            <KpiTile
              label={t(lang, 'إجمالي الإيرادات', 'Revenus totaux')}
              value={formatDzd(data.kpis.totalRevenueDzd, lang)}
              hint={t(lang, 'دفعات موثقة', 'Paiements vérifiés')}
              onClick={() => onNavigate('finance')}
              tone="royal"
            />
            <KpiTile
              label={t(lang, 'الأرصدة المستحقة', 'Impayés / Soldes')}
              value={formatDzd(data.kpis.outstandingDzd, lang)}
              hint={t(lang, 'متابعة التحصيل', 'Recouvrement')}
              onClick={() => onNavigate('finance')}
              tone={data.kpis.outstandingDzd > 0 ? 'danger' : 'default'}
            />
            <KpiTile
              label={t(lang, 'مصاريف التشغيل', 'Charges exploitation')}
              value={formatDzd(data.kpis.expensesDzd, lang)}
              hint={t(lang, 'مصروفات معتمدة', 'Dépenses approuvées')}
              onClick={() => onNavigate('finance')}
            />
            <KpiTile
              label={t(lang, 'صافي التدفق المالي', 'Résultat net')}
              value={formatDzd(data.kpis.netCashflowDzd, lang)}
              hint={t(lang, 'التقارير المالية', 'Rapports financiers')}
              onClick={() => onNavigate('reports')}
            />
            <KpiTile
              label={t(lang, 'نسبة الحضور العامة', 'Taux de présence')}
              value={`${data.kpis.attendanceRate}%`}
              hint={t(lang, 'التعليم والبكالوريا', 'Suivi présences')}
              onClick={() => onNavigate('education')}
            />
          </div>

          {/* Primary Charts Row */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-md p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-bold text-[#0B1E45]">
                    {t(lang, 'تطور الإيرادات والمصاريف (دج)', 'Évolution Revenus vs Dépenses (DZD)')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {t(lang, 'مقارنة شهرية بالعمليات المعتمدة', 'Comparaison mensuelle des écritures validées')}
                  </p>
                </div>
                <button type="button" onClick={() => onNavigate('reports')} className="text-xs font-semibold text-[#1342C4] hover:underline flex items-center gap-1 cursor-pointer">
                  <span>{t(lang, 'التقرير المفصل', 'Détails')}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="h-64 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.revenueTrend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                    <Tooltip formatter={(val: any) => formatDzd(Number(val), lang)} />
                    <Area type="monotone" dataKey="revenue" name={t(lang, 'الإيرادات', 'Revenus')} stroke="#1342C4" fill="#1342C4" fillOpacity={0.14} strokeWidth={2} />
                    <Area type="monotone" dataKey="expenses" name={t(lang, 'المصاريف', 'Dépenses')} stroke="#5B4BE0" fill="#5B4BE0" fillOpacity={0.1} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-md p-5">
              <h2 className="text-sm font-bold text-[#0B1E45]">
                {t(lang, 'توزيع الإيرادات حسب النشاط', 'Répartition par activité')}
              </h2>
              <p className="text-xs text-slate-500 mb-3">
                {t(lang, 'نسب التحصيل المالي حسب القطاع', 'Part des encaissements par pôle')}
              </p>
              <div className="h-44 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.activityDistribution}
                      dataKey="amount"
                      nameKey="category"
                      innerRadius={42}
                      outerRadius={70}
                      paddingAngle={2}
                    >
                      {data.activityDistribution.map((_: any, i: number) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: any) => formatDzd(Number(val), lang)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 mt-2">
                {data.activityDistribution.map((item: any, i: number) => (
                  <div key={item.category} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                      {labelOf(CATEGORY_LABELS, item.category, lang)}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#0B1E45]">
                      {formatDzd(item.amount, lang)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Secondary Charts: Registration Trend & Branch Performance */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-md p-5">
              <h2 className="text-sm font-bold text-[#0B1E45] mb-1">
                {t(lang, 'منحى التسجيلات الجديدة', 'Tendance des inscriptions')}
              </h2>
              <p className="text-xs text-slate-500 mb-4">{t(lang, 'عدد المتكونين المسجلين شهرياً', 'Inscriptions mensuelles')}</p>
              <div className="h-48 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.registrationTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar dataKey="count" name={t(lang, 'تسجيلات', 'Inscriptions')} fill="#1342C4" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-md p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-bold text-[#0B1E45]">{t(lang, 'أداء الفروع النشطة', 'Performance des agences')}</h2>
                  <p className="text-xs text-slate-500">{t(lang, 'تيارت المقر الرئيسي وطريق الجزائر · السوقر جاهز للتوسعة', 'Tiaret Siège & Route d’Alger · Sougueur prêt')}</p>
                </div>
                <button type="button" onClick={() => onNavigate('settings')} className="text-xs font-semibold text-[#1342C4] hover:underline cursor-pointer">
                  {t(lang, 'إدارة الفروع', 'Agences')}
                </button>
              </div>
              <div className="space-y-4">
                {data.branchPerformance.map((bp: any) => (
                  <div key={bp.branchId} className="pb-4 border-b border-slate-100 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <div>
                        <span className="font-semibold text-[#0B1E45]">{lang === 'ar' ? bp.nameAr : bp.nameFr}</span>
                        <span className="text-xs text-slate-500 ms-2 font-mono">{bp.code}</span>
                      </div>
                      <span className="font-mono font-bold tabular-nums text-[#1342C4]">{formatDzd(bp.revenueDzd, lang)}</span>
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-3">
                      <span>{bp.studentsCount} {t(lang, 'طالب نشط', 'apprenants actifs')}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t(lang, 'فرع مشغل', 'Agence active')}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap gap-2">
                <button type="button" onClick={() => onQuickAction('new_program')} className={btnSecondary}>
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{t(lang, 'برنامج تكوين جديد', 'Nouvelle formation')}</span>
                </button>
                <button type="button" onClick={() => onNavigate('scheduling')} className={btnSecondary}>
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{t(lang, 'الجدول الأسبوعي', 'Planning')}</span>
                </button>
                <button type="button" onClick={() => onQuickAction('new_student')} className={btnSecondary}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t(lang, 'طالب جديد', 'Nouvel élève')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Operational Lists: Recent Transactions, Upcoming Sessions, Notifications */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0B1E45]">{t(lang, 'أحدث العمليات المالية', 'Transactions récentes')}</h2>
                <button type="button" onClick={() => onNavigate('finance')} className="text-xs font-semibold text-[#1342C4] hover:underline cursor-pointer">
                  {t(lang, 'عرض الكل', 'Tout voir')}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-4 text-start font-semibold">{t(lang, 'المرجع', 'Référence')}</th>
                      <th className="py-2.5 px-4 text-start font-semibold">{t(lang, 'الدافع', 'Payeur')}</th>
                      <th className="py-2.5 px-4 text-end font-semibold">{t(lang, 'المبلغ', 'Montant')}</th>
                      <th className="py-2.5 px-4 text-end font-semibold">{t(lang, 'إيصال', 'Reçu')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentTransactions.map((p: any) => (
                      <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">{p.reference}</td>
                        <td className="py-2.5 px-4 font-medium text-[#0B1E45] truncate max-w-[140px]">{p.payerName}</td>
                        <td className={`py-2.5 px-4 font-mono tabular-nums font-semibold text-end ${p.amountDzd < 0 ? 'text-red-600' : 'text-slate-900'}`}>
                          {formatDzd(p.amountDzd, lang)}
                        </td>
                        <td className="py-2.5 px-4 text-end">
                          <button
                            type="button"
                            onClick={() => onPrint({ kind: 'receipt', payment: p })}
                            className="text-[#1342C4] hover:underline font-semibold cursor-pointer"
                          >
                            {t(lang, 'طباعة', 'PDF')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-3 bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0B1E45]">{t(lang, 'الحصص القادمة', 'Sessions à venir')}</h2>
                <button type="button" onClick={() => onNavigate('scheduling')} className="text-xs font-semibold text-[#1342C4] hover:underline cursor-pointer">
                  {t(lang, 'الجدول', 'Voir')}
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {data.upcomingSessions.slice(0, 5).map((s: any) => (
                  <div key={s.id} className="px-4 py-3">
                    <div className="text-xs font-semibold text-[#0B1E45] truncate">{lang === 'ar' ? s.nameAr : s.nameFr}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>{labelOf(DAY_LABELS, s.dayOfWeek, lang)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{s.startTime}–{s.endTime}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lang === 'ar' ? s.roomNameAr : s.roomNameFr}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-3 bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0B1E45] flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-[#1342C4]" />
                  <span>{t(lang, 'الإشعارات', 'Alertes')}</span>
                </h2>
                <button type="button" onClick={() => onNavigate('notifications')} className="text-xs font-semibold text-[#1342C4] hover:underline cursor-pointer">
                  {t(lang, 'الكل', 'Tout')}
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {data.notifications.slice(0, 4).map((n: any) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => n.linkModule && onNavigate(n.linkModule)}
                    className="w-full text-start px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-[#0B1E45] truncate">{lang === 'ar' ? n.titleAr : n.titleFr}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{lang === 'ar' ? n.messageAr : n.messageFr}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
