export type UserRole =
  | 'general_director'
  | 'branch_manager'
  | 'secretary'
  | 'accountant'
  | 'training_manager'
  | 'kindergarten_supervisor'
  | 'teacher'
  | 'receptionist';

export type ModuleKey =
  | 'dashboard'
  | 'admissions'
  | 'students'
  | 'education'
  | 'training'
  | 'kindergarten'
  | 'finance'
  | 'hr'
  | 'scheduling'
  | 'documents'
  | 'reports'
  | 'notifications'
  | 'users'
  | 'settings';

export const ROLE_LABELS: Record<UserRole, { ar: string; fr: string }> = {
  general_director: { ar: 'المدير العام', fr: 'Directeur Général' },
  branch_manager: { ar: 'مدير الفرع', fr: "Directeur d'Agence" },
  secretary: { ar: 'السكرتارية', fr: 'Secrétariat' },
  accountant: { ar: 'المحاسب', fr: 'Comptable' },
  training_manager: { ar: 'مسؤول التكوين', fr: 'Resp. Formation' },
  kindergarten_supervisor: { ar: 'مشرفة الروضة', fr: 'Resp. Crèche' },
  teacher: { ar: 'أستاذ / مكون', fr: 'Enseignant / Formateur' },
  receptionist: { ar: 'الاستقبال', fr: 'Réceptionniste' },
};

export const ROLE_MODULES: Record<UserRole, ModuleKey[]> = {
  general_director: [
    'dashboard',
    'admissions',
    'students',
    'education',
    'training',
    'kindergarten',
    'finance',
    'hr',
    'scheduling',
    'documents',
    'reports',
    'notifications',
    'users',
    'settings',
  ],
  branch_manager: [
    'dashboard',
    'admissions',
    'students',
    'education',
    'training',
    'kindergarten',
    'finance',
    'hr',
    'scheduling',
    'documents',
    'reports',
    'notifications',
    'users',
    'settings',
  ],
  secretary: [
    'dashboard',
    'admissions',
    'students',
    'education',
    'training',
    'scheduling',
    'documents',
    'notifications',
  ],
  accountant: [
    'dashboard',
    'students',
    'finance',
    'kindergarten',
    'hr',
    'documents',
    'reports',
    'notifications',
  ],
  training_manager: [
    'dashboard',
    'admissions',
    'students',
    'training',
    'scheduling',
    'documents',
    'reports',
    'notifications',
  ],
  kindergarten_supervisor: [
    'dashboard',
    'admissions',
    'kindergarten',
    'documents',
    'reports',
    'notifications',
  ],
  teacher: [
    'dashboard',
    'education',
    'training',
    'scheduling',
    'notifications',
  ],
  receptionist: [
    'dashboard',
    'admissions',
    'students',
    'kindergarten',
    'finance',
    'scheduling',
    'documents',
    'notifications',
  ],
};

export function canAccessModule(role: string, module: ModuleKey): boolean {
  const mods = ROLE_MODULES[role as UserRole];
  if (!mods) return false;
  return mods.includes(module);
}

export function canMutateFinance(role: string): boolean {
  return ['general_director', 'branch_manager', 'accountant', 'receptionist'].includes(role);
}

export function canReverseFinance(role: string): boolean {
  return ['general_director', 'branch_manager', 'accountant'].includes(role);
}

export function canManageUsers(role: string): boolean {
  return ['general_director', 'branch_manager'].includes(role);
}

export function canAccessKindergartenSensitive(role: string): boolean {
  return ['general_director', 'branch_manager', 'kindergarten_supervisor', 'receptionist', 'accountant'].includes(role);
}

export function canManagePrograms(role: string): boolean {
  return ['general_director', 'branch_manager', 'training_manager', 'secretary'].includes(role);
}

export function canManageHR(role: string): boolean {
  return ['general_director', 'branch_manager', 'accountant'].includes(role);
}
