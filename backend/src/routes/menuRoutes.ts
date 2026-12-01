import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma';
import {
  insertionSortRecords,
  linearSearchByCode,
  mergeSortRecords,
  type MenuStructureRecord,
} from '../dsa/algorithms';
import { requireAuth, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { computeAvailableServings } from '../services/inventoryService';
import { sseService } from '../services/sseService';

export const menuRouter = Router();

const recipeEntrySchema = z.object({
  ingredientId: z.number().int().positive(),
  quantityRequired: z.number().positive(),
});

const createMenuItemSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(320),
  price: z.number().positive('Price must be greater than zero.'),
  categoryId: z.number().int().positive(),
  imageUrl: z.string().trim().min(1),
  isAvailable: z.boolean().optional().default(true),
  isSpecial: z.boolean().optional().default(false),
  prepTimeMinutes: z.number().int().min(1).max(120).optional().default(8),
  recipes: z.array(recipeEntrySchema).optional().default([]),
});

const updateMenuItemSchema = createMenuItemSchema.partial();

async function getHydratedMenuItems() {
  const [items, soldGroups] = await Promise.all([
    prisma.menuItem.findMany({
      include: {
        category: true,
        ingredients: {
          include: { ingredient: true },
        },
      },
      orderBy: { code: 'asc' },
    }),
    prisma.orderItem.groupBy({
      by: ['menuItemId'],
      where: {
        order: { status: { not: 'CANCELLED' } },
      },
      _sum: { quantity: true },
    }),
  ]);

  const soldMap = new Map<number, number>();
  for (const row of soldGroups) {
    soldMap.set(row.menuItemId, row._sum.quantity ?? 0);
  }

  return items.map((item) => {
    const availableQuantity = computeAvailableServings(
      item.isAvailable,
      item.ingredients,
    );
    return {
      id: item.id,
      code: item.code,
      name: item.name,
      slug: item.slug,
      description: item.description,
      price: item.price,
      categoryId: item.categoryId,
      category: item.category,
      imageUrl: item.imageUrl,
      isAvailable: item.isAvailable,
      isOrderable: item.isAvailable && availableQuantity > 0,
      isSpecial: item.isSpecial,
      prepTimeMinutes: item.prepTimeMinutes,
      availableQuantity,
      soldCount: soldMap.get(item.id) ?? 0,
      recipes: item.ingredients.map((r) => ({
        ingredientId: r.ingredientId,
        ingredientName: r.ingredient.name,
        unit: r.ingredient.unit,
        quantityRequired: r.quantityRequired,
        currentStock: r.ingredient.currentStock,
      })),
    };
  });
}

menuRouter.get('/', async (req, res, next) => {
  try {
    const categorySlug =
      typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const sortMode =
      typeof req.query.sort === 'string' ? req.query.sort : 'featured';
    const availableOnly = req.query.availableOnly === 'true';
    const specialsOnly = req.query.specialsOnly === 'true';

    const [categories, allItems] = await Promise.all([
      prisma.category.findMany({ orderBy: { displayOrder: 'asc' } }),
      getHydratedMenuItems(),
    ]);

    let filtered = allItems.filter((item) => {
      if (categorySlug && categorySlug !== 'all' && item.category.slug !== categorySlug) {
        return false;
      }
      if (availableOnly && !item.isOrderable) {
        return false;
      }
      if (specialsOnly && !item.isSpecial) {
        return false;
      }
      if (search) {
        const hay =
          `${item.name} ${item.description} ${item.category.name} ${item.code}`.toLowerCase();
        if (!hay.includes(search)) {
          return false;
        }
      }
      return true;
    });

    let dsaSortMeta: {
      algorithm: string;
      comparisons: number;
      shifts?: number;
      complexity: string;
    } | null = null;

    if (sortMode === 'price_asc') {
      const resSort = insertionSortRecords(filtered, (a, b) => a.price - b.price);
      filtered = resSort.sorted;
      dsaSortMeta = {
        algorithm: 'Insertion Sort (Price Ascending)',
        comparisons: resSort.comparisons,
        shifts: resSort.shifts,
        complexity: 'Best O(M), Worst O(M²)',
      };
    } else if (sortMode === 'price_desc') {
      const resSort = insertionSortRecords(filtered, (a, b) => b.price - a.price);
      filtered = resSort.sorted;
      dsaSortMeta = {
        algorithm: 'Insertion Sort (Price Descending)',
        comparisons: resSort.comparisons,
        shifts: resSort.shifts,
        complexity: 'Best O(M), Worst O(M²)',
      };
    } else if (sortMode === 'popular') {
      const resSort = mergeSortRecords(
        filtered,
        (a, b) => b.soldCount - a.soldCount,
      );
      filtered = resSort.sorted;
      dsaSortMeta = {
        algorithm: 'Merge Sort (Popularity Descending)',
        comparisons: resSort.comparisons,
        complexity: 'O(M log M)',
      };
    }

    res.json({
      categories,
      items: filtered,
      dsaSortMeta,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Explicit DSA Linear Search Endpoint by Menu Code
 */
menuRouter.get('/dsa-search', async (req, res, next) => {
  try {
    const code = Number(req.query.code);
    if (!Number.isInteger(code) || code <= 0) {
      throw new AppError('Please provide a valid positive numeric item code.', 400);
    }

    const hydrated = await getHydratedMenuItems();
    const records: MenuStructureRecord[] = hydrated.map((item) => ({
      id: item.id,
      code: item.code,
      name: item.name,
      category: item.category.name,
      price: item.price,
      availableQuantity: item.availableQuantity,
      soldCount: item.soldCount,
    }));

    const searchResult = linearSearchByCode(records, code);
    res.json({
      algorithm: 'Linear Search over Menu Structure Array',
      timeComplexity: 'O(M) worst case, O(1) best case',
      totalRecords: records.length,
      ...searchResult,
    });
  } catch (err) {
    next(err);
  }
});

menuRouter.post(
  '/',
  requireAuth,
  requireRole('ADMIN', 'STAFF'),
  async (req, res, next) => {
    try {
      const body = createMenuItemSchema.parse(req.body);
      const lastItem = await prisma.menuItem.findFirst({
        orderBy: { code: 'desc' },
        select: { code: true },
      });
      const nextCode = lastItem ? lastItem.code + 1 : 1001;
      const slugBase = body.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const slug = `${slugBase}-${nextCode}`;

      const created = await prisma.menuItem.create({
        data: {
          code: nextCode,
          name: body.name,
          slug,
          description: body.description,
          price: body.price,
          categoryId: body.categoryId,
          imageUrl: body.imageUrl,
          isAvailable: body.isAvailable,
          isSpecial: body.isSpecial,
          prepTimeMinutes: body.prepTimeMinutes,
          ingredients: {
            create: body.recipes.map((r) => ({
              ingredientId: r.ingredientId,
              quantityRequired: r.quantityRequired,
            })),
          },
        },
        include: {
          category: true,
          ingredients: { include: { ingredient: true } },
        },
      });

      sseService.broadcast('inventory:updated', { menuItemId: created.id });
      res.status(201).json({ item: created });
    } catch (err) {
      next(err);
    }
  },
);

menuRouter.patch(
  '/:id',
  requireAuth,
  requireRole('ADMIN', 'STAFF'),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Invalid menu item ID.', 400);
      }

      const body = updateMenuItemSchema.parse(req.body);

      const updated = await prisma.$transaction(async (tx) => {
        if (body.recipes !== undefined) {
          await tx.menuItemIngredient.deleteMany({ where: { menuItemId: id } });
          if (body.recipes.length > 0) {
            await tx.menuItemIngredient.createMany({
              data: body.recipes.map((r) => ({
                menuItemId: id,
                ingredientId: r.ingredientId,
                quantityRequired: r.quantityRequired,
              })),
            });
          }
        }

        return tx.menuItem.update({
          where: { id },
          data: {
            ...(body.name !== undefined ? { name: body.name } : {}),
            ...(body.description !== undefined ? { description: body.description } : {}),
            ...(body.price !== undefined ? { price: body.price } : {}),
            ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
            ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl } : {}),
            ...(body.isAvailable !== undefined ? { isAvailable: body.isAvailable } : {}),
            ...(body.isSpecial !== undefined ? { isSpecial: body.isSpecial } : {}),
            ...(body.prepTimeMinutes !== undefined
              ? { prepTimeMinutes: body.prepTimeMinutes }
              : {}),
          },
          include: {
            category: true,
            ingredients: { include: { ingredient: true } },
          },
        });
      });

      sseService.broadcast('inventory:updated', { menuItemId: updated.id });
      res.json({ item: updated });
    } catch (err) {
      next(err);
    }
  },
);

menuRouter.delete(
  '/:id',
  requireAuth,
  requireRole('ADMIN'),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError('Invalid menu item ID.', 400);
      }

      const linkedOrderItems = await prisma.orderItem.count({
        where: { menuItemId: id },
      });
      if (linkedOrderItems > 0) {
        // Preserve historical order references cleanly by disabling availability if referenced by historical orders
        const archived = await prisma.menuItem.update({
          where: { id },
          data: { isAvailable: false, isSpecial: false },
        });
        sseService.broadcast('inventory:updated', { menuItemId: id });
        res.json({
          archived: true,
          message:
            'Menu item has existing historical orders, so it was marked unavailable to preserve billing records.',
          item: archived,
        });
        return;
      }

      await prisma.menuItem.delete({ where: { id } });
      sseService.broadcast('inventory:updated', { menuItemId: id });
      res.json({ deleted: true });
    } catch (err) {
      next(err);
    }
  },
);
