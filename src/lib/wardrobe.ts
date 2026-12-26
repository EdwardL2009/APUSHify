/**
 * Marlo's wardrobe catalog. Every clothing piece is a separate item:
 * hats, shirts and bottoms. Each piece has its own art and its own price.
 * Tokens come from studying only and can never be bought with money.
 */

export type MarloSlot = 'hat' | 'shirt' | 'bottom';

export type MarloLook = Record<MarloSlot, string>;

export const MARLO_SLOTS: MarloSlot[] = ['hat', 'shirt', 'bottom'];

export const SLOT_LABELS: Record<MarloSlot, string> = {
  hat: 'Hats',
  shirt: 'Shirts',
  bottom: 'Bottoms',
};

export interface MarloItem {
  id: string;
  slot: MarloSlot;
  name: string;
  periodTag: string;
  /** Token price. Free starter pieces cost 0. */
  price: number;
  note: string;
}

export const MARLO_ITEMS: MarloItem[] = [
  /* Hats */
  {
    id: 'hat-none',
    slot: 'hat',
    name: 'No hat',
    periodTag: 'Always yours',
    price: 0,
    note: 'Nothing on top. Marlo’s round ears show.',
  },
  {
    id: 'hat-woven-headband',
    slot: 'hat',
    name: 'Woven Headband',
    periodTag: 'Unit 1 · 1491–1607',
    price: 30,
    note: 'A rust-red woven headband with cream beads and a golden feather.',
  },
  {
    id: 'hat-wide-brim',
    slot: 'hat',
    name: 'Wide-Brim Hat',
    periodTag: 'Unit 2 · 1607–1754',
    price: 30,
    note: 'A dark wide-brim hat with a maroon ribbon and brass buckle.',
  },
  {
    id: 'hat-tricorn',
    slot: 'hat',
    name: 'Tricorn Hat',
    periodTag: 'Unit 3 · 1754–1800',
    price: 35,
    note: 'A navy tricorn hat with gold trim and a cream cockade.',
  },
  {
    id: 'hat-flat-cap',
    slot: 'hat',
    name: 'Flat Cap',
    periodTag: 'Unit 4 · 1800–1848',
    price: 30,
    note: 'A brown flat cap with a short brim and a top button.',
  },
  {
    id: 'hat-kepi',
    slot: 'hat',
    name: 'Kepi Cap',
    periodTag: 'Unit 5 · 1844–1877',
    price: 35,
    note: 'A slate-blue kepi cap with a dark band and brass button.',
  },
  {
    id: 'hat-engineer-cap',
    slot: 'hat',
    name: 'Striped Engineer Cap',
    periodTag: 'Unit 6 · 1865–1898',
    price: 35,
    note: 'A cream cap with navy stripes and a short visor.',
  },
  {
    id: 'hat-press-fedora',
    slot: 'hat',
    name: 'Press Fedora',
    periodTag: 'Unit 7 · 1890–1945',
    price: 40,
    note: 'A brown fedora with a dark band and a press card.',
  },
  {
    id: 'hat-knit-cap',
    slot: 'hat',
    name: 'Knit Cap',
    periodTag: 'Unit 8 · 1945–1980',
    price: 30,
    note: 'A navy knit cap with a folded cuff.',
  },
  {
    id: 'hat-headphones',
    slot: 'hat',
    name: 'Study Headphones',
    periodTag: 'Unit 9 · 1980–Present',
    price: 40,
    note: 'Maroon headphones with cream ear cups and soft padding.',
  },

  /* Shirts */
  {
    id: 'shirt-none',
    slot: 'shirt',
    name: 'No shirt',
    periodTag: 'Always yours',
    price: 0,
    note: 'Just soft taupe fur.',
  },
  {
    id: 'shirt-cedar-poncho',
    slot: 'shirt',
    name: 'Cedar Poncho',
    periodTag: 'Unit 1 · 1491–1607',
    price: 50,
    note: 'A rust poncho with a cream woven border and shell details.',
  },
  {
    id: 'shirt-printer-apron',
    slot: 'shirt',
    name: 'Printer’s Apron',
    periodTag: 'Unit 2 · 1607–1754',
    price: 50,
    note: 'A cream shirt under a brown leather apron with a deep pocket.',
  },
  {
    id: 'shirt-continental-coat',
    slot: 'shirt',
    name: 'Continental Coat',
    periodTag: 'Unit 3 · 1754–1800',
    price: 60,
    note: 'A navy coat with buff lapels and brass buttons.',
  },
  {
    id: 'shirt-buttoned-vest',
    slot: 'shirt',
    name: 'Buttoned Vest',
    periodTag: 'Unit 4 · 1800–1848',
    price: 50,
    note: 'A cream shirt with a brown buttoned vest.',
  },
  {
    id: 'shirt-tweed-jacket',
    slot: 'shirt',
    name: 'Tweed Jacket',
    periodTag: 'Unit 5 · 1844–1877',
    price: 60,
    note: 'A brown tweed jacket over a slate vest with brass buttons.',
  },
  {
    id: 'shirt-denim-overalls',
    slot: 'shirt',
    name: 'Denim Overalls',
    periodTag: 'Unit 6 · 1865–1898',
    price: 55,
    note: 'A light blue shirt under denim overalls, with a chest pocket and neckerchief.',
  },
  {
    id: 'shirt-trench-coat',
    slot: 'shirt',
    name: 'Trench Coat',
    periodTag: 'Unit 7 · 1890–1945',
    price: 65,
    note: 'A belted tan trench coat with broad lapels.',
  },
  {
    id: 'shirt-denim-jacket',
    slot: 'shirt',
    name: 'Denim Jacket',
    periodTag: 'Unit 8 · 1945–1980',
    price: 55,
    note: 'A blue denim jacket with chest pockets, cream collar and brass buttons.',
  },
  {
    id: 'shirt-maroon-hoodie',
    slot: 'shirt',
    name: 'Maroon Hoodie',
    periodTag: 'Unit 9 · 1980–Present',
    price: 60,
    note: 'A maroon hoodie with cream drawstrings and a front pocket.',
  },

  /* Bottoms */
  {
    id: 'bottom-none',
    slot: 'bottom',
    name: 'Just Fur',
    periodTag: 'Always yours',
    price: 0,
    note: 'Marlo’s natural fluffy legs.',
  },
  {
    id: 'bottom-cedar-leggings',
    slot: 'bottom',
    name: 'Cedar Leggings',
    periodTag: 'Unit 1 · 1491–1607',
    price: 35,
    note: 'Soft brown leggings with cream fringe and a tied waist.',
  },
  {
    id: 'bottom-printer-breeches',
    slot: 'bottom',
    name: 'Printer Breeches',
    periodTag: 'Unit 2 · 1607–1754',
    price: 35,
    note: 'Dark knee breeches with gold buckles.',
  },
  {
    id: 'bottom-buff-trousers',
    slot: 'bottom',
    name: 'Buff Trousers',
    periodTag: 'Unit 3 · 1754–1800',
    price: 40,
    note: 'Cream trousers with navy side stripes and brass buttons.',
  },
  {
    id: 'bottom-reform-trousers',
    slot: 'bottom',
    name: 'Reform Trousers',
    periodTag: 'Unit 4 · 1800–1848',
    price: 40,
    note: 'Charcoal pinstripe trousers with a high waistband.',
  },
  {
    id: 'bottom-slate-trousers',
    slot: 'bottom',
    name: 'Slate Trousers',
    periodTag: 'Unit 5 · 1844–1877',
    price: 40,
    note: 'Slate-blue trousers with a patch pocket and light seams.',
  },
  {
    id: 'bottom-rail-trousers',
    slot: 'bottom',
    name: 'Railroad Trousers',
    periodTag: 'Unit 6 · 1865–1898',
    price: 45,
    note: 'Denim work trousers with gold stitching and a big brass button.',
  },
  {
    id: 'bottom-press-slacks',
    slot: 'bottom',
    name: 'Press Slacks',
    periodTag: 'Unit 7 · 1890–1945',
    price: 45,
    note: 'Tan slacks with a brown belt and a gold buckle.',
  },
  {
    id: 'bottom-rider-jeans',
    slot: 'bottom',
    name: 'Rider Jeans',
    periodTag: 'Unit 8 · 1945–1980',
    price: 45,
    note: 'Blue jeans with rolled cuffs and a stitched pocket.',
  },
  {
    id: 'bottom-campus-joggers',
    slot: 'bottom',
    name: 'Campus Joggers',
    periodTag: 'Unit 9 · 1980–Present',
    price: 45,
    note: 'Maroon joggers with cream side stripes and ribbed cuffs.',
  },
];

export const DEFAULT_LOOK: MarloLook = {
  hat: 'hat-none',
  shirt: 'shirt-none',
  bottom: 'bottom-none',
};

export const FREE_ITEM_IDS: string[] = MARLO_ITEMS.filter((item) => item.price === 0).map(
  (item) => item.id
);

const ITEMS_BY_ID = new Map(MARLO_ITEMS.map((item) => [item.id, item]));

export function getMarloItem(itemId?: string | null): MarloItem | null {
  if (!itemId) return null;
  return ITEMS_BY_ID.get(itemId) ?? null;
}

export function itemsForSlot(slot: MarloSlot): MarloItem[] {
  return MARLO_ITEMS.filter((item) => item.slot === slot);
}

/** Keep only real items that belong to their slot. Unknown ids fall back to free pieces. */
export function normalizeLook(raw?: Partial<Record<MarloSlot, unknown>> | null): MarloLook {
  const look: MarloLook = { ...DEFAULT_LOOK };
  if (!raw || typeof raw !== 'object') return look;
  for (const slot of MARLO_SLOTS) {
    const id = raw[slot];
    if (typeof id !== 'string') continue;
    const item = ITEMS_BY_ID.get(id);
    if (item && item.slot === slot) look[slot] = item.id;
  }
  return look;
}

/** Free pieces are always owned. */
export function isItemOwned(item: MarloItem, ownedItems: readonly string[]): boolean {
  return item.price === 0 || ownedItems.includes(item.id);
}

/** A preview that shows one item on an otherwise plain Marlo. */
export function singleItemLook(itemId?: string | null): MarloLook {
  const look: MarloLook = { ...DEFAULT_LOOK };
  const item = getMarloItem(itemId);
  if (item) look[item.slot] = item.id;
  return look;
}

/** A preview of the given look with one slot swapped for a new item. */
export function lookWithItem(look: MarloLook, item: MarloItem): MarloLook {
  return { ...normalizeLook(look), [item.slot]: item.id };
}

/** Short label for the look, for example "Knit Cap, Denim Jacket, Rider Jeans". */
export function getLookName(look: MarloLook): string {
  const pieces = MARLO_SLOTS.map((slot) => ITEMS_BY_ID.get(look[slot])).filter(
    (item): item is MarloItem => item !== undefined && item.price > 0
  );
  if (pieces.length === 0) return 'Classic Marlo';
  return pieces.map((item) => item.name).join(', ');
}

/**
 * Old wallets stored full period outfits. Each old outfit maps to its three
 * separate pieces so a past purchase unlocks the same look in the Wardrobe.
 */
export const LEGACY_OUTFIT_ITEMS: Record<string, string[]> = {
  classic: ['hat-none', 'shirt-none', 'bottom-none'],
  'cedar-trader': ['hat-woven-headband', 'shirt-cedar-poncho', 'bottom-cedar-leggings'],
  'colonial-printer': ['hat-wide-brim', 'shirt-printer-apron', 'bottom-printer-breeches'],
  'continental-courier': ['hat-tricorn', 'shirt-continental-coat', 'bottom-buff-trousers'],
  'reform-printer': ['hat-flat-cap', 'shirt-buttoned-vest', 'bottom-reform-trousers'],
  'reconstruction-teacher': ['hat-kepi', 'shirt-tweed-jacket', 'bottom-slate-trousers'],
  'railroad-engineer': ['hat-engineer-cap', 'shirt-denim-overalls', 'bottom-rail-trousers'],
  muckraker: ['hat-press-fedora', 'shirt-trench-coat', 'bottom-press-slacks'],
  'freedom-rider': ['hat-knit-cap', 'shirt-denim-jacket', 'bottom-rider-jeans'],
  'digital-scholar': ['hat-headphones', 'shirt-maroon-hoodie', 'bottom-campus-joggers'],
};
