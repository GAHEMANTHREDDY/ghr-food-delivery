export const IMAGES = {
  heroDining: '/src/assets/images/hero_dining_room_1798001552200.jpg',
  // 1. Indian Meals
  chickenBiryani: '/src/assets/images/dish_chicken_dum_biryani_1798003916911.jpg',
  muttonBiryani: '/src/assets/images/dish_hyderabadi_biryani_1798001550698.jpg',
  vegBiryani: '/src/assets/images/dish_paneer_dum_biryani_1798003919778.jpg',
  paneerButterMasala: '/src/assets/images/food_paneer_butter_masala_1798014073856.jpg',
  butterNaan: '/src/assets/images/food_butter_naan_1798014076737.jpg',
  // 2. Starters
  chicken65: '/src/assets/images/food_chicken_65_1798014077368.jpg',
  chilliChicken: '/src/assets/images/food_chilli_chicken_1798014075625.jpg',
  paneerTikka: '/src/assets/images/dish_paneer_tikka_1798003917861.jpg',
  gobiManchurian: '/src/assets/images/food_gobi_manchurian_1798014077345.jpg',
  crispyCorn: '/src/assets/images/food_crispy_corn_1798014107873.jpg',
  // 3. Fast Food
  chickenBurger: '/src/assets/images/food_chicken_burger_1798014107785.jpg',
  vegBurger: '/src/assets/images/food_veg_burger_1798014108078.jpg',
  chickenPizza: '/src/assets/images/food_chicken_pizza_1798014108298.jpg',
  vegPizza: '/src/assets/images/food_veg_pizza_1798014109599.jpg',
  frenchFries: '/src/assets/images/food_french_fries_1798014133095.jpg',
  // 4. South Indian Food
  masalaDosa: '/src/assets/images/food_masala_dosa_1798014132631.jpg',
  idliSambar: '/src/assets/images/food_idli_sambar_1798014134985.jpg',
  onionUttapam: '/src/assets/images/food_onion_uttapam_1798014132427.jpg',
  pooriMasala: '/src/assets/images/food_poori_masala_1798014130685.jpg',
  gheeRoastDosa: '/src/assets/images/dish_south_indian_feast_1798001553525.jpg',
  // 5. Drinks & Desserts
  freshLimeJuice: '/src/assets/images/food_fresh_lime_juice_1798014152921.jpg',
  mangoMilkshake: '/src/assets/images/food_mango_milkshake_1798014159477.jpg',
  chocolateMilkshake: '/src/assets/images/food_chocolate_milkshake_1798014157514.jpg',
  chocolateBrownie: '/src/assets/images/food_chocolate_brownie_1798014158377.jpg',
  iceCream: '/src/assets/images/food_ice_cream_1798014159281.jpg',
  // Legacy extras kept for backward-compatibility in admin preset picker
  biryani: '/src/assets/images/dish_hyderabadi_biryani_1798001550698.jpg',
  tandoori: '/src/assets/images/dish_tandoori_platter_1798001551259.jpg',
  butterChicken: '/src/assets/images/dish_butter_chicken_1798001553134.jpg',
  dalMakhani: '/src/assets/images/dish_dal_makhani_1798003919300.jpg',
  southIndian: '/src/assets/images/dish_south_indian_feast_1798001553525.jpg',
  gunturThali: '/src/assets/images/dish_guntur_thali_1798003919325.jpg',
  dessert: '/src/assets/images/dish_saffron_dessert_1798001551676.jpg',
};

export const MENU_PHOTO_PRESETS: Array<{ label: string; url: string }> = [
  { label: 'Chicken Biryani', url: IMAGES.chickenBiryani },
  { label: 'Mutton Biryani', url: IMAGES.muttonBiryani },
  { label: 'Veg Biryani', url: IMAGES.vegBiryani },
  { label: 'Paneer Butter Masala', url: IMAGES.paneerButterMasala },
  { label: 'Butter Naan', url: IMAGES.butterNaan },
  { label: 'Chicken 65', url: IMAGES.chicken65 },
  { label: 'Chilli Chicken', url: IMAGES.chilliChicken },
  { label: 'Paneer Tikka', url: IMAGES.paneerTikka },
  { label: 'Gobi Manchurian', url: IMAGES.gobiManchurian },
  { label: 'Crispy Corn', url: IMAGES.crispyCorn },
  { label: 'Chicken Burger', url: IMAGES.chickenBurger },
  { label: 'Veg Burger', url: IMAGES.vegBurger },
  { label: 'Chicken Pizza', url: IMAGES.chickenPizza },
  { label: 'Veg Pizza', url: IMAGES.vegPizza },
  { label: 'French Fries', url: IMAGES.frenchFries },
  { label: 'Masala Dosa', url: IMAGES.masalaDosa },
  { label: 'Idli Sambar', url: IMAGES.idliSambar },
  { label: 'Onion Uttapam', url: IMAGES.onionUttapam },
  { label: 'Poori Masala', url: IMAGES.pooriMasala },
  { label: 'Ghee Roast Dosa', url: IMAGES.gheeRoastDosa },
  { label: 'Fresh Lime Juice', url: IMAGES.freshLimeJuice },
  { label: 'Mango Milkshake', url: IMAGES.mangoMilkshake },
  { label: 'Chocolate Milkshake', url: IMAGES.chocolateMilkshake },
  { label: 'Chocolate Brownie', url: IMAGES.chocolateBrownie },
  { label: 'Ice Cream', url: IMAGES.iceCream },
];

export interface SeedCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
  active: boolean;
}

export interface SeedFoodItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  isVeg: boolean;
  spiceLevel: 'Mild' | 'Medium' | 'Royal Spice' | 'Signature Fiery';
  prepMinutes: number;
  rating: number;
  featured: boolean;
  available: boolean;
}

export interface SeedTable {
  id: string;
  code: string;
  zone: 'Grand Hall' | 'Candlelight Alcove' | 'Royal Terrace' | "Chef's Table";
  capacity: number;
  active: boolean;
}

export interface SeedCoupon {
  id: string;
  code: string;
  description: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  active: boolean;
}

/**
 * Initial 25-dish restaurant catalog template written to Firestore strictly via the explicit
 * Admin "Initialize Menu & Tables" action (never returned as hardcoded runtime fallback).
 */
export const SEED_CATEGORIES: SeedCategory[] = [
  {
    id: 'cat-indian-meals',
    slug: 'indian-meals',
    name: 'Indian Meals',
    description: 'Slow-cooked Hyderabadi biryanis, rich gravies, and warm tandoori breads.',
    sortOrder: 1,
    active: true,
  },
  {
    id: 'cat-starters',
    slug: 'starters',
    name: 'Starters',
    description: 'Crisp Indo-Chinese bites, charred tikkas, and fiery Andhra appetizers.',
    sortOrder: 2,
    active: true,
  },
  {
    id: 'cat-fast-food',
    slug: 'fast-food',
    name: 'Fast Food',
    description: 'Artisan burgers, oven-baked pizzas, and golden seasoned fries.',
    sortOrder: 3,
    active: true,
  },
  {
    id: 'cat-south-indian',
    slug: 'south-indian-food',
    name: 'South Indian Food',
    description: 'Classic ghee roast dosas, fluffy idlis, uttapams, and hot poori masala.',
    sortOrder: 4,
    active: true,
  },
  {
    id: 'cat-drinks-desserts',
    slug: 'drinks-desserts',
    name: 'Drinks & Desserts',
    description: 'Chilled fruit coolers, thick milkshakes, warm brownies, and ice cream.',
    sortOrder: 5,
    active: true,
  },
];

export const SEED_FOOD_ITEMS: SeedFoodItem[] = [
  // Indian Meals (1–5)
  {
    id: 'food-01-chicken-biryani',
    categoryId: 'cat-indian-meals',
    name: 'Chicken Biryani',
    description: 'Fragrant aged basmati layered with marinated chicken, saffron, caramelized onions, and fresh mint, served with mirchi ka salan and raita.',
    price: 220,
    imageUrl: IMAGES.chickenBiryani,
    isVeg: false,
    spiceLevel: 'Royal Spice',
    prepMinutes: 25,
    rating: 4.9,
    featured: true,
    available: true,
  },
  {
    id: 'food-02-mutton-biryani',
    categoryId: 'cat-indian-meals',
    name: 'Mutton Biryani',
    description: 'Slow-cooked Hyderabadi kacchi dum biryani with tender bone-in goat, saffron ghee, rose water, and toasted spices.',
    price: 280,
    imageUrl: IMAGES.muttonBiryani,
    isVeg: false,
    spiceLevel: 'Royal Spice',
    prepMinutes: 30,
    rating: 4.9,
    featured: true,
    available: true,
  },
  {
    id: 'food-03-veg-biryani',
    categoryId: 'cat-indian-meals',
    name: 'Veg Biryani',
    description: 'Aromatic basmati dum biryani studded with paneer cubes, garden vegetables, crispy birista, and whole garam masala.',
    price: 160,
    imageUrl: IMAGES.vegBiryani,
    isVeg: true,
    spiceLevel: 'Medium',
    prepMinutes: 20,
    rating: 4.6,
    featured: false,
    available: true,
  },
  {
    id: 'food-04-paneer-butter-masala',
    categoryId: 'cat-indian-meals',
    name: 'Paneer Butter Masala',
    description: 'Soft cottage cheese simmered in a velvety tomato-cashew butter gravy finished with cream and roasted kasuri methi.',
    price: 180,
    imageUrl: IMAGES.paneerButterMasala,
    isVeg: true,
    spiceLevel: 'Mild',
    prepMinutes: 18,
    rating: 4.8,
    featured: true,
    available: true,
  },
  {
    id: 'food-05-butter-naan',
    categoryId: 'cat-indian-meals',
    name: 'Butter Naan',
    description: 'Hand-stretched refined flour flatbread baked crisp in our charcoal clay oven and generously brushed with melted butter.',
    price: 40,
    imageUrl: IMAGES.butterNaan,
    isVeg: true,
    spiceLevel: 'Mild',
    prepMinutes: 8,
    rating: 4.7,
    featured: false,
    available: true,
  },

  // Starters (6–10)
  {
    id: 'food-06-chicken-65',
    categoryId: 'cat-starters',
    name: 'Chicken 65',
    description: 'Crispy boneless chicken bites tossed in a fiery Hyderabadi yogurt-chili glaze with crackling curry leaves and garlic.',
    price: 180,
    imageUrl: IMAGES.chicken65,
    isVeg: false,
    spiceLevel: 'Signature Fiery',
    prepMinutes: 16,
    rating: 4.8,
    featured: true,
    available: true,
  },
  {
    id: 'food-07-chilli-chicken',
    categoryId: 'cat-starters',
    name: 'Chilli Chicken',
    description: 'Wok-tossed chicken fillets glazed with soy, crushed black pepper, green chilies, bell peppers, and spring onions.',
    price: 190,
    imageUrl: IMAGES.chilliChicken,
    isVeg: false,
    spiceLevel: 'Royal Spice',
    prepMinutes: 16,
    rating: 4.7,
    featured: false,
    available: true,
  },
  {
    id: 'food-08-paneer-tikka',
    categoryId: 'cat-starters',
    name: 'Paneer Tikka',
    description: 'Smoky marinated paneer cubes and charred peppers skewered over glowing embers, served with cool mint chutney.',
    price: 170,
    imageUrl: IMAGES.paneerTikka,
    isVeg: true,
    spiceLevel: 'Medium',
    prepMinutes: 18,
    rating: 4.8,
    featured: false,
    available: true,
  },
  {
    id: 'food-09-gobi-manchurian',
    categoryId: 'cat-starters',
    name: 'Gobi Manchurian',
    description: 'Golden battered cauliflower florets glazed in a savory garlic-ginger Manchurian sauce garnished with scallions.',
    price: 140,
    imageUrl: IMAGES.gobiManchurian,
    isVeg: true,
    spiceLevel: 'Medium',
    prepMinutes: 15,
    rating: 4.5,
    featured: false,
    available: true,
  },
  {
    id: 'food-10-crispy-corn',
    categoryId: 'cat-starters',
    name: 'Crispy Corn',
    description: 'Lightly dusted sweet corn kernels flash-fried to a crunch and tossed with chat masala, lime, chili flakes, and herbs.',
    price: 130,
    imageUrl: IMAGES.crispyCorn,
    isVeg: true,
    spiceLevel: 'Medium',
    prepMinutes: 12,
    rating: 4.6,
    featured: false,
    available: true,
  },

  // Fast Food (11–15)
  {
    id: 'food-11-chicken-burger',
    categoryId: 'cat-fast-food',
    name: 'Chicken Burger',
    description: 'Juicy spiced crispy chicken fillet with melted cheddar, crisp lettuce, tomato, and smoky house mayo in a toasted brioche bun.',
    price: 150,
    imageUrl: IMAGES.chickenBurger,
    isVeg: false,
    spiceLevel: 'Medium',
    prepMinutes: 14,
    rating: 4.6,
    featured: true,
    available: true,
  },
  {
    id: 'food-12-veg-burger',
    categoryId: 'cat-fast-food',
    name: 'Veg Burger',
    description: 'Herb-crusted potato and sweet corn patty layered with cheese, crunchy lettuce, red onion, and tangy aioli.',
    price: 110,
    imageUrl: IMAGES.vegBurger,
    isVeg: true,
    spiceLevel: 'Mild',
    prepMinutes: 12,
    rating: 4.5,
    featured: false,
    available: true,
  },
  {
    id: 'food-13-chicken-pizza',
    categoryId: 'cat-fast-food',
    name: 'Chicken Pizza',
    description: 'Stone-baked crust topped with roasted tikka chicken, San Marzano tomato sauce, bubbling mozzarella, olives, and oregano.',
    price: 250,
    imageUrl: IMAGES.chickenPizza,
    isVeg: false,
    spiceLevel: 'Medium',
    prepMinutes: 20,
    rating: 4.8,
    featured: true,
    available: true,
  },
  {
    id: 'food-14-veg-pizza',
    categoryId: 'cat-fast-food',
    name: 'Veg Pizza',
    description: 'Hand-tossed oven-baked pizza loaded with bell peppers, sweet corn, red onions, mushrooms, and stringy mozzarella.',
    price: 220,
    imageUrl: IMAGES.vegPizza,
    isVeg: true,
    spiceLevel: 'Mild',
    prepMinutes: 18,
    rating: 4.6,
    featured: false,
    available: true,
  },
  {
    id: 'food-15-french-fries',
    categoryId: 'cat-fast-food',
    name: 'French Fries',
    description: 'Double-fried golden potato batons seasoned lightly with sea salt and paprika, served piping hot with dip.',
    price: 100,
    imageUrl: IMAGES.frenchFries,
    isVeg: true,
    spiceLevel: 'Mild',
    prepMinutes: 10,
    rating: 4.5,
    featured: false,
    available: true,
  },

  // South Indian Food (16–20)
  {
    id: 'food-16-masala-dosa',
    categoryId: 'cat-south-indian',
    name: 'Masala Dosa',
    description: 'Crisp fermented rice crepe filled with spiced potato bhaji, served hot with coconut chutney, tomato chutney, and sambar.',
    price: 80,
    imageUrl: IMAGES.masalaDosa,
    isVeg: true,
    spiceLevel: 'Medium',
    prepMinutes: 12,
    rating: 4.8,
    featured: false,
    available: true,
  },
  {
    id: 'food-17-idli-sambar',
    categoryId: 'cat-south-indian',
    name: 'Idli Sambar',
    description: 'Cloud-soft steamed rice and lentil cakes served with piping hot drumstick sambar and fresh ground coconut chutney.',
    price: 50,
    imageUrl: IMAGES.idliSambar,
    isVeg: true,
    spiceLevel: 'Mild',
    prepMinutes: 8,
    rating: 4.7,
    featured: false,
    available: true,
  },
  {
    id: 'food-18-onion-uttapam',
    categoryId: 'cat-south-indian',
    name: 'Onion Uttapam',
    description: 'Thick savory griddle pancake generously studded with caramelized onions, green chilies, tomatoes, and fresh coriander.',
    price: 90,
    imageUrl: IMAGES.onionUttapam,
    isVeg: true,
    spiceLevel: 'Medium',
    prepMinutes: 12,
    rating: 4.6,
    featured: false,
    available: true,
  },
  {
    id: 'food-19-poori-masala',
    categoryId: 'cat-south-indian',
    name: 'Poori Masala',
    description: 'Puffed golden whole-wheat pooris paired with comforting turmeric-spiced potato curry and fresh ginger-chili tempering.',
    price: 80,
    imageUrl: IMAGES.pooriMasala,
    isVeg: true,
    spiceLevel: 'Mild',
    prepMinutes: 12,
    rating: 4.7,
    featured: false,
    available: true,
  },
  {
    id: 'food-20-ghee-roast-dosa',
    categoryId: 'cat-south-indian',
    name: 'Ghee Roast Dosa',
    description: 'Paper-thin golden crepe roasted generously in pure clarified butter with trio chutneys and aromatic coastal sambar.',
    price: 100,
    imageUrl: IMAGES.gheeRoastDosa,
    isVeg: true,
    spiceLevel: 'Medium',
    prepMinutes: 14,
    rating: 4.8,
    featured: false,
    available: true,
  },

  // Drinks & Desserts (21–25)
  {
    id: 'food-21-fresh-lime-juice',
    categoryId: 'cat-drinks-desserts',
    name: 'Fresh Lime Juice',
    description: 'Freshly squeezed key limes over crushed ice with cooling mint leaves and a balanced hint of sweetness.',
    price: 50,
    imageUrl: IMAGES.freshLimeJuice,
    isVeg: true,
    spiceLevel: 'Mild',
    prepMinutes: 5,
    rating: 4.6,
    featured: false,
    available: true,
  },
  {
    id: 'food-22-mango-milkshake',
    categoryId: 'cat-drinks-desserts',
    name: 'Mango Milkshake',
    description: 'Thick chilled Alphonso mango shake blended with creamy milk and topped with ripe mango pearls and nuts.',
    price: 90,
    imageUrl: IMAGES.mangoMilkshake,
    isVeg: true,
    spiceLevel: 'Mild',
    prepMinutes: 6,
    rating: 4.8,
    featured: false,
    available: true,
  },
  {
    id: 'food-23-chocolate-milkshake',
    categoryId: 'cat-drinks-desserts',
    name: 'Chocolate Milkshake',
    description: 'Rich Belgian cocoa milkshake spun thick with chocolate ice cream, dark fudge drizzle, and whipped cream.',
    price: 110,
    imageUrl: IMAGES.chocolateMilkshake,
    isVeg: true,
    spiceLevel: 'Mild',
    prepMinutes: 6,
    rating: 4.8,
    featured: false,
    available: true,
  },
  {
    id: 'food-24-chocolate-brownie',
    categoryId: 'cat-drinks-desserts',
    name: 'Chocolate Brownie',
    description: 'Warm fudgy dark-chocolate walnut brownie finished with velvety ganache and a light dusting of cocoa.',
    price: 120,
    imageUrl: IMAGES.chocolateBrownie,
    isVeg: true,
    spiceLevel: 'Mild',
    prepMinutes: 8,
    rating: 4.9,
    featured: true,
    available: true,
  },
  {
    id: 'food-25-ice-cream',
    categoryId: 'cat-drinks-desserts',
    name: 'Ice Cream',
    description: 'Artisanal trio scoops of velvety vanilla bean, rich dark chocolate, and ripe strawberry garnished with roasted crunch.',
    price: 80,
    imageUrl: IMAGES.iceCream,
    isVeg: true,
    spiceLevel: 'Mild',
    prepMinutes: 5,
    rating: 4.7,
    featured: false,
    available: true,
  },
];

export const SEED_TABLES: SeedTable[] = [
  { id: 'tbl-gh-1', code: 'GH-01', zone: 'Grand Hall', capacity: 4, active: true },
  { id: 'tbl-gh-2', code: 'GH-02', zone: 'Grand Hall', capacity: 6, active: true },
  { id: 'tbl-ca-1', code: 'CA-01', zone: 'Candlelight Alcove', capacity: 2, active: true },
  { id: 'tbl-ca-2', code: 'CA-02', zone: 'Candlelight Alcove', capacity: 2, active: true },
  { id: 'tbl-rt-1', code: 'RT-01', zone: 'Royal Terrace', capacity: 4, active: true },
  { id: 'tbl-ct-1', code: 'CT-01', zone: "Chef's Table", capacity: 8, active: true },
];

export const SEED_COUPONS: SeedCoupon[] = [
  {
    id: 'ROYAL15',
    code: 'ROYAL15',
    description: '15% privilege savings on orders of ₹1,000 or more.',
    discountType: 'percent',
    discountValue: 15,
    minOrderAmount: 1000,
    active: true,
  },
  {
    id: 'WELCOME150',
    code: 'WELCOME150',
    description: '₹150 off your inaugural dining order above ₹750.',
    discountType: 'flat',
    discountValue: 150,
    minOrderAmount: 750,
    active: true,
  },
];
