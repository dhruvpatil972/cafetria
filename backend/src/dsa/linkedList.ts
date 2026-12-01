/**
 * SinglyLinkedHistoryList<T>
 *
 * Dynamic singly linked list with `head` and `tail` pointers, matching `HistoryNode`
 * in `legacy-c-prototype/cafeteria_management.c`.
 *
 * Appending newly completed orders runs in O(1) time via the `tail` pointer,
 * and full history traversal visits each of the H completed nodes once in O(H) time.
 */
export class HistoryListNode<T> {
  public data: T;
  public next: HistoryListNode<T> | null = null;

  constructor(data: T) {
    this.data = data;
  }
}

export class SinglyLinkedHistoryList<T> {
  private head: HistoryListNode<T> | null = null;
  private tail: HistoryListNode<T> | null = null;
  private length = 0;

  /** Time complexity: O(1) */
  size(): number {
    return this.length;
  }

  /** Time complexity: O(1) */
  isEmpty(): boolean {
    return this.head === null;
  }

  /**
   * Attaches a new node at the tail pointer.
   * Time complexity: O(1)
   */
  append(data: T): HistoryListNode<T> {
    const newNode = new HistoryListNode<T>(data);
    if (this.head === null || this.tail === null) {
      this.head = newNode;
      this.tail = newNode;
    } else {
      this.tail.next = newNode;
      this.tail = newNode;
    }
    this.length += 1;
    return newNode;
  }

  /**
   * Traverses the linked list linearly to locate the first matching record.
   * Time complexity: O(H)
   */
  find(predicate: (item: T) => boolean): T | null {
    let current = this.head;
    while (current !== null) {
      if (predicate(current.data)) {
        return current.data;
      }
      current = current.next;
    }
    return null;
  }

  /**
   * Collects all records in head-to-tail chronological completion order.
   * Time complexity: O(H)
   */
  toArray(): T[] {
    const items: T[] = [];
    let current = this.head;
    while (current !== null) {
      items.push(current.data);
      current = current.next;
    }
    return items;
  }

  /**
   * Releases all node references so GC / runtime can reclaim memory cleanly.
   * Time complexity: O(H)
   */
  clear(): void {
    let current = this.head;
    while (current !== null) {
      const next = current.next;
      current.next = null;
      current = next;
    }
    this.head = null;
    this.tail = null;
    this.length = 0;
  }

  /**
   * Returns node chain representation for DSA inspection view.
   */
  getChainSnapshot(maxNodes = 25): {
    size: number;
    hasHead: boolean;
    hasTail: boolean;
    nodes: Array<{ position: number; data: T; hasNext: boolean }>;
  } {
    const nodes: Array<{ position: number; data: T; hasNext: boolean }> = [];
    let current = this.head;
    let position = 0;
    while (current !== null && position < maxNodes) {
      nodes.push({
        position,
        data: current.data,
        hasNext: current.next !== null,
      });
      current = current.next;
      position += 1;
    }
    return {
      size: this.length,
      hasHead: this.head !== null,
      hasTail: this.tail !== null,
      nodes,
    };
  }
}
