import { useEffect, useMemo, useState } from 'react';
import { Clock, Flame, Minus, Plus, Search, Star, X } from 'lucide-react';
import type { CartItem, FoodItem, MenuCategory } from '../lib/types';
import { formatINR } from '../utils/orderMath';
import { DishImage } from './DishImage';

interface MenuViewProps {
  categories: MenuCategory[];
  foodItems: FoodItem[];
  loading: boolean;
  cart: CartItem[];
  onAddToCart: (item: FoodItem) => void;
  onUpdateQty: (foodItemId: string, delta: number) => void;
  isAdmin: boolean;
  onOpenAdmin: () => void;
}

function DietIndicator({ isVeg }: { isVeg: boolean }) {
  return (
    <span
      title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      aria-label={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border shrink-0 ${
        isVeg ? 'border-emerald-400' : 'border-red-400'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          isVeg ? 'bg-emerald-400' : 'bg-red-400'
        }`}
      />
    </span>
  );
}

export function MenuView({
  categories,
  foodItems,
  loading,
  cart,
  onAddToCart,
  onUpdateQty,
  isAdmin,
  onOpenAdmin,
}: MenuViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'nonveg'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeDish, setActiveDish] = useState<FoodItem | null>(null);

  useEffect(() => {
    if (!activeDish) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveDish(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDish]);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active),
    [categories]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return foodItems.filter((item) => {
      if (!item.available) return false;
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) return false;
      if (dietFilter === 'veg' && !item.isVeg) return false;
      if (dietFilter === 'nonveg' && item.isVeg) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [foodItems, selectedCategory, dietFilter, searchQuery]);

  const getCartQty = (id: string) => cart.find((c) => c.foodItem.id === id)?.quantity ?? 0;

  return (
    <section className="max-w-7xl mx-auto px-5 md:px-8 py-12 md:py-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#E5C77B] mb-2">
            Live Firebase Catalog
          </p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#F5F2EB] [text-wrap:balance]">
            The Royal Menu
          </h1>
          <p className="text-sm text-[#C8C1B4] mt-2 max-w-xl">
            Prepared fresh upon order from our Jubilee Hills charcoal ovens, tandoor, and signature kitchen.
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#C9A24B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label="Search menu dishes"
            placeholder="Search biryani, dosa, pizza, shake…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl bg-[#111115] border border-white/15 pl-10 pr-4 py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#78716C] focus:border-[#C9A24B] focus:outline-none"
          />
        </div>
      </div>

      {/* Category & Diet Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 mb-8 border-b border-white/10">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#C9A24B] text-[#09090B]'
                : 'bg-[#111115] text-[#C8C1B4] hover:text-[#F5F2EB] border border-white/10'
            }`}
          >
            All Courses ({foodItems.filter((i) => i.available).length})
          </button>
          {activeCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === cat.id
                  ? 'bg-[#C9A24B] text-[#09090B]'
                  : 'bg-[#111115] text-[#C8C1B4] hover:text-[#F5F2EB] border border-white/10'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#141419] self-start shrink-0">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'veg', label: 'Veg' },
              { id: 'nonveg', label: 'Non-Veg' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setDietFilter(f.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                dietFilter === f.id
                  ? 'bg-[#26231C] text-[#E5C77B]'
                  : 'text-[#C8C1B4] hover:text-[#F5F2EB]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Loading / Empty / Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="rounded-2xl bg-[#111115] border border-white/10 overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-[#1A1A22]" />
              <div className="p-5 space-y-3">
                <div className="h-4 w-24 bg-[#1A1A22] rounded" />
                <div className="h-5 w-3/4 bg-[#1A1A22] rounded" />
                <div className="h-10 w-full bg-[#1A1A22] rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : foodItems.length === 0 ? (
        <div className="rounded-2xl bg-[#111115] border border-[#C9A24B]/25 p-12 text-center">
          <h2 className="font-display text-2xl text-[#F5F2EB] mb-2">
            Database Catalog Ready to Initialize
          </h2>
          <p className="text-sm text-[#C8C1B4] max-w-md mx-auto mb-6">
            The live Firestore menu collection is currently empty. Sign in as restaurant admin to
            publish all 25 dishes, 5 categories, 6 dining tables, and coupons directly to the database.
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-5 py-2.5 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B]"
            >
              Open Admin Console to Initialize Menu
            </button>
          )}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl bg-[#111115] border border-white/10 p-12 text-center">
          <p className="font-display text-xl text-[#F5F2EB] mb-1">No matching dishes found</p>
          <p className="text-sm text-[#C8C1B4]">Try clearing your search query or switching filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filteredItems.map((item) => {
            const qty = getCartQty(item.id);
            const catName =
              categories.find((c) => c.id === item.categoryId)?.name || 'Signature';
            const rating = typeof item.rating === 'number' ? item.rating : 4.7;
            return (
              <article
                key={item.id}
                className="group rounded-2xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/45 transition-all duration-200 hover:-translate-y-0.5 flex flex-col overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setActiveDish(item)}
                  className="aspect-[4/3] w-full overflow-hidden bg-[#18181F] block text-left relative cursor-pointer focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#C9A24B]"
                  aria-label={`View details for ${item.name}`}
                >
                  <DishImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#09090B]/80 backdrop-blur-sm border border-[#C9A24B]/30 text-[11px] font-mono-tabular font-semibold text-[#F5E6BF]">
                    <Star className="w-3 h-3 fill-[#E5C77B] text-[#E5C77B]" />
                    {rating.toFixed(1)}
                  </span>
                </button>

                <div className="p-5 flex flex-col flex-1">
                  <div className="flex items-center gap-2 text-xs text-[#C8C1B4] mb-1.5">
                    <DietIndicator isVeg={item.isVeg} />
                    <span>{catName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.spiceLevel}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveDish(item)}
                    className="text-left focus:outline-none"
                  >
                    <h3 className="font-display text-xl font-semibold text-[#F5F2EB] group-hover:text-[#E5C77B] transition-colors mb-2 leading-snug">
                      {item.name}
                    </h3>
                  </button>

                  <p className="text-xs text-[#A8A29E] leading-relaxed mb-5 flex-1 line-clamp-2">
                    {item.description}
                  </p>

                  <div className="flex items-center justify-between pt-4 border-t border-white/10 mt-auto">
                    <div>
                      <p className="font-mono-tabular text-lg font-semibold text-[#E5C77B]">
                        {formatINR(item.price)}
                      </p>
                      <p className="text-[11px] text-[#A8A29E] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{item.prepMinutes} min</span>
                      </p>
                    </div>

                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => onAddToCart(item)}
                        className="px-4 py-2 rounded-lg bg-[#C9A24B] text-[#09090B] text-xs font-semibold hover:bg-[#E5C77B] transition-colors whitespace-nowrap"
                      >
                        Add to Order
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 bg-[#18181F] rounded-lg p-1 border border-[#C9A24B]/40">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, -1)}
                          aria-label={`Remove one ${item.name}`}
                          className="w-7 h-7 rounded-md flex items-center justify-center text-[#F5F2EB] hover:bg-white/10"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono-tabular text-xs font-semibold w-5 text-center text-[#E5C77B]">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, 1)}
                          aria-label={`Add one more ${item.name}`}
                          className="w-7 h-7 rounded-md flex items-center justify-center text-[#F5F2EB] hover:bg-white/10"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Food Details Modal */}
      {activeDish && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeDish.name}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setActiveDish(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-[#111115] border border-[#C9A24B]/35 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] w-full bg-[#18181F]">
              <DishImage
                src={activeDish.imageUrl}
                alt={activeDish.name}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                aria-label="Close dish details"
                onClick={() => setActiveDish(null)}
                className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-[#09090B]/80 border border-white/15 flex items-center justify-center text-[#F5F2EB] hover:border-[#C9A24B] hover:text-[#E5C77B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 md:p-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#C8C1B4]">
                  <DietIndicator isVeg={activeDish.isVeg} />
                  <span>{activeDish.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {categories.find((c) => c.id === activeDish.categoryId)?.name || 'Signature'}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs text-[#E5C77B]">
                  <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold">
                    <Star className="w-3.5 h-3.5 fill-[#E5C77B] text-[#E5C77B]" />
                    {(typeof activeDish.rating === 'number' ? activeDish.rating : 4.7).toFixed(1)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#C8C1B4]">
                    <Clock className="w-3.5 h-3.5 text-[#C9A24B]" />
                    {activeDish.prepMinutes} min
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#C8C1B4]">
                    <Flame className="w-3.5 h-3.5 text-[#C9A24B]" />
                    {activeDish.spiceLevel}
                  </span>
                </div>
              </div>

              <div>
                <h2 className="font-display text-3xl font-semibold text-[#F5F2EB]">
                  {activeDish.name}
                </h2>
                <p className="text-sm text-[#C8C1B4] leading-relaxed mt-2">
                  {activeDish.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-white/10">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#A8A29E]">
                    Price per portion
                  </p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#E5C77B]">
                    {formatINR(activeDish.price)}
                  </p>
                </div>

                {getCartQty(activeDish.id) === 0 ? (
                  <button
                    type="button"
                    onClick={() => onAddToCart(activeDish)}
                    className="px-6 py-3 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B] transition-colors"
                  >
                    Add to Order · {formatINR(activeDish.price)}
                  </button>
                ) : (
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 bg-[#18181F] rounded-xl p-1.5 border border-[#C9A24B]/45">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(activeDish.id, -1)}
                        aria-label={`Remove one ${activeDish.name}`}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[#F5F2EB] hover:bg-white/10"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-mono-tabular text-sm font-semibold w-6 text-center text-[#E5C77B]">
                        {getCartQty(activeDish.id)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(activeDish.id, 1)}
                        aria-label={`Add one more ${activeDish.name}`}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[#F5F2EB] hover:bg-white/10"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-[#A8A29E]">Subtotal</p>
                      <p className="font-mono-tabular text-base font-semibold text-[#F5F2EB]">
                        {formatINR(activeDish.price * getCartQty(activeDish.id))}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
