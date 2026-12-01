import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma';
import { dsaRuntime } from '../dsa/dsaRuntime';
import { AppError } from '../middleware/errorHandler';
import { sseService } from '../services/sseService';

export const feedbackRouter = Router();

const createFeedbackSchema = z.object({
  tokenNumber: z.number().int().positive(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(400).optional(),
});

feedbackRouter.get('/', async (_req, res, next) => {
  try {
    const items = await prisma.feedback.findMany({
      include: {
        order: {
          select: {
            tokenNumber: true,
            orderType: true,
            grandTotal: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const totalCount = items.length;
    const averageRating =
      totalCount > 0
        ? Number(
            (
              items.reduce((sum, row) => sum + row.rating, 0) / totalCount
            ).toFixed(2),
          )
        : 0;

    const distribution = [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: items.filter((r) => r.rating === stars).length,
    }));

    res.json({
      totalCount,
      averageRating,
      distribution,
      feedback: items,
    });
  } catch (err) {
    next(err);
  }
});

feedbackRouter.post('/', async (req, res, next) => {
  try {
    const body = createFeedbackSchema.parse(req.body);
    const order = await prisma.order.findUnique({
      where: { tokenNumber: body.tokenNumber },
      include: { feedback: true },
    });

    if (!order) {
      throw new AppError(`Order #${body.tokenNumber} does not exist.`, 404);
    }
    if (order.status !== 'COMPLETED') {
      throw new AppError(
        'Feedback can only be submitted once your order status is Completed.',
        400,
      );
    }
    if (order.feedback) {
      throw new AppError(
        'Feedback has already been recorded for this order. Duplicate ratings are prevented.',
        409,
      );
    }

    const created = await prisma.feedback.create({
      data: {
        orderId: order.id,
        customerName: order.customerName,
        rating: body.rating,
        comment: body.comment || null,
      },
    });

    await dsaRuntime.syncFromDatabase();
    sseService.broadcast('feedback:created', {
      orderId: order.id,
      tokenNumber: order.tokenNumber,
      rating: created.rating,
    });

    res.status(201).json({ feedback: created });
  } catch (err) {
    next(err);
  }
});
