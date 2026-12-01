import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma';
import { dsaRuntime } from '../dsa/dsaRuntime';
import {
  type AuthenticatedRequest,
  optionalAuth,
  requireAuth,
  requireRole,
} from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import {
  advanceNextFifoOrder,
  type OrderStatus,
  placeOrder,
  transitionOrderStatus,
} from '../services/orderService';
import { sseService } from '../services/sseService';

export const orderRouter = Router();

const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your name (min 2 chars).').max(60),
  customerPhone: z.string().trim().max(20).optional(),
  orderType: z.enum(['DINE_IN', 'TAKEAWAY']),
  tableNumber: z.number().int().min(1).max(200).nullable().optional(),
  notes: z.string().trim().max(200).optional(),
  couponCode: z.string().trim().max(30).optional(),
  paymentMethod: z.enum(['COUNTER_UPI', 'CARD', 'CASH']).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
      }),
    )
    .min(1, 'Cart cannot be empty.'),
});

const statusUpdateSchema = z.object({
  status: z.enum(['PLACED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED']),
});

const couponPreviewSchema = z.object({
  code: z.string().trim().min(1),
  subtotal: z.number().nonnegative(),
});

orderRouter.get('/stream', (_req, res) => {
  sseService.addClient(res);
});

orderRouter.post('/validate-coupon', async (req, res, next) => {
  try {
    const body = couponPreviewSchema.parse(req.body);
    const cleanCode = body.code.toUpperCase();
    const coupon = await prisma.coupon.findUnique({ where: { code: cleanCode } });
    if (!coupon || !coupon.active) {
      throw new AppError(`Coupon "${cleanCode}" is invalid or expired.`, 400);
    }
    if (body.subtotal < coupon.minOrderAmount) {
      throw new AppError(
        `Add Rs. ${(coupon.minOrderAmount - body.subtotal).toFixed(2)} more to unlock ${cleanCode}.`,
        400,
      );
    }

    const discountAmount =
      coupon.discountType === 'PERCENT'
        ? Number(((body.subtotal * coupon.value) / 100).toFixed(2))
        : Number(Math.min(body.subtotal, coupon.value).toFixed(2));

    res.json({
      valid: true,
      coupon: {
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        value: coupon.value,
      },
      discountAmount,
    });
  } catch (err) {
    next(err);
  }
});

orderRouter.post('/', optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = createOrderSchema.parse(req.body);
    const order = await placeOrder(body, req.user?.id);
    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
});

orderRouter.get('/track/:tokenNumber', async (req, res, next) => {
  try {
    const token = Number(req.params.tokenNumber);
    if (!Number.isInteger(token) || token <= 0) {
      throw new AppError('Invalid order token number.', 400);
    }

    const order = await prisma.order.findUnique({
      where: { tokenNumber: token },
      include: {
        items: true,
        payment: true,
        feedback: true,
      },
    });

    if (!order) {
      throw new AppError(`No order found with token #${token}.`, 404);
    }

    await dsaRuntime.syncFromDatabase();
    const queueList = dsaRuntime.pendingQueue.toArray();
    const queuePos = queueList.findIndex((q) => q.tokenNumber === token);

    res.json({
      order,
      queuePosition: queuePos >= 0 ? queuePos + 1 : null,
      activeQueueLength: queueList.length,
    });
  } catch (err) {
    next(err);
  }
});

orderRouter.get(
  '/my',
  requireAuth,
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const orders = await prisma.order.findMany({
        where: { userId: req.user!.id },
        include: { items: true, feedback: true },
        orderBy: { createdAt: 'desc' },
        take: 25,
      });
      res.json({ orders });
    } catch (err) {
      next(err);
    }
  },
);

orderRouter.get(
  '/',
  requireAuth,
  requireRole('ADMIN', 'STAFF', 'KITCHEN'),
  async (req, res, next) => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const dateStr = typeof req.query.date === 'string' ? req.query.date.trim() : '';

      const where: Record<string, unknown> = {};
      if (status && status !== 'ALL') {
        if (status === 'ACTIVE') {
          where.status = { in: ['PLACED', 'PREPARING', 'READY'] };
        } else {
          where.status = status;
        }
      }

      if (dateStr) {
        const start = new Date(`${dateStr}T00:00:00.000`);
        const end = new Date(`${dateStr}T23:59:59.999`);
        if (!Number.isNaN(start.getTime())) {
          where.createdAt = { gte: start, lte: end };
        }
      }

      const orders = await prisma.order.findMany({
        where,
        include: {
          items: true,
          payment: true,
          feedback: true,
        },
        orderBy: status === 'ACTIVE' ? { tokenNumber: 'asc' } : { createdAt: 'desc' },
      });

      const filtered = search
        ? orders.filter((o) => {
            const q = search.toLowerCase();
            return (
              String(o.tokenNumber).includes(q) ||
              o.customerName.toLowerCase().includes(q) ||
              o.items.some((i) => i.itemName.toLowerCase().includes(q))
            );
          })
        : orders;

      await dsaRuntime.syncFromDatabase();
      res.json({
        orders: filtered,
        fifoQueue: dsaRuntime.pendingQueue.toArray(),
      });
    } catch (err) {
      next(err);
    }
  },
);

orderRouter.post(
  '/kitchen/advance-next',
  requireAuth,
  requireRole('ADMIN', 'STAFF', 'KITCHEN'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const updated = await advanceNextFifoOrder(req.user?.id);
      res.json({ order: updated });
    } catch (err) {
      next(err);
    }
  },
);

orderRouter.patch(
  '/:id/status',
  requireAuth,
  requireRole('ADMIN', 'STAFF', 'KITCHEN'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Invalid order ID.', 400);
      }

      const body = statusUpdateSchema.parse(req.body);
      const targetStatus = body.status as OrderStatus;

      // Kitchen staff cannot cancel orders manually unless Admin/Staff, or can handle active kitchen prep transitions cleanly
      if (targetStatus === 'CANCELLED' && req.user?.role === 'KITCHEN') {
        throw new AppError(
          'Only Admin or Counter Staff can authorize order cancellations and stock reversals.',
          403,
        );
      }

      const updated = await transitionOrderStatus(id, targetStatus, req.user?.id);
      res.json({ order: updated });
    } catch (err) {
      next(err);
    }
  },
);
