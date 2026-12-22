import type { CareAction, ConditionId, PetStateId, StatKey } from '../core/types';

/** All player-facing wording that is not tied to one data table lives here. */

export const GAME_TITLE = 'TRI-KI｜牙齒居民生活日記';

export const STAT_LABEL: Record<StatKey, string> = {
  health: '健康',
  clean: '清潔',
  mood: '心情',
  bond: '親密',
};

export const STATE_LABEL: Record<PetStateId, string> = {
  normal: '正常待機',
  happy: '開心',
  sad: '難過',
  angry: '生氣',
  sick: '生病',
  sleeping: '睡覺',
  eating: '吃東西',
  out: '外出',
  cleaning: '牙齒清潔',
};

export const CONDITION_INFO: Record<ConditionId, { name: string; ask: string; cured: string }> = {
  plaque: {
    name: '牙菌斑堆積',
    ask: '牙齒上黏黏黃黃的……可以幫我刷牙嗎？',
    cured: '牙菌斑刷乾淨了！',
  },
  food_stuck: {
    name: '食物卡在牙縫',
    ask: '有東西卡在牙縫裡……我需要牙線！',
    cured: '牙縫裡的食物清掉了！',
  },
  cavity_risk: {
    name: '快要蛀牙了',
    ask: '牙齒隱隱作痛……帶我去牙醫診所好嗎？',
    cured: '牙醫師把快要蛀牙的地方處理好了。',
  },
  crack: {
    name: '牙齒有小裂痕',
    ask: '咬冰塊好像咬壞了……要去看牙醫。',
    cured: '牙醫師把小裂痕修補好了。',
  },
  sensitive: {
    name: '牙齒敏感',
    ask: '喝冰的會酸酸的……想去做檢查。',
    cured: '檢查後牙醫師幫忙處理，不再酸酸的了。',
  },
};

export const CARE_LABEL: Record<CareAction, string> = {
  brush: '刷牙',
  floss: '牙線',
  clinic: '診所',
};

/** How a health event says what will help ("食物卡在牙縫：要用牙線清一清。"). */
export const CARE_NEED: Record<CareAction, string> = {
  brush: '要刷牙才會好',
  floss: '要用牙線清一清',
  clinic: '要去診所檢查',
};

/** The button that takes the player straight to that care action. */
export const CARE_CTA: Record<CareAction, string> = {
  brush: '去刷牙',
  floss: '用牙線',
  clinic: '去診所',
};

export interface Line {
  text: string;
  /** Only said once the bond has reached this value. */
  minBond?: number;
}

/** What the pet says in its speech bubble. */
export const SPEECH = {
  greet: [
    { text: '你來啦！' },
    { text: '嗨嗨～' },
    { text: '今天也要一起玩喔！' },
    { text: '我等你好久了～', minBond: 25 },
    { text: '好想你喔！', minBond: 50 },
    { text: '我最好的朋友來了！', minBond: 75 },
  ],
  normal: [
    { text: '今天天氣真好～' },
    { text: '啦啦啦～' },
    { text: '在想晚餐要吃什麼……' },
    { text: '小屋住起來好舒服。' },
    { text: '陪我玩一下嘛～', minBond: 25 },
    { text: '跟你在一起最開心了。', minBond: 50 },
  ],
  happy: [
    { text: '好開心！' },
    { text: '牙齒亮晶晶！' },
    { text: '耶～' },
    { text: '謝謝你照顧我！', minBond: 25 },
    { text: '最喜歡你了！', minBond: 50 },
  ],
  sadDirty: [{ text: '身上黏黏的……' }, { text: '好想刷牙喔……' }, { text: '牙齒髒髒的，不舒服。' }],
  sadBored: [{ text: '有點無聊……' }, { text: '可以陪我嗎？' }, { text: '唉……' }],
  angry: [{ text: '哼！' }, { text: '好煩喔！' }, { text: '人家不開心啦。' }],
  poked: [{ text: '不要一直戳我啦！' }, { text: '很癢耶！停——' }],
  sick: [{ text: '牙齒怪怪的……' }, { text: '不太舒服……' }, { text: '可以帶我去診所嗎？' }],
  sleeping: [{ text: 'Zzz……' }, { text: '呼嚕……' }],
  woken: [{ text: '嗯……？怎麼了……' }, { text: '（揉眼睛）' }],
  eating: [{ text: '啊姆啊姆！' }, { text: '好好吃！' }],
  full: [{ text: '吃飽了，吃不下了～' }],
  sweetAfter: [{ text: '好甜！吃完要記得刷牙。' }, { text: '甜甜的！等一下幫我刷牙好嗎？' }],
  cleaning: [{ text: '好癢喔～' }, { text: '嘻嘻！' }, { text: '泡泡好多！' }],
  petted: [
    { text: '嘻嘻！' },
    { text: '好舒服～' },
    { text: '哈哈，好癢！' },
    { text: '再摸一下嘛～', minBond: 25 },
    { text: '你的手暖暖的。', minBond: 50 },
  ],
  backHome: [{ text: '我回來了！' }, { text: '外面好好玩！' }, { text: '你看我帶了什麼回來！' }],
  leaving: [{ text: '我出門一下喔！' }, { text: '出去走走，馬上回來～' }],
  flossed: [{ text: '牙縫清清爽爽！' }, { text: '卡卡的感覺不見了！' }],
  clinicDone: [{ text: '牙醫師說我很勇敢！' }, { text: '檢查完安心多了。' }],
} satisfies Record<string, Line[]>;

export type SpeechKey = keyof typeof SPEECH;

export const INTRO_SLIDES: { title: string; text: string }[] = [
  {
    title: '歡迎來到 TRI-KI 的世界',
    text: '在人類看不見的口腔小世界裡，每一顆牙齒都有自己的個性和生活。',
  },
  {
    title: '牙齒居民的生活',
    text: '他們有自己的小屋和朋友，會出門探險，也可能偷吃甜食、忘記刷牙。',
  },
  {
    title: '你是他的照護者',
    text: '領養一位牙齒居民，每天陪他、照顧他，一起養成保護牙齒的好習慣！',
  },
];

export const TUTORIAL_STEPS: { target: string; title: string; text: string }[] = [
  {
    target: 'pet',
    title: '這是你的牙齒居民',
    text: '點點他、摸摸他，他會很開心，親密度也會慢慢增加。',
  },
  {
    target: 'stats',
    title: '注意他的狀態',
    text: '這裡是健康、清潔、心情和親密度。數值太低的時候，要趕快照顧他。',
  },
  {
    target: 'care',
    title: '每天照顧他',
    text: '髒髒的就幫他刷牙，牙縫卡東西就用牙線，不舒服就去診所檢查。',
  },
  {
    target: 'nav',
    title: '還有好多事可以做',
    text: '日記會記下他的生活；商店可以買食物；玩小遊戲、完成任務可以拿獎勵。',
  },
];

export const RANDOM_NAMES = ['圓圓', '小白', '亮亮', '笑笑', '豆豆', '波波', '咕嚕', '米米', '糰子', '星星', '白白', '牙牙'];
