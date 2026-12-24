// ============================================================
// HRIS Yayasan Ar-Rahmah — Konfigurasi & Utilities
// ============================================================

var API_URL = "https://script.google.com/macros/s/AKfycbwCQIPL-bR8HPnOOzjYhxzkmqQutZflpueMUQ4rVmB1-CyYUCHmFc_Eul5dHwE3sg3r/exec";
var API_KEY = "d5837bd7-c4c1-455c-8d40-9eca36ce782c";

// Global State
var allData = null;
var charts = {};
var activeTab = "dasbor";
var isDemoMode = false;
var isAdmin = false;
var selectedPegawaiForAction = null;

// Utility — XSS-safe HTML escape
function escHtml(str) {
  if (str === null || str === undefined) return "";
  const d = document.createElement("div");
  d.textContent = String(str);
  return typeof d.innerHTML === "string" ? d.innerHTML : String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Utility — Form helpers
function getVal(id) {
  const el = document.getElementById(id);
  return el ? (el.value || "").trim() : "";
}

function formatDateForInput(dateVal) {
  if (!dateVal) return "";
  try {
    const d = new Date(dateVal);
    if (!isNaN(d.getTime())) {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    }
  } catch(e) {}
  if (typeof dateVal === "string" && dateVal.includes("T")) {
    return dateVal.split("T")[0];
  }
  return String(dateVal);
}

function setVal(id, val) {
  const el = document.getElementById(id);
  if (!el) return;
  if (val === null || val === undefined) {
    el.value = "";
    return;
  }
  if (el.type === "date") {
    el.value = formatDateForInput(val);
  } else {
    el.value = String(val);
  }
}

// Utility — Format Tanggal Indonesia
function formatDate(dateStr) {
  if (!dateStr) return "–";
  try {
    const d = new Date(dateStr);
    return isNaN(d) ? dateStr : d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  } catch(e) {}
  return dateStr;
}

// Toast Notifikasi
function showToast(msg, type) {
  let t = document.getElementById("hris-toast");
  if (!t) {
    t = document.createElement("div");
    t.id = "hris-toast";
    t.className = "toast";
    document.body.appendChild(t);
  }
  t.className = "toast " + (type || "info");
  t.textContent = msg;
  requestAnimationFrame(() => t.classList.add("show"));
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.remove("show"), 3000);
}

// Skor Kelengkapan Data Pegawai (0 - 100%)
function dataScore(p) {
  if (!allData) return 0;
  let s = 0;
  if ((allData.pendidikan || []).some(d => d.nama === p.nama)) s += 25;
  if ((allData.keluarga || []).some(d => d.nama === p.nama)) s += 25;
  if ((allData.sertifikasi || []).some(d => d.nama === p.nama)) s += 25;
  if ((allData.assessment || []).some(d => d.nama === p.nama)) s += 25;
  return s;
}

// Safely set element value
function setVal(id, val) {
  const el = document.getElementById(id);
  if (el && val !== undefined && val !== null) el.value = val;
}
function getVal(id) {
  return document.getElementById(id)?.value || "";
}
