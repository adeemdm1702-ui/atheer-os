import { sql } from 'drizzle-orm';
import { db } from './index.ts';
import { announcements, applications, branches, programs } from './schema.ts';

export async function seedPortalsIfEmpty(): Promise<void> {
  const existingAnn = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(announcements);

  if ((existingAnn[0]?.count ?? 0) === 0) {
    const branchList = await db.select().from(branches);
    const bHq = branchList.find((b) => b.code === 'TRT-HQ') ?? branchList[0];
    const bAlg = branchList.find((b) => b.code === 'TRT-ALG') ?? branchList[0];
    if (bHq) {
      const today = new Date().toISOString().slice(0, 10);
      await db.insert(announcements).values([
        {
          branchId: bHq.id,
          audience: 'public',
          category: 'registration',
          titleAr: 'انطلاق التسجيلات في أفواج بكالوريا 2027 والتكوينات الجديدة',
          titleFr: 'Ouverture des inscriptions — BAC 2027 & Nouvelles formations',
          bodyAr: 'تعلن إدارة مجمع أثير تيارت عن فتح التسجيلات عبر البوابة الإلكترونية لأفواج الدعم المدرسي (فيزياء، رياضيات، فلسفة) ودورات التكوين المهني.',
          bodyFr: 'Le Complexe Atheer Tiaret ouvre les inscriptions en ligne pour le soutien BAC 2027 et les ateliers professionnels.',
          authorName: 'الإدارة العامة — تيارت',
          isPinned: true,
          publishedAt: today,
        },
        {
          branchId: bHq.id,
          audience: 'students',
          category: 'exam',
          titleAr: 'برنامج الفروض التجريبية لشهر ديسمبر — بكالوريا',
          titleFr: 'Calendrier des examens blancs — BAC',
          bodyAr: 'تُجرى التقييمات الدورية يومي الجمعة والسبت في قاعتي ابن خلدون والخوارزمي وفق جدول الأفواج المعتمد.',
          bodyFr: 'Les évaluations périodiques auront lieu vendredi et samedi dans les salles Ibn Khaldoun et Al-Khwarizmi.',
          authorName: 'المصلحة البيداغوجية',
          isPinned: true,
          publishedAt: today,
        },
        {
          branchId: bAlg?.id ?? bHq.id,
          audience: 'trainees',
          category: 'schedule',
          titleAr: 'جاهزية ورشة الحلويات العصرية والتقليدية — الفوج 04',
          titleFr: 'Démarrage atelier Pâtisserie — Groupe 04',
          bodyAr: 'يرجى من المتربصين المسجلين الحضور قبل 15 دقيقة من موعد الحصة بفرع طريق الجزائر مع إحضار مستلزمات التطبيق.',
          bodyFr: "Les stagiaires inscrits sont priés d'arriver 15 minutes avant la séance à l'annexe Route d'Alger.",
          authorName: 'مسؤول التكوين المهني',
          isPinned: false,
          publishedAt: today,
        },
        {
          branchId: bHq.id,
          audience: 'parents',
          category: 'kindergarten',
          titleAr: 'إشعار أمني لأولياء روضة أثير: التحقق من الأشخاص المخولين بالاستلام',
          titleFr: 'Avis sécurité Crèche Atheer : vérification des personnes autorisées',
          bodyAr: 'حرصاً على سلامة الأطفال، لا يتم تسليم أي طفل إلا للأشخاص المسجلين مسبقاً في ملف الروضة بعد التحقق من الهوية.',
          bodyFr: 'Pour la sécurité des enfants, le retrait est strictement réservé aux personnes autorisées enregistrées dans le dossier.',
          authorName: 'إشراف روضة أثير',
          isPinned: true,
          publishedAt: today,
        },
      ]);
    }
  }

  const existingApps = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(applications);

  if ((existingApps[0]?.count ?? 0) === 0) {
    const branchList = await db.select().from(branches);
    const progList = await db.select().from(programs);
    const bHq = branchList.find((b) => b.code === 'TRT-HQ') ?? branchList[0];
    const bAlg = branchList.find((b) => b.code === 'TRT-ALG') ?? branchList[0];
    const pPhy = progList.find((p) => p.code === 'EDU-BAC-PHY');
    const pPas = progList.find((p) => p.code === 'TRN-PAS-01');
    const pCs = progList.find((p) => p.code === 'TRN-CS-01');

    if (bHq) {
      await db.insert(applications).values([
        {
          reference: 'APP-TRT-2026-100101',
          applicationType: 'registration',
          track: 'education',
          branchId: bHq.id,
          programId: pPhy?.id ?? null,
          fullNameAr: 'عبد الرحمن بن صابر',
          fullNameFr: 'Abderrahmane Bensaber',
          gender: 'male',
          birthDate: '2009-04-12',
          phone: '06.61.90.12.34',
          email: 'a.bensaber.demo@example.dz',
          address: 'حي الزعرورة، تيارت',
          schoolLevel: 'bac',
          guardianName: 'بن صابر نور الدين',
          guardianPhone: '06.62.10.22.33',
          preferredSchedule: 'الجمعة والسبت صباحاً',
          message: 'أرغب في الالتحاق بالفوج الثاني لمادة الفيزياء.',
          status: 'submitted',
        },
        {
          reference: 'APP-TRT-2026-100102',
          applicationType: 'registration',
          track: 'training',
          branchId: bAlg?.id ?? bHq.id,
          programId: pPas?.id ?? null,
          fullNameAr: 'شيماء بوعزة',
          fullNameFr: 'Chaima Bouazza',
          gender: 'female',
          birthDate: '2001-08-21',
          phone: '05.54.77.88.11',
          email: 'c.bouazza.demo@example.dz',
          address: 'طريق الجزائر، تيارت',
          schoolLevel: 'adult',
          preferredSchedule: 'الفترة المسائية',
          message: 'هل تتوفر شهادة معتمدة بعد نهاية دورة الحلويات العصرية؟',
          status: 'under_review',
          staffNotes: 'تمت مراجعة الطلب الأولي — في انتظار تأكيد التوقيت.',
        },
        {
          reference: 'APP-TRT-2026-100103',
          applicationType: 'registration',
          track: 'kindergarten',
          branchId: bHq.id,
          programId: null,
          fullNameAr: 'يونس بلقاسمي',
          fullNameFr: 'Younes Belkacemi',
          gender: 'male',
          birthDate: '2022-09-03',
          phone: '07.71.33.44.55',
          email: 'belkacemi.parent.demo@example.dz',
          address: 'وسط المدينة، تيارت',
          guardianName: 'بلقاسمي محمد',
          guardianPhone: '07.71.33.44.55',
          preferredSchedule: 'دوام كامل (08:00–16:30)',
          message: 'طلب استفسار عن توفر مقعد في فوج البراعم.',
          status: 'needs_info',
          staffNotes: 'يرجى تحديد اسم ولقب جهة الطوارئ الثانية والأشخاص المخولين بالاستلام.',
        },
        {
          reference: 'APP-TRT-2026-100104',
          applicationType: 'inquiry',
          track: 'training',
          branchId: bHq.id,
          programId: pCs?.id ?? null,
          fullNameAr: 'سفيان قادة',
          fullNameFr: 'Sofiane Kada',
          phone: '06.67.55.12.90',
          email: 's.kada.demo@example.dz',
          message: 'استفسار عن متطلبات دورة البرمجة وتطوير الويب ومواعيد الدفعة القادمة.',
          status: 'submitted',
        },
      ]);
    }
  }
}
