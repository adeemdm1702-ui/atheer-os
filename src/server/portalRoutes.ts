import { Router } from 'express';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  announcements,
  applications,
  attendanceRecords,
  branches,
  certificates,
  employees,
  enrollments,
  examResults,
  externalAccounts,
  groups,
  kindergartenAttendance,
  kindergartenChildren,
  notifications,
  organizations,
  parentChildrenLinks,
  payments,
  programs,
  rooms,
  students,
} from '../db/schema.ts';
import { seedPortalsIfEmpty } from '../db/seedPortals.ts';
import { hashPassword, verifyPassword } from '../middleware/auth.ts';
import {
  generateOneTimeToken,
  hashOneTimeToken,
  requireExternalAuth,
  requireExternalRoles,
  signExternalToken,
  type ExternalAuthRequest,
} from '../middleware/externalAuth.ts';

export const publicRouter = Router();
export const portalRouter = Router();

function normalizePhone(phone: string): string {
  return phone.replace(/\D+/g, '');
}

function phonesMatch(a: string, b: string): boolean {
  const na = normalizePhone(a);
  const nb = normalizePhone(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 6 && nb.length >= 6) {
    return na.slice(-8) === nb.slice(-8);
  }
  return false;
}

function sendErr(res: any, label: string, err: unknown) {
  console.error(label, err);
  res.status(500).json({ error: 'Operation failed. Please try again.' });
}

// ============================================================
// 1. PUBLIC WEBSITE ENDPOINTS (NO PRIVATE ADMIN DATA EXPOSED)
// ============================================================
publicRouter.get('/overview', async (_req, res) => {
  try {
    await seedPortalsIfEmpty();
    const [orgRows, branchList, teacherList, progCount, publicAnns] = await Promise.all([
      db
        .select({
          nameAr: organizations.nameAr,
          nameFr: organizations.nameFr,
          taglineAr: organizations.taglineAr,
          taglineFr: organizations.taglineFr,
          phone: organizations.phone,
          email: organizations.email,
          addressAr: organizations.addressAr,
          addressFr: organizations.addressFr,
          wilaya: organizations.wilaya,
        })
        .from(organizations)
        .limit(1),
      db
        .select({
          id: branches.id,
          code: branches.code,
          nameAr: branches.nameAr,
          nameFr: branches.nameFr,
          city: branches.city,
          addressAr: branches.addressAr,
          addressFr: branches.addressFr,
          phone: branches.phone,
          type: branches.type,
          status: branches.status,
        })
        .from(branches)
        .orderBy(branches.id),
      // Public teacher showcase ONLY exposes non-sensitive fields (no phones, emails, salaries)
      db
        .select({
          id: employees.id,
          fullNameAr: employees.fullNameAr,
          fullNameFr: employees.fullNameFr,
          positionAr: employees.positionAr,
          positionFr: employees.positionFr,
          specialty: employees.specialty,
          photoUrl: employees.photoUrl,
        })
        .from(employees)
        .where(and(eq(employees.isTeacher, true), eq(employees.status, 'active')))
        .orderBy(employees.id),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(programs)
        .where(eq(programs.status, 'active')),
      db
        .select({
          id: announcements.id,
          category: announcements.category,
          titleAr: announcements.titleAr,
          titleFr: announcements.titleFr,
          bodyAr: announcements.bodyAr,
          bodyFr: announcements.bodyFr,
          publishedAt: announcements.publishedAt,
          isPinned: announcements.isPinned,
        })
        .from(announcements)
        .where(inArray(announcements.audience, ['public', 'all']))
        .orderBy(desc(announcements.isPinned), desc(announcements.publishedAt))
        .limit(6),
    ]);

    res.json({
      organization: orgRows[0] || null,
      branches: branchList,
      teachers: teacherList.slice(0, 6),
      activeProgramsCount: progCount[0]?.count ?? 0,
      announcements: publicAnns,
    });
  } catch (err) {
    sendErr(res, 'Public overview failed:', err);
  }
});

publicRouter.get('/programs', async (req, res) => {
  try {
    const typeFilter = (req.query.type as string) || 'all';
    const branchIdParam = Number(req.query.branchId);
    const hasBranch = Number.isInteger(branchIdParam) && branchIdParam > 0;

    const [progRows, groupRows, roomRows, empRows, branchRows, enrCounts] = await Promise.all([
      db.select().from(programs).where(eq(programs.status, 'active')).orderBy(programs.programType, programs.id),
      db.select().from(groups).where(eq(groups.status, 'active')),
      db.select({ id: rooms.id, nameAr: rooms.nameAr, nameFr: rooms.nameFr }).from(rooms),
      db.select({ id: employees.id, fullNameAr: employees.fullNameAr, fullNameFr: employees.fullNameFr }).from(employees),
      db.select({ id: branches.id, nameAr: branches.nameAr, nameFr: branches.nameFr, city: branches.city }).from(branches),
      db
        .select({
          programId: enrollments.programId,
          count: sql<number>`count(*)::int`,
        })
        .from(enrollments)
        .where(ne(enrollments.status, 'dropped'))
        .groupBy(enrollments.programId),
    ]);

    const rMap = new Map(roomRows.map((r) => [r.id, r]));
    const eMap = new Map(empRows.map((e) => [e.id, e]));
    const bMap = new Map(branchRows.map((b) => [b.id, b]));
    const cMap = new Map(enrCounts.map((c) => [c.programId, c.count]));

    const filtered = progRows
      .filter((p) => (typeFilter === 'all' ? true : p.programType === typeFilter))
      .filter((p) => (hasBranch ? p.branchId === branchIdParam : true))
      .map((p) => {
        const enrolled = cMap.get(p.id) ?? 0;
        const pGroups = groupRows
          .filter((g) => g.programId === p.id)
          .map((g) => ({
            id: g.id,
            nameAr: g.nameAr,
            nameFr: g.nameFr,
            dayOfWeek: g.dayOfWeek,
            secondaryDay: g.secondaryDay,
            startTime: g.startTime,
            endTime: g.endTime,
            roomNameAr: g.roomId ? rMap.get(g.roomId)?.nameAr ?? '' : '',
            roomNameFr: g.roomId ? rMap.get(g.roomId)?.nameFr ?? '' : '',
          }));
        const trainer = p.trainerId ? eMap.get(p.trainerId) : null;
        const branch = bMap.get(p.branchId);
        return {
          id: p.id,
          code: p.code,
          branchId: p.branchId,
          branchNameAr: branch?.nameAr ?? '',
          branchNameFr: branch?.nameFr ?? '',
          programType: p.programType,
          category: p.category,
          titleAr: p.titleAr,
          titleFr: p.titleFr,
          schoolLevel: p.schoolLevel,
          feeDzd: p.feeDzd,
          billingCycle: p.billingCycle,
          durationWeeks: p.durationWeeks,
          totalHours: p.totalHours,
          maxSeats: p.maxSeats,
          availableSeats: Math.max(0, p.maxSeats - enrolled),
          trainerNameAr: trainer?.fullNameAr ?? '',
          trainerNameFr: trainer?.fullNameFr ?? '',
          descriptionAr: p.descriptionAr,
          descriptionFr: p.descriptionFr,
          schedules: pGroups,
        };
      });

    res.json({ programs: filtered });
  } catch (err) {
    sendErr(res, 'Public programs failed:', err);
  }
});

const publicApplicationSchema = z.object({
  applicationType: z.enum(['registration', 'inquiry']).default('registration'),
  track: z.enum(['education', 'training', 'languages', 'kindergarten', 'general']),
  branchId: z.number().int().positive(),
  programId: z.number().int().positive().optional().nullable(),
  fullNameAr: z.string().min(2).max(120),
  fullNameFr: z.string().min(2).max(120),
  gender: z.enum(['male', 'female']).optional(),
  birthDate: z.string().max(20).optional().or(z.literal('')),
  phone: z.string().min(8).max(30),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().max(200).optional(),
  schoolLevel: z.string().max(40).optional(),
  guardianName: z.string().max(120).optional(),
  guardianPhone: z.string().max(30).optional(),
  preferredSchedule: z.string().max(120).optional(),
  message: z.string().max(800).optional(),
});

publicRouter.post('/applications', async (req, res) => {
  try {
    const parsed = publicApplicationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'يرجى تعبئة جميع الحقول المطلوبة بشكل صحيح / Veuillez remplir les champs obligatoires.' });
      return;
    }
    const d = parsed.data;

    // Verify branch exists and is active
    const [branch] = await db
      .select({ id: branches.id, status: branches.status })
      .from(branches)
      .where(and(eq(branches.id, d.branchId), eq(branches.status, 'active')))
      .limit(1);
    if (!branch) {
      res.status(400).json({ error: 'Selected branch is not accepting online applications' });
      return;
    }

    if (d.programId) {
      const [prog] = await db
        .select({ id: programs.id, status: programs.status })
        .from(programs)
        .where(and(eq(programs.id, d.programId), eq(programs.status, 'active')))
        .limit(1);
      if (!prog) {
        res.status(400).json({ error: 'Selected program is no longer active' });
        return;
      }
    }

    const reference = `APP-TRT-2026-${Date.now().toString().slice(-6)}`;
    const [created] = await db
      .insert(applications)
      .values({
        reference,
        applicationType: d.applicationType,
        track: d.track,
        branchId: d.branchId,
        programId: d.programId ?? null,
        fullNameAr: d.fullNameAr.trim(),
        fullNameFr: d.fullNameFr.trim(),
        gender: d.gender ?? 'male',
        birthDate: d.birthDate || null,
        phone: d.phone.trim(),
        email: d.email ? d.email.toLowerCase().trim() : null,
        address: d.address?.trim() ?? null,
        schoolLevel: d.schoolLevel ?? null,
        guardianName: d.guardianName?.trim() ?? null,
        guardianPhone: d.guardianPhone?.trim() ?? null,
        preferredSchedule: d.preferredSchedule?.trim() ?? null,
        message: d.message?.trim() ?? null,
        status: 'submitted',
      })
      .returning({
        reference: applications.reference,
        status: applications.status,
        createdAt: applications.createdAt,
        track: applications.track,
      });

    // Notify internal staff inside existing Admin Dashboard
    await db.insert(notifications).values({
      branchId: d.branchId,
      type: 'registration',
      titleAr: `طلب إلكتروني جديد: ${d.fullNameAr.trim()}`,
      titleFr: `Nouvelle demande en ligne : ${d.fullNameFr.trim()}`,
      messageAr: `المرجع ${reference} · ${d.applicationType === 'inquiry' ? 'استفسار' : 'طلب تسجيل'} (${d.track})`,
      messageFr: `Réf. ${reference} · ${d.applicationType === 'inquiry' ? 'Demande info' : 'Pré-inscription'} (${d.track})`,
      linkModule: 'admissions',
      isRead: false,
    });

    res.status(201).json({ application: created });
  } catch (err) {
    sendErr(res, 'Public application submit failed:', err);
  }
});

// Status tracker requires BOTH reference AND matching phone number
publicRouter.get('/applications/track', async (req, res) => {
  try {
    const reference = String(req.query.reference || '').trim().toUpperCase();
    const phone = String(req.query.phone || '').trim();
    if (!reference || phone.replace(/\D+/g, '').length < 6) {
      res.status(400).json({ error: 'يرجى إدخال رقم المرجع ورقم الهاتف المطابق / Référence et téléphone requis.' });
      return;
    }

    const rows = await db
      .select()
      .from(applications)
      .where(eq(applications.reference, reference))
      .limit(1);
    const appRow = rows[0];
    if (!appRow || !phonesMatch(appRow.phone, phone)) {
      res.status(404).json({ error: 'لم يتم العثور على طلب مطابق للبيانات المدخلة / Aucune demande correspondante.' });
      return;
    }

    let programTitleAr: string | null = null;
    let programTitleFr: string | null = null;
    if (appRow.programId) {
      const [p] = await db
        .select({ titleAr: programs.titleAr, titleFr: programs.titleFr })
        .from(programs)
        .where(eq(programs.id, appRow.programId))
        .limit(1);
      programTitleAr = p?.titleAr ?? null;
      programTitleFr = p?.titleFr ?? null;
    }

    let portalReady = false;
    let portalClaimed = false;
    if (appRow.status === 'approved' && appRow.email) {
      const [ext] = await db
        .select({ passwordHash: externalAccounts.passwordHash })
        .from(externalAccounts)
        .where(eq(externalAccounts.email, appRow.email.toLowerCase()))
        .limit(1);
      if (ext) {
        portalReady = true;
        portalClaimed = Boolean(ext.passwordHash);
      }
    }

    res.json({
      application: {
        reference: appRow.reference,
        applicationType: appRow.applicationType,
        track: appRow.track,
        status: appRow.status,
        fullNameAr: appRow.fullNameAr,
        fullNameFr: appRow.fullNameFr,
        programTitleAr,
        programTitleFr,
        preferredSchedule: appRow.preferredSchedule,
        staffNotes: appRow.staffNotes,
        applicantReply: appRow.applicantReply,
        createdAt: appRow.createdAt,
        updatedAt: appRow.updatedAt,
        portalReady,
        portalClaimed,
        enrollmentNote: 'لا يتم تأكيد التسجيل أو الدفع تلقائياً — يُستكمل الإدماج عبر إدارة مجمع أثير.',
      },
    });
  } catch (err) {
    sendErr(res, 'Application track failed:', err);
  }
});

publicRouter.post('/applications/reply', async (req, res) => {
  try {
    const schema = z.object({
      reference: z.string().min(6).max(40),
      phone: z.string().min(6).max(30),
      reply: z.string().min(3).max(800),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide reference, phone, and reply' });
      return;
    }
    const ref = parsed.data.reference.trim().toUpperCase();
    const [appRow] = await db.select().from(applications).where(eq(applications.reference, ref)).limit(1);
    if (!appRow || !phonesMatch(appRow.phone, parsed.data.phone)) {
      res.status(404).json({ error: 'Application not found' });
      return;
    }
    if (appRow.status !== 'needs_info') {
      res.status(409).json({ error: 'This application is not currently awaiting extra information' });
      return;
    }

    const [updated] = await db
      .update(applications)
      .set({
        applicantReply: parsed.data.reply.trim(),
        status: 'under_review',
        updatedAt: new Date(),
      })
      .where(eq(applications.id, appRow.id))
      .returning({ reference: applications.reference, status: applications.status });

    await db.insert(notifications).values({
      branchId: appRow.branchId,
      type: 'registration',
      titleAr: `رد مقدم الطلب: ${appRow.fullNameAr}`,
      titleFr: `Réponse du candidat : ${appRow.fullNameFr}`,
      messageAr: `المرجع ${ref} — أُعيدت الحالة إلى قيد الدراسة`,
      messageFr: `Réf. ${ref} — dossier remis en cours d’étude`,
      linkModule: 'admissions',
      isRead: false,
    });

    res.json({ application: updated });
  } catch (err) {
    sendErr(res, 'Applicant reply failed:', err);
  }
});

// ============================================================
// 2. EXTERNAL PORTAL AUTH (STUDENTS, TRAINEES & PARENTS)
// ============================================================
const extLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

portalRouter.post('/auth/login', async (req, res) => {
  try {
    const parsed = extLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صالحة / Identifiants invalides' });
      return;
    }
    const email = parsed.data.email.toLowerCase().trim();
    const rows = await db
      .select()
      .from(externalAccounts)
      .where(eq(externalAccounts.email, email))
      .limit(1);
    const acc = rows[0];
    if (!acc || !acc.passwordHash || !verifyPassword(parsed.data.password, acc.passwordHash)) {
      res.status(401).json({ error: 'بيانات الدخول غير صحيحة / E-mail ou mot de passe incorrect' });
      return;
    }
    if (!acc.isActive) {
      res.status(403).json({ error: 'هذا الحساب معطل مؤقتاً / Compte désactivé' });
      return;
    }

    await db.update(externalAccounts).set({ lastLoginAt: new Date() }).where(eq(externalAccounts.id, acc.id));
    const token = signExternalToken(acc.id, acc.email, acc.role);
    res.json({
      token,
      user: {
        id: acc.id,
        email: acc.email,
        fullNameAr: acc.fullNameAr,
        fullNameFr: acc.fullNameFr,
        phone: acc.phone,
        role: acc.role,
        linkedStudentId: acc.linkedStudentId,
        branchId: acc.branchId,
      },
    });
  } catch (err) {
    sendErr(res, 'Portal login failed:', err);
  }
});

// Claim a staff-issued external portal invite using a one-time setup token
const claimSchema = z.object({
  email: z.string().email(),
  setupToken: z.string().min(8),
  password: z.string().min(8).max(128),
});

portalRouter.post('/auth/claim-account', async (req, res) => {
  try {
    const parsed = claimSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل / Mot de passe : 8 caractères minimum.' });
      return;
    }
    const email = parsed.data.email.toLowerCase().trim();
    const [acc] = await db.select().from(externalAccounts).where(eq(externalAccounts.email, email)).limit(1);
    if (
      !acc ||
      !acc.setupTokenHash ||
      !acc.setupTokenExpiresAt ||
      acc.setupTokenExpiresAt.getTime() < Date.now() ||
      acc.setupTokenHash !== hashOneTimeToken(parsed.data.setupToken.trim())
    ) {
      res.status(400).json({ error: 'رمز التفعيل غير صالح أو منتهي الصلاحية / Code d’activation invalide ou expiré.' });
      return;
    }

    const passwordHash = hashPassword(parsed.data.password);
    const [updated] = await db
      .update(externalAccounts)
      .set({
        passwordHash,
        setupTokenHash: null,
        setupTokenExpiresAt: null,
        isActive: true,
        lastLoginAt: new Date(),
      })
      .where(eq(externalAccounts.id, acc.id))
      .returning();

    const token = signExternalToken(updated.id, updated.email, updated.role);
    res.json({
      token,
      user: {
        id: updated.id,
        email: updated.email,
        fullNameAr: updated.fullNameAr,
        fullNameFr: updated.fullNameFr,
        phone: updated.phone,
        role: updated.role,
        linkedStudentId: updated.linkedStudentId,
        branchId: updated.branchId,
      },
    });
  } catch (err) {
    sendErr(res, 'Account claim failed:', err);
  }
});

// Self-activation for approved applicants using Reference + Phone (never accepts arbitrary studentId/childId!)
const registerByAppSchema = z.object({
  reference: z.string().min(6).max(40),
  phone: z.string().min(6).max(30),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

portalRouter.post('/auth/register-from-application', async (req, res) => {
  try {
    const parsed = registerByAppSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all fields (password min 8 chars)' });
      return;
    }
    const ref = parsed.data.reference.trim().toUpperCase();
    const email = parsed.data.email.toLowerCase().trim();
    const [appRow] = await db.select().from(applications).where(eq(applications.reference, ref)).limit(1);
    if (!appRow || !phonesMatch(appRow.phone, parsed.data.phone)) {
      res.status(404).json({ error: 'No matching application found' });
      return;
    }
    if (appRow.status !== 'approved') {
      res.status(409).json({ error: 'لا يمكن إنشاء الحساب قبل موافقة الإدارة على الطلب / Demande pas encore approuvée.' });
      return;
    }
    if (!appRow.linkedStudentId && !appRow.linkedChildId) {
      res.status(409).json({ error: 'Application is approved; please contact administration to link your profile.' });
      return;
    }

    const desiredRole = appRow.track === 'kindergarten' ? 'parent' : appRow.track === 'training' ? 'trainee' : 'student';
    const passwordHash = hashPassword(parsed.data.password);

    const [existingByEmail] = await db
      .select()
      .from(externalAccounts)
      .where(eq(externalAccounts.email, email))
      .limit(1);

    let account;
    if (existingByEmail) {
      if (existingByEmail.passwordHash) {
        res.status(409).json({ error: 'هذا البريد الإلكتروني مفعل مسبقاً. يرجى تسجيل الدخول / Compte déjà activé.' });
        return;
      }
      // Allow claiming the unclaimed invite created during staff approval for the same student/child
      if (appRow.linkedStudentId && existingByEmail.linkedStudentId !== appRow.linkedStudentId) {
        res.status(403).json({ error: 'Email is reserved for a different record' });
        return;
      }
      const [updated] = await db
        .update(externalAccounts)
        .set({ passwordHash, setupTokenHash: null, setupTokenExpiresAt: null, lastLoginAt: new Date() })
        .where(eq(externalAccounts.id, existingByEmail.id))
        .returning();
      account = updated;
    } else {
      const [created] = await db
        .insert(externalAccounts)
        .values({
          email,
          passwordHash,
          fullNameAr: appRow.guardianName && desiredRole === 'parent' ? appRow.guardianName : appRow.fullNameAr,
          fullNameFr: appRow.guardianName && desiredRole === 'parent' ? appRow.guardianName : appRow.fullNameFr,
          phone: appRow.phone,
          role: desiredRole,
          linkedStudentId: appRow.linkedStudentId ?? null,
          branchId: appRow.branchId,
          isActive: true,
          lastLoginAt: new Date(),
        })
        .returning();
      account = created;
    }

    if (desiredRole === 'parent' && appRow.linkedChildId) {
      await db
        .insert(parentChildrenLinks)
        .values({ parentAccountId: account.id, childId: appRow.linkedChildId, relationship: 'guardian' })
        .onConflictDoNothing();
    }

    const token = signExternalToken(account.id, account.email, account.role);
    res.status(201).json({
      token,
      user: {
        id: account.id,
        email: account.email,
        fullNameAr: account.fullNameAr,
        fullNameFr: account.fullNameFr,
        phone: account.phone,
        role: account.role,
        linkedStudentId: account.linkedStudentId,
        branchId: account.branchId,
      },
    });
  } catch (err) {
    sendErr(res, 'Portal registration failed:', err);
  }
});

// Account Recovery (no user enumeration)
portalRouter.post('/auth/forgot-password', async (req, res) => {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid email required' });
      return;
    }
    const [acc] = await db.select().from(externalAccounts).where(eq(externalAccounts.email, email)).limit(1);
    if (acc && acc.isActive) {
      const rawToken = generateOneTimeToken();
      await db
        .update(externalAccounts)
        .set({
          resetTokenHash: hashOneTimeToken(rawToken),
          resetTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
        })
        .where(eq(externalAccounts.id, acc.id));
    }
    // Honest disclosure: no SMTP configured, so staff can also issue a one-time recovery token
    res.json({
      message: 'إذا كان البريد الإلكتروني مسجلاً لدينا، فقد تم إنشاء طلب استعادة كلمة المرور. (إرسال البريد الآلي SMTP غير مفعّل في بيئة العرض — تواصل مع إدارة مجمع أثير للحصول على رمز إعادة التعيين).',
    });
  } catch (err) {
    sendErr(res, 'Forgot password failed:', err);
  }
});

portalRouter.post('/auth/reset-password', async (req, res) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      resetToken: z.string().min(8),
      newPassword: z.string().min(8).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reset payload (password min 8 chars)' });
      return;
    }
    const email = parsed.data.email.toLowerCase().trim();
    const [acc] = await db.select().from(externalAccounts).where(eq(externalAccounts.email, email)).limit(1);
    if (
      !acc ||
      !acc.resetTokenHash ||
      !acc.resetTokenExpiresAt ||
      acc.resetTokenExpiresAt.getTime() < Date.now() ||
      acc.resetTokenHash !== hashOneTimeToken(parsed.data.resetToken.trim())
    ) {
      res.status(400).json({ error: 'Invalid or expired reset token' });
      return;
    }
    await db
      .update(externalAccounts)
      .set({
        passwordHash: hashPassword(parsed.data.newPassword),
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      })
      .where(eq(externalAccounts.id, acc.id));
    res.json({ ok: true });
  } catch (err) {
    sendErr(res, 'Reset password failed:', err);
  }
});

portalRouter.get('/auth/me', requireExternalAuth, (req: ExternalAuthRequest, res) => {
  res.json({ user: req.externalUser });
});

// ============================================================
// 3. STUDENT & TRAINEE PORTAL (STRICT OWNERSHIP VERIFICATION)
// ============================================================
portalRouter.get(
  '/learner/overview',
  requireExternalAuth,
  requireExternalRoles('student', 'trainee'),
  async (req: ExternalAuthRequest, res) => {
    try {
      const u = req.externalUser!;
      if (!u.linkedStudentId) {
        res.json({ linked: false, account: u, message: 'No linked student record yet' });
        return;
      }

      const [student] = await db
        .select({
          id: students.id,
          studentCode: students.studentCode,
          branchId: students.branchId,
          fullNameAr: students.fullNameAr,
          fullNameFr: students.fullNameFr,
          gender: students.gender,
          birthDate: students.birthDate,
          phone: students.phone,
          email: students.email,
          address: students.address,
          schoolLevel: students.schoolLevel,
          track: students.track,
          guardianName: students.guardianName,
          guardianPhone: students.guardianPhone,
          status: students.status,
          registeredAt: students.registeredAt,
        })
        .from(students)
        .where(eq(students.id, u.linkedStudentId))
        .limit(1);

      if (!student) {
        res.status(404).json({ error: 'Linked student profile not found' });
        return;
      }

      const [branch] = await db
        .select({ nameAr: branches.nameAr, nameFr: branches.nameFr, phone: branches.phone, addressAr: branches.addressAr, addressFr: branches.addressFr })
        .from(branches)
        .where(eq(branches.id, student.branchId))
        .limit(1);

      const audienceKey = u.role === 'trainee' ? 'trainees' : 'students';
      const [myEnrollments, myAttendance, myExams, myPayments, myCerts, myAnns, allProgs, allGroups, allRooms, allTeachers] = await Promise.all([
        db.select().from(enrollments).where(eq(enrollments.studentId, student.id)).orderBy(desc(enrollments.id)),
        db.select().from(attendanceRecords).where(eq(attendanceRecords.studentId, student.id)).orderBy(desc(attendanceRecords.sessionDate)),
        db.select().from(examResults).where(eq(examResults.studentId, student.id)).orderBy(desc(examResults.examDate)),
        db.select().from(payments).where(eq(payments.studentId, student.id)).orderBy(desc(payments.createdAt)),
        db.select().from(certificates).where(eq(certificates.studentId, student.id)).orderBy(desc(certificates.issuedDate)),
        db
          .select({
            id: announcements.id,
            category: announcements.category,
            titleAr: announcements.titleAr,
            titleFr: announcements.titleFr,
            bodyAr: announcements.bodyAr,
            bodyFr: announcements.bodyFr,
            publishedAt: announcements.publishedAt,
            isPinned: announcements.isPinned,
          })
          .from(announcements)
          .where(inArray(announcements.audience, ['all', audienceKey]))
          .orderBy(desc(announcements.isPinned), desc(announcements.publishedAt))
          .limit(10),
        db.select().from(programs),
        db.select().from(groups),
        db.select({ id: rooms.id, nameAr: rooms.nameAr, nameFr: rooms.nameFr }).from(rooms),
        db.select({ id: employees.id, fullNameAr: employees.fullNameAr, fullNameFr: employees.fullNameFr }).from(employees),
      ]);

      const pMap = new Map(allProgs.map((p) => [p.id, p]));
      const gMap = new Map(allGroups.map((g) => [g.id, g]));
      const rMap = new Map(allRooms.map((r) => [r.id, r]));
      const tMap = new Map(allTeachers.map((tc) => [tc.id, tc]));

      const enrichedEnrollments = myEnrollments.map((e) => {
        const prog = pMap.get(e.programId);
        const grp = e.groupId ? gMap.get(e.groupId) : undefined;
        const room = grp?.roomId ? rMap.get(grp.roomId) : undefined;
        const trainerId = grp?.teacherId ?? prog?.trainerId;
        const trainer = trainerId ? tMap.get(trainerId) : undefined;
        return {
          id: e.id,
          status: e.status,
          agreedFeeDzd: e.agreedFeeDzd,
          discountDzd: e.discountDzd,
          paidTotalDzd: e.paidTotalDzd,
          balanceDzd: e.balanceDzd,
          completionPercent: e.completionPercent,
          enrolledDate: e.enrolledDate,
          programTitleAr: prog?.titleAr ?? '',
          programTitleFr: prog?.titleFr ?? '',
          programType: prog?.programType ?? '',
          durationWeeks: prog?.durationWeeks ?? 0,
          groupNameAr: grp?.nameAr ?? '',
          groupNameFr: grp?.nameFr ?? '',
          dayOfWeek: grp?.dayOfWeek ?? null,
          secondaryDay: grp?.secondaryDay ?? null,
          startTime: grp?.startTime ?? null,
          endTime: grp?.endTime ?? null,
          roomNameAr: room?.nameAr ?? '',
          roomNameFr: room?.nameFr ?? '',
          trainerNameAr: trainer?.fullNameAr ?? '',
          trainerNameFr: trainer?.fullNameFr ?? '',
        };
      });

      const presentCount = myAttendance.filter((a) => a.status === 'present' || a.status === 'late').length;
      const attendanceRate = myAttendance.length > 0 ? Math.round((presentCount / myAttendance.length) * 100) : 100;

      res.json({
        linked: true,
        account: u,
        student,
        branch: branch || null,
        summary: {
          activeCourses: myEnrollments.filter((e) => e.status === 'active').length,
          totalPaidDzd: myEnrollments.reduce((acc, e) => acc + e.paidTotalDzd, 0),
          balanceDzd: myEnrollments.reduce((acc, e) => acc + Math.max(0, e.balanceDzd), 0),
          attendanceRate,
          certificatesCount: myCerts.length,
        },
        enrollments: enrichedEnrollments,
        attendance: myAttendance.map((a) => ({
          id: a.id,
          sessionDate: a.sessionDate,
          status: a.status,
          groupNameAr: gMap.get(a.groupId)?.nameAr ?? '',
          groupNameFr: gMap.get(a.groupId)?.nameFr ?? '',
        })),
        exams: myExams.map((ex) => ({
          id: ex.id,
          examTitle: ex.examTitle,
          subject: ex.subject,
          score: ex.score,
          maxScore: ex.maxScore,
          examDate: ex.examDate,
        })),
        payments: myPayments.map((p) => ({
          id: p.id,
          reference: p.reference,
          payerName: p.payerName,
          category: p.category,
          amountDzd: p.amountDzd,
          paymentMethod: p.paymentMethod,
          status: p.status,
          description: p.description,
          paidDate: p.paidDate,
          authorName: p.authorName,
          reversalReason: p.reversalReason,
        })),
        certificates: myCerts.map((c) => ({
          id: c.id,
          certificateCode: c.certificateCode,
          language: c.language,
          certType: c.certType,
          levelLabel: c.levelLabel,
          trainerName: c.trainerName,
          issuedDate: c.issuedDate,
          issuedByName: c.issuedByName,
          studentNameAr: student.fullNameAr,
          studentNameFr: student.fullNameFr,
          programTitleAr: pMap.get(c.programId)?.titleAr ?? '',
          programTitleFr: pMap.get(c.programId)?.titleFr ?? '',
        })),
        announcements: myAnns,
      });
    } catch (err) {
      sendErr(res, 'Learner overview failed:', err);
    }
  }
);

portalRouter.patch(
  '/learner/profile',
  requireExternalAuth,
  requireExternalRoles('student', 'trainee'),
  async (req: ExternalAuthRequest, res) => {
    try {
      const schema = z.object({
        phone: z.string().min(6).max(30),
        address: z.string().max(200).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid profile update' });
        return;
      }
      const u = req.externalUser!;
      await db
        .update(externalAccounts)
        .set({ phone: parsed.data.phone.trim() })
        .where(eq(externalAccounts.id, u.id));
      if (u.linkedStudentId) {
        await db
          .update(students)
          .set({ phone: parsed.data.phone.trim(), address: parsed.data.address?.trim() ?? null })
          .where(eq(students.id, u.linkedStudentId));
      }
      res.json({ ok: true });
    } catch (err) {
      sendErr(res, 'Learner profile update failed:', err);
    }
  }
);

// Explicit ownership check on receipt endpoint
portalRouter.get(
  '/learner/payments/:id/receipt',
  requireExternalAuth,
  requireExternalRoles('student', 'trainee'),
  async (req: ExternalAuthRequest, res) => {
    try {
      const u = req.externalUser!;
      const paymentId = Number(req.params.id);
      if (!u.linkedStudentId || !Number.isInteger(paymentId)) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }
      const [p] = await db
        .select()
        .from(payments)
        .where(and(eq(payments.id, paymentId), eq(payments.studentId, u.linkedStudentId)))
        .limit(1);
      if (!p) {
        res.status(404).json({ error: 'Receipt not found or access denied' });
        return;
      }
      res.json({ payment: p });
    } catch (err) {
      sendErr(res, 'Learner receipt check failed:', err);
    }
  }
);

// Explicit ownership check on certificate endpoint
portalRouter.get(
  '/learner/certificates/:id',
  requireExternalAuth,
  requireExternalRoles('student', 'trainee'),
  async (req: ExternalAuthRequest, res) => {
    try {
      const u = req.externalUser!;
      const certId = Number(req.params.id);
      if (!u.linkedStudentId || !Number.isInteger(certId)) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }
      const [c] = await db
        .select()
        .from(certificates)
        .where(and(eq(certificates.id, certId), eq(certificates.studentId, u.linkedStudentId)))
        .limit(1);
      if (!c) {
        res.status(404).json({ error: 'Certificate not found or access denied' });
        return;
      }
      res.json({ certificate: c });
    } catch (err) {
      sendErr(res, 'Learner cert check failed:', err);
    }
  }
);

// ============================================================
// 4. PARENT PORTAL (STRICT KINDERGARTEN OWNERSHIP ISOLATION)
// ============================================================
portalRouter.get(
  '/parent/overview',
  requireExternalAuth,
  requireExternalRoles('parent'),
  async (req: ExternalAuthRequest, res) => {
    try {
      const u = req.externalUser!;
      const links = await db
        .select()
        .from(parentChildrenLinks)
        .where(eq(parentChildrenLinks.parentAccountId, u.id));

      const childIds = links.map((l) => l.childId);
      const anns = await db
        .select({
          id: announcements.id,
          category: announcements.category,
          titleAr: announcements.titleAr,
          titleFr: announcements.titleFr,
          bodyAr: announcements.bodyAr,
          bodyFr: announcements.bodyFr,
          publishedAt: announcements.publishedAt,
          isPinned: announcements.isPinned,
        })
        .from(announcements)
        .where(inArray(announcements.audience, ['all', 'parents']))
        .orderBy(desc(announcements.isPinned), desc(announcements.publishedAt))
        .limit(10);

      if (childIds.length === 0) {
        res.json({ account: u, children: [], announcements: anns });
        return;
      }

      const [childRows, attRows, payRows] = await Promise.all([
        db
          .select({
            id: kindergartenChildren.id,
            childCode: kindergartenChildren.childCode,
            fullNameAr: kindergartenChildren.fullNameAr,
            fullNameFr: kindergartenChildren.fullNameFr,
            birthDate: kindergartenChildren.birthDate,
            gender: kindergartenChildren.gender,
            groupName: kindergartenChildren.groupName,
            monthlyFeeDzd: kindergartenChildren.monthlyFeeDzd,
            balanceDzd: kindergartenChildren.balanceDzd,
            subscriptionStatus: kindergartenChildren.subscriptionStatus,
            guardianName: kindergartenChildren.guardianName,
            guardianPhone: kindergartenChildren.guardianPhone,
            emergencyContactName: kindergartenChildren.emergencyContactName,
            emergencyContactPhone: kindergartenChildren.emergencyContactPhone,
            authorizedPickup: kindergartenChildren.authorizedPickup,
            medicalNotes: kindergartenChildren.medicalNotes,
            enrolledDate: kindergartenChildren.enrolledDate,
            status: kindergartenChildren.status,
          })
          .from(kindergartenChildren)
          .where(inArray(kindergartenChildren.id, childIds)),
        db
          .select()
          .from(kindergartenAttendance)
          .where(inArray(kindergartenAttendance.childId, childIds))
          .orderBy(desc(kindergartenAttendance.attendanceDate)),
        db
          .select()
          .from(payments)
          .where(inArray(payments.childId, childIds))
          .orderBy(desc(payments.createdAt)),
      ]);

      res.json({
        account: u,
        children: childRows.map((c) => ({
          ...c,
          attendanceHistory: attRows
            .filter((a) => a.childId === c.id)
            .map((a) => ({
              id: a.id,
              attendanceDate: a.attendanceDate,
              status: a.status,
              checkInTime: a.checkInTime,
              checkOutTime: a.checkOutTime,
              pickedUpBy: a.pickedUpBy,
              notes: a.notes,
            })),
          payments: payRows
            .filter((p) => p.childId === c.id)
            .map((p) => ({
              id: p.id,
              reference: p.reference,
              payerName: p.payerName,
              category: p.category,
              amountDzd: p.amountDzd,
              paymentMethod: p.paymentMethod,
              status: p.status,
              description: p.description,
              paidDate: p.paidDate,
              authorName: p.authorName,
              reversalReason: p.reversalReason,
            })),
        })),
        announcements: anns,
      });
    } catch (err) {
      sendErr(res, 'Parent overview failed:', err);
    }
  }
);

// Explicit parent-child ownership guard on receipt & child data
portalRouter.get(
  '/parent/children/:childId/payments/:paymentId/receipt',
  requireExternalAuth,
  requireExternalRoles('parent'),
  async (req: ExternalAuthRequest, res) => {
    try {
      const u = req.externalUser!;
      const childId = Number(req.params.childId);
      const paymentId = Number(req.params.paymentId);
      if (!Number.isInteger(childId) || !Number.isInteger(paymentId)) {
        res.status(400).json({ error: 'Invalid identifiers' });
        return;
      }
      const [link] = await db
        .select()
        .from(parentChildrenLinks)
        .where(and(eq(parentChildrenLinks.parentAccountId, u.id), eq(parentChildrenLinks.childId, childId)))
        .limit(1);
      if (!link) {
        res.status(403).json({ error: 'Strict privacy restriction: child not linked to your account' });
        return;
      }
      const [p] = await db
        .select()
        .from(payments)
        .where(and(eq(payments.id, paymentId), eq(payments.childId, childId)))
        .limit(1);
      if (!p) {
        res.status(404).json({ error: 'Receipt not found' });
        return;
      }
      res.json({ payment: p });
    } catch (err) {
      sendErr(res, 'Parent receipt check failed:', err);
    }
  }
);
