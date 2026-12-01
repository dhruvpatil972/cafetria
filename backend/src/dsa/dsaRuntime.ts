import { env } from '../config/env';
import { prisma } from '../db/prisma';
import { CircularOrderQueue } from './circularQueue';
import { SinglyLinkedHistoryList } from './linkedList';

export interface QueuedOrderSnapshot {
  id: number;
  tokenNumber: number;
  customerName: string;
  orderType: string;
  tableNumber: number | null;
  status: string;
  itemCount: number;
  grandTotal: number;
  createdAt: string;
}

export interface CompletedHistorySnapshot {
  id: number;
  tokenNumber: number;
  customerName: string;
  orderType: string;
  grandTotal: number;
  rating: number | null;
  completedAt: string;
}

/**
 * Live DSA Runtime Bridge
 *
 * Maintains synchronized in-memory CircularOrderQueue (pending FIFO orders)
 * and SinglyLinkedHistoryList (completed orders) hydrated from Prisma SQLite.
 * The SQLite database remains the durable ACID source of truth across restarts.
 */
class DsaRuntimeState {
  public readonly pendingQueue = new CircularOrderQueue<QueuedOrderSnapshot>(
    env.queueCapacity,
  );
  public readonly completedHistory =
    new SinglyLinkedHistoryList<CompletedHistorySnapshot>();

  async syncFromDatabase(): Promise<void> {
    const pendingOrders = await prisma.order.findMany({
      where: {
        status: { in: ['PLACED', 'PREPARING', 'READY'] },
      },
      include: { items: true },
      orderBy: { tokenNumber: 'asc' },
    });

    this.pendingQueue.clear();
    for (const order of pendingOrders) {
      this.pendingQueue.enqueue({
        id: order.id,
        tokenNumber: order.tokenNumber,
        customerName: order.customerName,
        orderType: order.orderType,
        tableNumber: order.tableNumber,
        status: order.status,
        itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
        grandTotal: order.grandTotal,
        createdAt: order.createdAt.toISOString(),
      });
    }

    const completedOrders = await prisma.order.findMany({
      where: { status: 'COMPLETED' },
      include: { feedback: true },
      orderBy: [{ completedAt: 'asc' }, { tokenNumber: 'asc' }],
    });

    this.completedHistory.clear();
    for (const order of completedOrders) {
      this.completedHistory.append({
        id: order.id,
        tokenNumber: order.tokenNumber,
        customerName: order.customerName,
        orderType: order.orderType,
        grandTotal: order.grandTotal,
        rating: order.feedback?.rating ?? null,
        completedAt: (order.completedAt ?? order.updatedAt).toISOString(),
      });
    }
  }
}

export const dsaRuntime = new DsaRuntimeState();
