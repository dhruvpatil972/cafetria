import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma';
import {
  type AuthenticatedRequest,
  requireAuth,
  requireRole,
} from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

export const staffRouter = Router();

const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().email(),
  password: z.string().min(6).max(80),
  role: z.enum(['ADMIN', 'STAFF', 'KITCHEN', 'CUSTOMER']),
});

const updateStaffSchema = z.object({
  role: z.enum(['ADMIN', 'STAFF', 'KITCHEN', 'CUSTOMER']).optional(),
  active: z.boolean().optional(),
  name: z.string().trim().min(2).max(60).optional(),
});

staffRouter.use(requireAuth, requireRole('ADMIN'));

staffRouter.get('/', async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        createdAt: true,
        _count: { select: { orders: true } },
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

staffRouter.post('/', async (req, res, next) => {
  try {
    const body = createStaffSchema.parse(req.body);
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
        role: body.role,
        active: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        createdAt: true,
      },
    });

    res.status(201).json({ user: created });
  } catch (err) {
    next(err);
  }
});

staffRouter.patch('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Invalid user ID.', 400);
    }

    const body = updateStaffSchema.parse(req.body);
    if (req.user?.id === id && body.active === false) {
      throw new AppError('You cannot disable your own active administrator account.', 400);
    }
    if (req.user?.id === id && body.role && body.role !== 'ADMIN') {
      throw new AppError('You cannot downgrade your own active administrator role.', 400);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: body,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        createdAt: true,
      },
    });

    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});
