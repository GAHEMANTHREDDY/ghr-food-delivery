export type OrderStatus =
  | 'order_placed'
  | 'restaurant_accepted'
  | 'food_preparing'
  | 'food_ready'
  | 'ready_for_pickup'
  | 'partner_assigned'
  | 'picked_up'
  | 'out_for_delivery'
  | 'arriving'
  | 'delivered'
  | 'rejected';

export interface OrderStageMeta {
  key: Exclude<OrderStatus, 'rejected' | 'ready_for_pickup'>;
  step: number;
  label: string;
  shortLabel: string;
  description: string;
}

export const ORDER_STAGES: OrderStageMeta[] = [
  {
    key: 'order_placed',
    step: 1,
    label: 'Order placed',
    shortLabel: 'Placed',
    description: 'Your order is saved in Firestore and awaiting confirmation.',
  },
  {
    key: 'restaurant_accepted',
    step: 2,
    label: 'Restaurant accepted order',
    shortLabel: 'Accepted',
    description: 'Our Jubilee Hills kitchen has confirmed your order.',
  },
  {
    key: 'food_preparing',
    step: 3,
    label: 'Food preparation started',
    shortLabel: 'Preparing',
    description: 'Chefs are preparing your dishes fresh to order.',
  },
  {
    key: 'food_ready',
    step: 4,
    label: 'Food ready',
    shortLabel: 'Ready',
    description: 'Freshly packed in insulated thermal boxes for pickup.',
  },
  {
    key: 'partner_assigned',
    step: 5,
    label: 'Delivery partner assigned',
    shortLabel: 'Assigned',
    description: 'A verified delivery partner is assigned to your order.',
  },
  {
    key: 'picked_up',
    step: 6,
    label: 'Picked up from restaurant',
    shortLabel: 'Picked up',
    description: 'Your order has been collected from our kitchen.',
  },
  {
    key: 'out_for_delivery',
    step: 7,
    label: 'On the way',
    shortLabel: 'On the way',
    description: 'Delivery partner is travelling along your delivery route.',
  },
  {
    key: 'arriving',
    step: 8,
    label: 'Arriving at your location',
    shortLabel: 'Arriving',
    description: 'Rider is approaching your delivery address.',
  },
  {
    key: 'delivered',
    step: 9,
    label: 'Delivered successfully',
    shortLabel: 'Delivered',
    description: 'Order completed. Live GPS sharing has stopped.',
  },
];

export const ORDER_STAGE_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  order_placed: ['restaurant_accepted', 'rejected'],
  restaurant_accepted: ['food_preparing', 'rejected'],
  food_preparing: ['food_ready', 'ready_for_pickup'],
  food_ready: ['partner_assigned', 'picked_up', 'out_for_delivery', 'delivered'],
  ready_for_pickup: ['partner_assigned', 'picked_up', 'out_for_delivery', 'delivered'],
  partner_assigned: ['picked_up', 'out_for_delivery'],
  picked_up: ['out_for_delivery', 'arriving', 'delivered'],
  out_for_delivery: ['arriving', 'delivered'],
  arriving: ['delivered'],
  delivered: [],
  rejected: [],
};

export function canTransitionOrderStage(current: OrderStatus, next: OrderStatus): boolean {
  return ORDER_STAGE_TRANSITIONS[current]?.includes(next) ?? false;
}

export function getNextOrderStage(current: OrderStatus): OrderStatus | null {
  const options = ORDER_STAGE_TRANSITIONS[current] ?? [];
  return options.find((s) => s !== 'rejected' && s !== 'ready_for_pickup') ?? null;
}

export function getOrderStageIndex(status: OrderStatus): number {
  if (status === 'rejected') return -1;
  const normalized = status === 'ready_for_pickup' ? 'food_ready' : status;
  return ORDER_STAGES.findIndex((s) => s.key === normalized);
}

export interface CouponInput {
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  active: boolean;
}

export interface CartPricingItem {
  unitPrice: number;
  quantity: number;
}

export interface OrderPricingBreakdown {
  subtotal: number;
  discount: number;
  tax: number;
  deliveryFee: number;
  total: number;
  loyaltyPointsEarned: number;
  itemCount: number;
}

export const FREE_DELIVERY_THRESHOLD = 999;
export const STANDARD_DELIVERY_FEE = 69;
export const GST_RATE = 0.05;

export function calculateOrderTotals(
  items: CartPricingItem[],
  orderType: 'delivery' | 'pickup' | 'dine_in',
  coupon?: CouponInput | null
): OrderPricingBreakdown {
  const safeItems = items.filter((item) => item.quantity > 0 && item.unitPrice >= 0);
  const subtotal = roundCurrency(
    safeItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  );
  const itemCount = safeItems.reduce((sum, item) => sum + Math.floor(item.quantity), 0);

  let discount = 0;
  if (coupon && coupon.active && subtotal >= coupon.minOrderAmount && subtotal > 0) {
    if (coupon.discountType === 'percent') {
      const clampedPercent = Math.min(Math.max(coupon.discountValue, 0), 60);
      discount = roundCurrency((subtotal * clampedPercent) / 100);
    } else {
      discount = roundCurrency(Math.min(Math.max(coupon.discountValue, 0), subtotal));
    }
  }

  const taxableBase = Math.max(0, subtotal - discount);
  const tax = roundCurrency(taxableBase * GST_RATE);

  const deliveryFee =
    orderType !== 'delivery' || subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD
      ? 0
      : STANDARD_DELIVERY_FEE;

  const total = roundCurrency(taxableBase + tax + deliveryFee);
  const loyaltyPointsEarned = Math.floor(taxableBase / 20);

  return {
    subtotal,
    discount,
    tax,
    deliveryFee,
    total,
    loyaltyPointsEarned,
    itemCount,
  };
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Haversine distance in kilometers between two real GPS coordinates.
 */
export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function estimateArrivalMinutesFromDistance(distanceKm: number, avgSpeedKmh = 24): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 1;
  const minutes = Math.ceil((distanceKm / avgSpeedKmh) * 60);
  return Math.max(2, Math.min(minutes, 120));
}

/**
 * Initial forward azimuth (bearing) in degrees [0, 360) from coordinate A to B.
 */
export function computeBearingDegrees(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  if (Math.abs(x) < 1e-12 && Math.abs(y) < 1e-12) return 0;
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Normalizes Indian 10-digit mobile numbers or international E.164 phone numbers.
 */
export function normalizePhoneE164(raw: string, defaultCountryCode = '+91'): string | null {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  if (!cleaned) return null;
  if (cleaned.startsWith('+')) {
    return /^\+[1-9]\d{7,14}$/.test(cleaned) ? cleaned : null;
  }
  if (/^\d{10}$/.test(cleaned)) {
    return `${defaultCountryCode}${cleaned}`;
  }
  if (/^91\d{10}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return null;
}

export function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim());
}

export function generateOrderNumber(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `RA-${y}${m}${d}-${rand}`;
}

export function generatePassCode(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `RAPASS-${rand}`;
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const RESTAURANT_LOCATION = {
  name: 'REDDY ANNA RESTAURANT — Jubilee Hills',
  address: 'Plot 842, Road No. 36, Jubilee Hills, Hyderabad, Telangana 500033',
  lat: 17.4319,
  lng: 78.4071,
  phone: '+91 40 2355 8420',
};
