import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Database, Edit3, Eye, EyeOff, Plus, Star, Trash2, Upload, X } from 'lucide-react';
import type {
  CouponRecord,
  CustomerProfile,
  DeliveryPartnerRecord,
  FoodItem,
  MenuCategory,
  OrderRecord,
  PaymentRecord,
  StaffMember,
  TableBookingRecord,
  WhatsAppCampaignRecord,
} from '../lib/types';
import {
  assignDeliveryPartnerToOrder,
  createWhatsAppCampaignAdmin,
  deleteFoodItemAdmin,
  fetchAdminDashboardData,
  initializeRestaurantCatalogAdmin,
  saveCouponAdmin,
  saveDeliveryPartnerAdmin,
  saveFoodItemAdmin,
  subscribeAllOrdersAdmin,
  updateBookingStatusAdmin,
  updateOrderStatusAdmin,
  uploadFoodImage,
} from '../lib/dbService';
import {
  formatINR,
  getNextOrderStage,
  ORDER_STAGES,
  type OrderStatus,
} from '../utils/orderMath';
import { IMAGES, MENU_PHOTO_PRESETS } from '../data/catalog';

interface AdminDashboardViewProps {
  adminUid: string;
  categories: MenuCategory[];
  foodItems: FoodItem[];
  coupons: CouponRecord[];
  onRefreshCatalog: () => void;
}

type AdminTab = 'orders' | 'menu' | 'bookings' | 'partners' | 'coupons' | 'campaigns' | 'records';

export function AdminDashboardView({
  adminUid,
  categories,
  foodItems,
  coupons,
  onRefreshCatalog,
}: AdminDashboardViewProps) {
  const [tab, setTab] = useState<AdminTab>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [bookings, setBookings] = useState<TableBookingRecord[]>([]);
  const [partners, setPartners] = useState<DeliveryPartnerRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [campaigns, setCampaigns] = useState<WhatsAppCampaignRecord[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);

  const [busy, setBusy] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Add / Edit Dish form
  const [editingDishId, setEditingDishId] = useState<string | null>(null);
  const [dishName, setDishName] = useState('');
  const [dishPrice, setDishPrice] = useState('220');
  const [dishCat, setDishCat] = useState(categories[0]?.id || 'cat-indian-meals');
  const [dishDesc, setDishDesc] = useState('');
  const [dishImage, setDishImage] = useState(IMAGES.chickenBiryani);
  const [dishVeg, setDishVeg] = useState(false);
  const [dishAvailable, setDishAvailable] = useState(true);
  const [dishFeatured, setDishFeatured] = useState(false);
  const [dishPrep, setDishPrep] = useState('20');
  const [dishRating, setDishRating] = useState('4.7');
  const [dishSpice, setDishSpice] = useState<FoodItem['spiceLevel']>('Royal Spice');

  // Add Delivery Partner form
  const [pUid, setPUid] = useState('');
  const [pName, setPName] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pVehicle, setPVehicle] = useState('');

  // Add Coupon form
  const [cCode, setCCode] = useState('');
  const [cType, setCType] = useState<'percent' | 'flat'>('percent');
  const [cVal, setCVal] = useState('10');
  const [cMin, setCMin] = useState('500');
  const [cDesc, setCDesc] = useState('');

  // WhatsApp campaign form
  const [campTitle, setCampTitle] = useState('');
  const [campAudience, setCampAudience] = useState('All Loyalty Members');
  const [campBody, setCampBody] = useState('');

  useEffect(() => {
    if (!editingDishId && categories.length > 0 && !categories.some((c) => c.id === dishCat)) {
      setDishCat(categories[0].id);
    }
  }, [categories, dishCat, editingDishId]);

  const loadAdminRecords = async () => {
    try {
      const data = await fetchAdminDashboardData();
      setBookings(data.bookings);
      setPartners(data.partners);
      setCustomers(data.customers);
      setPayments(data.payments);
      setCampaigns(data.campaigns);
      setStaff(data.staff);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to load admin records.');
    }
  };

  useEffect(() => {
    const unsub = subscribeAllOrdersAdmin(setOrders, (error) => {
      setErr(error instanceof Error ? error.message : 'Order subscription error.');
    });
    loadAdminRecords();
    return unsub;
  }, []);

  const resetDishForm = () => {
    setEditingDishId(null);
    setDishName('');
    setDishPrice('220');
    setDishCat(categories[0]?.id || 'cat-indian-meals');
    setDishDesc('');
    setDishImage(IMAGES.chickenBiryani);
    setDishVeg(false);
    setDishAvailable(true);
    setDishFeatured(false);
    setDishPrep('20');
    setDishRating('4.7');
    setDishSpice('Royal Spice');
  };

  const handleStartEditDish = (item: FoodItem) => {
    setEditingDishId(item.id);
    setDishName(item.name);
    setDishPrice(String(item.price));
    setDishCat(item.categoryId);
    setDishDesc(item.description);
    setDishImage(item.imageUrl || IMAGES.chickenBiryani);
    setDishVeg(item.isVeg);
    setDishAvailable(item.available);
    setDishFeatured(item.featured);
    setDishPrep(String(item.prepMinutes || 20));
    setDishRating(String(typeof item.rating === 'number' ? item.rating : 4.7));
    setDishSpice(item.spiceLevel || 'Royal Spice');
    setErr('');
    setMsg(`Editing "${item.name}". Update fields and click Save Changes.`);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImage(true);
    setErr('');
    setMsg('');
    try {
      const idBase = editingDishId || dishName || 'dish';
      const downloadUrl = await uploadFoodImage(file, idBase);
      setDishImage(downloadUrl);
      setMsg('Image compressed to WebP and uploaded to Firebase Storage. Save the dish to persist it.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not upload image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleInitCatalog = async () => {
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await initializeRestaurantCatalogAdmin();
      onRefreshCatalog();
      setMsg(
        'Catalog initialized: 5 categories, 25 dishes with unique photographs, 6 dining tables, and 2 coupons saved to Firestore.'
      );
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to initialize catalog.');
    } finally {
      setBusy(false);
    }
  };

  const handleOrderTransition = async (order: OrderRecord, next: OrderStatus) => {
    setErr('');
    try {
      await updateOrderStatusAdmin(order, next);
      setMsg(`Order ${order.orderNumber} updated to ${next.replace(/_/g, ' ')}.`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to update order status.');
    }
  };

  const handleAssignPartner = async (order: OrderRecord, partnerId: string) => {
    const partner = partners.find((p) => p.uid === partnerId);
    if (!partner) return;
    setErr('');
    try {
      await assignDeliveryPartnerToOrder(order.id, partner, order.status);
      setMsg(`Assigned ${partner.fullName} to order ${order.orderNumber}.`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to assign partner.');
    }
  };

  const handleSaveDish = async (e: FormEvent) => {
    e.preventDefault();
    if (!dishName.trim()) return;
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const id =
        editingDishId ||
        `food-${dishName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}-${Date.now().toString(36).slice(-4)}`;
      await saveFoodItemAdmin({
        id,
        categoryId: dishCat || categories[0]?.id || 'cat-indian-meals',
        name: dishName.trim(),
        description: dishDesc.trim() || 'Freshly prepared signature dish from our kitchen.',
        price: Math.max(0, Number(dishPrice) || 0),
        imageUrl: dishImage.trim() || IMAGES.chickenBiryani,
        isVeg: dishVeg,
        spiceLevel: dishSpice,
        prepMinutes: Math.max(1, Math.min(180, Number(dishPrep) || 20)),
        rating: Math.max(0, Math.min(5, Number(dishRating) || 4.7)),
        featured: dishFeatured,
        available: dishAvailable,
      });
      setMsg(editingDishId ? `Updated "${dishName.trim()}" in Firestore.` : `Added "${dishName.trim()}" to Firestore.`);
      resetDishForm();
      onRefreshCatalog();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not save dish.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAvailability = async (item: FoodItem) => {
    setErr('');
    try {
      await saveFoodItemAdmin({
        id: item.id,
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
        available: !item.available,
      });
      setMsg(`${item.name} is now ${!item.available ? 'Available' : 'Unavailable'}.`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not toggle availability.');
    }
  };

  const handleAddPartner = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await saveDeliveryPartnerAdmin({
        uid: pUid,
        fullName: pName,
        phone: pPhone,
        vehicleNumber: pVehicle,
        active: true,
      });
      setPUid('');
      setPName('');
      setPPhone('');
      setPVehicle('');
      await loadAdminRecords();
      setMsg('Delivery partner saved.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to save partner.');
    }
  };

  const handleAddCoupon = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const code = cCode.trim().toUpperCase();
      await saveCouponAdmin({
        id: code,
        code,
        description: cDesc.trim() || 'Special privilege discount.',
        discountType: cType,
        discountValue: Number(cVal),
        minOrderAmount: Number(cMin),
        active: true,
      });
      setCCode('');
      setCDesc('');
      onRefreshCatalog();
      setMsg(`Coupon ${code} saved.`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to save coupon.');
    }
  };

  const handleCreateCampaign = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createWhatsAppCampaignAdmin({
        title: campTitle,
        audience: campAudience,
        messageTemplate: campBody,
        status: 'draft',
        createdBy: adminUid,
      });
      setCampTitle('');
      setCampBody('');
      await loadAdminRecords();
      setMsg('WhatsApp campaign draft saved.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to create campaign.');
    }
  };

  const presetMatches = MENU_PHOTO_PRESETS.some((p) => p.url === dishImage);

  return (
    <section className="max-w-7xl mx-auto px-5 md:px-8 py-12 md:py-16 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#E5C77B] mb-2">
            Restaurant Operations Console
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#F5F2EB]">
            Admin Dashboard
          </h1>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleInitCatalog}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A24B] text-[#09090B] text-xs font-semibold hover:bg-[#E5C77B] disabled:opacity-60"
        >
          <Database className="w-4 h-4" />
          {busy ? 'Syncing…' : 'Initialize Menu & Tables (25 Dishes)'}
        </button>
      </div>

      {msg && (
        <div role="status" className="rounded-xl bg-[#211C12] border border-[#C9A24B]/40 p-3.5 text-xs text-[#F3DFB0]">
          {msg}
        </div>
      )}
      {err && (
        <div role="alert" className="rounded-xl bg-red-950/60 border border-red-500/40 p-3.5 text-xs text-red-200">
          {err}
        </div>
      )}

      {/* Admin KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Orders', val: orders.filter((o) => o.status !== 'delivered' && o.status !== 'rejected').length },
          { label: 'Menu Items', val: foodItems.length },
          { label: 'Reservations', val: bookings.length },
          { label: 'Customers', val: customers.length },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl bg-[#111115] border border-white/10 p-5">
            <p className="text-xs text-[#C8C1B4]">{kpi.label}</p>
            <p className="font-mono-tabular text-3xl font-semibold text-[#E5C77B] mt-1">{kpi.val}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-white/10">
        {(
          [
            ['orders', 'Orders'],
            ['menu', `Menu CRUD (${foodItems.length})`],
            ['bookings', 'Bookings'],
            ['partners', 'Partners'],
            ['coupons', 'Coupons'],
            ['campaigns', 'WhatsApp'],
            ['records', 'DB Records'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              tab === id ? 'bg-[#C9A24B] text-[#09090B]' : 'text-[#C8C1B4] hover:text-[#F5F2EB]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Orders Tab */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <p className="text-sm text-[#C8C1B4]">No orders received yet.</p>
          ) : (
            orders.map((ord) => {
              const nextStage = getNextOrderStage(ord.status);
              return (
                <div key={ord.id} className="rounded-2xl bg-[#111115] border border-white/10 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-mono-tabular text-base font-semibold text-[#E5C77B]">
                        {ord.orderNumber}
                      </p>
                      <p className="text-xs text-[#C8C1B4]">
                        {ord.customerName} · {ord.orderType} · {ord.deliveryAddress}
                      </p>
                      {ord.deliveryPartnerName && (
                        <p className="text-[11px] text-[#E5C77B] mt-0.5">
                          Rider: {ord.deliveryPartnerName} ({ord.deliveryPartnerPhone || '—'})
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="font-mono-tabular text-base font-semibold text-[#F5F2EB]">
                        {formatINR(ord.total)}
                      </p>
                      <p className="text-xs text-[#E5C77B] capitalize">
                        {ORDER_STAGES.find((s) => s.key === (ord.status === 'ready_for_pickup' ? 'food_ready' : ord.status))?.label ||
                          ord.status.replace(/_/g, ' ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
                    {nextStage && (
                      <button
                        type="button"
                        onClick={() => handleOrderTransition(ord, nextStage)}
                        className="px-3.5 py-2 rounded-lg bg-[#C9A24B] text-[#09090B] text-xs font-semibold hover:bg-[#E5C77B]"
                      >
                        Move to: {ORDER_STAGES.find((s) => s.key === nextStage)?.label || nextStage}
                      </button>
                    )}
                    {ord.status === 'order_placed' && (
                      <button
                        type="button"
                        onClick={() => handleOrderTransition(ord, 'rejected')}
                        className="px-3.5 py-2 rounded-lg border border-red-500/40 text-red-300 text-xs font-semibold hover:bg-red-950/40"
                      >
                        Reject Order
                      </button>
                    )}
                    {partners.length > 0 && ord.status !== 'delivered' && ord.status !== 'rejected' && (
                      <select
                        aria-label={`Assign partner to ${ord.orderNumber}`}
                        value={ord.deliveryPartnerId || ''}
                        onChange={(e) => handleAssignPartner(ord, e.target.value)}
                        className="rounded-lg bg-[#18181F] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB]"
                      >
                        <option value="">Assign partner…</option>
                        {partners.map((p) => (
                          <option key={p.uid} value={p.uid}>
                            {p.fullName} ({p.vehicleNumber})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Menu CRUD Tab */}
      {tab === 'menu' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSaveDish}
            className="lg:col-span-4 rounded-2xl bg-[#111115] border border-white/10 p-5 space-y-3 h-fit"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl text-[#F5F2EB]">
                {editingDishId ? 'Edit Dish' : 'Add Dish'}
              </h2>
              {editingDishId && (
                <button
                  type="button"
                  onClick={resetDishForm}
                  className="inline-flex items-center gap-1 text-[11px] text-[#C8C1B4] hover:text-[#F5F2EB]"
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
            </div>

            <input
              type="text"
              required
              placeholder="Dish name"
              value={dishName}
              onChange={(e) => setDishName(e.target.value)}
              className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB]"
            />

            <select
              value={dishCat}
              onChange={(e) => setDishCat(e.target.value)}
              className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB]"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="text-[10px] text-[#A8A29E] mb-1 block">Price (₹)</span>
                <input
                  type="number"
                  required
                  min="1"
                  value={dishPrice}
                  onChange={(e) => setDishPrice(e.target.value)}
                  className="w-full rounded-lg bg-[#141419] border border-white/15 px-2.5 py-2 text-xs text-[#F5F2EB] font-mono-tabular"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-[#A8A29E] mb-1 block">Prep (min)</span>
                <input
                  type="number"
                  min="1"
                  max="180"
                  value={dishPrep}
                  onChange={(e) => setDishPrep(e.target.value)}
                  className="w-full rounded-lg bg-[#141419] border border-white/15 px-2.5 py-2 text-xs text-[#F5F2EB] font-mono-tabular"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-[#A8A29E] mb-1 block">Rating (0–5)</span>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="5"
                  value={dishRating}
                  onChange={(e) => setDishRating(e.target.value)}
                  className="w-full rounded-lg bg-[#141419] border border-white/15 px-2.5 py-2 text-xs text-[#F5F2EB] font-mono-tabular"
                />
              </label>
            </div>

            <select
              value={dishSpice}
              onChange={(e) => setDishSpice(e.target.value as FoodItem['spiceLevel'])}
              className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB]"
            >
              <option value="Mild">Mild</option>
              <option value="Medium">Medium</option>
              <option value="Royal Spice">Royal Spice</option>
              <option value="Signature Fiery">Signature Fiery</option>
            </select>

            <textarea
              rows={2}
              placeholder="Description"
              value={dishDesc}
              onChange={(e) => setDishDesc(e.target.value)}
              className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB]"
            />

            {/* Image Preview, Upload & Preset Picker */}
            <div className="space-y-2 pt-1">
              <label className="block text-[11px] text-[#C8C1B4]">Dish Photograph</label>
              {dishImage && (
                <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#18181F] border border-white/10">
                  <img src={dishImage} alt="Dish preview" className="w-full h-full object-cover" />
                </div>
              )}

              <label className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#1A1A22] border border-[#C9A24B]/35 text-[11px] font-medium text-[#E5C77B] hover:bg-[#242018] cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                {uploadingImage ? 'Uploading WebP…' : 'Upload Photo to Firebase Storage'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  disabled={uploadingImage}
                  className="sr-only"
                />
              </label>

              <select
                value={presetMatches ? dishImage : '__custom__'}
                onChange={(e) => {
                  if (e.target.value !== '__custom__') setDishImage(e.target.value);
                }}
                className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB]"
              >
                {MENU_PHOTO_PRESETS.map((p) => (
                  <option key={p.url} value={p.url}>
                    Preset: {p.label}
                  </option>
                ))}
                <option value="__custom__">Uploaded / Custom URL</option>
              </select>

              <input
                type="text"
                placeholder="Or paste https:// image URL"
                value={dishImage}
                onChange={(e) => setDishImage(e.target.value)}
                className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-[11px] text-[#F5F2EB]"
              />
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1 text-xs text-[#C8C1B4]">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={dishVeg}
                  onChange={(e) => setDishVeg(e.target.checked)}
                  className="accent-[#C9A24B]"
                />
                Veg
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={dishAvailable}
                  onChange={(e) => setDishAvailable(e.target.checked)}
                  className="accent-[#C9A24B]"
                />
                Available
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={dishFeatured}
                  onChange={(e) => setDishFeatured(e.target.checked)}
                  className="accent-[#C9A24B]"
                />
                Featured
              </label>
            </div>

            <button
              type="submit"
              disabled={busy || uploadingImage}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#C9A24B] text-[#09090B] text-xs font-semibold hover:bg-[#E5C77B] disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              {editingDishId ? 'Save Changes' : 'Save Dish'}
            </button>
          </form>

          <div className="lg:col-span-8 space-y-2">
            {foodItems.length === 0 ? (
              <div className="rounded-2xl bg-[#111115] border border-white/10 p-10 text-center text-sm text-[#C8C1B4]">
                No food items in Firestore yet. Click &ldquo;Initialize Menu &amp; Tables (25 Dishes)&rdquo; above to populate all 25 dishes.
              </div>
            ) : (
              foodItems.map((item) => {
                const catName =
                  categories.find((c) => c.id === item.categoryId)?.name || 'Menu';
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl bg-[#111115] border p-3.5 flex items-center justify-between gap-4 transition-colors ${
                      item.available ? 'border-white/10' : 'border-white/5 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-16 h-12 rounded-lg object-cover shrink-0 bg-[#18181F]"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-[#F5F2EB] truncate">
                            {item.name}
                          </p>
                          {!item.available && (
                            <span className="text-[10px] uppercase tracking-wider text-amber-300">
                              Sold Out
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#C8C1B4] font-mono-tabular flex flex-wrap items-center gap-1.5">
                          <span className="text-[#E5C77B]">{formatINR(item.price)}</span>
                          <span>·</span>
                          <span>{catName}</span>
                          <span>·</span>
                          <span>{item.isVeg ? 'Veg' : 'Non-Veg'}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Star className="w-3 h-3 fill-[#E5C77B] text-[#E5C77B]" />
                            {(typeof item.rating === 'number' ? item.rating : 4.7).toFixed(1)}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Toggle availability for ${item.name}`}
                        title={item.available ? 'Mark unavailable' : 'Mark available'}
                        onClick={() => handleToggleAvailability(item)}
                        className="p-2 rounded-lg text-[#C8C1B4] border border-white/15 hover:text-[#E5C77B] hover:border-[#C9A24B]/40"
                      >
                        {item.available ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit ${item.name}`}
                        onClick={() => handleStartEditDish(item)}
                        className="p-2 rounded-lg text-[#E5C77B] border border-[#C9A24B]/30 hover:bg-[#242018]"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${item.name}`}
                        onClick={async () => {
                          await deleteFoodItemAdmin(item.id);
                          if (editingDishId === item.id) resetDishForm();
                          onRefreshCatalog();
                          setMsg(`Deleted "${item.name}".`);
                        }}
                        className="p-2 rounded-lg text-red-300 border border-red-500/30 hover:bg-red-950/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Bookings Tab */}
      {tab === 'bookings' && (
        <div className="space-y-3">
          {bookings.length === 0 ? (
            <p className="text-sm text-[#C8C1B4]">No table reservations yet.</p>
          ) : (
            bookings.map((bk) => (
              <div key={bk.id} className="rounded-xl bg-[#111115] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono-tabular text-sm text-[#E5C77B]">{bk.passCode} · {bk.tableCode}</p>
                  <p className="text-xs text-[#C8C1B4]">{bk.guestName} ({bk.guestPhone}) · {bk.date} {bk.timeSlot} · {bk.partySize} guests</p>
                </div>
                <select
                  value={bk.status}
                  onChange={async (e) => {
                    await updateBookingStatusAdmin(bk.id, e.target.value as 'confirmed' | 'seated' | 'completed' | 'cancelled');
                    loadAdminRecords();
                  }}
                  className="rounded-lg bg-[#18181F] border border-white/15 px-3 py-1.5 text-xs text-[#F5F2EB]"
                >
                  <option value="confirmed">confirmed</option>
                  <option value="seated">seated</option>
                  <option value="completed">completed</option>
                  <option value="cancelled">cancelled</option>
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {/* Delivery Partners Tab */}
      {tab === 'partners' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleAddPartner} className="lg:col-span-5 rounded-2xl bg-[#111115] border border-white/10 p-5 space-y-3 h-fit">
            <h2 className="font-display text-xl text-[#F5F2EB]">Register Delivery Partner</h2>
            <input type="text" required placeholder="Firebase User UID" value={pUid} onChange={(e) => setPUid(e.target.value)} className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB] font-mono-tabular" />
            <input type="text" required placeholder="Full name" value={pName} onChange={(e) => setPName(e.target.value)} className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB]" />
            <input type="tel" required placeholder="Phone (+91...)" value={pPhone} onChange={(e) => setPPhone(e.target.value)} className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB] font-mono-tabular" />
            <input type="text" required placeholder="Vehicle number (TS09...)" value={pVehicle} onChange={(e) => setPVehicle(e.target.value)} className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB] font-mono-tabular" />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#C9A24B] text-[#09090B] text-xs font-semibold">Save Partner</button>
          </form>
          <div className="lg:col-span-7 space-y-2">
            {partners.map((p) => (
              <div key={p.uid} className="rounded-xl bg-[#111115] border border-white/10 p-4">
                <p className="text-sm font-semibold text-[#F5F2EB]">{p.fullName}</p>
                <p className="text-xs text-[#C8C1B4] font-mono-tabular">{p.phone} · {p.vehicleNumber} · UID: {p.uid}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Coupons Tab */}
      {tab === 'coupons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleAddCoupon} className="lg:col-span-5 rounded-2xl bg-[#111115] border border-white/10 p-5 space-y-3 h-fit">
            <h2 className="font-display text-xl text-[#F5F2EB]">Create Coupon</h2>
            <input type="text" required placeholder="CODE (e.g. ROYAL20)" value={cCode} onChange={(e) => setCCode(e.target.value.toUpperCase())} className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB] font-mono-tabular" />
            <select value={cType} onChange={(e) => setCType(e.target.value as 'percent' | 'flat')} className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB]">
              <option value="percent">Percent (%)</option>
              <option value="flat">Flat (INR)</option>
            </select>
            <input type="number" required placeholder="Discount value" value={cVal} onChange={(e) => setCVal(e.target.value)} className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB] font-mono-tabular" />
            <input type="number" required placeholder="Min order (INR)" value={cMin} onChange={(e) => setCMin(e.target.value)} className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB] font-mono-tabular" />
            <input type="text" placeholder="Description" value={cDesc} onChange={(e) => setCDesc(e.target.value)} className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB]" />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#C9A24B] text-[#09090B] text-xs font-semibold">Save Coupon</button>
          </form>
          <div className="lg:col-span-7 space-y-2">
            {coupons.map((c) => (
              <div key={c.code} className="rounded-xl bg-[#111115] border border-white/10 p-4">
                <p className="font-mono-tabular text-sm font-semibold text-[#E5C77B]">{c.code}</p>
                <p className="text-xs text-[#C8C1B4]">{c.description} · Min {formatINR(c.minOrderAmount)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* WhatsApp Campaigns Tab */}
      {tab === 'campaigns' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleCreateCampaign} className="lg:col-span-5 rounded-2xl bg-[#111115] border border-white/10 p-5 space-y-3 h-fit">
            <h2 className="font-display text-xl text-[#F5F2EB]">WhatsApp Campaign Draft</h2>
            <input type="text" required placeholder="Campaign title" value={campTitle} onChange={(e) => setCampTitle(e.target.value)} className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB]" />
            <input type="text" required placeholder="Audience segment" value={campAudience} onChange={(e) => setCampAudience(e.target.value)} className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB]" />
            <textarea rows={3} required placeholder="Message template…" value={campBody} onChange={(e) => setCampBody(e.target.value)} className="w-full rounded-lg bg-[#141419] border border-white/15 px-3 py-2 text-xs text-[#F5F2EB]" />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#C9A24B] text-[#09090B] text-xs font-semibold">Save Draft</button>
          </form>
          <div className="lg:col-span-7 space-y-2">
            {campaigns.map((cp) => (
              <div key={cp.id} className="rounded-xl bg-[#111115] border border-white/10 p-4">
                <p className="text-sm font-semibold text-[#F5F2EB]">{cp.title}</p>
                <p className="text-xs text-[#E5C77B]">{cp.audience} · {cp.status}</p>
                <p className="text-xs text-[#C8C1B4] mt-1">{cp.messageTemplate}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Database Records Overview */}
      {tab === 'records' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-[#111115] border border-white/10 p-5">
            <h2 className="font-display text-xl text-[#F5F2EB] mb-3">Registered Customers ({customers.length})</h2>
            <div className="divide-y divide-white/5 text-xs">
              {customers.map((c) => (
                <div key={c.uid} className="py-2 flex justify-between gap-2">
                  <span>{c.fullName}</span>
                  <span className="text-[#C8C1B4] font-mono-tabular">{c.email || c.phone || c.uid.slice(0, 8)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl bg-[#111115] border border-white/10 p-5">
            <h2 className="font-display text-xl text-[#F5F2EB] mb-3">Payments &amp; Staff ({payments.length} / {staff.length})</h2>
            <div className="divide-y divide-white/5 text-xs font-mono-tabular">
              {payments.map((p) => (
                <div key={p.id} className="py-2 flex justify-between gap-2">
                  <span className="text-[#E5C77B]">{p.reference}</span>
                  <span>{formatINR(p.amount)} · {p.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
