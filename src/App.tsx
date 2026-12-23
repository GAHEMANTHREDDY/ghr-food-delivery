import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, testConnection } from './lib/firebase';
import {
  fetchCatalog,
  fetchDeliveryPartnerSelf,
  fetchReviews,
  fetchStaffSelf,
  subscribeCatalogRealtime,
  subscribeCustomerOrders,
  syncCustomerProfile,
} from './lib/dbService';
import type {
  AppView,
  CartItem,
  CouponRecord,
  CustomerProfile,
  CustomerReviewRecord,
  DeliveryPartnerRecord,
  FoodItem,
  MenuCategory,
  OrderRecord,
  RestaurantTableRecord,
} from './lib/types';
import { RESTAURANT_LOCATION } from './utils/orderMath';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginExperience } from './components/LoginExperience';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { MenuView } from './components/MenuView';
import { OrderTrackingView } from './components/OrderTrackingView';
import { BookingsView } from './components/BookingsView';
import { AccountView } from './components/AccountView';
import { PartnerPortalView } from './components/PartnerPortalView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { CartDrawer } from './components/CartDrawer';

export default function App() {
  const skipIntro =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [partnerRecord, setPartnerRecord] = useState<DeliveryPartnerRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [showLogin, setShowLogin] = useState(!skipIntro);
  const [view, setView] = useState<AppView>('home');
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [gmpQuotaReached, setGmpQuotaReached] = useState(false);
  const [dbOffline, setDbOffline] = useState(false);

  // Firestore collections
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [tables, setTables] = useState<RestaurantTableRecord[]>([]);
  const [reviews, setReviews] = useState<CustomerReviewRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [catData, revData] = await Promise.all([fetchCatalog(), fetchReviews()]);
      setCategories(catData.categories);
      setFoodItems(catData.foodItems);
      setCoupons(catData.coupons);
      setTables(catData.tables);
      setReviews(revData);
      setDbOffline(false);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (/client is offline|unavailable|could not reach/i.test(msg)) {
        setDbOffline(true);
      }
      console.warn('Catalog load issue:', error);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubCatalog: (() => void) | null = null;
    testConnection().then((ok) => {
      if (!active) return;
      setDbOffline(!ok);
      if (ok) {
        loadCatalog();
        unsubCatalog = subscribeCatalogRealtime({
          onCategories: (cats) => {
            if (active) setCategories(cats);
          },
          onFoodItems: (items) => {
            if (active) {
              setFoodItems(items);
              setCatalogLoading(false);
            }
          },
          onError: (err) => {
            console.warn('Realtime catalog listener issue:', err);
          },
        });
      } else {
        setCatalogLoading(false);
      }
    });
    return () => {
      active = false;
      unsubCatalog?.();
    };
  }, [loadCatalog]);

  const handleRetryConnection = useCallback(async () => {
    setCatalogLoading(true);
    const ok = await testConnection(true);
    setDbOffline(!ok);
    if (ok) {
      await loadCatalog();
    } else {
      setCatalogLoading(false);
    }
  }, [loadCatalog]);

  useEffect(() => {
    const handler = () => setGmpQuotaReached(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const [prof, staffSelf, partnerSelf] = await Promise.all([
            syncCustomerProfile(nextUser.uid, {
              fullName: nextUser.displayName || nextUser.email?.split('@')[0] || 'Member',
              email: nextUser.email || undefined,
              phone: nextUser.phoneNumber || undefined,
            }),
            fetchStaffSelf(nextUser.uid),
            fetchDeliveryPartnerSelf(nextUser.uid),
          ]);
          setProfile(prof);
          setPartnerRecord(partnerSelf);
          const bootstrapped =
            nextUser.emailVerified && nextUser.email === BOOTSTRAPPED_ADMIN_EMAIL;
          setIsAdmin(
            bootstrapped ||
              (Boolean(staffSelf?.active) &&
                (staffSelf?.role === 'admin' || staffSelf?.role === 'manager'))
          );
        } catch (error) {
          console.error('Auth profile sync error:', error);
        }
      } else {
        setProfile(null);
        setPartnerRecord(null);
        setIsAdmin(false);
        setOrders([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = subscribeCustomerOrders(
      user.uid,
      (rows) => {
        setOrders(rows);
      },
      (err) => {
        console.error('Customer orders listener error:', err);
      }
    );
    return unsub;
  }, [authReady, user]);

  const handleAddToCart = (foodItem: FoodItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.foodItem.id === foodItem.id);
      if (idx === -1) return [...prev, { foodItem, quantity: 1 }];
      const next = [...prev];
      next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
      return next;
    });
    showToast(`${foodItem.name} added to order.`);
  };

  const handleUpdateQty = (foodItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.foodItem.id === foodItemId ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const cartCount = cart.reduce((sum, c) => sum + c.quantity, 0);

  const handleSignOut = async () => {
    await signOut(auth);
    setView('home');
    setShowLogin(true);
  };

  if (showLogin) {
    return (
      <ErrorBoundary>
        <LoginExperience
          onSuccess={(name) => {
            setShowLogin(false);
            setView('home');
            showToast(`Welcome back, ${name}.`);
          }}
          onExploreGuest={() => {
            setShowLogin(false);
            setView('home');
          }}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#09090B] text-[#F5F2EB]">
        {gmpQuotaReached && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {dbOffline && (
          <div
            role="status"
            className="bg-[#1B1710] border-b border-[#C9A24B]/40 text-[#F3DFB0] px-4 py-2 text-xs text-center flex items-center justify-center gap-3"
          >
            <span>Live database connection is temporarily unavailable. Check your internet connection.</span>
            <button
              type="button"
              onClick={handleRetryConnection}
              className="underline font-semibold text-[#E5C77B] hover:text-[#F5E6BF] whitespace-nowrap"
            >
              Retry Connection
            </button>
          </div>
        )}

        <Header
          currentView={view}
          onNavigate={setView}
          cartCount={cartCount}
          onOpenCart={() => setCartOpen(true)}
          isAdmin={isAdmin}
          isPartner={Boolean(partnerRecord?.active)}
          isSignedIn={Boolean(user)}
          onOpenLogin={() => setShowLogin(true)}
        />

        <main className="flex-1">
          {view === 'home' && (
            <HomeView
              featuredItems={foodItems.filter((i) => i.featured && i.available)}
              reviews={reviews}
              onNavigate={setView}
              onAddToCart={handleAddToCart}
            />
          )}

          {view === 'menu' && (
            <MenuView
              categories={categories}
              foodItems={foodItems}
              loading={catalogLoading}
              cart={cart}
              onAddToCart={handleAddToCart}
              onUpdateQty={handleUpdateQty}
              isAdmin={isAdmin}
              onOpenAdmin={() => setView('admin')}
            />
          )}

          {view === 'track' && (
            <OrderTrackingView
              orders={orders}
              selectedOrderId={selectedOrderId}
              onSelectOrder={setSelectedOrderId}
              isSignedIn={Boolean(user)}
              onOpenLogin={() => setShowLogin(true)}
              onOpenMenu={() => setView('menu')}
            />
          )}

          {view === 'bookings' && (
            <BookingsView
              tables={tables}
              userUid={user?.uid || null}
              profile={profile}
              onRequireLogin={() => setShowLogin(true)}
              onBookingCreated={(bk) => showToast(`Reservation ${bk.passCode} confirmed.`)}
            />
          )}

          {view === 'account' && user && (
            <AccountView
              profile={profile}
              userUid={user.uid}
              orders={orders}
              onTrackOrder={(orderId) => {
                setSelectedOrderId(orderId);
                setView('track');
              }}
              onProfileUpdated={(next) =>
                setProfile((prev) => (prev ? { ...prev, ...next } : prev))
              }
              onSignOut={handleSignOut}
              onReviewAdded={() => loadCatalog()}
            />
          )}

          {view === 'partner' && user && (
            <PartnerPortalView
              partnerUid={user.uid}
              partnerRecord={partnerRecord}
              partnerName={profile?.fullName || 'Partner'}
            />
          )}

          {view === 'admin' && user && isAdmin && (
            <AdminDashboardView
              adminUid={user.uid}
              categories={categories}
              foodItems={foodItems}
              coupons={coupons}
              onRefreshCatalog={loadCatalog}
            />
          )}
        </main>

        {/* Clean Luxury Footer */}
        <footer className="border-t border-white/10 bg-[#0B0B0E] mt-16">
          <div className="max-w-7xl mx-auto px-5 md:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
            <div>
              <p className="font-display text-xl gold-gradient-text font-semibold mb-2">
                REDDY ANNA RESTAURANT
              </p>
              <p className="text-xs text-[#A8A29E] leading-relaxed max-w-xs">
                {RESTAURANT_LOCATION.address}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-[#E5C77B] mb-3">
                Explore
              </p>
              <div className="flex flex-col items-start gap-2 text-xs text-[#C8C1B4]">
                <button type="button" onClick={() => setView('menu')} className="hover:text-[#F5F2EB]">Menu</button>
                <button type="button" onClick={() => setView('track')} className="hover:text-[#F5F2EB]">Live Tracking</button>
                <button type="button" onClick={() => setView('bookings')} className="hover:text-[#F5F2EB]">Table Reservations</button>
                <button type="button" onClick={() => setShowLogin(true)} className="hover:text-[#F5F2EB]">3D Entrance &amp; Login</button>
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-[#E5C77B] mb-3">
                Hours &amp; Desk
              </p>
              <p className="text-xs text-[#C8C1B4] mb-1">Monday – Sunday · 12:00 PM – 12:30 AM</p>
              <p className="text-xs text-[#C8C1B4] font-mono-tabular">{RESTAURANT_LOCATION.phone}</p>
            </div>
          </div>
          <div className="border-t border-white/5 py-4 text-center text-[11px] text-[#78716C]">
            © {new Date().getFullYear()} REDDY ANNA RESTAURANT. All rights reserved.
          </div>
        </footer>

        <CartDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          cart={cart}
          onUpdateQty={handleUpdateQty}
          onClearCart={() => setCart([])}
          coupons={coupons}
          userUid={user?.uid || null}
          profile={profile}
          onRequireLogin={() => setShowLogin(true)}
          onOrderPlaced={(order) => {
            setCartOpen(false);
            setSelectedOrderId(order.id);
            setView('track');
            showToast(`Order ${order.orderNumber} saved to database.`);
          }}
        />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-xl bg-[#181510] border border-[#C9A24B]/60 text-xs font-medium text-[#F5E6BF] shadow-2xl"
          >
            {toast}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
