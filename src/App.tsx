import React, { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Briefcase,
  Baby,
  Wallet,
  UserCog,
  CalendarDays,
  FileText,
  BarChart3,
  Bell,
  ShieldCheck,
  Building2,
  LogOut,
  Globe,
  Menu,
  X,
  Inbox,
} from 'lucide-react';
import { auth, logOutFirebase } from './lib/firebase.ts';
import { apiRequest, getDemoToken, setDemoToken } from './lib/api.ts';
import { NAV_LABELS, t, type Lang } from './lib/i18n.ts';
import { canAccessModule, ROLE_LABELS, type ModuleKey, type UserRole } from './shared/rbac.ts';
import { LoginView } from './components/LoginView.tsx';
import { PrintSheet, type PrintPayload } from './components/PrintSheet.tsx';
import { DashboardView } from './views/DashboardView.tsx';
import { AdmissionsView } from './views/AdmissionsView.tsx';
import { StudentsView } from './views/StudentsView.tsx';
import { EducationView } from './views/EducationView.tsx';
import { TrainingView } from './views/TrainingView.tsx';
import { KindergartenView } from './views/KindergartenView.tsx';
import { FinanceView } from './views/FinanceView.tsx';
import { HRView } from './views/HRView.tsx';
import { SchedulingView } from './views/SchedulingView.tsx';
import { DocumentsView } from './views/DocumentsView.tsx';
import { ReportsView } from './views/ReportsView.tsx';
import { NotificationsView, SettingsView, UsersView } from './views/AdminViews.tsx';
import { PublicWebsite } from './views/public/PublicWebsite.tsx';
import { LearnerPortal } from './views/portals/LearnerPortal.tsx';
import { ParentPortal } from './views/portals/ParentPortal.tsx';

type ViewMode = 'public' | 'learner' | 'parent' | 'admin';

function readInitialViewMode(): ViewMode {
  const h = (window.location.hash || '').replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (h === 'learner' || h === 'student' || h === 'trainee') return 'learner';
  if (h === 'parent' || h === 'parents') return 'parent';
  if (h === 'admin' || h === 'erp') return 'admin';
  return 'public';
}

const NAV_ITEMS: Array<{ key: ModuleKey; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'dashboard', icon: LayoutDashboard },
  { key: 'admissions', icon: Inbox },
  { key: 'students', icon: Users },
  { key: 'education', icon: GraduationCap },
  { key: 'training', icon: Briefcase },
  { key: 'kindergarten', icon: Baby },
  { key: 'finance', icon: Wallet },
  { key: 'hr', icon: UserCog },
  { key: 'scheduling', icon: CalendarDays },
  { key: 'documents', icon: FileText },
  { key: 'reports', icon: BarChart3 },
  { key: 'notifications', icon: Bell },
  { key: 'users', icon: ShieldCheck },
  { key: 'settings', icon: Building2 },
];

export default function App() {
  const [lang, setLang] = useState<Lang>('ar');
  const [viewMode, setViewMode] = useState<ViewMode>(readInitialViewMode);
  const [booting, setBooting] = useState(true);
  const [sessionUser, setSessionUser] = useState<any | null>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null);
  const [studentCreateSignal, setStudentCreateSignal] = useState(0);
  const [programCreateSignal, setProgramCreateSignal] = useState(0);
  const [paymentOpenSignal, setPaymentOpenSignal] = useState(0);
  const [paymentPrefill, setPaymentPrefill] = useState<any | null>(null);

  const navigateView = (mode: ViewMode) => {
    setViewMode(mode);
    const hash = mode === 'public' ? '#/' : `#/${mode}`;
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    const onHash = () => setViewMode(readInitialViewMode());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const fetchSessionMeta = async () => {
    const res = await apiRequest('/api/auth/me');
    setSessionUser(res.user);
    setBranches(res.branches || []);
    if (res.user?.branchId && res.user?.role !== 'general_director') {
      setBranchFilter(String(res.user.branchId));
    } else {
      setBranchFilter('all');
    }
    if (!canAccessModule(res.user.role, activeModule)) {
      setActiveModule('dashboard');
    }
    navigateView('admin');
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (getDemoToken()) {
        setBooting(false);
        return;
      }
      if (fbUser) {
        try {
          const res = await apiRequest('/api/auth/me');
          setSessionUser(res.user);
          setBranches(res.branches || []);
          if (res.user?.branchId && res.user?.role !== 'general_director') {
            setBranchFilter(String(res.user.branchId));
          } else {
            setBranchFilter('all');
          }
        } catch {
          setSessionUser(null);
        }
      } else {
        setSessionUser(null);
      }
      setBooting(false);
    });
    return () => unsub();
  }, []);

  const handleLogout = async () => {
    setDemoToken(null);
    await logOutFirebase().catch(() => {});
    setSessionUser(null);
    setActiveModule('dashboard');
    navigateView('public');
  };

  const handleQuickAction = (action: 'new_student' | 'new_payment' | 'new_program') => {
    if (action === 'new_student' && canAccessModule(sessionUser.role, 'students')) {
      setActiveModule('students');
      setStudentCreateSignal((n) => n + 1);
    } else if (action === 'new_payment' && canAccessModule(sessionUser.role, 'finance')) {
      setActiveModule('finance');
      setPaymentOpenSignal((n) => n + 1);
    } else if (action === 'new_program' && canAccessModule(sessionUser.role, 'training')) {
      setActiveModule('training');
      setProgramCreateSignal((n) => n + 1);
    }
  };

  const openPaymentWithPrefill = (prefill: any) => {
    setPaymentPrefill(prefill);
    setActiveModule('finance');
  };

  const toggleLang = () => setLang((prev) => (prev === 'ar' ? 'fr' : 'ar'));

  // External Public Website & Dedicated Portals (strictly separated from staff admin)
  if (viewMode === 'public') {
    return (
      <>
        <PublicWebsite
          lang={lang}
          onToggleLang={toggleLang}
          onOpenPortal={(target) => navigateView(target)}
        />
        <PrintSheet payload={printPayload} lang={lang} onClose={() => setPrintPayload(null)} />
      </>
    );
  }

  if (viewMode === 'learner') {
    return (
      <>
        <LearnerPortal
          lang={lang}
          onToggleLang={toggleLang}
          onBackPublic={() => navigateView('public')}
          onPrint={setPrintPayload}
        />
        <PrintSheet payload={printPayload} lang={lang} onClose={() => setPrintPayload(null)} />
      </>
    );
  }

  if (viewMode === 'parent') {
    return (
      <>
        <ParentPortal
          lang={lang}
          onToggleLang={toggleLang}
          onBackPublic={() => navigateView('public')}
          onPrint={setPrintPayload}
        />
        <PrintSheet payload={printPayload} lang={lang} onClose={() => setPrintPayload(null)} />
      </>
    );
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-[#0B1E45] flex items-center justify-center text-white">
        <div className="text-center space-y-3">
          <img
            src="/assets/aistudio/1798226099480_e15a4b7e.jpg"
            alt="Atheer"
            className="w-16 h-16 rounded-lg mx-auto object-cover border border-white/20"
            referrerPolicy="no-referrer"
          />
          <div className="text-base font-bold tracking-tight">ATHEER OS</div>
          <div className="text-xs text-blue-200">{t(lang, 'جاري تحميل المنظومة...', 'Chargement du système...')}</div>
        </div>
      </div>
    );
  }

  if (!sessionUser) {
    return (
      <LoginView
        lang={lang}
        onToggleLang={toggleLang}
        onAuthenticated={fetchSessionMeta}
        onBackPublic={() => navigateView('public')}
      />
    );
  }

  const allowedNav = NAV_ITEMS.filter((item) => canAccessModule(sessionUser.role, item.key));
  const activeBranches = branches.filter((b) => b.status === 'active');
  const branchLocked = sessionUser.branchId !== null && sessionUser.role !== 'general_director';
  const roleLabel = ROLE_LABELS[sessionUser.role as UserRole]?.[lang] ?? sessionUser.role;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1E45] text-white">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/assets/aistudio/1798226099480_e15a4b7e.jpg"
            alt="Atheer"
            className="w-10 h-10 rounded-md object-cover border border-white/20 shrink-0"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0">
            <div className="text-base font-extrabold tracking-tight leading-none">ATHEER OS</div>
            <div className="text-[11px] text-blue-200/90 mt-1 truncate">
              {t(lang, 'مجمع أثير — تيارت', 'Complexe Atheer — Tiaret')}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-blue-200 hover:text-white cursor-pointer"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {allowedNav.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setActiveModule(item.key);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#1342C4] text-white'
                  : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{NAV_LABELS[item.key]?.[lang]}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="text-[11px] text-blue-200/80 leading-snug">
          <div className="font-semibold text-white truncate">
            {lang === 'ar' ? sessionUser.fullNameAr : sessionUser.fullNameFr}
          </div>
          <div className="truncate mt-0.5">{roleLabel}</div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-md bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t(lang, 'تسجيل الخروج', 'Déconnexion')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F6FA] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-64 h-full shadow-2xl">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: clean single row */}
        <header className="no-print sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="font-bold text-[#0B1E45] whitespace-nowrap hidden sm:inline">ATHEER OS</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-700 truncate">{NAV_LABELS[activeModule]?.[lang]}</span>
              {sessionUser.isDemo && (
                <>
                  <span className="text-slate-300 hidden md:inline">·</span>
                  <span className="text-[11px] text-slate-500 hidden md:inline whitespace-nowrap">
                    {t(lang, 'بيانات تجريبية', 'Démo')}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <select
              value={branchFilter}
              disabled={branchLocked}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium bg-[#F4F6FA] border border-slate-200 rounded-md text-[#0B1E45] disabled:opacity-75 max-w-[200px]"
              aria-label="Branch"
            >
              {!branchLocked && <option value="all">{t(lang, 'كل الفروع النشطة', 'Toutes les agences')}</option>}
              {activeBranches.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {lang === 'ar' ? b.nameAr : b.nameFr}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#0B1E45] bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-[#1342C4]" />
              <span>{lang === 'ar' ? 'FR' : 'عربي'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModule('notifications')}
              className="p-1.5 text-slate-600 hover:text-[#1342C4] hover:bg-slate-100 rounded-md cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {!canAccessModule(sessionUser.role, activeModule) ? (
            <div className="bg-white border border-red-200 rounded-md p-8 text-center">
              <h2 className="text-base font-bold text-red-800">{t(lang, 'وصول مقيد حسب الصلاحية', 'Accès restreint')}</h2>
              <p className="text-xs text-slate-600 mt-1">{t(lang, 'لا يملك دورك الوظيفي صلاحية عرض هذه الوحدة.', 'Votre rôle ne dispose pas des droits requis.')}</p>
            </div>
          ) : activeModule === 'dashboard' ? (
            <DashboardView
              lang={lang}
              branchFilter={branchFilter}
              onNavigate={setActiveModule}
              onPrint={setPrintPayload}
              onQuickAction={handleQuickAction}
            />
          ) : activeModule === 'admissions' ? (
            <AdmissionsView
              lang={lang}
              role={sessionUser.role}
              branchFilter={branchFilter}
              onOpenPortalPreview={(target) => navigateView(target)}
            />
          ) : activeModule === 'students' ? (
            <StudentsView
              lang={lang}
              branchFilter={branchFilter}
              branches={branches}
              openCreateSignal={studentCreateSignal}
              onPrint={setPrintPayload}
              onOpenPayment={openPaymentWithPrefill}
            />
          ) : activeModule === 'education' ? (
            <EducationView lang={lang} branchFilter={branchFilter} />
          ) : activeModule === 'training' ? (
            <TrainingView
              lang={lang}
              role={sessionUser.role}
              branchFilter={branchFilter}
              branches={branches}
              openCreateSignal={programCreateSignal}
              onNavigateDocuments={() => setActiveModule('documents')}
            />
          ) : activeModule === 'kindergarten' ? (
            <KindergartenView
              lang={lang}
              role={sessionUser.role}
              branchFilter={branchFilter}
              branches={branches}
              onOpenPayment={openPaymentWithPrefill}
            />
          ) : activeModule === 'finance' ? (
            <FinanceView
              lang={lang}
              role={sessionUser.role}
              branchFilter={branchFilter}
              branches={branches}
              prefill={paymentPrefill}
              onClearPrefill={() => setPaymentPrefill(null)}
              openPaymentSignal={paymentOpenSignal}
              onPrint={setPrintPayload}
            />
          ) : activeModule === 'hr' ? (
            <HRView
              lang={lang}
              role={sessionUser.role}
              branchFilter={branchFilter}
              branches={branches}
              onPrint={setPrintPayload}
            />
          ) : activeModule === 'scheduling' ? (
            <SchedulingView
              lang={lang}
              role={sessionUser.role}
              branchFilter={branchFilter}
              branches={branches}
            />
          ) : activeModule === 'documents' ? (
            <DocumentsView lang={lang} branchFilter={branchFilter} onPrint={setPrintPayload} />
          ) : activeModule === 'reports' ? (
            <ReportsView lang={lang} branchFilter={branchFilter} onPrint={setPrintPayload} />
          ) : activeModule === 'notifications' ? (
            <NotificationsView lang={lang} onNavigate={setActiveModule} />
          ) : activeModule === 'users' ? (
            <UsersView lang={lang} branches={branches} />
          ) : (
            <SettingsView
              lang={lang}
              role={sessionUser.role}
              user={sessionUser}
              branches={branches}
              onRefreshMeta={fetchSessionMeta}
            />
          )}
        </main>

        <footer className="no-print px-6 py-3 border-t border-slate-200 bg-white text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>
            {t(lang, 'ATHEER OS — منظومة أثير للتسيير الذكي · نسخة العرض التجريبية تيارت', 'ATHEER OS — Complexe Atheer · Édition Démo Tiaret')}
          </span>
          <span>{t(lang, 'العملة: الدينار الجزائري (DZD)', 'Devise : Dinar algérien (DZD)')}</span>
        </footer>
      </div>

      {/* Print Modal Overlay */}
      <PrintSheet payload={printPayload} lang={lang} onClose={() => setPrintPayload(null)} />
    </div>
  );
}
