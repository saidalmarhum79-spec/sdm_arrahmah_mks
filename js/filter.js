// ============================================================
// HRIS Yayasan Ar-Rahmah — Filter Multi-Kriteria & Table
// ============================================================

function buildFilterDropdowns() {
  if (!allData) return;
  const js = new Set(allData.pegawai.filter(p => p.jabatan_aktif).map(p => p.jabatan_aktif));
  const sel = document.getElementById("f-jabatan");
  if (!sel) return;
  sel.innerHTML = '<option value="">Semua Jabatan</option>';
  [...js].sort().forEach(j => {
    const o = document.createElement("option");
    o.value = o.textContent = j;
    sel.appendChild(o);
  });
}

function normalizeStatusKep(st) {
  if (!st) return "";
  const s = st.trim();
  if (s === "GTY") return "PTY";
  if (s === "GTTY") return "PTTY";
  return s;
}

function normalizeUnit(u) {
  if (!u) return "";
  return u.trim() === "Yayasan" ? "Divisi Yayasan" : u.trim();
}

function applyFilters() {
  if (!allData) return;
  const fS = (document.getElementById("f-search-nama")?.value || "").toLowerCase().trim();
  const fU = document.getElementById("f-unit")?.value || "";
  const fA = document.getElementById("f-usia")?.value || "";
  const fSt = document.getElementById("f-status-kep")?.value || "";
  const fSP = document.getElementById("f-status-pegawai")?.value || "";
  const fJ = document.getElementById("f-jabatan")?.value || "";
  const fG = document.getElementById("f-gender")?.value || "";
  const fP = document.getElementById("f-pilar")?.value || "";
  const fN = document.getElementById("f-nikah")?.value || "";
  const fM = document.getElementById("f-masa-kerja")?.value || "";
  const fHP = document.getElementById("f-has-pendidikan")?.value || "";
  const fHK = document.getElementById("f-has-keluarga")?.value || "";
  const fHS = document.getElementById("f-has-sertifikasi")?.value || "";
  const fHA = document.getElementById("f-has-assessment")?.value || "";

  const nPS = new Set((allData.pendidikan || []).map(d => d.nama));
  const nKS = new Set((allData.keluarga || []).map(d => d.nama));
  const nSS = new Set((allData.sertifikasi || []).map(d => d.nama));
  const nAS = new Set((allData.assessment || []).map(d => d.nama));

  const todayStr = new Date().toISOString().slice(0, 10);
  const activeCutiNames = new Set(
    (allData.cuti || [])
      .filter(c => c.status_persetujuan !== "Ditolak" && c.status_persetujuan !== "Selesai" && c.tanggal_mulai && c.tanggal_selesai && todayStr >= c.tanggal_mulai && todayStr <= c.tanggal_selesai)
      .map(c => c.nama)
  );

  let r = allData.pegawai;
  const tot = r.length;

  const nonAktifList = ["Resign", "Pensiun", "Non-Aktif", "Dipecat"];
  if (fSP === "Aktif") {
    r = r.filter(p => p.status_pegawai === "Aktif" && !activeCutiNames.has(p.nama));
  } else if (fSP === "Cuti") {
    r = r.filter(p => p.status_pegawai === "Cuti" || activeCutiNames.has(p.nama));
  } else if (fSP === "Resign") {
    r = r.filter(p => nonAktifList.includes(p.status_pegawai));
  } else if (fSP === "Semua") {
    // Return all
  } else {
    // Default ("" / Aktif & Cuti): tampilkan pegawai aktif dan cuti (bukan resign/dipecat/pensiun)
    r = r.filter(p => !nonAktifList.includes(p.status_pegawai));
  }

  if (fS) r = r.filter(p => p.nama.toLowerCase().includes(fS));
  if (fU) r = r.filter(p => normalizeUnit(p.unit) === fU || normalizeUnit(p.unit_jabatan) === fU);
  if (fA) r = r.filter(p => p.kelompok_usia === fA);
  if (fSt) r = r.filter(p => normalizeStatusKep(p.status_kepegawaian) === fSt);
  if (fJ) r = r.filter(p => p.jabatan_aktif === fJ);
  if (fG) r = r.filter(p => p.jenis_kelamin === fG);
  if (fP) r = r.filter(p => p.pilar_sdm === fP);
  if (fN) r = r.filter(p => p.status_pernikahan === fN);
  if (fM) r = r.filter(p => p.kelompok_masa_kerja === fM);

  if (fHP) r = r.filter(p => fHP === "yes" ? nPS.has(p.nama) : !nPS.has(p.nama));
  if (fHK) r = r.filter(p => fHK === "yes" ? nKS.has(p.nama) : !nKS.has(p.nama));
  if (fHS) r = r.filter(p => fHS === "yes" ? nSS.has(p.nama) : !nSS.has(p.nama));
  if (fHA) r = r.filter(p => fHA === "yes" ? nAS.has(p.nama) : !nAS.has(p.nama));

  renderTable(r);
  document.getElementById("filter-count").textContent = r.length;
  document.getElementById("filter-total").textContent = tot;

  const ac = [fS, fU, fA, fSt, fSP, fJ, fG, fP, fN, fM, fHP, fHK, fHS, fHA].filter(v => v !== "").length;
  const bg = document.getElementById("active-filter-badge");
  if (bg) {
    bg.textContent = ac + " filter aktif";
    bg.classList.toggle("hidden", ac === 0);
  }
  window._filteredResult = r;
}

function resetFilters() {
  ["f-search-nama"].forEach(id => { const e = document.getElementById(id); if (e) e.value = ""; });
  ["f-unit", "f-usia", "f-status-kep", "f-status-pegawai", "f-jabatan", "f-gender", "f-pilar", "f-nikah", "f-masa-kerja", "f-has-pendidikan", "f-has-keluarga", "f-has-sertifikasi", "f-has-assessment"].forEach(id => { const e = document.getElementById(id); if (e) e.value = ""; });
  applyFilters();
}

function openProfilByIndex(idx) {
  const p = window._currentTableData?.[idx] || window._filteredResult?.[idx];
  if (p) openProfil(p.nama);
}

function openQuickStatusByIndex(idx) {
  const p = window._currentTableData?.[idx] || window._filteredResult?.[idx];
  if (p) openQuickStatusModal(p.nama, p.status_pegawai);
}

function openQuickJabatanByIndex(idx) {
  const p = window._currentTableData?.[idx] || window._filteredResult?.[idx];
  if (p) openQuickJabatanModal(p.nama, p.jabatan_aktif || "", p.unit || "");
}

function renderTable(data) {
  const pB = { "Tenaga Pendidik": "badge-sky", "Tenaga Kependidikan": "badge-gold", "Tenaga Penunjang/Operasional": "badge-violet" };
  const tb = document.getElementById("table-body");
  if (!tb) return;
  window._currentTableData = data;
  if (!data.length) {
    tb.innerHTML = '<tr><td colspan="9" class="text-center text-slate-400 py-10">Tidak ada data</td></tr>';
    return;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const activeCutiNames = new Set(
    (allData?.cuti || [])
      .filter(c => c.status_persetujuan !== "Ditolak" && c.status_persetujuan !== "Selesai" && c.tanggal_mulai && c.tanggal_selesai && todayStr >= c.tanggal_mulai && todayStr <= c.tanggal_selesai)
      .map(c => c.nama)
  );

  tb.innerHTML = data.map((p, idx) => {
    const sc = dataScore(p);
    const col = sc === 100 ? "#059669" : sc >= 50 ? "#D97706" : "#DC2626";
    const isCuti = p.status_pegawai === "Cuti" || activeCutiNames.has(p.nama);
    const isResign = ["Resign", "Pensiun", "Non-Aktif", "Dipecat"].includes(p.status_pegawai);
    const statusBadge = isCuti
      ? `<span class="badge badge-amber ml-1.5" style="font-size:10px;">Cuti</span>`
      : isResign
      ? `<span class="badge ${p.status_pegawai === 'Dipecat' ? 'badge-dark' : 'badge-rose'} ml-1.5" style="font-size:10px;">${escHtml(p.status_pegawai)}</span>`
      : '';

    const adminActions = isAdmin ? `
      <span class="text-slate-300">·</span>
      <button onclick="openQuickCutiByIndex(${idx})" class="text-amber-600 hover:text-amber-800 text-xs font-semibold" title="Catat Cuti">+Cuti</button>
      <span class="text-slate-300">·</span>
      <button onclick="openQuickSanksiByIndex(${idx})" class="text-rose-600 hover:text-rose-800 text-xs font-semibold" title="Catat Pembinaan / Sanksi">Sanksi</button>
      <span class="text-slate-300">·</span>
      <button onclick="openQuickSkByIndex(${idx})" class="text-violet-600 hover:text-violet-800 text-xs font-semibold" title="Tambah SK Kegiatan">+SK</button>
      <span class="text-slate-300">·</span>
      <button onclick="openQuickStatusByIndex(${idx})" class="text-slate-600 hover:text-slate-800 text-xs font-semibold" title="Ubah Status Pegawai">Status</button>
      <span class="text-slate-300">·</span>
      <button onclick="openQuickJabatanByIndex(${idx})" class="text-sky-700 hover:text-sky-900 text-xs font-semibold" title="Mutasi Jabatan">Mutasi</button>
    ` : '';
    return `<tr>
      <td class="font-mono text-xs text-slate-500">${escHtml(p.niy)}</td>
      <td class="font-medium text-slate-800">${escHtml(p.nama)}${statusBadge}</td>
      <td><span class="badge badge-slate">${escHtml(normalizeUnit(p.unit))}</span></td>
      <td><span class="badge badge-gray">${escHtml(normalizeStatusKep(p.status_kepegawaian))}</span></td>
      <td class="text-slate-700">${escHtml(p.jabatan_aktif || "–")}${p.rincian_tugas ? ` <span class="text-slate-400 text-xs">· ${escHtml(p.rincian_tugas)}</span>` : ""}</td>
      <td><span class="badge ${pB[p.pilar_sdm] || "badge-gray"}" style="font-size:10.5px">${escHtml(p.pilar_sdm)}</span></td>
      <td class="text-slate-500 text-xs">${escHtml(p.kelompok_masa_kerja)}</td>
      <td><div class="flex items-center gap-1.5"><div class="progress-bar-track" style="width:40px"><div class="progress-bar-fill" style="width:${sc}%;background:${col}"></div></div><span class="text-xs font-semibold" style="color:${col}">${sc}%</span></div></td>
      <td>
        <div class="flex items-center gap-1">
          <button onclick="openProfilByIndex(${idx})" class="text-sky-600 hover:text-sky-800 text-xs font-semibold">Profil</button>
          ${adminActions}
        </div>
      </td>
    </tr>`;
  }).join("");
}

function csvSafe(v) {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function exportToCSV() {
  const d = window._filteredResult || [];
  if (!d.length) { showToast("Tidak ada data", "error"); return; }
  const h = ["NIY", "Nama", "Status Kerja", "Unit", "Status Kepegawaian", "Jabatan", "Pilar", "Masa Kerja", "Gender", "Nikah", "Kelengkapan%"];
  const rows = d.map(p => [p.niy, p.nama, p.status_pegawai || "Aktif", p.unit, p.status_kepegawaian, p.jabatan_aktif, p.pilar_sdm, p.kelompok_masa_kerja, p.jenis_kelamin, p.status_pernikahan, dataScore(p)]);
  const csv = [h, ...rows].map(r => r.map(c => `"${csvSafe(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const b = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const u = URL.createObjectURL(b);
  const a = document.createElement("a");
  a.href = u;
  a.download = `Pegawai_ArRahmah_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(u);
  showToast(`✓ ${d.length} data diexport`, "success");
}
