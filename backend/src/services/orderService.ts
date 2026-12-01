import { env } from '../config/env';
import { prisma } from '../db/prisma';
import { dsaRuntime } from '../dsa/dsaRuntime';
import { AppError } from '../middleware/errorHandler';
import { computeAvailableServings } from './inventoryService';
import { sseService } from './sseService';

export type OrderStatus =
  | 'PLACED'
  | 'PREPARING'
  | 'READY'
  | 'COMPLETED'
  | 'CANCELLED';

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export interface PlaceOrderInput {
  customerName: string;
  customerPhone?: string;
  orderType: 'DINE_IN' | 'TAKEAWAY';
  tableNumber?: number | null;
  notes?: string;
  couponCode?: string;
  paymentMethod?: 'COUNTER_UPI' | 'CARD' | 'CASH';
  items: Array<{
    menuItemId: number;
    quantity: number;
  }>;
}

export async function getConfiguredTaxRate(): Promise<number> {
  const setting = await prisma.appSetting.findUnique({
    where: { key: 'sampleTaxRate' },
  });
  const parsed = setting ? Number(setting.value) : env.sampleTaxRate;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : env.sampleTaxRate;
}

export async function getQueueCapacity(): Promise<number> {
  const setting = await prisma.appSetting.findUnique({
    where: { key: 'queueCapacity' },
  });
  const parsed = setting ? Number(setting.value) : env.queueCapacity;
  return Number.isInteger(parsed) && parsed > 0 ? parsed : env.queueCapacity;
}

export async function placeOrder(input: PlaceOrderInput, userId?: number) {
  if (!input.items || input.items.length === 0) {
    throw new AppError('Cart is empty. Add at least one item before ordering.', 400);
  }
  if (input.orderType === 'DINE_IN' && (!input.tableNumber || input.tableNumber < 1)) {
    throw new AppError('Please provide a valid table number (1–200) for dine-in orders.', 400);
  }

  // Merge duplicate menu item IDs cleanly
  const aggregatedQty = new Map<number, number>();
  for (const row of input.items) {
    if (!Number.isInteger(row.quantity) || row.quantity <= 0) {
      throw new AppError('Item quantity must be a positive whole number.', 400);
    }
    aggregatedQty.set(
      row.menuItemId,
      (aggregatedQty.get(row.menuItemId) ?? 0) + row.quantity,
    );
  }

  const taxRate = await getConfiguredTaxRate();
  const queueCapacity = await getQueueCapacity();

  const createdOrder = await prisma.$transaction(async (tx) => {
    // 1. Check circular queue capacity (active orders)
    const activeCount = await tx.order.count({
      where: { status: { in: ['PLACED', 'PREPARING', 'READY'] } },
    });
    if (activeCount >= queueCapacity) {
      throw new AppError(
        `Kitchen queue is currently at full capacity (${queueCapacity} active orders). Please wait briefly.`,
        409,
      );
    }

    // 2. Fetch all menu items + recipes + ingredients
    const menuIds = Array.from(aggregatedQty.keys());
    const menuRecords = await tx.menuItem.findMany({
      where: { id: { in: menuIds } },
      include: {
        ingredients: {
          include: { ingredient: true },
        },
      },
    });

    if (menuRecords.length !== menuIds.length) {
      throw new AppError('One or more selected menu items no longer exist.', 404);
    }

    // 3. Validate availability & compute total ingredient deductions
    const ingredientTotals = new Map<
      number,
      { name: string; unit: string; currentStock: number; totalNeeded: number }
    >();

    const orderLinesData: Array<{
      menuItemId: number;
      itemName: string;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
    }> = [];

    let subtotal = 0;

    for (const menuItem of menuRecords) {
      const qty = aggregatedQty.get(menuItem.id) ?? 0;
      if (!menuItem.isAvailable) {
        throw new AppError(`${menuItem.name} is currently unavailable.`, 400);
      }

      const maxPossible = computeAvailableServings(
        menuItem.isAvailable,
        menuItem.ingredients,
      );
      if (qty > maxPossible) {
        throw new AppError(
          `Only ${maxPossible} servings available for ${menuItem.name} based on live ingredient stock.`,
          400,
        );
      }

      for (const recipe of menuItem.ingredients) {
        const needed = Number((recipe.quantityRequired * qty).toFixed(3));
        const prev = ingredientTotals.get(recipe.ingredientId);
        if (prev) {
          prev.totalNeeded = Number((prev.totalNeeded + needed).toFixed(3));
        } else {
          ingredientTotals.set(recipe.ingredientId, {
            name: recipe.ingredient.name,
            unit: recipe.ingredient.unit,
            currentStock: recipe.ingredient.currentStock,
            totalNeeded: needed,
          });
        }
      }

      const lineTotal = Number((menuItem.price * qty).toFixed(2));
      subtotal = Number((subtotal + lineTotal).toFixed(2));
      orderLinesData.push({
        menuItemId: menuItem.id,
        itemName: menuItem.name,
        unitPrice: menuItem.price,
        quantity: qty,
        lineTotal,
      });
    }

    // Verify aggregate cross-item ingredient requirements
    for (const [, usage] of ingredientTotals) {
      if (usage.totalNeeded > usage.currentStock) {
        throw new AppError(
          `Insufficient ${usage.name} stock for combined items (need ${usage.totalNeeded} ${usage.unit}, available ${usage.currentStock} ${usage.unit}).`,
          400,
        );
      }
    }

    // 4. Validate optional coupon
    let discountAmount = 0;
    let appliedCouponCode: string | null = null;
    if (input.couponCode && input.couponCode.trim().length > 0) {
      const cleanCode = input.couponCode.trim().toUpperCase();
      const coupon = await tx.coupon.findUnique({ where: { code: cleanCode } });
      if (!coupon || !coupon.active) {
        throw new AppError(`Coupon code "${cleanCode}" is invalid or inactive.`, 400);
      }
      if (subtotal < coupon.minOrderAmount) {
        throw new AppError(
          `Coupon "${cleanCode}" requires a minimum order of Rs. ${coupon.minOrderAmount.toFixed(2)}.`,
          400,
        );
      }
      if (coupon.discountType === 'PERCENT') {
        discountAmount = Number(((subtotal * coupon.value) / 100).toFixed(2));
      } else {
        discountAmount = Number(Math.min(subtotal, coupon.value).toFixed(2));
      }
      appliedCouponCode = coupon.code;
    }

    const taxableAmount = Number(Math.max(0, subtotal - discountAmount).toFixed(2));
    const taxAmount = Number(((taxableAmount * taxRate) / 100).toFixed(2));
    const grandTotal = Number((taxableAmount + taxAmount).toFixed(2));

    // 5. Generate next unique monotonic token number
    const latestOrder = await tx.order.findFirst({
      orderBy: { tokenNumber: 'desc' },
      select: { tokenNumber: true },
    });
    const tokenNumber = latestOrder ? latestOrder.tokenNumber + 1 : 5001;

    // 6. Persist Order, OrderItems, Payment
    const order = await tx.order.create({
      data: {
        tokenNumber,
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone?.trim() || null,
        userId: userId ?? null,
        orderType: input.orderType,
        tableNumber: input.orderType === 'DINE_IN' ? input.tableNumber ?? null : null,
        notes: input.notes?.trim() || null,
        status: 'PLACED',
        subtotal,
        discountAmount,
        couponCode: appliedCouponCode,
        taxRate,
        taxAmount,
        grandTotal,
        stockReserved: true,
        stockReversed: false,
        paymentStatus: 'PAID',
        paymentMethod: input.paymentMethod ?? 'COUNTER_UPI',
        items: {
          create: orderLinesData,
        },
        payment: {
          create: {
            amount: grandTotal,
            method: input.paymentMethod ?? 'COUNTER_UPI',
            status: 'PAID',
            referenceCode: `CT-PAY-${tokenNumber}-${Date.now().toString().slice(-4)}`,
          },
        },
      },
      include: {
        items: true,
        payment: true,
        feedback: true,
      },
    });

    // 7. Atomically deduct ingredients & log InventoryMovement
    for (const [ingredientId, usage] of ingredientTotals) {
      const newStock = Number((usage.currentStock - usage.totalNeeded).toFixed(3));
      await tx.ingredient.update({
        where: { id: ingredientId },
        data: { currentStock: newStock },
      });
      await tx.inventoryMovement.create({
        data: {
          ingredientId,
          delta: -usage.totalNeeded,
          previousStock: usage.currentStock,
          newStock,
          reason: 'ORDER_DEDUCT',
          referenceOrderId: order.id,
          notes: `Reserved for Order #${order.tokenNumber}`,
          createdById: userId ?? null,
        },
      });
    }

    return order;
  });

  await dsaRuntime.syncFromDatabase();
  sseService.broadcast('order:created', createdOrder);
  sseService.broadcast('inventory:updated', { orderId: createdOrder.id });

  return createdOrder;
}

export async function transitionOrderStatus(
  orderId: number,
  targetStatus: OrderStatus,
  actorUserId?: number,
) {
  const updatedOrder = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        payment: true,
        feedback: true,
      },
    });

    if (!order) {
      throw new AppError('Order not found.', 404);
    }

    const currentStatus = order.status as OrderStatus;
    const allowed = ALLOWED_TRANSITIONS[currentStatus] ?? [];
    if (!allowed.includes(targetStatus)) {
      throw new AppError(
        `Invalid status transition: ${currentStatus} -> ${targetStatus}. Allowed next states: ${allowed.join(', ') || 'none'}.`,
        400,
      );
    }

    let stockReversed = order.stockReversed;
    let paymentStatus = order.paymentStatus;

    // Reverse reserved ingredients EXACTLY ONCE on eligible cancellation
    if (targetStatus === 'CANCELLED' && order.stockReserved && !order.stockReversed) {
      const deductMovements = await tx.inventoryMovement.findMany({
        where: {
          referenceOrderId: order.id,
          reason: 'ORDER_DEDUCT',
        },
      });

      for (const mv of deductMovements) {
        const restoreQty = Number(Math.abs(mv.delta).toFixed(3));
        const ingredient = await tx.ingredient.findUnique({
          where: { id: mv.ingredientId },
        });
        if (!ingredient) continue;

        const newStock = Number((ingredient.currentStock + restoreQty).toFixed(3));
        await tx.ingredient.update({
          where: { id: ingredient.id },
          data: { currentStock: newStock },
        });
        await tx.inventoryMovement.create({
          data: {
            ingredientId: ingredient.id,
            delta: restoreQty,
            previousStock: ingredient.currentStock,
            newStock,
            reason: 'CANCEL_REVERSAL',
            referenceOrderId: order.id,
            notes: `Stock reversed once upon cancellation of Order #${order.tokenNumber}`,
            createdById: actorUserId ?? null,
          },
        });
      }

      stockReversed = true;
      paymentStatus = 'REFUNDED';
      await tx.payment.updateMany({
        where: { orderId: order.id },
        data: { status: 'REFUNDED' },
      });
    }

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: targetStatus,
        stockReversed,
        paymentStatus,
        completedAt: targetStatus === 'COMPLETED' ? new Date() : order.completedAt,
      },
      include: {
        items: true,
        payment: true,
        feedback: true,
      },
    });

    return updated;
  });

  await dsaRuntime.syncFromDatabase();
  sseService.broadcast('order:updated', updatedOrder);
  if (targetStatus === 'CANCELLED') {
    sseService.broadcast('inventory:updated', { orderId: updatedOrder.id });
  }

  return updatedOrder;
}

/**
 * Processes the head of the Circular Order Queue (strict FIFO order).
 */
export async function advanceNextFifoOrder(actorUserId?: number) {
  await dsaRuntime.syncFromDatabase();
  const nextHead = dsaRuntime.pendingQueue.peek();
  if (!nextHead) {
    throw new AppError('Pending kitchen queue is empty.', 400);
  }

  const nextStatusMap: Partial<Record<OrderStatus, OrderStatus>> = {
    PLACED: 'PREPARING',
    PREPARING: 'READY',
    READY: 'COMPLETED',
  };

  const nextStatus = nextStatusMap[nextHead.status as OrderStatus];
  if (!nextStatus) {
    throw new AppError(`Order #${nextHead.tokenNumber} cannot advance from ${nextHead.status}.`, 400);
  }

  return transitionOrderStatus(nextHead.id, nextStatus, actorUserId);
}
