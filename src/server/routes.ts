import { Router } from 'express';
import { and, desc, eq, gte, inArray, lte, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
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
} from '../db/schema.ts';
import { getDemoAccountsSummary, seedDatabaseIfEmpty } from '../db/seed.ts';
import {
  logAudit,
  requireAuth,
  requireModule,
  requireRoles,
  resolveBranchFilter,
  signDemoToken,
  verifyPassword,
  type AuthRequest,
} from '../middleware/auth.ts';
import {
  canAccessKindergartenSensitive,
  canManageHR,
  canManagePrograms,
  canManageUsers,
  canMutateFinance,
  canReverseFinance,
} from '../shared/rbac.ts';

export const apiRouter = Router();

// Helper for safe DB error handling
function sendServerError(res: any, label: string, error: unknown) {
  console.error(label, error);
  res.status(500).json({ error: 'Database operation failed. Please try again.' });
}

// Helper for conflict detection on schedules
function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA < endB && startB < endA;
}

function daysOfGroup(g: { dayOfWeek: string; secondaryDay: string | null }): string[] {
  return g.secondaryDay ? [g.dayOfWeek, g.secondaryDay] : [g.dayOfWeek];
}

// ---------- PUBLIC AUTH & DEMO METADATA ----------
apiRouter.get('/auth/demo-accounts', async (_req, res) => {
  try {
    await seedDatabaseIfEmpty();
    const accounts = await getDemoAccountsSummary();
    const branchList = await db.select().from(branches).orderBy(branches.id);
    res.json({ accounts, branches: branchList });
  } catch (error) {
    sendServerError(res, 'Failed to load demo accounts:', error);
  }
});

const demoLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4).optional(),
  presentationSwitch: z.boolean().optional(),
});

apiRouter.post('/auth/demo-login', async (req, res) => {
  try {
    const parsed = demoLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid login credentials' });
      return;
    }
    await seedDatabaseIfEmpty();
    const email = parsed.data.email.toLowerCase().trim();
    const rows = await db
      .select()
      .from(users)
      .where(and(eq(users.email, email), eq(users.isDemo, true)))
      .limit(1);

    const user = rows[0];
    if (!user) {
      res.status(401).json({ error: 'Demo account not found' });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: 'Account is deactivated' });
      return;
    }
    // For presentation accounts, require password unless explicit quick-demo button switch
    if (!parsed.data.presentationSwitch) {
      if (!parsed.data.password || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
        res.status(401).json({ error: 'Incorrect demo password' });
        return;
      }
    }

    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
    const token = signDemoToken(user.id, user.email);
    const sessionUser = {
      id: user.id,
      uid: user.uid,
      email: user.email,
      fullNameAr: user.fullNameAr,
      fullNameFr: user.fullNameFr,
      role: user.role as any,
      branchId: user.branchId,
      phone: user.phone,
      isActive: user.isActive,
      isDemo: user.isDemo,
    };
    await logAudit(sessionUser, 'LOGIN_DEMO', 'user', user.id, `تسجيل دخول للعرض التجريبي (${user.role})`);
    res.json({ token, user: sessionUser });
  } catch (error) {
    sendServerError(res, 'Demo login error:', error);
  }
});

// Authenticated session info
apiRouter.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const [org] = await db.select().from(organizations).limit(1);
    const branchList = await db.select().from(branches).orderBy(branches.id);
    const years = await db.select().from(academicYears).orderBy(desc(academicYears.code));
    res.json({
      user: req.sessionUser,
      organization: org || null,
      branches: branchList,
      academicYears: years,
    });
  } catch (error) {
    sendServerError(res, 'Failed to fetch profile:', error);
  }
});

// Update own profile
const profileUpdateSchema = z.object({
  fullNameAr: z.string().min(2).max(120),
  fullNameFr: z.string().min(2).max(120),
  phone: z.string().max(40).optional().nullable(),
});

apiRouter.patch('/auth/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile data' });
      return;
    }
    const u = req.sessionUser!;
    const [updated] = await db
      .update(users)
      .set({
        fullNameAr: parsed.data.fullNameAr.trim(),
        fullNameFr: parsed.data.fullNameFr.trim(),
        phone: parsed.data.phone ?? null,
      })
      .where(eq(users.id, u.id))
      .returning({
        id: users.id,
        uid: users.uid,
        email: users.email,
        fullNameAr: users.fullNameAr,
        fullNameFr: users.fullNameFr,
        role: users.role,
        branchId: users.branchId,
        phone: users.phone,
        isActive: users.isActive,
        isDemo: users.isDemo,
      });
    await logAudit(u, 'UPDATE_PROFILE', 'user', u.id, 'تحديث الملف الشخصي');
    res.json({ user: updated });
  } catch (error) {
    sendServerError(res, 'Profile update failed:', error);
  }
});

// ---------- EXECUTIVE DASHBOARD ----------
apiRouter.get('/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    const branchId = await resolveBranchFilter(u, req.query.branchId as string | undefined);
    const rangeDays = Number(req.query.rangeDays ?? 180);
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - (Number.isFinite(rangeDays) && rangeDays > 0 ? rangeDays : 180));
    const cutoffStr = cutoffDate.toISOString().slice(0, 10);

    const bCond = (col: any) => (branchId ? eq(col, branchId) : sql`true`);

    const [
      studentList,
      enrollmentList,
      programList,
      employeeList,
      kgList,
      paymentList,
      expenseList,
      groupList,
      roomList,
      attendanceList,
      recentNotifs,
      branchList,
    ] = await Promise.all([
      db.select().from(students).where(bCond(students.branchId)),
      db.select().from(enrollments).where(bCond(enrollments.branchId)),
      db.select().from(programs).where(bCond(programs.branchId)),
      db.select().from(employees).where(bCond(employees.branchId)),
      canAccessKindergartenSensitive(u.role)
        ? db.select().from(kindergartenChildren).where(bCond(kindergartenChildren.branchId))
        : Promise.resolve([]),
      db
        .select()
        .from(payments)
        .where(and(bCond(payments.branchId), gte(payments.paidDate, cutoffStr)))
        .orderBy(desc(payments.createdAt)),
      db
        .select()
        .from(expenses)
        .where(and(bCond(expenses.branchId), gte(expenses.expenseDate, cutoffStr), eq(expenses.status, 'approved')))
        .orderBy(desc(expenses.expenseDate)),
      db.select().from(groups).where(bCond(groups.branchId)),
      db.select().from(rooms).where(bCond(rooms.branchId)),
      db.select().from(attendanceRecords).where(bCond(attendanceRecords.branchId)),
      db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(6),
      db.select().from(branches).orderBy(branches.id),
    ]);

    const activeLearners = studentList.filter((s) => s.status === 'active').length;
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const newRegs = studentList.filter((s) => s.registeredAt >= thirtyDaysAgo.toISOString().slice(0, 10)).length;
    const activePrograms = programList.filter((p) => p.status === 'active').length;
    const activeStaff = employeeList.filter((e) => e.status === 'active').length;
    const activeKg = kgList.filter((c) => c.status === 'active').length;

    const totalRevenueDzd = paymentList
      .filter((p) => p.status === 'verified' || p.status === 'reversal_entry')
      .reduce((sum, p) => sum + p.amountDzd, 0);

    const studentOutstanding = enrollmentList.reduce((sum, e) => sum + Math.max(0, e.balanceDzd), 0);
    const kgOutstanding = kgList.reduce((sum, c) => sum + Math.max(0, c.balanceDzd), 0);
    const totalOutstandingDzd = studentOutstanding + kgOutstanding;
    const totalExpensesDzd = expenseList.reduce((sum, e) => sum + e.amountDzd, 0);

    const totalAtt = attendanceList.length;
    const presentAtt = attendanceList.filter((a) => a.status === 'present' || a.status === 'late').length;
    const attendanceRate = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 92;

    // Revenue by month map
    const monthBuckets = new Map<string, { month: string; revenue: number; expenses: number }>();
    for (const p of paymentList) {
      if (p.status !== 'verified' && p.status !== 'reversal_entry') continue;
      const m = p.paidDate.slice(0, 7);
      const cur = monthBuckets.get(m) ?? { month: m, revenue: 0, expenses: 0 };
      cur.revenue += p.amountDzd;
      monthBuckets.set(m, cur);
    }
    for (const ex of expenseList) {
      const m = ex.expenseDate.slice(0, 7);
      const cur = monthBuckets.get(m) ?? { month: m, revenue: 0, expenses: 0 };
      cur.expenses += ex.amountDzd;
      monthBuckets.set(m, cur);
    }
    const revenueTrend = Array.from(monthBuckets.values()).sort((a, b) => a.month.localeCompare(b.month));

    // Registration trend by month
    const regBuckets = new Map<string, number>();
    for (const st of studentList) {
      const m = st.registeredAt.slice(0, 7);
      regBuckets.set(m, (regBuckets.get(m) ?? 0) + 1);
    }
    const registrationTrend = Array.from(regBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count }));

    // Activity distribution (revenue by category)
    const catTotals = new Map<string, number>();
    for (const p of paymentList) {
      if (p.status !== 'verified' && p.status !== 'reversal_entry') continue;
      catTotals.set(p.category, (catTotals.get(p.category) ?? 0) + p.amountDzd);
    }
    const activityDistribution = Array.from(catTotals.entries()).map(([category, amount]) => ({
      category,
      amount: Math.max(0, amount),
    }));

    // Branch performance summary (always across active branches if director)
    const allStudents = branchId ? await db.select().from(students) : studentList;
    const allPayments = branchId
      ? await db.select().from(payments).where(inArray(payments.status, ['verified', 'reversal_entry']))
      : paymentList.filter((p) => p.status === 'verified' || p.status === 'reversal_entry');
    const branchPerformance = branchList
      .filter((b) => b.status === 'active')
      .map((b) => ({
        branchId: b.id,
        code: b.code,
        nameAr: b.nameAr,
        nameFr: b.nameFr,
        studentsCount: allStudents.filter((s) => s.branchId === b.id && s.status === 'active').length,
        revenueDzd: allPayments.filter((p) => p.branchId === b.id).reduce((acc, p) => acc + p.amountDzd, 0),
      }));

    // Enrich upcoming sessions
    const empMap = new Map(employeeList.map((e) => [e.id, e]));
    const roomMap = new Map(roomList.map((r) => [r.id, r]));
    const upcomingSessions = groupList
      .filter((g) => g.status === 'active')
      .slice(0, 6)
      .map((g) => ({
        id: g.id,
        code: g.code,
        nameAr: g.nameAr,
        nameFr: g.nameFr,
        dayOfWeek: g.dayOfWeek,
        secondaryDay: g.secondaryDay,
        startTime: g.startTime,
        endTime: g.endTime,
        teacherNameAr: g.teacherId ? empMap.get(g.teacherId)?.fullNameAr ?? '' : '',
        teacherNameFr: g.teacherId ? empMap.get(g.teacherId)?.fullNameFr ?? '' : '',
        roomNameAr: g.roomId ? roomMap.get(g.roomId)?.nameAr ?? '' : '',
        roomNameFr: g.roomId ? roomMap.get(g.roomId)?.nameFr ?? '' : '',
      }));

    res.json({
      kpis: {
        activeLearners,
        newRegistrations: newRegs,
        activePrograms,
        totalStaff: activeStaff,
        kindergartenChildren: activeKg,
        totalRevenueDzd,
        outstandingDzd: totalOutstandingDzd,
        expensesDzd: totalExpensesDzd,
        netCashflowDzd: totalRevenueDzd - totalExpensesDzd,
        attendanceRate,
      },
      revenueTrend,
      registrationTrend,
      activityDistribution,
      branchPerformance,
      recentTransactions: paymentList.slice(0, 6),
      upcomingSessions,
      notifications: recentNotifs,
    });
  } catch (error) {
    sendServerError(res, 'Dashboard load failed:', error);
  }
});

// ---------- BRANCHES & SETTINGS ----------
apiRouter.get('/branches', requireAuth, async (_req, res) => {
  try {
    const list = await db.select().from(branches).orderBy(branches.id);
    const [org] = await db.select().from(organizations).limit(1);
    res.json({ branches: list, organization: org || null });
  } catch (error) {
    sendServerError(res, 'Failed to load branches:', error);
  }
});

const createBranchSchema = z.object({
  code: z.string().min(3).max(20),
  nameAr: z.string().min(3).max(120),
  nameFr: z.string().min(3).max(120),
  city: z.string().min(2).max(60),
  addressAr: z.string().min(3).max(200),
  addressFr: z.string().min(3).max(200),
  phone: z.string().max(40).optional(),
  type: z.enum(['campus', 'training', 'kindergarten', 'studio', 'planned']).default('campus'),
  status: z.enum(['active', 'planned', 'inactive']).default('active'),
});

apiRouter.post('/branches', requireAuth, requireRoles('general_director'), async (req: AuthRequest, res) => {
  try {
    const parsed = createBranchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid branch details' });
      return;
    }
    const [org] = await db.select().from(organizations).limit(1);
    const [created] = await db
      .insert(branches)
      .values({
        organizationId: org.id,
        code: parsed.data.code.toUpperCase().trim(),
        nameAr: parsed.data.nameAr.trim(),
        nameFr: parsed.data.nameFr.trim(),
        city: parsed.data.city.trim(),
        addressAr: parsed.data.addressAr.trim(),
        addressFr: parsed.data.addressFr.trim(),
        phone: parsed.data.phone?.trim() ?? null,
        type: parsed.data.type,
        status: parsed.data.status,
      })
      .returning();
    await logAudit(req.sessionUser!, 'CREATE_BRANCH', 'branch', created.id, `إضافة فرع جديد: ${created.nameAr}`);
    res.status(201).json({ branch: created });
  } catch (error) {
    sendServerError(res, 'Failed to create branch:', error);
  }
});

apiRouter.patch('/branches/:id/status', requireAuth, requireRoles('general_director'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const status = z.enum(['active', 'planned', 'inactive']).safeParse(req.body?.status);
    if (!Number.isInteger(id) || !status.success) {
      res.status(400).json({ error: 'Invalid status update' });
      return;
    }
    const [updated] = await db.update(branches).set({ status: status.data }).where(eq(branches.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: 'Branch not found' });
      return;
    }
    await logAudit(req.sessionUser!, 'UPDATE_BRANCH_STATUS', 'branch', id, `تحديث حالة الفرع ${updated.code} إلى ${status.data}`);
    res.json({ branch: updated });
  } catch (error) {
    sendServerError(res, 'Failed to update branch:', error);
  }
});

// ---------- STUDENTS ----------
apiRouter.get('/students', requireAuth, requireModule('students'), async (req: AuthRequest, res) => {
  try {
    const branchId = await resolveBranchFilter(req.sessionUser!, req.query.branchId as string | undefined);
    const rows = branchId
      ? await db.select().from(students).where(eq(students.branchId, branchId)).orderBy(desc(students.id))
      : await db.select().from(students).orderBy(desc(students.id));

    const allEnrollments = await db.select().from(enrollments);
    const enrByStudent = new Map<number, typeof allEnrollments>();
    for (const e of allEnrollments) {
      const list = enrByStudent.get(e.studentId) ?? [];
      list.push(e);
      enrByStudent.set(e.studentId, list);
    }

    const enriched = rows.map((st) => {
      const list = enrByStudent.get(st.id) ?? [];
      const totalFees = list.reduce((acc, e) => acc + e.agreedFeeDzd - e.discountDzd, 0);
      const totalPaid = list.reduce((acc, e) => acc + e.paidTotalDzd, 0);
      const balanceDzd = list.reduce((acc, e) => acc + Math.max(0, e.balanceDzd), 0);
      return {
        ...st,
        enrollmentsCount: list.length,
        totalFeesDzd: totalFees,
        totalPaidDzd: totalPaid,
        balanceDzd,
      };
    });

    res.json({ students: enriched });
  } catch (error) {
    sendServerError(res, 'Failed to list students:', error);
  }
});

apiRouter.get('/students/:id', requireAuth, requireModule('students'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid student ID' });
      return;
    }
    const [student] = await db.select().from(students).where(eq(students.id, id)).limit(1);
    if (!student) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }
    const u = req.sessionUser!;
    if (u.branchId && u.role !== 'general_director' && student.branchId !== u.branchId) {
      res.status(403).json({ error: 'Branch access denied' });
      return;
    }

    const [stEnrollments, stPayments, stAttendance, stExams, stCerts, allPrograms, allGroups] = await Promise.all([
      db.select().from(enrollments).where(eq(enrollments.studentId, id)).orderBy(desc(enrollments.id)),
      db.select().from(payments).where(eq(payments.studentId, id)).orderBy(desc(payments.createdAt)),
      db.select().from(attendanceRecords).where(eq(attendanceRecords.studentId, id)).orderBy(desc(attendanceRecords.sessionDate)),
      db.select().from(examResults).where(eq(examResults.studentId, id)).orderBy(desc(examResults.examDate)),
      db.select().from(certificates).where(eq(certificates.studentId, id)).orderBy(desc(certificates.issuedDate)),
      db.select().from(programs),
      db.select().from(groups),
    ]);
    const pMap = new Map(allPrograms.map((p) => [p.id, p]));
    const gMap = new Map(allGroups.map((g) => [g.id, g]));

    res.json({
      student,
      enrollments: stEnrollments.map((e) => ({
        ...e,
        programTitleAr: pMap.get(e.programId)?.titleAr ?? '',
        programTitleFr: pMap.get(e.programId)?.titleFr ?? '',
        programType: pMap.get(e.programId)?.programType ?? '',
        groupNameAr: e.groupId ? gMap.get(e.groupId)?.nameAr ?? '' : '',
        groupNameFr: e.groupId ? gMap.get(e.groupId)?.nameFr ?? '' : '',
      })),
      payments: stPayments,
      attendance: stAttendance,
      exams: stExams,
      certificates: stCerts,
    });
  } catch (error) {
    sendServerError(res, 'Failed to fetch student profile:', error);
  }
});

const createStudentSchema = z.object({
  branchId: z.number().int().positive(),
  fullNameAr: z.string().min(2).max(120),
  fullNameFr: z.string().min(2).max(120),
  gender: z.enum(['male', 'female']),
  birthDate: z.string().min(6).max(20),
  phone: z.string().min(6).max(30),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().max(200).optional(),
  schoolLevel: z.string().min(2).max(40),
  track: z.enum(['education', 'training', 'languages']),
  guardianName: z.string().max(120).optional(),
  guardianPhone: z.string().max(30).optional(),
  guardianRelation: z.string().max(40).optional(),
  notes: z.string().max(500).optional(),
  initialProgramId: z.number().int().positive().optional().nullable(),
  initialGroupId: z.number().int().positive().optional().nullable(),
});

apiRouter.post('/students', requireAuth, requireModule('students'), async (req: AuthRequest, res) => {
  try {
    const parsed = createStudentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required student fields' });
      return;
    }
    const u = req.sessionUser!;
    const targetBranchId = u.branchId && u.role !== 'general_director' ? u.branchId : parsed.data.branchId;

    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(students);
    const code = `STD-2026-${String((count ?? 0) + 1 + Math.floor(Math.random() * 5)).padStart(3, '0')}`;
    const uniqueCode = await db.select({ id: students.id }).from(students).where(eq(students.studentCode, code)).limit(1);
    const finalCode = uniqueCode[0] ? `STD-2026-${Date.now().toString().slice(-4)}` : code;
    const today = new Date().toISOString().slice(0, 10);

    const [created] = await db
      .insert(students)
      .values({
        studentCode: finalCode,
        branchId: targetBranchId,
        fullNameAr: parsed.data.fullNameAr.trim(),
        fullNameFr: parsed.data.fullNameFr.trim(),
        gender: parsed.data.gender,
        birthDate: parsed.data.birthDate,
        phone: parsed.data.phone.trim(),
        email: parsed.data.email ? parsed.data.email.trim() : null,
        address: parsed.data.address?.trim() ?? null,
        schoolLevel: parsed.data.schoolLevel,
        track: parsed.data.track,
        guardianName: parsed.data.guardianName?.trim() ?? null,
        guardianPhone: parsed.data.guardianPhone?.trim() ?? null,
        guardianRelation: parsed.data.guardianRelation?.trim() ?? null,
        notes: parsed.data.notes?.trim() ?? null,
        registeredAt: today,
        status: 'active',
        isDemo: true,
      })
      .returning();

    // Optional instant enrollment in program
    if (parsed.data.initialProgramId) {
      const [prog] = await db.select().from(programs).where(eq(programs.id, parsed.data.initialProgramId)).limit(1);
      if (prog) {
        await db.insert(enrollments).values({
          studentId: created.id,
          programId: prog.id,
          groupId: parsed.data.initialGroupId ?? null,
          branchId: targetBranchId,
          agreedFeeDzd: prog.feeDzd,
          discountDzd: 0,
          paidTotalDzd: 0,
          balanceDzd: prog.feeDzd,
          completionPercent: 0,
          status: 'active',
          enrolledDate: today,
        });
      }
    }

    await db.insert(notifications).values({
      branchId: targetBranchId,
      type: 'registration',
      titleAr: `تسجيل متكون جديد: ${created.fullNameAr}`,
      titleFr: `Nouvelle inscription : ${created.fullNameFr}`,
      messageAr: `الرمز ${created.studentCode} — المسار ${created.track}`,
      messageFr: `Code ${created.studentCode} — Filière ${created.track}`,
      linkModule: 'students',
      isRead: false,
    });

    await logAudit(u, 'CREATE_STUDENT', 'student', created.id, `تسجيل طالب جديد ${created.fullNameAr} (${created.studentCode})`, targetBranchId);
    res.status(201).json({ student: created });
  } catch (error) {
    sendServerError(res, 'Failed to register student:', error);
  }
});

// ---------- PROGRAMS (EDUCATION + DYNAMIC TRAINING + LANGUAGES) ----------
apiRouter.get('/programs', requireAuth, async (req: AuthRequest, res) => {
  try {
    const branchId = await resolveBranchFilter(req.sessionUser!, req.query.branchId as string | undefined);
    const typeFilter = req.query.type as string | undefined;
    const rows = branchId
      ? await db.select().from(programs).where(eq(programs.branchId, branchId)).orderBy(desc(programs.id))
      : await db.select().from(programs).orderBy(desc(programs.id));

    const filtered = typeFilter ? rows.filter((p) => p.programType === typeFilter) : rows;
    const [allEnrollments, allEmployees, allGroups] = await Promise.all([
      db.select().from(enrollments),
      db.select().from(employees),
      db.select().from(groups),
    ]);
    const empMap = new Map(allEmployees.map((e) => [e.id, e]));

    const enriched = filtered.map((p) => {
      const enrs = allEnrollments.filter((e) => e.programId === p.id && e.status !== 'dropped');
      const avgCompletion = enrs.length
        ? Math.round(enrs.reduce((acc, e) => acc + e.completionPercent, 0) / enrs.length)
        : 0;
      const trainer = p.trainerId ? empMap.get(p.trainerId) : undefined;
      return {
        ...p,
        enrolledCount: enrs.length,
        availableSeats: Math.max(0, p.maxSeats - enrs.length),
        avgCompletion,
        groupsCount: allGroups.filter((g) => g.programId === p.id).length,
        trainerNameAr: trainer?.fullNameAr ?? '',
        trainerNameFr: trainer?.fullNameFr ?? '',
      };
    });

    res.json({ programs: enriched });
  } catch (error) {
    sendServerError(res, 'Failed to fetch programs:', error);
  }
});

const createProgramSchema = z.object({
  branchId: z.number().int().positive(),
  programType: z.enum(['education', 'training', 'languages']),
  category: z.string().min(2).max(50),
  titleAr: z.string().min(3).max(160),
  titleFr: z.string().min(3).max(160),
  schoolLevel: z.string().max(40).optional().nullable(),
  feeDzd: z.number().int().min(0).max(5000000),
  billingCycle: z.enum(['monthly', 'course', 'term']).default('course'),
  durationWeeks: z.number().int().min(1).max(104),
  totalHours: z.number().int().min(1).max(2000),
  maxSeats: z.number().int().min(1).max(200),
  trainerId: z.number().int().positive().optional().nullable(),
  descriptionAr: z.string().max(600).optional(),
  descriptionFr: z.string().max(600).optional(),
});

apiRouter.post('/programs', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!canManagePrograms(u.role)) {
      res.status(403).json({ error: 'Not allowed to create programs' });
      return;
    }
    const parsed = createProgramSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid program fields' });
      return;
    }
    const targetBranchId = u.branchId && u.role !== 'general_director' ? u.branchId : parsed.data.branchId;
    const prefix = parsed.data.programType === 'education' ? 'EDU' : parsed.data.programType === 'languages' ? 'LNG' : 'TRN';
    const code = `${prefix}-${Date.now().toString().slice(-5)}`;

    const [created] = await db
      .insert(programs)
      .values({
        code,
        branchId: targetBranchId,
        programType: parsed.data.programType,
        category: parsed.data.category,
        titleAr: parsed.data.titleAr.trim(),
        titleFr: parsed.data.titleFr.trim(),
        schoolLevel: parsed.data.schoolLevel ?? null,
        feeDzd: parsed.data.feeDzd,
        billingCycle: parsed.data.billingCycle,
        durationWeeks: parsed.data.durationWeeks,
        totalHours: parsed.data.totalHours,
        maxSeats: parsed.data.maxSeats,
        trainerId: parsed.data.trainerId ?? null,
        descriptionAr: parsed.data.descriptionAr?.trim() ?? null,
        descriptionFr: parsed.data.descriptionFr?.trim() ?? null,
        status: 'active',
      })
      .returning();

    await logAudit(u, 'CREATE_PROGRAM', 'program', created.id, `إنشاء برنامج تكوين/تعليم: ${created.titleAr}`, targetBranchId);
    res.status(201).json({ program: created });
  } catch (error) {
    sendServerError(res, 'Failed to create program:', error);
  }
});

apiRouter.patch('/programs/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!canManagePrograms(u.role)) {
      res.status(403).json({ error: 'Not allowed to update programs' });
      return;
    }
    const id = Number(req.params.id);
    const status = z.enum(['active', 'upcoming', 'completed', 'archived']).safeParse(req.body?.status);
    if (!Number.isInteger(id) || !status.success) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }
    const [updated] = await db.update(programs).set({ status: status.data }).where(eq(programs.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: 'Program not found' });
      return;
    }
    await logAudit(u, 'UPDATE_PROGRAM_STATUS', 'program', id, `تحديث حالة ${updated.code} إلى ${status.data}`, updated.branchId);
    res.json({ program: updated });
  } catch (error) {
    sendServerError(res, 'Failed to update program:', error);
  }
});

// ---------- ENROLLMENTS ----------
apiRouter.get('/enrollments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const branchId = await resolveBranchFilter(req.sessionUser!, req.query.branchId as string | undefined);
    const [enrs, sts, progs, grps] = await Promise.all([
      branchId
        ? db.select().from(enrollments).where(eq(enrollments.branchId, branchId)).orderBy(desc(enrollments.id))
        : db.select().from(enrollments).orderBy(desc(enrollments.id)),
      db.select().from(students),
      db.select().from(programs),
      db.select().from(groups),
    ]);
    const sMap = new Map(sts.map((s) => [s.id, s]));
    const pMap = new Map(progs.map((p) => [p.id, p]));
    const gMap = new Map(grps.map((g) => [g.id, g]));

    res.json({
      enrollments: enrs.map((e) => ({
        ...e,
        studentCode: sMap.get(e.studentId)?.studentCode ?? '',
        studentNameAr: sMap.get(e.studentId)?.fullNameAr ?? '',
        studentNameFr: sMap.get(e.studentId)?.fullNameFr ?? '',
        programTitleAr: pMap.get(e.programId)?.titleAr ?? '',
        programTitleFr: pMap.get(e.programId)?.titleFr ?? '',
        programType: pMap.get(e.programId)?.programType ?? '',
        groupNameAr: e.groupId ? gMap.get(e.groupId)?.nameAr ?? '' : '',
        groupNameFr: e.groupId ? gMap.get(e.groupId)?.nameFr ?? '' : '',
      })),
    });
  } catch (error) {
    sendServerError(res, 'Failed to fetch enrollments:', error);
  }
});

const createEnrollmentSchema = z.object({
  studentId: z.number().int().positive(),
  programId: z.number().int().positive(),
  groupId: z.number().int().positive().optional().nullable(),
  discountDzd: z.number().int().min(0).default(0),
  notes: z.string().max(400).optional(),
});

apiRouter.post('/enrollments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!['general_director', 'branch_manager', 'secretary', 'training_manager', 'receptionist'].includes(u.role)) {
      res.status(403).json({ error: 'Not allowed to enroll students' });
      return;
    }
    const parsed = createEnrollmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid enrollment data' });
      return;
    }
    const [st] = await db.select().from(students).where(eq(students.id, parsed.data.studentId)).limit(1);
    const [prog] = await db.select().from(programs).where(eq(programs.id, parsed.data.programId)).limit(1);
    if (!st || !prog) {
      res.status(404).json({ error: 'Student or program not found' });
      return;
    }
    const discount = Math.min(prog.feeDzd, parsed.data.discountDzd);
    const [created] = await db
      .insert(enrollments)
      .values({
        studentId: st.id,
        programId: prog.id,
        groupId: parsed.data.groupId ?? null,
        branchId: prog.branchId,
        agreedFeeDzd: prog.feeDzd,
        discountDzd: discount,
        paidTotalDzd: 0,
        balanceDzd: prog.feeDzd - discount,
        completionPercent: 0,
        status: 'active',
        enrolledDate: new Date().toISOString().slice(0, 10),
        notes: parsed.data.notes?.trim() ?? null,
      })
      .returning();

    await logAudit(u, 'CREATE_ENROLLMENT', 'enrollment', created.id, `تسجيل ${st.fullNameAr} في ${prog.titleAr}`, prog.branchId);
    res.status(201).json({ enrollment: created });
  } catch (error) {
    sendServerError(res, 'Failed to create enrollment:', error);
  }
});

// ---------- GROUPS, ROOMS, SCHEDULING & CONFLICT DETECTION ----------
apiRouter.get('/scheduling', requireAuth, async (req: AuthRequest, res) => {
  try {
    const branchId = await resolveBranchFilter(req.sessionUser!, req.query.branchId as string | undefined);
    const [roomList, groupList, progList, empList, enrList] = await Promise.all([
      branchId ? db.select().from(rooms).where(eq(rooms.branchId, branchId)).orderBy(rooms.code) : db.select().from(rooms).orderBy(rooms.code),
      branchId ? db.select().from(groups).where(eq(groups.branchId, branchId)).orderBy(groups.dayOfWeek, groups.startTime) : db.select().from(groups).orderBy(groups.dayOfWeek, groups.startTime),
      db.select().from(programs),
      db.select().from(employees),
      db.select().from(enrollments),
    ]);
    const pMap = new Map(progList.map((p) => [p.id, p]));
    const eMap = new Map(empList.map((e) => [e.id, e]));
    const rMap = new Map(roomList.map((r) => [r.id, r]));

    res.json({
      rooms: roomList,
      groups: groupList.map((g) => ({
        ...g,
        programTitleAr: pMap.get(g.programId)?.titleAr ?? '',
        programTitleFr: pMap.get(g.programId)?.titleFr ?? '',
        programType: pMap.get(g.programId)?.programType ?? '',
        teacherNameAr: g.teacherId ? eMap.get(g.teacherId)?.fullNameAr ?? '' : '',
        teacherNameFr: g.teacherId ? eMap.get(g.teacherId)?.fullNameFr ?? '' : '',
        roomNameAr: g.roomId ? rMap.get(g.roomId)?.nameAr ?? '' : '',
        roomNameFr: g.roomId ? rMap.get(g.roomId)?.nameFr ?? '' : '',
        enrolledCount: enrList.filter((e) => e.groupId === g.id && e.status !== 'dropped').length,
      })),
    });
  } catch (error) {
    sendServerError(res, 'Failed to fetch scheduling:', error);
  }
});

const createRoomSchema = z.object({
  branchId: z.number().int().positive(),
  code: z.string().min(2).max(20),
  nameAr: z.string().min(2).max(100),
  nameFr: z.string().min(2).max(100),
  floor: z.string().max(10).default('1'),
  roomType: z.enum(['classroom', 'lab', 'workshop', 'kitchen', 'kindergarten', 'studio']),
  capacity: z.number().int().min(1).max(200),
  equipment: z.string().max(300).optional(),
});

apiRouter.post('/rooms', requireAuth, requireRoles('general_director', 'branch_manager', 'training_manager'), async (req: AuthRequest, res) => {
  try {
    const parsed = createRoomSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid room details' });
      return;
    }
    const [created] = await db
      .insert(rooms)
      .values({
        branchId: parsed.data.branchId,
        code: parsed.data.code.toUpperCase().trim(),
        nameAr: parsed.data.nameAr.trim(),
        nameFr: parsed.data.nameFr.trim(),
        floor: parsed.data.floor,
        roomType: parsed.data.roomType,
        capacity: parsed.data.capacity,
        equipment: parsed.data.equipment?.trim() ?? null,
        status: 'available',
      })
      .returning();
    await logAudit(req.sessionUser!, 'CREATE_ROOM', 'room', created.id, `إضافة قاعة ${created.code}`, created.branchId);
    res.status(201).json({ room: created });
  } catch (error) {
    sendServerError(res, 'Failed to create room:', error);
  }
});

const createGroupSchema = z.object({
  branchId: z.number().int().positive(),
  programId: z.number().int().positive(),
  roomId: z.number().int().positive(),
  teacherId: z.number().int().positive(),
  nameAr: z.string().min(2).max(120),
  nameFr: z.string().min(2).max(120),
  dayOfWeek: z.enum(['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday']),
  secondaryDay: z.enum(['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday']).optional().nullable(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  maxSeats: z.number().int().min(1).max(100),
});

apiRouter.post('/groups', requireAuth, requireRoles('general_director', 'branch_manager', 'secretary', 'training_manager'), async (req: AuthRequest, res) => {
  try {
    const parsed = createGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid schedule data' });
      return;
    }
    const d = parsed.data;
    if (d.startTime >= d.endTime) {
      res.status(400).json({ error: 'End time must be after start time' });
      return;
    }

    // Conflict detection: room double-booking & overlapping teacher sessions
    const existingGroups = await db.select().from(groups).where(eq(groups.status, 'active'));
    const newDays = d.secondaryDay ? [d.dayOfWeek, d.secondaryDay] : [d.dayOfWeek];

    for (const g of existingGroups) {
      const sharedDay = daysOfGroup(g).find((day) => newDays.includes(day as any));
      if (!sharedDay) continue;
      if (!timesOverlap(d.startTime, d.endTime, g.startTime, g.endTime)) continue;

      if (g.roomId === d.roomId) {
        res.status(409).json({
          error: `تعارض في القاعة: ${g.nameAr} (${g.startTime}-${g.endTime}) / Conflit salle : ${g.nameFr}`,
        });
        return;
      }
      if (g.teacherId === d.teacherId) {
        res.status(409).json({
          error: `تعارض في توقيت الأستاذ: ${g.nameAr} (${g.startTime}-${g.endTime}) / Conflit enseignant : ${g.nameFr}`,
        });
        return;
      }
    }

    const [currentYear] = await db.select().from(academicYears).where(eq(academicYears.isCurrent, true)).limit(1);
    const code = `GRP-${Date.now().toString().slice(-5)}`;
    const [created] = await db
      .insert(groups)
      .values({
        code,
        branchId: d.branchId,
        programId: d.programId,
        academicYearId: currentYear?.id ?? null,
        roomId: d.roomId,
        teacherId: d.teacherId,
        nameAr: d.nameAr.trim(),
        nameFr: d.nameFr.trim(),
        dayOfWeek: d.dayOfWeek,
        secondaryDay: d.secondaryDay ?? null,
        startTime: d.startTime,
        endTime: d.endTime,
        maxSeats: d.maxSeats,
        status: 'active',
      })
      .returning();

    await logAudit(req.sessionUser!, 'CREATE_GROUP', 'group', created.id, `برمجة فوج ${created.nameAr} (${d.dayOfWeek} ${d.startTime}-${d.endTime})`, d.branchId);
    res.status(201).json({ group: created });
  } catch (error) {
    sendServerError(res, 'Failed to schedule group:', error);
  }
});

// ---------- ATTENDANCE & EXAMS ----------
apiRouter.get('/groups/:id/roster', requireAuth, async (req: AuthRequest, res) => {
  try {
    const groupId = Number(req.params.id);
    const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);
    if (!Number.isInteger(groupId)) {
      res.status(400).json({ error: 'Invalid group ID' });
      return;
    }
    const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }
    const enrs = await db.select().from(enrollments).where(and(eq(enrollments.groupId, groupId), ne(enrollments.status, 'dropped')));
    const studentIds = enrs.map((e) => e.studentId);
    const stRows = studentIds.length ? await db.select().from(students).where(inArray(students.id, studentIds)) : [];
    const sMap = new Map(stRows.map((s) => [s.id, s]));

    const attRows = await db
      .select()
      .from(attendanceRecords)
      .where(and(eq(attendanceRecords.groupId, groupId), eq(attendanceRecords.sessionDate, date)));
    const attMap = new Map(attRows.map((a) => [a.studentId, a]));

    const examRows = await db.select().from(examResults).where(eq(examResults.groupId, groupId)).orderBy(desc(examResults.examDate));

    res.json({
      group,
      date,
      roster: enrs.map((e) => {
        const s = sMap.get(e.studentId);
        const att = attMap.get(e.studentId);
        return {
          enrollmentId: e.id,
          studentId: e.studentId,
          studentCode: s?.studentCode ?? '',
          fullNameAr: s?.fullNameAr ?? '',
          fullNameFr: s?.fullNameFr ?? '',
          phone: s?.phone ?? '',
          balanceDzd: e.balanceDzd,
          status: att?.status ?? 'unmarked',
          notes: att?.notes ?? '',
        };
      }),
      exams: examRows.map((ex) => ({
        ...ex,
        studentNameAr: sMap.get(ex.studentId)?.fullNameAr ?? '',
        studentNameFr: sMap.get(ex.studentId)?.fullNameFr ?? '',
      })),
    });
  } catch (error) {
    sendServerError(res, 'Failed to fetch roster:', error);
  }
});

const bulkAttendanceSchema = z.object({
  groupId: z.number().int().positive(),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  records: z.array(
    z.object({
      studentId: z.number().int().positive(),
      status: z.enum(['present', 'absent', 'late', 'excused']),
      notes: z.string().max(200).optional(),
    })
  ),
});

apiRouter.post('/attendance/bulk', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = bulkAttendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid attendance payload' });
      return;
    }
    const [group] = await db.select().from(groups).where(eq(groups.id, parsed.data.groupId)).limit(1);
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    for (const rec of parsed.data.records) {
      await db
        .insert(attendanceRecords)
        .values({
          groupId: group.id,
          studentId: rec.studentId,
          branchId: group.branchId,
          sessionDate: parsed.data.sessionDate,
          status: rec.status,
          notes: rec.notes ?? null,
          recordedByUserId: req.sessionUser!.id,
        })
        .onConflictDoUpdate({
          target: [attendanceRecords.groupId, attendanceRecords.studentId, attendanceRecords.sessionDate],
          set: { status: rec.status, notes: rec.notes ?? null, recordedByUserId: req.sessionUser!.id },
        });
    }

    await logAudit(req.sessionUser!, 'RECORD_ATTENDANCE', 'group', group.id, `تسجيل حضور الفوج ${group.nameAr} بتاريخ ${parsed.data.sessionDate}`, group.branchId);
    res.json({ ok: true, count: parsed.data.records.length });
  } catch (error) {
    sendServerError(res, 'Failed to save attendance:', error);
  }
});

const createExamSchema = z.object({
  studentId: z.number().int().positive(),
  groupId: z.number().int().positive(),
  examTitle: z.string().min(2).max(120),
  subject: z.string().min(2).max(80),
  scoreOutOf20: z.number().min(0).max(20),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().max(200).optional(),
});

apiRouter.post('/exams', requireAuth, requireRoles('general_director', 'branch_manager', 'teacher', 'secretary'), async (req: AuthRequest, res) => {
  try {
    const parsed = createExamSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid exam result' });
      return;
    }
    const [group] = await db.select().from(groups).where(eq(groups.id, parsed.data.groupId)).limit(1);
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }
    const [created] = await db
      .insert(examResults)
      .values({
        studentId: parsed.data.studentId,
        groupId: group.id,
        branchId: group.branchId,
        examTitle: parsed.data.examTitle.trim(),
        subject: parsed.data.subject.trim(),
        score: Math.round(parsed.data.scoreOutOf20 * 10),
        maxScore: 200,
        examDate: parsed.data.examDate,
        notes: parsed.data.notes?.trim() ?? null,
        recordedByUserId: req.sessionUser!.id,
      })
      .returning();
    res.status(201).json({ exam: created });
  } catch (error) {
    sendServerError(res, 'Failed to save exam result:', error);
  }
});

// ---------- KINDERGARTEN (STRICT PERMISSIONS) ----------
apiRouter.get('/kindergarten', requireAuth, requireModule('kindergarten'), async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!canAccessKindergartenSensitive(u.role)) {
      res.status(403).json({ error: 'Strict privacy restriction: kindergarten access denied' });
      return;
    }
    const branchId = await resolveBranchFilter(u, req.query.branchId as string | undefined);
    const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);

    const children = branchId
      ? await db.select().from(kindergartenChildren).where(eq(kindergartenChildren.branchId, branchId)).orderBy(kindergartenChildren.groupName, kindergartenChildren.id)
      : await db.select().from(kindergartenChildren).orderBy(kindergartenChildren.groupName, kindergartenChildren.id);

    const att = await db
      .select()
      .from(kindergartenAttendance)
      .where(eq(kindergartenAttendance.attendanceDate, date));
    const attMap = new Map(att.map((a) => [a.childId, a]));

    res.json({
      date,
      children: children.map((c) => ({
        ...c,
        todayAttendance: attMap.get(c.id) ?? null,
      })),
    });
  } catch (error) {
    sendServerError(res, 'Failed to fetch kindergarten data:', error);
  }
});

const createChildSchema = z.object({
  branchId: z.number().int().positive(),
  fullNameAr: z.string().min(2).max(120),
  fullNameFr: z.string().min(2).max(120),
  birthDate: z.string().min(6).max(20),
  gender: z.enum(['male', 'female']),
  groupName: z.string().min(2).max(80),
  monthlyFeeDzd: z.number().int().min(0).max(200000),
  guardianName: z.string().min(2).max(120),
  guardianPhone: z.string().min(6).max(30),
  emergencyContactName: z.string().min(2).max(120),
  emergencyContactPhone: z.string().min(6).max(30),
  authorizedPickup: z.string().min(2).max(400),
  medicalNotes: z.string().max(400).optional(),
  adminNotes: z.string().max(400).optional(),
});

apiRouter.post('/kindergarten/children', requireAuth, requireRoles('general_director', 'branch_manager', 'kindergarten_supervisor'), async (req: AuthRequest, res) => {
  try {
    const parsed = createChildSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid child profile data' });
      return;
    }
    const code = `KG-2026-${Date.now().toString().slice(-3)}`;
    const [created] = await db
      .insert(kindergartenChildren)
      .values({
        childCode: code,
        branchId: parsed.data.branchId,
        fullNameAr: parsed.data.fullNameAr.trim(),
        fullNameFr: parsed.data.fullNameFr.trim(),
        birthDate: parsed.data.birthDate,
        gender: parsed.data.gender,
        groupName: parsed.data.groupName,
        monthlyFeeDzd: parsed.data.monthlyFeeDzd,
        balanceDzd: parsed.data.monthlyFeeDzd,
        subscriptionStatus: 'pending',
        guardianName: parsed.data.guardianName.trim(),
        guardianPhone: parsed.data.guardianPhone.trim(),
        emergencyContactName: parsed.data.emergencyContactName.trim(),
        emergencyContactPhone: parsed.data.emergencyContactPhone.trim(),
        authorizedPickup: parsed.data.authorizedPickup.trim(),
        medicalNotes: parsed.data.medicalNotes?.trim() ?? null,
        adminNotes: parsed.data.adminNotes?.trim() ?? null,
        enrolledDate: new Date().toISOString().slice(0, 10),
        status: 'active',
      })
      .returning();
    await logAudit(req.sessionUser!, 'CREATE_KG_CHILD', 'kindergarten_child', created.id, `تسجيل طفل بالروضة: ${created.fullNameAr}`, created.branchId);
    res.status(201).json({ child: created });
  } catch (error) {
    sendServerError(res, 'Failed to register child:', error);
  }
});

const kgCheckSchema = z.object({
  childId: z.number().int().positive(),
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(['present', 'absent', 'excused']),
  checkInTime: z.string().max(10).optional().nullable(),
  checkOutTime: z.string().max(10).optional().nullable(),
  pickedUpBy: z.string().max(160).optional().nullable(),
  notes: z.string().max(300).optional().nullable(),
});

apiRouter.post('/kindergarten/attendance', requireAuth, requireRoles('general_director', 'branch_manager', 'kindergarten_supervisor', 'receptionist'), async (req: AuthRequest, res) => {
  try {
    const parsed = kgCheckSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid attendance record' });
      return;
    }
    const [child] = await db.select().from(kindergartenChildren).where(eq(kindergartenChildren.id, parsed.data.childId)).limit(1);
    if (!child) {
      res.status(404).json({ error: 'Child record not found' });
      return;
    }
    const [saved] = await db
      .insert(kindergartenAttendance)
      .values({
        childId: child.id,
        branchId: child.branchId,
        attendanceDate: parsed.data.attendanceDate,
        status: parsed.data.status,
        checkInTime: parsed.data.checkInTime ?? null,
        checkOutTime: parsed.data.checkOutTime ?? null,
        pickedUpBy: parsed.data.pickedUpBy ?? null,
        notes: parsed.data.notes ?? null,
        recordedByUserId: req.sessionUser!.id,
      })
      .onConflictDoUpdate({
        target: [kindergartenAttendance.childId, kindergartenAttendance.attendanceDate],
        set: {
          status: parsed.data.status,
          checkInTime: parsed.data.checkInTime ?? null,
          checkOutTime: parsed.data.checkOutTime ?? null,
          pickedUpBy: parsed.data.pickedUpBy ?? null,
          notes: parsed.data.notes ?? null,
          recordedByUserId: req.sessionUser!.id,
        },
      })
      .returning();
    await logAudit(req.sessionUser!, 'KG_ATTENDANCE', 'kindergarten_child', child.id, `تحديث حضور/استلام ${child.fullNameAr} (${parsed.data.status})`, child.branchId);
    res.json({ record: saved });
  } catch (error) {
    sendServerError(res, 'Failed to save kindergarten attendance:', error);
  }
});

// ---------- FINANCE (STRICT IMMUTABLE LEDGER, REVERSALS, DUPLICATE PREVENTION) ----------
apiRouter.get('/finance', requireAuth, requireModule('finance'), async (req: AuthRequest, res) => {
  try {
    const branchId = await resolveBranchFilter(req.sessionUser!, req.query.branchId as string | undefined);
    const bCond = (col: any) => (branchId ? eq(col, branchId) : sql`true`);

    const [paymentRows, expenseRows, sessionRows, outstandingEnrollments, sts, progs, kgList] = await Promise.all([
      db.select().from(payments).where(bCond(payments.branchId)).orderBy(desc(payments.createdAt)),
      db.select().from(expenses).where(bCond(expenses.branchId)).orderBy(desc(expenses.expenseDate)),
      db.select().from(cashSessions).where(bCond(cashSessions.branchId)).orderBy(desc(cashSessions.openedAt)),
      db.select().from(enrollments).where(and(bCond(enrollments.branchId), sql`${enrollments.balanceDzd} > 0`)),
      db.select().from(students),
      db.select().from(programs),
      canAccessKindergartenSensitive(req.sessionUser!.role)
        ? db.select().from(kindergartenChildren).where(and(bCond(kindergartenChildren.branchId), sql`${kindergartenChildren.balanceDzd} > 0`))
        : Promise.resolve([]),
    ]);

    const sMap = new Map(sts.map((s) => [s.id, s]));
    const pMap = new Map(progs.map((p) => [p.id, p]));

    const revenueTotal = paymentRows
      .filter((p) => p.status === 'verified' || p.status === 'reversal_entry')
      .reduce((acc, p) => acc + p.amountDzd, 0);
    const expensesTotal = expenseRows
      .filter((e) => e.status === 'approved')
      .reduce((acc, e) => acc + e.amountDzd, 0);
    const pendingStudentBalance = outstandingEnrollments.reduce((acc, e) => acc + Math.max(0, e.balanceDzd), 0);
    const pendingKgBalance = kgList.reduce((acc, c) => acc + Math.max(0, c.balanceDzd), 0);

    res.json({
      summary: {
        revenueDzd: revenueTotal,
        expensesDzd: expensesTotal,
        netDzd: revenueTotal - expensesTotal,
        outstandingDzd: pendingStudentBalance + pendingKgBalance,
      },
      payments: paymentRows,
      expenses: expenseRows,
      cashSessions: sessionRows,
      outstandingEnrollments: outstandingEnrollments.map((e) => ({
        ...e,
        studentNameAr: sMap.get(e.studentId)?.fullNameAr ?? '',
        studentNameFr: sMap.get(e.studentId)?.fullNameFr ?? '',
        studentCode: sMap.get(e.studentId)?.studentCode ?? '',
        programTitleAr: pMap.get(e.programId)?.titleAr ?? '',
        programTitleFr: pMap.get(e.programId)?.titleFr ?? '',
      })),
      outstandingChildren: kgList,
    });
  } catch (error) {
    sendServerError(res, 'Failed to fetch finance ledger:', error);
  }
});

const createPaymentSchema = z.object({
  branchId: z.number().int().positive(),
  studentId: z.number().int().positive().optional().nullable(),
  childId: z.number().int().positive().optional().nullable(),
  enrollmentId: z.number().int().positive().optional().nullable(),
  payerName: z.string().min(2).max(160),
  category: z.enum(['education', 'training', 'languages', 'kindergarten', 'registration', 'other']),
  amountDzd: z.number().int().positive().max(10000000),
  paymentMethod: z.enum(['cash', 'ccp', 'baridimob', 'bank_transfer']),
  description: z.string().min(2).max(300),
  idempotencyKey: z.string().min(8).max(120).optional(),
});

apiRouter.post('/finance/payments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!canMutateFinance(u.role)) {
      res.status(403).json({ error: 'Not allowed to record payments' });
      return;
    }
    const parsed = createPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payment payload' });
      return;
    }
    const d = parsed.data;

    // Duplicate prevention via idempotency key
    if (d.idempotencyKey) {
      const existingKey = await db
        .select()
        .from(payments)
        .where(eq(payments.idempotencyKey, d.idempotencyKey))
        .limit(1);
      if (existingKey[0]) {
        res.status(409).json({ error: 'Duplicate payment prevented (already recorded)', payment: existingKey[0] });
        return;
      }
    }

    // Duplicate prevention window (same payer/enrollment/amount within 2 minutes)
    const twoMinAgo = new Date(Date.now() - 2 * 60 * 1000);
    const dupCheck = await db
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.amountDzd, d.amountDzd),
          eq(payments.payerName, d.payerName.trim()),
          eq(payments.status, 'verified'),
          gte(payments.createdAt, twoMinAgo)
        )
      )
      .limit(1);
    if (dupCheck[0]) {
      res.status(409).json({
        error: `تم منع دفعة مكررة مطابقة خلال دقيقتين (${dupCheck[0].reference})`,
      });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [openCash] = await tx
        .select()
        .from(cashSessions)
        .where(and(eq(cashSessions.branchId, d.branchId), eq(cashSessions.status, 'open')))
        .orderBy(desc(cashSessions.id))
        .limit(1);

      const reference = `PAY-TRT-2026-${Date.now().toString().slice(-6)}`;
      const today = new Date().toISOString().slice(0, 10);

      const [payment] = await tx
        .insert(payments)
        .values({
          reference,
          idempotencyKey: d.idempotencyKey ?? null,
          branchId: d.branchId,
          studentId: d.studentId ?? null,
          childId: d.childId ?? null,
          enrollmentId: d.enrollmentId ?? null,
          cashSessionId: d.paymentMethod === 'cash' && openCash ? openCash.id : null,
          payerName: d.payerName.trim(),
          category: d.category,
          amountDzd: d.amountDzd,
          paymentMethod: d.paymentMethod,
          status: 'verified',
          description: d.description.trim(),
          authorUserId: u.id,
          authorName: u.fullNameFr || u.fullNameAr,
          paidDate: today,
        })
        .returning();

      // Update expected closing balance on open cash session
      if (d.paymentMethod === 'cash' && openCash) {
        await tx
          .update(cashSessions)
          .set({ expectedClosingDzd: openCash.expectedClosingDzd + d.amountDzd })
          .where(eq(cashSessions.id, openCash.id));
      }

      // Recalculate enrollment balance strictly from verified transactions
      if (d.enrollmentId) {
        const verifiedRows = await tx
          .select({ total: sql<number>`coalesce(sum(${payments.amountDzd}), 0)::int` })
          .from(payments)
          .where(and(eq(payments.enrollmentId, d.enrollmentId), inArray(payments.status, ['verified', 'reversal_entry'])));
        const [enr] = await tx.select().from(enrollments).where(eq(enrollments.id, d.enrollmentId)).limit(1);
        if (enr) {
          const paidTotal = Math.max(0, verifiedRows[0]?.total ?? 0);
          const netFee = Math.max(0, enr.agreedFeeDzd - enr.discountDzd);
          await tx
            .update(enrollments)
            .set({ paidTotalDzd: paidTotal, balanceDzd: Math.max(0, netFee - paidTotal) })
            .where(eq(enrollments.id, enr.id));
        }
      }

      // Update kindergarten child balance
      if (d.childId) {
        const [child] = await tx.select().from(kindergartenChildren).where(eq(kindergartenChildren.id, d.childId)).limit(1);
        if (child) {
          const newBal = Math.max(0, child.balanceDzd - d.amountDzd);
          await tx
            .update(kindergartenChildren)
            .set({ balanceDzd: newBal, subscriptionStatus: newBal === 0 ? 'active' : child.subscriptionStatus })
            .where(eq(kindergartenChildren.id, child.id));
        }
      }

      return payment;
    });

    await logAudit(u, 'RECORD_PAYMENT', 'payment', result.id, `تحصيل ${result.amountDzd} دج من ${result.payerName} (${result.reference})`, d.branchId);
    res.status(201).json({ payment: result });
  } catch (error) {
    sendServerError(res, 'Failed to record payment:', error);
  }
});

// Reversal workflow (NO silent deletion!)
const reverseSchema = z.object({ reason: z.string().min(4).max(300) });

apiRouter.post('/finance/payments/:id/reverse', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!canReverseFinance(u.role)) {
      res.status(403).json({ error: 'Only General Director, Branch Manager, or Accountant can reverse payments' });
      return;
    }
    const id = Number(req.params.id);
    const parsed = reverseSchema.safeParse(req.body);
    if (!Number.isInteger(id) || !parsed.success) {
      res.status(400).json({ error: 'A reversal reason is required' });
      return;
    }

    const reversal = await db.transaction(async (tx) => {
      const [orig] = await tx.select().from(payments).where(eq(payments.id, id)).limit(1);
      if (!orig) throw new Error('NOT_FOUND');
      if (orig.status !== 'verified') throw new Error('CANNOT_REVERSE');

      await tx
        .update(payments)
        .set({ status: 'reversed', reversalReason: parsed.data.reason.trim() })
        .where(eq(payments.id, orig.id));

      const [revEntry] = await tx
        .insert(payments)
        .values({
          reference: `REV-${orig.reference}`,
          branchId: orig.branchId,
          studentId: orig.studentId,
          childId: orig.childId,
          enrollmentId: orig.enrollmentId,
          cashSessionId: orig.cashSessionId,
          payerName: orig.payerName,
          category: orig.category,
          amountDzd: -orig.amountDzd,
          paymentMethod: orig.paymentMethod,
          status: 'reversal_entry',
          reversalOfId: orig.id,
          reversalReason: parsed.data.reason.trim(),
          description: `عكس قيد للوصل ${orig.reference}: ${parsed.data.reason.trim()}`,
          authorUserId: u.id,
          authorName: u.fullNameFr || u.fullNameAr,
          paidDate: new Date().toISOString().slice(0, 10),
        })
        .returning();

      if (orig.enrollmentId) {
        const verifiedRows = await tx
          .select({ total: sql<number>`coalesce(sum(${payments.amountDzd}), 0)::int` })
          .from(payments)
          .where(and(eq(payments.enrollmentId, orig.enrollmentId), inArray(payments.status, ['verified', 'reversal_entry'])));
        const [enr] = await tx.select().from(enrollments).where(eq(enrollments.id, orig.enrollmentId)).limit(1);
        if (enr) {
          const paidTotal = Math.max(0, verifiedRows[0]?.total ?? 0);
          const netFee = Math.max(0, enr.agreedFeeDzd - enr.discountDzd);
          await tx
            .update(enrollments)
            .set({ paidTotalDzd: paidTotal, balanceDzd: Math.max(0, netFee - paidTotal) })
            .where(eq(enrollments.id, enr.id));
        }
      }
      return revEntry;
    });

    await logAudit(u, 'REVERSE_PAYMENT', 'payment', id, `عكس قيد مالي (${reversal.reference}): ${parsed.data.reason}`, reversal.branchId);
    res.json({ reversal });
  } catch (error: any) {
    if (error?.message === 'NOT_FOUND') {
      res.status(404).json({ error: 'Payment not found' });
      return;
    }
    if (error?.message === 'CANNOT_REVERSE') {
      res.status(409).json({ error: 'Payment is already reversed or not reversible' });
      return;
    }
    sendServerError(res, 'Payment reversal failed:', error);
  }
});

// Expenses
const createExpenseSchema = z.object({
  branchId: z.number().int().positive(),
  category: z.enum(['salaries', 'rent', 'utilities', 'supplies', 'marketing', 'maintenance', 'teacher_comp', 'other']),
  vendor: z.string().min(2).max(160),
  amountDzd: z.number().int().positive().max(10000000),
  paymentMethod: z.enum(['cash', 'ccp', 'baridimob', 'bank_transfer']).default('cash'),
  description: z.string().min(2).max(300),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

apiRouter.post('/finance/expenses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!canReverseFinance(u.role)) {
      res.status(403).json({ error: 'Not allowed to record expenses' });
      return;
    }
    const parsed = createExpenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid expense data' });
      return;
    }
    const reference = `EXP-2026-${Date.now().toString().slice(-5)}`;
    const [created] = await db
      .insert(expenses)
      .values({
        reference,
        branchId: parsed.data.branchId,
        category: parsed.data.category,
        vendor: parsed.data.vendor.trim(),
        amountDzd: parsed.data.amountDzd,
        paymentMethod: parsed.data.paymentMethod,
        status: 'approved',
        description: parsed.data.description.trim(),
        authorUserId: u.id,
        authorName: u.fullNameFr || u.fullNameAr,
        expenseDate: parsed.data.expenseDate,
      })
      .returning();

    await logAudit(u, 'CREATE_EXPENSE', 'expense', created.id, `تسجيل مصروف ${created.amountDzd} دج (${created.vendor})`, created.branchId);
    res.status(201).json({ expense: created });
  } catch (error) {
    sendServerError(res, 'Failed to record expense:', error);
  }
});

// Cash Sessions (Daily cash closing)
apiRouter.post('/finance/cash-sessions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!canReverseFinance(u.role)) {
      res.status(403).json({ error: 'Not authorized for cash register operations' });
      return;
    }
    const branchId = Number(req.body?.branchId);
    const opening = Number(req.body?.openingBalanceDzd ?? 0);
    if (!Number.isInteger(branchId) || !Number.isFinite(opening) || opening < 0) {
      res.status(400).json({ error: 'Invalid opening balance' });
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const [created] = await db
      .insert(cashSessions)
      .values({
        branchId,
        reference: `CSH-${today.replace(/-/g, '')}-${Date.now().toString().slice(-3)}`,
        openedByUserId: u.id,
        openedByName: u.fullNameFr || u.fullNameAr,
        openingBalanceDzd: Math.round(opening),
        expectedClosingDzd: Math.round(opening),
        status: 'open',
        sessionDate: today,
      })
      .returning();
    await logAudit(u, 'CASH_SESSION_OPEN', 'cash_session', created.id, `فتح صندوق جديد ${created.reference}`, branchId);
    res.status(201).json({ session: created });
  } catch (error) {
    sendServerError(res, 'Failed to open cash session:', error);
  }
});

apiRouter.post('/finance/cash-sessions/:id/close', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!canReverseFinance(u.role)) {
      res.status(403).json({ error: 'Not authorized to close cash register' });
      return;
    }
    const id = Number(req.params.id);
    const actualClosingDzd = Number(req.body?.actualClosingDzd);
    if (!Number.isInteger(id) || !Number.isFinite(actualClosingDzd) || actualClosingDzd < 0) {
      res.status(400).json({ error: 'Valid closing amount required' });
      return;
    }
    const [updated] = await db
      .update(cashSessions)
      .set({
        status: 'closed',
        actualClosingDzd: Math.round(actualClosingDzd),
        closedByUserId: u.id,
        closedByName: u.fullNameFr || u.fullNameAr,
        closedAt: new Date(),
        notes: typeof req.body?.notes === 'string' ? req.body.notes.slice(0, 300) : null,
      })
      .where(and(eq(cashSessions.id, id), eq(cashSessions.status, 'open')))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Open cash session not found' });
      return;
    }
    await logAudit(u, 'CASH_SESSION_CLOSE', 'cash_session', id, `إغلاق الصندوق ${updated.reference} بمبلغ فعلي ${actualClosingDzd} دج`, updated.branchId);
    res.json({ session: updated });
  } catch (error) {
    sendServerError(res, 'Failed to close cash session:', error);
  }
});

// ---------- HUMAN RESOURCES ----------
apiRouter.get('/hr', requireAuth, async (req: AuthRequest, res) => {
  try {
    const branchId = await resolveBranchFilter(req.sessionUser!, req.query.branchId as string | undefined);
    const bCond = (col: any) => (branchId ? eq(col, branchId) : sql`true`);
    const [empList, attList, leaves] = await Promise.all([
      db.select().from(employees).where(bCond(employees.branchId)).orderBy(employees.id),
      db.select().from(employeeAttendance).where(bCond(employeeAttendance.branchId)).orderBy(desc(employeeAttendance.attendanceDate)),
      db.select().from(leaveRequests).where(bCond(leaveRequests.branchId)).orderBy(desc(leaveRequests.createdAt)),
    ]);
    const eMap = new Map(empList.map((e) => [e.id, e]));
    res.json({
      employees: empList,
      attendance: attList.slice(0, 40),
      leaves: leaves.map((l) => ({
        ...l,
        employeeNameAr: eMap.get(l.employeeId)?.fullNameAr ?? '',
        employeeNameFr: eMap.get(l.employeeId)?.fullNameFr ?? '',
      })),
    });
  } catch (error) {
    sendServerError(res, 'Failed to load HR data:', error);
  }
});

const createEmployeeSchema = z.object({
  branchId: z.number().int().positive(),
  fullNameAr: z.string().min(2).max(120),
  fullNameFr: z.string().min(2).max(120),
  department: z.enum(['education', 'training', 'kindergarten', 'administration', 'finance', 'media']),
  positionAr: z.string().min(2).max(100),
  positionFr: z.string().min(2).max(100),
  specialty: z.string().max(100).optional(),
  isTeacher: z.boolean().default(false),
  contractType: z.enum(['permanent', 'part_time', 'hourly', 'contractor']),
  compensationType: z.enum(['monthly', 'per_session', 'percentage']),
  baseSalaryDzd: z.number().int().min(0).max(1000000),
  phone: z.string().min(6).max(30),
  email: z.string().email().optional().or(z.literal('')),
});

apiRouter.post('/hr/employees', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!canManageHR(u.role)) {
      res.status(403).json({ error: 'Insufficient HR permissions' });
      return;
    }
    const parsed = createEmployeeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid employee details' });
      return;
    }
    const code = `EMP-${Date.now().toString().slice(-4)}`;
    const [created] = await db
      .insert(employees)
      .values({
        employeeCode: code,
        branchId: parsed.data.branchId,
        fullNameAr: parsed.data.fullNameAr.trim(),
        fullNameFr: parsed.data.fullNameFr.trim(),
        department: parsed.data.department,
        positionAr: parsed.data.positionAr.trim(),
        positionFr: parsed.data.positionFr.trim(),
        specialty: parsed.data.specialty?.trim() ?? null,
        isTeacher: parsed.data.isTeacher,
        contractType: parsed.data.contractType,
        compensationType: parsed.data.compensationType,
        baseSalaryDzd: parsed.data.baseSalaryDzd,
        phone: parsed.data.phone.trim(),
        email: parsed.data.email ? parsed.data.email.trim() : null,
        hireDate: new Date().toISOString().slice(0, 10),
        status: 'active',
      })
      .returning();
    await logAudit(u, 'CREATE_EMPLOYEE', 'employee', created.id, `إضافة موظف/أستاذ: ${created.fullNameAr}`, created.branchId);
    res.status(201).json({ employee: created });
  } catch (error) {
    sendServerError(res, 'Failed to create employee:', error);
  }
});

apiRouter.patch('/hr/leaves/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!canManageHR(u.role)) {
      res.status(403).json({ error: 'Insufficient HR permissions' });
      return;
    }
    const id = Number(req.params.id);
    const status = z.enum(['approved', 'rejected']).safeParse(req.body?.status);
    if (!Number.isInteger(id) || !status.success) {
      res.status(400).json({ error: 'Invalid leave decision' });
      return;
    }
    const [updated] = await db
      .update(leaveRequests)
      .set({ status: status.data, reviewedByUserId: u.id })
      .where(eq(leaveRequests.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Leave request not found' });
      return;
    }
    res.json({ leave: updated });
  } catch (error) {
    sendServerError(res, 'Failed to update leave request:', error);
  }
});

// ---------- CERTIFICATES & DOCUMENTS ----------
apiRouter.get('/documents', requireAuth, requireModule('documents'), async (req: AuthRequest, res) => {
  try {
    const branchId = await resolveBranchFilter(req.sessionUser!, req.query.branchId as string | undefined);
    const bCond = (col: any) => (branchId ? eq(col, branchId) : sql`true`);
    const [certs, sts, progs, payRows] = await Promise.all([
      db.select().from(certificates).where(bCond(certificates.branchId)).orderBy(desc(certificates.createdAt)),
      db.select().from(students).where(bCond(students.branchId)),
      db.select().from(programs),
      db.select().from(payments).where(bCond(payments.branchId)).orderBy(desc(payments.createdAt)).limit(40),
    ]);
    const sMap = new Map(sts.map((s) => [s.id, s]));
    const pMap = new Map(progs.map((p) => [p.id, p]));

    res.json({
      certificates: certs.map((c) => ({
        ...c,
        studentNameAr: sMap.get(c.studentId)?.fullNameAr ?? '',
        studentNameFr: sMap.get(c.studentId)?.fullNameFr ?? '',
        studentCode: sMap.get(c.studentId)?.studentCode ?? '',
        programTitleAr: pMap.get(c.programId)?.titleAr ?? '',
        programTitleFr: pMap.get(c.programId)?.titleFr ?? '',
      })),
      recentReceipts: payRows,
    });
  } catch (error) {
    sendServerError(res, 'Failed to fetch documents:', error);
  }
});

const createCertSchema = z.object({
  studentId: z.number().int().positive(),
  programId: z.number().int().positive(),
  language: z.enum(['ar', 'fr', 'de', 'en']),
  certType: z.enum(['training', 'attendance', 'enrollment', 'level']),
  levelLabel: z.string().max(40).optional(),
  trainerName: z.string().max(100).optional(),
});

apiRouter.post('/certificates', requireAuth, requireModule('documents'), async (req: AuthRequest, res) => {
  try {
    const parsed = createCertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid certificate request' });
      return;
    }
    const [st] = await db.select().from(students).where(eq(students.id, parsed.data.studentId)).limit(1);
    const [prog] = await db.select().from(programs).where(eq(programs.id, parsed.data.programId)).limit(1);
    if (!st || !prog) {
      res.status(404).json({ error: 'Student or program not found' });
      return;
    }
    const code = `CERT-ATH-${parsed.data.language.toUpperCase()}-2026-${Date.now().toString().slice(-4)}`;
    const [created] = await db
      .insert(certificates)
      .values({
        certificateCode: code,
        branchId: prog.branchId,
        studentId: st.id,
        programId: prog.id,
        language: parsed.data.language,
        certType: parsed.data.certType,
        levelLabel: parsed.data.levelLabel?.trim() ?? null,
        trainerName: parsed.data.trainerName?.trim() ?? null,
        issuedDate: new Date().toISOString().slice(0, 10),
        issuedByUserId: req.sessionUser!.id,
        issuedByName: req.sessionUser!.fullNameFr || req.sessionUser!.fullNameAr,
      })
      .returning();
    await logAudit(req.sessionUser!, 'ISSUE_CERTIFICATE', 'certificate', created.id, `إصدار شهادة ${code} للطالب ${st.fullNameAr}`, prog.branchId);
    res.status(201).json({ certificate: created });
  } catch (error) {
    sendServerError(res, 'Failed to issue certificate:', error);
  }
});

// ---------- REPORTS & ANALYTICS ----------
apiRouter.get('/reports', requireAuth, requireModule('reports'), async (req: AuthRequest, res) => {
  try {
    const branchId = await resolveBranchFilter(req.sessionUser!, req.query.branchId as string | undefined);
    const fromDate = (req.query.from as string) || '2025-01-01';
    const toDate = (req.query.to as string) || '2027-12-31';
    const bCond = (col: any) => (branchId ? eq(col, branchId) : sql`true`);

    const [sts, enrs, pays, exps, progs, kg, kgAtt, att, emps, branchList] = await Promise.all([
      db.select().from(students).where(bCond(students.branchId)),
      db.select().from(enrollments).where(bCond(enrollments.branchId)),
      db.select().from(payments).where(and(bCond(payments.branchId), gte(payments.paidDate, fromDate), lte(payments.paidDate, toDate))),
      db.select().from(expenses).where(and(bCond(expenses.branchId), gte(expenses.expenseDate, fromDate), lte(expenses.expenseDate, toDate))),
      db.select().from(programs).where(bCond(programs.branchId)),
      canAccessKindergartenSensitive(req.sessionUser!.role) ? db.select().from(kindergartenChildren).where(bCond(kindergartenChildren.branchId)) : Promise.resolve([]),
      canAccessKindergartenSensitive(req.sessionUser!.role) ? db.select().from(kindergartenAttendance).where(bCond(kindergartenAttendance.branchId)) : Promise.resolve([]),
      db.select().from(attendanceRecords).where(bCond(attendanceRecords.branchId)),
      db.select().from(employees).where(bCond(employees.branchId)),
      db.select().from(branches).orderBy(branches.id),
    ]);

    const verifiedPays = pays.filter((p) => p.status === 'verified' || p.status === 'reversal_entry');
    const revenueByCategory = new Map<string, number>();
    for (const p of verifiedPays) {
      revenueByCategory.set(p.category, (revenueByCategory.get(p.category) ?? 0) + p.amountDzd);
    }

    const programPerformance = progs.map((p) => {
      const pEnrs = enrs.filter((e) => e.programId === p.id);
      return {
        id: p.id,
        code: p.code,
        titleAr: p.titleAr,
        titleFr: p.titleFr,
        programType: p.programType,
        enrolled: pEnrs.length,
        seats: p.maxSeats,
        occupancy: p.maxSeats > 0 ? Math.round((pEnrs.length / p.maxSeats) * 100) : 0,
        collectedDzd: pEnrs.reduce((acc, e) => acc + e.paidTotalDzd, 0),
        outstandingDzd: pEnrs.reduce((acc, e) => acc + Math.max(0, e.balanceDzd), 0),
      };
    });

    const expByCategory = new Map<string, number>();
    for (const ex of exps.filter((e) => e.status === 'approved')) {
      expByCategory.set(ex.category, (expByCategory.get(ex.category) ?? 0) + ex.amountDzd);
    }

    res.json({
      period: { fromDate, toDate },
      totals: {
        students: sts.length,
        enrollments: enrs.length,
        revenueDzd: verifiedPays.reduce((acc, p) => acc + p.amountDzd, 0),
        expensesDzd: exps.filter((e) => e.status === 'approved').reduce((acc, e) => acc + e.amountDzd, 0),
        outstandingDzd: enrs.reduce((acc, e) => acc + Math.max(0, e.balanceDzd), 0) + kg.reduce((acc, c) => acc + Math.max(0, c.balanceDzd), 0),
        attendanceRate: att.length ? Math.round((att.filter((a) => a.status === 'present' || a.status === 'late').length / att.length) * 100) : 0,
        kgCount: kg.length,
        kgAttendanceRate: kgAtt.length ? Math.round((kgAtt.filter((a) => a.status === 'present').length / kgAtt.length) * 100) : 0,
        employees: emps.length,
      },
      revenueByCategory: Array.from(revenueByCategory.entries()).map(([category, amount]) => ({ category, amount })),
      expensesByCategory: Array.from(expByCategory.entries()).map(([category, amount]) => ({ category, amount })),
      programPerformance,
      branchComparison: branchList.map((b) => ({
        code: b.code,
        nameAr: b.nameAr,
        nameFr: b.nameFr,
        status: b.status,
        students: sts.filter((s) => s.branchId === b.id).length,
        revenueDzd: verifiedPays.filter((p) => p.branchId === b.id).reduce((acc, p) => acc + p.amountDzd, 0),
      })),
    });
  } catch (error) {
    sendServerError(res, 'Failed to generate reports:', error);
  }
});

// ---------- NOTIFICATIONS & AUDIT LOGS ----------
apiRouter.get('/notifications', requireAuth, async (_req, res) => {
  try {
    const [notifs, logs] = await Promise.all([
      db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(50),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(80),
    ]);
    res.json({ notifications: notifs, auditLogs: logs });
  } catch (error) {
    sendServerError(res, 'Failed to fetch notifications:', error);
  }
});

apiRouter.post('/notifications/read-all', requireAuth, async (_req, res) => {
  try {
    await db.update(notifications).set({ isRead: true });
    res.json({ ok: true });
  } catch (error) {
    sendServerError(res, 'Failed to mark notifications read:', error);
  }
});

// ---------- USERS MANAGEMENT (ADMIN) ----------
apiRouter.get('/users', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!canManageUsers(req.sessionUser!.role)) {
      res.status(403).json({ error: 'User management restricted to directors and branch managers' });
      return;
    }
    const list = await db
      .select({
        id: users.id,
        email: users.email,
        fullNameAr: users.fullNameAr,
        fullNameFr: users.fullNameFr,
        role: users.role,
        branchId: users.branchId,
        phone: users.phone,
        isActive: users.isActive,
        isDemo: users.isDemo,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(users.id);
    const logs = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(40);
    res.json({ users: list, auditLogs: logs });
  } catch (error) {
    sendServerError(res, 'Failed to list users:', error);
  }
});

apiRouter.patch('/users/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!canManageUsers(u.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid user ID' });
      return;
    }
    const bodySchema = z.object({
      isActive: z.boolean().optional(),
      role: z.enum([
        'general_director',
        'branch_manager',
        'secretary',
        'accountant',
        'training_manager',
        'kindergarten_supervisor',
        'teacher',
        'receptionist',
      ]).optional(),
      branchId: z.number().int().positive().nullable().optional(),
    });
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid update payload' });
      return;
    }
    const patch: Record<string, any> = {};
    if (parsed.data.isActive !== undefined) patch.isActive = parsed.data.isActive;
    if (parsed.data.role !== undefined && u.role === 'general_director') patch.role = parsed.data.role;
    if (parsed.data.branchId !== undefined) patch.branchId = parsed.data.branchId;

    const [updated] = await db
      .update(users)
      .set(patch)
      .where(eq(users.id, id))
      .returning({
        id: users.id,
        email: users.email,
        fullNameAr: users.fullNameAr,
        fullNameFr: users.fullNameFr,
        role: users.role,
        branchId: users.branchId,
        isActive: users.isActive,
      });
    if (!updated) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    await logAudit(u, 'UPDATE_USER', 'user', id, `تحديث حساب المستخدم ${updated.email} (${JSON.stringify(patch)})`);
    res.json({ user: updated });
  } catch (error) {
    sendServerError(res, 'Failed to update user:', error);
  }
});
