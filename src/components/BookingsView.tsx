import { useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, Clock, Users } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { CustomerProfile, RestaurantTableRecord, TableBookingRecord } from '../lib/types';
import { createTableBooking } from '../lib/dbService';
import { normalizePhoneE164 } from '../utils/orderMath';

interface BookingsViewProps {
  tables: RestaurantTableRecord[];
  userUid: string | null;
  profile: CustomerProfile | null;
  onRequireLogin: () => void;
  onBookingCreated: (booking: TableBookingRecord) => void;
}

const TIME_SLOTS = ['12:30 PM', '1:30 PM', '7:00 PM', '8:00 PM', '9:00 PM', '10:00 PM'];

export function BookingsView({
  tables,
  userUid,
  profile,
  onRequireLogin,
  onBookingCreated,
}: BookingsViewProps) {
  const today = new Date().toISOString().split('T')[0];
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [date, setDate] = useState(today);
  const [timeSlot, setTimeSlot] = useState('8:00 PM');
  const [partySize, setPartySize] = useState(2);
  const [guestName, setGuestName] = useState(profile?.fullName || '');
  const [guestPhone, setGuestPhone] = useState(profile?.phone || '');
  const [occasion, setOccasion] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<TableBookingRecord | null>(null);

  const activeTables = tables.filter((t) => t.active);
  const selectedTable =
    activeTables.find((t) => t.id === selectedTableId) || activeTables[0] || null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!userUid) {
      onRequireLogin();
      return;
    }
    if (!selectedTable) {
      setError('No dining tables are currently available. Please ask admin to initialize tables.');
      return;
    }
    if (guestName.trim().length < 2) {
      setError('Please enter guest full name.');
      return;
    }
    const normalizedPhone = normalizePhoneE164(guestPhone);
    if (!normalizedPhone) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setSubmitting(true);
    try {
      const booking = await createTableBooking({
        customerId: userUid,
        guestName: guestName.trim(),
        guestPhone: normalizedPhone,
        tableId: selectedTable.id,
        tableCode: selectedTable.code,
        date,
        timeSlot,
        partySize,
        occasion: occasion.trim() || undefined,
      });
      setConfirmed(booking);
      onBookingCreated(booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to confirm reservation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-5 md:px-8 py-12 md:py-16">
      <div className="mb-10">
        <p className="text-xs tracking-[0.2em] uppercase text-[#E5C77B] mb-2">
          Jubilee Hills Dining Room
        </p>
        <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#F5F2EB]">
          Reserve a Table
        </h1>
        <p className="text-sm text-[#C8C1B4] mt-2 max-w-xl">
          Instant confirmation saved to our database with a scannable QR entry pass.
        </p>
      </div>

      {confirmed ? (
        <div className="max-w-lg mx-auto rounded-2xl bg-[#111115] border border-[#C9A24B]/40 p-8 text-center animate-scale-in">
          <CheckCircle2 className="w-10 h-10 text-[#C9A24B] mx-auto mb-3" />
          <h2 className="font-display text-3xl text-[#F5F2EB] mb-1">Reservation Confirmed</h2>
          <p className="text-xs text-[#C8C1B4] mb-6">
            Present this QR pass at our Jubilee Hills host desk upon arrival.
          </p>

          <div className="inline-block p-4 rounded-xl bg-white mb-5">
            <QRCodeSVG
              value={JSON.stringify({
                pass: confirmed.passCode,
                table: confirmed.tableCode,
                date: confirmed.date,
                slot: confirmed.timeSlot,
                guests: confirmed.partySize,
              })}
              size={180}
              bgColor="#FFFFFF"
              fgColor="#09090B"
            />
          </div>

          <p className="font-mono-tabular text-lg font-semibold text-[#E5C77B] mb-4">
            {confirmed.passCode}
          </p>

          <dl className="text-xs text-[#C8C1B4] space-y-1.5 border-t border-white/10 pt-4 mb-6">
            <div className="flex justify-between">
              <dt>Guest</dt>
              <dd className="text-[#F5F2EB]">{confirmed.guestName}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Table</dt>
              <dd className="font-mono-tabular text-[#F5F2EB]">{confirmed.tableCode}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Date &amp; Time</dt>
              <dd className="font-mono-tabular text-[#F5F2EB]">
                {confirmed.date} · {confirmed.timeSlot}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>Guests</dt>
              <dd className="font-mono-tabular text-[#F5F2EB]">{confirmed.partySize}</dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={() => setConfirmed(null)}
            className="px-5 py-2.5 rounded-xl border border-[#C9A24B]/50 text-[#E5C77B] text-xs font-semibold hover:bg-[#C9A24B]/10"
          >
            Book Another Table
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Table Selection Grid */}
          <div className="lg:col-span-6 space-y-4">
            <h2 className="font-display text-2xl text-[#F5F2EB]">Select Seating Zone</h2>
            {activeTables.length === 0 ? (
              <div className="rounded-2xl bg-[#111115] border border-white/10 p-8 text-sm text-[#C8C1B4]">
                No dining tables are published yet. An administrator can initialize the restaurant
                tables inside the Admin Console.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {activeTables.map((tbl) => {
                  const selected = selectedTable?.id === tbl.id;
                  return (
                    <button
                      key={tbl.id}
                      type="button"
                      onClick={() => setSelectedTableId(tbl.id)}
                      className={`text-left rounded-2xl p-5 border transition-colors ${
                        selected
                          ? 'bg-[#211C12] border-[#C9A24B]'
                          : 'bg-[#111115] border-white/10 hover:border-[#C9A24B]/40'
                      }`}
                    >
                      <p className="font-mono-tabular text-xs text-[#E5C77B] mb-1">{tbl.code}</p>
                      <p className="font-display text-lg text-[#F5F2EB]">{tbl.zone}</p>
                      <p className="text-xs text-[#C8C1B4] mt-2 inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#C9A24B]" />
                        <span>Up to {tbl.capacity} guests</span>
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Reservation Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-6 rounded-2xl bg-[#111115] border border-[#C9A24B]/25 p-6 md:p-7 space-y-4"
          >
            <h2 className="font-display text-2xl text-[#F5F2EB]">Booking Details</h2>

            {error && (
              <div role="alert" className="rounded-lg bg-red-950/60 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-200">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="bk-date" className="block text-xs text-[#C8C1B4] mb-1.5">
                  <Calendar className="w-3.5 h-3.5 inline mr-1 text-[#C9A24B]" />
                  Date
                </label>
                <input
                  id="bk-date"
                  type="date"
                  min={today}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl bg-[#141419] border border-white/15 px-3.5 py-2.5 text-sm text-[#F5F2EB] font-mono-tabular focus:border-[#C9A24B] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label htmlFor="bk-guests" className="block text-xs text-[#C8C1B4] mb-1.5">
                  <Users className="w-3.5 h-3.5 inline mr-1 text-[#C9A24B]" />
                  Party Size
                </label>
                <select
                  id="bk-guests"
                  value={partySize}
                  onChange={(e) => setPartySize(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#141419] border border-white/15 px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:border-[#C9A24B] focus:outline-none"
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'Guest' : 'Guests'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <p className="text-xs text-[#C8C1B4] mb-1.5">
                <Clock className="w-3.5 h-3.5 inline mr-1 text-[#C9A24B]" />
                Preferred Time Slot
              </p>
              <div className="grid grid-cols-3 gap-2">
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTimeSlot(slot)}
                    className={`py-2 rounded-lg text-xs font-mono-tabular border transition-colors ${
                      timeSlot === slot
                        ? 'bg-[#C9A24B] border-[#C9A24B] text-[#09090B] font-semibold'
                        : 'border-white/15 text-[#C8C1B4] hover:border-[#C9A24B]/50'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="bk-name" className="block text-xs text-[#C8C1B4] mb-1.5">
                  Guest Name
                </label>
                <input
                  id="bk-name"
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-xl bg-[#141419] border border-white/15 px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:border-[#C9A24B] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label htmlFor="bk-phone" className="block text-xs text-[#C8C1B4] mb-1.5">
                  Mobile Number
                </label>
                <input
                  id="bk-phone"
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="98480 11223"
                  className="w-full rounded-xl bg-[#141419] border border-white/15 px-3.5 py-2.5 text-sm text-[#F5F2EB] font-mono-tabular focus:border-[#C9A24B] focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="bk-occ" className="block text-xs text-[#C8C1B4] mb-1.5">
                Occasion (optional)
              </label>
              <input
                id="bk-occ"
                type="text"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                placeholder="Anniversary, Birthday, Business Dinner…"
                className="w-full rounded-xl bg-[#141419] border border-white/15 px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:border-[#C9A24B] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !selectedTable}
              className="w-full py-3 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B] disabled:opacity-60 transition-colors"
            >
              {submitting
                ? 'Confirming Reservation…'
                : userUid
                  ? 'Confirm & Generate QR Pass'
                  : 'Sign In to Reserve Table'}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
