import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  academicYears,
  attendanceRecords,
  auditLogs,
  branches,
  cashSessions,
  certificates,
  employeeAttendance,
  employees,
  enrollments,
  examResults,
  expenses,
  groups,
  kindergartenAttendance,
  kindergartenChildren,
  leaveRequests,
  notifications,
  organizations,
  payments,
  programs,
  rooms,
  students,
  users,
} from './schema.ts';
import { hashPassword } from '../middleware/auth.ts';

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export async function seedDatabaseIfEmpty(): Promise<boolean> {
  const existingOrg = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(organizations);
  if ((existingOrg[0]?.count ?? 0) > 0) {
    return false;
  }

  console.log('Seeding ATHEER OS Tiaret Demonstration Data...');

  // 1. Organization
  const [org] = await db
    .insert(organizations)
    .values({
      code: 'ATHEER-DZ',
      nameAr: 'مجمع أثير للتعليم والتكوين',
      nameFr: "Complexe Atheer d'Éducation et de Formation",
      taglineAr: 'تعليم، تكوين، صناعة محتوى',
      taglineFr: 'Éducation, Formation, Création de contenu',
      currency: 'DZD',
      phone: '06.74.77.96.39',
      email: 'contact@atheer-tiaret.dz',
      addressAr: 'المقر الرئيسي، وسط المدينة، تيارت 14000، الجزائر',
      addressFr: 'Siège principal, Centre-ville, Tiaret 14000, Algérie',
      wilaya: 'Tiaret',
    })
    .returning();

  // 2. Branches (Real Atheer architecture supporting Tiaret active + Sougueur ready)
  const insertedBranches = await db
    .insert(branches)
    .values([
      {
        organizationId: org.id,
        code: 'TRT-HQ',
        nameAr: 'المقر الرئيسي — تيارت',
        nameFr: 'Siège Principal — Tiaret',
        city: 'Tiaret',
        addressAr: 'حي وسط المدينة، مقابل مفترق الطرق وهران / سعيدة، تيارت',
        addressFr: 'Centre-ville, Carrefour Oran / Saïda, Tiaret',
        phone: '06.74.77.96.39',
        type: 'hq',
        status: 'active',
      },
      {
        organizationId: org.id,
        code: 'TRT-ALG',
        nameAr: 'فرع طريق الجزائر — تيارت',
        nameFr: "Annexe Route d'Alger — Tiaret",
        city: 'Tiaret',
        addressAr: 'طريق الجزائر، تيارت',
        addressFr: "Route d'Alger, Tiaret",
        phone: '06.96.72.28.41',
        type: 'training',
        status: 'active',
      },
      {
        organizationId: org.id,
        code: 'SGQ-01',
        nameAr: 'فرع السوقر 01 — طريق تيارت',
        nameFr: 'Annexe Sougueur 01 — Route de Tiaret',
        city: 'Sougueur',
        addressAr: 'طريق تيارت، السوقر (قيد التوسعة)',
        addressFr: 'Route de Tiaret, Sougueur (Extension prête)',
        phone: '06.74.77.96.39',
        type: 'planned',
        status: 'planned',
      },
      {
        organizationId: org.id,
        code: 'SGQ-DLS',
        nameAr: 'فرع السوقر — دلاس',
        nameFr: 'Annexe Sougueur — Dallas',
        city: 'Sougueur',
        addressAr: 'حي دلاس، السوقر (قيد التوسعة)',
        addressFr: 'Cité Dallas, Sougueur (Extension prête)',
        phone: '06.74.77.96.39',
        type: 'planned',
        status: 'planned',
      },
    ])
    .returning();

  const bHq = insertedBranches.find((b) => b.code === 'TRT-HQ')!;
  const bAlg = insertedBranches.find((b) => b.code === 'TRT-ALG')!;

  // 3. Demo Users (8 distinct roles for presentation, password hashed with scrypt)
  const demoPassHash = hashPassword('atheer2026');
  const insertedUsers = await db
    .insert(users)
    .values([
      {
        email: 'director@atheer-demo.dz',
        passwordHash: demoPassHash,
        fullNameAr: 'عبد القادر بن عيسى',
        fullNameFr: 'Abdelkader Benaissa',
        role: 'general_director',
        branchId: null,
        phone: '06.74.77.96.39',
        isActive: true,
        isDemo: true,
      },
      {
        email: 'manager.tiaret@atheer-demo.dz',
        passwordHash: demoPassHash,
        fullNameAr: 'سمير قدوري',
        fullNameFr: 'Samir Kaddouri',
        role: 'branch_manager',
        branchId: bHq.id,
        phone: '06.61.24.11.08',
        isActive: true,
        isDemo: true,
      },
      {
        email: 'secretary@atheer-demo.dz',
        passwordHash: demoPassHash,
        fullNameAr: 'مريم بن يوسف',
        fullNameFr: 'Meriem Benyoucef',
        role: 'secretary',
        branchId: bHq.id,
        phone: '05.50.82.34.19',
        isActive: true,
        isDemo: true,
      },
      {
        email: 'accountant@atheer-demo.dz',
        passwordHash: demoPassHash,
        fullNameAr: 'فريد منصوري',
        fullNameFr: 'Farid Mansouri',
        role: 'accountant',
        branchId: null,
        phone: '07.70.45.22.90',
        isActive: true,
        isDemo: true,
      },
      {
        email: 'training@atheer-demo.dz',
        passwordHash: demoPassHash,
        fullNameAr: 'خالد زروق',
        fullNameFr: 'Khaled Zerrouk',
        role: 'training_manager',
        branchId: bAlg.id,
        phone: '06.96.72.28.41',
        isActive: true,
        isDemo: true,
      },
      {
        email: 'kindergarten@atheer-demo.dz',
        passwordHash: demoPassHash,
        fullNameAr: 'سعاد بوخاري',
        fullNameFr: 'Souad Boukhari',
        role: 'kindergarten_supervisor',
        branchId: bHq.id,
        phone: '05.58.73.50.10',
        isActive: true,
        isDemo: true,
      },
      {
        email: 'teacher@atheer-demo.dz',
        passwordHash: demoPassHash,
        fullNameAr: 'تواتي صالح',
        fullNameFr: 'Salah Touati',
        role: 'teacher',
        branchId: bHq.id,
        phone: '06.64.19.83.27',
        isActive: true,
        isDemo: true,
      },
      {
        email: 'reception@atheer-demo.dz',
        passwordHash: demoPassHash,
        fullNameAr: 'إيمان حاجي',
        fullNameFr: 'Imane Hadji',
        role: 'receptionist',
        branchId: bHq.id,
        phone: '05.41.90.15.63',
        isActive: true,
        isDemo: true,
      },
    ])
    .returning();

  const uDirector = insertedUsers[0];
  const uAccountant = insertedUsers[3];
  const uKg = insertedUsers[5];
  const uTeacher = insertedUsers[6];

  // 4. Academic Years
  const insertedYears = await db
    .insert(academicYears)
    .values([
      {
        code: '2025-2026',
        labelAr: 'السنة الدراسية 2025 / 2026',
        labelFr: 'Année scolaire 2025 / 2026',
        startDate: '2025-09-15',
        endDate: '2026-06-30',
        isCurrent: false,
      },
      {
        code: '2026-2027',
        labelAr: 'السنة الدراسية 2026 / 2027',
        labelFr: 'Année scolaire 2026 / 2027',
        startDate: '2026-09-15',
        endDate: '2027-06-30',
        isCurrent: true,
      },
    ])
    .returning();
  const currentYear = insertedYears[1];

  // 5. Rooms
  const insertedRooms = await db
    .insert(rooms)
    .values([
      { branchId: bHq.id, code: 'TRT-101', nameAr: 'قاعة ابن خلدون 101', nameFr: 'Salle Ibn Khaldoun 101', floor: '1', roomType: 'classroom', capacity: 28, equipment: 'سبورة ذكية، جهاز عرض، تكييف' },
      { branchId: bHq.id, code: 'TRT-102', nameAr: 'قاعة الخوارزمي 102', nameFr: 'Salle Al-Khwarizmi 102', floor: '1', roomType: 'classroom', capacity: 26, equipment: 'سبورة بيضاء، مكيف هواء' },
      { branchId: bHq.id, code: 'TRT-201', nameAr: 'مخبر الإعلام الآلي والبرمجة', nameFr: 'Labo Informatique & Code', floor: '2', roomType: 'lab', capacity: 18, equipment: '18 حاسوب، شبكة ألياف بصرية، عرض تفاعلي' },
      { branchId: bHq.id, code: 'TRT-202', nameAr: 'قاعة اللغات الحية (Deutsch/EN)', nameFr: 'Salle des Langues (DE/EN/FR)', floor: '2', roomType: 'classroom', capacity: 20, equipment: 'نظام صوتي، شاشة 65 بوصة' },
      { branchId: bHq.id, code: 'TRT-KG1', nameAr: 'جناح روضة أثير — البراعم', nameFr: 'Aile Crèche — Bourgeons', floor: '0', roomType: 'kindergarten', capacity: 22, equipment: 'أرضية آمنة، ألعاب تربوية، كاميرات مراقبة' },
      { branchId: bHq.id, code: 'TRT-KG2', nameAr: 'جناح روضة أثير — التمهيدي', nameFr: 'Aile Crèche — Préparatoire', floor: '0', roomType: 'kindergarten', capacity: 24, equipment: 'طاولات أطفال، مكتبة مصورة، تكييف' },
      { branchId: bAlg.id, code: 'ALG-W01', nameAr: 'ورشة الحلويات والطبخ الفندقي', nameFr: 'Atelier Pâtisserie & Cuisine', floor: '0', roomType: 'kitchen', capacity: 16, equipment: 'أفران احترافية، خلاطات، طاولات ستانلس' },
      { branchId: bAlg.id, code: 'ALG-W02', nameAr: 'ورشة الخياطة والتصميم', nameFr: 'Atelier Couture & Stylisme', floor: '1', roomType: 'workshop', capacity: 16, equipment: '14 ماكينة خياطة صناعية، طاولة تفصيل' },
      { branchId: bAlg.id, code: 'ALG-S01', nameAr: 'إستديو أثير للتصوير وصناعة المحتوى', nameFr: 'Studio Photo & Contenu', floor: '2', roomType: 'studio', capacity: 14, equipment: 'إضاءة Softbox، ميكروفونات بودكاست، كاميرات' },
      { branchId: bAlg.id, code: 'ALG-W03', nameAr: 'ورشة الحلاقة والتجميل', nameFr: 'Atelier Coiffure & Esthétique', floor: '1', roomType: 'workshop', capacity: 14, equipment: 'كراسي احترافية، مرايا مضيئة، أدوات تعقيم' },
    ])
    .returning();

  // 6. Employees & Teachers (Incorporating real Atheer teachers from uploaded posters)
  const insertedEmployees = await db
    .insert(employees)
    .values([
      {
        employeeCode: 'EMP-001',
        userId: uTeacher.id,
        branchId: bHq.id,
        fullNameAr: 'تواتي صالح',
        fullNameFr: 'Salah Touati',
        department: 'education',
        positionAr: 'أستاذ مادة الفيزياء',
        positionFr: 'Enseignant de Physique',
        specialty: 'Physics / BAC',
        isTeacher: true,
        contractType: 'part_time',
        compensationType: 'percentage',
        baseSalaryDzd: 65000,
        phone: '06.64.19.83.27',
        email: 's.touati@atheer-tiaret.dz',
        hireDate: '2022-09-10',
        photoUrl: '/assets/aistudio/1798226163590_ea1187f8.jpg',
      },
      {
        employeeCode: 'EMP-002',
        branchId: bHq.id,
        fullNameAr: 'عيسى محمد',
        fullNameFr: 'Mohamed Aissa',
        department: 'education',
        positionAr: 'أستاذ مادة الرياضيات',
        positionFr: 'Enseignant de Mathématiques',
        specialty: 'Mathematics / BAC',
        isTeacher: true,
        contractType: 'part_time',
        compensationType: 'percentage',
        baseSalaryDzd: 68000,
        phone: '06.71.55.12.40',
        email: 'm.aissa@atheer-tiaret.dz',
        hireDate: '2021-09-05',
        photoUrl: '/assets/aistudio/1798226171349_227fa57b.jpg',
      },
      {
        employeeCode: 'EMP-003',
        branchId: bHq.id,
        fullNameAr: 'عايد حليمة',
        fullNameFr: 'Halima Aid',
        department: 'education',
        positionAr: 'أستاذة مادة الفلسفة',
        positionFr: 'Enseignante de Philosophie',
        specialty: 'Philosophy / BAC 2027',
        isTeacher: true,
        contractType: 'part_time',
        compensationType: 'percentage',
        baseSalaryDzd: 52000,
        phone: '05.53.91.48.22',
        email: 'h.aid@atheer-tiaret.dz',
        hireDate: '2023-09-15',
        photoUrl: '/assets/aistudio/1798226222580_236a5ea6.jpg',
      },
      {
        employeeCode: 'EMP-004',
        branchId: bHq.id,
        fullNameAr: 'بن حليمة محمد',
        fullNameFr: 'Mhammed Benhlima',
        department: 'education',
        positionAr: 'أستاذ اللغة الألمانية (B1/B2)',
        positionFr: "Enseignant d'Allemand (B1/B2)",
        specialty: 'German Language',
        isTeacher: true,
        contractType: 'permanent',
        compensationType: 'monthly',
        baseSalaryDzd: 72000,
        phone: '06.68.33.77.14',
        email: 'm.benhlima@atheer-tiaret.dz',
        hireDate: '2022-02-01',
      },
      {
        employeeCode: 'EMP-005',
        branchId: bAlg.id,
        fullNameAr: 'نادية بلقاسم',
        fullNameFr: 'Nadia Belkacem',
        department: 'training',
        positionAr: 'مكونة الحلويات العصرية والتقليدية',
        positionFr: 'Formatrice Pâtisserie Moderne & Trad.',
        specialty: 'Pastry & Culinary',
        isTeacher: true,
        contractType: 'permanent',
        compensationType: 'monthly',
        baseSalaryDzd: 60000,
        phone: '07.72.18.60.05',
        email: 'n.belkacem@atheer-tiaret.dz',
        hireDate: '2023-01-12',
      },
      {
        employeeCode: 'EMP-006',
        branchId: bAlg.id,
        fullNameAr: 'أحمد براهيمي',
        fullNameFr: 'Ahmed Brahimi',
        department: 'training',
        positionAr: 'مكون الطبخ الفندقي والإيطالي',
        positionFr: 'Formateur Cuisine Hôtelière & Italienne',
        specialty: 'Cooking & Pizza',
        isTeacher: true,
        contractType: 'contractor',
        compensationType: 'per_session',
        baseSalaryDzd: 55000,
        phone: '06.99.41.02.88',
        hireDate: '2023-10-01',
      },
      {
        employeeCode: 'EMP-007',
        branchId: bAlg.id,
        fullNameAr: 'فتيحة عبد اللاوي',
        fullNameFr: 'Fatiha Abdellaoui',
        department: 'training',
        positionAr: 'مكونة الخياطة والتفصيل (نساء ورجال)',
        positionFr: 'Formatrice Couture & Patronage',
        specialty: 'Sewing',
        isTeacher: true,
        contractType: 'permanent',
        compensationType: 'monthly',
        baseSalaryDzd: 54000,
        phone: '05.56.20.49.71',
        hireDate: '2022-05-15',
      },
      {
        employeeCode: 'EMP-008',
        branchId: bHq.id,
        fullNameAr: 'أمين مزيان',
        fullNameFr: 'Amine Meziane',
        department: 'training',
        positionAr: 'مكون الإعلام الآلي والبرمجة',
        positionFr: 'Formateur Informatique & Développement',
        specialty: 'Computer Science & Programming',
        isTeacher: true,
        contractType: 'permanent',
        compensationType: 'monthly',
        baseSalaryDzd: 70000,
        phone: '06.62.08.95.33',
        email: 'a.meziane@atheer-tiaret.dz',
        hireDate: '2023-03-01',
      },
      {
        employeeCode: 'EMP-009',
        branchId: bAlg.id,
        fullNameAr: 'يوسف بن سالم',
        fullNameFr: 'Youcef Bensalem',
        department: 'media',
        positionAr: 'مكون التصوير الفوتوغرافي والتصميم',
        positionFr: 'Formateur Photographie & Design',
        specialty: 'Photography & Graphic Design',
        isTeacher: true,
        contractType: 'part_time',
        compensationType: 'monthly',
        baseSalaryDzd: 48000,
        phone: '07.75.34.12.66',
        hireDate: '2024-01-10',
      },
      {
        employeeCode: 'EMP-010',
        userId: uKg.id,
        branchId: bHq.id,
        fullNameAr: 'سعاد بوخاري',
        fullNameFr: 'Souad Boukhari',
        department: 'kindergarten',
        positionAr: 'مشرفة روضة أثير',
        positionFr: 'Responsable Crèche Atheer',
        specialty: 'Early Childhood',
        isTeacher: false,
        contractType: 'permanent',
        compensationType: 'monthly',
        baseSalaryDzd: 52000,
        phone: '05.58.73.50.10',
        email: 'kindergarten@atheer-demo.dz',
        hireDate: '2021-10-01',
      },
      {
        employeeCode: 'EMP-011',
        userId: uAccountant.id,
        branchId: bHq.id,
        fullNameAr: 'فريد منصوري',
        fullNameFr: 'Farid Mansouri',
        department: 'finance',
        positionAr: 'محاسب رئيسي',
        positionFr: 'Comptable Principal',
        isTeacher: false,
        contractType: 'permanent',
        compensationType: 'monthly',
        baseSalaryDzd: 64000,
        phone: '07.70.45.22.90',
        email: 'accountant@atheer-demo.dz',
        hireDate: '2022-01-15',
      },
      {
        employeeCode: 'EMP-012',
        branchId: bHq.id,
        fullNameAr: 'أمينة خالدي',
        fullNameFr: 'Amina Khaldi',
        department: 'kindergarten',
        positionAr: 'مربية أطفال — فوج البراعم',
        positionFr: 'Éducatrice — Groupe Bourgeons',
        isTeacher: false,
        contractType: 'permanent',
        compensationType: 'monthly',
        baseSalaryDzd: 38000,
        phone: '05.49.11.78.20',
        hireDate: '2023-09-01',
      },
    ])
    .returning();

  const empTouati = insertedEmployees[0];
  const empAissa = insertedEmployees[1];
  const empAid = insertedEmployees[2];
  const empBenhlima = insertedEmployees[3];
  const empNadia = insertedEmployees[4];
  const empAhmed = insertedEmployees[5];
  const empFatiha = insertedEmployees[6];
  const empAmine = insertedEmployees[7];
  const empYoucef = insertedEmployees[8];

  // 7. Programs (Education + Real Atheer Training Catalog + Languages)
  const insertedPrograms = await db
    .insert(programs)
    .values([
      {
        code: 'EDU-BAC-PHY',
        branchId: bHq.id,
        programType: 'education',
        category: 'bac_prep',
        titleAr: 'دعم الفيزياء — بكالوريا 2027',
        titleFr: 'Soutien Physique — BAC 2027',
        schoolLevel: 'bac',
        feeDzd: 2500,
        billingCycle: 'monthly',
        durationWeeks: 32,
        totalHours: 96,
        maxSeats: 28,
        trainerId: empTouati.id,
        status: 'active',
        descriptionAr: 'دروس دعم مكثفة وحل مواضيع البكالوريا مع الأستاذ تواتي صالح.',
        descriptionFr: 'Cours de soutien intensifs et sujets BAC avec Pr. Salah Touati.',
      },
      {
        code: 'EDU-BAC-MATH',
        branchId: bHq.id,
        programType: 'education',
        category: 'bac_prep',
        titleAr: 'دعم الرياضيات — بكالوريا 2027',
        titleFr: 'Soutien Mathématiques — BAC 2027',
        schoolLevel: 'bac',
        feeDzd: 2500,
        billingCycle: 'monthly',
        durationWeeks: 32,
        totalHours: 96,
        maxSeats: 26,
        trainerId: empAissa.id,
        status: 'active',
        descriptionAr: 'تحضير شامل في الدوال، الاحتمالات والهندسة مع الأستاذ عيسى محمد.',
        descriptionFr: 'Préparation complète BAC Mathématiques avec Pr. Mohamed Aissa.',
      },
      {
        code: 'EDU-BAC-PHI',
        branchId: bHq.id,
        programType: 'education',
        category: 'bac_prep',
        titleAr: 'دعم الفلسفة — بكالوريا 2027',
        titleFr: 'Soutien Philosophie — BAC 2027',
        schoolLevel: 'bac',
        feeDzd: 2000,
        billingCycle: 'monthly',
        durationWeeks: 30,
        totalHours: 60,
        maxSeats: 28,
        trainerId: empAid.id,
        status: 'active',
        descriptionAr: 'منهجية المقالة الفلسفية لجميع الشعب مع الأستاذة عايد حليمة.',
        descriptionFr: 'Méthodologie de la dissertation avec Pr. Halima Aid.',
      },
      {
        code: 'LNG-DE-B2',
        branchId: bHq.id,
        programType: 'languages',
        category: 'languages',
        titleAr: 'اللغة الألمانية — مستوى B1 / B2',
        titleFr: 'Langue Allemande — Niveau B1 / B2',
        schoolLevel: 'adult',
        feeDzd: 14000,
        billingCycle: 'course',
        durationWeeks: 12,
        totalHours: 72,
        maxSeats: 20,
        trainerId: empBenhlima.id,
        status: 'active',
        descriptionAr: 'تكوين معتمد بشهادة Athir Schule Tiaret مع الأستاذ بن حليمة محمد.',
        descriptionFr: 'Formation certifiée Athir Schule Tiaret.',
      },
      {
        code: 'TRN-SEW-01',
        branchId: bAlg.id,
        programType: 'training',
        category: 'sewing',
        titleAr: 'تكوين الخياطة والتفصيل (نساء + رجال)',
        titleFr: 'Formation Couture & Stylisme (F/H)',
        schoolLevel: 'adult',
        feeDzd: 18000,
        billingCycle: 'course',
        durationWeeks: 12,
        totalHours: 80,
        maxSeats: 16,
        trainerId: empFatiha.id,
        status: 'active',
        descriptionAr: 'خياطة عصرية وتقليدية، باتروناج وتفصيل عملي مع شهادة تأهيل.',
        descriptionFr: 'Couture moderne et traditionnelle, patronage pratique.',
      },
      {
        code: 'TRN-PAS-01',
        branchId: bAlg.id,
        programType: 'training',
        category: 'pastry',
        titleAr: 'الحلويات العصرية والتقليدية',
        titleFr: 'Pâtisserie Moderne & Traditionnelle',
        schoolLevel: 'adult',
        feeDzd: 22000,
        billingCycle: 'course',
        durationWeeks: 10,
        totalHours: 64,
        maxSeats: 16,
        trainerId: empNadia.id,
        status: 'active',
        descriptionAr: 'تحضير الحلويات الجزائرية والفرنسية وتزيين الكيك الاحترافي.',
        descriptionFr: 'Gâteaux algériens, entremets et cake design.',
      },
      {
        code: 'TRN-COK-01',
        branchId: bAlg.id,
        programType: 'training',
        category: 'cooking',
        titleAr: 'الطبخ الجماعي والفندقي والإيطالي والبيتزا',
        titleFr: 'Cuisine Hôtelière, Italienne & Pizza',
        schoolLevel: 'adult',
        feeDzd: 24000,
        billingCycle: 'course',
        durationWeeks: 10,
        totalHours: 70,
        maxSeats: 16,
        trainerId: empAhmed.id,
        status: 'active',
      },
      {
        code: 'TRN-CS-01',
        branchId: bHq.id,
        programType: 'training',
        category: 'programming',
        titleAr: 'إعلام آلي وبرمجة تطبيقات الويب',
        titleFr: 'Informatique & Programmation Web',
        schoolLevel: 'adult',
        feeDzd: 19500,
        billingCycle: 'course',
        durationWeeks: 12,
        totalHours: 72,
        maxSeats: 18,
        trainerId: empAmine.id,
        status: 'active',
      },
      {
        code: 'TRN-PHO-01',
        branchId: bAlg.id,
        programType: 'training',
        category: 'photography',
        titleAr: 'التصوير الفوتوغرافي والتصميم الغرافيكي',
        titleFr: 'Photographie & Design Graphique',
        schoolLevel: 'adult',
        feeDzd: 16500,
        billingCycle: 'course',
        durationWeeks: 8,
        totalHours: 48,
        maxSeats: 14,
        trainerId: empYoucef.id,
        status: 'active',
      },
      {
        code: 'TRN-BEA-01',
        branchId: bAlg.id,
        programType: 'training',
        category: 'beauty',
        titleAr: 'حلاقة وتجميل (رجال + نساء)',
        titleFr: 'Coiffure & Esthétique (H/F)',
        schoolLevel: 'adult',
        feeDzd: 20000,
        billingCycle: 'course',
        durationWeeks: 12,
        totalHours: 72,
        maxSeats: 14,
        trainerId: empFatiha.id,
        status: 'active',
      },
      {
        code: 'TRN-GRH-01',
        branchId: bHq.id,
        programType: 'training',
        category: 'grh',
        titleAr: 'تسيير الموارد البشرية GRH',
        titleFr: 'Gestion des Ressources Humaines (GRH)',
        schoolLevel: 'university',
        feeDzd: 15000,
        billingCycle: 'course',
        durationWeeks: 8,
        totalHours: 40,
        maxSeats: 20,
        trainerId: empAmine.id,
        status: 'active',
      },
      {
        code: 'TRN-CHL-01',
        branchId: bHq.id,
        programType: 'training',
        category: 'childcare',
        titleAr: 'مربية أطفال ومسيرة روضة',
        titleFr: 'Éducatrice & Directrice de Crèche',
        schoolLevel: 'adult',
        feeDzd: 17000,
        billingCycle: 'course',
        durationWeeks: 10,
        totalHours: 60,
        maxSeats: 18,
        trainerId: empNadia.id,
        status: 'active',
      },
    ])
    .returning();

  const pPhy = insertedPrograms[0];
  const pMath = insertedPrograms[1];
  const pPhi = insertedPrograms[2];
  const pGer = insertedPrograms[3];
  const pSew = insertedPrograms[4];
  const pPas = insertedPrograms[5];
  const pCok = insertedPrograms[6];
  const pCs = insertedPrograms[7];
  const pPho = insertedPrograms[8];

  const r101 = insertedRooms[0];
  const r102 = insertedRooms[1];
  const rLab = insertedRooms[2];
  const rLang = insertedRooms[3];
  const rKit = insertedRooms[6];
  const rSew = insertedRooms[7];
  const rStu = insertedRooms[8];

  // 8. Groups & Conflict-Free Schedules (matching real Atheer poster slots for Physics & Math!)
  const insertedGroups = await db
    .insert(groups)
    .values([
      {
        code: 'GRP-PHY-1',
        branchId: bHq.id,
        programId: pPhy.id,
        academicYearId: currentYear.id,
        roomId: r101.id,
        teacherId: empTouati.id,
        nameAr: 'فيزياء BAC — الفوج الأول',
        nameFr: 'Physique BAC — Groupe 1',
        dayOfWeek: 'friday',
        secondaryDay: 'saturday',
        startTime: '08:00',
        endTime: '09:30',
        maxSeats: 28,
      },
      {
        code: 'GRP-PHY-2',
        branchId: bHq.id,
        programId: pPhy.id,
        academicYearId: currentYear.id,
        roomId: r101.id,
        teacherId: empTouati.id,
        nameAr: 'فيزياء BAC — الفوج الثاني',
        nameFr: 'Physique BAC — Groupe 2',
        dayOfWeek: 'friday',
        secondaryDay: 'saturday',
        startTime: '09:30',
        endTime: '11:00',
        maxSeats: 28,
      },
      {
        code: 'GRP-PHY-3',
        branchId: bHq.id,
        programId: pPhy.id,
        academicYearId: currentYear.id,
        roomId: r101.id,
        teacherId: empTouati.id,
        nameAr: 'فيزياء BAC — الفوج الثالث',
        nameFr: 'Physique BAC — Groupe 3',
        dayOfWeek: 'friday',
        secondaryDay: 'saturday',
        startTime: '11:00',
        endTime: '12:30',
        maxSeats: 28,
      },
      {
        code: 'GRP-MATH-1',
        branchId: bHq.id,
        programId: pMath.id,
        academicYearId: currentYear.id,
        roomId: r102.id,
        teacherId: empAissa.id,
        nameAr: 'رياضيات BAC — الفوج الأول',
        nameFr: 'Maths BAC — Groupe 1',
        dayOfWeek: 'friday',
        secondaryDay: 'saturday',
        startTime: '08:00',
        endTime: '09:30',
        maxSeats: 26,
      },
      {
        code: 'GRP-MATH-2',
        branchId: bHq.id,
        programId: pMath.id,
        academicYearId: currentYear.id,
        roomId: r102.id,
        teacherId: empAissa.id,
        nameAr: 'رياضيات BAC — الفوج الثاني',
        nameFr: 'Maths BAC — Groupe 2',
        dayOfWeek: 'friday',
        secondaryDay: 'saturday',
        startTime: '09:30',
        endTime: '11:00',
        maxSeats: 26,
      },
      {
        code: 'GRP-PHI-1',
        branchId: bHq.id,
        programId: pPhi.id,
        academicYearId: currentYear.id,
        roomId: r101.id,
        teacherId: empAid.id,
        nameAr: 'فلسفة BAC 2027 — الفوج الأول',
        nameFr: 'Philosophie BAC 2027 — Groupe 1',
        dayOfWeek: 'sunday',
        secondaryDay: 'wednesday',
        startTime: '17:00',
        endTime: '18:30',
        maxSeats: 28,
      },
      {
        code: 'GRP-DE-B2',
        branchId: bHq.id,
        programId: pGer.id,
        academicYearId: currentYear.id,
        roomId: rLang.id,
        teacherId: empBenhlima.id,
        nameAr: 'ألمانية B2 — دفعة أكتوبر',
        nameFr: 'Allemand B2 — Promo Octobre',
        dayOfWeek: 'monday',
        secondaryDay: 'wednesday',
        startTime: '16:00',
        endTime: '18:00',
        maxSeats: 20,
      },
      {
        code: 'GRP-SEW-1',
        branchId: bAlg.id,
        programId: pSew.id,
        academicYearId: currentYear.id,
        roomId: rSew.id,
        teacherId: empFatiha.id,
        nameAr: 'خياطة وتفصيل — فوج الصباح',
        nameFr: 'Couture — Groupe Matin',
        dayOfWeek: 'sunday',
        secondaryDay: 'tuesday',
        startTime: '09:00',
        endTime: '12:00',
        maxSeats: 16,
      },
      {
        code: 'GRP-PAS-1',
        branchId: bAlg.id,
        programId: pPas.id,
        academicYearId: currentYear.id,
        roomId: rKit.id,
        teacherId: empNadia.id,
        nameAr: 'حلويات عصرية — فوج 04',
        nameFr: 'Pâtisserie Moderne — Groupe 04',
        dayOfWeek: 'monday',
        secondaryDay: 'thursday',
        startTime: '13:30',
        endTime: '16:30',
        maxSeats: 16,
      },
      {
        code: 'GRP-CS-1',
        branchId: bHq.id,
        programId: pCs.id,
        academicYearId: currentYear.id,
        roomId: rLab.id,
        teacherId: empAmine.id,
        nameAr: 'برمجة وإعلام آلي — فوج المساء',
        nameFr: 'Programmation & Info — Soir',
        dayOfWeek: 'tuesday',
        secondaryDay: 'thursday',
        startTime: '16:30',
        endTime: '18:30',
        maxSeats: 18,
      },
      {
        code: 'GRP-PHO-1',
        branchId: bAlg.id,
        programId: pPho.id,
        academicYearId: currentYear.id,
        roomId: rStu.id,
        teacherId: empYoucef.id,
        nameAr: 'تصوير فوتوغرافي — فوج عطلة الأسبوع',
        nameFr: 'Photographie — Week-end',
        dayOfWeek: 'saturday',
        secondaryDay: null,
        startTime: '14:00',
        endTime: '17:00',
        maxSeats: 14,
      },
    ])
    .returning();

  // 9. Students (fictional demonstration learners in Tiaret)
  const studentSeed = [
    { studentCode: 'STD-2026-001', branchId: bHq.id, fullNameAr: 'دلال محمد زكريا', fullNameFr: 'Dellal Mohamed Zakaria', gender: 'male', birthDate: '2004-03-14', phone: '06.61.88.12.01', address: 'حي الزعرورة، تيارت', schoolLevel: 'university', track: 'languages', registeredAt: isoDaysAgo(62) },
    { studentCode: 'STD-2026-002', branchId: bHq.id, fullNameAr: 'بن علي ياسمين', fullNameFr: 'Benali Yasmine', gender: 'female', birthDate: '2009-05-20', phone: '05.51.40.23.11', guardianName: 'بن علي كريم', guardianPhone: '06.62.19.00.45', guardianRelation: 'الأب', address: 'وسط المدينة، تيارت', schoolLevel: 'bac', track: 'education', registeredAt: isoDaysAgo(55) },
    { studentCode: 'STD-2026-003', branchId: bHq.id, fullNameAr: 'بوزيد أيمن', fullNameFr: 'Bouzid Aymen', gender: 'male', birthDate: '2009-01-08', phone: '07.71.09.33.82', guardianName: 'بوزيد رشيد', guardianPhone: '06.61.77.54.12', guardianRelation: 'الأب', address: 'حي لاكادمي، تيارت', schoolLevel: 'bac', track: 'education', registeredAt: isoDaysAgo(48) },
    { studentCode: 'STD-2026-004', branchId: bHq.id, fullNameAr: 'خليفي سارة', fullNameFr: 'Khelifi Sara', gender: 'female', birthDate: '2009-11-12', phone: '05.54.61.29.40', guardianName: 'خليفي نوال', guardianPhone: '05.50.33.19.81', guardianRelation: 'الأم', address: 'حي كارمان، تيارت', schoolLevel: 'bac', track: 'education', registeredAt: isoDaysAgo(42) },
    { studentCode: 'STD-2026-005', branchId: bAlg.id, fullNameAr: 'مرابط خديجة', fullNameFr: 'Merabet Khadidja', gender: 'female', birthDate: '1999-07-02', phone: '06.65.12.78.90', address: 'طريق الجزائر، تيارت', schoolLevel: 'adult', track: 'training', registeredAt: isoDaysAgo(38) },
    { studentCode: 'STD-2026-006', branchId: bAlg.id, fullNameAr: 'حسايني نور الهدى', fullNameFr: 'Hassaini Nour El Houda', gender: 'female', birthDate: '2001-09-19', phone: '07.73.50.44.18', address: 'حي سيدي خالد، تيارت', schoolLevel: 'adult', track: 'training', registeredAt: isoDaysAgo(35) },
    { studentCode: 'STD-2026-007', branchId: bAlg.id, fullNameAr: 'قاسمي مروان', fullNameFr: 'Kasmi Marouane', gender: 'male', birthDate: '1998-04-27', phone: '06.68.90.11.34', address: 'فرندة / تيارت', schoolLevel: 'adult', track: 'training', registeredAt: isoDaysAgo(30) },
    { studentCode: 'STD-2026-008', branchId: bHq.id, fullNameAr: 'بن عمار إسلام', fullNameFr: 'Benamar Islam', gender: 'male', birthDate: '2003-02-11', phone: '05.52.87.60.21', address: 'حي 400 مسكن، تيارت', schoolLevel: 'university', track: 'training', registeredAt: isoDaysAgo(27) },
    { studentCode: 'STD-2026-009', branchId: bHq.id, fullNameAr: 'زيتوني ريمة', fullNameFr: 'Zitouni Rima', gender: 'female', birthDate: '2009-08-30', phone: '06.69.43.21.55', guardianName: 'زيتوني عمار', guardianPhone: '06.60.12.34.98', guardianRelation: 'الأب', address: 'حي فولان، تيارت', schoolLevel: 'bac', track: 'education', registeredAt: isoDaysAgo(21) },
    { studentCode: 'STD-2026-010', branchId: bHq.id, fullNameAr: 'شريف إلياس', fullNameFr: 'Cherif Ilyes', gender: 'male', birthDate: '2002-12-05', phone: '07.70.18.92.44', address: 'السوقر / تيارت', schoolLevel: 'university', track: 'languages', registeredAt: isoDaysAgo(18) },
    { studentCode: 'STD-2026-011', branchId: bAlg.id, fullNameAr: 'رحماني أمل', fullNameFr: 'Rahmani Amel', gender: 'female', birthDate: '1997-06-14', phone: '05.57.33.80.16', address: 'حي السنبلة، تيارت', schoolLevel: 'adult', track: 'training', registeredAt: isoDaysAgo(12) },
    { studentCode: 'STD-2026-012', branchId: bHq.id, fullNameAr: 'لعبيدي أنس', fullNameFr: 'Labidi Anas', gender: 'male', birthDate: '2009-10-03', phone: '06.63.75.49.28', guardianName: 'لعبيدي مصطفى', guardianPhone: '07.71.66.23.09', guardianRelation: 'الأب', address: 'وسط المدينة، تيارت', schoolLevel: 'bac', track: 'education', registeredAt: isoDaysAgo(7) },
    { studentCode: 'STD-2026-013', branchId: bAlg.id, fullNameAr: 'عمراني حمزة', fullNameFr: 'Amrani Hamza', gender: 'male', birthDate: '2000-01-25', phone: '06.66.22.58.71', address: 'حي لاكوت، تيارت', schoolLevel: 'adult', track: 'training', registeredAt: isoDaysAgo(4) },
    { studentCode: 'STD-2026-014', branchId: bHq.id, fullNameAr: 'بوعلام آية', fullNameFr: 'Boualem Aya', gender: 'female', birthDate: '2005-04-17', phone: '05.59.04.31.62', address: 'حي ابن خلدون، تيارت', schoolLevel: 'university', track: 'languages', registeredAt: isoDaysAgo(2) },
  ];

  const insertedStudents = await db.insert(students).values(studentSeed).returning();

  // 10. Enrollments
  const enrollmentSpecs = [
    { sIdx: 0, p: pGer, g: insertedGroups[6], fee: 14000, paid: 14000, pct: 100, status: 'completed', daysAgo: 62 },
    { sIdx: 1, p: pPhy, g: insertedGroups[0], fee: 2500, paid: 2500, pct: 55, status: 'active', daysAgo: 55 },
    { sIdx: 1, p: pMath, g: insertedGroups[3], fee: 2500, paid: 2500, pct: 50, status: 'active', daysAgo: 54 },
    { sIdx: 2, p: pPhy, g: insertedGroups[1], fee: 2500, paid: 1500, pct: 48, status: 'active', daysAgo: 48 },
    { sIdx: 2, p: pMath, g: insertedGroups[4], fee: 2500, paid: 2500, pct: 46, status: 'active', daysAgo: 47 },
    { sIdx: 3, p: pPhi, g: insertedGroups[5], fee: 2000, paid: 2000, pct: 60, status: 'active', daysAgo: 42 },
    { sIdx: 4, p: pSew, g: insertedGroups[7], fee: 18000, paid: 12000, pct: 65, status: 'active', daysAgo: 38 },
    { sIdx: 5, p: pPas, g: insertedGroups[8], fee: 22000, paid: 22000, pct: 72, status: 'active', daysAgo: 35 },
    { sIdx: 6, p: pCok, g: null, fee: 24000, paid: 14000, pct: 40, status: 'active', daysAgo: 30 },
    { sIdx: 7, p: pCs, g: insertedGroups[9], fee: 19500, paid: 19500, pct: 58, status: 'active', daysAgo: 27 },
    { sIdx: 8, p: pPhy, g: insertedGroups[2], fee: 2500, paid: 2500, pct: 40, status: 'active', daysAgo: 21 },
    { sIdx: 9, p: pGer, g: insertedGroups[6], fee: 14000, paid: 7000, pct: 45, status: 'active', daysAgo: 18 },
    { sIdx: 10, p: pPas, g: insertedGroups[8], fee: 22000, paid: 12000, pct: 35, status: 'active', daysAgo: 12 },
    { sIdx: 11, p: pMath, g: insertedGroups[3], fee: 2500, paid: 1000, pct: 20, status: 'active', daysAgo: 7 },
    { sIdx: 12, p: pPho, g: insertedGroups[10], fee: 16500, paid: 8500, pct: 25, status: 'active', daysAgo: 4 },
    { sIdx: 13, p: pGer, g: insertedGroups[6], fee: 14000, paid: 5000, pct: 15, status: 'active', daysAgo: 2 },
  ];

  const insertedEnrollments = [];
  for (const spec of enrollmentSpecs) {
    const st = insertedStudents[spec.sIdx];
    const [en] = await db
      .insert(enrollments)
      .values({
        studentId: st.id,
        programId: spec.p.id,
        groupId: spec.g ? spec.g.id : null,
        branchId: spec.p.branchId,
        agreedFeeDzd: spec.fee,
        discountDzd: 0,
        paidTotalDzd: spec.paid,
        balanceDzd: spec.fee - spec.paid,
        completionPercent: spec.pct,
        status: spec.status,
        enrolledDate: isoDaysAgo(spec.daysAgo),
      })
      .returning();
    insertedEnrollments.push({ en, st, spec });
  }

  // 11. Attendance Records & Exam Results
  const attDays = [isoDaysAgo(14), isoDaysAgo(7), isoDaysAgo(1)];
  for (let i = 0; i < insertedEnrollments.length; i++) {
    const item = insertedEnrollments[i];
    if (!item.en.groupId) continue;
    for (let dIdx = 0; dIdx < attDays.length; dIdx++) {
      const status = (i + dIdx) % 7 === 0 ? 'absent' : (i + dIdx) % 5 === 0 ? 'late' : 'present';
      await db
        .insert(attendanceRecords)
        .values({
          groupId: item.en.groupId,
          studentId: item.st.id,
          branchId: item.en.branchId,
          sessionDate: attDays[dIdx],
          status,
          recordedByUserId: uTeacher.id,
        })
        .onConflictDoNothing();
    }
  }

  await db.insert(examResults).values([
    { studentId: insertedStudents[1].id, groupId: insertedGroups[0].id, branchId: bHq.id, examTitle: 'الفرض الأول — الميكانيك', subject: 'الفيزياء', score: 175, maxScore: 200, examDate: isoDaysAgo(10), recordedByUserId: uTeacher.id },
    { studentId: insertedStudents[2].id, groupId: insertedGroups[1].id, branchId: bHq.id, examTitle: 'الفرض الأول — الميكانيك', subject: 'الفيزياء', score: 140, maxScore: 200, examDate: isoDaysAgo(10), recordedByUserId: uTeacher.id },
    { studentId: insertedStudents[1].id, groupId: insertedGroups[3].id, branchId: bHq.id, examTitle: 'اختبار الدوال العددية', subject: 'الرياضيات', score: 165, maxScore: 200, examDate: isoDaysAgo(6), recordedByUserId: uTeacher.id },
    { studentId: insertedStudents[2].id, groupId: insertedGroups[4].id, branchId: bHq.id, examTitle: 'اختبار الدوال العددية', subject: 'الرياضيات', score: 130, maxScore: 200, examDate: isoDaysAgo(6), recordedByUserId: uTeacher.id },
    { studentId: insertedStudents[3].id, groupId: insertedGroups[5].id, branchId: bHq.id, examTitle: 'مقالة جدلية تجريبية', subject: 'الفلسفة', score: 155, maxScore: 200, examDate: isoDaysAgo(5), recordedByUserId: uTeacher.id },
    { studentId: insertedStudents[0].id, groupId: insertedGroups[6].id, branchId: bHq.id, examTitle: 'Abschlussprüfung B2', subject: 'Deutsch B2', score: 182, maxScore: 200, examDate: isoDaysAgo(15), recordedByUserId: uTeacher.id },
  ]);

  // 12. Kindergarten Children (Protected module)
  const insertedChildren = await db
    .insert(kindergartenChildren)
    .values([
      {
        childCode: 'KG-2026-01',
        branchId: bHq.id,
        fullNameAr: 'آدم بن موسى',
        fullNameFr: 'Adam Benmoussa',
        birthDate: '2022-04-10',
        gender: 'male',
        groupName: 'فوج البراعم (3-4)',
        monthlyFeeDzd: 6500,
        balanceDzd: 0,
        subscriptionStatus: 'active',
        guardianName: 'بن موسى سليم',
        guardianPhone: '06.61.14.90.22',
        emergencyContactName: 'خديجة بن موسى (الأم)',
        emergencyContactPhone: '05.52.14.90.23',
        authorizedPickup: 'الأب: بن موسى سليم | الأم: خديجة بن موسى | الجدة: فاطمة',
        medicalNotes: 'لا توجد حساسية معروفة',
        adminNotes: 'طفل اجتماعي ونشيط',
        enrolledDate: isoDaysAgo(80),
      },
      {
        childCode: 'KG-2026-02',
        branchId: bHq.id,
        fullNameAr: 'لينا قاضي',
        fullNameFr: 'Lina Kadi',
        birthDate: '2021-11-22',
        gender: 'female',
        groupName: 'فوج النجوم (4-5)',
        monthlyFeeDzd: 6500,
        balanceDzd: 3000,
        subscriptionStatus: 'active',
        guardianName: 'قاضي أمينة',
        guardianPhone: '05.55.80.17.44',
        emergencyContactName: 'قاضي وليد (الأب)',
        emergencyContactPhone: '06.65.80.17.45',
        authorizedPickup: 'الأم: قاضي أمينة | الأب: قاضي وليد',
        medicalNotes: 'حساسية خفيفة من الفول السوداني',
        enrolledDate: isoDaysAgo(70),
      },
      {
        childCode: 'KG-2026-03',
        branchId: bHq.id,
        fullNameAr: 'محمد ياسين تومي',
        fullNameFr: 'Mohamed Yacine Toumi',
        birthDate: '2021-01-15',
        gender: 'male',
        groupName: 'فوج التمهيدي (5-6)',
        monthlyFeeDzd: 7000,
        balanceDzd: 0,
        subscriptionStatus: 'active',
        guardianName: 'تومي عبد النور',
        guardianPhone: '07.70.64.28.19',
        emergencyContactName: 'تومي ليلى (الأم)',
        emergencyContactPhone: '05.50.64.28.20',
        authorizedPickup: 'الأب: تومي عبد النور | العم: تومي جمال',
        enrolledDate: isoDaysAgo(90),
      },
      {
        childCode: 'KG-2026-04',
        branchId: bHq.id,
        fullNameAr: 'ملاك بن دحمان',
        fullNameFr: 'Malak Bendahmane',
        birthDate: '2022-07-08',
        gender: 'female',
        groupName: 'فوج البراعم (3-4)',
        monthlyFeeDzd: 6500,
        balanceDzd: 6500,
        subscriptionStatus: 'pending',
        guardianName: 'بن دحمان حفيظ',
        guardianPhone: '06.67.22.51.03',
        emergencyContactName: 'بن دحمان سلمى (الأم)',
        emergencyContactPhone: '05.57.22.51.04',
        authorizedPickup: 'الأب: بن دحمان حفيظ | الأم: بن دحمان سلمى',
        enrolledDate: isoDaysAgo(15),
      },
      {
        childCode: 'KG-2026-05',
        branchId: bHq.id,
        fullNameAr: 'إياد بلحاج',
        fullNameFr: 'Iyad Belhadj',
        birthDate: '2021-03-29',
        gender: 'male',
        groupName: 'فوج التمهيدي (5-6)',
        monthlyFeeDzd: 7000,
        balanceDzd: 0,
        subscriptionStatus: 'active',
        guardianName: 'بلحاج نسيمة',
        guardianPhone: '05.53.99.41.07',
        emergencyContactName: 'بلحاج فؤاد (الأب)',
        emergencyContactPhone: '06.63.99.41.08',
        authorizedPickup: 'الأم: بلحاج نسيمة | الأب: بلحاج فؤاد | الخالة: سميرة',
        enrolledDate: isoDaysAgo(60),
      },
      {
        childCode: 'KG-2026-06',
        branchId: bHq.id,
        fullNameAr: 'رتاج عيساوي',
        fullNameFr: 'Ritadj Aissaoui',
        birthDate: '2021-09-12',
        gender: 'female',
        groupName: 'فوج النجوم (4-5)',
        monthlyFeeDzd: 6500,
        balanceDzd: 0,
        subscriptionStatus: 'active',
        guardianName: 'عيساوي مراد',
        guardianPhone: '06.64.71.88.35',
        emergencyContactName: 'عيساوي حياة (الأم)',
        emergencyContactPhone: '05.54.71.88.36',
        authorizedPickup: 'الأب: عيساوي مراد | الأم: عيساوي حياة',
        enrolledDate: isoDaysAgo(45),
      },
    ])
    .returning();

  const today = isoDaysAgo(0);
  await db.insert(kindergartenAttendance).values([
    { childId: insertedChildren[0].id, branchId: bHq.id, attendanceDate: today, status: 'present', checkInTime: '08:05', recordedByUserId: uKg.id },
    { childId: insertedChildren[1].id, branchId: bHq.id, attendanceDate: today, status: 'present', checkInTime: '08:18', recordedByUserId: uKg.id },
    { childId: insertedChildren[2].id, branchId: bHq.id, attendanceDate: today, status: 'present', checkInTime: '07:55', checkOutTime: '12:15', pickedUpBy: 'الأب: تومي عبد النور', recordedByUserId: uKg.id },
    { childId: insertedChildren[3].id, branchId: bHq.id, attendanceDate: today, status: 'absent', notes: 'إشعار مسبق من ولي الأمر', recordedByUserId: uKg.id },
    { childId: insertedChildren[4].id, branchId: bHq.id, attendanceDate: today, status: 'present', checkInTime: '08:12', recordedByUserId: uKg.id },
    { childId: insertedChildren[5].id, branchId: bHq.id, attendanceDate: today, status: 'present', checkInTime: '08:25', recordedByUserId: uKg.id },
  ]);

  // 13. Cash Session & Verified Payments
  const [openCashSession] = await db
    .insert(cashSessions)
    .values({
      branchId: bHq.id,
      reference: `CSH-TRT-${today.replace(/-/g, '')}-01`,
      openedByUserId: uAccountant.id,
      openedByName: uAccountant.fullNameFr,
      openingBalanceDzd: 35000,
      expectedClosingDzd: 63500,
      status: 'open',
      sessionDate: today,
      notes: 'صندوق المقر الرئيسي — جلسة اليوم',
    })
    .returning();

  let paySeq = 1;
  for (const item of insertedEnrollments) {
    if (item.spec.paid <= 0) continue;
    const category = item.spec.p.programType === 'education' ? 'education' : item.spec.p.programType === 'languages' ? 'languages' : 'training';
    await db.insert(payments).values({
      reference: `PAY-TRT-2026-${String(paySeq).padStart(4, '0')}`,
      branchId: item.en.branchId,
      studentId: item.st.id,
      enrollmentId: item.en.id,
      cashSessionId: item.en.branchId === bHq.id ? openCashSession.id : null,
      payerName: item.st.fullNameAr,
      category,
      amountDzd: item.spec.paid,
      paymentMethod: paySeq % 4 === 0 ? 'ccp' : paySeq % 5 === 0 ? 'baridimob' : 'cash',
      status: 'verified',
      description: `${item.spec.p.titleAr}`,
      authorUserId: uAccountant.id,
      authorName: uAccountant.fullNameFr,
      paidDate: isoDaysAgo(Math.max(0, item.spec.daysAgo - 1)),
    });
    paySeq++;
  }

  // Kindergarten payments
  const kgPayments = [
    { child: insertedChildren[0], amount: 6500, days: 22 },
    { child: insertedChildren[1], amount: 3500, days: 19 },
    { child: insertedChildren[2], amount: 7000, days: 16 },
    { child: insertedChildren[4], amount: 7000, days: 11 },
    { child: insertedChildren[5], amount: 6500, days: 5 },
    { child: insertedChildren[0], amount: 6500, days: 0 },
  ];
  for (const kp of kgPayments) {
    await db.insert(payments).values({
      reference: `PAY-TRT-2026-${String(paySeq).padStart(4, '0')}`,
      branchId: bHq.id,
      childId: kp.child.id,
      cashSessionId: kp.days === 0 ? openCashSession.id : null,
      payerName: kp.child.guardianName,
      category: 'kindergarten',
      amountDzd: kp.amount,
      paymentMethod: 'cash',
      status: 'verified',
      description: `اشتراك روضة أثير — ${kp.child.fullNameAr}`,
      authorUserId: uAccountant.id,
      authorName: uAccountant.fullNameFr,
      paidDate: isoDaysAgo(kp.days),
    });
    paySeq++;
  }

  // Historical revenue entries for realistic multi-month trends
  const historicMonths = [
    { days: 150, amount: 185000, desc: 'تحصيل اشتراكات شهرية — أرشيف تجريبي', cat: 'education', b: bHq.id },
    { days: 120, amount: 245000, desc: 'تسجيلات دورات تكوين مهني — أرشيف تجريبي', cat: 'training', b: bAlg.id },
    { days: 95, amount: 132000, desc: 'اشتراكات روضة أثير — أرشيف تجريبي', cat: 'kindergarten', b: bHq.id },
    { days: 75, amount: 290000, desc: 'دفعة دورات اللغات والبرمجة — أرشيف تجريبي', cat: 'languages', b: bHq.id },
    { days: 45, amount: 215000, desc: 'تحصيل دورات الحلويات والخياطة — أرشيف تجريبي', cat: 'training', b: bAlg.id },
  ];
  for (const h of historicMonths) {
    await db.insert(payments).values({
      reference: `PAY-TRT-2026-${String(paySeq).padStart(4, '0')}`,
      branchId: h.b,
      payerName: 'تسوية جماعية — بيانات تجريبية',
      category: h.cat,
      amountDzd: h.amount,
      paymentMethod: 'bank_transfer',
      status: 'verified',
      description: h.desc,
      authorUserId: uAccountant.id,
      authorName: uAccountant.fullNameFr,
      paidDate: isoDaysAgo(h.days),
    });
    paySeq++;
  }

  // 14. Expenses
  await db.insert(expenses).values([
    { reference: 'EXP-2026-001', branchId: bHq.id, category: 'rent', vendor: 'ملكية المقر الرئيسي تيارت', amountDzd: 140000, paymentMethod: 'bank_transfer', description: 'إيجار المقر الرئيسي — شهري', authorUserId: uAccountant.id, authorName: uAccountant.fullNameFr, expenseDate: isoDaysAgo(25) },
    { reference: 'EXP-2026-002', branchId: bAlg.id, category: 'rent', vendor: 'فرع طريق الجزائر', amountDzd: 85000, paymentMethod: 'bank_transfer', description: 'إيجار ورشات التكوين — طريق الجزائر', authorUserId: uAccountant.id, authorName: uAccountant.fullNameFr, expenseDate: isoDaysAgo(24) },
    { reference: 'EXP-2026-003', branchId: bHq.id, category: 'teacher_comp', vendor: 'مستحقات أساتذة البكالوريا', amountDzd: 185000, paymentMethod: 'cash', description: 'تسوية نسب الأساتذة (فيزياء، رياضيات، فلسفة)', authorUserId: uAccountant.id, authorName: uAccountant.fullNameFr, expenseDate: isoDaysAgo(14) },
    { reference: 'EXP-2026-004', branchId: bAlg.id, category: 'supplies', vendor: 'مؤسسة التوريد الغذائي تيارت', amountDzd: 42000, paymentMethod: 'cash', description: 'مواد أولية لورشة الحلويات والطبخ الفندقي', authorUserId: uAccountant.id, authorName: uAccountant.fullNameFr, expenseDate: isoDaysAgo(9) },
    { reference: 'EXP-2026-005', branchId: bHq.id, category: 'utilities', vendor: 'سونلغاز + اتصالات الجزائر', amountDzd: 28500, paymentMethod: 'ccp', description: 'كهرباء، غاز واشتراك الألياف البصرية', authorUserId: uAccountant.id, authorName: uAccountant.fullNameFr, expenseDate: isoDaysAgo(6) },
    { reference: 'EXP-2026-006', branchId: bHq.id, category: 'marketing', vendor: 'إستديو أثير للمحتوى', amountDzd: 32000, paymentMethod: 'cash', description: 'حملات تعريفية بكالوريا 2027 والتكوينات', authorUserId: uAccountant.id, authorName: uAccountant.fullNameFr, expenseDate: isoDaysAgo(3) },
  ]);

  // 15. Employee attendance & Leave requests
  for (const emp of insertedEmployees.slice(0, 8)) {
    await db.insert(employeeAttendance).values({
      employeeId: emp.id,
      branchId: emp.branchId,
      attendanceDate: today,
      status: emp.id === empYoucef.id ? 'late' : 'present',
      checkIn: emp.id === empYoucef.id ? '09:15' : '08:00',
    });
  }
  await db.insert(leaveRequests).values([
    {
      employeeId: empFatiha.id,
      branchId: bAlg.id,
      leaveType: 'annual',
      startDate: isoDaysAgo(-10),
      endDate: isoDaysAgo(-14),
      daysCount: 5,
      status: 'pending',
      reason: 'إجازة عائلية بعد نهاية فوج الخياطة',
    },
    {
      employeeId: empAmine.id,
      branchId: bHq.id,
      leaveType: 'administrative',
      startDate: isoDaysAgo(20),
      endDate: isoDaysAgo(21),
      daysCount: 2,
      status: 'approved',
      reason: 'إجراءات إدارية',
      reviewedByUserId: uDirector.id,
    },
  ]);

  // 16. Certificates (Inspired by uploaded ATHIR SCHULE - TIARET German B2 certificate!)
  await db.insert(certificates).values([
    {
      certificateCode: 'CERT-ATH-DE-2026-001',
      branchId: bHq.id,
      studentId: insertedStudents[0].id,
      programId: pGer.id,
      language: 'de',
      certType: 'level',
      levelLabel: 'B2',
      trainerName: 'Benhlima Mhammed',
      issuedDate: isoDaysAgo(10),
      issuedByUserId: uDirector.id,
      issuedByName: uDirector.fullNameFr,
    },
    {
      certificateCode: 'CERT-ATH-TR-2026-002',
      branchId: bAlg.id,
      studentId: insertedStudents[5].id,
      programId: pPas.id,
      language: 'ar',
      certType: 'training',
      levelLabel: 'ممتاز',
      trainerName: 'نادية بلقاسم',
      issuedDate: isoDaysAgo(4),
      issuedByUserId: uDirector.id,
      issuedByName: uDirector.fullNameFr,
    },
    {
      certificateCode: 'CERT-ATH-FR-2026-003',
      branchId: bHq.id,
      studentId: insertedStudents[1].id,
      programId: pPhy.id,
      language: 'fr',
      certType: 'enrollment',
      levelLabel: 'BAC 2027',
      trainerName: 'Salah Touati',
      issuedDate: isoDaysAgo(2),
      issuedByUserId: uDirector.id,
      issuedByName: uDirector.fullNameFr,
    },
  ]);

  // 17. Notifications
  await db.insert(notifications).values([
    {
      branchId: bHq.id,
      type: 'registration',
      titleAr: 'تسجيل جديد في الألمانية B2',
      titleFr: 'Nouvelle inscription Allemand B2',
      messageAr: 'تم تسجيل الطالبة بوعلام آية في فوج الألمانية B2 بالمقر الرئيسي تيارت.',
      messageFr: 'Aya Boualem inscrite au groupe Allemand B2 au siège Tiaret.',
      linkModule: 'students',
      isRead: false,
    },
    {
      branchId: bHq.id,
      type: 'payment',
      titleAr: 'أقساط مستحقة التحصيل',
      titleFr: 'Soldes restants à recouvrer',
      messageAr: 'يوجد 7 متكونين وطفلين بالروضة لديهم أرصدة متبقية قيد المتابعة المالية.',
      messageFr: '7 apprenants et 2 enfants ont des soldes restants en attente.',
      linkModule: 'finance',
      isRead: false,
    },
    {
      branchId: bHq.id,
      type: 'kindergarten',
      titleAr: 'تنبيه غياب في روضة أثير',
      titleFr: 'Absence signalée — Crèche Atheer',
      messageAr: 'الطفلة ملاك بن دحمان مسجلة غائبة اليوم بإشعار مسبق من ولي الأمر.',
      messageFr: 'Malak Bendahmane absente aujourd’hui (préavis parent).',
      linkModule: 'kindergarten',
      isRead: false,
    },
    {
      branchId: bAlg.id,
      type: 'schedule',
      titleAr: 'انطلاق ورشة الحلويات العصرية',
      titleFr: 'Démarrage atelier Pâtisserie',
      messageAr: 'الفوج 04 جاهز في ورشة طريق الجزائر تحت إشراف المكونة نادية بلقاسم.',
      messageFr: "Groupe 04 prêt à l'annexe Route d'Alger avec Nadia Belkacem.",
      linkModule: 'scheduling',
      isRead: true,
    },
  ]);

  // 18. Initial Audit Log
  await db.insert(auditLogs).values([
    {
      userId: uDirector.id,
      userName: uDirector.fullNameFr,
      userRole: 'general_director',
      branchId: bHq.id,
      action: 'SYSTEM_SEED',
      entityType: 'organization',
      entityId: String(org.id),
      details: 'تهيئة بيئة العرض التجريبية لمنظومة أثير تيارت (بيانات افتراضية متكاملة)',
    },
    {
      userId: uAccountant.id,
      userName: uAccountant.fullNameFr,
      userRole: 'accountant',
      branchId: bHq.id,
      action: 'CASH_SESSION_OPEN',
      entityType: 'cash_session',
      entityId: String(openCashSession.id),
      details: 'فتح جلسة الصندوق اليومي برصيد افتتاحي 35,000 دج',
    },
  ]);

  console.log('ATHEER OS demo data seeded successfully.');
  return true;
}

// Helper to ensure demo user exists with password hash if server needs reset check
export async function getDemoAccountsSummary() {
  return db
    .select({
      id: users.id,
      email: users.email,
      fullNameAr: users.fullNameAr,
      fullNameFr: users.fullNameFr,
      role: users.role,
      branchId: users.branchId,
      isActive: users.isActive,
    })
    .from(users)
    .where(eq(users.isDemo, true))
    .orderBy(users.id);
}
