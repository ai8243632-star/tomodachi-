export const CAMERA_MODES = ["island", "apartment", "room", "closeup", "park", "yatai"];

export const TIME_PHASES = [
  { name: "朝", start: 5, end: 11 },
  { name: "昼", start: 11, end: 16 },
  { name: "夕", start: 16, end: 19 },
  { name: "夜", start: 19, end: 5 },
];

export const ITEMS = [
  { id: "curry", name: "オムライス", price: 500, hunger: 45, fun: 10 },
  { id: "cake", name: "ショートケーキ", price: 800, hunger: 20, fun: 35 },
  { id: "tea", name: "ハーブティー", price: 300, hunger: 5, fun: 20 },
];

export const ROOMS = [
  { id: "room-101", label: "101号室", index: 0, capacity: 3 },
  { id: "room-102", label: "102号室", index: 1, capacity: 3 },
];

export const PARK_MILESTONES = [
  { amount: 0, label: "空き地公園", moodBonus: 2 },
  { amount: 3000, label: "ベンチと花壇", moodBonus: 6 },
  { amount: 10000, label: "噴水のある広場", moodBonus: 12 },
];

export const DEFAULT_SPRITE_SLOTS = {
  // 2409_2.png をそのまま読み込む初期値（切り抜き/透過は islandCrop で制御）
  islandBase: "./assets/2409_2.png",
  yatai: "./assets/sprites/yatai.png",
  avatar_r1: "./assets/sprites/avatars/r1.png",
  avatar_t1: "./assets/sprites/avatars/reimu.png",
  avatar_t2: "./assets/sprites/avatars/marisa.png",
  avatar_t3: "./assets/sprites/avatars/sakuya.png",
};

export const DEFAULT_ISLAND_CROP = {
  enabled: true,
  keyBg: true,
  threshold: 58,
  // 2409_2.png の左側「滝付き浮島」を拾うデフォルト比率（0〜100%）
  xPct: 1,
  yPct: 16,
  wPct: 50,
  hPct: 76,
};

export function createInitialState() {
  const residents = [
    {
      id: "r1",
      name: "ハル",
      level: 1,
      exp: 0,
      roomId: "room-101",
      favoriteFood: "curry",
      dislikedFood: "tea",
      personality: { energy: 75, social: 80, mood: 70 },
      needs: { hunger: 75, sleep: 80, fun: 70 },
      appearance: { skinColor: "#f3c6a5", hairColor: "#2f241d", outfitColor: "#3b82f6" },
      currentBubble: { type: "hunger", title: "お腹すいた…" },
    },
    {
      id: "r2",
      name: "ミオ",
      level: 1,
      exp: 0,
      roomId: "room-101",
      favoriteFood: "cake",
      dislikedFood: "curry",
      personality: { energy: 55, social: 65, mood: 75 },
      needs: { hunger: 65, sleep: 60, fun: 80 },
      appearance: { skinColor: "#f5d0b5", hairColor: "#6b3e26", outfitColor: "#ec4899" },
      currentBubble: null,
    },
    {
      id: "r3",
      name: "レン",
      level: 1,
      exp: 0,
      roomId: "room-101",
      favoriteFood: "tea",
      dislikedFood: "cake",
      personality: { energy: 65, social: 45, mood: 65 },
      needs: { hunger: 85, sleep: 50, fun: 55 },
      appearance: { skinColor: "#e8b896", hairColor: "#1f2937", outfitColor: "#10b981" },
      currentBubble: null,
    },
    {
      id: "t1",
      name: "霊夢（デモ）",
      level: 1,
      exp: 0,
      roomId: "room-102",
      favoriteFood: "tea",
      dislikedFood: "cake",
      personality: { energy: 75, social: 70, mood: 75 },
      needs: { hunger: 75, sleep: 80, fun: 70 },
      appearance: { skinColor: "#f5d0b5", hairColor: "#1f1b24", outfitColor: "#dc2626" },
      currentBubble: null,
    },
    {
      id: "t2",
      name: "魔理沙（デモ）",
      level: 1,
      exp: 0,
      roomId: "room-102",
      favoriteFood: "curry",
      dislikedFood: "tea",
      personality: { energy: 85, social: 80, mood: 75 },
      needs: { hunger: 65, sleep: 65, fun: 80 },
      appearance: { skinColor: "#f7d9c4", hairColor: "#eab308", outfitColor: "#1e293b" },
      currentBubble: null,
    },
    {
      id: "t3",
      name: "咲夜（デモ）",
      level: 1,
      exp: 0,
      roomId: "room-102",
      favoriteFood: "cake",
      dislikedFood: "curry",
      personality: { energy: 70, social: 55, mood: 70 },
      needs: { hunger: 80, sleep: 60, fun: 60 },
      appearance: { skinColor: "#f2cbb0", hairColor: "#cbd5e1", outfitColor: "#2563eb" },
      currentBubble: null,
    },
  ];

  const ids = residents.map((r) => r.id);
  const relations = [];
  for (const fromId of ids) {
    for (const toId of ids) {
      if (fromId === toId) continue;
      relations.push({ fromId, toId, score: 15, status: "stranger" });
    }
  }

  return {
    day: 1,
    timeOfDay: 8.5,
    money: 5000,
    timeSpeed: 1,
    parkDonation: 0,
    activeLocation: "island",
    cameraMode: "island",
    selectedResidentId: "r1",
    inventory: { curry: 1, cake: 1, tea: 1 },
    spriteSlots: { ...DEFAULT_SPRITE_SLOTS },
    islandCrop: { ...DEFAULT_ISLAND_CROP },
    residents,
    relations,
  };
}