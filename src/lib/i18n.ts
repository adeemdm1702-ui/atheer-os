export type Lang = 'ar' | 'fr';

export function formatDzd(amount: number, lang: Lang = 'ar'): string {
  const num = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat(lang === 'ar' ? 'fr-DZ' : 'fr-DZ').format(num);
  return lang === 'ar' ? `${formatted} دج` : `${formatted} DZD`;
}

export const DAY_LABELS: Record<string, { ar: string; fr: string }> = {
  saturday: { ar: 'السبت', fr: 'Samedi' },
  sunday: { ar: 'الأحد', fr: 'Dimanche' },
  monday: { ar: 'الإثنين', fr: 'Lundi' },
  tuesday: { ar: 'الثلاثاء', fr: 'Mardi' },
  wednesday: { ar: 'الأربعاء', fr: 'Mercredi' },
  thursday: { ar: 'الخميس', fr: 'Jeudi' },
  friday: { ar: 'الجمعة', fr: 'Vendredi' },
};

export const CATEGORY_LABELS: Record<string, { ar: string; fr: string }> = {
  education: { ar: 'التعليم والدعم', fr: 'Éducation & Soutien' },
  training: { ar: 'التكوين المهني', fr: 'Formation Pro' },
  languages: { ar: 'اللغات الحية', fr: 'Langues' },
  kindergarten: { ar: 'روضة أثير', fr: 'Crèche Atheer' },
  registration: { ar: 'حقوق التسجيل', fr: 'Inscription' },
  other: { ar: 'أخرى', fr: 'Autres' },
  sewing: { ar: 'الخياطة والتفصيل', fr: 'Couture & Stylisme' },
  pastry: { ar: 'الحلويات العصرية والتقليدية', fr: 'Pâtisserie' },
  cooking: { ar: 'الطبخ الفندقي والإيطالي', fr: 'Cuisine & Pizza' },
  computer_science: { ar: 'الإعلام الآلي', fr: 'Informatique' },
  programming: { ar: 'البرمجة والتطوير', fr: 'Programmation' },
  photography: { ar: 'التصوير الفوتوغرافي', fr: 'Photographie' },
  graphic_design: { ar: 'التصميم الغرافيكي', fr: 'Design Graphique' },
  beauty: { ar: 'الحلاقة والتجميل', fr: 'Coiffure & Esthétique' },
  childcare: { ar: 'مربية أطفال ومسيرة روضة', fr: 'Éducatrice de crèche' },
  grh: { ar: 'تسيير الموارد البشرية GRH', fr: 'GRH' },
  plumbing: { ar: 'الترصيص الصحي', fr: 'Plomberie' },
  ba13: { ar: 'BA13 وتقنيات الدهن', fr: 'BA13 & Peinture' },
  school_support: { ar: 'دعم مدرسي', fr: 'Soutien scolaire' },
  bac_prep: { ar: 'تحضير البكالوريا', fr: 'Préparation BAC' },
  salaries: { ar: 'أجور الموظفين', fr: 'Salaires' },
  rent: { ar: 'الإيجار', fr: 'Loyer' },
  utilities: { ar: 'الكهرباء والإنترنت', fr: 'Charges & Internet' },
  supplies: { ar: 'مستلزمات الورشات', fr: 'Fournitures ateliers' },
  marketing: { ar: 'الإعلام وصناعة المحتوى', fr: 'Marketing & Contenu' },
  maintenance: { ar: 'الصيانة', fr: 'Maintenance' },
  teacher_comp: { ar: 'مستحقات الأساتذة', fr: 'Rémunération enseignants' },
};

export const LEVEL_LABELS: Record<string, { ar: string; fr: string }> = {
  primary: { ar: 'ابتدائي', fr: 'Primaire' },
  middle: { ar: 'متوسط', fr: 'CEM' },
  high_1: { ar: 'أولى ثانوي', fr: '1ère AS' },
  high_2: { ar: 'ثانية ثانوي', fr: '2ème AS' },
  bac: { ar: 'ثالثة ثانوي (BAC)', fr: 'Terminale (BAC)' },
  university: { ar: 'جامعي', fr: 'Universitaire' },
  adult: { ar: 'راشد / متكون', fr: 'Adulte / Stagiaire' },
};

export const METHOD_LABELS: Record<string, { ar: string; fr: string }> = {
  cash: { ar: 'نقداً', fr: 'Espèces' },
  ccp: { ar: 'CCP / بريدي', fr: 'CCP' },
  baridimob: { ar: 'بريدي موب', fr: 'BaridiMob' },
  bank_transfer: { ar: 'تحويل بنكي', fr: 'Virement' },
};

export const NAV_LABELS: Record<string, { ar: string; fr: string }> = {
  dashboard: { ar: 'لوحة القيادة', fr: 'Tableau de bord' },
  admissions: { ar: 'طلبات التسجيل والبوابات', fr: 'Admissions & Portails' },
  students: { ar: 'الطلبة والمتكونون', fr: 'Apprenants' },
  education: { ar: 'التعليم والبكالوريا', fr: 'Éducation & BAC' },
  training: { ar: 'التكوين المهني', fr: 'Formation Pro' },
  kindergarten: { ar: 'روضة أثير', fr: 'Crèche Atheer' },
  finance: { ar: 'الإدارة المالية', fr: 'Finances' },
  hr: { ar: 'الموارد البشرية', fr: 'Ressources Humaines' },
  scheduling: { ar: 'القاعات والجدولة', fr: 'Salles & Planning' },
  documents: { ar: 'الوثائق والشهادات', fr: 'Documents & Certificats' },
  reports: { ar: 'التقارير والتحليلات', fr: 'Rapports & Analyses' },
  notifications: { ar: 'الإشعارات والسجل', fr: 'Alertes & Journal' },
  users: { ar: 'المستخدمون والصلاحيات', fr: 'Utilisateurs & Rôles' },
  settings: { ar: 'الفروع والمنصة', fr: 'Agences & Système' },
};

export const APPLICATION_STATUS_LABELS: Record<string, { ar: string; fr: string }> = {
  submitted: { ar: 'تم استلام الطلب', fr: 'Reçu' },
  under_review: { ar: 'قيد الدراسة', fr: 'En cours d’étude' },
  needs_info: { ar: 'مطلوب معلومات إضافية', fr: 'Informations requises' },
  approved: { ar: 'مقبول (بانتظار إتمام التسجيل)', fr: 'Approuvé (finalisation requise)' },
  rejected: { ar: 'مرفوض', fr: 'Refusé' },
};

export function labelOf(map: Record<string, { ar: string; fr: string }>, key: string, lang: Lang): string {
  return map[key]?.[lang] ?? key;
}

export function t(lang: Lang, ar: string, fr: string): string {
  return lang === 'ar' ? ar : fr;
}
