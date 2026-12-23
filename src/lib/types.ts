import type { Timestamp } from 'firebase/firestore';
import type { OrderStatus } from '../utils/orderMath';

export type UserRole = 'customer' | 'admin' | 'delivery' | 'kitchen';

export interface CustomerProfile {
  uid: string;
  fullName: string;
  email?: string;
  phone?: string;
  defaultAddress?: string;
  role: UserRole;
  loyaltyBalance: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StaffMember {
  id: string;
  uid: string;
  fullName: string;
  email?: string;
  role: 'admin' | 'manager' | 'kitchen' | 'delivery';
  active: boolean;
  createdAt?: Timestamp;
}

export interface MenuCategory {
  id: string;
  slug: string;
  name: string;
  description?: string;
  sortOrder: number;
  active: boolean;
}

export interface FoodItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string;
  isVeg: boolean;
  spiceLevel: 'Mild' | 'Medium' | 'Royal Spice' | 'Signature Fiery';
  prepMinutes: number;
  rating?: number;
  featured: boolean;
  available: boolean;
  updatedAt?: Timestamp;
}

export interface CartItem {
  foodItem: FoodItem;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  deliveryAddress: string;
  restaurantLat?: number;
  restaurantLng?: number;
  destinationLat?: number;
  destinationLng?: number;
  orderType: 'delivery' | 'pickup' | 'dine_in';
  status: OrderStatus;
  subtotal: number;
  discount: number;
  tax: number;
  deliveryFee: number;
  total: number;
  couponCode?: string;
  paymentMethod: 'upi' | 'card' | 'cod';
  paymentStatus: 'pending' | 'paid' | 'failed';
  paymentRef?: string;
  idempotencyKey: string;
  deliveryPartnerId?: string;
  deliveryPartnerName?: string;
  deliveryPartnerPhone?: string;
  estimatedMinutes?: number;
  itemCount: number;
  notes?: string;
  lastLocationUpdate?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderItemRecord {
  id: string;
  orderId: string;
  foodItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  customerId: string;
  amount: number;
  currency: string;
  method: 'upi' | 'card' | 'cod';
  status: 'pending' | 'paid' | 'failed';
  reference: string;
  idempotencyKey: string;
  createdAt?: Timestamp;
}

export interface DeliveryPartnerRecord {
  id: string;
  uid: string;
  fullName: string;
  phone: string;
  vehicleNumber: string;
  active: boolean;
  currentOrderId?: string;
  updatedAt?: Timestamp;
}

export interface DeliveryLocationRecord {
  orderId: string;
  customerId: string;
  partnerId: string;
  partnerName?: string;
  lat: number;
  lng: number;
  accuracyMeters?: number;
  heading?: number;
  consentGranted: boolean;
  sharingActive: boolean;
  updatedAt?: Timestamp;
}

export interface RestaurantTableRecord {
  id: string;
  code: string;
  zone: 'Grand Hall' | 'Candlelight Alcove' | 'Royal Terrace' | "Chef's Table";
  capacity: number;
  active: boolean;
}

export interface TableBookingRecord {
  id: string;
  passCode: string;
  customerId: string;
  guestName: string;
  guestPhone: string;
  tableId: string;
  tableCode: string;
  date: string;
  timeSlot: string;
  partySize: number;
  occasion?: string;
  status: 'confirmed' | 'seated' | 'completed' | 'cancelled';
  createdAt?: Timestamp;
}

export interface LoyaltyPointRecord {
  id: string;
  customerId: string;
  orderId?: string;
  points: number;
  entryType: 'earned' | 'redeemed' | 'bonus';
  description: string;
  createdAt?: Timestamp;
}

export interface CouponRecord {
  id: string;
  code: string;
  description: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  active: boolean;
}

export interface CustomerReviewRecord {
  id: string;
  customerId: string;
  authorName: string;
  rating: number;
  comment: string;
  dishName?: string;
  createdAt?: Timestamp;
}

export interface WhatsAppCampaignRecord {
  id: string;
  title: string;
  audience: string;
  messageTemplate: string;
  status: 'draft' | 'scheduled' | 'sent';
  createdBy: string;
  createdAt?: Timestamp;
}

export type AppView =
  | 'home'
  | 'menu'
  | 'track'
  | 'bookings'
  | 'account'
  | 'partner'
  | 'admin';
