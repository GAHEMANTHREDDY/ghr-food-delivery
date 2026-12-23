import { useEffect, useState } from 'react';
import { Check, Clock, MessageCircle, PhoneCall, Receipt, UserRound } from 'lucide-react';
import type { DeliveryLocationRecord, OrderRecord } from '../lib/types';
import { subscribeDeliveryLocation } from '../lib/dbService';
import {
  formatINR,
  getOrderStageIndex,
  ORDER_STAGES,
  RESTAURANT_LOCATION,
} from '../utils/orderMath';
import { LiveDeliveryMap } from './LiveDeliveryMap';

interface OrderTrackingViewProps {
  orders: OrderRecord[];
  selectedOrderId: string | null;
  onSelectOrder: (orderId: string) => void;
  isSignedIn: boolean;
  onOpenLogin: () => void;
  onOpenMenu: () => void;
}

export function OrderTrackingView({
  orders,
  selectedOrderId,
  onSelectOrder,
  isSignedIn,
  onOpenLogin,
  onOpenMenu,
}: OrderTrackingViewProps) {
  const activeOrder =
    orders.find((o) => o.id === selectedOrderId) || orders[0] || null;
  const [liveLoc, setLiveLoc] = useState<DeliveryLocationRecord | null>(null);

  useEffect(() => {
    if (!activeOrder) {
      setLiveLoc(null);
      return;
    }
    const unsub = subscribeDeliveryLocation(activeOrder.id, (loc) => {
      setLiveLoc(loc);
    });
    return unsub;
  }, [activeOrder?.id]);

  if (!isSignedIn) {
    return (
      <section className="max-w-3xl mx-auto px-5 md:px-8 py-20 text-center">
        <p className="text-xs tracking-[0.2em] uppercase text-[#E5C77B] mb-2">
          Live Order Tracking
        </p>
        <h1 className="font-display text-4xl font-semibold text-[#F5F2EB] mb-3">
          Sign In to Track Your Delivery
        </h1>
        <p className="text-sm text-[#C8C1B4] mb-8 max-w-md mx-auto">
          View real-time progress across all 9 delivery stages, our 3D delivery bike view, road
          route polyline, and live partner GPS coordinates.
        </p>
        <button
          type="button"
          onClick={onOpenLogin}
          className="px-6 py-3 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B]"
        >
          Sign In with OTP or Google
        </button>
      </section>
    );
  }

  if (orders.length === 0) {
    return (
      <section className="max-w-3xl mx-auto px-5 md:px-8 py-20 text-center">
        <Receipt className="w-10 h-10 text-[#C9A24B] mx-auto mb-4" />
        <h1 className="font-display text-3xl font-semibold text-[#F5F2EB] mb-2">
          No Active Orders Yet
        </h1>
        <p className="text-sm text-[#C8C1B4] mb-8 max-w-md mx-auto">
          Once you place an order from our menu, live updates and real-time 3D bike delivery
          tracking will appear here automatically.
        </p>
        <button
          type="button"
          onClick={onOpenMenu}
          className="px-6 py-3 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B]"
        >
          Explore Royal Menu
        </button>
      </section>
    );
  }

  const stageIdx = activeOrder ? getOrderStageIndex(activeOrder.status) : 0;
  const contactPhoneRaw = activeOrder?.deliveryPartnerPhone || RESTAURANT_LOCATION.phone;
  const contactPhoneDigits = contactPhoneRaw.replace(/[^\d]/g, '');
  const whatsappHref = `https://wa.me/${contactPhoneDigits}?text=${encodeURIComponent(
    `Hello, regarding my REDDY ANNA RESTAURANT order ${activeOrder?.orderNumber || ''}.`
  )}`;

  return (
    <section className="max-w-7xl mx-auto px-5 md:px-8 py-12 md:py-16">
      <div className="mb-10">
        <p className="text-xs tracking-[0.2em] uppercase text-[#E5C77B] mb-2">
          Real-Time Kitchen &amp; Fleet Sync
        </p>
        <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#F5F2EB]">
          Live Delivery Tracking
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Live 3D Bike Map + 9-Stage Timeline */}
        <div className="lg:col-span-8 space-y-6">
          {activeOrder && (
            <>
              {/* Real Google Maps Route + Animated 3D Delivery Bike */}
              <LiveDeliveryMap
                restaurantLat={activeOrder.restaurantLat}
                restaurantLng={activeOrder.restaurantLng}
                destinationLat={activeOrder.destinationLat}
                destinationLng={activeOrder.destinationLng}
                destinationLabel={activeOrder.deliveryAddress}
                liveLocation={liveLoc}
                orderStatus={activeOrder.status}
              />

              {/* Delivery Partner Card with Call & WhatsApp Buttons */}
              <div className="rounded-2xl bg-[#111115] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-full bg-[#1C1A15] border border-[#C9A24B]/40 flex items-center justify-center text-[#E5C77B]">
                    <UserRound className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs text-[#A8A29E]">Delivery Partner</p>
                    <p className="text-sm font-semibold text-[#F5F2EB]">
                      {activeOrder.deliveryPartnerName || 'Awaiting dispatch assignment'}
                    </p>
                    {activeOrder.deliveryPartnerPhone && (
                      <p className="text-xs text-[#C8C1B4] font-mono-tabular">
                        {activeOrder.deliveryPartnerPhone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href={`tel:${contactPhoneRaw.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#C9A24B]/50 text-[#E5C77B] text-xs font-semibold hover:bg-[#C9A24B]/10 transition-colors"
                  >
                    <PhoneCall className="w-4 h-4" />
                    {activeOrder.deliveryPartnerPhone ? 'Call Partner' : 'Call Restaurant'}
                  </a>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold hover:bg-emerald-600/30 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp
                  </a>
                </div>
              </div>

              {/* 9-Stage Tracking Timeline */}
              <div className="rounded-2xl bg-[#111115] border border-[#C9A24B]/25 p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-white/10">
                  <div>
                    <p className="text-xs text-[#C8C1B4]">Order Reference</p>
                    <p className="font-mono-tabular text-xl font-semibold text-[#E5C77B]">
                      {activeOrder.orderNumber}
                    </p>
                    <p className="text-xs text-[#A8A29E] mt-1">{activeOrder.deliveryAddress}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#C8C1B4]">Estimated Arrival</p>
                    <p className="font-mono-tabular text-lg font-semibold text-[#F5F2EB] inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[#C9A24B]" />
                      {activeOrder.status === 'delivered'
                        ? 'Delivered'
                        : activeOrder.status === 'rejected'
                          ? 'Cancelled'
                          : `~${activeOrder.estimatedMinutes ?? 35} min`}
                    </p>
                  </div>
                </div>

                {activeOrder.status === 'rejected' ? (
                  <div className="rounded-xl bg-red-950/50 border border-red-500/40 p-4 text-sm text-red-200">
                    This order was rejected by the restaurant kitchen. Please call{' '}
                    <span className="font-mono-tabular">{RESTAURANT_LOCATION.phone}</span> for
                    assistance.
                  </div>
                ) : (
                  <ol className="space-y-3.5">
                    {ORDER_STAGES.map((stage, idx) => {
                      const done = idx < stageIdx || activeOrder.status === 'delivered';
                      const current = idx === stageIdx && activeOrder.status !== 'delivered';
                      return (
                        <li key={stage.key} className="flex gap-4 items-start">
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border text-xs font-mono-tabular ${
                              done
                                ? 'bg-[#C9A24B] border-[#C9A24B] text-[#09090B]'
                                : current
                                  ? 'bg-[#262013] border-[#E5C77B] text-[#E5C77B]'
                                  : 'bg-[#18181F] border-white/15 text-[#78716C]'
                            }`}
                          >
                            {done ? <Check className="w-4 h-4" /> : stage.step}
                          </div>
                          <div className="flex-1 pt-0.5">
                            <p
                              className={`text-sm font-semibold ${
                                done || current ? 'text-[#F5F2EB]' : 'text-[#78716C]'
                              }`}
                            >
                              {stage.step}. {stage.label}
                              {current && (
                                <span className="ml-2 text-xs font-normal text-[#E5C77B]">
                                  · Current stage
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-[#A8A29E] mt-0.5">{stage.description}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right: Order History Selector */}
        <aside className="lg:col-span-4 rounded-2xl bg-[#111115] border border-white/10 p-5 space-y-3">
          <h2 className="font-display text-xl text-[#F5F2EB] pb-3 border-b border-white/10">
            Order History
          </h2>
          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {orders.map((ord) => {
              const selected = ord.id === activeOrder?.id;
              return (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => onSelectOrder(ord.id)}
                  className={`w-full text-left rounded-xl p-3.5 border transition-colors ${
                    selected
                      ? 'bg-[#211C12] border-[#C9A24B]'
                      : 'bg-[#16161C] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono-tabular text-xs font-semibold text-[#E5C77B]">
                      {ord.orderNumber}
                    </span>
                    <span className="font-mono-tabular text-xs text-[#F5F2EB]">
                      {formatINR(ord.total)}
                    </span>
                  </div>
                  <p className="text-xs text-[#C8C1B4] capitalize">
                    {ord.status.replace(/_/g, ' ')} · {ord.itemCount} items
                  </p>
                  <p className="text-[11px] text-[#78716C] truncate mt-0.5">
                    {ord.deliveryAddress}
                  </p>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </section>
  );
}
