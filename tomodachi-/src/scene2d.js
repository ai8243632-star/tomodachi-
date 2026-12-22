import { getParkMilestone, getTimePhase } from "./simulation.js";

export function inspectIslandImage(img) {
  const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const warnings = [];
  if (ratio > 1.55) warnings.push("横長シートの可能性（左の滝付き島をクロップ推奨）");
  if (img.naturalWidth < 800) warnings.push("解像度がやや低め");
  return {
    width: img.naturalWidth,
    height: img.naturalHeight,
    ratio: Number(ratio.toFixed(2)),
    needsCrop: ratio > 1.55,
    warnings,
  };
}

export class DioramaScene2D {
  constructor(canvas, onSelectLocation, onSelectResident, onInspectIsland) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onSelectLocation = onSelectLocation;
    this.onSelectResident = onSelectResident;
    this.onInspectIsland = onInspectIsland;

    this.imageCache = new Map();
    this.processedIsland = { key: "", canvas: null };
    this.lastIslandInspection = null;

    this.pan = { x: 0, y: 0 };
    this.zoom = 1;
    this.dragging = false;
    this.dragStart = { x: 0, y: 0 };
    this.dragMoved = false;

    this.hitAreas = [];
    this.bubbleAnchors = [];

    this._bindEvents();
    this.resize();
  }

  _bindEvents() {
    window.addEventListener("resize", () => this.resize());

    this.canvas.addEventListener("pointerdown", (e) => {
      this.dragging = true;
      this.dragMoved = false;
      this.dragStart = { x: e.clientX - this.pan.x, y: e.clientY - this.pan.y };
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.dragging) return;
      const nx = e.clientX - this.dragStart.x;
      const ny = e.clientY - this.dragStart.y;
      if (Math.hypot(nx - this.pan.x, ny - this.pan.y) > 4) this.dragMoved = true;
      this.pan.x = nx;
      this.pan.y = ny;
    });

    window.addEventListener("pointerup", (e) => {
      if (!this.dragging) return;
      this.dragging = false;
      if (this.dragMoved) return;
      this._handleClick(e.clientX, e.clientY);
    });

    this.canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.08 : 0.92;
        this.zoom = Math.max(0.65, Math.min(2.0, this.zoom * factor));
      },
      { passive: false }
    );
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(window.innerWidth * dpr);
    this.canvas.height = Math.floor(window.innerHeight * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  getImage(src, slotKey = "") {
    if (!src || typeof src !== "string") return null;
    const trimmed = src.trim();
    if (!trimmed) return null;

    const cached = this.imageCache.get(trimmed);
    if (cached) return cached.status === "loaded" ? cached.img : null;

    const entry = { status: "loading", img: new Image() };
    entry.img.onload = () => {
      entry.status = "loaded";
      if (slotKey === "islandBase") {
        this.lastIslandInspection = inspectIslandImage(entry.img);
        this.onInspectIsland?.(this.lastIslandInspection);
      }
    };
    entry.img.onerror = () => {
      entry.status = "error";
    };
    entry.img.src = trimmed;
    this.imageCache.set(trimmed, entry);
    return null;
  }

  clearImageCache() {
    this.imageCache.clear();
    this.processedIsland = { key: "", canvas: null };
    this.lastIslandInspection = null;
  }

  _buildIslandCanvas(img, crop) {
    const cfg = crop || {
      enabled: false,
      keyBg: false,
      threshold: 58,
      xPct: 0,
      yPct: 0,
      wPct: 100,
      hPct: 100,
    };
    const key = `${img.src}|${img.naturalWidth}x${img.naturalHeight}|${JSON.stringify(cfg)}`;
    if (this.processedIsland.key === key && this.processedIsland.canvas) {
      return this.processedIsland.canvas;
    }

    const sx = cfg.enabled ? Math.floor(img.naturalWidth * (cfg.xPct / 100)) : 0;
    const sy = cfg.enabled ? Math.floor(img.naturalHeight * (cfg.yPct / 100)) : 0;
    const sw = cfg.enabled
      ? Math.max(1, Math.floor(img.naturalWidth * (cfg.wPct / 100)))
      : img.naturalWidth;
    const sh = cfg.enabled
      ? Math.max(1, Math.floor(img.naturalHeight * (cfg.hPct / 100)))
      : img.naturalHeight;

    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    const octx = out.getContext("2d");
    octx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

    if (cfg.keyBg) {
      try {
        const data = octx.getImageData(0, 0, sw, sh);
        const d = data.data;
        const bgR = d[0], bgG = d[1], bgB = d[2];
        const th = Number(cfg.threshold ?? 58);
        for (let i = 0; i < d.length; i += 4) {
          const dist = Math.hypot(d[i] - bgR, d[i + 1] - bgG, d[i + 2] - bgB);
          if (dist < th) {
            d[i + 3] = 0;
          } else if (dist < th + 24) {
            d[i + 3] = Math.round(((dist - th) / 24) * d[i + 3]);
          }
        }
        octx.putImageData(data, 0, 0);
      } catch {
        // CORS制限時は切り抜き画像のみ描画
      }
    }

    this.processedIsland = { key, canvas: out };
    return out;
  }

  _handleClick(clientX, clientY) {
    for (let i = this.hitAreas.length - 1; i >= 0; i--) {
      const h = this.hitAreas[i];
      if (clientX >= h.x && clientX <= h.x + h.w && clientY >= h.y && clientY <= h.y + h.h) {
        if (h.type === "resident" && this.onSelectResident) {
          this.onSelectResident(h.residentId);
          return;
        }
        if (h.type === "location" && this.onSelectLocation) {
          this.onSelectLocation(h.locationId);
          return;
        }
      }
    }
  }

  focusLocation(mode) {
    this.pan = { x: 0, y: 0 };
    if (mode === "island") this.zoom = 1.0;
    else if (mode === "apartment") this.zoom = 1.25;
    else if (mode === "room") this.zoom = 1.45;
    else if (mode === "closeup") this.zoom = 1.65;
    else if (mode === "park" || mode === "yatai") this.zoom = 1.35;
  }

  render(state, nowSec) {
    const ctx = this.ctx;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const phase = getTimePhase(state.timeOfDay);

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (phase === "夜") {
      sky.addColorStop(0, "#172554");
      sky.addColorStop(1, "#312e81");
    } else if (phase === "夕") {
      sky.addColorStop(0, "#fb923c");
      sky.addColorStop(1, "#fde68a");
    } else {
      sky.addColorStop(0, "#9fd5f5");
      sky.addColorStop(1, "#f6f0de");
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    this.hitAreas = [];
    this.bubbleAnchors = [];

    const cx = w * 0.5 + this.pan.x;
    const cy = h * 0.53 + this.pan.y;
    const baseW = Math.min(w * 0.86, 980) * this.zoom;
    const baseH = Math.min(h * 0.72, 560) * this.zoom;

    const slots = state.spriteSlots || {};
    const islandImg = this.getImage(slots.islandBase, "islandBase");
    if (islandImg) {
      const processed = this._buildIslandCanvas(islandImg, state.islandCrop);
      const scale = Math.min(baseW / processed.width, baseH / processed.height);
      const dw = processed.width * scale;
      const dh = processed.height * scale;
      const dx = cx - dw * 0.5;
      const dy = cy - dh * 0.5;
      ctx.drawImage(processed, dx, dy, dw, dh);
      this.hitAreas.push({ type: "location", locationId: "island", x: dx, y: dy, w: dw, h: dh });
    } else {
      ctx.beginPath();
      ctx.ellipse(cx, cy + baseH * 0.08, baseW * 0.36, baseH * 0.24, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#84cc16";
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#4e2f18";
      ctx.stroke();
    }

    const aptW = baseW * 0.26;
    const aptH = baseH * 0.34;
    const aptX = cx - baseW * 0.33;
    const aptY = cy - baseH * 0.32;
    this._drawApartment(ctx, aptX, aptY, aptW, aptH);

    const park = getParkMilestone(state.parkDonation);
    const parkX = cx - baseW * 0.02;
    const parkY = cy - baseH * 0.08;
    this._drawPark(ctx, parkX, parkY, baseW * 0.19, baseH * 0.17, park, nowSec);

    const yataiW = baseW * 0.2;
    const yataiH = baseH * 0.2;
    const yataiX = cx + baseW * 0.18;
    const yataiY = cy - baseH * 0.03;
    const yataiImg = this.getImage(slots.yatai, "yatai");
    if (yataiImg) {
      ctx.drawImage(yataiImg, yataiX, yataiY, yataiW, yataiH);
    } else {
      this._drawYataiFallback(ctx, yataiX, yataiY, yataiW, yataiH);
    }
    this.hitAreas.push({ type: "location", locationId: "yatai", x: yataiX, y: yataiY, w: yataiW, h: yataiH });

    state.residents.forEach((r, idx) => {
      const angle = nowSec * 0.35 + idx * 1.05;
      const rx = cx + Math.cos(angle) * baseW * 0.18;
      const ry = cy + baseH * 0.11 + Math.sin(angle * 1.3) * baseH * 0.08;
      const radius = Math.max(14, baseW * 0.022);

      const avatarImg = this.getImage(slots[`avatar_${r.id}`], `avatar_${r.id}`);
      ctx.save();
      ctx.beginPath();
      ctx.arc(rx, ry, radius, 0, Math.PI * 2);
      ctx.fillStyle = r.appearance?.outfitColor || "#3b82f6";
      ctx.fill();
      ctx.lineWidth = state.selectedResidentId === r.id ? 3.5 : 2;
      ctx.strokeStyle = state.selectedResidentId === r.id ? "#f59e0b" : "#4e2f18";
      ctx.stroke();

      if (avatarImg) {
        ctx.clip();
        ctx.drawImage(avatarImg, rx - radius, ry - radius, radius * 2, radius * 2);
      }
      ctx.restore();

      this.hitAreas.push({
        type: "resident",
        residentId: r.id,
        x: rx - radius,
        y: ry - radius,
        w: radius * 2,
        h: radius * 2,
      });

      if (r.currentBubble) {
        this.bubbleAnchors.push({
          residentId: r.id,
          x: rx,
          y: ry - radius - 6,
          title: r.currentBubble.title,
        });
      }
    });

    if (phase === "夜") {
      ctx.fillStyle = "rgba(15, 23, 42, 0.25)";
      ctx.fillRect(0, 0, w, h);
    }
  }

  _drawApartment(ctx, x, y, w, h) {
    ctx.fillStyle = "#fff7e6";
    ctx.strokeStyle = "#4e2f18";
    ctx.lineWidth = 3;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    const halfH = h / 2;
    ctx.beginPath();
    ctx.moveTo(x, y + halfH);
    ctx.lineTo(x + w, y + halfH);
    ctx.stroke();

    ctx.fillStyle = "#4e2f18";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("101", x + 8, y + 18);
    ctx.fillText("102", x + 8, y + halfH + 18);

    this.hitAreas.push({ type: "location", locationId: "room-101", x, y, w, h: halfH });
    this.hitAreas.push({ type: "location", locationId: "room-102", x, y: y + halfH, w, h: halfH });
  }

  _drawPark(ctx, x, y, w, h, park, nowSec) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.strokeStyle = "#4e2f18";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();

    if (park.amount >= 10000) {
      const pulse = 6 + Math.sin(nowSec * 6) * 2;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.5, pulse, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fill();
    }

    ctx.fillStyle = "#2f2014";
    ctx.font = "bold 11px sans-serif";
    ctx.fillText(park.label, x + 8, y + h - 8);
    this.hitAreas.push({ type: "location", locationId: "park", x, y, w, h });
  }

  _drawYataiFallback(ctx, x, y, w, h) {
    ctx.fillStyle = "#7c2d12";
    ctx.strokeStyle = "#4e2f18";
    ctx.lineWidth = 3;
    ctx.fillRect(x, y + h * 0.25, w, h * 0.75);
    ctx.strokeRect(x, y + h * 0.25, w, h * 0.75);

    ctx.fillStyle = "#dc2626";
    ctx.fillRect(x - 6, y, w + 12, h * 0.3);
    ctx.strokeRect(x - 6, y, w + 12, h * 0.3);

    ctx.fillStyle = "#fff7e6";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText("すし", x + w * 0.36, y + h * 0.21);
  }
}