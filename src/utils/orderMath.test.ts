import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOrderTotals,
  canTransitionOrderStage,
  computeBearingDegrees,
  estimateArrivalMinutesFromDistance,
  getNextOrderStage,
  getOrderStageIndex,
  haversineDistanceKm,
  isValidEmail,
  normalizePhoneE164,
  ORDER_STAGES,
} from './orderMath';

test('order stage state machine enforces valid 9-stage progression', () => {
  assert.equal(ORDER_STAGES.length, 9);
  assert.equal(canTransitionOrderStage('order_placed', 'restaurant_accepted'), true);
  assert.equal(canTransitionOrderStage('order_placed', 'rejected'), true);
  assert.equal(canTransitionOrderStage('order_placed', 'delivered'), false);
  assert.equal(canTransitionOrderStage('restaurant_accepted', 'food_preparing'), true);
  assert.equal(canTransitionOrderStage('food_preparing', 'food_ready'), true);
  assert.equal(canTransitionOrderStage('food_preparing', 'ready_for_pickup'), true);
  assert.equal(canTransitionOrderStage('food_ready', 'partner_assigned'), true);
  assert.equal(canTransitionOrderStage('ready_for_pickup', 'partner_assigned'), true);
  assert.equal(canTransitionOrderStage('partner_assigned', 'picked_up'), true);
  assert.equal(canTransitionOrderStage('picked_up', 'out_for_delivery'), true);
  assert.equal(canTransitionOrderStage('out_for_delivery', 'arriving'), true);
  assert.equal(canTransitionOrderStage('arriving', 'delivered'), true);
  assert.equal(canTransitionOrderStage('delivered', 'food_preparing'), false);

  assert.equal(getNextOrderStage('order_placed'), 'restaurant_accepted');
  assert.equal(getNextOrderStage('food_preparing'), 'food_ready');
  assert.equal(getNextOrderStage('food_ready'), 'partner_assigned');
  assert.equal(getNextOrderStage('partner_assigned'), 'picked_up');
  assert.equal(getNextOrderStage('picked_up'), 'out_for_delivery');
  assert.equal(getNextOrderStage('out_for_delivery'), 'arriving');
  assert.equal(getNextOrderStage('arriving'), 'delivered');
  assert.equal(getNextOrderStage('delivered'), null);

  assert.equal(getOrderStageIndex('ready_for_pickup'), 3);
  assert.equal(getOrderStageIndex('food_ready'), 3);
  assert.equal(getOrderStageIndex('delivered'), 8);
  assert.equal(getOrderStageIndex('rejected'), -1);
});

test('pricing computes subtotal, percent coupon, GST, free delivery threshold, and loyalty points', () => {
  const result = calculateOrderTotals(
    [
      { unitPrice: 540, quantity: 2 }, // 1080
      { unitPrice: 320, quantity: 1 }, // 320
    ],
    'delivery',
    {
      code: 'ROYAL15',
      discountType: 'percent',
      discountValue: 15,
      minOrderAmount: 1000,
      active: true,
    }
  );
  assert.equal(result.subtotal, 1400);
  assert.equal(result.discount, 210);
  assert.equal(result.tax, 59.5); // 5% of 1190
  assert.equal(result.deliveryFee, 0); // >= 999
  assert.equal(result.total, 1249.5);
  assert.equal(result.loyaltyPointsEarned, 59); // floor(1190 / 20)
  assert.equal(result.itemCount, 3);
});

test('pricing applies flat delivery fee under threshold and waives for pickup/dine-in', () => {
  const delivery = calculateOrderTotals([{ unitPrice: 450, quantity: 1 }], 'delivery');
  assert.equal(delivery.deliveryFee, 69);
  assert.equal(delivery.tax, 22.5);
  assert.equal(delivery.total, 541.5);

  const pickup = calculateOrderTotals([{ unitPrice: 450, quantity: 1 }], 'pickup');
  assert.equal(pickup.deliveryFee, 0);
  assert.equal(pickup.total, 472.5);
});

test('haversine distance, bearing, and ETA compute realistically for Hyderabad coordinates', () => {
  const jubileeHills = { lat: 17.4319, lng: 78.4071 };
  const banjaraHills = { lat: 17.4156, lng: 78.4347 };
  const distKm = haversineDistanceKm(jubileeHills, banjaraHills);
  assert.ok(distKm > 3.0 && distKm < 4.0, `Expected ~3.4km, got ${distKm}`);
  const eta = estimateArrivalMinutesFromDistance(distKm);
  assert.ok(eta >= 7 && eta <= 12, `Expected ~9 min ETA, got ${eta}`);

  const northBearing = computeBearingDegrees({ lat: 17.4, lng: 78.4 }, { lat: 17.5, lng: 78.4 });
  assert.ok(northBearing < 1 || northBearing > 359, `Expected ~0 deg north, got ${northBearing}`);
  const eastBearing = computeBearingDegrees({ lat: 17.4, lng: 78.4 }, { lat: 17.4, lng: 78.5 });
  assert.ok(eastBearing > 89 && eastBearing < 91, `Expected ~90 deg east, got ${eastBearing}`);
  const southEast = computeBearingDegrees(jubileeHills, banjaraHills);
  assert.ok(southEast > 110 && southEast < 140, `Expected ~122 deg SE, got ${southEast}`);
});

test('phone E.164 normalization and email validation', () => {
  assert.equal(normalizePhoneE164('98480 11223'), '+919848011223');
  assert.equal(normalizePhoneE164('+91 98480-11223'), '+919848011223');
  assert.equal(normalizePhoneE164('919848011223'), '+919848011223');
  assert.equal(normalizePhoneE164('12345'), null);

  assert.equal(isValidEmail('guest@reddyanna.in'), true);
  assert.equal(isValidEmail('not-an-email'), false);
});
