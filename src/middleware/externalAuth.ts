import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { externalAccounts } from '../db/schema.ts';

const EPHEMERAL_EXT_SECRET = crypto.randomBytes(32).toString('hex');
const EXT_TOKEN_PREFIX = 'atheer_ext.';
const EXT_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function getExtSigningSecret(): string {
  // Separate key derivation from staff auth so tokens can never be forged across boundaries
  return process.env['EXTERNAL_SESSION_SECRET'] || process.env['SESSION_SECRET'] || EPHEMERAL_EXT_SECRET;
}

export function hashOneTimeToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function generateOneTimeToken(): string {
  return crypto.randomBytes(18).toString('base64url');
}

export function signExternalToken(accountId: number, email: string, role: string): string {
  const payload = {
    kind: 'external',
    aid: accountId,
    email,
    role,
    exp: Date.now() + EXT_TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getExtSigningSecret())
    .update(`EXT:${encoded}`)
    .digest('base64url');
  return `${EXT_TOKEN_PREFIX}${encoded}.${sig}`;
}

function verifyExternalToken(token: string): { aid: number; email: string; role: string } | null {
  if (!token.startsWith(EXT_TOKEN_PREFIX)) return null;
  const body = token.slice(EXT_TOKEN_PREFIX.length);
  const dotIdx = body.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = body.slice(0, dotIdx);
  const sig = body.slice(dotIdx + 1);
  const expected = crypto
    .createHmac('sha256', getExtSigningSecret())
    .update(`EXT:${encoded}`)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      kind?: string;
      aid?: number;
      email?: string;
      role?: string;
      exp?: number;
    };
    if (
      parsed.kind !== 'external' ||
      typeof parsed.aid !== 'number' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.role !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return { aid: parsed.aid, email: parsed.email, role: parsed.role };
  } catch {
    return null;
  }
}

export interface ExternalSessionUser {
  id: number;
  email: string;
  fullNameAr: string;
  fullNameFr: string;
  phone: string | null;
  role: 'student' | 'trainee' | 'parent';
  linkedStudentId: number | null;
  branchId: number | null;
  isActive: boolean;
}

export interface ExternalAuthRequest extends Request {
  externalUser?: ExternalSessionUser;
}

export const requireExternalAuth = async (
  req: ExternalAuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Portal authentication required' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parsed = verifyExternalToken(token);
  if (!parsed) {
    res.status(401).json({ error: 'Invalid or expired portal session' });
    return;
  }

  try {
    const rows = await db
      .select({
        id: externalAccounts.id,
        email: externalAccounts.email,
        fullNameAr: externalAccounts.fullNameAr,
        fullNameFr: externalAccounts.fullNameFr,
        phone: externalAccounts.phone,
        role: externalAccounts.role,
        linkedStudentId: externalAccounts.linkedStudentId,
        branchId: externalAccounts.branchId,
        isActive: externalAccounts.isActive,
      })
      .from(externalAccounts)
      .where(eq(externalAccounts.id, parsed.aid))
      .limit(1);

    const acc = rows[0];
    if (!acc || !acc.isActive) {
      res.status(401).json({ error: 'Portal account inactive or unavailable' });
      return;
    }
    if (!['student', 'trainee', 'parent'].includes(acc.role)) {
      res.status(403).json({ error: 'Invalid portal role' });
      return;
    }
    req.externalUser = {
      ...acc,
      role: acc.role as 'student' | 'trainee' | 'parent',
    };
    next();
  } catch (error) {
    console.error('External auth check failed:', error);
    res.status(500).json({ error: 'Authentication verification failed' });
  }
};

export function requireExternalRoles(...roles: Array<'student' | 'trainee' | 'parent'>) {
  return (req: ExternalAuthRequest, res: Response, next: NextFunction): void => {
    const u = req.externalUser;
    if (!u) {
      res.status(401).json({ error: 'Portal authentication required' });
      return;
    }
    if (!roles.includes(u.role)) {
      res.status(403).json({ error: 'Access denied for this portal role' });
      return;
    }
    next();
  };
}
