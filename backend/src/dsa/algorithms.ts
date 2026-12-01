/**
 * In-Memory DSA Algorithms Module
 *
 * Genuine explicit implementations for:
 *  1. Structure Array container (`MenuRecord[]`)
 *  2. Linear Search with visited index & comparison telemetry — O(M)
 *  3. Insertion Sort by price ascending/descending — O(M^2) worst, O(M) nearly-sorted
 *  4. Merge Sort by popularity / price — O(M log M) deterministic
 */

export interface MenuStructureRecord {
  id: number;
  code: number;
  name: string;
  category: string;
  price: number;
  availableQuantity: number;
  soldCount: number;
}

export interface SearchResult<T> {
  found: boolean;
  index: number;
  comparisons: number;
  visitedIndices: number[];
  item: T | null;
}

/**
 * Linear Search over a fixed array of MenuStructureRecord.
 * Matches SRS Section 6.4 (`findMenuIndexById`).
 * Time Complexity: O(M) worst case, O(1) best case.
 */
export function linearSearchByCode(
  records: ReadonlyArray<MenuStructureRecord>,
  targetCode: number,
): SearchResult<MenuStructureRecord> {
  const visitedIndices: number[] = [];
  let comparisons = 0;

  for (let i = 0; i < records.length; i += 1) {
    visitedIndices.push(i);
    comparisons += 1;
    if (records[i].code === targetCode) {
      return {
        found: true,
        index: i,
        comparisons,
        visitedIndices,
        item: records[i],
      };
    }
  }

  return {
    found: false,
    index: -1,
    comparisons,
    visitedIndices,
    item: null,
  };
}

/**
 * Insertion Sort implementation (pure, returns sorted copy + swap/comparison metrics).
 * Suitable for small menu arrays (<= 100 items) with low constant overhead.
 * Time Complexity: Best O(M), Average/Worst O(M^2). Space: O(M) copy.
 */
export function insertionSortRecords<T>(
  records: ReadonlyArray<T>,
  compare: (a: T, b: T) => number,
): { sorted: T[]; comparisons: number; shifts: number } {
  const arr = [...records];
  let comparisons = 0;
  let shifts = 0;

  for (let i = 1; i < arr.length; i += 1) {
    const key = arr[i];
    let j = i - 1;

    while (j >= 0) {
      comparisons += 1;
      if (compare(arr[j], key) > 0) {
        arr[j + 1] = arr[j];
        shifts += 1;
        j -= 1;
      } else {
        break;
      }
    }
    arr[j + 1] = key;
  }

  return { sorted: arr, comparisons, shifts };
}

/**
 * Deterministic Merge Sort implementation (divide & conquer).
 * Time Complexity: O(M log M) worst, average, and best case. Space: O(M).
 */
export function mergeSortRecords<T>(
  records: ReadonlyArray<T>,
  compare: (a: T, b: T) => number,
): { sorted: T[]; comparisons: number } {
  let comparisons = 0;

  function merge(left: T[], right: T[]): T[] {
    const merged: T[] = [];
    let i = 0;
    let j = 0;

    while (i < left.length && j < right.length) {
      comparisons += 1;
      if (compare(left[i], right[j]) <= 0) {
        merged.push(left[i]);
        i += 1;
      } else {
        merged.push(right[j]);
        j += 1;
      }
    }

    while (i < left.length) {
      merged.push(left[i]);
      i += 1;
    }
    while (j < right.length) {
      merged.push(right[j]);
      j += 1;
    }
    return merged;
  }

  function sort(slice: T[]): T[] {
    if (slice.length <= 1) {
      return slice;
    }
    const mid = Math.floor(slice.length / 2);
    const left = sort(slice.slice(0, mid));
    const right = sort(slice.slice(mid));
    return merge(left, right);
  }

  const sorted = sort([...records]);
  return { sorted, comparisons };
}

export const DSA_COMPLEXITY_DOCS = [
  {
    name: 'Array of Structures (Menu & Inventory)',
    module: 'algorithms.ts / MenuStructureRecord[]',
    purpose: 'Stores cafeteria menu records sequentially for rapid price/popularity reporting.',
    operations: 'Display O(M), Linear Search O(M), Insertion Sort O(M²), Merge Sort O(M log M)',
    spaceComplexity: 'O(M)',
  },
  {
    name: 'Circular Queue (FIFO Pending Orders)',
    module: 'circularQueue.ts / CircularOrderQueue<T>',
    purpose: 'Buffers incoming kitchen orders with wrap-around modulo arithmetic without element shifting.',
    operations: 'enqueue O(1), dequeue O(1), peek O(1), isEmpty/isFull O(1)',
    spaceComplexity: 'O(C) fixed capacity ring buffer (C = 50)',
  },
  {
    name: 'Singly Linked List (Completed Order History)',
    module: 'linkedList.ts / SinglyLinkedHistoryList<T>',
    purpose: 'Grows dynamically as kitchen completes orders during service using head & tail pointers.',
    operations: 'append O(1) via tail pointer, search/display O(H), clear O(H)',
    spaceComplexity: 'O(H) dynamic nodes',
  },
] as const;
