import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma';
import {
  type AuthenticatedRequest,
  requireAuth,
  requireRole,
} from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import {
  adjustIngredientStock,
  listIngredientsWithAlerts,
} from '../services/inventoryService';
import { sseService } from '../services/sseService';

export const inventoryRouter = Router();

const createIngredientSchema = z.object({
  name: z.string().trim().min(2).max(60),
  unit: z.string().trim().min(1).max(20),
  currentStock: z.number().min(0),
  minStockLevel: z.number().min(0),
  costPerUnit: z.number().min(0).optional().default(0),
});

const updateIngredientSchema = createIngredientSchema.partial();

const replenishSchema = z.object({
  delta: z.number().refine((v) => v !== 0, 'Adjustment delta cannot be zero.'),
  reason: z.enum(['REPLENISH', 'MANUAL_ADJUST']).optional().default('REPLENISH'),
  notes: z.string().trim().max(160).optional(),
});

inventoryRouter.use(requireAuth, requireRole('ADMIN', 'STAFF', 'KITCHEN'));

inventoryRouter.get('/', async (_req, res, next) => {
  try {
    const [ingredients, movements] = await Promise.all([
      listIngredientsWithAlerts(),
      prisma.inventoryMovement.findMany({
        include: {
          ingredient: { select: { name: true, unit: true } },
          createdBy: { select: { name: true, role: true } },
          referenceOrder: { select: { tokenNumber: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
    ]);

    const lowStock = ingredients.filter((i) => i.isLowStock);

    res.json({
      ingredients,
      lowStockCount: lowStock.length,
      lowStock,
      movements,
    });
  } catch (err) {
    next(err);
  }
});

inventoryRouter.post(
  '/ingredients',
  requireRole('ADMIN'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const body = createIngredientSchema.parse(req.body);
      const created = await prisma.$transaction(async (tx) => {
        const ing = await tx.ingredient.create({ data: body });
        if (ing.currentStock > 0) {
          await tx.inventoryMovement.create({
            data: {
              ingredientId: ing.id,
              delta: ing.currentStock,
              previousStock: 0,
              newStock: ing.currentStock,
              reason: 'REPLENISH',
              notes: 'Initial opening stock balance',
              createdById: req.user?.id ?? null,
            },
          });
        }
        return ing;
      });
      sseService.broadcast('inventory:updated', { ingredientId: created.id });
      res.status(201).json({ ingredient: created });
    } catch (err) {
      next(err);
    }
  },
);

inventoryRouter.patch(
  '/ingredients/:id',
  requireRole('ADMIN', 'STAFF'),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Invalid ingredient ID.', 400);
      }

      const body = updateIngredientSchema.parse(req.body);
      const updated = await prisma.ingredient.update({
        where: { id },
        data: body,
      });
      sseService.broadcast('inventory:updated', { ingredientId: updated.id });
      res.json({ ingredient: updated });
    } catch (err) {
      next(err);
    }
  },
);

inventoryRouter.post(
  '/ingredients/:id/replenish',
  requireRole('ADMIN', 'STAFF'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Invalid ingredient ID.', 400);
      }

      const body = replenishSchema.parse(req.body);
      const result = await adjustIngredientStock({
        ingredientId: id,
        delta: body.delta,
        reason: body.reason,
        notes: body.notes,
        userId: req.user?.id,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);
