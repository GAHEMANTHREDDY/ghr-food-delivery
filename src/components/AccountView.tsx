import { useEffect, useState, type FormEvent } from 'react';
import { Award, LogOut, QrCode, Star } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type {
  CustomerProfile,
  LoyaltyPointRecord,
  OrderRecord,
  PaymentRecord,
  TableBookingRecord,
} from '../lib/types';
import {
  cancelBooking,
  createReview,
  fetchCustomerBookings,
  fetchCustomerLoyalty,
  fetchCustomerPayments,
  updateCustomerProfile,
} from '../lib/dbService';
import { formatINR } from '../utils/orderMath';

interface AccountViewProps {
  profile: CustomerProfile | null;
  userUid: string;
  orders: OrderRecord[];
  onTrackOrder: (orderId: string) => void;
  onProfileUpdated: (next: Partial<CustomerProfile>) => void;
  onSignOut: () => void;
  onReviewAdded: () => void;
}

export function AccountView({
  profile,
  userUid,
  orders,
  onTrackOrder,
  onProfileUpdated,
  onSignOut,
  onReviewAdded,
}: AccountViewProps) {
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [defaultAddress, setDefaultAddress] = useState(profile?.defaultAddress || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const [bookings, setBookings] = useState<TableBookingRecord[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltyPointRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [openQrId, setOpenQrId] = useState<string | null>(null);

  const [rating, setRating] = useState(5);
  const [dishName, setDishName] = useState('');
  const [comment, setComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');

  useEffect(() => {
    setFullName(profile?.fullName || '');
    setEmail(profile?.email || '');
    setPhone(profile?.phone || '');
    setDefaultAddress(profile?.defaultAddress || '');
  }, [profile]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchCustomerBookings(userUid),
      fetchCustomerLoyalty(userUid),
      fetchCustomerPayments(userUid),
    ])
      .then(([b, l, p]) => {
        if (!active) return;
        setBookings(b);
        setLoyalty(l);
        setPayments(p);
      })
      .catch((err) => console.error('Account fetch error:', err));
    return () => {
      active = false;
    };
  }, [userUid]);

  const totalPoints = loyalty.reduce((sum, entry) => sum + entry.points, 0);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    setSaving(true);
    try {
      await updateCustomerProfile(userUid, {
        fullName,
        email,
        phone,
        defaultAddress,
      });
      onProfileUpdated({ fullName, email, phone, defaultAddress });
      setMsg('Profile saved to database.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelBooking = async (id: string) => {
    await cancelBooking(id);
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status: 'cancelled' } : b)));
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setReviewMsg('');
    if (comment.trim().length < 5) {
      setReviewMsg('Please write at least 5 characters for your review.');
      return;
    }
    try {
      await createReview({
        customerId: userUid,
        authorName: profile?.fullName || 'Guest',
        rating,
        comment: comment.trim(),
        dishName: dishName.trim() || undefined,
      });
      setComment('');
      setDishName('');
      setReviewMsg('Thank you — your review is now live.');
      onReviewAdded();
    } catch (err) {
      setReviewMsg(err instanceof Error ? err.message : 'Unable to submit review.');
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-5 md:px-8 py-12 md:py-16 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#E5C77B] mb-2">
            Member Privileges
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#F5F2EB]">
            Welcome, {profile?.fullName || 'Member'}
          </h1>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 text-xs font-medium text-[#C8C1B4] hover:border-[#C9A24B] hover:text-[#F5F2EB]"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="rounded-2xl bg-[#111115] border border-[#C9A24B]/25 p-5">
          <p className="text-xs text-[#C8C1B4]">Loyalty Points</p>
          <p className="font-mono-tabular text-3xl font-semibold text-[#E5C77B] mt-1 inline-flex items-center gap-2">
            <Award className="w-6 h-6" />
            {totalPoints}
          </p>
        </div>
        <div className="rounded-2xl bg-[#111115] border border-white/10 p-5">
          <p className="text-xs text-[#C8C1B4]">Total Orders</p>
          <p className="font-mono-tabular text-3xl font-semibold text-[#F5F2EB] mt-1">
            {orders.length}
          </p>
        </div>
        <div className="rounded-2xl bg-[#111115] border border-white/10 p-5">
          <p className="text-xs text-[#C8C1B4]">Reservations</p>
          <p className="font-mono-tabular text-3xl font-semibold text-[#F5F2EB] mt-1">
            {bookings.length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 rounded-2xl bg-[#111115] border border-white/10 p-6 space-y-4 h-fit"
        >
          <h2 className="font-display text-2xl text-[#F5F2EB]">Profile Details</h2>
          {msg && <p className="text-xs text-[#E5C77B]">{msg}</p>}
          <div>
            <label htmlFor="pf-name" className="block text-xs text-[#C8C1B4] mb-1">Full name</label>
            <input
              id="pf-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg bg-[#141419] border border-white/15 px-3.5 py-2 text-sm text-[#F5F2EB]"
              required
            />
          </div>
          <div>
            <label htmlFor="pf-email" className="block text-xs text-[#C8C1B4] mb-1">Email</label>
            <input
              id="pf-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg bg-[#141419] border border-white/15 px-3.5 py-2 text-sm text-[#F5F2EB]"
            />
          </div>
          <div>
            <label htmlFor="pf-phone" className="block text-xs text-[#C8C1B4] mb-1">Phone</label>
            <input
              id="pf-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg bg-[#141419] border border-white/15 px-3.5 py-2 text-sm text-[#F5F2EB] font-mono-tabular"
            />
          </div>
          <div>
            <label htmlFor="pf-addr" className="block text-xs text-[#C8C1B4] mb-1">Default address</label>
            <textarea
              id="pf-addr"
              rows={2}
              value={defaultAddress}
              onChange={(e) => setDefaultAddress(e.target.value)}
              className="w-full rounded-lg bg-[#141419] border border-white/15 px-3.5 py-2 text-sm text-[#F5F2EB]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B]"
          >
            {saving ? 'Saving…' : 'Save Profile'}
          </button>
        </form>

        {/* Orders, Reservations & Review */}
        <div className="lg:col-span-7 space-y-6">
          {/* Orders */}
          <div className="rounded-2xl bg-[#111115] border border-white/10 p-6">
            <h2 className="font-display text-2xl text-[#F5F2EB] mb-4">Order History</h2>
            {orders.length === 0 ? (
              <p className="text-sm text-[#C8C1B4]">No orders placed yet.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {orders.slice(0, 6).map((ord) => (
                  <div key={ord.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-mono-tabular text-sm text-[#E5C77B] font-semibold">
                        {ord.orderNumber}
                      </p>
                      <p className="text-xs text-[#C8C1B4] capitalize">
                        {ord.status.replace(/_/g, ' ')} · {formatINR(ord.total)} · {ord.paymentMethod.toUpperCase()} ({ord.paymentStatus})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onTrackOrder(ord.id)}
                      className="px-3.5 py-1.5 rounded-lg border border-[#C9A24B]/50 text-[#E5C77B] text-xs font-semibold hover:bg-[#C9A24B]/10"
                    >
                      Track Live
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reservations */}
          <div className="rounded-2xl bg-[#111115] border border-white/10 p-6">
            <h2 className="font-display text-2xl text-[#F5F2EB] mb-4">Table Reservations</h2>
            {bookings.length === 0 ? (
              <p className="text-sm text-[#C8C1B4]">No reservations found.</p>
            ) : (
              <div className="space-y-3">
                {bookings.map((bk) => (
                  <div key={bk.id} className="rounded-xl bg-[#16161C] border border-white/10 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-mono-tabular text-sm text-[#E5C77B]">{bk.passCode}</p>
                        <p className="text-xs text-[#C8C1B4]">
                          {bk.tableCode} · {bk.date} · {bk.timeSlot} · {bk.partySize} guests · {bk.status}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setOpenQrId(openQrId === bk.id ? null : bk.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/15 text-xs text-[#F5F2EB] hover:border-[#C9A24B]"
                        >
                          <QrCode className="w-3.5 h-3.5 text-[#C9A24B]" />
                          QR Pass
                        </button>
                        {bk.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => handleCancelBooking(bk.id)}
                            className="px-3 py-1.5 rounded-lg text-xs text-red-300 border border-red-500/30 hover:bg-red-950/40"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                    {openQrId === bk.id && (
                      <div className="mt-4 pt-4 border-t border-white/10 flex justify-center">
                        <div className="p-3 bg-white rounded-lg">
                          <QRCodeSVG
                            value={JSON.stringify({
                              pass: bk.passCode,
                              table: bk.tableCode,
                              date: bk.date,
                              slot: bk.timeSlot,
                            })}
                            size={128}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Share Review */}
          <form onSubmit={handleReviewSubmit} className="rounded-2xl bg-[#111115] border border-white/10 p-6 space-y-3.5">
            <h2 className="font-display text-2xl text-[#F5F2EB]">Share Your Dining Experience</h2>
            {reviewMsg && <p className="text-xs text-[#E5C77B]">{reviewMsg}</p>}
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} stars`}
                  onClick={() => setRating(star)}
                  className="p-1"
                >
                  <Star
                    className={`w-5 h-5 ${
                      star <= rating ? 'fill-[#C9A24B] text-[#C9A24B]' : 'text-[#52525B]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <input
              type="text"
              value={dishName}
              onChange={(e) => setDishName(e.target.value)}
              placeholder="Favorite dish (optional)"
              className="w-full rounded-lg bg-[#141419] border border-white/15 px-3.5 py-2 text-sm text-[#F5F2EB]"
            />
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tell future guests about your meal or delivery…"
              className="w-full rounded-lg bg-[#141419] border border-white/15 px-3.5 py-2 text-sm text-[#F5F2EB]"
              required
            />
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#C9A24B] text-[#09090B] text-xs font-semibold hover:bg-[#E5C77B]"
            >
              Publish Review
            </button>
          </form>

          {/* Payment References */}
          {payments.length > 0 && (
            <div className="rounded-2xl bg-[#111115] border border-white/10 p-6">
              <h2 className="font-display text-xl text-[#F5F2EB] mb-3">Payment References</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[#A8A29E] border-b border-white/10">
                    <tr>
                      <th className="py-2 pr-4">Reference</th>
                      <th className="py-2 pr-4">Method</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono-tabular">
                    {payments.map((pay) => (
                      <tr key={pay.id}>
                        <td className="py-2 pr-4 text-[#E5C77B]">{pay.reference}</td>
                        <td className="py-2 pr-4 uppercase">{pay.method}</td>
                        <td className="py-2 pr-4 capitalize">{pay.status}</td>
                        <td className="py-2 text-right">{formatINR(pay.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
