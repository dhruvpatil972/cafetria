export type UserRole = 'ADMIN' | 'STAFF' | 'KITCHEN' | 'CUSTOMER';

export type OrderStatus =
  | 'PLACED'
  | 'PREPARING'
  | 'READY'
  | 'COMPLETED'
  | 'CANCELLED';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  active?: boolean;
  createdAt?: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
  imageUrl: string;
}

export interface MenuRecipeLink {
  ingredientId: number;
  ingredientName: string;
  unit: string;
  quantityRequired: number;
  currentStock: number;
}

export interface MenuItem {
  id: number;
  code: number;
  name: string;
  slug: string;
  description: string;
  price: number;
  categoryId: number;
  category: Category;
  imageUrl: string;
  isAvailable: boolean;
  isOrderable: boolean;
  isSpecial: boolean;
  prepTimeMinutes: number;
  availableQuantity: number;
  soldCount: number;
  recipes: MenuRecipeLink[];
}

export interface OrderItemLine {
  id: number;
  menuItemId: number;
  itemName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface FeedbackRecord {
  id: number;
  orderId: number;
  customerName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  order?: {
    tokenNumber: number;
    orderType: string;
    grandTotal: number;
    createdAt: string;
  };
}

export interface Order {
  id: number;
  tokenNumber: number;
  customerName: string;
  customerPhone: string | null;
  orderType: 'DINE_IN' | 'TAKEAWAY';
  tableNumber: number | null;
  notes: string | null;
  status: OrderStatus;
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  stockReserved: boolean;
  stockReversed: boolean;
  paymentStatus: string;
  paymentMethod: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  items: OrderItemLine[];
  payment?: {
    referenceCode: string;
    method: string;
    status: string;
    amount: number;
  } | null;
  feedback?: FeedbackRecord | null;
}

export interface Ingredient {
  id: number;
  name: string;
  unit: string;
  currentStock: number;
  minStockLevel: number;
  costPerUnit: number;
  updatedAt: string;
  isLowStock: boolean;
  isOutOfStock: boolean;
  usedInItems: Array<{
    menuItemId: number;
    name: string;
    quantityRequired: number;
  }>;
}

export interface InventoryMovement {
  id: number;
  ingredientId: number;
  delta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  notes: string | null;
  createdAt: string;
  ingredient: { name: string; unit: string };
  createdBy: { name: string; role: string } | null;
  referenceOrder: { tokenNumber: number } | null;
}

export interface PublicConfig {
  brandName: string;
  tagline: string;
  sampleTaxRate: number;
  taxDisclaimer: string;
  queueCapacity: number;
}
