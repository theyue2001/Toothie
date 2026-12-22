import type { FoodDef } from '../core/types';

/**
 * 商店（餵食）清單。MVP 只做「買了就吃」的基礎版，沒有背包與家具。
 * icon 是暫用的表情符號；price、effects 可直接調整。
 * 甜食讓心情大幅提升但清潔值下降，用來帶出「吃完甜食要清潔」的衛教重點。
 */
export const FOODS: FoodDef[] = [
  {
    id: 'water',
    name: '白開水',
    icon: '💧',
    price: 0,
    sweet: false,
    effects: { mood: 2, clean: 3 },
    note: '喝水漱漱口，清爽！',
  },
  {
    id: 'apple',
    name: '蘋果',
    icon: '🍎',
    price: 5,
    sweet: false,
    effects: { mood: 6, health: 2, clean: -2 },
    note: '脆脆的，咬起來很過癮。',
  },
  {
    id: 'milk',
    name: '牛奶',
    icon: '🥛',
    price: 5,
    sweet: false,
    effects: { mood: 5, health: 3, clean: -1 },
    note: '香香濃濃的牛奶。',
  },
  {
    id: 'carrot',
    name: '紅蘿蔔',
    icon: '🥕',
    price: 4,
    sweet: false,
    effects: { mood: 4, health: 3 },
    note: '喀滋喀滋，越嚼越甜。',
  },
  {
    id: 'cheese',
    name: '起司',
    icon: '🧀',
    price: 6,
    sweet: false,
    effects: { mood: 6, health: 2, clean: -1 },
    note: '一小塊就很滿足。',
  },
  {
    id: 'cookie',
    name: '餅乾',
    icon: '🍪',
    price: 6,
    sweet: true,
    effects: { mood: 8, clean: -8 },
    note: '甜食！吃完記得清潔牙齒。',
  },
  {
    id: 'chocolate',
    name: '巧克力',
    icon: '🍫',
    price: 8,
    sweet: true,
    effects: { mood: 10, clean: -10 },
    note: '甜食！吃完記得清潔牙齒。',
  },
  {
    id: 'candy',
    name: '糖果',
    icon: '🍬',
    price: 8,
    sweet: true,
    effects: { mood: 12, clean: -12 },
    note: '甜食！吃完記得清潔牙齒。',
  },
  {
    id: 'bubble_tea',
    name: '珍珠奶茶',
    icon: '🧋',
    price: 12,
    sweet: true,
    effects: { mood: 14, clean: -15 },
    note: '含糖飲料！喝完記得清潔牙齒。',
  },
];

export const FOOD_BY_ID: Record<string, FoodDef> = Object.fromEntries(FOODS.map((f) => [f.id, f]));
