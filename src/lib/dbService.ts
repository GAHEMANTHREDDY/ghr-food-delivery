import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import {
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_FOOD_ITEMS,
  SEED_TABLES,
} from '../data/catalog';
import type {
  CartItem,
  CouponRecord,
  CustomerProfile,
  CustomerReviewRecord,
  DeliveryLocationRecord,
  DeliveryPartnerRecord,
  FoodItem,
  LoyaltyPointRecord,
  MenuCategory,
  OrderItemRecord,
  OrderRecord,
  PaymentRecord,
  RestaurantTableRecord,
  StaffMember,
  TableBookingRecord,
  WhatsAppCampaignRecord,
} from './types';
import {
  calculateOrderTotals,
  canTransitionOrderStage,
  generateOrderNumber,
  generatePassCode,
  RESTAURANT_LOCATION,
  type OrderStatus,
} from '../utils/orderMath';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) clean[k] = v;
  }
  return clean as Partial<T>;
}

// ---------------------------------------------------------------------------
// Customer Profiles & RBAC
// ---------------------------------------------------------------------------
const inFlightCustomerSyncs = new Map<string, Promise<CustomerProfile>>();

export function syncCustomerProfile(
  uid: string,
  defaults: { fullName: string; email?: string; phone?: string }
): Promise<CustomerProfile> {
  const existingPromise = inFlightCustomerSyncs.get(uid);
  if (existingPromise) return existingPromise;

  const task = (async (): Promise<CustomerProfile> => {
    const ref = doc(db, 'customers', uid);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        return snap.data() as CustomerProfile;
      }
      const payload = stripUndefined({
        uid,
        fullName: (defaults.fullName || 'Guest').slice(0, 120),
        email: defaults.email?.slice(0, 180) || undefined,
        phone: defaults.phone?.slice(0, 24) || undefined,
        role: 'customer' as const,
        loyaltyBalance: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        await setDoc(ref, payload);
      } catch (writeErr) {
        // Another tab/listener may have just created this doc between getDoc and setDoc,
        // causing Firestore to evaluate `update` (where createdAt != existing createdAt).
        const afterSnap = await getDoc(ref);
        if (afterSnap.exists()) {
          return afterSnap.data() as CustomerProfile;
        }
        throw writeErr;
      }
      const created = await getDoc(ref);
      return created.data() as CustomerProfile;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `customers/${uid}`);
    } finally {
      inFlightCustomerSyncs.delete(uid);
    }
  })();

  inFlightCustomerSyncs.set(uid, task);
  return task;
}

export async function updateCustomerProfile(
  uid: string,
  updates: { fullName: string; email?: string; phone?: string; defaultAddress?: string }
): Promise<void> {
  const ref = doc(db, 'customers', uid);
  try {
    await updateDoc(
      ref,
      stripUndefined({
        fullName: updates.fullName.trim().slice(0, 120),
        email: updates.email?.trim().slice(0, 180),
        phone: updates.phone?.trim().slice(0, 24),
        defaultAddress: updates.defaultAddress?.trim().slice(0, 360),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `customers/${uid}`);
  }
}

export async function fetchDeliveryPartnerSelf(uid: string): Promise<DeliveryPartnerRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'delivery_partners', uid));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<DeliveryPartnerRecord, 'id'>) };
  } catch {
    return null;
  }
}

export async function fetchStaffSelf(uid: string): Promise<StaffMember | null> {
  try {
    const snap = await getDoc(doc(db, 'staff', uid));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<StaffMember, 'id'>) };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Public Catalog (Menu Categories, Food Items, Coupons, Tables, Reviews)
// ---------------------------------------------------------------------------
export async function fetchCatalog(): Promise<{
  categories: MenuCategory[];
  foodItems: FoodItem[];
  coupons: CouponRecord[];
  tables: RestaurantTableRecord[];
}> {
  try {
    const [catSnap, itemSnap, couponSnap, tableSnap] = await Promise.all([
      getDocs(query(collection(db, 'menu_categories'), orderBy('sortOrder', 'asc'), limit(40))),
      getDocs(query(collection(db, 'food_items'), limit(120))),
      getDocs(query(collection(db, 'coupons'), limit(40))),
      getDocs(query(collection(db, 'restaurant_tables'), limit(40))),
    ]);

    return {
      categories: catSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<MenuCategory, 'id'>),
      })),
      foodItems: itemSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FoodItem, 'id'>),
      })),
      coupons: couponSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CouponRecord, 'id'>),
      })),
      tables: tableSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<RestaurantTableRecord, 'id'>),
      })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'menu_categories/food_items');
  }
}

export function subscribeCatalogRealtime(handlers: {
  onCategories: (categories: MenuCategory[]) => void;
  onFoodItems: (foodItems: FoodItem[]) => void;
  onError?: (error: unknown) => void;
}): Unsubscribe {
  const unsubCats = onSnapshot(
    query(collection(db, 'menu_categories'), orderBy('sortOrder', 'asc'), limit(40)),
    (snap) => {
      handlers.onCategories(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MenuCategory, 'id'>),
        }))
      );
    },
    (error) => {
      handlers.onError?.(error);
    }
  );

  const unsubItems = onSnapshot(
    query(collection(db, 'food_items'), limit(120)),
    (snap) => {
      const items = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FoodItem, 'id'>),
        }))
        .sort((a, b) => a.id.localeCompare(b.id));
      handlers.onFoodItems(items);
    },
    (error) => {
      handlers.onError?.(error);
    }
  );

  return () => {
    unsubCats();
    unsubItems();
  };
}

export async function compressImageToWebP(file: File, maxDim = 1024, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPEG, PNG, or WebP).');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected image could not be decoded.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height / width) * maxDim);
            width = maxDim;
          } else {
            width = Math.round((width / height) * maxDim);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob && blob.size > 0) {
              resolve(blob);
            } else {
              resolve(file);
            }
          },
          'image/webp',
          quality
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadFoodImage(file: File, foodId: string): Promise<string> {
  const safeFoodId = foodId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'dish';
  const compressed = await compressImageToWebP(file, 1024, 0.82);
  const ext = compressed.type === 'image/webp' ? 'webp' : file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const path = `food_images/${safeFoodId}-${Date.now()}.${ext}`;
  const targetRef = storageRef(storage, path);
  try {
    await uploadBytes(targetRef, compressed, {
      contentType: compressed.type || 'image/webp',
      cacheControl: 'public, max-age=31536000',
    });
    return await getDownloadURL(targetRef);
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'storage/unauthorized') {
      throw new Error(
        'Firebase Storage denied upload. Enable Storage and allow authenticated admin writes in Firebase Console → Storage → Rules.'
      );
    }
    if (code === 'storage/bucket-not-found' || code === 'storage/object-not-found') {
      throw new Error(
        'Firebase Storage is not initialized yet. Open Firebase Console → Storage and click "Get started".'
      );
    }
    throw new Error(err instanceof Error ? err.message : 'Image upload failed.');
  }
}

export async function fetchReviews(): Promise<CustomerReviewRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'customer_reviews'), orderBy('createdAt', 'desc'), limit(30))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CustomerReviewRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'customer_reviews');
  }
}

export async function createReview(input: {
  customerId: string;
  authorName: string;
  rating: number;
  comment: string;
  dishName?: string;
}): Promise<string> {
  const ref = doc(collection(db, 'customer_reviews'));
  try {
    await setDoc(
      ref,
      stripUndefined({
        customerId: input.customerId,
        authorName: input.authorName.trim().slice(0, 100),
        rating: Math.min(5, Math.max(1, Math.round(input.rating))),
        comment: input.comment.trim().slice(0, 600),
        dishName: input.dishName?.trim().slice(0, 120) || undefined,
        createdAt: serverTimestamp(),
      })
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'customer_reviews');
  }
}

// ---------------------------------------------------------------------------
// Orders, Order Items, Payments & Loyalty (Atomic Batch + Idempotency)
// ---------------------------------------------------------------------------
export async function placeOrderAtomic(input: {
  customerId: string;
  customerName: string;
  customerPhone?: string;
  deliveryAddress: string;
  destinationLat?: number;
  destinationLng?: number;
  orderType: 'delivery' | 'pickup' | 'dine_in';
  cartItems: CartItem[];
  coupon?: CouponRecord | null;
  paymentMethod: 'upi' | 'card' | 'cod';
  paymentRef?: string;
  idempotencyKey: string;
  notes?: string;
}): Promise<OrderRecord> {
  const orderId = `ord-${input.idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)}`;
  const orderRef = doc(db, 'orders', orderId);

  try {
    // Idempotency guard: prevent duplicate orders if clicked twice
    const existingSnap = await getDoc(orderRef);
    if (existingSnap.exists()) {
      return { id: existingSnap.id, ...(existingSnap.data() as Omit<OrderRecord, 'id'>) };
    }

    const pricing = calculateOrderTotals(
      input.cartItems.map((ci) => ({
        unitPrice: ci.foodItem.price,
        quantity: ci.quantity,
      })),
      input.orderType,
      input.coupon
    );

    const orderNumber = generateOrderNumber();
    const paymentStatus = input.paymentMethod === 'cod' ? 'pending' : 'paid';
    const paymentReference =
      input.paymentRef?.trim() ||
      (input.paymentMethod === 'cod' ? `COD-${orderNumber}` : `TXN-${orderNumber}`);

    const batch = writeBatch(db);

    const orderPayload = stripUndefined({
      orderNumber,
      customerId: input.customerId,
      customerName: input.customerName.trim().slice(0, 120),
      customerPhone: input.customerPhone?.trim().slice(0, 24) || undefined,
      deliveryAddress: input.deliveryAddress.trim().slice(0, 360),
      destinationLat: input.destinationLat,
      destinationLng: input.destinationLng,
      restaurantLat: RESTAURANT_LOCATION.lat,
      restaurantLng: RESTAURANT_LOCATION.lng,
      orderType: input.orderType,
      status: 'order_placed' as OrderStatus,
      subtotal: pricing.subtotal,
      discount: pricing.discount,
      tax: pricing.tax,
      deliveryFee: pricing.deliveryFee,
      total: pricing.total,
      couponCode: input.coupon?.active && pricing.discount > 0 ? input.coupon.code : undefined,
      paymentMethod: input.paymentMethod,
      paymentStatus,
      paymentRef: paymentReference.slice(0, 120),
      idempotencyKey: input.idempotencyKey.slice(0, 120),
      estimatedMinutes: 35,
      itemCount: pricing.itemCount,
      notes: input.notes?.trim().slice(0, 300) || undefined,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(orderRef, orderPayload);

    input.cartItems.forEach((ci, idx) => {
      const itemRef = doc(db, 'orders', orderId, 'order_items', `item-${idx + 1}`);
      batch.set(itemRef, {
        orderId,
        foodItemId: ci.foodItem.id,
        name: ci.foodItem.name.slice(0, 120),
        unitPrice: ci.foodItem.price,
        quantity: ci.quantity,
        lineTotal: Math.round(ci.foodItem.price * ci.quantity * 100) / 100,
      });
    });

    // Payment ledger doc keyed deterministically by idempotency key to prevent double payment
    const paymentRefDoc = doc(db, 'payments', `pay-${orderId}`);
    batch.set(paymentRefDoc, {
      orderId,
      customerId: input.customerId,
      amount: pricing.total,
      currency: 'INR',
      method: input.paymentMethod,
      status: paymentStatus,
      reference: paymentReference.slice(0, 120),
      idempotencyKey: input.idempotencyKey.slice(0, 120),
      createdAt: serverTimestamp(),
    });

    // Append-only loyalty ledger record
    if (pricing.loyaltyPointsEarned > 0) {
      const lpRef = doc(db, 'loyalty_points', `lp-${orderId}`);
      batch.set(lpRef, {
        customerId: input.customerId,
        orderId,
        points: pricing.loyaltyPointsEarned,
        entryType: 'earned',
        description: `Earned from order ${orderNumber}`,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();

    const saved = await getDoc(orderRef);
    return { id: saved.id, ...(saved.data() as Omit<OrderRecord, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

export function subscribeCustomerOrders(
  customerId: string,
  onData: (orders: OrderRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'orders'),
    where('customerId', '==', customerId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else console.error('Order listener error:', error);
    }
  );
}

export function subscribeAllOrdersAdmin(
  onData: (orders: OrderRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'orders'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else console.error('Admin order listener error:', error);
    }
  );
}

export function subscribePartnerOrders(
  partnerUid: string,
  onData: (orders: OrderRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'orders'),
    where('deliveryPartnerId', '==', partnerUid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else console.error('Partner order listener error:', error);
    }
  );
}

export async function fetchOrderItems(orderId: string): Promise<OrderItemRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'orders', orderId, 'order_items'));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<OrderItemRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `orders/${orderId}/order_items`);
  }
}

export async function updateOrderStatusAdmin(
  order: OrderRecord,
  nextStatus: OrderStatus,
  estimatedMinutes?: number
): Promise<void> {
  if (order.status !== nextStatus && !canTransitionOrderStage(order.status, nextStatus)) {
    throw new Error(`Invalid transition from ${order.status} to ${nextStatus}`);
  }
  const ref = doc(db, 'orders', order.id);
  try {
    await updateDoc(
      ref,
      stripUndefined({
        status: nextStatus,
        estimatedMinutes: estimatedMinutes ?? order.estimatedMinutes,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function assignDeliveryPartnerToOrder(
  orderId: string,
  partner: DeliveryPartnerRecord,
  currentStatus?: OrderStatus
): Promise<void> {
  const ref = doc(db, 'orders', orderId);
  const shouldAdvance =
    currentStatus === 'food_ready' ||
    currentStatus === 'ready_for_pickup' ||
    currentStatus === 'food_preparing' ||
    currentStatus === 'restaurant_accepted';
  try {
    await updateDoc(
      ref,
      stripUndefined({
        deliveryPartnerId: partner.uid,
        deliveryPartnerName: partner.fullName.slice(0, 120),
        deliveryPartnerPhone: partner.phone.slice(0, 24),
        status: shouldAdvance ? ('partner_assigned' as OrderStatus) : undefined,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function updateOrderStatusByPartner(
  orderId: string,
  nextStatus: 'picked_up' | 'out_for_delivery' | 'arriving' | 'delivered',
  estimatedMinutes?: number
): Promise<void> {
  const ref = doc(db, 'orders', orderId);
  try {
    await updateDoc(
      ref,
      stripUndefined({
        status: nextStatus,
        estimatedMinutes,
        lastLocationUpdate: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

// ---------------------------------------------------------------------------
// Live GPS Delivery Tracking (Real Coordinates Only + Explicit Consent)
// ---------------------------------------------------------------------------
export function subscribeDeliveryLocation(
  orderId: string,
  onData: (loc: DeliveryLocationRecord | null) => void
): Unsubscribe {
  const ref = doc(db, 'delivery_locations', orderId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as DeliveryLocationRecord);
    },
    (error) => {
      console.error('Delivery location listener error:', error);
      onData(null);
    }
  );
}

export async function publishPartnerGpsLocation(input: {
  orderId: string;
  customerId: string;
  partnerId: string;
  partnerName: string;
  lat: number;
  lng: number;
  accuracyMeters?: number;
  heading?: number;
  consentGranted: boolean;
  sharingActive: boolean;
}): Promise<void> {
  const ref = doc(db, 'delivery_locations', input.orderId);
  try {
    await setDoc(
      ref,
      stripUndefined({
        orderId: input.orderId,
        customerId: input.customerId,
        partnerId: input.partnerId,
        partnerName: input.partnerName.slice(0, 120),
        lat: input.lat,
        lng: input.lng,
        accuracyMeters: input.accuracyMeters,
        heading:
          typeof input.heading === 'number' && Number.isFinite(input.heading)
            ? Math.max(0, Math.min(360, input.heading))
            : undefined,
        consentGranted: input.consentGranted,
        sharingActive: input.sharingActive,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `delivery_locations/${input.orderId}`);
  }
}

// ---------------------------------------------------------------------------
// Table Bookings & QR Passes
// ---------------------------------------------------------------------------
export async function createTableBooking(input: {
  customerId: string;
  guestName: string;
  guestPhone: string;
  tableId: string;
  tableCode: string;
  date: string;
  timeSlot: string;
  partySize: number;
  occasion?: string;
}): Promise<TableBookingRecord> {
  const ref = doc(collection(db, 'table_bookings'));
  const passCode = generatePassCode();
  try {
    await setDoc(
      ref,
      stripUndefined({
        passCode,
        customerId: input.customerId,
        guestName: input.guestName.trim().slice(0, 120),
        guestPhone: input.guestPhone.trim().slice(0, 24),
        tableId: input.tableId,
        tableCode: input.tableCode,
        date: input.date,
        timeSlot: input.timeSlot,
        partySize: input.partySize,
        occasion: input.occasion?.trim().slice(0, 80) || undefined,
        status: 'confirmed' as const,
        createdAt: serverTimestamp(),
      })
    );
    const snap = await getDoc(ref);
    return { id: snap.id, ...(snap.data() as Omit<TableBookingRecord, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'table_bookings');
  }
}

export async function fetchCustomerBookings(customerId: string): Promise<TableBookingRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'table_bookings'), where('customerId', '==', customerId), limit(40))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TableBookingRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'table_bookings');
  }
}

export async function cancelBooking(bookingId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'table_bookings', bookingId), { status: 'cancelled' });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `table_bookings/${bookingId}`);
  }
}

export async function fetchCustomerLoyalty(customerId: string): Promise<LoyaltyPointRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'loyalty_points'), where('customerId', '==', customerId), limit(50))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<LoyaltyPointRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'loyalty_points');
  }
}

export async function fetchCustomerPayments(customerId: string): Promise<PaymentRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'payments'), where('customerId', '==', customerId), limit(50))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PaymentRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

// ---------------------------------------------------------------------------
// Admin Management Collections
// ---------------------------------------------------------------------------
export async function fetchAdminDashboardData(): Promise<{
  bookings: TableBookingRecord[];
  partners: DeliveryPartnerRecord[];
  customers: CustomerProfile[];
  payments: PaymentRecord[];
  campaigns: WhatsAppCampaignRecord[];
  staff: StaffMember[];
}> {
  try {
    const [bSnap, pSnap, cSnap, paySnap, campSnap, staffSnap] = await Promise.all([
      getDocs(query(collection(db, 'table_bookings'), limit(80))),
      getDocs(query(collection(db, 'delivery_partners'), limit(40))),
      getDocs(query(collection(db, 'customers'), limit(80))),
      getDocs(query(collection(db, 'payments'), limit(80))),
      getDocs(query(collection(db, 'whatsapp_campaigns'), limit(40))),
      getDocs(query(collection(db, 'staff'), limit(40))),
    ]);
    return {
      bookings: bSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TableBookingRecord, 'id'>) })),
      partners: pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeliveryPartnerRecord, 'id'>) })),
      customers: cSnap.docs.map((d) => d.data() as CustomerProfile),
      payments: paySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) })),
      campaigns: campSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WhatsAppCampaignRecord, 'id'>) })),
      staff: staffSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffMember, 'id'>) })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin collections');
  }
}

export async function initializeRestaurantCatalogAdmin(): Promise<void> {
  const batch = writeBatch(db);
  for (const cat of SEED_CATEGORIES) {
    batch.set(doc(db, 'menu_categories', cat.id), {
      slug: cat.slug,
      name: cat.name,
      description: cat.description,
      sortOrder: cat.sortOrder,
      active: cat.active,
    });
  }
  for (const item of SEED_FOOD_ITEMS) {
    batch.set(doc(db, 'food_items', item.id), {
      categoryId: item.categoryId,
      name: item.name,
      description: item.description,
      price: item.price,
      imageUrl: item.imageUrl,
      isVeg: item.isVeg,
      spiceLevel: item.spiceLevel,
      prepMinutes: item.prepMinutes,
      rating: item.rating,
      featured: item.featured,
      available: item.available,
      updatedAt: serverTimestamp(),
    });
  }
  for (const tbl of SEED_TABLES) {
    batch.set(doc(db, 'restaurant_tables', tbl.id), {
      code: tbl.code,
      zone: tbl.zone,
      capacity: tbl.capacity,
      active: tbl.active,
    });
  }
  for (const coupon of SEED_COUPONS) {
    batch.set(doc(db, 'coupons', coupon.id), {
      code: coupon.code,
      description: coupon.description,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minOrderAmount: coupon.minOrderAmount,
      active: coupon.active,
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'initializeRestaurantCatalogAdmin');
  }
}

export async function saveFoodItemAdmin(item: Omit<FoodItem, 'updatedAt'>): Promise<void> {
  const ref = doc(db, 'food_items', item.id);
  try {
    await setDoc(
      ref,
      stripUndefined({
        categoryId: item.categoryId,
        name: item.name.trim().slice(0, 120),
        description: item.description.trim().slice(0, 420),
        price: Number(item.price),
        imageUrl: item.imageUrl?.trim().slice(0, 500) || undefined,
        isVeg: Boolean(item.isVeg),
        spiceLevel: item.spiceLevel,
        prepMinutes: Math.max(1, Math.min(180, Math.round(Number(item.prepMinutes) || 20))),
        rating:
          typeof item.rating === 'number' && Number.isFinite(item.rating)
            ? Math.max(0, Math.min(5, Math.round(item.rating * 10) / 10))
            : 4.6,
        featured: Boolean(item.featured),
        available: Boolean(item.available),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `food_items/${item.id}`);
  }
}

export async function deleteFoodItemAdmin(itemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'food_items', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `food_items/${itemId}`);
  }
}

export async function saveDeliveryPartnerAdmin(partner: {
  uid: string;
  fullName: string;
  phone: string;
  vehicleNumber: string;
  active: boolean;
}): Promise<void> {
  const cleanId = partner.uid.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  const ref = doc(db, 'delivery_partners', cleanId);
  try {
    await setDoc(ref, {
      uid: cleanId,
      fullName: partner.fullName.trim().slice(0, 120),
      phone: partner.phone.trim().slice(0, 24),
      vehicleNumber: partner.vehicleNumber.trim().slice(0, 40),
      active: partner.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `delivery_partners/${cleanId}`);
  }
}

export async function saveCouponAdmin(coupon: CouponRecord): Promise<void> {
  const code = coupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  try {
    await setDoc(doc(db, 'coupons', code), {
      code,
      description: coupon.description.trim().slice(0, 160),
      discountType: coupon.discountType,
      discountValue: Number(coupon.discountValue),
      minOrderAmount: Math.max(0, Number(coupon.minOrderAmount)),
      active: coupon.active,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `coupons/${code}`);
  }
}

export async function createWhatsAppCampaignAdmin(input: {
  title: string;
  audience: string;
  messageTemplate: string;
  status: 'draft' | 'scheduled' | 'sent';
  createdBy: string;
}): Promise<void> {
  const ref = doc(collection(db, 'whatsapp_campaigns'));
  try {
    await setDoc(ref, {
      title: input.title.trim().slice(0, 120),
      audience: input.audience.trim().slice(0, 80),
      messageTemplate: input.messageTemplate.trim().slice(0, 800),
      status: input.status,
      createdBy: input.createdBy,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'whatsapp_campaigns');
  }
}

export async function updateBookingStatusAdmin(
  bookingId: string,
  status: 'confirmed' | 'seated' | 'completed' | 'cancelled'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'table_bookings', bookingId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `table_bookings/${bookingId}`);
  }
}
