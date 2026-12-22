import type { ItemDef } from '../core/types';

/**
 * 收藏圖鑑的物品。前 13 項是企劃書事件表「獲得物品」欄列出的全部物品；
 * 最後一項是每週任務的獎勵徽章（企劃書寫「家具」，MVP 沒有換家具功能，先以徽章代替）。
 *
 * icon 目前是表情符號，屬於暫用圖示，之後可改成客戶繪製的圖片。
 */
export const ITEMS: ItemDef[] = [
  {
    id: 'bubble_tea_cup',
    name: '珍奶杯',
    icon: '🧋',
    category: 'souvenir',
    desc: '喝得一滴不剩的珍珠奶茶杯。甜甜的飲料喝完，記得清潔牙齒。',
    hint: '偷偷購買珍珠奶茶時帶回來的。',
  },
  {
    id: 'receipt',
    name: '消費收據',
    icon: '🧾',
    category: 'souvenir',
    desc: '飲料店的收據，上面寫著「珍珠奶茶 ×1」。',
    hint: '偷偷購買珍珠奶茶時帶回來的。',
  },
  {
    id: 'picnic_photo',
    name: '野餐照片',
    icon: '🧺',
    category: 'photo',
    desc: '和朋友在草地上野餐的照片，大家笑得好開心。',
    hint: '與朋友外出野餐時拍的。',
  },
  {
    id: 'candy_wrapper',
    name: '糖果包裝',
    icon: '🍬',
    category: 'souvenir',
    desc: '亮晶晶的糖果紙。糖果好吃，但是吃完要清潔牙齒喔。',
    hint: '到商店購買糖果後留下的。',
  },
  {
    id: 'flower',
    name: '花朵',
    icon: '🌼',
    category: 'souvenir',
    desc: '在公園草地上發現的小花。',
    hint: '在公園散步時撿到的。',
  },
  {
    id: 'memorial_photo',
    name: '紀念照片',
    icon: '📷',
    category: 'photo',
    desc: '在公園大樹下拍的紀念照。',
    hint: '在公園散步時拍的。',
  },
  {
    id: 'mystery_box',
    name: '神秘禮盒',
    icon: '🎁',
    category: 'souvenir',
    desc: '朋友寄來的禮盒，綁著漂亮的緞帶。',
    hint: '朋友寄來的禮物。',
  },
  {
    id: 'postcard',
    name: '明信片',
    icon: '💌',
    category: 'card',
    desc: '牙齒小鎮的風景明信片，背面寫著「下次一起來玩」。',
    hint: '到牙齒小鎮旅行時買的。',
  },
  {
    id: 'souvenir',
    name: '伴手禮',
    icon: '🛍️',
    category: 'souvenir',
    desc: '牙齒小鎮的名產，包裝得很漂亮。',
    hint: '到牙齒小鎮旅行時買的。',
  },
  {
    id: 'limited_badge',
    name: '限定徽章',
    icon: '🏅',
    category: 'badge',
    desc: '小鎮抽獎活動的限定徽章，不是每個人都有。',
    hint: '參加小鎮抽獎活動抽中的。',
  },
  {
    id: 'special_furniture',
    name: '特殊家具',
    icon: '🪑',
    category: 'souvenir',
    desc: '在二手市集挖到的家具，有一點舊但是很有味道。',
    hint: '在二手市集找到的。',
  },
  {
    id: 'birthday_invite',
    name: '生日邀請卡',
    icon: '🎂',
    category: 'card',
    desc: '朋友親手畫的生日邀請卡。',
    hint: '朋友生日派對的邀請卡。',
  },
  {
    id: 'group_photo',
    name: '合照',
    icon: '🤳',
    category: 'photo',
    desc: '生日派對上大家擠在一起拍的合照。',
    hint: '參加朋友的生日派對時拍的。',
  },
  {
    id: 'badge_checkup',
    name: '健檢徽章',
    icon: '🦷',
    category: 'badge',
    desc: '定期檢查牙齒的證明。牙醫師說：「保持得很好！」',
    hint: '完成每週任務「完成健康檢查」的獎勵。',
  },
];

export const ITEM_BY_ID: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

export const ITEM_CATEGORIES: { id: ItemDef['category']; name: string }[] = [
  { id: 'photo', name: '生活照片' },
  { id: 'souvenir', name: '紀念品' },
  { id: 'card', name: '卡片' },
  { id: 'badge', name: '徽章' },
];
