/**
 * CircularOrderQueue<T>
 *
 * Fixed-capacity FIFO circular ring buffer implemented explicitly with
 * `front`, `rear`, and `count` pointers — mirroring `OrderQueue` in
 * `legacy-c-prototype/cafeteria_management.c`.
 *
 * Unlike Array.prototype.shift() which incurs O(n) re-indexing overhead,
 * modular wrap-around (`(index + 1) % capacity`) guarantees O(1) enqueue
 * and dequeue time complexity with O(capacity) fixed space.
 */
export interface CircularQueueSlot<T> {
  slotIndex: number;
  occupied: boolean;
  isFront: boolean;
  isRear: boolean;
  item: T | null;
}

export class CircularOrderQueue<T> {
  private readonly buffer: Array<T | null>;
  private front = 0;
  private rear = -1;
  private count = 0;
  private readonly capacity: number;

  constructor(capacity = 50) {
    if (!Number.isInteger(capacity) || capacity <= 0) {
      throw new Error('CircularOrderQueue capacity must be a positive integer');
    }
    this.capacity = capacity;
    this.buffer = new Array<T | null>(capacity).fill(null);
  }

  /** Time complexity: O(1) */
  isEmpty(): boolean {
    return this.count === 0;
  }

  /** Time complexity: O(1) */
  isFull(): boolean {
    return this.count === this.capacity;
  }

  /** Time complexity: O(1) */
  size(): number {
    return this.count;
  }

  /** Time complexity: O(1) */
  getCapacity(): number {
    return this.capacity;
  }

  /** Time complexity: O(1) */
  peek(): T | null {
    if (this.isEmpty()) {
      return null;
    }
    return this.buffer[this.front];
  }

  /**
   * Inserts an element at `(rear + 1) % capacity`.
   * Returns false when the ring buffer is full (prevents overflow).
   * Time complexity: O(1)
   */
  enqueue(item: T): boolean {
    if (this.isFull()) {
      return false;
    }
    this.rear = (this.rear + 1) % this.capacity;
    this.buffer[this.rear] = item;
    this.count += 1;
    return true;
  }

  /**
   * Removes and returns the oldest element from `front`, wrapping `front` modulo capacity.
   * Time complexity: O(1)
   */
  dequeue(): T | null {
    if (this.isEmpty()) {
      return null;
    }
    const item = this.buffer[this.front];
    this.buffer[this.front] = null;
    this.front = (this.front + 1) % this.capacity;
    this.count -= 1;
    if (this.count === 0) {
      this.front = 0;
      this.rear = -1;
    }
    return item;
  }

  /**
   * Removes a matching item anywhere in the active ring (for administrative cancellation
   * or early direct status updates) while preserving exact FIFO ordering of remaining items.
   * Time complexity: O(n) where n = count
   */
  removeWhere(predicate: (item: T) => boolean): boolean {
    if (this.isEmpty()) {
      return false;
    }
    const ordered = this.toArray();
    const nextItems = ordered.filter((item) => !predicate(item));
    if (nextItems.length === ordered.length) {
      return false;
    }
    this.clear();
    for (const item of nextItems) {
      this.enqueue(item);
    }
    return true;
  }

  /**
   * Returns elements in FIFO dispatch order without modifying queue pointers.
   * Time complexity: O(n)
   */
  toArray(): T[] {
    const result: T[] = [];
    for (let i = 0; i < this.count; i += 1) {
      const idx = (this.front + i) % this.capacity;
      const item = this.buffer[idx];
      if (item !== null) {
        result.push(item);
      }
    }
    return result;
  }

  /** Time complexity: O(capacity) */
  clear(): void {
    this.buffer.fill(null);
    this.front = 0;
    this.rear = -1;
    this.count = 0;
  }

  /**
   * Exposes raw ring-buffer state (`front`, `rear`, slots) for faculty inspection & telemetry.
   */
  getTelemetry(previewSlots = 16): {
    front: number;
    rear: number;
    count: number;
    capacity: number;
    isEmpty: boolean;
    isFull: boolean;
    slots: CircularQueueSlot<T>[];
    fifoOrder: T[];
  } {
    const slotCount = Math.min(this.capacity, previewSlots);
    const slots: CircularQueueSlot<T>[] = [];
    for (let i = 0; i < slotCount; i += 1) {
      slots.push({
        slotIndex: i,
        occupied: this.buffer[i] !== null,
        isFront: !this.isEmpty() && this.front === i,
        isRear: !this.isEmpty() && this.rear === i,
        item: this.buffer[i],
      });
    }
    return {
      front: this.front,
      rear: this.rear,
      count: this.count,
      capacity: this.capacity,
      isEmpty: this.isEmpty(),
      isFull: this.isFull(),
      slots,
      fifoOrder: this.toArray(),
    };
  }
}
