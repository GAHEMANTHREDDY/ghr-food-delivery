import { useEffect, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, MapPin, Moon, Navigation, Sun } from 'lucide-react';
import type { DeliveryLocationRecord } from '../lib/types';
import {
  computeBearingDegrees,
  estimateArrivalMinutesFromDistance,
  haversineDistanceKm,
  RESTAURANT_LOCATION,
} from '../utils/orderMath';
import { DeliveryBike3D } from './DeliveryBike3D';

interface LiveDeliveryMapProps {
  restaurantLat?: number;
  restaurantLng?: number;
  destinationLat?: number;
  destinationLng?: number;
  destinationLabel?: string;
  liveLocation: DeliveryLocationRecord | null;
  orderStatus?: string;
}

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

function RoutePolyline({
  origin,
  destination,
  darkTheme,
  onMetrics,
}: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  darkTheme: boolean;
  onMetrics: (metrics: { distanceKm: number; durationMin: number; routeBearing?: number } | null) => void;
}) {
  const map = useMap();
  const routesLibrary = useMapsLibrary('routes');

  useEffect(() => {
    if (!map || !routesLibrary) return;

    const directionsService = new routesLibrary.DirectionsService();
    const directionsRenderer = new routesLibrary.DirectionsRenderer({
      map,
      suppressMarkers: true,
      polylineOptions: {
        strokeColor: darkTheme ? '#E5C77B' : '#9E771E',
        strokeOpacity: 0.92,
        strokeWeight: 5,
      },
    });

    let cancelled = false;
    type DirectionsRouteResult = {
      routes: Array<{
        legs: Array<{
          distance?: { value?: number };
          duration?: { value?: number };
        }>;
        overview_path?: Array<{ lat: () => number; lng: () => number }>;
      }>;
    };

    const gmaps = (window as unknown as {
      google?: {
        maps?: {
          TravelMode?: { DRIVING: string };
          DirectionsStatus?: { OK: string };
        };
      };
    }).google?.maps;

    directionsService.route(
      {
        origin,
        destination,
        travelMode: (gmaps?.TravelMode?.DRIVING ?? 'DRIVING') as never,
      },
      (result: DirectionsRouteResult | null, status: string) => {
        if (cancelled) return;
        const okStatus = gmaps?.DirectionsStatus?.OK ?? 'OK';
        if (status === okStatus && result) {
          directionsRenderer.setDirections(result as never);
          const leg = result.routes[0]?.legs[0];
          const path = result.routes[0]?.overview_path;
          let routeBearing: number | undefined;
          if (path && path.length >= 2) {
            routeBearing = computeBearingDegrees(
              { lat: path[0].lat(), lng: path[0].lng() },
              { lat: path[1].lat(), lng: path[1].lng() }
            );
          }
          if (leg?.distance?.value && leg?.duration?.value) {
            onMetrics({
              distanceKm: leg.distance.value / 1000,
              durationMin: Math.max(1, Math.ceil(leg.duration.value / 60)),
              routeBearing,
            });
          } else {
            onMetrics(null);
          }
        } else {
          directionsRenderer.setDirections({ routes: [] } as never);
          onMetrics(null);
        }
      }
    );

    return () => {
      cancelled = true;
      directionsRenderer.setMap(null);
    };
  }, [map, routesLibrary, origin.lat, origin.lng, destination.lat, destination.lng, darkTheme, onMetrics]);

  return null;
}

export function LiveDeliveryMap({
  restaurantLat = RESTAURANT_LOCATION.lat,
  restaurantLng = RESTAURANT_LOCATION.lng,
  destinationLat,
  destinationLng,
  destinationLabel = 'Delivery Destination',
  liveLocation,
  orderStatus,
}: LiveDeliveryMapProps) {
  const [darkMap, setDarkMap] = useState(true);
  const [routeMetrics, setRouteMetrics] = useState<{
    distanceKm: number;
    durationMin: number;
    routeBearing?: number;
  } | null>(null);

  const hasPartnerGps =
    Boolean(liveLocation) &&
    liveLocation!.consentGranted &&
    liveLocation!.sharingActive &&
    Number.isFinite(liveLocation!.lat) &&
    Number.isFinite(liveLocation!.lng);

  const hasDest =
    typeof destinationLat === 'number' &&
    typeof destinationLng === 'number' &&
    Number.isFinite(destinationLat) &&
    Number.isFinite(destinationLng);

  const origin = hasPartnerGps
    ? { lat: liveLocation!.lat, lng: liveLocation!.lng }
    : { lat: restaurantLat, lng: restaurantLng };

  const center = hasPartnerGps
    ? { lat: liveLocation!.lat, lng: liveLocation!.lng }
    : hasDest
      ? { lat: destinationLat!, lng: destinationLng! }
      : { lat: restaurantLat, lng: restaurantLng };

  const fallbackDistanceKm = hasDest
    ? haversineDistanceKm(origin, { lat: destinationLat!, lng: destinationLng! })
    : null;

  const displayDistanceKm = routeMetrics?.distanceKm ?? fallbackDistanceKm;
  const displayEtaMinutes =
    routeMetrics?.durationMin ??
    (fallbackDistanceKm !== null ? estimateArrivalMinutesFromDistance(fallbackDistanceKm) : null);

  // Heading strictly derives from real device GPS heading, else actual route bearing
  const bikeHeadingDeg =
    hasPartnerGps && typeof liveLocation?.heading === 'number' && Number.isFinite(liveLocation.heading)
      ? liveLocation.heading
      : routeMetrics?.routeBearing ??
        (hasDest
          ? computeBearingDegrees(origin, { lat: destinationLat!, lng: destinationLng! })
          : 40);

  const lastUpdateTime =
    hasPartnerGps && liveLocation?.updatedAt?.toDate
      ? liveLocation.updatedAt.toDate().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : null;

  return (
    <div className="rounded-2xl overflow-hidden border border-[#C9A24B]/30 bg-[#111115]">
      <div className="grid grid-cols-1 xl:grid-cols-12">
        {/* Google Map + Real Route Polyline */}
        <div className="xl:col-span-8 h-[340px] md:h-[400px] w-full relative bg-[#0B0B0E]">
          {!MAPS_API_KEY ? (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center">
              <MapPin className="w-8 h-8 text-[#C9A24B] mb-3" />
              <p className="text-sm font-medium text-[#F5F2EB] mb-1">Google Maps Key Not Configured</p>
              <p className="text-xs text-[#C8C1B4] max-w-sm">
                Add <span className="font-mono-tabular text-[#E5C77B]">VITE_GOOGLE_MAPS_API_KEY</span> to
                display the live GPS tracking map and route.
              </p>
            </div>
          ) : (
            <>
              <APIProvider apiKey={MAPS_API_KEY} language="en" region="IN">
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  colorScheme={darkMap ? 'DARK' : 'LIGHT'}
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  defaultCenter={center}
                  center={center}
                  defaultZoom={14}
                  gestureHandling="greedy"
                  disableDefaultUI={false}
                  style={{ width: '100%', height: '100%' }}
                >
                  {/* Restaurant Kitchen Location */}
                  <AdvancedMarker
                    position={{ lat: restaurantLat, lng: restaurantLng }}
                    title="REDDY ANNA RESTAURANT — Jubilee Hills"
                  >
                    <Pin background="#09090B" borderColor="#C9A24B" glyphColor="#E5C77B" glyphText="R" />
                  </AdvancedMarker>

                  {/* Customer Destination (when coordinates saved) */}
                  {hasDest && (
                    <AdvancedMarker
                      position={{ lat: destinationLat!, lng: destinationLng! }}
                      title={destinationLabel}
                    >
                      <Pin background="#1F2937" borderColor="#F5F2EB" glyphColor="#F5F2EB" glyphText="D" />
                    </AdvancedMarker>
                  )}

                  {/* Real Live Delivery Partner GPS Marker (only when explicitly shared with consent) */}
                  {hasPartnerGps && (
                    <AdvancedMarker
                      position={{ lat: liveLocation!.lat, lng: liveLocation!.lng }}
                      title={`Rider: ${liveLocation!.partnerName || 'Delivery Partner'}`}
                    >
                      <div
                        className="w-10 h-10 rounded-full bg-[#C9A24B] border-2 border-[#09090B] shadow-xl flex items-center justify-center"
                        style={{ transform: `rotate(${bikeHeadingDeg}deg)` }}
                      >
                        <Navigation className="w-5 h-5 text-[#09090B] fill-[#09090B]" />
                      </div>
                    </AdvancedMarker>
                  )}

                  {/* Actual road route polyline from origin to customer destination */}
                  {hasDest && (
                    <RoutePolyline
                      origin={origin}
                      destination={{ lat: destinationLat!, lng: destinationLng! }}
                      darkTheme={darkMap}
                      onMetrics={setRouteMetrics}
                    />
                  )}
                </GoogleMap>
              </APIProvider>

              {/* Dark / Light Map Theme Toggle */}
              <button
                type="button"
                onClick={() => setDarkMap((prev) => !prev)}
                className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B]/85 backdrop-blur-sm border border-[#C9A24B]/35 text-[11px] font-medium text-[#F5E6BF] hover:border-[#C9A24B]"
              >
                {darkMap ? <Sun className="w-3.5 h-3.5 text-[#E5C77B]" /> : <Moon className="w-3.5 h-3.5 text-[#E5C77B]" />}
                {darkMap ? 'Light Map' : 'Dark Map'}
              </button>
            </>
          )}
        </div>

        {/* Interactive 3D Delivery Motorcycle Monitor */}
        <div className="xl:col-span-4 border-t xl:border-t-0 xl:border-l border-white/10 bg-gradient-to-b from-[#141310] via-[#0E0E12] to-[#0A0A0D] flex flex-col justify-between p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#E5C77B]">
                3D Rider View
              </p>
              <p className="text-xs font-medium text-[#F5F2EB]">
                {orderStatus === 'delivered'
                  ? 'Delivery Complete'
                  : hasPartnerGps
                    ? 'Live GPS Active'
                    : 'Awaiting Partner GPS'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#18181F] border border-white/10 font-mono-tabular text-[10px] text-[#E5C77B]">
              <Compass className="w-3 h-3" />
              {Math.round(bikeHeadingDeg)}°
            </span>
          </div>

          <div className="h-[220px] xl:h-[260px] w-full rounded-xl overflow-hidden bg-[#09090B]/60 border border-[#C9A24B]/15">
            <DeliveryBike3D headingDeg={bikeHeadingDeg} isLiveMoving={hasPartnerGps} />
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-3 text-xs">
            <div className="rounded-lg bg-[#16161C] border border-white/10 p-2.5">
              <p className="text-[10px] text-[#A8A29E] uppercase tracking-wider">Remaining</p>
              <p className="font-mono-tabular text-sm font-semibold text-[#E5C77B] mt-0.5">
                {displayDistanceKm !== null ? `${displayDistanceKm.toFixed(1)} km` : '—'}
              </p>
            </div>
            <div className="rounded-lg bg-[#16161C] border border-white/10 p-2.5">
              <p className="text-[10px] text-[#A8A29E] uppercase tracking-wider">Route ETA</p>
              <p className="font-mono-tabular text-sm font-semibold text-[#F5F2EB] mt-0.5">
                {orderStatus === 'delivered'
                  ? 'Arrived'
                  : displayEtaMinutes !== null
                    ? `~${displayEtaMinutes} min`
                    : '—'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Honest Live GPS Telemetry Footer */}
      <div className="px-5 py-3.5 bg-[#0E0E12] border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[#C8C1B4]">
          <Navigation className="w-4 h-4 text-[#C9A24B] shrink-0" />
          {hasPartnerGps ? (
            <span>
              Live GPS shared with consent ·{' '}
              <span className="font-mono-tabular text-[#F5F2EB]">
                {liveLocation!.lat.toFixed(5)}, {liveLocation!.lng.toFixed(5)}
              </span>
              {typeof liveLocation!.accuracyMeters === 'number' && (
                <span> (±{Math.round(liveLocation!.accuracyMeters)}m)</span>
              )}
              {lastUpdateTime && <span> · Updated {lastUpdateTime}</span>}
            </span>
          ) : (
            <span>
              Awaiting delivery partner GPS consent — showing restaurant location
              {hasDest ? ' and actual delivery route.' : '.'}
            </span>
          )}
        </div>
        {routeMetrics && (
          <div className="text-[11px] text-[#E5C77B] font-medium">
            Google Maps Road Route
          </div>
        )}
      </div>
    </div>
  );
}
