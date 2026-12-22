import { ITEMS, PARK_MILESTONES, TIME_PHASES } from "./config.js";

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function getTimePhase(timeOfDay) {
  const h = ((timeOfDay % 24) + 24) % 24;
  for (const p of TIME_PHASES) {
    if (p.start < p.end) {
      if (h >= p.start && h < p.end) return p.name;
    } else if (h >= p.start || h < p.end) {
      return p.name;
    }
  }
  return "朝";
}

export function formatTime(state) {
  const totalMinutes = Math.floor(state.timeOfDay * 60) % (24 * 60);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const mm = String(totalMinutes % 60).padStart(2, "0");
  return `${state.day}日目 ${hh}:${mm}（${getTimePhase(state.timeOfDay)}）`;
}

export function getParkMilestone(amount) {
  let current = PARK_MILESTONES[0];
  for (const m of PARK_MILESTONES) {
    if (amount >= m.amount) current = m;
  }
  return current;
}

export function stepSimulation(state, dtSeconds) {
  const simHours = (dtSeconds / 12) * (state.timeSpeed || 1);
  state.timeOfDay += simHours;
  if (state.timeOfDay >= 24) {
    state.timeOfDay -= 24;
    state.day += 1;
  }

  const parkBonus = getParkMilestone(state.parkDonation).moodBonus;

  for (const r of state.residents) {
    r.needs.hunger = clamp(r.needs.hunger - simHours * 1.4, 0, 100);
    r.needs.sleep = clamp(r.needs.sleep - simHours * 1.1, 0, 100);
    r.needs.fun = clamp(r.needs.fun - simHours * 1.0, 0, 100);
    r.personality.mood = clamp(
      (r.needs.hunger * 0.35 + r.needs.sleep * 0.35 + r.needs.fun * 0.3) * 0.25 +
        r.personality.mood * 0.75 +
        parkBonus * 0.02 * simHours,
      0,
      100
    );

    if (!r.currentBubble && Math.random() < simHours * 0.08) {
      if (r.needs.hunger < 45) {
        r.currentBubble = { type: "hunger", title: "お腹すいた…" };
      } else if (r.needs.sleep < 40) {
        r.currentBubble = { type: "sleep", title: "眠い…" };
      } else {
        r.currentBubble = { type: "chat", title: "散歩したい♪" };
      }
    }
  }
}

export function donateToPark(state, amount) {
  if (state.money < amount) {
    return { ok: false, message: "所持金が足りません" };
  }
  const before = getParkMilestone(state.parkDonation);
  state.money -= amount;
  state.parkDonation += amount;
  const after = getParkMilestone(state.parkDonation);

  for (const r of state.residents) {
    r.exp += Math.floor(amount / 100);
    if (r.exp >= r.level * 100) {
      r.exp -= r.level * 100;
      r.level += 1;
    }
  }

  const upgraded = after.amount > before.amount;
  return {
    ok: true,
    message: upgraded
      ? `公園が「${after.label}」に進化！`
      : `公園へ ¥${amount.toLocaleString()} 寄付しました`,
  };
}

export function feedResident(state, residentId, itemId) {
  const r = state.residents.find((x) => x.id === residentId);
  const item = ITEMS.find((x) => x.id === itemId);
  if (!r || !item) return { ok: false, message: "対象が見つかりません" };

  if ((state.inventory[itemId] || 0) <= 0) {
    if (state.money < item.price) return { ok: false, message: "所持金が足りません" };
    state.money -= item.price;
  } else {
    state.inventory[itemId] -= 1;
  }

  let deltaMood = 6;
  let reaction = "おいしい！";
  if (r.favoriteFood === itemId) {
    deltaMood = 18;
    reaction = "大好物だ！最高！";
  } else if (r.dislikedFood === itemId) {
    deltaMood = -8;
    reaction = "うっ、ちょっと苦手…";
  }

  r.needs.hunger = clamp(r.needs.hunger + item.hunger, 0, 100);
  r.needs.fun = clamp(r.needs.fun + item.fun, 0, 100);
  r.personality.mood = clamp(r.personality.mood + deltaMood, 0, 100);
  r.exp += 25;
  if (r.exp >= r.level * 100) {
    r.exp -= r.level * 100;
    r.level += 1;
  }
  r.currentBubble = null;
  return { ok: true, message: `${r.name}: ${reaction}` };
}