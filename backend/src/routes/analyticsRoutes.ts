import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma';
import { DSA_COMPLEXITY_DOCS, mergeSortRecords, type MenuStructureRecord } from '../dsa/algorithms';
import { dsaRuntime } from '../dsa/dsaRuntime';
import { requireAuth, requireRole } from '../middleware/auth';
import { computeAvailableServings, getLowStockReport } from '../services/inventoryService';

export const analyticsRouter = Router();

const configPatchSchema = z.object({
  brandName: z.string().trim().min(2).max(60).optional(),
  tagline: z.string().trim().min(2).max(100).optional(),
  sampleTaxRate: z.number().min(0).max(30).optional(),
});

analyticsRouter.use(requireAuth, requireRole('ADMIN', 'STAFF'));

analyticsRouter.get('/overview', async (_req, res, next) => {
  try {
    const [orders, lowStockItems, menuItems, feedbackList] = await Promise.all([
      prisma.order.findMany({
        include: {
          items: {
            include: {
              menuItem: { include: { category: true } },
            },
          },
          feedback: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      getLowStockReport(),
      prisma.menuItem.findMany({
        include: {
          category: true,
          ingredients: { include: { ingredient: true } },
        },
      }),
      prisma.feedback.findMany({ orderBy: { createdAt: 'desc' } }),
    ]);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const completedOrders = orders.filter((o) => o.status === 'COMPLETED');
    const pendingOrders = orders.filter((o) =>
      ['PLACED', 'PREPARING', 'READY'].includes(o.status),
    );
    const cancelledOrders = orders.filter((o) => o.status === 'CANCELLED');

    const todayCompleted = completedOrders.filter(
      (o) => (o.completedAt ?? o.createdAt) >= startOfToday,
    );

    const todayRevenue = Number(
      todayCompleted.reduce((sum, o) => sum + o.grandTotal, 0).toFixed(2),
    );
    const totalRevenue = Number(
      completedOrders.reduce((sum, o) => sum + o.grandTotal, 0).toFixed(2),
    );
    const totalTax = Number(
      completedOrders.reduce((sum, o) => sum + o.taxAmount, 0).toFixed(2),
    );
    const avgOrderValue =
      completedOrders.length > 0
        ? Number((totalRevenue / completedOrders.length).toFixed(2))
        : 0;

    // Daily Revenue Series (Last 7 days from actual completed orders)
    const dailySeries: Array<{ label: string; date: string; revenue: number; orders: number }> = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(startOfToday);
      d.setDate(d.getDate() - i);
      const nextDay = new Date(d);
      nextDay.setDate(nextDay.getDate() + 1);
      const matching = completedOrders.filter((o) => {
        const dt = o.completedAt ?? o.createdAt;
        return dt >= d && dt < nextDay;
      });
      dailySeries.push({
        label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        date: d.toISOString().slice(0, 10),
        revenue: Number(matching.reduce((s, o) => s + o.grandTotal, 0).toFixed(2)),
        orders: matching.length,
      });
    }

    // Weekly Revenue Series (Last 4 weeks)
    const weeklySeries: Array<{ label: string; revenue: number; orders: number }> = [];
    for (let w = 3; w >= 0; w -= 1) {
      const wEnd = new Date(startOfToday);
      wEnd.setDate(wEnd.getDate() - w * 7 + 1);
      const wStart = new Date(wEnd);
      wStart.setDate(wStart.getDate() - 7);
      const matching = completedOrders.filter((o) => {
        const dt = o.completedAt ?? o.createdAt;
        return dt >= wStart && dt < wEnd;
      });
      weeklySeries.push({
        label: w === 0 ? 'This Week' : `${w}w ago`,
        revenue: Number(matching.reduce((s, o) => s + o.grandTotal, 0).toFixed(2)),
        orders: matching.length,
      });
    }

    // Monthly Revenue Series (Last 6 months)
    const monthlySeries: Array<{ label: string; revenue: number; orders: number }> = [];
    for (let m = 5; m >= 0; m -= 1) {
      const mStart = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const mEnd = new Date(now.getFullYear(), now.getMonth() - m + 1, 1);
      const matching = completedOrders.filter((o) => {
        const dt = o.completedAt ?? o.createdAt;
        return dt >= mStart && dt < mEnd;
      });
      monthlySeries.push({
        label: mStart.toLocaleDateString('en-IN', { month: 'short' }),
        revenue: Number(matching.reduce((s, o) => s + o.grandTotal, 0).toFixed(2)),
        orders: matching.length,
      });
    }

    // Popular Items & Category Sales (strictly from completed orders)
    const itemStats = new Map<
      number,
      { name: string; category: string; sold: number; revenue: number }
    >();
    const categoryStats = new Map<string, { category: string; revenue: number; units: number }>();

    for (const order of completedOrders) {
      for (const line of order.items) {
        const catName = line.menuItem?.category?.name ?? 'Other';
        const curItem = itemStats.get(line.menuItemId) ?? {
          name: line.itemName,
          category: catName,
          sold: 0,
          revenue: 0,
        };
        curItem.sold += line.quantity;
        curItem.revenue = Number((curItem.revenue + line.lineTotal).toFixed(2));
        itemStats.set(line.menuItemId, curItem);

        const curCat = categoryStats.get(catName) ?? {
          category: catName,
          revenue: 0,
          units: 0,
        };
        curCat.revenue = Number((curCat.revenue + line.lineTotal).toFixed(2));
        curCat.units += line.quantity;
        categoryStats.set(catName, curCat);
      }
    }

    // Use genuine Merge Sort algorithm for popular items
    const structureRecords: MenuStructureRecord[] = menuItems.map((m) => ({
      id: m.id,
      code: m.code,
      name: m.name,
      category: m.category.name,
      price: m.price,
      availableQuantity: computeAvailableServings(m.isAvailable, m.ingredients),
      soldCount: itemStats.get(m.id)?.sold ?? 0,
    }));

    const popularSorted = mergeSortRecords(
      structureRecords,
      (a, b) => b.soldCount - a.soldCount,
    );

    const statusDistribution = [
      'PLACED',
      'PREPARING',
      'READY',
      'COMPLETED',
      'CANCELLED',
    ].map((status) => ({
      status,
      count: orders.filter((o) => o.status === status).length,
    }));

    const averageRating =
      feedbackList.length > 0
        ? Number(
            (
              feedbackList.reduce((sum, f) => sum + f.rating, 0) /
              feedbackList.length
            ).toFixed(2),
          )
        : 0;

    await dsaRuntime.syncFromDatabase();

    res.json({
      kpis: {
        todayRevenue,
        totalRevenue,
        totalTax,
        totalOrders: orders.length,
        pendingOrders: pendingOrders.length,
        completedOrders: completedOrders.length,
        cancelledOrders: cancelledOrders.length,
        averageOrderValue: avgOrderValue,
        lowStockCount: lowStockItems.length,
        averageRating,
        feedbackCount: feedbackList.length,
      },
      charts: {
        dailySeries,
        weeklySeries,
        monthlySeries,
        categorySales: Array.from(categoryStats.values()),
        statusDistribution,
        popularItems: popularSorted.sorted.slice(0, 6).map((r) => ({
          ...r,
          revenue: itemStats.get(r.id)?.revenue ?? 0,
        })),
      },
      dsaTelemetry: {
        circularQueue: dsaRuntime.pendingQueue.getTelemetry(16),
        linkedListHistory: dsaRuntime.completedHistory.getChainSnapshot(15),
        mergeSortComparisons: popularSorted.comparisons,
        complexityDocs: DSA_COMPLEXITY_DOCS,
      },
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.patch(
  '/config',
  requireRole('ADMIN'),
  async (req, res, next) => {
    try {
      const body = configPatchSchema.parse(req.body);
      const updates: Array<[string, string]> = [];
      if (body.brandName !== undefined) updates.push(['brandName', body.brandName]);
      if (body.tagline !== undefined) updates.push(['tagline', body.tagline]);
      if (body.sampleTaxRate !== undefined) {
        updates.push(['sampleTaxRate', String(body.sampleTaxRate)]);
      }

      for (const [key, value] of updates) {
        await prisma.appSetting.upsert({
          where: { key },
          update: { value },
          create: { key, value },
        });
      }

      const all = await prisma.appSetting.findMany();
      res.json({
        settings: Object.fromEntries(all.map((s) => [s.key, s.value])),
      });
    } catch (err) {
      next(err);
    }
  },
);
