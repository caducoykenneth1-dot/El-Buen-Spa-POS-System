// Inventory types matching backend Prisma models

export type ProductCategory = 'CONSUMABLE' | 'RETAIL' | 'SUPPLIES' | 'EQUIPMENT' | 'OTHER';
export type ProductUnit = 'PCS' | 'ML' | 'L' | 'G' | 'KG' | 'M' | 'CM' | 'BOX' | 'PACK' | 'SET' | 'BTL' | 'JAR' | 'TUBE' | 'CAN' | 'ROLL';
export type StockStatus = 'OK' | 'LOW' | 'OUT';
export type StockMovementType = 'RECEIVE' | 'SALE' | 'CONSUME' | 'ADJUST_IN' | 'ADJUST_OUT' | 'TRANSFER_IN' | 'TRANSFER_OUT' | 'RETURN' | 'WRITE_OFF';
export type ExpenseCategory = 'OILS_CONSUMABLES' | 'LINENS_TOWELS_ROOM' | 'CLEANING_LAUNDRY' | 'UTILITIES_RENT' | 'OTHER';
export type PaymentMethod = 'CASH' | 'CARD' | 'GCASH' | 'PAYMAYA' | 'BANK_TRANSFER' | 'OTHER';

export interface Product {
  id: string;
  sku: string;
  name: string;
  description?: string;
  category: ProductCategory;
  unit: ProductUnit;
  costPrice: number; // in centavos
  salePrice: number; // in centavos
  taxRate: number; // percentage
  trackStock: boolean;
  minLevel: number;
  maxLevel: number;
  barcode?: string;
  imageUrl?: string;
  isActive: boolean;
  branchId: string;
  createdAt: string;
  updatedAt: string;
  stockLevel?: StockLevel;
}

export interface StockLevel {
  id: string;
  productId: string;
  branchId: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lastUpdated: string;
  product?: Product;
}

export interface StockMovement {
  id: string;
  type: StockMovementType;
  productId: string;
  branchId: string;
  quantity: number;
  unitCost?: number; // in centavos
  reference?: string;
  notes?: string;
  staffId: string;
  fromBranchId?: string;
  toBranchId?: string;
  createdAt: string;
  product?: Product;
  staff?: {
    id: string;
    fullName: string;
    employeeCode: string;
  };
  fromBranch?: {
    id: string;
    name: string;
  };
  toBranch?: {
    id: string;
    name: string;
  };
}

export interface StockMovementFilters {
  dateFrom?: string;
  dateTo?: string;
  type?: StockMovementType;
  productId?: string;
  staffId?: string;
  branchId?: string;
  page?: number;
  limit?: number;
}

export interface ServiceConsumable {
  id: string;
  serviceId: string;
  productId: string;
  quantity: number;
  unit: ProductUnit;
  service?: {
    id: string;
    name: string;
    category: string;
  };
  product?: Product;
}

export interface Expense {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  supplier?: string;
  quantity: number;
  totalAmount: number; // in centavos
  paymentMethod: PaymentMethod;
  notes?: string;
  branchId: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: {
    id: string;
    fullName: string;
  };
}

export interface ExpenseFilters {
  dateFrom?: string;
  dateTo?: string;
  category?: ExpenseCategory;
  branchId?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ProductFormData {
  sku?: string;
  name: string;
  description?: string;
  category: ProductCategory;
  unit: ProductUnit;
  costPrice: number;
  salePrice: number;
  taxRate: number;
  trackStock: boolean;
  minLevel: number;
  maxLevel: number;
  barcode?: string;
  imageUrl?: string;
  isActive: boolean;
}

export interface StockMovementFormData {
  type: StockMovementType;
  productId: string;
  quantity: number;
  unitCost?: number;
  reference?: string;
  notes?: string;
  fromBranchId?: string;
  toBranchId?: string;
}

export interface ExpenseFormData {
  date: string;
  category: ExpenseCategory;
  description: string;
  supplier?: string;
  quantity: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  notes?: string;
}

export interface ReceiveStockItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitCost: number;
}

export interface ReceiveStockSession {
  items: ReceiveStockItem[];
  reference?: string;
  notes?: string;
  supplier?: string;
}

export const CATEGORIES: { value: ProductCategory; label: string }[] = [
  { value: 'CONSUMABLE', label: 'Consumable' },
  { value: 'RETAIL', label: 'Retail' },
  { value: 'SUPPLIES', label: 'Supplies' },
  { value: 'EQUIPMENT', label: 'Equipment' },
  { value: 'OTHER', label: 'Other' },
];

export const UNITS: { value: ProductUnit; label: string }[] = [
  { value: 'PCS', label: 'Pieces' },
  { value: 'ML', label: 'Milliliters (ml)' },
  { value: 'L', label: 'Liters (L)' },
  { value: 'G', label: 'Grams (g)' },
  { value: 'KG', label: 'Kilograms (kg)' },
  { value: 'M', label: 'Meters (m)' },
  { value: 'CM', label: 'Centimeters (cm)' },
  { value: 'BOX', label: 'Box' },
  { value: 'PACK', label: 'Pack' },
  { value: 'SET', label: 'Set' },
  { value: 'BTL', label: 'Bottle' },
  { value: 'JAR', label: 'Jar' },
  { value: 'TUBE', label: 'Tube' },
  { value: 'CAN', label: 'Can' },
  { value: 'ROLL', label: 'Roll' },
];

export const STOCK_MOVEMENT_TYPES: { value: StockMovementType; label: string; description: string }[] = [
  { value: 'RECEIVE', label: 'Receive Stock', description: 'New stock received from supplier' },
  { value: 'SALE', label: 'Sale', description: 'Product sold to customer' },
  { value: 'CONSUME', label: 'Consume', description: 'Used during service' },
  { value: 'ADJUST_IN', label: 'Adjustment (+)', description: 'Positive inventory adjustment' },
  { value: 'ADJUST_OUT', label: 'Adjustment (-)', description: 'Negative inventory adjustment' },
  { value: 'TRANSFER_IN', label: 'Transfer In', description: 'Stock transferred from another branch' },
  { value: 'TRANSFER_OUT', label: 'Transfer Out', description: 'Stock transferred to another branch' },
  { value: 'RETURN', label: 'Return', description: 'Customer return / supplier return' },
  { value: 'WRITE_OFF', label: 'Write Off', description: 'Damaged, expired, or lost stock' },
];

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'OILS_CONSUMABLES', label: 'Massage Oils / Alcohol / Consumables' },
  { value: 'LINENS_TOWELS_ROOM', label: 'Bed Linens / Towels / Room Supplies' },
  { value: 'CLEANING_LAUNDRY', label: 'Cleaning / Laundry / Disinfectants' },
  { value: 'UTILITIES_RENT', label: 'Utilities / Rent' },
  { value: 'OTHER', label: 'Others / Special' },
];

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'CARD', label: 'Card' },
  { value: 'GCASH', label: 'GCash' },
  { value: 'PAYMAYA', label: 'PayMaya' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'OTHER', label: 'Other' },
];

export const STOCK_STATUS_COLORS: Record<StockStatus, { badge: string; dot: string; text: string }> = {
  OK: { badge: 'success', dot: 'bg-green-500', text: 'text-green-600' },
  LOW: { badge: 'warning', dot: 'bg-yellow-500', text: 'text-yellow-600' },
  OUT: { badge: 'danger', dot: 'bg-red-500', text: 'text-red-600' },
};

export function getStockStatus(quantity: number, minLevel: number): StockStatus {
  if (quantity <= 0) return 'OUT';
  if (quantity <= minLevel) return 'LOW';
  return 'OK';
}

export function formatCurrency(amount: number): string {
  return `₱${(amount / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatQuantity(quantity: number, unit: ProductUnit): string {
  const unitLabels: Record<ProductUnit, string> = {
    PCS: 'pcs',
    ML: 'ml',
    L: 'L',
    G: 'g',
    KG: 'kg',
    M: 'm',
    CM: 'cm',
    BOX: 'box',
    PACK: 'pack',
    SET: 'set',
    BTL: 'btl',
    JAR: 'jar',
    TUBE: 'tube',
    CAN: 'can',
    ROLL: 'roll',
  };
  return `${quantity} ${unitLabels[unit]}`;
}