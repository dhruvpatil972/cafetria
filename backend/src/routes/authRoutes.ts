import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma';
import {
  AUTH_COOKIE_NAME,
  type AuthenticatedRequest,
  optionalAuth,
  requireAuth,
  signAuthToken,
  type UserRole,
} from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { env } from '../config/env';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(4, 'Password must be at least 4 characters.'),
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(60),
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(80),
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const email = body.email.trim().toLowerCase();

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new AppError('Invalid email or password.', 401);
    }
    if (!user.active) {
      throw new AppError('This staff account has been disabled by an administrator.', 403);
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password.', 401);
    }

    const authUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as UserRole,
    };

    const token = signAuthToken(authUser);
    res.cookie(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.nodeEnv === 'production',
      maxAge: 12 * 60 * 60 * 1000,
    });

    res.json({ user: authUser, token });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/register', async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const email = body.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const created = await prisma.user.create({
      data: {
        name: body.name,
        email,
        passwordHash,
        role: 'CUSTOMER', // Strictly locked for self-registration
        active: true,
      },
    });

    const authUser = {
      id: created.id,
      name: created.name,
      email: created.email,
      role: 'CUSTOMER' as UserRole,
    };

    const token = signAuthToken(authUser);
    res.cookie(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.nodeEnv === 'production',
      maxAge: 12 * 60 * 60 * 1000,
    });

    res.status(201).json({ user: authUser, token });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME);
  res.json({ ok: true });
});

authRouter.get('/me', optionalAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user ?? null });
});

authRouter.get('/protected-ping', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ ok: true, user: req.user });
});
