import { createInitialState, DEFAULT_ISLAND_CROP, DEFAULT_SPRITE_SLOTS } from "./config.js";

const DB_NAME = "tomodachi_2d_diorama_db";
const STORE_NAME = "game_state";
const KEY = "current";

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function normalizeState(raw) {
  const base = createInitialState();
  if (!raw || typeof raw !== "object") return base;
  return {
    ...base,
    ...raw,
    inventory: { ...base.inventory, ...(raw.inventory || {}) },
    spriteSlots: { ...DEFAULT_SPRITE_SLOTS, ...(raw.spriteSlots || {}) },
    islandCrop: { ...DEFAULT_ISLAND_CROP, ...(raw.islandCrop || {}) },
    residents: Array.isArray(raw.residents) && raw.residents.length ? raw.residents : base.residents,
    relations: Array.isArray(raw.relations) && raw.relations.length ? raw.relations : base.relations,
  };
}

export async function loadState() {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(KEY);
      req.onsuccess = () => resolve(normalizeState(req.result));
      req.onerror = () => reject(req.error);
    });
  } catch {
    return createInitialState();
  }
}

export async function saveState(state) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(state, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ストレージ制限時は無視して続行
  }
}

export async function resetState() {
  const fresh = createInitialState();
  await saveState(fresh);
  return fresh;
}