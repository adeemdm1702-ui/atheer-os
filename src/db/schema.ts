import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const organizations = pgTable('organizations', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  nameAr: text('name_ar').notNull(),
  nameFr: text('name_fr').notNull(),
  taglineAr: text('tagline_ar').notNull(),
  taglineFr: text('tagline_fr').notNull(),
  currency: text('currency').notNull().default('DZD'),
  phone: text('phone').notNull(),
  email: text('email'),
  addressAr: text('address_ar').notNull(),
  addressFr: text('address_fr').notNull(),
  wilaya: text('wilaya').notNull().default('Tiaret'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const branches = pgTable('branches', {
  id: serial('id').primaryKey(),
  organizationId: integer('organization_id')
    .references(() => organizations.id)
    .notNull(),
  code: text('code').notNull().unique(),
  nameAr: text('name_ar').notNull(),
  nameFr: text('name_fr').notNull(),
  city: text('city').notNull(),
  addressAr: text('address_ar').notNull(),
  addressFr: text('address_fr').notNull(),
  phone: text('phone'),
  type: text('type').notNull().default('campus'), // hq | campus | training | kindergarten | studio | planned
  status: text('status').notNull().default('active'), // active | planned | inactive
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(), // Firebase Auth UID for Google sign-in users
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'), // scrypt salt:hash for server-verified demo accounts
  fullNameAr: text('full_name_ar').notNull(),
  fullNameFr: text('full_name_fr').notNull(),
  role: text('role').notNull().default('receptionist'),
  // Roles: general_director | branch_manager | secretary | accountant | training_manager | kindergarten_supervisor | teacher | receptionist
  branchId: integer('branch_id').references(() => branches.id), // null = all branches
  phone: text('phone'),
  isActive: boolean('is_active').notNull().default(true),
  isDemo: boolean('is_demo').notNull().default(false),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const academicYears = pgTable('academic_years', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(), // e.g., 2026-2027
  labelAr: text('label_ar').notNull(),
  labelFr: text('label_fr').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  isCurrent: boolean('is_current').notNull().default(false),
});

export const rooms = pgTable('rooms', {
  id: serial('id').primaryKey(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  code: text('code').notNull().unique(),
  nameAr: text('name_ar').notNull(),
  nameFr: text('name_fr').notNull(),
  floor: text('floor').notNull().default('1'),
  roomType: text('room_type').notNull().default('classroom'), // classroom | lab | workshop | kitchen | kindergarten | studio
  capacity: integer('capacity').notNull().default(20),
  equipment: text('equipment'),
  status: text('status').notNull().default('available'), // available | maintenance
});

export const employees = pgTable('employees', {
  id: serial('id').primaryKey(),
  employeeCode: text('employee_code').notNull().unique(),
  userId: integer('user_id').references(() => users.id),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  fullNameAr: text('full_name_ar').notNull(),
  fullNameFr: text('full_name_fr').notNull(),
  department: text('department').notNull(), // education | training | kindergarten | administration | finance | media
  positionAr: text('position_ar').notNull(),
  positionFr: text('position_fr').notNull(),
  specialty: text('specialty'),
  isTeacher: boolean('is_teacher').notNull().default(false),
  contractType: text('contract_type').notNull().default('permanent'), // permanent | part_time | hourly | contractor
  compensationType: text('compensation_type').notNull().default('monthly'), // monthly | per_session | percentage
  baseSalaryDzd: integer('base_salary_dzd').notNull().default(0),
  phone: text('phone').notNull(),
  email: text('email'),
  hireDate: text('hire_date').notNull(),
  status: text('status').notNull().default('active'), // active | on_leave | inactive
  photoUrl: text('photo_url'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const employeeAttendance = pgTable('employee_attendance', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id')
    .references(() => employees.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  attendanceDate: text('attendance_date').notNull(),
  status: text('status').notNull(), // present | absent | late | leave
  checkIn: text('check_in'),
  checkOut: text('check_out'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const leaveRequests = pgTable('leave_requests', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id')
    .references(() => employees.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  leaveType: text('leave_type').notNull(), // annual | sick | unpaid | administrative
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  daysCount: integer('days_count').notNull().default(1),
  status: text('status').notNull().default('pending'), // pending | approved | rejected
  reason: text('reason'),
  reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const students = pgTable(
  'students',
  {
    id: serial('id').primaryKey(),
    studentCode: text('student_code').notNull().unique(),
    branchId: integer('branch_id')
      .references(() => branches.id)
      .notNull(),
    fullNameAr: text('full_name_ar').notNull(),
    fullNameFr: text('full_name_fr').notNull(),
    gender: text('gender').notNull().default('male'), // male | female
    birthDate: text('birth_date').notNull(),
    phone: text('phone').notNull(),
    email: text('email'),
    address: text('address'),
    schoolLevel: text('school_level').notNull(), // primary | middle | high_1 | high_2 | bac | university | adult
    track: text('track').notNull().default('education'), // education | training | languages
    guardianName: text('guardian_name'),
    guardianPhone: text('guardian_phone'),
    guardianRelation: text('guardian_relation'),
    nationalIdLast4: text('national_id_last4'),
    status: text('status').notNull().default('active'), // active | suspended | graduated | archived
    notes: text('notes'),
    registeredAt: text('registered_at').notNull(),
    isDemo: boolean('is_demo').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('students_branch_idx').on(table.branchId)]
);

export const programs = pgTable('programs', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  programType: text('program_type').notNull(), // education | training | languages
  category: text('category').notNull(),
  // training categories: sewing | pastry | cooking | computer_science | programming | photography | graphic_design | beauty | childcare | grh | plumbing | ba13 | languages | school_support | bac_prep | mental_math | robotics
  titleAr: text('title_ar').notNull(),
  titleFr: text('title_fr').notNull(),
  schoolLevel: text('school_level'), // For education programs
  feeDzd: integer('fee_dzd').notNull().default(0),
  billingCycle: text('billing_cycle').notNull().default('course'), // monthly | course | term
  durationWeeks: integer('duration_weeks').notNull().default(12),
  totalHours: integer('total_hours').notNull().default(48),
  maxSeats: integer('max_seats').notNull().default(20),
  trainerId: integer('trainer_id').references(() => employees.id),
  status: text('status').notNull().default('active'), // active | upcoming | completed | archived
  descriptionAr: text('description_ar'),
  descriptionFr: text('description_fr'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const groups = pgTable('groups', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  programId: integer('program_id')
    .references(() => programs.id)
    .notNull(),
  academicYearId: integer('academic_year_id').references(() => academicYears.id),
  roomId: integer('room_id').references(() => rooms.id),
  teacherId: integer('teacher_id').references(() => employees.id),
  nameAr: text('name_ar').notNull(),
  nameFr: text('name_fr').notNull(),
  dayOfWeek: text('day_of_week').notNull(), // saturday | sunday | monday | tuesday | wednesday | thursday | friday
  secondaryDay: text('secondary_day'), // e.g., friday + saturday
  startTime: text('start_time').notNull(), // HH:mm
  endTime: text('end_time').notNull(), // HH:mm
  maxSeats: integer('max_seats').notNull().default(20),
  status: text('status').notNull().default('active'), // active | completed | paused
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const enrollments = pgTable(
  'enrollments',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id)
      .notNull(),
    programId: integer('program_id')
      .references(() => programs.id)
      .notNull(),
    groupId: integer('group_id').references(() => groups.id),
    branchId: integer('branch_id')
      .references(() => branches.id)
      .notNull(),
    agreedFeeDzd: integer('agreed_fee_dzd').notNull().default(0),
    discountDzd: integer('discount_dzd').notNull().default(0),
    paidTotalDzd: integer('paid_total_dzd').notNull().default(0),
    balanceDzd: integer('balance_dzd').notNull().default(0),
    completionPercent: integer('completion_percent').notNull().default(0),
    status: text('status').notNull().default('active'), // active | completed | dropped | pending
    enrolledDate: text('enrolled_date').notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('enrollments_student_idx').on(table.studentId),
    index('enrollments_branch_idx').on(table.branchId),
  ]
);

export const attendanceRecords = pgTable(
  'attendance_records',
  {
    id: serial('id').primaryKey(),
    groupId: integer('group_id')
      .references(() => groups.id)
      .notNull(),
    studentId: integer('student_id')
      .references(() => students.id)
      .notNull(),
    branchId: integer('branch_id')
      .references(() => branches.id)
      .notNull(),
    sessionDate: text('session_date').notNull(), // YYYY-MM-DD
    status: text('status').notNull(), // present | absent | late | excused
    notes: text('notes'),
    recordedByUserId: integer('recorded_by_user_id').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('attendance_group_student_date_idx').on(
      table.groupId,
      table.studentId,
      table.sessionDate
    ),
  ]
);

export const examResults = pgTable('exam_results', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  groupId: integer('group_id')
    .references(() => groups.id)
    .notNull(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  examTitle: text('exam_title').notNull(),
  subject: text('subject').notNull(),
  score: integer('score').notNull(), // stored scaled * 100 or plain /20? Use integer tenths (e.g. 165 = 16.5/20)
  maxScore: integer('max_score').notNull().default(200), // 200 = 20.0
  examDate: text('exam_date').notNull(),
  notes: text('notes'),
  recordedByUserId: integer('recorded_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const kindergartenChildren = pgTable('kindergarten_children', {
  id: serial('id').primaryKey(),
  childCode: text('child_code').notNull().unique(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  fullNameAr: text('full_name_ar').notNull(),
  fullNameFr: text('full_name_fr').notNull(),
  birthDate: text('birth_date').notNull(),
  gender: text('gender').notNull().default('male'),
  groupName: text('group_name').notNull(), // براعم (3-4) | نجوم (4-5) | تمهيدي (5-6)
  monthlyFeeDzd: integer('monthly_fee_dzd').notNull().default(6500),
  balanceDzd: integer('balance_dzd').notNull().default(0),
  subscriptionStatus: text('subscription_status').notNull().default('active'), // active | pending | paused
  guardianName: text('guardian_name').notNull(),
  guardianPhone: text('guardian_phone').notNull(),
  emergencyContactName: text('emergency_contact_name').notNull(),
  emergencyContactPhone: text('emergency_contact_phone').notNull(),
  authorizedPickup: text('authorized_pickup').notNull(), // comma separated names + relation
  medicalNotes: text('medical_notes'),
  adminNotes: text('admin_notes'),
  enrolledDate: text('enrolled_date').notNull(),
  status: text('status').notNull().default('active'), // active | withdrawn | graduated
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const kindergartenAttendance = pgTable(
  'kindergarten_attendance',
  {
    id: serial('id').primaryKey(),
    childId: integer('child_id')
      .references(() => kindergartenChildren.id)
      .notNull(),
    branchId: integer('branch_id')
      .references(() => branches.id)
      .notNull(),
    attendanceDate: text('attendance_date').notNull(), // YYYY-MM-DD
    status: text('status').notNull(), // present | absent | excused
    checkInTime: text('check_in_time'),
    checkOutTime: text('check_out_time'),
    pickedUpBy: text('picked_up_by'),
    notes: text('notes'),
    recordedByUserId: integer('recorded_by_user_id').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('kg_attendance_child_date_idx').on(table.childId, table.attendanceDate),
  ]
);

export const cashSessions = pgTable('cash_sessions', {
  id: serial('id').primaryKey(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  reference: text('reference').notNull().unique(),
  openedByUserId: integer('opened_by_user_id').references(() => users.id),
  openedByName: text('opened_by_name').notNull(),
  closedByUserId: integer('closed_by_user_id').references(() => users.id),
  closedByName: text('closed_by_name'),
  openingBalanceDzd: integer('opening_balance_dzd').notNull().default(0),
  expectedClosingDzd: integer('expected_closing_dzd').notNull().default(0),
  actualClosingDzd: integer('actual_closing_dzd'),
  status: text('status').notNull().default('open'), // open | closed
  sessionDate: text('session_date').notNull(),
  openedAt: timestamp('opened_at').defaultNow().notNull(),
  closedAt: timestamp('closed_at'),
  notes: text('notes'),
});

export const payments = pgTable(
  'payments',
  {
    id: serial('id').primaryKey(),
    reference: text('reference').notNull().unique(),
    idempotencyKey: text('idempotency_key').unique(),
    branchId: integer('branch_id')
      .references(() => branches.id)
      .notNull(),
    studentId: integer('student_id').references(() => students.id),
    childId: integer('child_id').references(() => kindergartenChildren.id),
    enrollmentId: integer('enrollment_id').references(() => enrollments.id),
    cashSessionId: integer('cash_session_id').references(() => cashSessions.id),
    payerName: text('payer_name').notNull(),
    category: text('category').notNull(), // education | training | languages | kindergarten | registration | other
    amountDzd: integer('amount_dzd').notNull(), // negative on reversal entry
    paymentMethod: text('payment_method').notNull().default('cash'), // cash | ccp | baridimob | bank_transfer
    status: text('status').notNull().default('verified'), // verified | reversed | reversal_entry
    reversalOfId: integer('reversal_of_id'),
    reversalReason: text('reversal_reason'),
    description: text('description').notNull(),
    authorUserId: integer('author_user_id').references(() => users.id),
    authorName: text('author_name').notNull(),
    paidDate: text('paid_date').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('payments_branch_date_idx').on(table.branchId, table.paidDate),
    index('payments_enrollment_idx').on(table.enrollmentId),
  ]
);

export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  category: text('category').notNull(), // salaries | rent | utilities | supplies | marketing | maintenance | teacher_comp | other
  vendor: text('vendor').notNull(),
  amountDzd: integer('amount_dzd').notNull(),
  paymentMethod: text('payment_method').notNull().default('cash'),
  status: text('status').notNull().default('approved'), // approved | reversed
  reversalReason: text('reversal_reason'),
  description: text('description').notNull(),
  authorUserId: integer('author_user_id').references(() => users.id),
  authorName: text('author_name').notNull(),
  expenseDate: text('expense_date').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const certificates = pgTable('certificates', {
  id: serial('id').primaryKey(),
  certificateCode: text('certificate_code').notNull().unique(),
  branchId: integer('branch_id')
    .references(() => branches.id)
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id)
    .notNull(),
  programId: integer('program_id')
    .references(() => programs.id)
    .notNull(),
  language: text('language').notNull().default('ar'), // ar | fr | de | en
  certType: text('cert_type').notNull().default('training'), // training | attendance | enrollment | level
  levelLabel: text('level_label'), // e.g., B2, Excellent, etc.
  trainerName: text('trainer_name'),
  issuedDate: text('issued_date').notNull(),
  issuedByUserId: integer('issued_by_user_id').references(() => users.id),
  issuedByName: text('issued_by_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  branchId: integer('branch_id').references(() => branches.id),
  targetRole: text('target_role'), // null = all
  type: text('type').notNull(), // registration | payment | attendance | schedule | kindergarten | system
  titleAr: text('title_ar').notNull(),
  titleFr: text('title_fr').notNull(),
  messageAr: text('message_ar').notNull(),
  messageFr: text('message_fr').notNull(),
  linkModule: text('link_module'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id),
    userName: text('user_name').notNull(),
    userRole: text('user_role').notNull(),
    branchId: integer('branch_id').references(() => branches.id),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    details: text('details').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('audit_logs_created_idx').on(table.createdAt)]
);

// Relations
export const branchesRelations = relations(branches, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [branches.organizationId],
    references: [organizations.id],
  }),
  students: many(students),
  employees: many(employees),
  rooms: many(rooms),
  programs: many(programs),
}));

export const enrollmentsRelations = relations(enrollments, ({ one }) => ({
  student: one(students, {
    fields: [enrollments.studentId],
    references: [students.id],
  }),
  program: one(programs, {
    fields: [enrollments.programId],
    references: [programs.id],
  }),
  group: one(groups, {
    fields: [enrollments.groupId],
    references: [groups.id],
  }),
}));

// ---------- EXTERNAL PORTAL TABLES (ADDITIVE MIGRATION) ----------
export const externalAccounts = pgTable(
  'external_accounts',
  {
    id: serial('id').primaryKey(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash'), // null until account is claimed with one-time setup token
    fullNameAr: text('full_name_ar').notNull(),
    fullNameFr: text('full_name_fr').notNull(),
    phone: text('phone'),
    role: text('role').notNull(), // student | trainee | parent
    linkedStudentId: integer('linked_student_id').references(() => students.id),
    branchId: integer('branch_id').references(() => branches.id),
    isActive: boolean('is_active').notNull().default(true),
    setupTokenHash: text('setup_token_hash'),
    setupTokenExpiresAt: timestamp('setup_token_expires_at'),
    resetTokenHash: text('reset_token_hash'),
    resetTokenExpiresAt: timestamp('reset_token_expires_at'),
    lastLoginAt: timestamp('last_login_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('external_accounts_student_idx').on(table.linkedStudentId)]
);

export const parentChildrenLinks = pgTable(
  'parent_children_links',
  {
    id: serial('id').primaryKey(),
    parentAccountId: integer('parent_account_id')
      .references(() => externalAccounts.id)
      .notNull(),
    childId: integer('child_id')
      .references(() => kindergartenChildren.id)
      .notNull(),
    relationship: text('relationship').notNull().default('guardian'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('parent_child_unique_idx').on(table.parentAccountId, table.childId),
  ]
);

export const applications = pgTable(
  'applications',
  {
    id: serial('id').primaryKey(),
    reference: text('reference').notNull().unique(),
    applicationType: text('application_type').notNull().default('registration'), // registration | inquiry
    track: text('track').notNull(), // education | training | languages | kindergarten | general
    branchId: integer('branch_id')
      .references(() => branches.id)
      .notNull(),
    programId: integer('program_id').references(() => programs.id),
    fullNameAr: text('full_name_ar').notNull(),
    fullNameFr: text('full_name_fr').notNull(),
    gender: text('gender').default('male'),
    birthDate: text('birth_date'),
    phone: text('phone').notNull(),
    email: text('email'),
    address: text('address'),
    schoolLevel: text('school_level'),
    guardianName: text('guardian_name'),
    guardianPhone: text('guardian_phone'),
    preferredSchedule: text('preferred_schedule'),
    message: text('message'),
    status: text('status').notNull().default('submitted'), // submitted | under_review | needs_info | approved | rejected
    staffNotes: text('staff_notes'),
    applicantReply: text('applicant_reply'),
    linkedStudentId: integer('linked_student_id').references(() => students.id),
    linkedChildId: integer('linked_child_id').references(() => kindergartenChildren.id),
    reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id),
    reviewedAt: timestamp('reviewed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('applications_status_idx').on(table.status),
    index('applications_branch_idx').on(table.branchId),
  ]
);

export const announcements = pgTable('announcements', {
  id: serial('id').primaryKey(),
  branchId: integer('branch_id').references(() => branches.id),
  audience: text('audience').notNull().default('all'), // public | all | students | trainees | parents
  category: text('category').notNull().default('general'), // general | exam | schedule | kindergarten | registration
  titleAr: text('title_ar').notNull(),
  titleFr: text('title_fr').notNull(),
  bodyAr: text('body_ar').notNull(),
  bodyFr: text('body_fr').notNull(),
  authorName: text('author_name').notNull(),
  isPinned: boolean('is_pinned').notNull().default(false),
  publishedAt: text('published_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

