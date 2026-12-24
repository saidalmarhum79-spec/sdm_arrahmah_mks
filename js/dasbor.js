// ============================================================
// HRIS Yayasan Ar-Rahmah — Dasbor Eksekutif & Chart.js
// ============================================================

function normalizeUnitName(u) {
  if (!u) return "";
  return u.trim() === "Yayasan" ? "Divisi Yayasan" : u.trim();
}

function getActiveCutiData() {
  const today = new Date().toISOString().slice(0, 10);
  const activeLeaves = (allData?.cuti || [])
    .filter(c => {
      if (!c.nama) return false;
      if (c.status_persetujuan === "Ditolak" || c.status_persetujuan === "Selesai") return false;
      return !!(c.tanggal_mulai && c.tanggal_selesai && c.tanggal_mulai <= today && c.tanggal_selesai >= today);
    })
    .sort((a, b) => (a.tanggal_selesai || "").localeCompare(b.tanggal_selesai || ""));

  const activeNameSet = new Set(activeLeaves.map(c => c.nama.trim().toLowerCase()));

  // Sertakan pegawai berstatus "Cuti" di Master Pegawai yang belum tercatat di sheet Data Cuti
  const masterOnlyCuti = (allData?.pegawai || [])
    .filter(p => p.status_pegawai === "Cuti" && p.nama && !activeNameSet.has(p.nama.trim().toLowerCase()))
    .map(p => ({
      nama: p.nama,
      unit: normalizeUnitName(p.unit || p.unit_jabatan),
      jenis_cuti: "Cuti (Status Master)",
      tanggal_mulai: "",
      tanggal_selesai: "",
      durasi_hari: "",
      pengganti_inval: "",
      status_persetujuan: "Aktif"
    }));

  const combined = [...activeLeaves, ...masterOnlyCuti];
  const allCutiNames = new Set(combined.map(c => c.nama.trim().toLowerCase()));
  return { list: combined, nameSet: allCutiNames };
}

function buildDasbor() {
  if (!allData) return;
  const { list: activeCutiList, nameSet: activeCutiNames } = getActiveCutiData();

  const nonAktifStatuses = ["Resign", "Pensiun", "Non-Aktif", "Dipecat"];
  const aktif = allData.pegawai.filter(p => p.status_pegawai === "Aktif" && !activeCutiNames.has((p.nama || "").trim().toLowerCase()));
  const resign = allData.pegawai.filter(p => nonAktifStatuses.includes(p.status_pegawai));
  
  document.getElementById("sc-total").textContent = aktif.length;
  document.getElementById("sc-pendidik").textContent = aktif.filter(p => p.pilar_sdm === "Tenaga Pendidik").length;
  document.getElementById("sc-kependidikan").textContent = aktif.filter(p => p.pilar_sdm === "Tenaga Kependidikan").length;
  document.getElementById("sc-penunjang").textContent = aktif.filter(p => p.pilar_sdm === "Tenaga Penunjang/Operasional").length;
  if (document.getElementById("sc-cuti")) {
    document.getElementById("sc-cuti").textContent = activeCutiList.length;
  }
  document.getElementById("sc-resign").textContent = resign.length;
  
  const usiaValid = aktif.map(p => parseInt(p.usia)).filter(u => !isNaN(u) && u > 0);
  document.getElementById("sc-avg-usia").textContent = usiaValid.length ? Math.round(usiaValid.reduce((a, b) => a + b, 0) / usiaValid.length) : "–";
  
  const namaSertSet = new Set((allData.sertifikasi || []).map(s => s.nama));
  document.getElementById("sc-bersertifikat").textContent = (aktif.length ? Math.round(aktif.filter(p => namaSertSet.has(p.nama)).length / aktif.length * 100) : 0) + "%";
  document.getElementById("sc-data-lengkap").textContent = (aktif.length ? Math.round(aktif.reduce((s, p) => s + dataScore(p), 0) / aktif.length) : 0) + "%";
  
  const units = ["PAUD", "SDIT", "SMPIT", "SMAIT", "Divisi Yayasan"];
  const ubClass = { PAUD: "badge-sky", SDIT: "badge-gold", SMPIT: "badge-green", SMAIT: "badge-violet", "Divisi Yayasan": "badge-blue" };
  document.getElementById("unit-breakdown").innerHTML = units.map(u => {
    const c = aktif.filter(p => normalizeUnitName(p.unit) === u || normalizeUnitName(p.unit_jabatan) === u).length;
    return `<div class="text-center p-4 rounded-xl border border-slate-200/80 bg-slate-50/40 hover:bg-white transition"><div class="font-display text-3xl font-bold text-ink mb-1.5">${c}</div><span class="badge ${ubClass[u]}">${escHtml(u)}</span></div>`;
  }).join("");

  renderLeaveWidget(activeCutiList);
  buildCompletenessGrid(aktif);
  buildCharts(aktif);
  checkEwsAlerts();
}

function renderLeaveWidget(precomputedList) {
  const con = document.getElementById("leave-list-container");
  if (!con) return;
  const activeLeaves = Array.isArray(precomputedList) ? precomputedList : getActiveCutiData().list;

  if (!activeLeaves.length) {
    con.innerHTML = `
      <div class="py-6 text-center">
        <div class="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-2">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
        </div>
        <p class="text-xs font-semibold text-slate-700">Tidak ada pegawai yang sedang cuti saat ini</p>
        <p class="text-xs text-slate-400 mt-0.5">Seluruh guru dan staf bertugas normal di unit masing-masing.</p>
      </div>`;
    return;
  }

  const jColors = {
    "Cuti Melahirkan": "badge-rose",
    "Cuti Menikah": "badge-sky",
    "Cuti Umroh / Haji": "badge-green",
    "Cuti Sakit": "badge-amber",
    "Cuti Alasan Penting": "badge-sky",
    "Cuti Tahunan": "badge-violet",
    "Cuti Studi": "badge-gold"
  };

  con.innerHTML = `
    <div class="overflow-x-auto">
      <table class="data-table">
        <thead>
          <tr>
            <th>Nama Pegawai</th>
            <th>Unit</th>
            <th>Jenis Cuti</th>
            <th>Periode Cuti</th>
            <th>Durasi</th>
            <th>Sisa Waktu</th>
            <th>Guru Pengganti (Inval)</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${activeLeaves.map(c => {
            let sisaBadge = '<span class="text-xs text-slate-400">–</span>';
            if (c.tanggal_selesai) {
              const tglEnd = new Date(c.tanggal_selesai);
              const now = new Date();
              now.setHours(0, 0, 0, 0);
              const diffDays = Math.ceil((tglEnd - now) / (1000 * 60 * 60 * 24));
              if (diffDays < 0) {
                sisaBadge = '<span class="text-xs text-slate-400">Selesai</span>';
              } else if (diffDays === 0) {
                sisaBadge = '<span class="badge badge-rose font-bold">Hari Terakhir</span>';
              } else if (diffDays <= 7) {
                sisaBadge = `<span class="badge badge-amber font-semibold">Sisa ${diffDays} hari</span>`;
              } else {
                sisaBadge = `<span class="text-xs font-medium text-slate-600">Sisa ${diffDays} hari</span>`;
              }
            }
            const periodeText = (c.tanggal_mulai && c.tanggal_selesai)
              ? `${formatDate(c.tanggal_mulai)} s.d. ${formatDate(c.tanggal_selesai)}`
              : '<span class="text-slate-400 italic">Belum ada detail tanggal</span>';

            return `<tr>
              <td class="font-medium text-slate-800">${escHtml(c.nama)}</td>
              <td><span class="badge badge-slate">${escHtml(normalizeUnitName(c.unit) || "–")}</span></td>
              <td><span class="badge ${jColors[c.jenis_cuti] || "badge-slate"}">${escHtml(c.jenis_cuti)}</span></td>
              <td class="text-xs text-slate-600 whitespace-nowrap">${periodeText}</td>
              <td class="text-xs text-slate-600 font-semibold">${c.durasi_hari ? escHtml(c.durasi_hari) + " hari" : "–"}</td>
              <td>${sisaBadge}</td>
              <td class="text-xs text-slate-700 font-medium">${c.pengganti_inval ? escHtml(c.pengganti_inval) : '<span class="text-slate-300">–</span>'}</td>
              <td><span class="badge ${c.status_persetujuan === 'Disetujui' || c.status_persetujuan === 'Aktif' ? 'badge-green' : 'badge-gold'}">${escHtml(c.status_persetujuan || 'Disetujui')}</span></td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function checkEwsAlerts() {
  if (!allData || !allData.pegawai) return;
  const aktif = allData.pegawai.filter(p => p.status_pegawai === "Aktif");
  const pensiun = aktif.filter(p => parseInt(p.usia) >= 55);
  const percobaan = aktif.filter(p => p.status_kepegawaian === "Percobaan" || p.status_kepegawaian === "PTTY" || p.status_kepegawaian === "GTTY");
  const uncomplete = aktif.filter(p => dataScore(p) < 50);

  // Periksa cuti yang mendekati tanggal selesai (<= 7 hari)
  const expiringLeaves = (allData.cuti || []).filter(c => {
    if (c.status_persetujuan === "Ditolak") return false;
    if (!c.tanggal_selesai) return false;
    const tglEnd = new Date(c.tanggal_selesai);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const diffDays = Math.ceil((tglEnd - now) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 7;
  });

  const banner = document.getElementById("ews-alert-banner");
  const desc = document.getElementById("ews-alert-desc");
  if (!banner || !desc) return;

  const msgs = [];
  if (expiringLeaves.length) {
    const listNames = expiringLeaves.map(c => `<strong>${escHtml(c.nama)}</strong> (${escHtml(c.jenis_cuti)}, s.d. ${formatDate(c.tanggal_selesai)})`).join(", ");
    msgs.push(`📅 <strong>Pengingat Cuti:</strong> ${listNames} akan segera menyelesaikan masa cuti (≤ 7 hari lagi). Harap koordinasikan serah terima dengan guru pengganti.`);
  }
  if (pensiun.length) msgs.push(`<strong>${pensiun.length} pegawai</strong> mendekati/memasuki usia pensiun (≥55 tahun).`);
  if (percobaan.length) msgs.push(`<strong>${percobaan.length} pegawai</strong> berstatus Percobaan/PTTY perlu evaluasi perpanjangan kontrak.`);
  if (uncomplete.length) msgs.push(`<strong>${uncomplete.length} pegawai</strong> kelengkapan profilnya masih di bawah 50%.`);

  if (msgs.length) {
    desc.innerHTML = msgs.join("<br/>");
    banner.classList.remove("hidden");
  } else {
    banner.classList.add("hidden");
  }
}

function buildCompletenessGrid(aktif) {
  const cats = [
    { key: "pendidikan", label: "Pendidikan", emoji: "🎓" },
    { key: "keluarga", label: "Keluarga", emoji: "🏠" },
    { key: "sertifikasi", label: "Sertifikasi", emoji: "📜" },
    { key: "assessment", label: "Assessment", emoji: "🧩" }
  ];
  document.getElementById("completeness-grid").innerHTML = cats.map(c => {
    const ns = new Set((allData[c.key] || []).map(d => d.nama));
    const cnt = aktif.filter(p => ns.has(p.nama)).length;
    const pct = aktif.length ? Math.round(cnt / aktif.length * 100) : 0;
    return `<div class="p-4 rounded-xl border border-slate-100"><div class="flex items-center justify-between mb-2"><span class="text-lg">${c.emoji}</span><span class="text-xs font-bold text-slate-500">${pct}%</span></div><div class="text-xs font-semibold text-slate-600 mb-2">${escHtml(c.label)}</div><div class="progress-bar-track"><div class="progress-bar-fill" style="width:${pct}%;background:linear-gradient(90deg,#005A9C,#F9B800)"></div></div><div class="text-xs text-slate-400 mt-1.5">${cnt} dari ${aktif.length}</div></div>`;
  }).join("");
}

function destroyCharts() {
  Object.values(charts).forEach(c => { try { c.destroy(); } catch(e) {} });
  charts = {};
}

function buildCharts(aktif) {
  destroyCharts();
  const P = {
    sky: ["rgba(0,90,156,0.92)", "rgba(26,117,187,0.88)", "rgba(66,153,225,0.85)", "rgba(144,205,244,0.88)", "rgba(214,233,250,0.95)"],
    gold: ["rgba(224,162,0,0.92)", "rgba(249,184,0,0.9)", "rgba(255,205,56,0.88)", "rgba(255,224,115,0.88)", "rgba(255,240,179,0.92)"],
    pilar: ["rgba(0,90,156,0.92)", "rgba(249,184,0,0.92)", "rgba(16,185,129,0.85)"]
  };
  const co = { responsive: true, maintainAspectRatio: false };
  const lf = { font: { family: "DM Sans", size: 11 } };

  const uL = ["<25 Tahun", "25-35 Tahun", "36-45 Tahun", "46-55 Tahun", ">55 Tahun"];
  charts.usia = new Chart(document.getElementById("chart-usia"), {
    type: "doughnut",
    data: { labels: uL, datasets: [{ data: uL.map(l => aktif.filter(p => p.kelompok_usia === l).length), backgroundColor: P.sky, borderWidth: 2, borderColor: "#fff" }] },
    options: { ...co, cutout: "62%", plugins: { legend: { position: "right", labels: { ...lf, boxWidth: 12, padding: 12 } } } }
  });

  const pL = ["Tenaga Pendidik", "Tenaga Kependidikan", "Tenaga Penunjang/Operasional"];
  charts.pilar = new Chart(document.getElementById("chart-pilar"), {
    type: "pie",
    data: { labels: pL, datasets: [{ data: pL.map(l => aktif.filter(p => p.pilar_sdm === l).length), backgroundColor: P.pilar, borderWidth: 2, borderColor: "#fff" }] },
    options: { ...co, plugins: { legend: { position: "right", labels: { ...lf, boxWidth: 12, padding: 10 } } } }
  });

  const mL = ["<1 Tahun", "1-3 Tahun", "4-7 Tahun", "8-15 Tahun", ">15 Tahun"];
  charts.masaKerja = new Chart(document.getElementById("chart-masa-kerja"), {
    type: "bar",
    data: { labels: mL, datasets: [{ label: "Pegawai", data: mL.map(l => aktif.filter(p => p.kelompok_masa_kerja === l).length), backgroundColor: P.gold, borderRadius: 8, borderSkipped: false }] },
    options: { ...co, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: lf }, y: { beginAtZero: true, grid: { color: "#F1F5F9" }, ticks: { ...lf, precision: 0 } } } }
  });

  const jM = {};
  aktif.forEach(p => { if (p.jabatan_aktif) jM[p.jabatan_aktif] = (jM[p.jabatan_aktif] || 0) + 1; });
  const jS = Object.entries(jM).sort((a, b) => b[1] - a[1]).slice(0, 10);
  charts.jabatan = new Chart(document.getElementById("chart-jabatan"), {
    type: "bar",
    data: { labels: jS.map(e => e[0]), datasets: [{ label: "Pegawai", data: jS.map(e => e[1]), backgroundColor: "rgba(14,165,233,0.8)", borderRadius: 6, borderSkipped: false }] },
    options: { indexAxis: "y", ...co, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, grid: { color: "#F1F5F9" }, ticks: { precision: 0, ...lf } }, y: { grid: { display: false }, ticks: lf } } }
  });

  const gL = ["Laki-laki", "Perempuan"];
  charts.gender = new Chart(document.getElementById("chart-gender"), {
    type: "doughnut",
    data: { labels: gL, datasets: [{ data: gL.map(l => aktif.filter(p => p.jenis_kelamin === l).length), backgroundColor: ["rgba(14,165,233,0.85)", "rgba(236,72,153,0.8)"], borderWidth: 2, borderColor: "#fff" }] },
    options: { ...co, cutout: "65%", plugins: { legend: { position: "bottom", labels: { ...lf, boxWidth: 10, padding: 10 } } } }
  });

  const nL = ["Belum Menikah", "Menikah", "Cerai Hidup", "Cerai Mati"];
  charts.nikah = new Chart(document.getElementById("chart-nikah"), {
    type: "doughnut",
    data: { labels: nL, datasets: [{ data: nL.map(l => aktif.filter(p => p.status_pernikahan === l).length), backgroundColor: P.gold, borderWidth: 2, borderColor: "#fff" }] },
    options: { ...co, cutout: "65%", plugins: { legend: { position: "bottom", labels: { font: { family: "DM Sans", size: 10 }, boxWidth: 9, padding: 8 } } } }
  });

  const GR = { "SD": 1, "SMP": 2, "SMA/SMK/MA": 3, "SMA": 3, "SMK": 3, "MA": 3, "D1": 4, "D2": 5, "D3": 6, "D4": 7, "S1": 8, "Profesi": 9, "S2": 10, "S3": 11 };
  const tM = {};
  (allData.pendidikan || []).forEach(d => {
    const r = GR[d.jenjang] || 0;
    if (!tM[d.nama] || r > tM[d.nama].rank) tM[d.nama] = { jenjang: d.jenjang, rank: r };
  });
  const gC = {};
  aktif.forEach(p => { const j = tM[p.nama]?.jenjang || "Belum Diisi"; gC[j] = (gC[j] || 0) + 1; });
  const gO = ["S3", "S2", "Profesi", "S1", "D4", "D3", "D2", "D1", "SMA/SMK/MA", "SMP", "SD", "Belum Diisi"].filter(g => gC[g]);
  charts.gelar = new Chart(document.getElementById("chart-gelar"), {
    type: "bar",
    data: { labels: gO, datasets: [{ label: "Pegawai", data: gO.map(g => gC[g]), backgroundColor: "rgba(124,58,237,0.8)", borderRadius: 6, borderSkipped: false }] },
    options: { ...co, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { font: { family: "DM Sans", size: 10 } } }, y: { beginAtZero: true, grid: { color: "#F1F5F9" }, ticks: { precision: 0, ...lf } } } }
  });
}
