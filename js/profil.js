// ============================================================
// HRIS Yayasan Ar-Rahmah — Profil Digital & Print CV
// ============================================================

function buildProfilDropdown() {
  if (!allData) return;
  window._profilNames = allData.pegawai.map(p => p.nama).sort();
}

function filterProfilDropdown() {
  const q = document.getElementById("profil-search").value.toLowerCase();
  const dd = document.getElementById("profil-dropdown");
  const ns = (window._profilNames || []).filter(n => n.toLowerCase().includes(q));
  if (!ns.length || !q) { dd.classList.add("hidden"); return; }
  dd.innerHTML = ns.slice(0, 8).map(n => `<div class="dropdown-item" onmousedown="selectProfil('${escHtml(n).replace(/'/g, "\\'")}')">${escHtml(n)}</div>`).join("");
  dd.classList.remove("hidden");
}

function showDropdown() {
  if (document.getElementById("profil-search").value) filterProfilDropdown();
}

function hideDropdownDelayed() {
  setTimeout(() => document.getElementById("profil-dropdown").classList.add("hidden"), 200);
}

function selectProfil(n) {
  document.getElementById("profil-search").value = n;
  document.getElementById("profil-dropdown").classList.add("hidden");
  renderProfil(n);
}

function openProfil(n) {
  showTab("profil");
  document.getElementById("profil-search").value = n;
  renderProfil(n);
}

function renderProfil(nama) {
  if (!allData) return;
  const p = allData.pegawai.find(x => x.nama && x.nama.trim().toLowerCase() === String(nama).trim().toLowerCase());
  if (!p) return;
  
  document.getElementById("profil-empty").classList.add("hidden");
  document.getElementById("profil-display").classList.remove("hidden");
  document.getElementById("btn-cetak").classList.remove("hidden");
  
  const ini = (p.nama || "?").trim().split(/\s+/).map(w => w[0] || "").slice(0, 2).join("").toUpperCase() || "?";
  document.getElementById("p-avatar").textContent = ini;
  document.getElementById("p-nama").textContent = p.nama;
  document.getElementById("p-niy").textContent = p.niy || "–";
  document.getElementById("p-pilar").textContent = p.pilar_sdm || "–";
  document.getElementById("p-jabatan-full").textContent = (p.jabatan_aktif || "–") + (p.rincian_tugas ? " · " + p.rincian_tugas : "");
  document.getElementById("p-unit-badge").textContent = (p.unit === "Yayasan" ? "Divisi Yayasan" : p.unit) || "–";
  document.getElementById("p-status-kep").textContent = (p.status_kepegawaian === "GTY" ? "PTY" : p.status_kepegawaian === "GTTY" ? "PTTY" : p.status_kepegawaian) || "–";
  
  document.getElementById("p-ttl").textContent = (p.tempat_lahir && p.tanggal_lahir) ? p.tempat_lahir + ", " + formatDate(p.tanggal_lahir) : "–";
  document.getElementById("p-usia").textContent = p.usia ? p.usia + " tahun" : "–";
  document.getElementById("p-jk").textContent = p.jenis_kelamin || "–";
  document.getElementById("p-menikah").textContent = p.status_pernikahan || "–";
  document.getElementById("p-gol-darah").textContent = p.golongan_darah || "–";
  document.getElementById("p-durasi").textContent = p.durasi_pengabdian || "–";
  document.getElementById("p-tahun-masuk").textContent = p.tahun_masuk || "–";
  document.getElementById("p-golongan").textContent = p.golongan || "–";
  document.getElementById("p-tmt-golongan").textContent = p.tmt_golongan ? formatDate(p.tmt_golongan) : "–";

  // Sosmed Links
  const SM = [
    { key: "akun_youtube", label: "YouTube", color: "#DC2626", prefix: "https://youtube.com/" },
    { key: "akun_facebook", label: "Facebook", color: "#1877F2", prefix: "https://facebook.com/" },
    { key: "akun_instagram", label: "Instagram", color: "#E1306C", prefix: "https://instagram.com/" },
    { key: "akun_tiktok", label: "TikTok", color: "#010101", prefix: "https://tiktok.com/@" },
    { key: "akun_threads", label: "Threads", color: "#000", prefix: "https://threads.net/@" }
  ];
  const links = SM.filter(s => p[s.key]).map(s => {
    let url = p[s.key];
    if (!url.startsWith("http")) url = s.prefix + url.replace(/^@/, "");
    return `<a href="${escHtml(url)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white hover:opacity-80" style="background:${s.color}">${escHtml(s.label)}</a>`;
  });
  const sec = document.getElementById("p-sosmed-section");
  const con = document.getElementById("p-sosmed-links");
  if (links.length) { con.innerHTML = links.join(""); sec.classList.remove("hidden"); }
  else sec.classList.add("hidden");

  // Sub-tables
  const matchNama = k => k.nama && k.nama.trim().toLowerCase() === p.nama.trim().toLowerCase();
  renderTblKep((allData.kepegawaian || []).filter(matchNama));
  renderTblCuti((allData.cuti || []).filter(matchNama));
  renderTblSanksi((allData.sanksi || []).filter(matchNama));
  renderTblJab((allData.jabatan || []).filter(matchNama));
  renderTblPan((allData.kepanitiaan || []).filter(matchNama));
  renderTblPend((allData.pendidikan || []).filter(matchNama));
  renderTblSert((allData.sertifikasi || []).filter(matchNama));
  renderTblKel((allData.keluarga || []).filter(matchNama));
}

function renderTblSanksi(d) {
  const tb = document.getElementById("p-table-sanksi");
  if (!tb) return;
  if (!d.length) {
    tb.innerHTML = '<tr><td colspan="7" class="text-center text-slate-400 py-4">Tidak ada catatan pembinaan / sanksi</td></tr>';
    return;
  }
  const sBadge = {
    "Teguran Lisan": "badge-sky",
    "Teguran Tertulis": "badge-gold",
    "SP 1": "badge-orange",
    "SP 2": "badge-rose",
    "Pecat": "badge-dark"
  };
  tb.innerHTML = d.map(r => `<tr>
    <td><span class="badge ${sBadge[r.jenis_sanksi] || "badge-slate"}">${escHtml(r.jenis_sanksi)}</span></td>
    <td class="whitespace-nowrap">${r.tanggal ? formatDate(r.tanggal) : "–"}</td>
    <td class="text-xs font-mono text-slate-500">${escHtml(r.no_surat) || "–"}</td>
    <td class="text-slate-700">${escHtml(r.pelanggaran) || "–"}</td>
    <td class="text-xs text-slate-600">${escHtml(r.tindak_lanjut) || "–"}</td>
    <td><span class="badge ${r.status_sanksi === "Selesai" ? "badge-green" : "badge-rose"}">${escHtml(r.status_sanksi || "Aktif")}</span></td>
    <td>${r.link_dokumen ? `<a href="${escHtml(r.link_dokumen)}" target="_blank" rel="noopener" class="text-sky-600 hover:underline text-xs font-semibold">Lihat →</a>` : "–"}</td>
  </tr>`).join("");
}

function renderTblCuti(d) {
  const tb = document.getElementById("p-table-cuti");
  if (!tb) return;
  if (!d.length) {
    tb.innerHTML = '<tr><td colspan="7" class="text-center text-slate-400 py-4">Belum ada riwayat cuti / izin resmi</td></tr>';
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

  tb.innerHTML = d.map(r => `<tr>
    <td><span class="badge ${jColors[r.jenis_cuti] || "badge-slate"}">${escHtml(r.jenis_cuti)}</span></td>
    <td>${formatDate(r.tanggal_mulai)}</td>
    <td>${formatDate(r.tanggal_selesai)}</td>
    <td class="font-semibold text-slate-700">${escHtml(r.durasi_hari || "–")} hari</td>
    <td class="text-slate-700">${r.pengganti_inval ? escHtml(r.pengganti_inval) : '<span class="text-slate-300">–</span>'}</td>
    <td class="text-xs text-slate-500">${escHtml(r.keterangan || "–")}</td>
    <td><span class="badge ${r.status_persetujuan === "Disetujui" ? "badge-green" : r.status_persetujuan === "Selesai" ? "badge-slate" : "badge-gold"}">${escHtml(r.status_persetujuan || "Disetujui")}</span></td>
  </tr>`).join("");
}

function renderTblKep(d) {
  const tb = document.getElementById("p-table-kepegawaian");
  if (!d.length) { tb.innerHTML = '<tr><td colspan="6" class="text-center text-slate-400 py-4">–</td></tr>'; return; }
  tb.innerHTML = d.map(r => `<tr><td class="font-medium">${escHtml(r.status_kepegawaian)}</td><td>${formatDate(r.tanggal_mulai)}</td><td>${r.tanggal_selesai ? formatDate(r.tanggal_selesai) : '<span class="text-emerald-600 font-medium">Sekarang</span>'}</td><td>${escHtml(r.durasi)}</td><td><span class="badge badge-slate">${escHtml(r.kelompok_masa_kerja)}</span></td><td><span class="badge ${r.status_data === "Aktif" ? "badge-green" : "badge-gray"}">${escHtml(r.status_data)}</span></td></tr>`).join("");
}

function renderTblJab(d) {
  const tb = document.getElementById("p-table-jabatan");
  if (!d.length) { tb.innerHTML = '<tr><td colspan="4" class="text-center text-slate-400 py-4">–</td></tr>'; return; }
  tb.innerHTML = d.map(r => `<tr><td class="font-medium">${escHtml(r.nama_jabatan)}</td><td class="text-slate-600">${escHtml(r.rincian_tugas) || '<span class="text-slate-300">–</span>'}</td><td><span class="badge badge-slate">${escHtml(r.unit_tugas)}</span></td><td><span class="badge ${r.status_data === "Aktif" ? "badge-green" : "badge-gray"}">${escHtml(r.status_data)}</span></td></tr>`).join("");
}

function renderTblPan(d) {
  const tb = document.getElementById("p-table-kepanitiaan");
  if (!tb) return;
  if (!d.length) { tb.innerHTML = '<tr><td colspan="6" class="text-center text-slate-400 py-4">Tidak ada data SK kegiatan</td></tr>'; return; }
  tb.innerHTML = d.map(r => {
    const tingkatLabel = r.tingkat === "Yayasan" ? "Divisi Yayasan" : (r.tingkat || "–");
    const tglInfo = r.tanggal_sk ? `${escHtml(r.tahun || "")} <span class="text-xs text-slate-400">(${formatDate(r.tanggal_sk)})</span>` : escHtml(r.tahun || "–");
    return `<tr>
      <td class="font-medium text-slate-800">${escHtml(r.kegiatan)}</td>
      <td>${escHtml(r.peran)}</td>
      <td>${tglInfo}</td>
      <td><span class="badge ${tingkatLabel === "Divisi Yayasan" ? "badge-sky" : "badge-slate"}">${escHtml(tingkatLabel)}</span></td>
      <td class="text-xs text-slate-500 font-mono">${escHtml(r.no_sk) || "–"}</td>
      <td>${r.link_dokumen ? `<a href="${escHtml(r.link_dokumen)}" target="_blank" rel="noopener" class="text-sky-600 hover:underline text-xs font-semibold">Lihat SK →</a>` : "–"}</td>
    </tr>`;
  }).join("");
}

function renderTblPend(d) {
  const tb = document.getElementById("p-table-pendidikan");
  if (!d.length) { tb.innerHTML = '<tr><td colspan="7" class="text-center text-slate-400 py-4">Tidak ada data</td></tr>'; return; }
  const ord = ["SD", "SMP", "SMA", "SMK", "MA", "D1", "D2", "D3", "D4", "S1", "Profesi", "S2", "S3"];
  const sorted = [...d].sort((a, b) => {
    const ai = ord.findIndex(j => a.jenjang.toUpperCase().includes(j));
    const bi = ord.findIndex(j => b.jenjang.toUpperCase().includes(j));
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
  const jB = { "S1": "badge-sky", "S2": "badge-gold", "S3": "badge-violet", "D3": "badge-sky", "D4": "badge-sky", "Profesi": "badge-green" };
  tb.innerHTML = sorted.map(r => {
    const bc = Object.keys(jB).find(k => r.jenjang.toUpperCase().includes(k.toUpperCase()));
    return `<tr><td><span class="badge ${jB[bc] || "badge-slate"}">${escHtml(r.jenjang)}</span></td><td class="font-medium">${escHtml(r.institusi)}</td><td class="text-slate-600">${escHtml(r.jurusan) || "–"}</td><td>${escHtml(r.thn_masuk) || "–"}</td><td>${escHtml(r.thn_lulus) || "–"}</td><td>${r.gelar ? `<span class="font-semibold text-sky-700">${escHtml(r.gelar)}</span>` : "–"}</td><td class="text-xs text-slate-400">${escHtml(r.keterangan) || "–"}</td></tr>`;
  }).join("");
}

function renderTblSert(d) {
  const tb = document.getElementById("p-table-sertifikasi");
  if (!d.length) { tb.innerHTML = '<tr><td colspan="8" class="text-center text-slate-400 py-4">Tidak ada data</td></tr>'; return; }
  const jB = { "Sertifikasi Guru": "badge-gold", "Pelatihan": "badge-sky", "Workshop": "badge-green", "Seminar": "badge-violet" };
  tb.innerHTML = d.map(r => `<tr><td class="font-medium">${escHtml(r.nama_sertifikasi)}</td><td><span class="badge ${jB[r.jenis] || "badge-slate"}">${escHtml(r.jenis)}</span></td><td class="text-xs font-mono text-slate-500">${escHtml(r.no_sertifikat) || "–"}</td><td>${escHtml(r.lembaga_penerbit)}</td><td>${escHtml(r.bidang_studi) || "–"}</td><td>${r.tgl_terbit ? formatDate(r.tgl_terbit) : "–"}</td><td>${r.tgl_kadaluarsa ? formatDate(r.tgl_kadaluarsa) : "–"}</td><td>${r.link_dokumen ? `<a href="${escHtml(r.link_dokumen)}" target="_blank" class="text-sky-600 text-xs font-semibold">Lihat →</a>` : "–"}</td></tr>`).join("");
}

function renderTblKel(d) {
  const tb = document.getElementById("p-table-keluarga");
  if (!d.length) { tb.innerHTML = '<tr><td colspan="7" class="text-center text-slate-400 py-4">Tidak ada data</td></tr>'; return; }
  const sorted = [...d].sort((a, b) => {
    const rk = h => { if (h === "Suami" || h === "Istri") return 0; const m = h.match(/ke-(\d+)/); return m ? parseInt(m[1]) : 99; };
    return rk(a.hubungan) - rk(b.hubungan);
  });
  const hB = { "Suami": "badge-sky", "Istri": "badge-sky" };
  tb.innerHTML = sorted.map(r => {
    let us = "–";
    if (r.tanggal_lahir) {
      try {
        const l = new Date(r.tanggal_lahir), n = new Date();
        let a = n.getFullYear() - l.getFullYear();
        if (n.getMonth() < l.getMonth() || (n.getMonth() === l.getMonth() && n.getDate() < l.getDate())) a--;
        us = a + " thn";
      } catch(e) {}
    }
    const isp = r.hubungan === "Suami" || r.hubungan === "Istri";
    return `<tr class="${isp ? "bg-sky-50/30" : ""}"><td><span class="badge ${hB[r.hubungan] || "badge-green"}">${escHtml(r.hubungan)}</span></td><td class="font-medium">${escHtml(r.nama_anggota)}</td><td>${escHtml(r.tempat_lahir) || "–"}</td><td>${r.tanggal_lahir ? formatDate(r.tanggal_lahir) : "–"}</td><td class="font-medium">${us}</td><td>${escHtml(r.pekerjaan) || "–"}</td><td class="text-xs text-slate-400">${escHtml(r.keterangan) || "–"}</td></tr>`;
  }).join("");
}
