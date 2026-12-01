import { prisma } from '../db/prisma';
import { AppError } from '../middleware/errorHandler';
import { sseService } from './sseService';

export interface MenuRecipeRow {
  quantityRequired: number;
  ingredient: {
    id: number;
    name: string;
    unit: string;
    currentStock: number;
    minStockLevel: number;
  };
}

/**
 * Computes how many servings of a menu item can currently be prepared
 * from available ingredient inventory (bottleneck ingredient).
 */
export function computeAvailableServings(
  isAvailable: boolean,
  recipes: ReadonlyArray<MenuRecipeRow>,
): number {
  if (!isAvailable) {
    return 0;
  }
  if (recipes.length === 0) {
    return 25;
  }
  let minServings = Number.POSITIVE_INFINITY;
  for (const row of recipes) {
    if (row.quantityRequired <= 0) {
      continue;
    }
    const possible = Math.floor(row.ingredient.currentStock / row.quantityRequired);
    if (possible < minServings) {
      minServings = possible;
    }
  }
  return Number.isFinite(minServings) ? Math.max(0, minServings) : 0;
}

export async function listIngredientsWithAlerts() {
  const ingredients = await prisma.ingredient.findMany({
    include: {
      recipes: {
        include: {
          menuItem: {
            select: { id: true, name: true, code: true },
          },
        },
      },
    },
    orderBy: { name: 'asc' },
  });

  return ingredients.map((ing) => ({
    ...ing,
    isLowStock: ing.currentStock <= ing.minStockLevel,
    isOutOfStock: ing.currentStock <= 0,
    usedInItems: ing.recipes.map((r) => ({
      menuItemId: r.menuItem.id,
      name: r.menuItem.name,
      quantityRequired: r.quantityRequired,
    })),
  }));
}

export async function getLowStockReport() {
  const all = await listIngredientsWithAlerts();
  return all.filter((ing) => ing.isLowStock);
}

export async function adjustIngredientStock(params: {
  ingredientId: number;
  delta: number;
  reason: 'REPLENISH' | 'MANUAL_ADJUST';
  notes?: string;
  userId?: number;
}) {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.ingredient.findUnique({
      where: { id: params.ingredientId },
    });
    if (!existing) {
      throw new AppError('Ingredient not found.', 404);
    }

    const nextStock = Number((existing.currentStock + params.delta).toFixed(3));
    if (nextStock < 0) {
      throw new AppError(
        `Stock cannot fall below 0 for ${existing.name}. Current stock: ${existing.currentStock} ${existing.unit}.`,
        400,
      );
    }

    const ingredient = await tx.ingredient.update({
      where: { id: existing.id },
      data: { currentStock: nextStock },
    });

    const movement = await tx.inventoryMovement.create({
      data: {
        ingredientId: existing.id,
        delta: params.delta,
        previousStock: existing.currentStock,
        newStock: nextStock,
        reason: params.reason,
        notes: params.notes ?? null,
        createdById: params.userId ?? null,
      },
    });

    return { ingredient, movement };
  });

  sseService.broadcast('inventory:updated', {
    ingredientId: updated.ingredient.id,
    newStock: updated.ingredient.currentStock,
  });

  return updated;
}
