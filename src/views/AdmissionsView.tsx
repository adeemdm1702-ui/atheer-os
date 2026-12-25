import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Megaphone,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  APPLICATION_STATUS_LABELS,
  labelOf,
  t,
  type Lang,
} from '../lib/i18n.ts';
import {
  btnDanger,
  btnPrimary,
  btnSecondary,
  EmptyState,
  ErrorBanner,
  inputCls,
  KpiTile,
  labelCls,
  Modal,
  SectionHeader,
  SuccessBanner,
  TableSkeleton,
} from '../components/UI.tsx';

interface Props {
  lang: Lang;
  role: string;
  branchFilter: string;
  onOpenPortalPreview?: (target: 'learner' | 'parent' | 'public') => void;
}

const TRACK_LABELS: Record<string, { ar: string; fr: string }> = {
  education: { ar: 'التعليم والبكالوريا', fr: 'Éducation & BAC' },
  training: { ar: 'التكوين المهني', fr: 'Formation Pro' },
  languages: { ar: 'اللغات الحية', fr: 'Langues' },
  kindergarten: { ar: 'روضة أثير', fr: 'Crèche Atheer' },
  general: { ar: 'استفسار عام', fr: 'Information générale' },
};

const EXT_ROLE_LABELS: Record<string, { ar: string; fr: string }> = {
  student: { ar: 'تلميذ / طالب', fr: 'Élève / Étudiant' },
  trainee: { ar: 'متربص تكوين', fr: 'Stagiaire' },
  parent: { ar: 'ولي أمر (روضة)', fr: 'Parent (crèche)' },
};

const AUDIENCE_LABELS: Record<string, { ar: string; fr: string }> = {
  public: { ar: 'الموقع العام', fr: 'Site public' },
  all: { ar: 'الجميع', fr: 'Tous les portails' },
  students: { ar: 'الطلبة والتلاميذ', fr: 'Élèves & Étudiants' },
  trainees: { ar: 'متربصو التكوين', fr: 'Stagiaires' },
  parents: { ar: 'أولياء الروضة', fr: 'Parents crèche' },
};

const STATUS_TEXT_COLOR: Record<string, string> = {
  submitted: 'text-[#1342C4]',
  under_review: 'text-amber-700',
  needs_info: 'text-orange-700',
  approved: 'text-emerald-700',
  rejected: 'text-red-700',
};

export const AdmissionsView: React.FC<Props> = ({ lang, role, branchFilter, onOpenPortalPreview }) => {
  const [tab, setTab] = useState<'applications' | 'accounts' | 'announcements'>('applications');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [applications, setApplications] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [externalAccounts, setExternalAccounts] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [children, setChildren] = useState<any[]>([]);

  const [statusFilter, setStatusFilter] = useState('all');
  const [trackFilter, setTrackFilter] = useState('all');
  const [query, setQuery] = useState('');

  const [selectedApp, setSelectedApp] = useState<any | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'under_review' | 'needs_info' | 'approved' | 'rejected'>('approved');
  const [staffNotes, setStaffNotes] = useState('');
  const [linkChildId, setLinkChildId] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [issuedInvite, setIssuedInvite] = useState<{ email: string; setupToken: string; role: string } | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteRole, setInviteRole] = useState<'student' | 'trainee' | 'parent'>('student');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteNameAr, setInviteNameAr] = useState('');
  const [inviteNameFr, setInviteNameFr] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteStudentId, setInviteStudentId] = useState('');
  const [inviteChildId, setInviteChildId] = useState('');
  const [submittingInvite, setSubmittingInvite] = useState(false);

  const [annOpen, setAnnOpen] = useState(false);
  const [annAudience, setAnnAudience] = useState<'public' | 'all' | 'students' | 'trainees' | 'parents'>('public');
  const [annCategory, setAnnCategory] = useState<'general' | 'exam' | 'schedule' | 'kindergarten' | 'registration'>('general');
  const [annTitleAr, setAnnTitleAr] = useState('');
  const [annTitleFr, setAnnTitleFr] = useState('');
  const [annBodyAr, setAnnBodyAr] = useState('');
  const [annBodyFr, setAnnBodyFr] = useState('');
  const [annPinned, setAnnPinned] = useState(false);
  const [submittingAnn, setSubmittingAnn] = useState(false);

  const canIssueInvite = ['general_director', 'branch_manager', 'secretary', 'kindergarten_supervisor'].includes(role);
  const canPublishAnn = ['general_director', 'branch_manager', 'secretary', 'kindergarten_supervisor'].includes(role);
  const canToggleAccounts = ['general_director', 'branch_manager'].includes(role);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = branchFilter !== 'all' ? `?branchId=${encodeURIComponent(branchFilter)}` : '';
      const res = await apiRequest(`/api/admissions/applications${qs}`);
      setApplications(res.applications || []);
      setAnnouncements(res.announcements || []);
      setExternalAccounts(res.externalAccounts || []);
      setStudents(res.students || []);
      setChildren(res.children || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load admissions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [branchFilter]);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return applications.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (trackFilter !== 'all' && a.track !== trackFilter) return false;
      if (!q) return true;
      return (
        a.reference.toLowerCase().includes(q) ||
        a.fullNameAr.toLowerCase().includes(q) ||
        a.fullNameFr.toLowerCase().includes(q) ||
        (a.phone || '').toLowerCase().includes(q) ||
        (a.email || '').toLowerCase().includes(q)
      );
    });
  }, [applications, statusFilter, trackFilter, query]);

  const openReviewModal = (app: any) => {
    setSelectedApp(app);
    setReviewDecision(app.status === 'submitted' ? 'approved' : app.status === 'needs_info' ? 'under_review' : 'approved');
    setStaffNotes(app.staffNotes || '');
    setLinkChildId(app.linkedChildId ? String(app.linkedChildId) : '');
    setError(null);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp) return;
    setSubmittingReview(true);
    setError(null);
    try {
      const res = await apiRequest(`/api/admissions/applications/${selectedApp.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          status: reviewDecision,
          staffNotes: staffNotes.trim() || undefined,
          linkChildId: selectedApp.track === 'kindergarten' && linkChildId ? Number(linkChildId) : undefined,
        }),
      });
      setSelectedApp(null);
      if (res.setupInvite) {
        setIssuedInvite(res.setupInvite);
      }
      setSuccess(
        res.duplicateMatched
          ? t(
              lang,
              'تمت الموافقة وربط الطلب بملف طالب موجود مسبقاً دون تكرار ودون تأكيد دفع تلقائي.',
              'Approuvé et relié à un dossier existant sans doublon ni paiement automatique.'
            )
          : res.note || t(lang, 'تم تحديث حالة الطلب بنجاح.', 'Décision enregistrée avec succès.')
      );
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Review failed');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleIssueInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingInvite(true);
    setError(null);
    try {
      const res = await apiRequest('/api/admissions/issue-portal-invite', {
        method: 'POST',
        body: JSON.stringify({
          role: inviteRole,
          email: inviteEmail.trim(),
          fullNameAr: inviteNameAr.trim(),
          fullNameFr: inviteNameFr.trim(),
          phone: invitePhone.trim() || undefined,
          linkedStudentId: inviteRole !== 'parent' && inviteStudentId ? Number(inviteStudentId) : undefined,
          linkedChildId: inviteRole === 'parent' && inviteChildId ? Number(inviteChildId) : undefined,
        }),
      });
      setInviteOpen(false);
      setIssuedInvite({ email: res.email, setupToken: res.setupToken, role: res.role });
      setInviteEmail('');
      setInviteNameAr('');
      setInviteNameFr('');
      setInvitePhone('');
      setInviteStudentId('');
      setInviteChildId('');
      setSuccess(t(lang, 'تم إصدار رمز التفعيل المؤقت (صالح 7 أيام).', 'Code d’activation unique émis (valide 7 jours).'));
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to issue invite');
    } finally {
      setSubmittingInvite(false);
    }
  };

  const handleToggleAccount = async (acc: any) => {
    setError(null);
    try {
      await apiRequest(`/api/admissions/external-accounts/${acc.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !acc.isActive }),
      });
      setSuccess(
        !acc.isActive
          ? t(lang, 'تم تفعيل حساب البوابة.', 'Compte portail réactivé.')
          : t(lang, 'تم تعليق حساب البوابة.', 'Compte portail suspendu.')
      );
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Update failed');
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAnn(true);
    setError(null);
    try {
      await apiRequest('/api/admissions/announcements', {
        method: 'POST',
        body: JSON.stringify({
          audience: annAudience,
          category: annCategory,
          titleAr: annTitleAr.trim(),
          titleFr: annTitleFr.trim(),
          bodyAr: annBodyAr.trim(),
          bodyFr: annBodyFr.trim(),
          isPinned: annPinned,
        }),
      });
      setAnnOpen(false);
      setAnnTitleAr('');
      setAnnTitleFr('');
      setAnnBodyAr('');
      setAnnBodyFr('');
      setAnnPinned(false);
      setSuccess(t(lang, 'تم نشر الإعلان بنجاح.', 'Annonce publiée avec succès.'));
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Publish failed');
    } finally {
      setSubmittingAnn(false);
    }
  };

  const prefillInviteFromStudent = (studentIdStr: string) => {
    setInviteStudentId(studentIdStr);
    const s = students.find((x) => String(x.id) === studentIdStr);
    if (s) {
      setInviteNameAr(s.fullNameAr);
      setInviteNameFr(s.fullNameFr);
      setInvitePhone(s.phone || '');
      if (s.email) setInviteEmail(s.email);
    }
  };

  const prefillInviteFromChild = (childIdStr: string) => {
    setInviteChildId(childIdStr);
    const c = children.find((x) => String(x.id) === childIdStr);
    if (c) {
      setInviteNameAr(c.guardianName || '');
      setInviteNameFr(c.guardianName || '');
      setInvitePhone(c.guardianPhone || '');
    }
  };

  const copyToken = async (txt: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      setSuccess(t(lang, 'تم نسخ رمز التفعيل.', 'Code copié dans le presse-papiers.'));
    } catch {
      // ignore clipboard fallback
    }
  };

  const kpiSubmitted = applications.filter((a) => a.status === 'submitted').length;
  const kpiReview = applications.filter((a) => a.status === 'under_review' || a.status === 'needs_info').length;
  const kpiApproved = applications.filter((a) => a.status === 'approved').length;
  const kpiActiveAccounts = externalAccounts.filter((e) => e.activated && e.isActive).length;

  return (
    <div>
      <SectionHeader
        title={t(lang, 'طلبات التسجيل والبوابات الخارجية', 'Admissions & Portails externes')}
        subtitle={t(
          lang,
          'معالجة طلبات الموقع العام، ربط ملفات الطلبة دون تكرار، وإصدار دعوات بوابات المتكونين والأولياء.',
          'Traitement des demandes publiques, liaison sans doublon et gestion des accès portails.'
        )}
        actions={
          <div className="flex flex-wrap gap-2">
            {onOpenPortalPreview && (
              <button
                type="button"
                onClick={() => onOpenPortalPreview('public')}
                className={btnSecondary}
              >
                {t(lang, 'معاينة الموقع العام', 'Voir le site public')}
              </button>
            )}
            {canIssueInvite && (
              <button type="button" onClick={() => setInviteOpen(true)} className={btnPrimary}>
                <KeyRound className="w-3.5 h-3.5" />
                <span>{t(lang, 'دعوة بوابة جديدة', 'Inviter un compte portail')}</span>
              </button>
            )}
            {canPublishAnn && (
              <button type="button" onClick={() => setAnnOpen(true)} className={btnSecondary}>
                <Megaphone className="w-3.5 h-3.5" />
                <span>{t(lang, 'نشر إعلان', 'Publier une annonce')}</span>
              </button>
            )}
          </div>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {/* One-time Invite Reveal Banner */}
      {issuedInvite && (
        <div className="mb-6 bg-[#F0F4FF] border border-[#1342C4]/40 rounded-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 text-xs">
            <div className="font-bold text-[#0B1E45] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1342C4]" />
              <span>
                {t(
                  lang,
                  'رمز تفعيل أحادي الاستخدام — يُعرض مرة واحدة فقط',
                  'Code d’activation à usage unique — affiché une seule fois'
                )}
              </span>
            </div>
            <p className="text-slate-700">
              {t(lang, 'الحساب:', 'Compte :')}{' '}
              <span className="font-mono">{issuedInvite.email}</span> ·{' '}
              {labelOf(EXT_ROLE_LABELS, issuedInvite.role, lang)}
            </p>
            <div className="font-mono text-base font-bold tracking-wider text-[#1342C4] select-all pt-1">
              {issuedInvite.setupToken}
            </div>
            <p className="text-[11px] text-slate-600">
              {t(
                lang,
                'سلّم هذا الرمز للمعني لتفعيل حسابه واختيار كلمة مروره الخاصة عبر البوابة. (الإرسال التلقائي عبر SMTP غير مفعّل بعد).',
                'Transmettez ce code à l’utilisateur pour qu’il active son compte et choisisse son mot de passe. (Envoi SMTP automatique non configuré).'
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => copyToken(issuedInvite.setupToken)} className={btnPrimary}>
              <Copy className="w-3.5 h-3.5" />
              <span>{t(lang, 'نسخ الرمز', 'Copier')}</span>
            </button>
            <button type="button" onClick={() => setIssuedInvite(null)} className={btnSecondary}>
              {t(lang, 'إخفاء', 'Masquer')}
            </button>
          </div>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiTile
          label={t(lang, 'طلبات جديدة واردة', 'Nouvelles demandes')}
          value={kpiSubmitted}
          tone="royal"
          onClick={() => {
            setTab('applications');
            setStatusFilter('submitted');
          }}
        />
        <KpiTile
          label={t(lang, 'قيد الدراسة / استكمال', 'En étude / info requise')}
          value={kpiReview}
          onClick={() => {
            setTab('applications');
            setStatusFilter('all');
          }}
        />
        <KpiTile
          label={t(lang, 'طلبات مقبولة', 'Demandes approuvées')}
          value={kpiApproved}
          onClick={() => {
            setTab('applications');
            setStatusFilter('approved');
          }}
        />
        <KpiTile
          label={t(lang, 'حسابات بوابات مفعلة', 'Comptes portails actifs')}
          value={kpiActiveAccounts}
          tone="violet"
          onClick={() => setTab('accounts')}
        />
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 mb-6 overflow-x-auto">
        {(
          [
            { key: 'applications', label: t(lang, 'طلبات التسجيل والاستفسار', 'Demandes reçues'), count: applications.length },
            { key: 'accounts', label: t(lang, 'حسابات البوابات الخارجية', 'Comptes externes'), count: externalAccounts.length },
            { key: 'announcements', label: t(lang, 'الإعلانات المنشورة', 'Annonces'), count: announcements.length },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              tab === item.key
                ? 'border-[#1342C4] text-[#1342C4]'
                : 'border-transparent text-slate-600 hover:text-[#0B1E45]'
            }`}
          >
            {item.label} <span className="font-mono tabular-nums text-slate-400 ms-1">({item.count})</span>
          </button>
        ))}
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : tab === 'applications' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 rounded-md p-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(lang, 'بحث بالمرجع، الاسم، الهاتف أو البريد...', 'Rechercher par référence, nom, tél...')}
                className={`${inputCls} ps-9`}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md"
            >
              <option value="all">{t(lang, 'كل الحالات', 'Tous les statuts')}</option>
              <option value="submitted">{labelOf(APPLICATION_STATUS_LABELS, 'submitted', lang)}</option>
              <option value="under_review">{labelOf(APPLICATION_STATUS_LABELS, 'under_review', lang)}</option>
              <option value="needs_info">{labelOf(APPLICATION_STATUS_LABELS, 'needs_info', lang)}</option>
              <option value="approved">{labelOf(APPLICATION_STATUS_LABELS, 'approved', lang)}</option>
              <option value="rejected">{labelOf(APPLICATION_STATUS_LABELS, 'rejected', lang)}</option>
            </select>
            <select
              value={trackFilter}
              onChange={(e) => setTrackFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md"
            >
              <option value="all">{t(lang, 'كل المسارات', 'Tous les parcours')}</option>
              {Object.entries(TRACK_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v[lang]}
                </option>
              ))}
            </select>
          </div>

          {filteredApps.length === 0 ? (
            <EmptyState
              title={t(lang, 'لا توجد طلبات مطابقة', 'Aucune demande correspondante')}
              description={t(
                lang,
                'تظهر هنا تلقائياً جميع طلبات التسجيل والاستفسار الواردة من الموقع العام لمجمع أثير.',
                'Les demandes soumises depuis le site public apparaissent automatiquement ici.'
              )}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F4F6FA] text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-start px-4 py-3 font-semibold">{t(lang, 'المرجع', 'Référence')}</th>
                    <th className="text-start px-4 py-3 font-semibold">{t(lang, 'مقدم الطلب', 'Candidat')}</th>
                    <th className="text-start px-4 py-3 font-semibold">{t(lang, 'المسار / البرنامج', 'Parcours / Programme')}</th>
                    <th className="text-start px-4 py-3 font-semibold">{t(lang, 'الهاتف', 'Téléphone')}</th>
                    <th className="text-start px-4 py-3 font-semibold">{t(lang, 'الحالة', 'Statut')}</th>
                    <th className="text-end px-4 py-3 font-semibold">{t(lang, 'إجراء', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredApps.map((a) => (
                    <tr key={a.id} className="hover:bg-[#F8FAFF]">
                      <td className="px-4 py-3 align-top">
                        <div className="font-mono font-bold tabular-nums text-[#0B1E45]">{a.reference}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {a.applicationType === 'inquiry' ? t(lang, 'استفسار', 'Info') : t(lang, 'تسجيل', 'Inscription')}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-[#0B1E45]">
                          {lang === 'ar' ? a.fullNameAr : a.fullNameFr}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {a.email || t(lang, 'بدون بريد', 'Sans e-mail')}
                        </div>
                        {a.possibleDuplicateStudent && !a.linkedStudentId && (
                          <div className="text-[11px] text-amber-700 mt-1 font-medium">
                            {t(lang, 'تطابق محتمل مع:', 'Doublon potentiel :')}{' '}
                            <span className="font-mono">{a.possibleDuplicateStudent.studentCode}</span>
                          </div>
                        )}
                        {a.linkedStudentCode && (
                          <div className="text-[11px] text-emerald-700 mt-1 font-mono">
                            {t(lang, 'مربوط بالملف:', 'Lié :')} {a.linkedStudentCode}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-medium text-slate-800">{labelOf(TRACK_LABELS, a.track, lang)}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {lang === 'ar' ? a.programTitleAr || a.branchNameAr : a.programTitleFr || a.branchNameFr}
                        </div>
                        {a.applicantReply && (
                          <div className="text-[11px] text-[#1342C4] mt-1">
                            {t(lang, 'رد مقدم الطلب:', 'Réponse :')} {a.applicantReply}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top font-mono tabular-nums text-slate-700" dir="ltr">
                        {a.phone}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className={`font-semibold ${STATUS_TEXT_COLOR[a.status] || 'text-slate-700'}`}>
                          {labelOf(APPLICATION_STATUS_LABELS, a.status, lang)}
                        </div>
                        {a.staffNotes && (
                          <div className="text-[11px] text-slate-500 mt-0.5 max-w-[200px] truncate">{a.staffNotes}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top text-end">
                        <button
                          type="button"
                          onClick={() => openReviewModal(a)}
                          className={btnSecondary}
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>{t(lang, 'مراجعة', 'Traiter')}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : tab === 'accounts' ? (
        externalAccounts.length === 0 ? (
          <EmptyState
            title={t(lang, 'لا توجد حسابات بوابات خارجية بعد', 'Aucun compte externe')}
            description={t(
              lang,
              'يتم إنشاء الدعوات تلقائياً عند قبول طلب يحتوي على بريد إلكتروني، أو يدوياً عبر زر دعوة بوابة جديدة.',
              'Les invitations sont générées à l’approbation d’une demande ou manuellement via « Inviter un compte portail ».'
            )}
            action={
              canIssueInvite ? (
                <button type="button" onClick={() => setInviteOpen(true)} className={btnPrimary}>
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{t(lang, 'إصدار أول دعوة', 'Émettre une invitation')}</span>
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F6FA] text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="text-start px-4 py-3 font-semibold">{t(lang, 'الاسم', 'Nom')}</th>
                  <th className="text-start px-4 py-3 font-semibold">{t(lang, 'البريد الإلكتروني', 'E-mail')}</th>
                  <th className="text-start px-4 py-3 font-semibold">{t(lang, 'الدور', 'Rôle')}</th>
                  <th className="text-start px-4 py-3 font-semibold">{t(lang, 'حالة التفعيل', 'Activation')}</th>
                  <th className="text-end px-4 py-3 font-semibold">{t(lang, 'الحساب', 'Statut')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {externalAccounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-[#F8FAFF]">
                    <td className="px-4 py-3 font-semibold text-[#0B1E45]">
                      {lang === 'ar' ? acc.fullNameAr : acc.fullNameFr}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700" dir="ltr">
                      {acc.email}
                    </td>
                    <td className="px-4 py-3">{labelOf(EXT_ROLE_LABELS, acc.role, lang)}</td>
                    <td className="px-4 py-3">
                      <span className={acc.activated ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-medium'}>
                        {acc.activated
                          ? t(lang, 'مفعّل بكلمة مرور خاصة', 'Activé')
                          : t(lang, 'بانتظار التفعيل برمز الدعوة', 'En attente d’activation')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-end">
                      {canToggleAccounts ? (
                        <button
                          type="button"
                          onClick={() => handleToggleAccount(acc)}
                          className={acc.isActive ? btnDanger : btnSecondary}
                        >
                          {acc.isActive ? t(lang, 'تعليق', 'Suspendre') : t(lang, 'تفعيل', 'Réactiver')}
                        </button>
                      ) : (
                        <span className="text-slate-500">
                          {acc.isActive ? t(lang, 'نشط', 'Actif') : t(lang, 'معلق', 'Suspendu')}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="space-y-3">
          {announcements.map((ann) => (
            <div key={ann.id} className="bg-white border border-slate-200 rounded-md p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 mb-2">
                <span>
                  {labelOf(AUDIENCE_LABELS, ann.audience, lang)} · {ann.category}
                  {ann.isPinned ? ` · ${t(lang, 'مثبّت', 'Épinglé')}` : ''}
                </span>
                <span className="font-mono tabular-nums">{ann.publishedAt}</span>
              </div>
              <h3 className="text-sm font-bold text-[#0B1E45]">
                {lang === 'ar' ? ann.titleAr : ann.titleFr}
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {lang === 'ar' ? ann.bodyAr : ann.bodyFr}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Review Application Modal */}
      <Modal
        open={Boolean(selectedApp)}
        onClose={() => setSelectedApp(null)}
        title={t(lang, 'مراجعة طلب التسجيل', 'Traitement de la demande')}
        subtitle={selectedApp ? `${selectedApp.reference} · ${lang === 'ar' ? selectedApp.fullNameAr : selectedApp.fullNameFr}` : ''}
      >
        {selectedApp && (
          <form onSubmit={handleReviewSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3 text-xs bg-[#F4F6FA] border border-slate-200 rounded-md p-4">
              <div>
                <div className="text-slate-500">{t(lang, 'الاسم الكامل', 'Nom complet')}</div>
                <div className="font-semibold text-[#0B1E45] mt-0.5">
                  {selectedApp.fullNameAr} / {selectedApp.fullNameFr}
                </div>
              </div>
              <div>
                <div className="text-slate-500">{t(lang, 'الهاتف / البريد', 'Contact')}</div>
                <div className="font-mono mt-0.5" dir="ltr">
                  {selectedApp.phone} {selectedApp.email ? `· ${selectedApp.email}` : ''}
                </div>
              </div>
              <div>
                <div className="text-slate-500">{t(lang, 'المسار والبرنامج', 'Parcours')}</div>
                <div className="font-medium mt-0.5">
                  {labelOf(TRACK_LABELS, selectedApp.track, lang)}
                  {selectedApp.programTitleAr ? ` · ${lang === 'ar' ? selectedApp.programTitleAr : selectedApp.programTitleFr}` : ''}
                </div>
              </div>
              <div>
                <div className="text-slate-500">{t(lang, 'التوقيت المفضل', 'Créneau souhaité')}</div>
                <div className="mt-0.5">{selectedApp.preferredSchedule || '—'}</div>
              </div>
              {selectedApp.message && (
                <div className="sm:col-span-2">
                  <div className="text-slate-500">{t(lang, 'ملاحظة مقدم الطلب', 'Message du candidat')}</div>
                  <div className="mt-0.5 text-slate-800">{selectedApp.message}</div>
                </div>
              )}
              {selectedApp.applicantReply && (
                <div className="sm:col-span-2 pt-2 border-t border-slate-200">
                  <div className="text-[#1342C4] font-semibold">{t(lang, 'رد استكمال المعلومات', 'Complément fourni')}</div>
                  <div className="mt-0.5 text-slate-800">{selectedApp.applicantReply}</div>
                </div>
              )}
            </div>

            {selectedApp.possibleDuplicateStudent && !selectedApp.linkedStudentId && (
              <div className="text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-md p-3">
                {t(
                  lang,
                  `تم العثور على ملف طالب مطابق (${selectedApp.possibleDuplicateStudent.studentCode} — ${selectedApp.possibleDuplicateStudent.fullNameAr}). عند الموافقة سيتم الربط بهذا الملف تلقائياً لمنع التكرار.`,
                  `Un dossier existant correspond (${selectedApp.possibleDuplicateStudent.studentCode}). L’approbation le reliera sans créer de doublon.`
                )}
              </div>
            )}

            <div>
              <label className={labelCls}>{t(lang, 'القرار الإداري', 'Décision')}</label>
              <select
                value={reviewDecision}
                onChange={(e) => setReviewDecision(e.target.value as any)}
                className={inputCls}
              >
                <option value="under_review">{labelOf(APPLICATION_STATUS_LABELS, 'under_review', lang)}</option>
                <option value="needs_info">{labelOf(APPLICATION_STATUS_LABELS, 'needs_info', lang)}</option>
                <option value="approved">{labelOf(APPLICATION_STATUS_LABELS, 'approved', lang)}</option>
                <option value="rejected">{labelOf(APPLICATION_STATUS_LABELS, 'rejected', lang)}</option>
              </select>
            </div>

            {selectedApp.track === 'kindergarten' && reviewDecision === 'approved' && (
              <div>
                <label className={labelCls}>{t(lang, 'ربط بملف طفل في الروضة (لولي الأمر)', 'Lier à un enfant de la crèche')}</label>
                <select value={linkChildId} onChange={(e) => setLinkChildId(e.target.value)} className={inputCls}>
                  <option value="">{t(lang, '— اختر الطفل لاحقاً —', '— Sélectionner plus tard —')}</option>
                  {children.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.childCode} — {lang === 'ar' ? c.fullNameAr : c.fullNameFr}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className={labelCls}>{t(lang, 'ملاحظة الإدارة (تظهر لمقدم الطلب عند التتبع)', 'Note administrative (visible au candidat)')}</label>
              <textarea
                rows={3}
                value={staffNotes}
                onChange={(e) => setStaffNotes(e.target.value)}
                placeholder={t(lang, 'اكتب التعليمات أو الوثائق المطلوبة...', 'Instructions ou pièces complémentaires...')}
                className={inputCls}
              />
            </div>

            {reviewDecision === 'approved' && (
              <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3">
                {t(
                  lang,
                  'ملاحظة نظام: الموافقة تنشئ أو تربط ملف المتكون فقط، ولا تؤكد الاشتراك في الفوج ولا تسجل أي دفع مالي تلقائياً. يتم استكمال التسجيل والدفع من وحدة الطلبة والمالية.',
                  'L’approbation crée ou relie le dossier uniquement, sans confirmer l’inscription ni le paiement automatiquement.'
                )}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSelectedApp(null)} className={btnSecondary}>
                {t(lang, 'إلغاء', 'Annuler')}
              </button>
              <button type="submit" disabled={submittingReview} className={reviewDecision === 'rejected' ? btnDanger : btnPrimary}>
                {reviewDecision === 'rejected' ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>{submittingReview ? t(lang, 'جاري الحفظ...', 'Enregistrement...') : t(lang, 'تأكيد القرار', 'Confirmer')}</span>
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Issue Portal Invite Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title={t(lang, 'إصدار رمز تفعيل لحساب بوابة', 'Émettre un code d’activation portail')}
        subtitle={t(
          lang,
          'لا توجد كلمات مرور افتراضية مشتركة؛ يختار المستخدم كلمة مروره الخاصة باستخدام رمز أحادي الاستخدام.',
          'Aucun mot de passe partagé : l’utilisateur choisit son propre mot de passe via un code unique.'
        )}
      >
        <form onSubmit={handleIssueInvite} className="space-y-4">
          <div>
            <label className={labelCls}>{t(lang, 'نوع الحساب الخارجي', 'Type de compte')}</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as any)}
              className={inputCls}
            >
              <option value="student">{labelOf(EXT_ROLE_LABELS, 'student', lang)}</option>
              <option value="trainee">{labelOf(EXT_ROLE_LABELS, 'trainee', lang)}</option>
              <option value="parent">{labelOf(EXT_ROLE_LABELS, 'parent', lang)}</option>
            </select>
          </div>

          {inviteRole === 'parent' ? (
            <div>
              <label className={labelCls}>{t(lang, 'الطفل المرتبط بحساب الولي (عزل صارم)', 'Enfant relié (accès strict)')}</label>
              <select
                required
                value={inviteChildId}
                onChange={(e) => prefillInviteFromChild(e.target.value)}
                className={inputCls}
              >
                <option value="">{t(lang, '— اختر الطفل —', '— Sélectionner un enfant —')}</option>
                {children.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.childCode} — {lang === 'ar' ? c.fullNameAr : c.fullNameFr} ({c.guardianName})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className={labelCls}>{t(lang, 'ملف الطالب / المتربص المرتبط', 'Dossier apprenant relié')}</label>
              <select
                required
                value={inviteStudentId}
                onChange={(e) => prefillInviteFromStudent(e.target.value)}
                className={inputCls}
              >
                <option value="">{t(lang, '— اختر المتكون —', '— Sélectionner un apprenant —')}</option>
                {students.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.studentCode} — {lang === 'ar' ? s.fullNameAr : s.fullNameFr}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'الاسم بالعربية', 'Nom (AR)')}</label>
              <input required value={inviteNameAr} onChange={(e) => setInviteNameAr(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الاسم بالفرنسية', 'Nom (FR)')}</label>
              <input required value={inviteNameFr} onChange={(e) => setInviteNameFr(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'البريد الإلكتروني للحساب', 'E-mail du compte')}</label>
              <input required type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} className={inputCls} dir="ltr" />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الهاتف', 'Téléphone')}</label>
              <input value={invitePhone} onChange={(e) => setInvitePhone(e.target.value)} className={inputCls} dir="ltr" />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInviteOpen(false)} className={btnSecondary}>
              {t(lang, 'إلغاء', 'Annuler')}
            </button>
            <button type="submit" disabled={submittingInvite} className={btnPrimary}>
              <KeyRound className="w-3.5 h-3.5" />
              <span>{submittingInvite ? t(lang, 'جاري الإصدار...', 'Émission...') : t(lang, 'إصدار رمز التفعيل', 'Générer le code')}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Publish Announcement Modal */}
      <Modal
        open={annOpen}
        onClose={() => setAnnOpen(false)}
        title={t(lang, 'نشر إعلان جديد', 'Publier une annonce')}
      >
        <form onSubmit={handlePublishAnnouncement} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'الجمهور المستهدف', 'Audience')}</label>
              <select value={annAudience} onChange={(e) => setAnnAudience(e.target.value as any)} className={inputCls}>
                {Object.entries(AUDIENCE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v[lang]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'التصنيف', 'Catégorie')}</label>
              <select value={annCategory} onChange={(e) => setAnnCategory(e.target.value as any)} className={inputCls}>
                <option value="general">{t(lang, 'عام', 'Général')}</option>
                <option value="registration">{t(lang, 'التسجيلات', 'Inscriptions')}</option>
                <option value="exam">{t(lang, 'الامتحانات', 'Examens')}</option>
                <option value="schedule">{t(lang, 'الجدول الزمني', 'Planning')}</option>
                <option value="kindergarten">{t(lang, 'الروضة', 'Crèche')}</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'العنوان (عربي)', 'Titre (AR)')}</label>
              <input required value={annTitleAr} onChange={(e) => setAnnTitleAr(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'العنوان (فرنسي)', 'Titre (FR)')}</label>
              <input required value={annTitleFr} onChange={(e) => setAnnTitleFr(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div>
            <label className={labelCls}>{t(lang, 'النص (عربي)', 'Contenu (AR)')}</label>
            <textarea required rows={3} value={annBodyAr} onChange={(e) => setAnnBodyAr(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'النص (فرنسي)', 'Contenu (FR)')}</label>
            <textarea required rows={3} value={annBodyFr} onChange={(e) => setAnnBodyFr(e.target.value)} className={inputCls} />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input type="checkbox" checked={annPinned} onChange={(e) => setAnnPinned(e.target.checked)} />
            <span>{t(lang, 'تثبيت الإعلان في الأعلى', 'Épingler en haut')}</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAnnOpen(false)} className={btnSecondary}>
              {t(lang, 'إلغاء', 'Annuler')}
            </button>
            <button type="submit" disabled={submittingAnn} className={btnPrimary}>
              {submittingAnn ? t(lang, 'جاري النشر...', 'Publication...') : t(lang, 'نشر الآن', 'Publier')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
