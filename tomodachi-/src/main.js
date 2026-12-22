import { loadState, resetState, saveState } from "./storage.js";
import { stepSimulation } from "./simulation.js";
import { DioramaScene2D } from "./scene2d.js";
import { GameUI } from "./ui.js";

async function boot() {
  const canvas = document.getElementById("game-canvas");
  let state = await loadState();

  let ui = null;
  const scene = new DioramaScene2D(
    canvas,
    (locationId) => {
      state.activeLocation = locationId;
      ui?.toast(`移動: ${locationId}`);
    },
    (residentId) => {
      state.selectedResidentId = residentId;
      ui?.renderHud();
      ui?.openResidentModal(residentId);
    }
  );

  ui = new GameUI(state, scene, {
    onSave: () => saveState(state),
    onReset: async () => {
      const fresh = await resetState();
      Object.assign(state, fresh);
      scene.clearImageCache();
    },
  });

  let lastTime = performance.now();
  let saveTimer = 0;

  function loop(nowMs) {
    const dt = Math.min((nowMs - lastTime) / 1000, 0.25);
    lastTime = nowMs;

    stepSimulation(state, dt);
    scene.render(state, nowMs / 1000);
    ui.renderBubbles(scene.bubbleAnchors);
    ui.renderHud();

    saveTimer += dt;
    if (saveTimer >= 15) {
      saveTimer = 0;
      saveState(state);
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

boot();