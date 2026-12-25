import React, { useEffect, useState } from 'react';
import { Bell, Shield, Building2, Plus, CheckCheck, MonitorSmartphone } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { ROLE_LABELS, type UserRole } from '../shared/rbac.ts';
import { t, type Lang } from '../lib/i18n.ts';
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

export const NotificationsView: React.FC<{ lang: Lang; onNavigate: (m: any) => void }> = ({ lang, onNavigate }) => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/notifications');
      setData(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    await load();
  };

  return (
    <div className="animate-atheer-in">
      <SectionHeader
        title={t(lang, 'الإشعارات وسجل العمليات', 'Notifications & Journal d’audit')}
        subtitle={t(lang, 'تنبيهات التسجيلات والمستحقات والحضور وسجل التدقيق غير القابل للتعديل', 'Alertes opérationnelles et traçabilité complète des actions utilisateurs')}
        actions={
          <button type="button" onClick={markAllRead} className={btnSecondary}>
            <CheckCheck className="w-3.5 h-3.5" />
            <span>{t(lang, 'تحديد الكل كمقروء', 'Tout marquer lu')}</span>
          </button>
        }
      />
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {loading || !data ? <TableSkeleton rows={6} /> : (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 text-sm font-bold text-[#0B1E45] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#1342C4]" />
              <span>{t(lang, 'التنبيهات الإدارية', 'Alertes')}</span>
            </div>
            <div className="divide-y divide-slate-100">
              {data.notifications.map((n: any) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => n.linkModule && onNavigate(n.linkModule)}
                  className={`w-full text-start p-4 hover:bg-slate-50 cursor-pointer ${n.isRead ? 'opacity-70' : 'bg-[#F8FAFF]'}`}
                >
                  <div className="text-xs font-bold text-[#0B1E45]">{lang === 'ar' ? n.titleAr : n.titleFr}</div>
                  <div className="text-xs text-slate-600 mt-1">{lang === 'ar' ? n.messageAr : n.messageFr}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 text-sm font-bold text-[#0B1E45] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#5B4BE0]" />
              <span>{t(lang, 'سجل النشاط والتدقيق (Audit Log)', 'Journal d’audit')}</span>
            </div>
            <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3 text-start">{t(lang, 'المستخدم', 'Utilisateur')}</th>
                    <th className="py-2.5 px-3 text-start">{t(lang, 'العملية', 'Action')}</th>
                    <th className="py-2.5 px-3 text-start">{t(lang, 'التفاصيل', 'Détails')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.auditLogs.map((l: any) => (
                    <tr key={l.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-[#0B1E45]">{l.userName}</div>
                        <div className="text-[10px] text-slate-500">{ROLE_LABELS[l.userRole as UserRole]?.[lang] ?? l.userRole}</div>
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-[#1342C4]">{l.action}</td>
                      <td className="py-2 px-3 text-slate-600">{l.details}</td>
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

export const UsersView: React.FC<{ lang: Lang; branches: any[] }> = ({ lang, branches }) => {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/users');
      setUsers(res.users || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const toggleActive = async (u: any) => {
    setError(null);
    try {
      await apiRequest(`/api/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      setSuccess(t(lang, 'تم تحديث حالة الحساب', 'Statut du compte mis à jour'));
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="animate-atheer-in">
      <SectionHeader
        title={t(lang, 'المستخدمون والصلاحيات (RBAC)', 'Utilisateurs & Contrôle d’accès')}
        subtitle={t(lang, 'إدارة الأدوار الـ 8 وتفعيل أو تعطيل الحسابات وقيود الفروع', 'Gestion des 8 rôles, activation/désactivation et périmètres d’agences')}
      />
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}
      {loading ? <TableSkeleton rows={6} /> : (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-3 px-4 text-start">{t(lang, 'المستخدم', 'Utilisateur')}</th>
                  <th className="py-3 px-4 text-start">{t(lang, 'الدور الوظيفي', 'Rôle')}</th>
                  <th className="py-3 px-4 text-start">{t(lang, 'الفرع المصرح به', 'Agence autorisée')}</th>
                  <th className="py-3 px-4 text-start">{t(lang, 'الحالة', 'Statut')}</th>
                  <th className="py-3 px-4 text-end">{t(lang, 'إجراء', 'Action')}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const b = branches.find((x) => x.id === u.branchId);
                  return (
                    <tr key={u.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0B1E45]">{lang === 'ar' ? u.fullNameAr : u.fullNameFr}</div>
                        <div className="text-[11px] font-mono text-slate-500" dir="ltr">{u.email}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{ROLE_LABELS[u.role as UserRole]?.[lang] ?? u.role}</td>
                      <td className="py-3 px-4 text-slate-600">{b ? (lang === 'ar' ? b.nameAr : b.nameFr) : t(lang, 'جميع الفروع', 'Toutes agences')}</td>
                      <td className="py-3 px-4 font-semibold">
                        <span className={u.isActive ? 'text-emerald-700' : 'text-red-700'}>
                          {u.isActive ? t(lang, 'نشط', 'Actif') : t(lang, 'معطل', 'Désactivé')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-end">
                        <button type="button" onClick={() => toggleActive(u)} className="text-[#1342C4] font-semibold hover:underline cursor-pointer">
                          {u.isActive ? t(lang, 'تعطيل', 'Désactiver') : t(lang, 'تفعيل', 'Activer')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export const SettingsView: React.FC<{
  lang: Lang;
  role: string;
  user: any;
  branches: any[];
  onRefreshMeta: () => Promise<void>;
}> = ({ lang, role, user, branches, onRefreshMeta }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [branchForm, setBranchForm] = useState({ code: '', nameAr: '', nameFr: '', city: 'Sougueur', addressAr: '', addressFr: '', phone: '' });
  const [profileForm, setProfileForm] = useState({ fullNameAr: user.fullNameAr, fullNameFr: user.fullNameFr, phone: user.phone || '' });

  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/branches', { method: 'POST', body: JSON.stringify(branchForm) });
      setShowAdd(false);
      setBranchForm({ code: '', nameAr: '', nameFr: '', city: 'Sougueur', addressAr: '', addressFr: '', phone: '' });
      setSuccess(t(lang, 'تمت إضافة الفرع الجديد بنجاح', 'Nouvelle agence ajoutée'));
      await onRefreshMeta();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const toggleBranchStatus = async (b: any) => {
    setError(null);
    try {
      await apiRequest(`/api/branches/${b.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: b.status === 'active' ? 'planned' : 'active' }),
      });
      setSuccess(t(lang, 'تم تحديث حالة الفرع', 'Statut de l’agence mis à jour'));
      await onRefreshMeta();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(profileForm) });
      setSuccess(t(lang, 'تم تحديث ملفك الشخصي', 'Profil mis à jour'));
      await onRefreshMeta();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="animate-atheer-in space-y-6">
      <SectionHeader
        title={t(lang, 'الفروع وهيكلة المنظومة والملف الشخصي', 'Agences, Architecture & Profil')}
        subtitle={t(lang, 'إدارة فروع تيارت والسوقر والتوسعات المستقبلية وتحديث بيانات الحساب', 'Gestion multi-agences Tiaret / Sougueur et profil utilisateur')}
        actions={
          role === 'general_director' && (
            <button type="button" onClick={() => setShowAdd(true)} className={btnPrimary}>
              <Plus className="w-3.5 h-3.5" />
              <span>{t(lang, 'إضافة فرع جديد', 'Ajouter une agence')}</span>
            </button>
          )
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-bold text-[#0B1E45] flex items-center gap-2">
          <Building2 className="w-4 h-4 text-[#1342C4]" />
          <span>{t(lang, 'فروع مجمع أثير (المتعددة الفروع)', 'Agences du Complexe Atheer')}</span>
        </div>
        <div className="divide-y divide-slate-100">
          {branches.map((b) => (
            <div key={b.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-[#0B1E45]">
                  {lang === 'ar' ? b.nameAr : b.nameFr}{' '}
                  <span className="font-mono text-xs text-slate-500 ms-1.5">{b.code}</span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{lang === 'ar' ? b.addressAr : b.addressFr} · {b.phone || ''}</div>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className={`font-semibold ${b.status === 'active' ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {b.status === 'active' ? t(lang, 'نشط', 'Actif') : t(lang, 'جاهز للتفعيل', 'Planifié')}
                </span>
                {role === 'general_director' && (
                  <button type="button" onClick={() => toggleBranchStatus(b)} className={btnSecondary}>
                    {b.status === 'active' ? t(lang, 'إيقاف مؤقت', 'Suspendre') : t(lang, 'تفعيل الفرع', 'Activer')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Honest Architectural Roadmap Card */}
      <div className="bg-white border border-slate-200 rounded-md p-5">
        <h3 className="text-sm font-bold text-[#0B1E45] flex items-center gap-2 mb-2">
          <MonitorSmartphone className="w-4 h-4 text-[#5B4BE0]" />
          <span>{t(lang, 'جاهزية نسخة سطح المكتب (Windows / SQLite)', 'Préparation Desktop Windows / SQLite')}</span>
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          {t(
            lang,
            'تعتمد المنصة الحالية على قاعدة بيانات PostgreSQL سحابية مع عزل الفروع عبر branch_id ومفاتيح تدقيق وزمن موثوق. المزامنة المحلية بدون إنترنت (SQLite Offline-First Sync Engine) مخططة لإصدار سطح المكتب القادم وليست مفعّلة في هذه النسخة التجريبية.',
            'Cette version fonctionne en ligne sur PostgreSQL avec isolation par branch_id et journal d’audit. La synchronisation hors-ligne Windows/SQLite est prévue pour une phase ultérieure et n’est pas encore active dans cette édition de démonstration.'
          )}
        </p>
      </div>

      {/* Profile Edit */}
      <div className="bg-white border border-slate-200 rounded-md p-5">
        <h3 className="text-sm font-bold text-[#0B1E45] mb-3">{t(lang, 'تحديث الملف الشخصي', 'Modifier mon profil')}</h3>
        <form onSubmit={saveProfile} className="grid sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className={labelCls}>{t(lang, 'الاسم (عربي)', 'Nom (AR)')}</label>
            <input required value={profileForm.fullNameAr} onChange={(e) => setProfileForm({ ...profileForm, fullNameAr: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{t(lang, 'الاسم (فرنسي)', 'Nom (FR)')}</label>
            <input required value={profileForm.fullNameFr} onChange={(e) => setProfileForm({ ...profileForm, fullNameFr: e.target.value })} className={inputCls} dir="ltr" />
          </div>
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className={labelCls}>{t(lang, 'الهاتف', 'Téléphone')}</label>
              <input value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className={inputCls} dir="ltr" />
            </div>
            <button type="submit" className={btnPrimary}>{t(lang, 'حفظ', 'Enregistrer')}</button>
          </div>
        </form>
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={t(lang, 'إضافة فرع جديد لمجمع أثير', 'Ajouter une agence Atheer')} size="md">
        <form onSubmit={handleAddBranch} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{t(lang, 'رمز الفرع *', 'Code *')}</label>
              <input required value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })} className={inputCls} dir="ltr" placeholder="SGQ-02" />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'المدينة *', 'Ville *')}</label>
              <input required value={branchForm.city} onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الاسم (عربي) *', 'Nom (AR) *')}</label>
              <input required value={branchForm.nameAr} onChange={(e) => setBranchForm({ ...branchForm, nameAr: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'الاسم (فرنسي) *', 'Nom (FR) *')}</label>
              <input required value={branchForm.nameFr} onChange={(e) => setBranchForm({ ...branchForm, nameFr: e.target.value })} className={inputCls} dir="ltr" />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'العنوان (عربي) *', 'Adresse (AR) *')}</label>
              <input required value={branchForm.addressAr} onChange={(e) => setBranchForm({ ...branchForm, addressAr: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t(lang, 'العنوان (فرنسي) *', 'Adresse (FR) *')}</label>
              <input required value={branchForm.addressFr} onChange={(e) => setBranchForm({ ...branchForm, addressFr: e.target.value })} className={inputCls} dir="ltr" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setShowAdd(false)} className={btnSecondary}>{t(lang, 'إلغاء', 'Annuler')}</button>
            <button type="submit" className={btnPrimary}>{t(lang, 'إضافة الفرع', 'Ajouter')}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
