import { ArrowRight, Star } from 'lucide-react';
import type { AppView, CustomerReviewRecord, FoodItem } from '../lib/types';
import { formatINR, RESTAURANT_LOCATION } from '../utils/orderMath';
import { IMAGES } from '../data/catalog';
import { DishImage } from './DishImage';

interface HomeViewProps {
  featuredItems: FoodItem[];
  reviews: CustomerReviewRecord[];
  onNavigate: (view: AppView) => void;
  onAddToCart: (item: FoodItem) => void;
}

export function HomeView({
  featuredItems,
  reviews,
  onNavigate,
  onAddToCart,
}: HomeViewProps) {
  const showcase = featuredItems.slice(0, 3);

  return (
    <div>
      {/* 1. Editorial Luxury Hero */}
      <section className="relative overflow-hidden border-b border-[#C9A24B]/15">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-14 md:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs tracking-[0.22em] uppercase text-[#E5C77B] mb-4">
              Jubilee Hills · Hyderabad
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.08] text-[#F5F2EB] mb-5 [text-wrap:balance]">
              Royal Hyderabadi &amp; South Indian{' '}
              <span className="gold-gradient-text italic font-medium">Craftsmanship</span>
            </h1>
            <p className="text-sm sm:text-base text-[#C8C1B4] leading-relaxed max-w-xl mb-8">
              Slow-sealed saffron biryanis, charcoal-fired kebabs, candlelit dining tables with
              scannable QR entry passes, and live GPS-tracked doorstep delivery.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('menu')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B] transition-colors"
              >
                <span>Order Online</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('bookings')}
                className="px-6 py-3 rounded-xl border border-[#C9A24B]/50 text-[#F5F2EB] text-sm font-medium hover:border-[#E5C77B] hover:bg-[#C9A24B]/10 transition-colors"
              >
                Reserve a Table
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-[#C9A24B]/25 bg-[#111115]">
              <DishImage
                src={IMAGES.heroDining}
                alt="REDDY ANNA RESTAURANT grand gold-arched dining hall"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Highlights Strip Below Split */}
        <div className="border-t border-white/10 bg-[#0D0D11]">
          <div className="max-w-7xl mx-auto px-5 md:px-8 py-6 grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
            <div>
              <p className="text-xs text-[#E5C77B] mb-0.5">Open Daily</p>
              <p className="font-mono-tabular text-[#F5F2EB]">12:00 PM – 12:30 AM</p>
            </div>
            <div>
              <p className="text-xs text-[#E5C77B] mb-0.5">Order Tracking</p>
              <p className="text-[#F5F2EB]">9-Stage 3D Live GPS Sync</p>
            </div>
            <div>
              <p className="text-xs text-[#E5C77B] mb-0.5">Dining Access</p>
              <p className="text-[#F5F2EB]">Instant QR Entry Passes</p>
            </div>
            <div>
              <p className="text-xs text-[#E5C77B] mb-0.5">Concierge Desk</p>
              <p className="font-mono-tabular text-[#F5F2EB]">{RESTAURANT_LOCATION.phone}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Collection Grid */}
      <section className="max-w-7xl mx-auto px-5 md:px-8 py-16 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#E5C77B] mb-2">
              Chef&apos;s Signatures
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#F5F2EB]">
              From Brass Handi &amp; Ember
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className="text-sm font-medium text-[#E5C77B] hover:underline inline-flex items-center gap-1.5"
          >
            <span>View Full Menu</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {showcase.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {showcase.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl bg-[#111115] border border-white/10 overflow-hidden flex flex-col hover:border-[#C9A24B]/45 transition-colors"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#18181F]">
                  <DishImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex flex-col flex-1">
                  <p className="text-xs text-[#C8C1B4] mb-1">
                    {item.isVeg ? 'Veg' : 'Non-Veg'} · {item.spiceLevel}
                  </p>
                  <h3 className="font-display text-xl font-semibold text-[#F5F2EB] mb-2">
                    {item.name}
                  </h3>
                  <p className="text-xs text-[#A8A29E] leading-relaxed mb-5 flex-1">
                    {item.description}
                  </p>
                  <div className="flex items-center justify-between pt-4 border-t border-white/10">
                    <span className="font-mono-tabular text-lg font-semibold text-[#E5C77B]">
                      {formatINR(item.price)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAddToCart(item)}
                      className="px-4 py-2 rounded-lg bg-[#C9A24B] text-[#09090B] text-xs font-semibold hover:bg-[#E5C77B]"
                    >
                      Add to Order
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {[
              { img: IMAGES.biryani, title: 'Nizami Dum Biryanis', sub: 'Sealed in hammered brass handis' },
              { img: IMAGES.tandoori, title: 'Charcoal Kebabs', sub: 'Smoked skewers & mint chutney' },
              { img: IMAGES.southIndian, title: 'South Indian Classics', sub: 'Crisp ghee roast & coastal curries' },
            ].map((card) => (
              <button
                key={card.title}
                type="button"
                onClick={() => onNavigate('menu')}
                className="text-left rounded-2xl bg-[#111115] border border-white/10 overflow-hidden hover:border-[#C9A24B]/45 transition-colors"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#18181F]">
                  <DishImage src={card.img} alt={card.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-5">
                  <h3 className="font-display text-xl text-[#F5F2EB]">{card.title}</h3>
                  <p className="text-xs text-[#C8C1B4] mt-1">{card.sub}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 3. Verified Guest Reviews */}
      {reviews.length > 0 && (
        <section className="border-t border-white/10 bg-[#0D0D11]">
          <div className="max-w-7xl mx-auto px-5 md:px-8 py-16">
            <p className="text-xs tracking-[0.2em] uppercase text-[#E5C77B] mb-2">
              Guest Reflections
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#F5F2EB] mb-8">
              Words From Our Table
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {reviews.slice(0, 3).map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-2xl bg-[#111115] border border-white/10 p-6 flex flex-col gap-3"
                >
                  <div className="flex items-center gap-0.5 text-[#C9A24B]">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-[#C9A24B]" />
                    ))}
                  </div>
                  <p className="text-sm text-[#F5F2EB] leading-relaxed flex-1">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                  <p className="text-xs text-[#C8C1B4]">
                    {rev.authorName}
                    {rev.dishName ? ` · ${rev.dishName}` : ''}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
