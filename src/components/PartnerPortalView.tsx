import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Flag,
  LocateFixed,
  Navigation,
  PackageCheck,
  Square,
} from 'lucide-react';
import type { DeliveryPartnerRecord, OrderRecord } from '../lib/types';
import {
  publishPartnerGpsLocation,
  subscribePartnerOrders,
  updateOrderStatusByPartner,
} from '../lib/dbService';
import {
  estimateArrivalMinutesFromDistance,
  formatINR,
  haversineDistanceKm,
  ORDER_STAGES,
} from '../utils/orderMath';

interface PartnerPortalViewProps {
  partnerUid: string;
  partnerRecord: DeliveryPartnerRecord | null;
  partnerName: string;
}

export function PartnerPortalView({
  partnerUid,
  partnerRecord,
  partnerName,
}: PartnerPortalViewProps) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [consentChecked, setConsentChecked] = useState(false);
  const [sharingOrderId, setSharingOrderId] = useState<string | null>(null);
  const [lastCoords, setLastCoords] = useState<{ lat: number; lng: number; acc?: number } | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const watchIdRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = subscribePartnerOrders(partnerUid, setOrders, (err) => {
      setError(err instanceof Error ? err.message : 'Unable to load assigned deliveries.');
    });
    return () => {
      unsub();
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [partnerUid]);

  const stopGpsSharing = async (order?: OrderRecord) => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (order && lastCoords) {
      try {
        await publishPartnerGpsLocation({
          orderId: order.id,
          customerId: order.customerId,
          partnerId: partnerUid,
          partnerName: partnerRecord?.fullName || partnerName,
          lat: lastCoords.lat,
          lng: lastCoords.lng,
          consentGranted: consentChecked,
          sharingActive: false,
        });
      } catch {
        // non-blocking on stop
      }
    }
    setSharingOrderId(null);
    setNotice('Live GPS sharing stopped.');
  };

  const handleStageUpdate = async (
    order: OrderRecord,
    stage: 'picked_up' | 'arriving'
  ) => {
    setError('');
    setNotice('');
    try {
      await updateOrderStatusByPartner(order.id, stage, order.estimatedMinutes);
      setNotice(
        stage === 'picked_up'
          ? `Order ${order.orderNumber} marked as picked up from restaurant.`
          : `Customer notified that you are arriving for ${order.orderNumber}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update delivery stage.');
    }
  };

  const startLiveDelivery = async (order: OrderRecord) => {
    setError('');
    setNotice('');
    if (!consentChecked) {
      setError('Confirm customer location-sharing consent before starting live GPS updates.');
      return;
    }
    if (!navigator.geolocation) {
      setError('This device does not support browser GPS geolocation.');
      return;
    }

    try {
      await updateOrderStatusByPartner(order.id, 'out_for_delivery', order.estimatedMinutes ?? 25);
      setSharingOrderId(order.id);
      setNotice(`Live GPS started for order ${order.orderNumber}.`);

      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }

      watchIdRef.current = navigator.geolocation.watchPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const acc = pos.coords.accuracy;
          setLastCoords({ lat, lng, acc });
          setError('');

          let eta = order.estimatedMinutes;
          if (typeof order.destinationLat === 'number' && typeof order.destinationLng === 'number') {
            const dist = haversineDistanceKm(
              { lat, lng },
              { lat: order.destinationLat, lng: order.destinationLng }
            );
            eta = estimateArrivalMinutesFromDistance(dist);
          }

          try {
            await publishPartnerGpsLocation({
              orderId: order.id,
              customerId: order.customerId,
              partnerId: partnerUid,
              partnerName: partnerRecord?.fullName || partnerName,
              lat,
              lng,
              accuracyMeters: acc,
              heading: pos.coords.heading ?? undefined,
              consentGranted: true,
              sharingActive: true,
            });
            if (typeof eta === 'number') {
              await updateOrderStatusByPartner(order.id, 'out_for_delivery', eta);
            }
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Unable to publish GPS coordinate.');
          }
        },
        (geoErr) => {
          const msg =
            geoErr.code === geoErr.PERMISSION_DENIED
              ? 'Location permission denied. Enable GPS access in your browser settings and try again.'
              : geoErr.code === geoErr.POSITION_UNAVAILABLE
                ? 'GPS signal temporarily unavailable. Move outdoors or check device location services.'
                : `GPS error: ${geoErr.message}`;
          setError(msg);
          setSharingOrderId(null);
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start delivery.');
    }
  };

  const handleMarkDelivered = async (order: OrderRecord) => {
    setError('');
    try {
      await stopGpsSharing(order);
      await updateOrderStatusByPartner(order.id, 'delivered', 0);
      setNotice(`Order ${order.orderNumber} marked as delivered. Live GPS stopped.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark order delivered.');
    }
  };

  const getDirectionsUrl = (order: OrderRecord) => {
    const dest =
      typeof order.destinationLat === 'number' && typeof order.destinationLng === 'number'
        ? `${order.destinationLat},${order.destinationLng}`
        : encodeURIComponent(order.deliveryAddress);
    return `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=two-wheeler`;
  };

  return (
    <section className="max-w-5xl mx-auto px-5 md:px-8 py-12 md:py-16 space-y-8">
      <div>
        <p className="text-xs tracking-[0.2em] uppercase text-[#E5C77B] mb-2">
          Fleet Dispatch Portal
        </p>
        <h1 className="font-display text-4xl font-semibold text-[#F5F2EB]">
          Delivery Partner Console
        </h1>
        <p className="text-sm text-[#C8C1B4] mt-1">
          {partnerRecord
            ? `${partnerRecord.fullName} · ${partnerRecord.vehicleNumber}`
            : 'Assigned deliveries and real-time GPS sharing.'}
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-950/60 border border-red-500/40 p-4 text-xs text-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-xl bg-[#211C12] border border-[#C9A24B]/40 p-4 text-xs text-[#F3DFB0]">
          {notice}
        </div>
      )}

      <label className="flex items-start gap-3 rounded-2xl bg-[#111115] border border-[#C9A24B]/25 p-4 text-xs text-[#C8C1B4] cursor-pointer">
        <input
          type="checkbox"
          checked={consentChecked}
          onChange={(e) => setConsentChecked(e.target.checked)}
          className="mt-0.5 accent-[#C9A24B]"
        />
        <span>
          I confirm customer consent to share my real-time device GPS coordinates for the active
          delivery order only. I can revoke and stop sharing at any time, and sharing stops
          automatically once delivered.
        </span>
      </label>

      {orders.length === 0 ? (
        <div className="rounded-2xl bg-[#111115] border border-white/10 p-10 text-center text-sm text-[#C8C1B4]">
          No delivery orders are currently assigned to your account.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isSharing = sharingOrderId === order.id;
            const stageLabel =
              ORDER_STAGES.find((s) => s.key === (order.status === 'ready_for_pickup' ? 'food_ready' : order.status))?.label ||
              order.status.replace(/_/g, ' ');
            return (
              <div
                key={order.id}
                className="rounded-2xl bg-[#111115] border border-white/10 p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono-tabular text-base font-semibold text-[#E5C77B]">
                      {order.orderNumber}
                    </p>
                    <p className="text-sm text-[#F5F2EB]">{order.customerName}</p>
                    <p className="text-xs text-[#C8C1B4] mt-0.5">{order.deliveryAddress}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono-tabular text-sm text-[#F5F2EB]">
                      {formatINR(order.total)}
                    </p>
                    <p className="text-xs text-[#E5C77B]">{stageLabel}</p>
                  </div>
                </div>

                {isSharing && lastCoords && (
                  <p className="text-xs text-[#E5C77B] font-mono-tabular inline-flex items-center gap-1.5">
                    <LocateFixed className="w-3.5 h-3.5" />
                    Broadcasting real GPS: {lastCoords.lat.toFixed(5)}, {lastCoords.lng.toFixed(5)}
                    {typeof lastCoords.acc === 'number' && ` (±${Math.round(lastCoords.acc)}m)`}
                  </p>
                )}

                {order.status !== 'delivered' && order.status !== 'rejected' && (
                  <div className="flex flex-wrap gap-2.5 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => handleStageUpdate(order, 'picked_up')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#1A1A22] border border-white/15 text-[#F5F2EB] text-xs font-semibold hover:border-[#C9A24B]/50"
                    >
                      <PackageCheck className="w-4 h-4 text-[#E5C77B]" />
                      Picked Up
                    </button>

                    {!isSharing ? (
                      <button
                        type="button"
                        onClick={() => startLiveDelivery(order)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A24B] text-[#09090B] text-xs font-semibold hover:bg-[#E5C77B]"
                      >
                        <Navigation className="w-4 h-4" />
                        Start Delivery &amp; Share GPS
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => stopGpsSharing(order)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/20 text-[#F5F2EB] text-xs font-semibold hover:bg-white/5"
                      >
                        <Square className="w-3.5 h-3.5" />
                        Stop GPS Sharing
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleStageUpdate(order, 'arriving')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#1A1A22] border border-white/15 text-[#F5F2EB] text-xs font-semibold hover:border-[#C9A24B]/50"
                    >
                      <Flag className="w-4 h-4 text-[#E5C77B]" />
                      Arriving Soon
                    </button>

                    <a
                      href={getDirectionsUrl(order)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#C9A24B]/35 text-[#E5C77B] text-xs font-semibold hover:bg-[#C9A24B]/10"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Navigate
                    </a>

                    <button
                      type="button"
                      onClick={() => handleMarkDelivered(order)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-500/45 text-emerald-300 text-xs font-semibold hover:bg-emerald-950/35"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Mark Delivered
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
