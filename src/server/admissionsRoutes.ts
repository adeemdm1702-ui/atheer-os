import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  announcements,
  applications,
  branches,
  externalAccounts,
  kindergartenChildren,
  parentChildrenLinks,
  programs,
  students,
} from '../db/schema.ts';
import { seedPortalsIfEmpty } from '../db/seedPortals.ts';
import { logAudit, requireAuth, requireModule, resolveBranchFilter, type AuthRequest } from '../middleware/auth.ts';
import { generateOneTimeToken, hashOneTimeToken } from '../middleware/externalAuth.ts';

export const admissionsRouter = Router();

function normPhone(p: string | null | undefined): string {
  return (p || '').replace(/\D+/g, '');
}

function samePhone(a: string | null | undefined, b: string | null | undefined): boolean {
  const na = normPhone(a);
  const nb = normPhone(b);
  if (!na || !nb) return false;
  return na === nb || (na.length >= 8 && nb.length >= 8 && na.slice(-8) === nb.slice(-8));
}

// Protect all admissions endpoints with existing staff RBAC
admissionsRouter.use(requireAuth, requireModule('admissions'));

admissionsRouter.get('/applications', async (req: AuthRequest, res) => {
  try {
    await seedPortalsIfEmpty();
    const branchId = await resolveBranchFilter(req.sessionUser!, req.query.branchId as string | undefined);
    const [appRows, progRows, branchRows, studentRows, extRows, annRows, kgRows] = await Promise.all([
      branchId
        ? db.select().from(applications).where(eq(applications.branchId, branchId)).orderBy(desc(applications.createdAt))
        : db.select().from(applications).orderBy(desc(applications.createdAt)),
      db.select({ id: programs.id, titleAr: programs.titleAr, titleFr: programs.titleFr, feeDzd: programs.feeDzd }).from(programs),
      db.select({ id: branches.id, nameAr: branches.nameAr, nameFr: branches.nameFr }).from(branches),
      db.select({ id: students.id, studentCode: students.studentCode, fullNameAr: students.fullNameAr, fullNameFr: students.fullNameFr, phone: students.phone, email: students.email, birthDate: students.birthDate }).from(students),
      db.select({
        id: externalAccounts.id,
        email: externalAccounts.email,
        fullNameAr: externalAccounts.fullNameAr,
        fullNameFr: externalAccounts.fullNameFr,
        role: externalAccounts.role,
        linkedStudentId: externalAccounts.linkedStudentId,
        isActive: externalAccounts.isActive,
        passwordHash: externalAccounts.passwordHash,
      }).from(externalAccounts),
      db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(30),
      db.select({ id: kindergartenChildren.id, childCode: kindergartenChildren.childCode, fullNameAr: kindergartenChildren.fullNameAr, fullNameFr: kindergartenChildren.fullNameFr, guardianName: kindergartenChildren.guardianName, guardianPhone: kindergartenChildren.guardianPhone }).from(kindergartenChildren),
    ]);

    const pMap = new Map(progRows.map((p) => [p.id, p]));
    const bMap = new Map(branchRows.map((b) => [b.id, b]));
    const sMap = new Map(studentRows.map((s) => [s.id, s]));

    const enriched = appRows.map((a) => {
      // Detect potential duplicate student before approval
      const possibleDuplicate = studentRows.find(
        (s) =>
          (a.email && s.email && s.email.toLowerCase() === a.email.toLowerCase()) ||
          samePhone(s.phone, a.phone) ||
          (s.fullNameAr === a.fullNameAr && a.birthDate && s.birthDate === a.birthDate)
      );
      return {
        ...a,
        programTitleAr: a.programId ? pMap.get(a.programId)?.titleAr ?? '' : '',
        programTitleFr: a.programId ? pMap.get(a.programId)?.titleFr ?? '' : '',
        branchNameAr: bMap.get(a.branchId)?.nameAr ?? '',
        branchNameFr: bMap.get(a.branchId)?.nameFr ?? '',
        linkedStudentCode: a.linkedStudentId ? sMap.get(a.linkedStudentId)?.studentCode ?? '' : null,
        possibleDuplicateStudent: possibleDuplicate
          ? { id: possibleDuplicate.id, studentCode: possibleDuplicate.studentCode, fullNameAr: possibleDuplicate.fullNameAr }
          : null,
      };
    });

    res.json({
      applications: enriched,
      announcements: annRows,
      externalAccounts: extRows.map((e) => ({
        id: e.id,
        email: e.email,
        fullNameAr: e.fullNameAr,
        fullNameFr: e.fullNameFr,
        role: e.role,
        linkedStudentId: e.linkedStudentId,
        isActive: e.isActive,
        activated: Boolean(e.passwordHash),
      })),
      students: studentRows.map((s) => ({ id: s.id, studentCode: s.studentCode, fullNameAr: s.fullNameAr, fullNameFr: s.fullNameFr, phone: s.phone, email: s.email })),
      children: kgRows,
    });
  } catch (err) {
    console.error('Admissions fetch failed:', err);
    res.status(500).json({ error: 'Failed to load admissions data' });
  }
});

const reviewSchema = z.object({
  status: z.enum(['under_review', 'needs_info', 'approved', 'rejected']),
  staffNotes: z.string().max(600).optional(),
  linkChildId: z.number().int().positive().optional().nullable(),
});

admissionsRouter.post('/applications/:id/review', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = reviewSchema.safeParse(req.body);
    if (!Number.isInteger(id) || !parsed.success) {
      res.status(400).json({ error: 'Invalid review decision' });
      return;
    }

    const u = req.sessionUser!;
    const [appRow] = await db.select().from(applications).where(eq(applications.id, id)).limit(1);
    if (!appRow) {
      res.status(404).json({ error: 'Application not found' });
      return;
    }
    if (u.branchId && u.role !== 'general_director' && appRow.branchId !== u.branchId) {
      res.status(403).json({ error: 'Branch access denied' });
      return;
    }

    let linkedStudentId = appRow.linkedStudentId;
    let linkedChildId = appRow.linkedChildId ?? parsed.data.linkChildId ?? null;
    let duplicateMatched = false;
    let setupInvite: { email: string; setupToken: string; role: string } | null = null;

    if (parsed.data.status === 'approved') {
      // Education / Training / Languages -> Create or link student record WITHOUT duplicates and WITHOUT auto-enrollment/payment
      if (['education', 'training', 'languages'].includes(appRow.track) && !linkedStudentId) {
        const allStudents = await db.select().from(students);
        const existing = allStudents.find(
          (s) =>
            (appRow.email && s.email && s.email.toLowerCase() === appRow.email.toLowerCase()) ||
            samePhone(s.phone, appRow.phone) ||
            (s.fullNameAr === appRow.fullNameAr && appRow.birthDate && s.birthDate === appRow.birthDate)
        );
        if (existing) {
          linkedStudentId = existing.id;
          duplicateMatched = true;
        } else {
          const code = `STD-2026-${Date.now().toString().slice(-4)}`;
          const [createdStudent] = await db
            .insert(students)
            .values({
              studentCode: code,
              branchId: appRow.branchId,
              fullNameAr: appRow.fullNameAr,
              fullNameFr: appRow.fullNameFr,
              gender: appRow.gender || 'male',
              birthDate: appRow.birthDate || '2006-01-01',
              phone: appRow.phone,
              email: appRow.email || null,
              address: appRow.address || null,
              schoolLevel: appRow.schoolLevel || (appRow.track === 'training' ? 'adult' : 'bac'),
              track: appRow.track,
              guardianName: appRow.guardianName || null,
              guardianPhone: appRow.guardianPhone || null,
              status: 'active',
              registeredAt: new Date().toISOString().slice(0, 10),
              notes: `تم الإنشاء من طلب التسجيل الإلكتروني ${appRow.reference} (بدون تأكيد اشتراك أو دفع تلقائي).`,
              isDemo: true,
            })
            .returning();
          linkedStudentId = createdStudent.id;
        }
      }

      // If applicant provided an email, create/update an unclaimed external portal invite with a one-time token
      if (appRow.email && (linkedStudentId || linkedChildId)) {
        const email = appRow.email.toLowerCase().trim();
        const role = appRow.track === 'kindergarten' ? 'parent' : appRow.track === 'training' ? 'trainee' : 'student';
        const rawToken = generateOneTimeToken();
        const tokenHash = hashOneTimeToken(rawToken);
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

        const [existingExt] = await db
          .select()
          .from(externalAccounts)
          .where(eq(externalAccounts.email, email))
          .limit(1);

        let extId: number;
        if (existingExt) {
          extId = existingExt.id;
          if (!existingExt.passwordHash) {
            await db
              .update(externalAccounts)
              .set({ setupTokenHash: tokenHash, setupTokenExpiresAt: expiresAt, linkedStudentId: linkedStudentId ?? existingExt.linkedStudentId })
              .where(eq(externalAccounts.id, existingExt.id));
            setupInvite = { email, setupToken: rawToken, role: existingExt.role };
          }
        } else {
          const [createdExt] = await db
            .insert(externalAccounts)
            .values({
              email,
              passwordHash: null,
              fullNameAr: role === 'parent' && appRow.guardianName ? appRow.guardianName : appRow.fullNameAr,
              fullNameFr: role === 'parent' && appRow.guardianName ? appRow.guardianName : appRow.fullNameFr,
              phone: appRow.phone,
              role,
              linkedStudentId: linkedStudentId ?? null,
              branchId: appRow.branchId,
              isActive: true,
              setupTokenHash: tokenHash,
              setupTokenExpiresAt: expiresAt,
            })
            .returning();
          extId = createdExt.id;
          setupInvite = { email, setupToken: rawToken, role };
        }

        if (role === 'parent' && linkedChildId) {
          await db
            .insert(parentChildrenLinks)
            .values({ parentAccountId: extId, childId: linkedChildId, relationship: 'guardian' })
            .onConflictDoNothing();
        }
      }
    }

    const [updated] = await db
      .update(applications)
      .set({
        status: parsed.data.status,
        staffNotes: parsed.data.staffNotes?.trim() ?? appRow.staffNotes,
        linkedStudentId,
        linkedChildId,
        reviewedByUserId: u.id,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(applications.id, id))
      .returning();

    await logAudit(
      u,
      `REVIEW_APPLICATION_${parsed.data.status.toUpperCase()}`,
      'application',
      id,
      `مراجعة الطلب ${appRow.reference} → ${parsed.data.status}${duplicateMatched ? ' (ربط بطالب موجود بدون تكرار)' : ''}`,
      appRow.branchId
    );

    res.json({
      application: updated,
      duplicateMatched,
      setupInvite,
      note: parsed.data.status === 'approved'
        ? 'تمت الموافقة وإنشاء/ربط الملف دون تأكيد اشتراك أو دفع تلقائي.'
        : undefined,
    });
  } catch (err) {
    console.error('Review application failed:', err);
    res.status(500).json({ error: 'Failed to review application' });
  }
});

// Staff issues a one-time portal activation / reset code for any existing student, trainee, or parent
const inviteSchema = z.object({
  email: z.string().email(),
  fullNameAr: z.string().min(2).max(120),
  fullNameFr: z.string().min(2).max(120),
  phone: z.string().max(30).optional(),
  role: z.enum(['student', 'trainee', 'parent']),
  linkedStudentId: z.number().int().positive().optional().nullable(),
  linkedChildId: z.number().int().positive().optional().nullable(),
});

admissionsRouter.post('/issue-portal-invite', async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!['general_director', 'branch_manager', 'secretary', 'kindergarten_supervisor'].includes(u.role)) {
      res.status(403).json({ error: 'Insufficient permissions to issue portal invites' });
      return;
    }
    const parsed = inviteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid invite details' });
      return;
    }
    const d = parsed.data;
    if ((d.role === 'student' || d.role === 'trainee') && !d.linkedStudentId) {
      res.status(400).json({ error: 'Please select a student/trainee record to link' });
      return;
    }
    if (d.role === 'parent' && !d.linkedChildId) {
      res.status(400).json({ error: 'Please select a kindergarten child to link to this parent' });
      return;
    }

    const email = d.email.toLowerCase().trim();
    const rawToken = generateOneTimeToken();
    const tokenHash = hashOneTimeToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const [existing] = await db.select().from(externalAccounts).where(eq(externalAccounts.email, email)).limit(1);
    let accountId: number;
    if (existing) {
      const [updated] = await db
        .update(externalAccounts)
        .set({
          setupTokenHash: tokenHash,
          setupTokenExpiresAt: expiresAt,
          resetTokenHash: tokenHash,
          resetTokenExpiresAt: expiresAt,
          linkedStudentId: d.linkedStudentId ?? existing.linkedStudentId,
          isActive: true,
        })
        .where(eq(externalAccounts.id, existing.id))
        .returning();
      accountId = updated.id;
    } else {
      const [created] = await db
        .insert(externalAccounts)
        .values({
          email,
          passwordHash: null,
          fullNameAr: d.fullNameAr.trim(),
          fullNameFr: d.fullNameFr.trim(),
          phone: d.phone?.trim() ?? null,
          role: d.role,
          linkedStudentId: d.linkedStudentId ?? null,
          branchId: u.branchId ?? null,
          isActive: true,
          setupTokenHash: tokenHash,
          setupTokenExpiresAt: expiresAt,
        })
        .returning();
      accountId = created.id;
    }

    if (d.role === 'parent' && d.linkedChildId) {
      await db
        .insert(parentChildrenLinks)
        .values({ parentAccountId: accountId, childId: d.linkedChildId, relationship: 'guardian' })
        .onConflictDoNothing();
    }

    await logAudit(u, 'ISSUE_PORTAL_INVITE', 'external_account', accountId, `إصدار رمز تفعيل للبوابة (${d.role}) → ${email}`);
    res.status(201).json({ email, role: d.role, setupToken: rawToken, expiresInDays: 7 });
  } catch (err) {
    console.error('Issue portal invite failed:', err);
    res.status(500).json({ error: 'Failed to issue portal invite' });
  }
});

// Publish institutional announcements
const annSchema = z.object({
  audience: z.enum(['public', 'all', 'students', 'trainees', 'parents']),
  category: z.enum(['general', 'exam', 'schedule', 'kindergarten', 'registration']),
  titleAr: z.string().min(3).max(160),
  titleFr: z.string().min(3).max(160),
  bodyAr: z.string().min(5).max(800),
  bodyFr: z.string().min(5).max(800),
  isPinned: z.boolean().default(false),
});

admissionsRouter.post('/announcements', async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!['general_director', 'branch_manager', 'secretary', 'kindergarten_supervisor'].includes(u.role)) {
      res.status(403).json({ error: 'Insufficient permissions to publish announcements' });
      return;
    }
    const parsed = annSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid announcement data' });
      return;
    }
    const [created] = await db
      .insert(announcements)
      .values({
        branchId: u.branchId ?? null,
        audience: parsed.data.audience,
        category: parsed.data.category,
        titleAr: parsed.data.titleAr.trim(),
        titleFr: parsed.data.titleFr.trim(),
        bodyAr: parsed.data.bodyAr.trim(),
        bodyFr: parsed.data.bodyFr.trim(),
        authorName: u.fullNameAr || u.fullNameFr,
        isPinned: parsed.data.isPinned,
        publishedAt: new Date().toISOString().slice(0, 10),
      })
      .returning();
    await logAudit(u, 'PUBLISH_ANNOUNCEMENT', 'announcement', created.id, `نشر إعلان (${created.audience}): ${created.titleAr}`);
    res.status(201).json({ announcement: created });
  } catch (err) {
    console.error('Publish announcement failed:', err);
    res.status(500).json({ error: 'Failed to publish announcement' });
  }
});

admissionsRouter.patch('/external-accounts/:id/status', async (req: AuthRequest, res) => {
  try {
    const u = req.sessionUser!;
    if (!['general_director', 'branch_manager'].includes(u.role)) {
      res.status(403).json({ error: 'Restricted to directors and branch managers' });
      return;
    }
    const id = Number(req.params.id);
    const isActive = Boolean(req.body?.isActive);
    const [updated] = await db
      .update(externalAccounts)
      .set({ isActive })
      .where(and(eq(externalAccounts.id, id)))
      .returning({ id: externalAccounts.id, email: externalAccounts.email, isActive: externalAccounts.isActive });
    if (!updated) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }
    res.json({ account: updated });
  } catch (err) {
    console.error('Toggle external account failed:', err);
    res.status(500).json({ error: 'Failed to update account status' });
  }
});
