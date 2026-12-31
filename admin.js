// --- admin.js (مزامنة وضع الصيانة مع Worker - الجزء 1/2) ---

async function syncMaintenanceModeToWorker(isMaint) {
  try {
    await fetch(ADMIN_SYNC_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "sync_settings",
        settings: {
          maintenance_mode: Boolean(isMaint)
        }
      })
    });
  } catch (e) {}
}

function syncMaintenanceButtonUI() {
  const btn = document.getElementById("admin-maintenance-btn");
  if (!btn) return;
  const isMaint = Boolean(getDB("maintenance_mode", false));
  btn.style.background = isMaint ? "#f59e0b" : "#10b981";
  btn.innerHTML = `<i class="fa-solid fa-power-off"></i> وضع الصيانة: ${isMaint ? "مفعل" : "معطل"}`;
}
async function toggleMaintenanceMode() {
  const nextVal = !Boolean(getDB("maintenance_mode", false));
  setDB("maintenance_mode", nextVal);
  syncMaintenanceButtonUI();
  if (typeof checkMaintenanceGate === "function") checkMaintenanceGate();
  await syncMaintenanceModeToWorker(nextVal);
  alert(nextVal ? "⚠️ تم تفعيل وضع الصيانة." : "✅ تم تعطيل وضع الصيانة.");
}
