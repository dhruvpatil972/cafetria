import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { prisma } from '../../db/prisma';
import { dsaRuntime } from '../../dsa/dsaRuntime';
import { createApp } from '../../server';

let server: http.Server;
let baseUrl = '';

async function reqJson<T = unknown>(
  path: string,
  options: RequestInit & { token?: string } = {},
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });
  const data = (await response.json()) as T;
  return { status: response.status, data };
}

test.before(async () => {
  await dsaRuntime.syncFromDatabase();
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const address = server.address();
      if (address && typeof address !== 'string') {
        baseUrl = `http://127.0.0.1:${address.port}`;
      }
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.$disconnect();
});

test('End-to-end API flows: auth RBAC, stock deduction, cancellation reversal, and feedback guards', async () => {
  // 1. Unauthorized role checks
  const unauthAnalytics = await reqJson('/api/analytics/overview');
  assert.equal(unauthAnalytics.status, 401);

  const studentLogin = await reqJson<{ token: string; user: { role: string } }>(
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({
        email: 'student@campustable.edu',
        password: 'Campus@2026',
      }),
    },
  );
  assert.equal(studentLogin.status, 200);
  assert.equal(studentLogin.data.user.role, 'CUSTOMER');

  const studentAnalytics = await reqJson('/api/analytics/overview', {
    token: studentLogin.data.token,
  });
  assert.equal(studentAnalytics.status, 403);

  const adminLogin = await reqJson<{ token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'admin@campustable.edu',
      password: 'Campus@2026',
    }),
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;

  const kitchenLogin = await reqJson<{ token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'kitchen@campustable.edu',
      password: 'Campus@2026',
    }),
  });
  assert.equal(kitchenLogin.status, 200);
  const kitchenToken = kitchenLogin.data.token;

  // 2. Inspect Fries stock before order (menu code 1004 uses Hand-Cut Potato Fries)
  const menuRes = await reqJson<{
    items: Array<{ id: number; code: number; availableQuantity: number; price: number }>;
  }>('/api/menu');
  assert.equal(menuRes.status, 200);
  const friesItem = menuRes.data.items.find((i) => i.code === 1004)!;
  assert.ok(friesItem);
  const stockBefore = friesItem.availableQuantity;

  // 3. Reject excessive quantity beyond available stock
  const excessOrder = await reqJson<{ error: string }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      customerName: 'Test Excess',
      orderType: 'TAKEAWAY',
      items: [{ menuItemId: friesItem.id, quantity: stockBefore + 25 }],
    }),
  });
  assert.equal(excessOrder.status, 400);

  // 4. Place valid order for 2 Rosemary Fries (code 1004) -> verify stock deduction
  const order1Res = await reqJson<{
    order: { id: number; tokenNumber: number; status: string; grandTotal: number };
  }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      customerName: 'Integration Cancel Test',
      orderType: 'DINE_IN',
      tableNumber: 12,
      items: [{ menuItemId: friesItem.id, quantity: 2 }],
    }),
  });
  assert.equal(order1Res.status, 201);
  const cancelOrderId = order1Res.data.order.id;

  const menuAfterOrder = await reqJson<{
    items: Array<{ code: number; availableQuantity: number }>;
  }>('/api/menu');
  const friesAfterOrder = menuAfterOrder.data.items.find((i) => i.code === 1004)!;
  assert.equal(friesAfterOrder.availableQuantity, stockBefore - 2);

  // 5. Kitchen role cannot authorize cancellation
  const kitchenCancel = await reqJson(`/api/orders/${cancelOrderId}/status`, {
    method: 'PATCH',
    token: kitchenToken,
    body: JSON.stringify({ status: 'CANCELLED' }),
  });
  assert.equal(kitchenCancel.status, 403);

  // 6. Admin cancels order -> restores stock exactly once & blocks repeat cancellation
  const adminCancel = await reqJson(`/api/orders/${cancelOrderId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ status: 'CANCELLED' }),
  });
  assert.equal(adminCancel.status, 200);

  const secondCancel = await reqJson(`/api/orders/${cancelOrderId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ status: 'CANCELLED' }),
  });
  assert.equal(secondCancel.status, 400);

  const menuAfterCancel = await reqJson<{
    items: Array<{ code: number; availableQuantity: number }>;
  }>('/api/menu');
  const friesAfterCancel = menuAfterCancel.data.items.find((i) => i.code === 1004)!;
  assert.equal(friesAfterCancel.availableQuantity, stockBefore);

  // 7. Place a second order, reject skipping PLACED -> COMPLETED, complete via lifecycle, test duplicate feedback rejection
  const order2Res = await reqJson<{
    order: { id: number; tokenNumber: number; grandTotal: number };
  }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      customerName: 'Integration Lifecycle Test',
      orderType: 'TAKEAWAY',
      items: [{ menuItemId: friesItem.id, quantity: 1 }],
    }),
  });
  assert.equal(order2Res.status, 201);
  const lifeId = order2Res.data.order.id;
  const lifeToken = order2Res.data.order.tokenNumber;

  const invalidSkip = await reqJson(`/api/orders/${lifeId}/status`, {
    method: 'PATCH',
    token: kitchenToken,
    body: JSON.stringify({ status: 'COMPLETED' }),
  });
  assert.equal(invalidSkip.status, 400);

  assert.equal(
    (
      await reqJson(`/api/orders/${lifeId}/status`, {
        method: 'PATCH',
        token: kitchenToken,
        body: JSON.stringify({ status: 'PREPARING' }),
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await reqJson(`/api/orders/${lifeId}/status`, {
        method: 'PATCH',
        token: kitchenToken,
        body: JSON.stringify({ status: 'READY' }),
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await reqJson(`/api/orders/${lifeId}/status`, {
        method: 'PATCH',
        token: kitchenToken,
        body: JSON.stringify({ status: 'COMPLETED' }),
      })
    ).status,
    200,
  );

  // Feedback submit + duplicate rejection
  const fb1 = await reqJson('/api/feedback', {
    method: 'POST',
    body: JSON.stringify({
      tokenNumber: lifeToken,
      rating: 5,
      comment: 'Crisp rosemary fries!',
    }),
  });
  assert.equal(fb1.status, 201);

  const fbDup = await reqJson('/api/feedback', {
    method: 'POST',
    body: JSON.stringify({
      tokenNumber: lifeToken,
      rating: 4,
      comment: 'Duplicate attempt',
    }),
  });
  assert.equal(fbDup.status, 409);

  // Clean up test orders & replenish deducted 1 unit of fries so seeded baseline stays pristine
  await prisma.$transaction(async (tx) => {
    await tx.order.deleteMany({ where: { id: { in: [cancelOrderId, lifeId] } } });
    await tx.inventoryMovement.deleteMany({
      where: { notes: { contains: 'Integration' } },
    });
    const ing = await tx.ingredient.findFirst({
      where: { name: 'Hand-Cut Potato Fries' },
    });
    if (ing) {
      await tx.ingredient.update({
        where: { id: ing.id },
        data: { currentStock: ing.currentStock + 1 },
      });
    }
  });
  await dsaRuntime.syncFromDatabase();
});
