import { create } from 'zustand'
import { asset } from './assets.js'

export const TITLES = ['낯선 사이', '친구', '단짝', '영혼의 단짝', '베스트 프렌드', '평생 가족']

export const STAT_META = [
  { key: 'hunger', label: '배고픔', emoji: '🍖', color: '#f0997b', care: 'feed', careLabel: '먹이주기' },
  { key: 'happiness', label: '기분', emoji: '😊', color: '#ff6a88', care: 'play', careLabel: '놀아주기' },
  { key: 'energy', label: '에너지', emoji: '⚡', color: '#f3c44b', care: 'rest', careLabel: '재우기' },
  { key: 'cleanliness', label: '청결', emoji: '🛁', color: '#6fb7e6', care: 'bath', careLabel: '목욕' },
]

export const levelFromXp = (xp) => Math.floor(xp / 100) + 1
export const titleFor = (lvl) => TITLES[Math.min(lvl - 1, TITLES.length - 1)]

const KEYS = ['hunger', 'happiness', 'energy', 'cleanliness']
const DECAY = { hunger: 1.5, happiness: 1.2, energy: 1.0, cleanliness: 0.9 } // per second
const CARE_TO_STAT = { feed: 'hunger', play: 'happiness', rest: 'energy', bath: 'cleanliness' }
const CARE_TO_REACTION = { feed: 'feed', play: 'pet', rest: 'rest', bath: 'bath' }
const CARE_MOOD = {
  feed: ['냠냠 맛있다!', '더 줘도 돼!'],
  play: ['헤헤 좋아!', '더 놀자!', '신난다!'],
  rest: ['쿨쿨… 잘 잤다!', '개운해!'],
  bath: ['뽀송뽀송~', '개운해졌어!'],
}
const RESTORE = 35
export const OVER_THRESHOLD = 88
const OVER_PENALTY = {
  feed: { drop: { happiness: 12, cleanliness: 8 }, mood: '으웩… 배불러' },
  play: { drop: { energy: 14 }, mood: '헥헥… 너무 힘들어' },
  rest: { drop: { happiness: 10 }, mood: '잠이 안 와…' },
  bath: { drop: { happiness: 12 }, mood: '목욕은 그만!' },
}
const clamp = (v) => Math.max(0, Math.min(100, v))
const pick = (a) => a[Math.floor(Math.random() * a.length)]

// daily missions (session-based reset for the demo)
export const DAILY = [
  { id: 'feed', emoji: '🍖', label: '밥 주기', goal: 3, reward: 15 },
  { id: 'play', emoji: '😊', label: '놀아주기', goal: 4, reward: 15 },
  { id: 'walk', emoji: '🦮', label: '산책 가기', goal: 1, reward: 25 },
]
const ALL_DONE_BONUS = 30
const freshMissions = () => DAILY.map((m) => ({ ...m, progress: 0, claimed: false }))
const bump = (missions, id) =>
  missions.map((m) => (m.id === id && m.progress < m.goal ? { ...m, progress: m.progress + 1 } : m))

export const useStore = create((set, get) => ({
  modelUrl: asset('/dogs/animated/pome.glb'),
  modelName: 'pome',
  bgUrl: asset('/bg/meadow.jpg'),
  error: null,
  reaction: { type: null, id: 0 },
  feeding: false,
  feedingId: 0,

  stats: { hunger: 72, happiness: 78, energy: 75, cleanliness: 70 },
  bondXp: 20,
  mood: '반가워요!',
  levelUp: null,

  points: 0,
  missions: freshMissions(),

  mode: 'home',
  walkHud: { time: 30, treats: 0 },
  walkInput: 0,
  walkResult: null,
  walkFx: null, // { type: 'treat' | 'puddle', id } — transient pickup feedback

  setModel: (url, name) => set({ modelUrl: url, modelName: name, error: null }),
  setError: (error) => set({ error }),
  setBg: (bgUrl) => set({ bgUrl }),
  setMood: (mood) => set({ mood }),
  clearLevelUp: () => set({ levelUp: null }),

  enterPark: () => set({ mode: 'park', mood: '공원이다! 바닥을 탭해 같이 걷자 🐾' }),
  exitPark: () => set({ mode: 'home', mood: '집에 왔다 🏠' }),

  startWalk: () => set({ mode: 'walk', walkHud: { time: 30, treats: 0 }, walkInput: 0, walkResult: null, walkFx: null, mood: '산책 가자! 🦮' }),
  setWalkHud: (walkHud) => set({ walkHud }),
  pushWalkFx: (type) => set((s) => ({ walkFx: { type, id: (s.walkFx?.id || 0) + 1 } })),
  setWalkInput: (walkInput) => set({ walkInput }),
  clearWalkResult: () => set({ walkResult: null }),
  quitWalk: () => set({ mode: 'home', walkResult: null, walkInput: 0, mood: '집에 왔다 🏠' }),
  endWalk: ({ treats, splashes }) =>
    set((s) => {
      const stats = { ...s.stats }
      stats.happiness = clamp(stats.happiness + 22)
      stats.hunger = clamp(stats.hunger + Math.min(20, treats * 2))
      stats.energy = clamp(stats.energy - 28)
      stats.cleanliness = clamp(stats.cleanliness - Math.min(25, splashes * 6))
      const gainXp = 28 + treats * 4
      const bondXp = s.bondXp + gainXp
      const before = levelFromXp(s.bondXp)
      const after = levelFromXp(bondXp)
      return {
        mode: 'home',
        stats,
        bondXp,
        walkResult: { treats, xp: gainXp },
        mood: '산책 재밌었다! 🐾',
        missions: bump(s.missions, 'walk'),
        levelUp: after > before ? { level: after, title: titleFor(after), id: s.reaction.id + 1 } : s.levelUp,
      }
    }),

  claimMission: (id) =>
    set((s) => {
      const m = s.missions.find((x) => x.id === id)
      if (!m || m.claimed || m.progress < m.goal) return s
      const missions = s.missions.map((x) => (x.id === id ? { ...x, claimed: true } : x))
      const allClaimed = missions.every((x) => x.claimed)
      const gain = m.reward + (allClaimed ? ALL_DONE_BONUS : 0)
      const bondXp = s.bondXp + gain
      const before = levelFromXp(s.bondXp)
      const after = levelFromXp(bondXp)
      return {
        missions,
        points: s.points + gain,
        bondXp,
        mood: allClaimed ? '미션 올클리어! 최고야 🏆' : '미션 완료! 🎉',
        levelUp: after > before ? { level: after, title: titleFor(after), id: s.reaction.id + 1 } : s.levelUp,
      }
    }),

  care: (kind) => {
    const s = get()
    const statKey = CARE_TO_STAT[kind]
    const over = s.stats[statKey] >= OVER_THRESHOLD
    const stats = { ...s.stats }
    let reactionType, mood, bondDelta
    if (over) {
      const pen = OVER_PENALTY[kind]
      for (const k in pen.drop) stats[k] = clamp(stats[k] - pen.drop[k])
      stats[statKey] = clamp(stats[statKey] + 6)
      reactionType = 'annoy'
      mood = pen.mood
      bondDelta = -3
    } else {
      stats[statKey] = clamp(stats[statKey] + RESTORE)
      reactionType = CARE_TO_REACTION[kind]
      mood = pick(CARE_MOOD[kind])
      bondDelta = 6
    }
    const bondXp = Math.max(0, s.bondXp + bondDelta)
    const before = levelFromXp(s.bondXp)
    const after = levelFromXp(bondXp)
    const missionId = !over && (kind === 'feed' || kind === 'play') ? kind : null
    // always show the bowl on a feed press (even when full -> dog refuses it)
    const showBowl = kind === 'feed'
    const feedingId = showBowl ? s.feedingId + 1 : s.feedingId
    set({
      stats,
      bondXp,
      reaction: { type: reactionType, id: s.reaction.id + 1 },
      mood,
      feeding: showBowl ? true : s.feeding,
      feedingId,
      missions: missionId ? bump(s.missions, missionId) : s.missions,
      levelUp: after > before ? { level: after, title: titleFor(after), id: s.reaction.id + 1 } : s.levelUp,
    })
    // only the latest feed clears the bowl, so rapid taps don't cut it short
    if (showBowl) setTimeout(() => { if (get().feedingId === feedingId) set({ feeding: false }) }, over ? 1400 : 2100)
  },

  tick: (dt) =>
    set((s) => {
      if (s.mode === 'walk') return s // stats keep decaying at home and in the park
      const stats = {}
      for (const k of KEYS) stats[k] = clamp(s.stats[k] - DECAY[k] * dt)
      const min = Math.min(stats.hunger, stats.happiness, stats.energy, stats.cleanliness)
      const avg = (stats.hunger + stats.happiness + stats.energy + stats.cleanliness) / 4
      let d = 0
      if (min < 20) d = -2 * dt
      else if (avg > 62) d = 3 * dt
      return { stats, bondXp: Math.max(0, s.bondXp + d) }
    }),
}))
