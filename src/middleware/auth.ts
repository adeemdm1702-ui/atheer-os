import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { auditLogs, users } from '../db/schema.ts';
import { canAccessModule, type ModuleKey, type UserRole } from '../shared/rbac.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
const TOKEN_PREFIX = 'atheer.';
const DEMO_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function getSigningSecret(): string {
  return process.env['SESSION_SECRET'] || EPHEMERAL_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signDemoToken(userId: number, email: string): string {
  const payload = {
    uid: userId,
    email,
    exp: Date.now() + DEMO_TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${TOKEN_PREFIX}${encoded}.${sig}`;
}

function verifyDemoToken(token: string): { uid: number; email: string } | null {
  if (!token.startsWith(TOKEN_PREFIX)) return null;
  const body = token.slice(TOKEN_PREFIX.length);
  const dotIdx = body.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = body.slice(0, dotIdx);
  const sig = body.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      uid?: number;
      email?: string;
      exp?: number;
    };
    if (
      typeof payload.uid !== 'number' ||
      typeof payload.email !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp < Date.now()
    ) {
      return null;
    }
    return { uid: payload.uid, email: payload.email };
  } catch {
    return null;
  }
}

export interface SessionUser {
  id: number;
  uid: string | null;
  email: string;
  fullNameAr: string;
  fullNameFr: string;
  role: UserRole;
  branchId: number | null;
  phone: string | null;
  isActive: boolean;
  isDemo: boolean;
}

export interface AuthRequest extends Request {
  sessionUser?: SessionUser;
}

export async function resolveBranchFilter(
  sessionUser: SessionUser,
  requestedBranchId?: string | number | null
): Promise<number | null> {
  // Branch-restricted roles can only access their assigned branch
  if (sessionUser.branchId !== null && sessionUser.role !== 'general_director') {
    return sessionUser.branchId;
  }
  if (requestedBranchId === undefined || requestedBranchId === null || requestedBranchId === '' || requestedBranchId === 'all') {
    return null;
  }
  const parsed = Number(requestedBranchId);
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing bearer token' });
    return;
  }

  try {
    if (token.startsWith(TOKEN_PREFIX)) {
      const parsed = verifyDemoToken(token);
      if (!parsed) {
        res.status(401).json({ error: 'Invalid or expired session' });
        return;
      }
      const rows = await db
        .select({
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
        })
        .from(users)
        .where(eq(users.id, parsed.uid))
        .limit(1);

      const user = rows[0];
      if (!user || !user.isActive || !user.isDemo) {
        res.status(401).json({ error: 'Account inactive or unavailable' });
        return;
      }
      req.sessionUser = { ...user, role: user.role as UserRole };
      next();
      return;
    }

    // Otherwise verify Firebase ID token cryptographically
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email ?? '').toLowerCase();
    if (!email) {
      res.status(401).json({ error: 'Email claim required' });
      return;
    }

    // Look up existing user by uid or email
    let existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, decoded.uid))
      .limit(1);

    if (!existing[0]) {
      const byEmail = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      if (byEmail[0]) {
        const updated = await db
          .update(users)
          .set({ uid: decoded.uid, lastLoginAt: new Date() })
          .where(eq(users.id, byEmail[0].id))
          .returning();
        existing = updated;
      } else {
        const displayName = decoded.name || email.split('@')[0] || 'User';
        const inserted = await db
          .insert(users)
          .values({
            uid: decoded.uid,
            email,
            fullNameAr: displayName,
            fullNameFr: displayName,
            role: 'general_director',
            branchId: null,
            isActive: true,
            isDemo: false,
            lastLoginAt: new Date(),
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: { lastLoginAt: new Date() },
          })
          .returning();
        existing = inserted;
      }
    }

    const user = existing[0];
    if (!user || !user.isActive) {
      res.status(403).json({ error: 'This account has been deactivated' });
      return;
    }

    req.sessionUser = {
      id: user.id,
      uid: user.uid,
      email: user.email,
      fullNameAr: user.fullNameAr,
      fullNameFr: user.fullNameFr,
      role: user.role as UserRole,
      branchId: user.branchId,
      phone: user.phone,
      isActive: user.isActive,
      isDemo: user.isDemo,
    };
    next();
  } catch (error) {
    console.error('Authentication check failed:', error);
    res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
};

export function requireModule(module: ModuleKey) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const user = req.sessionUser;
    if (!user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!canAccessModule(user.role, module)) {
      res.status(403).json({ error: 'Access denied for this role' });
      return;
    }
    next();
  };
}

export function requireRoles(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const user = req.sessionUser;
    if (!user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(user.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action' });
      return;
    }
    next();
  };
}

export async function logAudit(
  user: SessionUser,
  action: string,
  entityType: string,
  entityId: string | number | null,
  details: string,
  branchId?: number | null
): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      userId: user.id,
      userName: user.fullNameFr || user.fullNameAr,
      userRole: user.role,
      branchId: branchId ?? user.branchId ?? null,
      action,
      entityType,
      entityId: entityId !== null ? String(entityId) : null,
      details,
    });
  } catch (error) {
    console.error('Audit log insert failed:', error);
  }
}
