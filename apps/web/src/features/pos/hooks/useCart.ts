import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Local type definitions to avoid circular dependencies
interface ServiceVariant {
  id: string;
  name: string;
  durationMin: number;
  price: number;
  serviceId: string;
}

interface ProductVariant {
  id: string;
  name: string;
  price: number;
  stockQuantity: number;
  productId: string;
}

interface Service {
  id: string;
  name: string;
  category: string;
  durationMin: number;
  basePrice: number;
  taxRate: number;
  variants: ServiceVariant[];
  isActive: boolean;
}

interface Product {
  id: string;
  name: string;
  category: string;
  basePrice: number;
  taxRate: number;
  stockQuantity?: number;
  minStockLevel?: number;
  trackStock?: boolean;
  variants: ProductVariant[];
  isActive: boolean;
  isRetail: boolean;
}

// ============================================
// Cart Types
// ============================================

export type CartItemType = 'SERVICE' | 'PRODUCT' | 'PACKAGE_SESSION' | 'ADD_ON';

export interface CartItem {
  id: string; // Unique cart item ID (not the service/product ID)
  type: CartItemType;
  // Source reference
  sourceId: string; // Service ID, Product ID, or Package Definition ID
  // Display info
  name: string;
  category: string;
  // Pricing
  unitPrice: number; // In centavos (PHP)
  catalogPrice?: number;
  taxRate: number; // e.g., 0.12 for 12%
  // Quantity
  quantity: number;
  // Discounts
  discountType: 'fixed' | 'percent';
  discountValue: number; // In centavos for fixed, 0-100 for percent
  // Service-specific
  durationMin?: number;
  variantId?: string;
  variant?: ServiceVariant;
  variants?: ServiceVariant[];
  // Product-specific
  stockQuantity?: number;
  productVariants?: ProductVariant[];
  selectedProductVariantId?: string;
  // Package session specific
  packageDefId?: string;
  sessionsRemaining?: number;
  // Notes
  notes?: string;
}

export interface CartTotals {
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number; // Excludes tipAmount, which is tracked separately.
  itemCount: number;
}

export interface CartState {
  items: CartItem[];
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  appointmentId?: string;
  tipAmount: number;
  notes?: string;

  // Actions
  addService: (service: Service, variantId?: string) => void;
  addProduct: (product: Product, variantId?: string) => void;
  addPackageSession: (packageDef: any, clientPackage: any) => void;
  addAddOn: (name: string, price: number, durationMin: number) => void;
  removeItem: (cartItemId: string) => void;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  updateDiscount: (cartItemId: string, discountType: 'fixed' | 'percent', discountValue: number) => void;
  updateVariant: (cartItemId: string, variantId: string) => void;
  updateNotes: (cartItemId: string, notes: string) => void;
  setClient: (client: { id: string; name: string; phone?: string } | null) => void;
  setAppointment: (appointmentId: string | undefined) => void;
  setTipAmount: (amount: number) => void;
  setNotes: (notes: string) => void;
  clearCart: () => void;
  loadFromAppointment: (appointment: any) => void;

  // Computed
  getTotals: () => CartTotals;
  getItemCount: () => number;
}

// Helper to generate unique cart item IDs
let cartItemCounter = 0;
const generateCartItemId = () => `cart-${Date.now()}-${cartItemCounter++}`;

// Calculate discount amount for a cart item
function calculateDiscount(item: CartItem): number {
  const basePrice = item.unitPrice * item.quantity;

  if (item.discountType === 'fixed') {
    return Math.min(item.discountValue, basePrice);
  } else if (item.discountType === 'percent') {
    return Math.round(basePrice * (item.discountValue / 100));
  }

  return 0;
}

// Calculate tax amount for a cart item
function calculateTax(item: CartItem): number {
  const basePrice = item.unitPrice * item.quantity;
  const discount = calculateDiscount(item);
  const discountedPrice = basePrice - discount;
  return Math.round(discountedPrice * item.taxRate);
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      clientId: undefined,
      clientName: undefined,
      clientPhone: undefined,
      appointmentId: undefined,
      tipAmount: 0,
      notes: undefined,

      // Add service to cart
      addService: (service: Service, variantId?: string) => {
        const variant = variantId ? service.variants?.find(v => v.id === variantId) : undefined;
        const price = variant?.price ?? service.basePrice;
        const duration = variant?.durationMin ?? service.durationMin;

        set((state) => {
          // Check if same service + variant already exists
          const existingIndex = state.items.findIndex(
            item => item.type === 'SERVICE' && item.sourceId === service.id && item.variantId === variantId
          );

          if (existingIndex >= 0) {
            const newItems = [...state.items];
            newItems[existingIndex] = {
              ...newItems[existingIndex],
              quantity: newItems[existingIndex].quantity + 1,
            };
            return { items: newItems };
          }

          return {
            items: [
              ...state.items,
              {
                id: generateCartItemId(),
                type: 'SERVICE',
                sourceId: service.id,
                name: service.name,
                category: service.category,
                unitPrice: price,
                catalogPrice: price,
                taxRate: service.taxRate ?? 0.12,
                quantity: 1,
                discountType: 'fixed',
                discountValue: 0,
                durationMin: duration,
                variantId: variantId,
                variant: variant,
                variants: service.variants,
              },
            ],
          };
        });
      },

      // Add product to cart
      addProduct: (product: Product, variantId?: string) => {
        const variant = variantId ? product.variants?.find(v => v.id === variantId) : undefined;
        const price = variant?.price ?? product.basePrice;
        const stock = product.trackStock === false
          ? undefined
          : variant?.stockQuantity ?? product.stockQuantity;
        if (stock !== undefined && stock <= 0) return;

        set((state) => {
          // Check if same product + variant already exists
          const existingIndex = state.items.findIndex(
            item => item.type === 'PRODUCT' && item.sourceId === product.id && item.selectedProductVariantId === variantId
          );

          if (existingIndex >= 0) {
            const newItems = [...state.items];
            const newQuantity = newItems[existingIndex].quantity + 1;
            // Check stock
            if (stock !== undefined && newQuantity > stock) {
              // Could show a toast here, but for now just cap at stock
              newItems[existingIndex].quantity = stock;
            } else {
              newItems[existingIndex].quantity = newQuantity;
            }
            return { items: newItems };
          }

          return {
            items: [
              ...state.items,
              {
                id: generateCartItemId(),
                type: 'PRODUCT',
                sourceId: product.id,
                name: product.name,
                category: product.category,
                unitPrice: price,
                catalogPrice: price,
                taxRate: product.taxRate ?? 0.12,
                quantity: 1,
                discountType: 'fixed',
                discountValue: 0,
                stockQuantity: stock,
                productVariants: product.variants,
                selectedProductVariantId: variantId,
              },
            ],
          };
        });
      },

      // Add package session to cart
      addPackageSession: (packageDef: any, clientPackage: any) => {
        set((state) => {
          // Check if same package already in cart
          const existingIndex = state.items.findIndex(
            item => item.type === 'PACKAGE_SESSION' && item.packageDefId === packageDef.id
          );

          if (existingIndex >= 0) {
            const newItems = [...state.items];
            if (newItems[existingIndex].quantity < clientPackage.sessionsRemaining) {
              newItems[existingIndex].quantity += 1;
            }
            return { items: newItems };
          }

          return {
            items: [
              ...state.items,
              {
                id: generateCartItemId(),
                type: 'PACKAGE_SESSION',
                sourceId: clientPackage.id,
                name: `${packageDef.name} (Session)`,
                category: 'Package',
                unitPrice: 0, // Package sessions are prepaid
                catalogPrice: 0,
                taxRate: 0,
                quantity: 1,
                discountType: 'fixed',
                discountValue: 0,
                packageDefId: packageDef.id,
                sessionsRemaining: clientPackage.sessionsRemaining,
              },
            ],
          };
        });
      },

      // Add add-on (e.g., 30-min extension)
      addAddOn: (name: string, price: number, durationMin: number) => {
        set((state) => {
          const existingIndex = state.items.findIndex(
            item => item.type === 'ADD_ON' && item.name === name
          );

          if (existingIndex >= 0) {
            const newItems = [...state.items];
            newItems[existingIndex].quantity += 1;
            return { items: newItems };
          }

          return {
            items: [
              ...state.items,
              {
                id: generateCartItemId(),
                type: 'ADD_ON',
                sourceId: `addon-${name}`,
                name,
                category: 'Add-on',
                unitPrice: price,
                catalogPrice: price,
                taxRate: 0.12,
                quantity: 1,
                discountType: 'fixed',
                discountValue: 0,
                durationMin,
              },
            ],
          };
        });
      },

      // Remove item from cart
      removeItem: (cartItemId: string) => {
        set((state) => ({
          items: state.items.filter(item => item.id !== cartItemId),
        }));
      },

      // Update quantity
      updateQuantity: (cartItemId: string, quantity: number) => {
        if (quantity <= 0) {
          get().removeItem(cartItemId);
          return;
        }

        const currentItem = get().items.find(item => item.id === cartItemId);
        if (
          (currentItem?.type === 'PRODUCT' && currentItem.stockQuantity !== undefined && currentItem.stockQuantity <= 0) ||
          (currentItem?.type === 'PACKAGE_SESSION' && currentItem.sessionsRemaining !== undefined && currentItem.sessionsRemaining <= 0)
        ) {
          get().removeItem(cartItemId);
          return;
        }

        set((state) => ({
          items: state.items.map(item => {
            if (item.id !== cartItemId) return item;

            // Check stock for products
            if (item.type === 'PRODUCT' && item.stockQuantity !== undefined && quantity > item.stockQuantity) {
              return { ...item, quantity: item.stockQuantity };
            }

            // Check sessions remaining for package sessions
            if (item.type === 'PACKAGE_SESSION' && item.sessionsRemaining !== undefined && quantity > item.sessionsRemaining) {
              return { ...item, quantity: item.sessionsRemaining };
            }

            return { ...item, quantity };
          }),
        }));
      },

      // Update discount
      updateDiscount: (cartItemId: string, discountType: 'fixed' | 'percent', discountValue: number) => {
        set((state) => ({
          items: state.items.map(item => {
            if (item.id !== cartItemId) return item;

            // Validate discount
            const basePrice = item.unitPrice * item.quantity;
            let validatedValue = discountValue;

            if (discountType === 'fixed') {
              validatedValue = Math.max(0, Math.min(discountValue, basePrice));
            } else if (discountType === 'percent') {
              validatedValue = Math.max(0, Math.min(100, discountValue));
            }

            return { ...item, discountType, discountValue: validatedValue };
          }),
        }));
      },

      // Update variant
      updateVariant: (cartItemId: string, variantId: string) => {
        set((state) => ({
          items: state.items.map(item => {
            if (item.id !== cartItemId) return item;

            if (item.type === 'SERVICE' && item.variants) {
              const variant = item.variants.find(v => v.id === variantId);
              if (variant) {
                return {
                  ...item,
                  variantId,
                  variant,
                  unitPrice: variant.price,
                  catalogPrice: variant.price,
                  durationMin: variant.durationMin,
                };
              }
            }

            if (item.type === 'PRODUCT' && item.productVariants) {
              const variant = item.productVariants.find(v => v.id === variantId);
              if (variant) {
                return {
                  ...item,
                  selectedProductVariantId: variantId,
                  unitPrice: variant.price,
                  catalogPrice: variant.price,
                  stockQuantity: variant.stockQuantity,
                };
              }
            }

            return item;
          }),
        }));
      },

      // Update notes
      updateNotes: (cartItemId: string, notes: string) => {
        set((state) => ({
          items: state.items.map(item =>
            item.id === cartItemId ? { ...item, notes } : item
          ),
        }));
      },

      // Set client
      setClient: (client: { id: string; name: string; phone?: string } | null) => {
        if (client) {
          set((state) => ({
            clientId: client.id,
            clientName: client.name,
            clientPhone: client.phone,
            // Package sessions belong to one client and must not carry over when changing clients.
            ...(state.clientId && state.clientId !== client.id
              ? { items: state.items.filter(item => item.type !== 'PACKAGE_SESSION') }
              : {}),
          }));
        } else {
          set({ clientId: undefined, clientName: undefined, clientPhone: undefined });
        }
      },

      // Set appointment
      setAppointment: (appointmentId: string | undefined) => {
        set({ appointmentId });
      },

      // Set tip amount
      setTipAmount: (amount: number) => {
        set({ tipAmount: Math.max(0, amount) });
      },

      // Set notes
      setNotes: (notes: string) => {
        set({ notes });
      },

      // Clear cart
      clearCart: () => {
        set({
          items: [],
          clientId: undefined,
          clientName: undefined,
          clientPhone: undefined,
          appointmentId: undefined,
          tipAmount: 0,
          notes: undefined,
        });
      },

      // Load cart from appointment (for check-in flow)
      loadFromAppointment: (appointment: any) => {
        const items: CartItem[] = appointment.services.map((svc: any) => {
          const service = svc.service;
          const variant = svc.variant;
          const price = variant?.price ?? service.basePrice;
          const duration = variant?.durationMin ?? service.durationMin;

          return {
            id: generateCartItemId(),
            type: 'SERVICE' as CartItemType,
            sourceId: service.id,
            name: service.name,
            category: service.category,
            unitPrice: price,
            catalogPrice: price,
            taxRate: service.taxRate ?? 0.12,
            quantity: 1,
            discountType: 'fixed' as const,
            discountValue: 0,
            durationMin: duration,
            variantId: variant?.id,
            variant: variant,
            variants: service.variants,
            notes: svc.notes,
          };
        });

        set({
          items,
          clientId: appointment.clientId,
          clientName: appointment.client?.name,
          clientPhone: appointment.client?.phone,
          appointmentId: appointment.id,
        });
      },

      // Get computed totals
      getTotals: (): CartTotals => {
        const items = get().items;
        let subtotal = 0;
        let discountTotal = 0;
        let taxTotal = 0;

        items.forEach(item => {
          const basePrice = item.unitPrice * item.quantity;
          subtotal += basePrice;

          const discount = calculateDiscount(item);
          discountTotal += discount;

          const tax = calculateTax(item);
          taxTotal += tax;
        });

        const total = subtotal - discountTotal + taxTotal;

        return {
          subtotal,
          discountTotal,
          taxTotal,
          total,
          itemCount: items.length,
        };
      },

      // Get item count
      getItemCount: () => {
        return get().items.reduce((sum, item) => sum + item.quantity, 0);
      },
    }),
    {
      name: 'spa-pos-cart',
      partialize: (state) => ({
        items: state.items,
        clientId: state.clientId,
        clientName: state.clientName,
        clientPhone: state.clientPhone,
        appointmentId: state.appointmentId,
        tipAmount: state.tipAmount,
        notes: state.notes,
      }),
    }
  )
);

// Export hook for easier use
export function useCart() {
  return useCartStore();
}

// Selector hooks for performance
export function useCartItems() {
  return useCartStore(state => state.items);
}

export function useCartTotals() {
  return useCartStore(state => state.getTotals());
}

export function useCartClient() {
  return useCartStore(state => ({
    clientId: state.clientId,
    clientName: state.clientName,
    clientPhone: state.clientPhone,
  }));
}

export function useCartAppointment() {
  return useCartStore(state => state.appointmentId);
}
