import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Baby,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  Globe,
  GraduationCap,
  MapPin,
  Menu,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { publicRequest } from '../../lib/api.ts';
import {
  APPLICATION_STATUS_LABELS,
  CATEGORY_LABELS,
  DAY_LABELS,
  formatDzd,
  labelOf,
  LEVEL_LABELS,
  t,
  type Lang,
} from '../../lib/i18n.ts';
import { btnPrimary, btnSecondary, ErrorBanner, inputCls, labelCls, Modal } from '../../components/UI.tsx';

interface Props {
  lang: Lang;
  onToggleLang: () => void;
  onOpenPortal: (view: 'learner' | 'parent' | 'admin') => void;
}

const TEACHER_POSTERS = [
  {
    nameAr: 'تواتي صالح',
    nameFr: 'Salah Touati',
    subjectAr: 'الفيزياء — تحضير البكالوريا',
    subjectFr: 'Physique — Préparation BAC',
    image: '/assets/aistudio/1798226163590_ea1187f8.jpg',
    scheduleAr: 'الجمعة والسبت · 08:00 — 12:30',
    scheduleFr: 'Vendredi & Samedi · 08:00 — 12:30',
  },
  {
    nameAr: 'عيسى محمد',
    nameFr: 'Mohamed Aissa',
    subjectAr: 'الرياضيات — الطور الثانوي',
    subjectFr: 'Mathématiques — Secondaire & BAC',
    image: '/assets/aistudio/1798226171349_227fa57b.jpg',
    scheduleAr: 'الجمعة والسبت · 08:00 — 11:00',
    scheduleFr: 'Vendredi & Samedi · 08:00 — 11:00',
  },
  {
    nameAr: 'عايد حليمة',
    nameFr: 'Halima Aid',
    subjectAr: 'الفلسفة — بكالوريا 2027',
    subjectFr: 'Philosophie — BAC 2027',
    image: '/assets/aistudio/1798226222580_236a5ea6.jpg',
    scheduleAr: 'التسجيلات مفتوحة · أفواج محدودة',
    scheduleFr: 'Inscriptions ouvertes · Groupes limités',
  },
];

const PROGRAM_TYPE_LABELS: Record<string, { ar: string; fr: string }> = {
  all: { ar: 'كل البرامج', fr: 'Tous' },
  education: { ar: 'التعليم والبكالوريا', fr: 'Éducation & BAC' },
  training: { ar: 'التكوين المهني', fr: 'Formation Pro' },
  languages: { ar: 'اللغات الحية', fr: 'Langues' },
};

const BILLING_LABELS: Record<string, { ar: string; fr: string }> = {
  monthly: { ar: '/ شهرياً', fr: '/ mois' },
  session: { ar: '/ الدورة كاملة', fr: '/ session' },
  course: { ar: '/ البرنامج الكامل', fr: '/ cursus' },
};

export const PublicWebsite: React.FC<Props> = ({ lang, onToggleLang, onOpenPortal }) => {
  const [mobileMenu, setMobileMenu] = useState(false);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any | null>(null);
  const [programs, setPrograms] = useState<any[]>([]);
  const [programFilter, setProgramFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [selectedProgramDetail, setSelectedProgramDetail] = useState<any | null>(null);

  // Registration & inquiry form state
  const [appType, setAppType] = useState<'registration' | 'inquiry'>('registration');
  const [track, setTrack] = useState<'education' | 'training' | 'languages' | 'kindergarten' | 'general'>('education');
  const [branchId, setBranchId] = useState<string>('');
  const [programId, setProgramId] = useState<string>('');
  const [fullNameAr, setFullNameAr] = useState('');
  const [fullNameFr, setFullNameFr] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [birthDate, setBirthDate] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [schoolLevel, setSchoolLevel] = useState('bac');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [preferredSchedule, setPreferredSchedule] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  // Tracker state
  const [trackRef, setTrackRef] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [tracking, setTracking] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackedApp, setTrackedApp] = useState<any | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);
  const [replyDone, setReplyDone] = useState(false);

  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [ov, pr] = await Promise.all([
          publicRequest('/api/public/overview'),
          publicRequest('/api/public/programs'),
        ]);
        setOverview(ov);
        setPrograms(pr.programs || []);
        const firstActive = (ov.branches || []).find((b: any) => b.status === 'active');
        if (firstActive) setBranchId(String(firstActive.id));
      } catch {
        // graceful display with static fallback metadata
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const activeBranches = useMemo(
    () => (overview?.branches || []).filter((b: any) => b.status === 'active'),
    [overview]
  );

  const plannedBranches = useMemo(
    () => (overview?.branches || []).filter((b: any) => b.status !== 'active'),
    [overview]
  );

  const visiblePrograms = useMemo(() => {
    return programs.filter((p) => {
      if (programFilter !== 'all' && p.programType !== programFilter) return false;
      if (branchFilter !== 'all' && String(p.branchId) !== branchFilter) return false;
      return true;
    });
  }, [programs, programFilter, branchFilter]);

  const scrollTo = (id: string) => {
    setMobileMenu(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const applyForProgram = (prog: any) => {
    setAppType('registration');
    setTrack(prog.programType === 'training' ? 'training' : prog.programType === 'languages' ? 'languages' : 'education');
    setProgramId(String(prog.id));
    setBranchId(String(prog.branchId));
    setSelectedProgramDetail(null);
    setSubmittedRef(null);
    scrollTo('apply');
  };

  const applyForKindergarten = () => {
    setAppType('registration');
    setTrack('kindergarten');
    setProgramId('');
    setSubmittedRef(null);
    scrollTo('apply');
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await publicRequest('/api/public/applications', {
        method: 'POST',
        body: JSON.stringify({
          applicationType: appType,
          track,
          branchId: Number(branchId || activeBranches[0]?.id || 1),
          programId: programId && track !== 'kindergarten' && track !== 'general' ? Number(programId) : null,
          fullNameAr: fullNameAr.trim(),
          fullNameFr: fullNameFr.trim(),
          gender,
          birthDate: birthDate || undefined,
          phone: phone.trim(),
          email: email.trim() || undefined,
          address: address.trim() || undefined,
          schoolLevel: track === 'kindergarten' ? 'primary' : schoolLevel,
          guardianName: guardianName.trim() || undefined,
          guardianPhone: guardianPhone.trim() || undefined,
          preferredSchedule: preferredSchedule.trim() || undefined,
          message: message.trim() || undefined,
        }),
      });
      setSubmittedRef(res.application.reference);
      setTrackRef(res.application.reference);
      setTrackPhone(phone.trim());
    } catch (err: any) {
      setFormError(err.message || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTracking(true);
    setTrackError(null);
    setTrackedApp(null);
    setReplyDone(false);
    try {
      const qs = `?reference=${encodeURIComponent(trackRef.trim())}&phone=${encodeURIComponent(trackPhone.trim())}`;
      const res = await publicRequest(`/api/public/applications/track${qs}`);
      setTrackedApp(res.application);
    } catch (err: any) {
      setTrackError(err.message || 'Application not found');
    } finally {
      setTracking(false);
    }
  };

  const handleApplicantReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackedApp || replyText.trim().length < 3) return;
    setReplying(true);
    setTrackError(null);
    try {
      await publicRequest('/api/public/applications/reply', {
        method: 'POST',
        body: JSON.stringify({
          reference: trackedApp.reference,
          phone: trackPhone.trim(),
          reply: replyText.trim(),
        }),
      });
      setReplyDone(true);
      setTrackedApp({ ...trackedApp, status: 'under_review', applicantReply: replyText.trim() });
      setReplyText('');
    } catch (err: any) {
      setTrackError(err.message || 'Reply failed');
    } finally {
      setReplying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-slate-900">
      {/* Top Bar — clean single row, 3-zone contract */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <img
              src="/assets/aistudio/1798226099480_e15a4b7e.jpg"
              alt="Atheer Complex"
              className="w-9 h-9 rounded-md object-cover border border-slate-200"
              referrerPolicy="no-referrer"
            />
            <span className="text-base font-extrabold tracking-tight text-[#0B1E45] whitespace-nowrap">
              {t(lang, 'مجمع أثير', 'ATHEER TIARET')}
            </span>
          </button>

          {/* Zone 2: Clean single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-slate-700">
            <button type="button" onClick={() => scrollTo('activities')} className="hover:text-[#1342C4] transition-colors whitespace-nowrap cursor-pointer">
              {t(lang, 'الأقسام', 'Pôles')}
            </button>
            <button type="button" onClick={() => scrollTo('programs')} className="hover:text-[#1342C4] transition-colors whitespace-nowrap cursor-pointer">
              {t(lang, 'البرامج والدورات', 'Programmes')}
            </button>
            <button type="button" onClick={() => scrollTo('track')} className="hover:text-[#1342C4] transition-colors whitespace-nowrap cursor-pointer">
              {t(lang, 'متابعة طلب', 'Suivre un dossier')}
            </button>
            <button type="button" onClick={() => scrollTo('portals')} className="hover:text-[#1342C4] transition-colors whitespace-nowrap cursor-pointer">
              {t(lang, 'البوابات الرقمية', 'Portails')}
            </button>
          </nav>

          {/* Zone 3: Single primary CTA */}
          <div className="hidden md:flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              className="text-xs font-semibold text-slate-600 hover:text-[#0B1E45] whitespace-nowrap cursor-pointer flex items-center gap-1"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'FR' : 'عربي'}</span>
            </button>
            <button
              type="button"
              onClick={() => scrollTo('apply')}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1342C4] hover:bg-[#0F35A3] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              {t(lang, 'تسجيل الآن', 'S’inscrire')}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenu((v) => !v)}
            className="md:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
            aria-label="Menu"
          >
            {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenu && (
          <div className="md:hidden bg-white border-b border-slate-200 px-4 py-4 space-y-3 text-sm font-semibold">
            <button type="button" onClick={() => scrollTo('activities')} className="block w-full text-start py-1.5 text-slate-700">
              {t(lang, 'الأقسام', 'Pôles')}
            </button>
            <button type="button" onClick={() => scrollTo('programs')} className="block w-full text-start py-1.5 text-slate-700">
              {t(lang, 'البرامج والدورات', 'Programmes')}
            </button>
            <button type="button" onClick={() => scrollTo('track')} className="block w-full text-start py-1.5 text-slate-700">
              {t(lang, 'متابعة طلب', 'Suivre un dossier')}
            </button>
            <button type="button" onClick={() => scrollTo('portals')} className="block w-full text-start py-1.5 text-slate-700">
              {t(lang, 'البوابات الرقمية', 'Portails')}
            </button>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
              <button type="button" onClick={onToggleLang} className="text-xs font-semibold text-[#1342C4]">
                {lang === 'ar' ? 'Passer en Français' : 'التحويل إلى العربية'}
              </button>
              <button type="button" onClick={() => scrollTo('apply')} className={btnPrimary}>
                {t(lang, 'تسجيل الآن', 'S’inscrire')}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section — Full-bleed authentic Atheer Complex building photo + editorial scrim */}
      <section className="relative bg-[#0B1E45] text-white overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/assets/aistudio/1798226111592_ae92678c.jpg"
            alt="Complexe Atheer Tiaret"
            className="w-full h-full object-cover object-center opacity-35"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1E45] via-[#0B1E45]/75 to-[#0B1E45]/55" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-20 lg:py-28">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-blue-200 tracking-wide mb-4">
              {t(
                lang,
                'تيارت · المقر الرئيسي وطريق الجزائر · فرع سوقر قريباً',
                'Tiaret · Siège principal & Route d’Alger · Sougueur bientôt'
              )}
            </p>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.15]">
              {t(
                lang,
                'مجمع أثير للتعليم والتكوين والروضة في تيارت',
                'Complexe Atheer d’éducation, formation et crèche à Tiaret'
              )}
            </h1>
            <p className="text-sm sm:text-base text-blue-100/90 mt-5 leading-relaxed max-w-xl">
              {t(
                lang,
                'دعم مدرسي وتحضير منهجي للبكالوريا، تكوين مهني تطبيقي بشهادات معتمدة، لغات حية بمعايير أوروبية، وروضة أطفال آمنة بإشراف تربوي متكامل.',
                'Soutien scolaire et préparation au BAC, formations professionnelles pratiques, langues vivantes certifiées et crèche éducative sécurisée.'
              )}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => scrollTo('apply')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#0B1E45] bg-white hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
              >
                <span>{t(lang, 'تقديم طلب تسجيل', 'Déposer une demande')}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollTo('programs')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white border border-white/30 hover:bg-white/10 rounded-md transition-colors cursor-pointer"
              >
                <span>{t(lang, 'تصفح البرامج والأسعار', 'Voir les programmes')}</span>
              </button>
            </div>
          </div>

          {/* Grounded numeric summary */}
          <div className="mt-14 pt-6 border-t border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-6 text-xs">
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums">
                {overview?.activeProgramsCount ?? programs.length}
              </div>
              <div className="text-blue-200 mt-0.5">{t(lang, 'برنامجاً نشطاً للتسجيل', 'Programmes ouverts')}</div>
            </div>
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums">4</div>
              <div className="text-blue-200 mt-0.5">{t(lang, 'أقطاب تعليمية وتكوينية', 'Pôles spécialisés')}</div>
            </div>
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums">
                {activeBranches.length || 2}
              </div>
              <div className="text-blue-200 mt-0.5">{t(lang, 'فروع نشطة بتيارت', 'Agences actives à Tiaret')}</div>
            </div>
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums" dir="ltr">
                06.74.77.96.39
              </div>
              <div className="text-blue-200 mt-0.5">{t(lang, 'الاستقبال والمعلومات', 'Accueil & renseignements')}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Activities / 4 Core Poles — asymmetric clean editorial grid */}
      <section id="activities" className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="max-w-2xl mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1E45]">
            {t(lang, 'أقطاب مجمع أثير', 'Les quatre pôles du Complexe Atheer')}
          </h2>
          <p className="text-sm text-slate-600 mt-2">
            {t(
              lang,
              'منهجية متكاملة تربط التلميذ والطالب والمتربص وولي الأمر بإدارة موحدة ومتابعة حقيقية.',
              'Une organisation intégrée reliant élèves, stagiaires et parents à une administration unifiée.'
            )}
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: GraduationCap,
              title: t(lang, 'التعليم والبكالوريا', 'Éducation & BAC'),
              desc: t(
                lang,
                'أفواج دعم مصغرة في الرياضيات والفيزياء والفلسفة واللغات للأطوار الابتدائية والمتوسطة والثانوية وتحضير بكالوريا 2027.',
                'Groupes réduits en mathématiques, physique et philosophie du primaire au BAC 2027.'
              ),
              action: () => {
                setProgramFilter('education');
                scrollTo('programs');
              },
              cta: t(lang, 'استعراض برامج الدعم', 'Voir les cours'),
            },
            {
              icon: Briefcase,
              title: t(lang, 'التكوين المهني التطبيقي', 'Formation Professionnelle'),
              desc: t(
                lang,
                'خياطة، حلويات وطبخ فندقي، إعلام آلي وبرمجة، حلاقة وتجميل، GRH، مربية أطفال، ترصيص صحي وBA13.',
                'Couture, pâtisserie, cuisine, informatique, programmation, GRH, éducatrice, plomberie et BA13.'
              ),
              action: () => {
                setProgramFilter('training');
                scrollTo('programs');
              },
              cta: t(lang, 'استعراض التكوينات', 'Voir les formations'),
            },
            {
              icon: Globe,
              title: t(lang, 'اللغات الحية والشهادات', 'Langues & Certifications'),
              desc: t(
                lang,
                'دورات الألمانية والإنجليزية والفرنسية والإسبانية مع اختبارات مستوى وشهادات رسمية صادرة من Athir Schule Tiaret.',
                'Cours d’allemand, anglais, français et espagnol avec certificats officiels Atheer School.'
              ),
              action: () => {
                setProgramFilter('languages');
                scrollTo('programs');
              },
              cta: t(lang, 'دورات اللغات', 'Voir les langues'),
            },
            {
              icon: Baby,
              title: t(lang, 'روضة أثير للأطفال', 'Crèche Atheer'),
              desc: t(
                lang,
                'بيئة تربوية آمنة، حساب ذهني وروبوتيك، تسجيل يومي للحضور والانصراف، وبوابة خاصة لأولياء الأمور لمتابعة أبنائهم.',
                'Accueil sécurisé, éveil, calcul mental, robotique et portail parent dédié avec suivi entrée/sortie.'
              ),
              action: applyForKindergarten,
              cta: t(lang, 'طلب تسجيل بالروضة', 'Pré-inscrire un enfant'),
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-md p-6 flex flex-col justify-between hover:border-[#1342C4]/50 transition-colors"
              >
                <div>
                  <Icon className="w-6 h-6 text-[#1342C4] mb-4" />
                  <h3 className="text-base font-bold text-[#0B1E45]">{item.title}</h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{item.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={item.action}
                  className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1342C4] hover:text-[#0B1E45] cursor-pointer"
                >
                  <span>{item.cta}</span>
                  <ArrowIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Authentic visual showcase strip (Training Banner + Official Certificates) */}
        <div className="grid md:grid-cols-12 gap-6 mt-12">
          <div className="md:col-span-7 bg-white border border-slate-200 rounded-md overflow-hidden grid sm:grid-cols-5">
            <img
              src="/assets/aistudio/1798226205509_cc670f7e.jpg"
              alt="Atheer Vocational Training"
              className="sm:col-span-2 w-full h-52 sm:h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="sm:col-span-3 p-6 flex flex-col justify-center">
              <div className="text-[11px] font-semibold text-[#1342C4] mb-1">
                {t(lang, 'مؤسسة أثير للتكوين', 'Institut de Formation Atheer')}
              </div>
              <h3 className="text-lg font-bold text-[#0B1E45]">
                {t(lang, 'ورشات تطبيقية جاهزة لسوق العمل', 'Des ateliers pratiques orientés métier')}
              </h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                {t(
                  lang,
                  'برامج مكثفة بتأطير مكونين ذوي خبرة ميدانية مع متابعة الحضور والتقييمات والدفعات المالية بشفافية تامة.',
                  'Cursus intensifs encadrés par des formateurs expérimentés avec suivi clair des séances et évaluations.'
                )}
              </p>
            </div>
          </div>

          <div className="md:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col">
            <img
              src="/assets/aistudio/1798226304298_3754371f.jpg"
              alt="Atheer Certificates"
              className="w-full h-44 object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="p-5">
              <h3 className="text-sm font-bold text-[#0B1E45]">
                {t(lang, 'شهادات رسمية قابلة للتحميل من بوابة المتكون', 'Certificats officiels accessibles en ligne')}
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                {t(
                  lang,
                  'شهادات اللغات (Zertifikat B2، الإنجليزية والفرنسية) والتكوينات المهنية تصدر رسمياً من الإدارة.',
                  'Attestations en arabe, français, anglais et allemand émises par la direction.'
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Programs Catalog from PostgreSQL */}
      <section id="programs" className="bg-white border-y border-slate-200 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1E45]">
                {t(lang, 'البرامج والدورات المتاحة للتسجيل', 'Programmes & sessions ouverts')}
              </h2>
              <p className="text-sm text-slate-600 mt-1.5">
                {t(
                  lang,
                  'بيانات محدثة مباشرة من إدارة مجمع أثير: التوقيت، القاعة، المبلغ، والمقاعد المتاحة.',
                  'Données actualisées depuis la base administrative : horaires, tarifs et places disponibles.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {Object.entries(PROGRAM_TYPE_LABELS).map(([k, v]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setProgramFilter(k)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    programFilter === k
                      ? 'bg-[#0B1E45] text-white border-[#0B1E45]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {v[lang]}
                </button>
              ))}
              {activeBranches.length > 1 && (
                <select
                  value={branchFilter}
                  onChange={(e) => setBranchFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-medium bg-[#F4F6FA] border border-slate-200 rounded-md"
                >
                  <option value="all">{t(lang, 'كل الفروع', 'Toutes les agences')}</option>
                  {activeBranches.map((b: any) => (
                    <option key={b.id} value={String(b.id)}>
                      {lang === 'ar' ? b.nameAr : b.nameFr}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {loading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-56 bg-[#F4F6FA] border border-slate-200 rounded-md animate-pulse" />
              ))}
            </div>
          ) : visiblePrograms.length === 0 ? (
            <div className="bg-[#FAFBFD] border border-slate-200 rounded-md p-12 text-center text-sm text-slate-600">
              {t(lang, 'لا توجد برامج مطابقة للفلتر الحالي.', 'Aucun programme ne correspond à ce filtre.')}
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {visiblePrograms.map((p) => {
                const firstSched = p.schedules?.[0];
                return (
                  <div
                    key={p.id}
                    className="border border-slate-200 rounded-md p-5 bg-[#FAFBFD] hover:bg-white hover:border-[#1342C4]/50 transition-colors flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 mb-2">
                        <span>
                          {labelOf(CATEGORY_LABELS, p.category, lang)}
                          {p.schoolLevel ? ` · ${labelOf(LEVEL_LABELS, p.schoolLevel, lang)}` : ''}
                        </span>
                        <span className="font-mono tabular-nums">{p.code}</span>
                      </div>

                      <h3 className="text-base font-bold text-[#0B1E45]">
                        {lang === 'ar' ? p.titleAr : p.titleFr}
                      </h3>

                      <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                        {p.trainerNameAr && (
                          <div className="flex items-center gap-2">
                            <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{lang === 'ar' ? p.trainerNameAr : p.trainerNameFr}</span>
                          </div>
                        )}
                        {firstSched ? (
                          <div className="flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="font-mono tabular-nums">
                              {labelOf(DAY_LABELS, firstSched.dayOfWeek, lang)}
                              {firstSched.secondaryDay ? ` · ${labelOf(DAY_LABELS, firstSched.secondaryDay, lang)}` : ''}{' '}
                              ({firstSched.startTime}–{firstSched.endTime})
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>
                              {p.durationWeeks} {t(lang, 'أسبوع', 'sem.')} · {p.totalHours} {t(lang, 'ساعة', 'h')}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{lang === 'ar' ? p.branchNameAr : p.branchNameFr}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-mono font-bold tabular-nums text-[#0B1E45] text-sm">
                          {formatDzd(p.feeDzd, lang)}{' '}
                          <span className="text-[11px] font-sans font-normal text-slate-500">
                            {BILLING_LABELS[p.billingCycle]?.[lang] || ''}
                          </span>
                        </div>
                        <div className={`text-[11px] font-medium mt-0.5 ${p.availableSeats > 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                          {p.availableSeats > 0
                            ? t(lang, `${p.availableSeats} مقعداً متاحاً`, `${p.availableSeats} places disponibles`)
                            : t(lang, 'قائمة الانتظار', 'Liste d’attente')}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedProgramDetail(p)}
                          className="text-xs font-semibold text-slate-600 hover:text-[#0B1E45] cursor-pointer"
                        >
                          {t(lang, 'التفاصيل', 'Détails')}
                        </button>
                        <button
                          type="button"
                          onClick={() => applyForProgram(p)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1342C4] hover:bg-[#0F35A3] rounded-md cursor-pointer whitespace-nowrap"
                        >
                          {t(lang, 'تسجيل', 'S’inscrire')}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Featured Teachers Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1E45]">
            {t(lang, 'نخبة الأساتذة — موسم البكالوريا 2027', 'Équipe pédagogique — BAC 2027')}
          </h2>
          <p className="text-sm text-slate-600 mt-1.5">
            {t(
              lang,
              'مرافقة أسبوعية وحصص تطبيقية وفق المنهاج الرسمي في فرع تيارت.',
              'Accompagnement hebdomadaire et séances pratiques conformes au programme officiel.'
            )}
          </p>
        </div>

        <div className="grid sm:grid-cols-3 gap-6">
          {TEACHER_POSTERS.map((tp, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <img
                src={tp.image}
                alt={lang === 'ar' ? tp.nameAr : tp.nameFr}
                className="w-full h-72 object-cover object-top"
                referrerPolicy="no-referrer"
              />
              <div className="p-4">
                <h3 className="text-sm font-bold text-[#0B1E45]">
                  {lang === 'ar' ? tp.nameAr : tp.nameFr}
                </h3>
                <p className="text-xs text-[#1342C4] font-medium mt-0.5">
                  {lang === 'ar' ? tp.subjectAr : tp.subjectFr}
                </p>
                <p className="text-[11px] text-slate-500 mt-1.5 font-mono tabular-nums">
                  {lang === 'ar' ? tp.scheduleAr : tp.scheduleFr}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Public Announcements */}
        {overview?.announcements?.length > 0 && (
          <div className="mt-16 pt-12 border-t border-slate-200">
            <h3 className="text-lg font-bold text-[#0B1E45] mb-6">
              {t(lang, 'إعلانات وأخبار مجمع أثير', 'Annonces du complexe')}
            </h3>
            <div className="grid md:grid-cols-2 gap-4">
              {overview.announcements.map((ann: any) => (
                <div key={ann.id} className="bg-white border border-slate-200 rounded-md p-5">
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums mb-1.5">
                    {ann.publishedAt}
                    {ann.isPinned ? ` · ${t(lang, 'هام', 'Important')}` : ''}
                  </div>
                  <h4 className="text-sm font-bold text-[#0B1E45]">
                    {lang === 'ar' ? ann.titleAr : ann.titleFr}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {lang === 'ar' ? ann.bodyAr : ann.bodyFr}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Online Registration & Inquiry Form */}
      <section id="apply" className="bg-[#F0F4FA] border-y border-slate-200 py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1E45]">
              {t(lang, 'التسجيل المسبق أو إرسال استفسار', 'Pré-inscription ou demande d’information')}
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              {t(
                lang,
                'يُحفظ طلبك برقم مرجعي خاص يتيح لك متابعة حالته خطوة بخطوة. لا يتم تأكيد الاشتراك أو الدفع تلقائياً إلا بعد موافقة الإدارة واستكمال الملف.',
                'Votre demande reçoit un numéro de référence pour suivre son statut. L’inscription et le paiement sont finalisés après validation administrative.'
              )}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-md p-6 sm:p-8">
            {submittedRef ? (
              <div className="text-center py-6 space-y-4">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h3 className="text-xl font-bold text-[#0B1E45]">
                  {t(lang, 'تم استلام طلبك بنجاح', 'Demande enregistrée avec succès')}
                </h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  {t(
                    lang,
                    'احتفظ برقم المرجع التالي مع رقم الهاتف الذي أدخلته لمتابعة حالة الطلب أو استكمال أي معلومات تطلبها الإدارة:',
                    'Conservez ce numéro de référence ainsi que votre téléphone pour suivre votre dossier :'
                  )}
                </p>
                <div className="inline-block px-6 py-3 bg-[#F4F6FA] border border-slate-300 rounded-md font-mono text-xl font-bold tracking-wider text-[#1342C4] select-all">
                  {submittedRef}
                </div>
                <p className="text-[11px] text-slate-500">
                  {t(
                    lang,
                    'ملاحظة: حالة الطلب الحالية «تم استلام الطلب» ولم يتم تأكيد أي تسجيل أو دفع مالي تلقائياً.',
                    'Statut actuel : Reçu. Aucun paiement ni inscription n’a été confirmé automatiquement.'
                  )}
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button type="button" onClick={() => scrollTo('track')} className={btnPrimary}>
                    {t(lang, 'متابعة حالة الطلب الآن', 'Suivre ma demande')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedRef(null);
                      setFullNameAr('');
                      setFullNameFr('');
                      setMessage('');
                    }}
                    className={btnSecondary}
                  >
                    {t(lang, 'إرسال طلب آخر', 'Nouvelle demande')}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitApplication} className="space-y-5">
                {formError && <ErrorBanner message={formError} onDismiss={() => setFormError(null)} />}

                <div className="flex items-center gap-2 border-b border-slate-200 pb-4">
                  <button
                    type="button"
                    onClick={() => setAppType('registration')}
                    className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                      appType === 'registration'
                        ? 'bg-[#1342C4] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {t(lang, 'طلب تسجيل مسبق', 'Pré-inscription')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAppType('inquiry')}
                    className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                      appType === 'inquiry'
                        ? 'bg-[#1342C4] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {t(lang, 'استفسار عام', 'Demande d’information')}
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>{t(lang, 'القطب / المسار المطلوب', 'Pôle souhaité')}</label>
                    <select value={track} onChange={(e) => setTrack(e.target.value as any)} className={inputCls}>
                      <option value="education">{t(lang, 'التعليم والدعم وتحضير البكالوريا', 'Éducation & BAC')}</option>
                      <option value="training">{t(lang, 'التكوين المهني', 'Formation professionnelle')}</option>
                      <option value="languages">{t(lang, 'اللغات الحية', 'Langues vivantes')}</option>
                      <option value="kindergarten">{t(lang, 'روضة أثير للأطفال', 'Crèche Atheer')}</option>
                      <option value="general">{t(lang, 'استفسار عام', 'Information générale')}</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{t(lang, 'الفرع', 'Agence')}</label>
                    <select required value={branchId} onChange={(e) => setBranchId(e.target.value)} className={inputCls}>
                      {activeBranches.map((b: any) => (
                        <option key={b.id} value={String(b.id)}>
                          {lang === 'ar' ? b.nameAr : b.nameFr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {track !== 'kindergarten' && track !== 'general' && (
                  <div>
                    <label className={labelCls}>{t(lang, 'البرنامج المطلوب (اختياري للاستفسار)', 'Programme souhaité')}</label>
                    <select value={programId} onChange={(e) => setProgramId(e.target.value)} className={inputCls}>
                      <option value="">{t(lang, '— اختر برنامجاً أو اتركه عاماً —', '— Choisir un programme —')}</option>
                      {programs
                        .filter((p) => (track === 'education' ? p.programType === 'education' : track === 'training' ? p.programType === 'training' : p.programType === 'languages'))
                        .map((p) => (
                          <option key={p.id} value={String(p.id)}>
                            {lang === 'ar' ? p.titleAr : p.titleFr} — {formatDzd(p.feeDzd, lang)}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>
                      {track === 'kindergarten'
                        ? t(lang, 'اسم الطفل بالعربية', 'Nom de l’enfant (AR)')
                        : t(lang, 'الاسم واللقب بالعربية', 'Nom et prénom (AR)')}
                    </label>
                    <input required value={fullNameAr} onChange={(e) => setFullNameAr(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>
                      {track === 'kindergarten'
                        ? t(lang, 'اسم الطفل باللاتينية', 'Nom de l’enfant (FR)')
                        : t(lang, 'الاسم واللقب باللاتينية', 'Nom et prénom (FR)')}
                    </label>
                    <input required value={fullNameFr} onChange={(e) => setFullNameFr(e.target.value)} className={inputCls} dir="ltr" />
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>{t(lang, 'رقم الهاتف (مطلوب للتتبع)', 'Téléphone (suivi)')}</label>
                    <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="06 XX XX XX XX" className={inputCls} dir="ltr" />
                  </div>
                  <div>
                    <label className={labelCls}>{t(lang, 'البريد الإلكتروني (لتفعيل البوابة لاحقاً)', 'E-mail (activation portail)')}</label>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@example.dz" className={inputCls} dir="ltr" />
                  </div>
                  <div>
                    <label className={labelCls}>{t(lang, 'تاريخ الميلاد', 'Date de naissance')}</label>
                    <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className={inputCls} />
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>{t(lang, 'الجنس', 'Genre')}</label>
                    <select value={gender} onChange={(e) => setGender(e.target.value as any)} className={inputCls}>
                      <option value="male">{t(lang, 'ذكر', 'Homme / Garçon')}</option>
                      <option value="female">{t(lang, 'أنثى', 'Femme / Fille')}</option>
                    </select>
                  </div>
                  {track !== 'kindergarten' && (
                    <div>
                      <label className={labelCls}>{t(lang, 'المستوى الدراسي', 'Niveau')}</label>
                      <select value={schoolLevel} onChange={(e) => setSchoolLevel(e.target.value)} className={inputCls}>
                        {Object.entries(LEVEL_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v[lang]}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className={labelCls}>{t(lang, 'التوقيت المفضل', 'Créneau préféré')}</label>
                    <input
                      value={preferredSchedule}
                      onChange={(e) => setPreferredSchedule(e.target.value)}
                      placeholder={t(lang, 'مثال: الجمعة صباحاً', 'Ex : Samedi matin')}
                      className={inputCls}
                    />
                  </div>
                </div>

                {(track === 'kindergarten' || track === 'education') && (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>{t(lang, 'اسم ولي الأمر', 'Nom du parent / tuteur')}</label>
                      <input value={guardianName} onChange={(e) => setGuardianName(e.target.value)} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>{t(lang, 'هاتف ولي الأمر', 'Téléphone du tuteur')}</label>
                      <input value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} className={inputCls} dir="ltr" />
                    </div>
                  </div>
                )}

                <div>
                  <label className={labelCls}>{t(lang, 'العنوان أو البلدية', 'Adresse / Commune')}</label>
                  <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder={t(lang, 'تيارت، الجزائر', 'Tiaret, Algérie')} className={inputCls} />
                </div>

                <div>
                  <label className={labelCls}>{t(lang, 'ملاحظة أو استفسار إضافي', 'Message ou question')}</label>
                  <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} className={inputCls} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <span className="text-[11px] text-slate-500">
                    {t(
                      lang,
                      'حماية البيانات: لا تظهر بياناتك للعامة وتستخدم فقط لدراسة طلبك.',
                      'Confidentialité : vos informations sont visibles uniquement par l’administration.'
                    )}
                  </span>
                  <button type="submit" disabled={submitting} className={btnPrimary}>
                    <Send className="w-3.5 h-3.5" />
                    <span>{submitting ? t(lang, 'جاري الإرسال...', 'Envoi...') : t(lang, 'إرسال الطلب', 'Envoyer la demande')}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Application Status Tracker */}
      <section id="track" className="max-w-4xl mx-auto px-4 sm:px-6 py-20">
        <div className="mb-8">
          <h2 className="text-2xl font-bold tracking-tight text-[#0B1E45]">
            {t(lang, 'متابعة حالة طلب التسجيل', 'Suivi d’une demande')}
          </h2>
          <p className="text-sm text-slate-600 mt-1.5">
            {t(
              lang,
              'أدخل رقم المرجع ورقم الهاتف المسجل في الطلب للتحقق من الحالة أو إرسال المعلومات الإضافية المطلوبة.',
              'Saisissez la référence et le numéro de téléphone du dossier pour consulter son avancement.'
            )}
          </p>
        </div>

        <form onSubmit={handleTrack} className="bg-white border border-slate-200 rounded-md p-6 grid sm:grid-cols-12 gap-4 items-end">
          <div className="sm:col-span-5">
            <label className={labelCls}>{t(lang, 'رقم المرجع', 'Référence du dossier')}</label>
            <input
              required
              value={trackRef}
              onChange={(e) => setTrackRef(e.target.value)}
              placeholder="APP-TRT-2026-100101"
              className={`${inputCls} font-mono`}
              dir="ltr"
            />
          </div>
          <div className="sm:col-span-4">
            <label className={labelCls}>{t(lang, 'رقم الهاتف المطابق', 'Téléphone associé')}</label>
            <input
              required
              value={trackPhone}
              onChange={(e) => setTrackPhone(e.target.value)}
              placeholder="06 XX XX XX XX"
              className={`${inputCls} font-mono`}
              dir="ltr"
            />
          </div>
          <div className="sm:col-span-3">
            <button type="submit" disabled={tracking} className={`${btnPrimary} w-full`}>
              <Search className="w-3.5 h-3.5" />
              <span>{tracking ? t(lang, 'جاري البحث...', 'Recherche...') : t(lang, 'تحقق من الحالة', 'Vérifier')}</span>
            </button>
          </div>
        </form>

        {trackError && <div className="mt-4"><ErrorBanner message={trackError} onDismiss={() => setTrackError(null)} /></div>}

        {trackedApp && (
          <div className="mt-6 bg-white border border-slate-200 rounded-md p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="font-mono text-xs text-slate-500">{trackedApp.reference}</div>
                <h3 className="text-lg font-bold text-[#0B1E45]">
                  {lang === 'ar' ? trackedApp.fullNameAr : trackedApp.fullNameFr}
                </h3>
                {trackedApp.programTitleAr && (
                  <p className="text-xs text-slate-600 mt-0.5">
                    {lang === 'ar' ? trackedApp.programTitleAr : trackedApp.programTitleFr}
                  </p>
                )}
              </div>
              <div className="text-end">
                <div className="text-[11px] text-slate-500">{t(lang, 'الحالة الحالية', 'Statut actuel')}</div>
                <div className={`text-sm font-bold ${trackedApp.status === 'approved' ? 'text-emerald-700' : trackedApp.status === 'rejected' ? 'text-red-700' : 'text-[#1342C4]'}`}>
                  {labelOf(APPLICATION_STATUS_LABELS, trackedApp.status, lang)}
                </div>
              </div>
            </div>

            {trackedApp.staffNotes && (
              <div className="bg-[#F4F6FA] border border-slate-200 rounded-md p-4 text-xs">
                <div className="font-semibold text-[#0B1E45] mb-1">
                  {t(lang, 'رسالة إدارة مجمع أثير:', 'Message de la direction :')}
                </div>
                <p className="text-slate-700">{trackedApp.staffNotes}</p>
              </div>
            )}

            {trackedApp.status === 'needs_info' && !replyDone && (
              <form onSubmit={handleApplicantReply} className="space-y-3 pt-2">
                <label className={labelCls}>{t(lang, 'إرسال المعلومات المطلوبة للإدارة', 'Transmettre les informations demandées')}</label>
                <textarea
                  required
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className={inputCls}
                />
                <button type="submit" disabled={replying} className={btnPrimary}>
                  {replying ? t(lang, 'جاري الإرسال...', 'Envoi...') : t(lang, 'إرسال الرد', 'Envoyer la réponse')}
                </button>
              </form>
            )}

            {replyDone && (
              <div className="text-xs text-emerald-700 font-semibold">
                {t(lang, 'تم استلام ردك وإعادة الطلب إلى قيد الدراسة.', 'Votre réponse a été enregistrée ; le dossier est de nouveau en étude.')}
              </div>
            )}

            {trackedApp.status === 'approved' && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-emerald-900">
                  <div className="font-bold">
                    {t(lang, 'تمت الموافقة المبدئية على طلبك', 'Votre demande a été approuvée')}
                  </div>
                  <p className="mt-0.5 text-emerald-800">
                    {t(
                      lang,
                      'لا يتم تأكيد التسجيل في الفوج أو الدفع تلقائياً. يمكنك الآن تفعيل حسابك الشخصي في البوابة لمتابعة ملفك.',
                      'L’inscription finale et le paiement se font auprès de l’administration. Vous pouvez activer votre compte portail.'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenPortal(trackedApp.track === 'kindergarten' ? 'parent' : 'learner')}
                  className={btnPrimary}
                >
                  {t(lang, 'تفعيل حساب البوابة', 'Activer mon compte')}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* External Portals Entry Section */}
      <section id="portals" className="bg-[#0B1E45] text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {t(lang, 'البوابات الرقمية لمجمع أثير', 'Portails numériques Atheer')}
            </h2>
            <p className="text-sm text-blue-200 mt-2">
              {t(
                lang,
                'حسابات مستقلة ومحمية بصلاحيات مفصولة على مستوى الخادم للطلبة والمتربصين وأولياء الروضة والإدارة.',
                'Espaces distincts et sécurisés côté serveur pour apprenants, parents et administration.'
              )}
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white/5 border border-white/15 rounded-md p-6 flex flex-col justify-between">
              <div>
                <GraduationCap className="w-6 h-6 text-blue-300 mb-4" />
                <h3 className="text-lg font-bold">{t(lang, 'بوابة الطالب والمتربص', 'Portail Élève & Stagiaire')}</h3>
                <p className="text-xs text-blue-100/80 mt-2 leading-relaxed">
                  {t(
                    lang,
                    'الجدول الزمني، الأفواج والقاعات، سجل الحضور والنتائج، الوصولات المالية القابلة للطباعة، والشهادات الرسمية.',
                    'Planning, groupes, présences, résultats, reçus imprimables et certificats officiels.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenPortal('learner')}
                className="mt-6 w-full py-2.5 text-xs font-semibold bg-white text-[#0B1E45] hover:bg-blue-50 rounded-md cursor-pointer transition-colors"
              >
                {t(lang, 'دخول / تفعيل بوابة المتكون', 'Accéder au portail apprenant')}
              </button>
            </div>

            <div className="bg-white/5 border border-white/15 rounded-md p-6 flex flex-col justify-between">
              <div>
                <Baby className="w-6 h-6 text-sky-300 mb-4" />
                <h3 className="text-lg font-bold">{t(lang, 'بوابة أولياء أمور الروضة', 'Portail Parents — Crèche')}</h3>
                <p className="text-xs text-blue-100/80 mt-2 leading-relaxed">
                  {t(
                    lang,
                    'خصوصية صارمة: لا يطّلع الولي إلا على ملف طفله المرتبط بحسابه، سجل الدخول والخروج، المخولين بالاستلام، والوصولات.',
                    'Confidentialité stricte : accès exclusif à vos enfants liés, pointage entrée/sortie, personnes autorisées et reçus.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenPortal('parent')}
                className="mt-6 w-full py-2.5 text-xs font-semibold bg-sky-400 text-[#0B1E45] hover:bg-sky-300 rounded-md cursor-pointer transition-colors"
              >
                {t(lang, 'دخول / تفعيل بوابة الأولياء', 'Accéder au portail parents')}
              </button>
            </div>

            <div className="bg-white/5 border border-white/15 rounded-md p-6 flex flex-col justify-between">
              <div>
                <ShieldCheck className="w-6 h-6 text-indigo-300 mb-4" />
                <h3 className="text-lg font-bold">{t(lang, 'منظومة الإدارة ATHEER OS', 'Administration ATHEER OS')}</h3>
                <p className="text-xs text-blue-100/80 mt-2 leading-relaxed">
                  {t(
                    lang,
                    'بوابة مخصصة للمدير العام، مديري الفروع، السكرتارية، المحاسبة، المشرفين والأساتذة (دخول مفصول عن البوابات الخارجية).',
                    'Réservé à la direction, gestionnaires, comptabilité, secrétariat et formateurs.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenPortal('admin')}
                className="mt-6 w-full py-2.5 text-xs font-semibold border border-white/30 text-white hover:bg-white/10 rounded-md cursor-pointer transition-colors"
              >
                {t(lang, 'دخول الإدارة والموظفين', 'Connexion administration')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid md:grid-cols-3 gap-8 text-xs text-slate-600">
          <div>
            <div className="font-bold text-[#0B1E45] text-sm mb-2">
              {t(lang, 'مجمع أثير للتعليم والتكوين — تيارت', 'Complexe Atheer — Tiaret')}
            </div>
            <p className="leading-relaxed">
              {t(lang, 'المقر الرئيسي، ولاية تيارت 14000 · فرع طريق الجزائر', 'Siège principal, Tiaret 14000 · Annexe Route d’Alger')}
            </p>
            {plannedBranches.length > 0 && (
              <p className="mt-1 text-slate-500">
                {t(lang, 'فروع مخطط لها:', 'Extensions prévues :')}{' '}
                {plannedBranches.map((b: any) => (lang === 'ar' ? b.nameAr : b.nameFr)).join(' · ')}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <div className="font-semibold text-[#0B1E45] mb-2">{t(lang, 'الاتصال المباشر', 'Contact')}</div>
            <div className="flex items-center gap-2 font-mono tabular-nums" dir="ltr">
              <Phone className="w-3.5 h-3.5 text-[#1342C4]" />
              <span>06.74.77.96.39</span>
            </div>
            <div className="flex items-center gap-2 font-mono tabular-nums" dir="ltr">
              <Phone className="w-3.5 h-3.5 text-[#1342C4]" />
              <span>06.96.72.28.41</span>
            </div>
          </div>
          <div className="space-y-2 md:text-end">
            <button type="button" onClick={() => onOpenPortal('admin')} className="text-[#1342C4] font-semibold hover:underline cursor-pointer">
              {t(lang, 'بوابة الإدارة ATHEER OS', 'Accès Administration ATHEER OS')}
            </button>
            <div className="text-slate-500">
              {t(lang, 'نسخة العرض التفاعلية — جميع المبالغ بالدينار الجزائري (DZD)', 'Édition de démonstration — Tarifs en DZD')}
            </div>
          </div>
        </div>
      </footer>

      {/* Program Details Modal */}
      <Modal
        open={Boolean(selectedProgramDetail)}
        onClose={() => setSelectedProgramDetail(null)}
        title={selectedProgramDetail ? (lang === 'ar' ? selectedProgramDetail.titleAr : selectedProgramDetail.titleFr) : ''}
        subtitle={selectedProgramDetail ? `${selectedProgramDetail.code} · ${labelOf(CATEGORY_LABELS, selectedProgramDetail.category, lang)}` : ''}
      >
        {selectedProgramDetail && (
          <div className="space-y-4 text-xs">
            <p className="text-slate-700 leading-relaxed">
              {lang === 'ar'
                ? selectedProgramDetail.descriptionAr || 'برنامج تكويني وتعليمي مؤطر داخل مجمع أثير تيارت.'
                : selectedProgramDetail.descriptionFr || 'Programme encadré au sein du Complexe Atheer Tiaret.'}
            </p>
            <div className="grid grid-cols-2 gap-3 bg-[#F4F6FA] border border-slate-200 rounded-md p-4">
              <div>
                <div className="text-slate-500">{t(lang, 'الرسوم', 'Tarif')}</div>
                <div className="font-mono font-bold tabular-nums text-[#0B1E45] mt-0.5">
                  {formatDzd(selectedProgramDetail.feeDzd, lang)} {BILLING_LABELS[selectedProgramDetail.billingCycle]?.[lang]}
                </div>
              </div>
              <div>
                <div className="text-slate-500">{t(lang, 'المقاعد المتاحة', 'Places disponibles')}</div>
                <div className="font-mono font-bold tabular-nums mt-0.5">
                  {selectedProgramDetail.availableSeats} / {selectedProgramDetail.maxSeats}
                </div>
              </div>
              <div>
                <div className="text-slate-500">{t(lang, 'المدة والحجم الساعي', 'Durée & volume')}</div>
                <div className="font-mono tabular-nums mt-0.5">
                  {selectedProgramDetail.durationWeeks} {t(lang, 'أسبوع', 'sem.')} · {selectedProgramDetail.totalHours} {t(lang, 'ساعة', 'h')}
                </div>
              </div>
              <div>
                <div className="text-slate-500">{t(lang, 'الأستاذ / المكون', 'Formateur')}</div>
                <div className="mt-0.5 font-medium">
                  {lang === 'ar' ? selectedProgramDetail.trainerNameAr || 'يُحدد لاحقاً' : selectedProgramDetail.trainerNameFr || 'À confirmer'}
                </div>
              </div>
            </div>

            {selectedProgramDetail.schedules?.length > 0 && (
              <div>
                <div className="font-semibold text-[#0B1E45] mb-2">{t(lang, 'الأفواج والمواقيت', 'Groupes et horaires')}</div>
                <div className="space-y-2">
                  {selectedProgramDetail.schedules.map((s: any) => (
                    <div key={s.id} className="border border-slate-200 rounded-md px-3 py-2 flex flex-wrap justify-between gap-2">
                      <span className="font-medium">{lang === 'ar' ? s.nameAr : s.nameFr}</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {labelOf(DAY_LABELS, s.dayOfWeek, lang)}
                        {s.secondaryDay ? ` + ${labelOf(DAY_LABELS, s.secondaryDay, lang)}` : ''} · {s.startTime}–{s.endTime}
                        {s.roomNameAr ? ` · ${lang === 'ar' ? s.roomNameAr : s.roomNameFr}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-3">
              <strong>{t(lang, 'وثائق التسجيل المطلوبة:', 'Pièces requises :')}</strong>{' '}
              {t(
                lang,
                'نسخة من بطاقة التعريف أو شهادة الميلاد، صورتان شمسيتان، وموافقة ولي الأمر بالنسبة للقُصّر.',
                'Copie de pièce d’identité ou acte de naissance, 2 photos d’identité et autorisation parentale pour les mineurs.'
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSelectedProgramDetail(null)} className={btnSecondary}>
                {t(lang, 'إغلاق', 'Fermer')}
              </button>
              <button type="button" onClick={() => applyForProgram(selectedProgramDetail)} className={btnPrimary}>
                {t(lang, 'تقديم طلب تسجيل لهذا البرنامج', 'Pré-inscrire à ce programme')}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
