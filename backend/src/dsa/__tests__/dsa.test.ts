import assert from 'node:assert/strict';
import test from 'node:test';
import { CircularOrderQueue } from '../circularQueue';
import { SinglyLinkedHistoryList } from '../linkedList';
import {
  insertionSortRecords,
  linearSearchByCode,
  mergeSortRecords,
  type MenuStructureRecord,
} from '../algorithms';

test('CircularOrderQueue enforces fixed capacity, FIFO order, and modulo wrap-around', () => {
  const queue = new CircularOrderQueue<number>(3);
  assert.equal(queue.isEmpty(), true);
  assert.equal(queue.isFull(), false);

  assert.equal(queue.enqueue(5001), true);
  assert.equal(queue.enqueue(5002), true);
  assert.equal(queue.enqueue(5003), true);
  assert.equal(queue.isFull(), true);
  assert.equal(queue.enqueue(5004), false); // Rejects overflow

  assert.equal(queue.peek(), 5001);
  assert.equal(queue.dequeue(), 5001);
  assert.equal(queue.dequeue(), 5002);
  assert.equal(queue.isFull(), false);

  // Modulo wrap-around: rear advances from 2 -> 0 -> 1
  assert.equal(queue.enqueue(5004), true);
  assert.equal(queue.enqueue(5005), true);
  assert.deepEqual(queue.toArray(), [5003, 5004, 5005]);

  const telemetry = queue.getTelemetry();
  assert.equal(telemetry.front, 2);
  assert.equal(telemetry.rear, 1);
  assert.equal(telemetry.count, 3);
});

test('SinglyLinkedHistoryList appends in O(1), traverses in order, and clears cleanly', () => {
  const history = new SinglyLinkedHistoryList<{ token: number; total: number }>();
  assert.equal(history.isEmpty(), true);
  assert.equal(history.size(), 0);

  history.append({ token: 5001, total: 168 });
  history.append({ token: 5002, total: 94.5 });
  history.append({ token: 5003, total: 210 });

  assert.equal(history.size(), 3);
  assert.deepEqual(
    history.toArray().map((x) => x.token),
    [5001, 5002, 5003],
  );

  const found = history.find((item) => item.token === 5002);
  assert.deepEqual(found, { token: 5002, total: 94.5 });

  history.clear();
  assert.equal(history.isEmpty(), true);
  assert.equal(history.size(), 0);
  assert.equal(history.find((item) => item.token === 5002), null);
});

test('Linear search, insertion sort, and merge sort work accurately on menu records', () => {
  const records: MenuStructureRecord[] = [
    { id: 1, code: 1001, name: 'Veg Burger', category: 'Snacks', price: 80, availableQuantity: 20, soldCount: 15 },
    { id: 2, code: 1002, name: 'Paneer Wrap', category: 'Lunch', price: 110, availableQuantity: 18, soldCount: 28 },
    { id: 3, code: 1003, name: 'Herb Fries', category: 'Snacks', price: 60, availableQuantity: 30, soldCount: 40 },
    { id: 4, code: 1004, name: 'Veg Thali', category: 'Lunch', price: 150, availableQuantity: 12, soldCount: 22 },
  ];

  const hit = linearSearchByCode(records, 1003);
  assert.equal(hit.found, true);
  assert.equal(hit.index, 2);
  assert.equal(hit.comparisons, 3);

  const miss = linearSearchByCode(records, 9999);
  assert.equal(miss.found, false);
  assert.equal(miss.index, -1);
  assert.equal(miss.comparisons, 4);

  const byPriceAsc = insertionSortRecords(records, (a, b) => a.price - b.price);
  assert.deepEqual(
    byPriceAsc.sorted.map((r) => r.price),
    [60, 80, 110, 150],
  );

  const byPopularityDesc = mergeSortRecords(records, (a, b) => b.soldCount - a.soldCount);
  assert.deepEqual(
    byPopularityDesc.sorted.map((r) => r.code),
    [1003, 1002, 1004, 1001],
  );
});
