import { useState } from 'react';
import { Minus, Plus, Trash2, X, LocateFixed, CheckCircle2 } from 'lucide-react';
import type { CartItem, CouponRecord, CustomerProfile, OrderRecord } from '../lib/types';
import {
  calculateOrderTotals,
  formatINR,
  FREE_DELIVERY_THRESHOLD,
} from '../utils/orderMath';
import { placeOrderAtomic } from '../lib/dbService';
import { DishImage } from './DishImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQty: (foodItemId: string, delta: number) => void;
  onClearCart: () => void;
  coupons: CouponRecord[];
  userUid: string | null;
  profile: CustomerProfile | null;
  onRequireLogin: () => void;
  onOrderPlaced: (order: OrderRecord) => void;
}

export function CartDrawer({
  open,
  onClose,
  cart,
  onUpdateQty,
  onClearCart,
  coupons,
  userUid,
  profile,
  onRequireLogin,
  onOrderPlaced,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [orderType, setOrderType] = useState<'delivery' | 'pickup' | 'dine_in'>('delivery');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponRecord | null>(null);
  const [couponMsg, setCouponMsg] = useState('');

  const [customerName, setCustomerName] = useState(profile?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(profile?.phone || '');
  const [deliveryAddress, setDeliveryAddress] = useState(profile?.defaultAddress || '');
  const [destCoords, setDestCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'cod'>('upi');
  const [notes, setNotes] = useState('');

  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    `key-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  );

  if (!open) return null;

  const totals = calculateOrderTotals(
    cart.map((c) => ({ unitPrice: c.foodItem.price, quantity: c.quantity })),
    orderType,
    appliedCoupon
  );

  const handleApplyCoupon = () => {
    setCouponMsg('');
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCoupon(null);
      return;
    }
    const found = coupons.find((c) => c.code.toUpperCase() === code && c.active);
    if (!found) {
      setAppliedCoupon(null);
      setCouponMsg('Coupon code not found or inactive.');
      return;
    }
    if (totals.subtotal < found.minOrderAmount) {
      setAppliedCoupon(null);
      setCouponMsg(`Requires minimum order of ${formatINR(found.minOrderAmount)}.`);
      return;
    }
    setAppliedCoupon(found);
    setCouponMsg(`${found.code} applied.`);
  };

  const handleDetectLocation = () => {
    setError('');
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDestCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setError('Unable to read your GPS location. You can still type your delivery address.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleProceedCheckout = () => {
    if (!userUid) {
      onClose();
      onRequireLogin();
      return;
    }
    if (!customerName && profile?.fullName) setCustomerName(profile.fullName);
    if (!customerPhone && profile?.phone) setCustomerPhone(profile.phone);
    if (!deliveryAddress && profile?.defaultAddress) setDeliveryAddress(profile.defaultAddress);
    setStep('checkout');
    setError('');
  };

  const handlePlaceOrder = async () => {
    if (!userUid) {
      onRequireLogin();
      return;
    }
    setError('');
    if (cart.length === 0) {
      setError('Your cart is empty.');
      return;
    }
    if (customerName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (orderType === 'delivery' && deliveryAddress.trim().length < 6) {
      setError('Please enter a complete delivery address.');
      return;
    }
    setSubmitting(true);
    try {
      const savedOrder = await placeOrderAtomic({
        customerId: userUid,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
        deliveryAddress:
          orderType === 'delivery'
            ? deliveryAddress.trim()
            : orderType === 'pickup'
              ? 'Pickup at Jubilee Hills Branch'
              : 'Dine-In at Jubilee Hills Branch',
        destinationLat: destCoords?.lat,
        destinationLng: destCoords?.lng,
        orderType,
        cartItems: cart,
        coupon: appliedCoupon,
        paymentMethod,
        idempotencyKey,
        notes: notes.trim() || undefined,
      });
      onClearCart();
      setAppliedCoupon(null);
      setCouponInput('');
      setStep('cart');
      setIdempotencyKey(`key-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
      onOrderPlaced(savedOrder);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order could not be saved. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-label={step === 'cart' ? 'Your Cart' : 'Checkout'}
    >
      <div className="w-full max-w-md bg-[#0E0E12] border-l border-[#C9A24B]/25 h-full flex flex-col">
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl text-[#F5F2EB]">
              {step === 'cart' ? 'Your Order' : 'Checkout'}
            </h2>
            <p className="text-xs text-[#C8C1B4] mt-0.5">
              {totals.itemCount} {totals.itemCount === 1 ? 'item' : 'items'}
              {orderType === 'delivery' && totals.subtotal < FREE_DELIVERY_THRESHOLD && totals.subtotal > 0
                ? ` · Add ${formatINR(FREE_DELIVERY_THRESHOLD - totals.subtotal)} for free delivery`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart drawer"
            className="p-2 rounded-lg text-[#C8C1B4] hover:text-[#F5F2EB] hover:bg-white/5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-950/60 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-200"
            >
              {error}
            </div>
          )}

          {step === 'cart' ? (
            cart.length === 0 ? (
              <div className="py-16 text-center">
                <p className="font-display text-xl text-[#F5F2EB] mb-2">Your cart is empty</p>
                <p className="text-sm text-[#C8C1B4]">
                  Select signature dishes from our menu to begin your order.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#18181F]">
                  {(
                    [
                      { id: 'delivery', label: 'Delivery' },
                      { id: 'pickup', label: 'Pickup' },
                      { id: 'dine_in', label: 'Dine-In' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setOrderType(mode.id)}
                      className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                        orderType === mode.id
                          ? 'bg-[#C9A24B] text-[#09090B]'
                          : 'text-[#C8C1B4] hover:text-[#F5F2EB]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                <ul className="divide-y divide-white/10">
                  {cart.map(({ foodItem, quantity }) => (
                    <li key={foodItem.id} className="py-4 flex gap-3.5 items-center">
                      <DishImage
                        src={foodItem.imageUrl}
                        alt={foodItem.name}
                        className="w-16 h-16 rounded-lg object-cover shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#F5F2EB] truncate">
                          {foodItem.name}
                        </p>
                        <p className="text-xs text-[#E5C77B] font-mono-tabular mt-0.5">
                          {formatINR(foodItem.price)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(foodItem.id, -1)}
                          aria-label={`Decrease quantity of ${foodItem.name}`}
                          className="w-7 h-7 rounded-lg border border-white/15 flex items-center justify-center text-[#F5F2EB] hover:border-[#C9A24B]"
                        >
                          {quantity === 1 ? <Trash2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                        </button>
                        <span className="font-mono-tabular text-sm w-5 text-center">{quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(foodItem.id, 1)}
                          aria-label={`Increase quantity of ${foodItem.name}`}
                          className="w-7 h-7 rounded-lg border border-white/15 flex items-center justify-center text-[#F5F2EB] hover:border-[#C9A24B]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                {/* Coupon */}
                <div className="pt-2">
                  <label htmlFor="ra-coupon" className="block text-xs text-[#C8C1B4] mb-1.5">
                    Privilege coupon code
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="ra-coupon"
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="ROYAL15"
                      className="flex-1 rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB] uppercase font-mono-tabular focus:border-[#C9A24B] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="px-4 py-2 rounded-lg border border-[#C9A24B]/50 text-[#E5C77B] text-xs font-semibold hover:bg-[#C9A24B]/10"
                    >
                      Apply
                    </button>
                  </div>
                  {couponMsg && (
                    <p className="text-xs text-[#E5C77B] mt-1.5">{couponMsg}</p>
                  )}
                </div>
              </>
            )
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="text-xs text-[#E5C77B] hover:underline"
              >
                ← Back to Cart
              </button>

              <div>
                <label htmlFor="chk-name" className="block text-xs text-[#C8C1B4] mb-1">
                  Full name
                </label>
                <input
                  id="chk-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-lg bg-[#141419] border border-white/15 px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:border-[#C9A24B] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label htmlFor="chk-phone" className="block text-xs text-[#C8C1B4] mb-1">
                  Contact phone
                </label>
                <input
                  id="chk-phone"
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="98480 11223"
                  className="w-full rounded-lg bg-[#141419] border border-white/15 px-3.5 py-2.5 text-sm text-[#F5F2EB] font-mono-tabular focus:border-[#C9A24B] focus:outline-none"
                />
              </div>

              {orderType === 'delivery' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="chk-address" className="text-xs text-[#C8C1B4]">
                      Delivery address
                    </label>
                    <button
                      type="button"
                      onClick={handleDetectLocation}
                      disabled={locating}
                      className="inline-flex items-center gap-1 text-xs text-[#E5C77B] hover:underline"
                    >
                      <LocateFixed className="w-3.5 h-3.5" />
                      {locating ? 'Locating…' : 'Pin GPS'}
                    </button>
                  </div>
                  <textarea
                    id="chk-address"
                    rows={2}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="House / Flat, Street, Jubilee Hills, Hyderabad"
                    className="w-full rounded-lg bg-[#141419] border border-white/15 px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:border-[#C9A24B] focus:outline-none"
                    required
                  />
                  {destCoords && (
                    <p className="text-xs text-[#C9A24B] mt-1 inline-flex items-center gap-1 font-mono-tabular">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      GPS pinned: {destCoords.lat.toFixed(5)}, {destCoords.lng.toFixed(5)}
                    </p>
                  )}
                </div>
              )}

              <div>
                <p className="text-xs text-[#C8C1B4] mb-1.5">Payment method</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'upi', label: 'UPI' },
                      { id: 'card', label: 'Card' },
                      { id: 'cod', label: 'Cash (COD)' },
                    ] as const
                  ).map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`py-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                        paymentMethod === pm.id
                          ? 'bg-[#C9A24B]/15 border-[#C9A24B] text-[#E5C77B]'
                          : 'border-white/15 text-[#C8C1B4] hover:border-white/30'
                      }`}
                    >
                      {pm.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="chk-notes" className="block text-xs text-[#C8C1B4] mb-1">
                  Kitchen or delivery notes (optional)
                </label>
                <input
                  id="chk-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Extra raita, call on arrival…"
                  className="w-full rounded-lg bg-[#141419] border border-white/15 px-3.5 py-2 text-sm text-[#F5F2EB] focus:border-[#C9A24B] focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Summary & Primary CTA */}
        {cart.length > 0 && (
          <div className="px-6 py-5 border-t border-white/10 bg-[#0B0B0E] space-y-3">
            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#C8C1B4]">
                <dt>Subtotal</dt>
                <dd className="font-mono-tabular">{formatINR(totals.subtotal)}</dd>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#E5C77B]">
                  <dt>Discount ({appliedCoupon?.code})</dt>
                  <dd className="font-mono-tabular">−{formatINR(totals.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between text-[#C8C1B4]">
                <dt>GST (5%)</dt>
                <dd className="font-mono-tabular">{formatINR(totals.tax)}</dd>
              </div>
              <div className="flex justify-between text-[#C8C1B4]">
                <dt>Delivery fee</dt>
                <dd className="font-mono-tabular">
                  {totals.deliveryFee === 0 ? 'Free' : formatINR(totals.deliveryFee)}
                </dd>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#F5F2EB] pt-2 border-t border-white/10">
                <dt>Total</dt>
                <dd className="font-mono-tabular text-[#E5C77B]">{formatINR(totals.total)}</dd>
              </div>
            </dl>
            <p className="text-[11px] text-[#A8A29E]">
              Earns <span className="font-mono-tabular text-[#E5C77B]">{totals.loyaltyPointsEarned}</span> loyalty points upon order creation.
            </p>
            {step === 'cart' ? (
              <button
                type="button"
                onClick={handleProceedCheckout}
                className="w-full py-3 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B] transition-colors"
              >
                {userUid ? 'Proceed to Checkout' : 'Sign In to Place Order'}
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handlePlaceOrder}
                className="w-full py-3 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B] disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Saving Order…' : `Place Order · ${formatINR(totals.total)}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
