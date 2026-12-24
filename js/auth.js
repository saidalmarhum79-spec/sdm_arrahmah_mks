// ============================================================
// HRIS Yayasan Ar-Rahmah — Autentikasi & Sesi
// ============================================================

function initAuth() {
  showLoading();
  if (sessionStorage.getItem("hris_admin") === "ok") {
    isAdmin = true;
    document.body.classList.add("admin-mode");
    document.getElementById("btn-open-admin-login")?.classList.add("hidden");
  }
  loadData();
}

async function loadData() {
  if (!API_URL || API_URL.includes("GANTI_DENGAN") || API_URL.trim() === "") {
    setTimeout(() => loadDemoData(), 800);
    return;
  }
  try {
    const url = API_KEY ? API_URL + "?key=" + encodeURIComponent(API_KEY) : API_URL;
    const r = await fetch(url, { redirect: "follow" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    if (j.status !== "ok") throw new Error(j.message || "Server error");
    
    allData = j.data;
    isDemoMode = false;
    window._hasFullAdminData = true;
    document.getElementById("data-source-badge")?.classList.add("hidden");
    
    document.getElementById("last-sync").textContent = "Diperbarui: " + new Date(allData.generated_at).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" });
    hideLoading();
    buildFilterDropdowns();
    buildProfilDropdown();
    applyFilters();
    checkEwsAlerts();
    showTab(activeTab || "dasbor");
    if ((activeTab || "dasbor") === "dasbor") {
      setTimeout(() => buildDasbor(), 100);
    }
  } catch(err) {
    console.warn("API Error:", err.message);
    document.getElementById("data-source-badge")?.classList.remove("hidden");
    loadDemoData();
  }
}

async function loadPublicNames() {
  window._hasFullAdminData = false;
  if (!API_URL || API_URL.includes("GANTI_DENGAN") || API_URL.trim() === "") {
    setTimeout(() => loadDemoData(), 500);
    return;
  }
  try {
    const r = await fetch(API_URL + "?action=getNames", { redirect: "follow" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    if (j.status !== "ok") throw new Error(j.message || "Server error");
    
    allData = {
      pegawai: j.names.map(n => ({ nama: n, status_pegawai: "Aktif", unit: "", jabatan_aktif: "" })),
      kepegawaian: [], jabatan: [], kepanitiaan: [], pendidikan: [], sertifikasi: [], keluarga: [], assessment: [], dokumen: []
    };
    hideLoading();
    showTab("form");
  } catch(err) {
    console.warn("Gagal memuat daftar nama:", err.message);
    loadDemoData();
  }
}

function reloadData() {
  allData = null;
  destroyCharts();
  showLoading();
  loadData();
}

function setupPinPasteListener() {
  const pinContainer = document.getElementById("pin-boxes");
  if (!pinContainer || pinContainer._pasteAttached) return;
  pinContainer._pasteAttached = true;
  pinContainer.addEventListener("paste", e => {
    e.preventDefault();
    const pasted = (e.clipboardData || window.clipboardData).getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    for (let i = 0; i < 6; i++) {
      const el = document.getElementById("pin-" + i);
      if (el) {
        el.value = pasted[i] || "";
        el.classList.toggle("filled", !!pasted[i]);
      }
    }
    if (pasted.length === 6) {
      submitPin();
    } else {
      document.getElementById("pin-" + pasted.length)?.focus();
    }
  });
}

function openAdminLogin() {
  setupPinPasteListener();
  const ls = document.getElementById("login-screen");
  ls.classList.remove("hidden-screen");
  ls.style.display = "flex";
  ls.style.opacity = "0";
  requestAnimationFrame(() => {
    ls.style.transition = "opacity 0.3s ease";
    ls.style.opacity = "1";
  });
  setTimeout(() => document.getElementById("pin-0")?.focus(), 300);
}

function closeAdminLogin() {
  const ls = document.getElementById("login-screen");
  ls.style.opacity = "0";
  setTimeout(() => {
    ls.style.display = "none";
    ls.classList.add("hidden-screen");
  }, 300);
  [0, 1, 2, 3, 4, 5].forEach(i => {
    const el = document.getElementById("pin-" + i);
    if (el) { el.value = ""; el.classList.remove("filled", "error"); }
  });
  document.getElementById("pin-error").classList.add("hidden");
}

function onPinInput(idx) {
  const inp = document.getElementById("pin-" + idx);
  const val = inp.value.replace(/\D/g, "");
  inp.value = val ? val.slice(-1) : "";
  inp.classList.toggle("filled", !!inp.value);
  document.getElementById("pin-error").classList.add("hidden");
  if (inp.value && idx < 5) document.getElementById("pin-" + (idx + 1))?.focus();
  if (idx === 5 && inp.value) submitPin();
}

function onPinKey(e, idx) {
  if (e.key === "Backspace" && !document.getElementById("pin-" + idx).value && idx > 0) document.getElementById("pin-" + (idx - 1))?.focus();
  if (e.key === "Enter") submitPin();
  if (e.key === "Escape") closeAdminLogin();
}

async function submitPin() {
  const entered = [0, 1, 2, 3, 4, 5].map(i => document.getElementById("pin-" + i)?.value || "").join("");
  if (entered.length < 6) { showPinError("Masukkan PIN lengkap (6 digit)"); return; }
  const btn = document.getElementById("btn-login");
  btn.disabled = true; btn.textContent = "Memverifikasi...";
  let valid = false;
  let apiFailed = false;

  if (API_URL && !API_URL.includes("GANTI_DENGAN") && !isDemoMode) {
    try {
      const r = await fetch(API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "verifyPin", pin: entered }), redirect: "follow" });
      const j = await r.json();
      valid = j.status === "ok";
    } catch(e) {
      console.warn("PIN verify via API gagal, fallback mode demo / local");
      apiFailed = true;
      valid = false;
    }
  }

  // Fallback validasi lokal untuk demo / offline (PIN default: 098765)
  if (!valid && (isDemoMode || !API_URL || API_URL.includes("GANTI_DENGAN") || apiFailed)) {
    if (entered === "098765") {
      valid = true;
    }
  }

  btn.disabled = false; btn.textContent = "Masuk sebagai Admin";
  if (valid) {
    sessionStorage.setItem("hris_admin", "ok");
    enterAdminMode(!allData);
    showToast("✓ Berhasil masuk sebagai Admin", "success");
  } else {
    showPinError("PIN salah. Silakan coba lagi.");
    [0, 1, 2, 3, 4, 5].forEach(i => {
      const el = document.getElementById("pin-" + i);
      if (el) { el.classList.add("error"); el.value = ""; el.classList.remove("filled"); }
    });
    setTimeout(() => {
      [0, 1, 2, 3, 4, 5].forEach(i => document.getElementById("pin-" + i)?.classList.remove("error"));
      document.getElementById("pin-0")?.focus();
    }, 500);
  }
}

function showPinError(msg) {
  const e = document.getElementById("pin-error");
  e.textContent = msg;
  e.classList.remove("hidden");
}

function enterAdminMode(shouldReload = false) {
  isAdmin = true;
  document.body.classList.add("admin-mode");
  closeAdminLogin();
  document.getElementById("btn-open-admin-login")?.classList.add("hidden");
  applyFilters();
  if (shouldReload) {
    showLoading();
    setTimeout(() => loadData(), 50);
  }
}

function adminLogout() {
  if (!confirm("Keluar dari sesi admin?")) return;
  isAdmin = false;
  sessionStorage.removeItem("hris_admin");
  document.body.classList.remove("admin-mode");
  document.getElementById("btn-open-admin-login")?.classList.remove("hidden");
  applyFilters();
  showToast("Anda telah keluar dari sesi admin", "info");
}

function showTab(tabName) {
  activeTab = tabName;
  document.getElementById("app-sidebar")?.classList.remove("mobile-open");
  ["dasbor", "filter", "profil", "form", "sanksi", "sk"].forEach(t => {
    const el = document.getElementById("tab-" + t);
    if (el) el.classList.add("hidden");
  });
  document.querySelectorAll(".nav-item").forEach(el => el.classList.remove("active"));
  const el = document.getElementById("tab-" + tabName);
  if (el) { el.classList.remove("hidden"); el.classList.add("fade-in"); }
  
  const titles = {
    dasbor: ["Dasbor Eksekutif", "Ringkasan data SDM seluruh unit Yayasan Ar-Rahmah Sulawesi"],
    filter: ["Filter & Data Pegawai", "Pencarian multi-kriteria seluruh pegawai"],
    profil: ["Profil Digital Pegawai", "Lihat & cetak profil individual pegawai"],
    sanksi: ["Pembinaan & Sanksi Pegawai", "Pencatatan Teguran Lisan, Teguran Tertulis, SP 1, SP 2, dan Pecat"],
    sk:     ["Data SK Kegiatan Pegawai", "Arsip Surat Keputusan (SK) keterlibatan guru & staf pada kegiatan"],
    form:   ["Input & Update Data Pegawai", "Isi atau perbarui data pegawai"]
  };
  if (titles[tabName]) {
    document.getElementById("page-title").textContent = titles[tabName][0];
    document.getElementById("page-subtitle").textContent = titles[tabName][1];
  }
  document.getElementById("nav-" + tabName)?.classList.add("active");
  if (tabName === "form") initForm();
  if (tabName === "dasbor" && allData) setTimeout(() => buildDasbor(), 80);
  if (tabName === "sanksi" && allData && typeof renderSanksiTab === "function") renderSanksiTab();
  if (tabName === "sk" && allData && typeof renderSkTab === "function") renderSkTab();
}

function showLoading() {
  document.getElementById("loading-state").classList.remove("hidden");
  document.getElementById("error-state").classList.add("hidden");
  ["dasbor", "filter", "profil", "form", "sanksi", "sk"].forEach(t => {
    const el = document.getElementById("tab-" + t);
    if (el) el.classList.add("hidden");
  });
}

function hideLoading() {
  document.getElementById("loading-state").classList.add("hidden");
  document.getElementById("error-state").classList.add("hidden");
}

// Inisialisasi otomatis saat DOM selesai dimuat
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAuth);
} else {
  initAuth();
}

