import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';
import { signAccessToken, signRefreshToken, verifyToken } from '../utils/jwt';
import { sendEmail } from '../services/email';

const prisma = new PrismaClient();
export const router = Router();

/** Helpers */
const FRONTEND_BASE =
  process.env.FRONTEND_BASE_URL && process.env.FRONTEND_BASE_URL.trim().length > 0
    ? process.env.FRONTEND_BASE_URL.trim()
    : 'http://localhost:5173';

function makeResetLink(email: string, token: string) {
  const u = new URL('/reset-password', FRONTEND_BASE);
  u.searchParams.set('email', email);
  u.searchParams.set('token', token);
  return u.toString();
}

/** Schemas */
const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const loginSchema = z.object({ email: z.string().email(), password: z.string() });

const forgotSchema = z.object({ email: z.string().email() });

const resetSchema = z.object({
  email: z.string().email(),
  token: z.string().min(16),
  newPassword: z.string().min(8),
});

/** Register */
router.post('/register', async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const exists = await prisma.user.findUnique({ where: { email: body.email } });
    if (exists) {
      return res
        .status(400)
        .json({ error: { code: 'EMAIL_IN_USE', message: 'Email already registered' } });
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await prisma.user.create({
      data: { email: body.email, passwordHash },
    });

    // Best-effort welcome email (non-blocking info)
    void sendEmail(
      user.email,
      'Your Utility Tokens account is ready',
      `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;line-height:1.5">
        <h2>Welcome to Utility Tokens</h2>
        <p>Hello ${user.email}, your account was created successfully. You can now log in.</p>
      </div>`
    ).catch(() => {});

    res.json({ id: user.id, email: user.email, emailSent: true });
  } catch (err) {
    next(err);
  }
});

/** Login — distinguishes wrong email vs wrong password */
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res
        .status(401)
        .json({ error: { code: 'EMAIL_NOT_FOUND', message: 'Incorrect credentials' } });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res
        .status(401)
        .json({ error: { code: 'WRONG_PASSWORD', message: 'Wrong password' } });
    }

    const accessToken = signAccessToken(user.id);
    const refreshToken = signRefreshToken(user.id);
    const tokenHash = await bcrypt.hash(refreshToken, 10);
    await prisma.refreshToken.create({ data: { tokenHash, userId: user.id } });

    // Respond immediately
    res.json({ accessToken, refreshToken });

    // Fire-and-forget login-activity email (never blocks UI)
    const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
    const ua = req.headers['user-agent'] || 'unknown';
    void sendEmail(
      user.email,
      'New login to your Utility Tokens account',
      `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;line-height:1.5">
        <h2>Login Activity</h2>
        <p>We noticed a login to your account.</p>
        <ul>
          <li><b>Time:</b> ${new Date().toISOString()}</li>
          <li><b>IP:</b> ${ip}</li>
          <li><b>Agent:</b> ${ua}</li>
        </ul>
        <p>If this wasn't you, please reset your password immediately.</p>
      </div>`
    ).catch(() => {});
  } catch (err) {
    next(err);
  }
});

/** Refresh */
router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = z.object({ refreshToken: z.string() }).parse(req.body);
    const payload = verifyToken(refreshToken, 'refresh') as any;
    const tokens = await prisma.refreshToken.findMany({ where: { userId: payload.sub } });
    let match = false;
    for (const t of tokens) {
      if (await bcrypt.compare(refreshToken, t.tokenHash)) {
        match = true;
        break;
      }
    }
    if (!match)
      return res
        .status(401)
        .json({ error: { code: 'INVALID_REFRESH', message: 'Invalid refresh token' } });

    const accessToken = signAccessToken(payload.sub);
    res.json({ accessToken });
  } catch (err) {
    next(err);
  }
});

/** Forgot Password (always 200; no enumeration) */
router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = forgotSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      // Create token (store hashed) with 1h expiry
      const raw = crypto.randomBytes(32).toString('hex');
      const tokenHash = await bcrypt.hash(raw, 10);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

      await prisma.passwordReset.create({
        data: { userId: user.id, tokenHash, expiresAt },
      });

      const link = makeResetLink(email, raw);
      void sendEmail(
        email,
        'Reset your Utility Tokens password',
        `
        <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;line-height:1.5">
          <h2>Password Reset</h2>
          <p>Click the button below to reset your password. This link expires in 1 hour.</p>
          <p><a href="${link}" style="display:inline-block;background:#0B6E4F;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Reset Password</a></p>
          <p>Or copy this URL into your browser:</p>
          <p style="word-break:break-all">${link}</p>
        </div>`
      ).catch(() => {});
    }

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/** Reset Password */
router.post('/reset-password', async (req, res, next) => {
  try {
    const { email, token, newPassword } = resetSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(400).json({ error: { code: 'INVALID_RESET', message: 'Invalid reset link' } });
    }

    // Find the latest valid reset token for this user
    const resets = await prisma.passwordReset.findMany({
      where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });

    let matched: string | null = null;
    let resetId: string | null = null;
    for (const r of resets) {
      const ok = await bcrypt.compare(token, r.tokenHash);
      if (ok) {
        matched = r.id;
        resetId = r.id;
        break;
      }
    }
    if (!matched) {
      return res.status(400).json({ error: { code: 'INVALID_RESET', message: 'Invalid or expired token' } });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.passwordReset.update({ where: { id: resetId! }, data: { usedAt: new Date() } }),
    ]);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
