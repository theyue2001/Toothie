import type { HeroDef, HeroId } from '../core/types';

/**
 * 可領養的三位牙齒居民。圖是客戶角色板的原圖（見 tools/art_map.json）；
 * 名稱、個性與介紹文字是開發端暫擬的文案，待客戶確認。
 *
 * likes：個性會讓某類事件更常發生（企劃書：依照時間、個性及健康狀態進行不同活動）。
 */
export const HEROES: HeroDef[] = [
  {
    id: 'heart',
    title: '圓圓牙',
    personality: '溫柔貼心',
    intro: '最喜歡交朋友，常常收到朋友的邀請。',
    defaultNames: ['圓圓', '小白', '波波', '糰子'],
    likes: { social: 1.6 },
  },
  {
    id: 'molar',
    title: '笑笑牙',
    personality: '活潑愛笑',
    intro: '是個小吃貨，看到好吃的就停不下來。',
    defaultNames: ['笑笑', '哈哈', '阿牙', '米米'],
    likes: { food: 1.6 },
  },
  {
    id: 'bigeye',
    title: '亮亮牙',
    personality: '好奇寶寶',
    intro: '對什麼都好奇，最愛到處探險。',
    defaultNames: ['亮亮', '咕嚕', '豆豆', '星星'],
    likes: { explore: 1.6 },
  },
];

export const HERO_BY_ID = Object.fromEntries(HEROES.map((h) => [h.id, h])) as Record<HeroId, HeroDef>;
