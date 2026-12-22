import { CAMERA_MODES, ITEMS } from "./config.js";
import { donateToPark, feedResident, formatTime, getParkMilestone } from "./simulation.js";

export class GameUI {
  constructor(state, scene, actions) {
    this.state = state;
    this.scene = scene;
    this.actions = actions;

    this.els = {
      time: document.getElementById("time-display"),
      park: document.getElementById("park-display"),
      money: document.getElementById("money-display"),
      speed: document.getElementById("btn-speed"),
      assets: document.getElementById("btn-assets"),
      residents: document.getElementById("resident-buttons"),
      camera: document.getElementById("btn-camera"),
      save: document.getElementById("btn-save"),
      reset: document.getElementById("btn-reset"),
      donate1000: document.getElementById("btn-donate-1000"),
      donate3000: document.getElementById("btn-donate-3000"),
      bubbles: document.getElementById("bubbles-layer"),
      backdrop: document.getElementById("modal-backdrop"),
      modalTitle: document.getElementById("modal-title"),
      modalBody: document.getElementById("modal-body"),
      modalChoices: document.getElementById("modal-choices"),
      modalClose: document.getElementById("modal-close"),
      toast: document.getElementById("toast"),
    };

    this._bind();
    this.renderHud();
  }

  _bind() {
    this.els.speed.addEventListener("click", () => {
      const order = [1, 3, 10];
      const idx = order.indexOf(this.state.timeSpeed || 1);
      this.state.timeSpeed = order[(idx + 1) % order.length];
      this.renderHud();
    });

    this.els.assets.addEventListener("click", () => this.openAssetSlotsModal());

    this.els.camera.addEventListener("click", () => {
      const idx = CAMERA_MODES.indexOf(this.state.cameraMode);
      const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
      this.state.cameraMode = next;
      this.scene.focusLocation(next);
      this.toast(`カメラ: ${next}`);
    });

    document.querySelectorAll(".dock-actions [data-loc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const loc = btn.dataset.loc;
        this.state.activeLocation = loc;
        this.state.cameraMode = loc.startsWith("room") ? "room" : loc;
        this.scene.focusLocation(this.state.cameraMode);
        this.renderHud();
      });
    });

    this.els.donate1000.addEventListener("click", () => this._handleDonate(1000));
    this.els.donate3000.addEventListener("click", () => this._handleDonate(3000));

    this.els.save.addEventListener("click", async () => {
      await this.actions.onSave();
      this.toast("保存しました");
    });

    this.els.reset.addEventListener("click", async () => {
      await this.actions.onReset();
      this.renderHud();
      this.toast("初期化しました");
    });

    this.els.modalClose.addEventListener("click", () => this.closeModal());
    this.els.backdrop.addEventListener("click", (e) => {
      if (e.target === this.els.backdrop) this.closeModal();
    });
  }

  _handleDonate(amount) {
    const res = donateToPark(this.state, amount);
    this.toast(res.message);
    this.renderHud();
    this.actions.onSave();
  }

  renderHud() {
    const park = getParkMilestone(this.state.parkDonation);
    this.els.time.textContent = formatTime(this.state);
    this.els.park.textContent = `公園: ${park.label} (¥${this.state.parkDonation.toLocaleString()})`;
    this.els.money.textContent = `¥${this.state.money.toLocaleString()}`;
    this.els.speed.textContent = `${this.state.timeSpeed || 1}x`;

    this.els.residents.innerHTML = "";
    for (const r of this.state.residents) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = `${r.name} Lv.${r.level}`;
      if (r.id === this.state.selectedResidentId) btn.classList.add("active");
      btn.addEventListener("click", () => {
        this.state.selectedResidentId = r.id;
        this.openResidentModal(r.id);
        this.renderHud();
      });
      this.els.residents.appendChild(btn);
    }
  }

  renderBubbles(anchors) {
    this.els.bubbles.innerHTML = "";
    for (const a of anchors) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "bubble";
      el.textContent = a.title;
      el.style.left = `${a.x}px`;
      el.style.top = `${a.y}px`;
      el.addEventListener("click", () => this.openResidentModal(a.residentId));
      this.els.bubbles.appendChild(el);
    }
  }

  openResidentModal(residentId) {
    const r = this.state.residents.find((x) => x.id === residentId);
    if (!r) return;
    this.state.selectedResidentId = r.id;
    this.els.modalTitle.textContent = `${r.name}（Lv.${r.level} / 気分 ${Math.round(r.personality.mood)}）`;
    this.els.modalBody.innerHTML = `
      <div>満腹: ${Math.round(r.needs.hunger)} / 睡眠: ${Math.round(r.needs.sleep)} / 娯楽: ${Math.round(r.needs.fun)}</div>
      <div>部屋: ${r.roomId}</div>
    `;
    this.els.modalChoices.innerHTML = "";
    for (const item of ITEMS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = `${item.name}（在庫 ${this.state.inventory[item.id] || 0} / ¥${item.price}）`;
      btn.addEventListener("click", () => {
        const res = feedResident(this.state, r.id, item.id);
        this.toast(res.message);
        this.renderHud();
        this.actions.onSave();
        this.closeModal();
      });
      this.els.modalChoices.appendChild(btn);
    }
    this.els.backdrop.classList.remove("hidden");
  }

  openAssetSlotsModal() {
    const slots = this.state.spriteSlots;
    const crop = this.state.islandCrop;

    this.els.modalTitle.textContent = "素材スロット＆浮島クロップ設定";
    this.els.modalBody.innerHTML = `
      <div class="slot-row">
        <label>浮島ベース PNG（islandBase）</label>
        <input id="slot-islandBase" type="text" value="${slots.islandBase || ""}" />
      </div>
      <div class="slot-row">
        <label>寿司屋台 PNG（yatai）</label>
        <input id="slot-yatai" type="text" value="${slots.yatai || ""}" />
      </div>
      <div class="slot-grid-2">
        <div class="slot-row"><label>左島 X (%)</label><input id="crop-x" type="number" value="${crop.xPct}" /></div>
        <div class="slot-row"><label>左島 Y (%)</label><input id="crop-y" type="number" value="${crop.yPct}" /></div>
        <div class="slot-row"><label>幅 W (%)</label><input id="crop-w" type="number" value="${crop.wPct}" /></div>
        <div class="slot-row"><label>高さ H (%)</label><input id="crop-h" type="number" value="${crop.hPct}" /></div>
      </div>
      <div class="slot-grid-2">
        <div class="slot-row"><label>簡易透過しきい値</label><input id="crop-th" type="number" value="${crop.threshold}" /></div>
        <div class="slot-row">
          <label>クロップ＆簡易透過</label>
          <div>
            <label><input id="crop-en" type="checkbox" ${crop.enabled ? "checked" : ""} /> クロップ</label>
            <label style="margin-left:8px;"><input id="crop-key" type="checkbox" ${crop.keyBg ? "checked" : ""} /> 透過</label>
          </div>
        </div>
      </div>
    `;

    this.els.modalChoices.innerHTML = "";
    const applyBtn = document.createElement("button");
    applyBtn.type = "button";
    applyBtn.textContent = "反映して保存";
    applyBtn.addEventListener("click", async () => {
      this.state.spriteSlots.islandBase = document.getElementById("slot-islandBase").value.trim();
      this.state.spriteSlots.yatai = document.getElementById("slot-yatai").value.trim();
      this.state.islandCrop = {
        enabled: document.getElementById("crop-en").checked,
        keyBg: document.getElementById("crop-key").checked,
        threshold: Number(document.getElementById("crop-th").value) || 58,
        xPct: Number(document.getElementById("crop-x").value) || 0,
        yPct: Number(document.getElementById("crop-y").value) || 0,
        wPct: Number(document.getElementById("crop-w").value) || 100,
        hPct: Number(document.getElementById("crop-h").value) || 100,
      };
      this.scene.clearImageCache();
      await this.actions.onSave();
      this.toast("素材設定を反映しました");
      this.closeModal();
    });

    const rawBtn = document.createElement("button");
    rawBtn.type = "button";
    rawBtn.textContent = "調整なし（そのまま表示）";
    rawBtn.addEventListener("click", async () => {
      this.state.islandCrop = { ...this.state.islandCrop, enabled: false, keyBg: false };
      this.scene.clearImageCache();
      await this.actions.onSave();
      this.toast("そのまま表示に切り替えました");
      this.closeModal();
    });

    this.els.modalChoices.append(applyBtn, rawBtn);
    this.els.backdrop.classList.remove("hidden");
  }

  closeModal() {
    this.els.backdrop.classList.add("hidden");
  }

  toast(msg) {
    this.els.toast.textContent = msg;
    this.els.toast.classList.remove("hidden");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.els.toast.classList.add("hidden"), 2200);
  }
}