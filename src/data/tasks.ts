import type { TaskDef } from '../core/types';

/**
 * 任務表，四個任務都來自企劃書「八、任務與獎勵系統」的範例。
 *
 * 企劃書的每週任務「完成健康檢查」獎勵是「家具」。小屋目前是單張合併圖，
 * MVP 不做家具更換，先以金幣加一枚「健檢徽章」代替（待客戶確認）。
 */
export const TASKS: TaskDef[] = [
  {
    id: 'daily_brush',
    period: 'daily',
    title: '幫角色刷牙',
    desc: '今天幫牙齒居民刷一次牙。',
    counter: 'brush',
    goal: 1,
    reward: { coins: 20 },
    rewardLabel: '金幣 20',
  },
  {
    id: 'daily_news',
    period: 'daily',
    title: '閱讀牙齒小報',
    desc: '讀一讀今天的牙齒小報。',
    counter: 'news',
    goal: 1,
    reward: { xp: 15 },
    rewardLabel: '經驗值 15',
  },
  {
    id: 'weekly_checkup',
    period: 'weekly',
    title: '完成健康檢查',
    desc: '這個星期帶牙齒居民到診所檢查一次。',
    counter: 'clinic',
    goal: 1,
    reward: { coins: 60, item: 'badge_checkup' },
    rewardLabel: '金幣 60＋健檢徽章',
  },
  {
    id: 'weekly_collect',
    period: 'weekly',
    title: '收集生活物品',
    desc: '這個星期收集 3 件牙齒居民帶回來的物品。',
    counter: 'items',
    goal: 3,
    reward: { coins: 30, xp: 20, newItem: true },
    rewardLabel: '收藏品＋金幣 30',
  },
];

export const TASK_BY_ID: Record<string, TaskDef> = Object.fromEntries(TASKS.map((t) => [t.id, t]));
