// ============================================================
// HRIS Yayasan Ar-Rahmah — Modal & Handler Aksi Langsung HRD
// ============================================================

function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove("hidden");
  el.style.opacity = "1";
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add("hidden");
}

function openAddPegawaiModal() {
  setVal("m-add-nama", "");
  setVal("m-add-niy", "");
  setVal("m-add-jabatan", "");
  setVal("m-add-tgl-lahir", "");
  openModal("modal-add-pegawai");
}

async function submitAddEmployee() {
  const nama = getVal("m-add-nama").trim();
  if (!nama) { showToast("Nama pegawai wajib diisi", "error"); return; }
  const btn = document.getElementById("btn-submit-add-pegawai");
  btn.disabled = true; btn.textContent = "Menyimpan...";

  const niy = getVal("m-add-niy").trim() || ("ARR-" + String((allData?.pegawai?.length || 0) + 1).padStart(3, "0"));
  const payload = {
    nama: nama,
    niy: niy,
    unit: getVal("m-add-unit"),
    pilar_sdm: getVal("m-add-pilar"),
    status_kepegawaian: getVal("m-add-status-kep"),
    status_pegawai: "Aktif",
    jabatan_aktif: getVal("m-add-jabatan").trim(),
    jenis_kelamin: getVal("m-add-jk"),
    tanggal_lahir: getVal("m-add-tgl-lahir"),
    usia: "",
    kelompok_usia: "",
    kelompok_masa_kerja: "<1 Tahun",
    durasi_pengabdian: "0 Tahun",
    tahun_masuk: new Date().getFullYear().toString()
  };

  if (isDemoMode || !API_URL || API_URL.includes("GANTI_DENGAN")) {
    setTimeout(() => {
      if (allData && allData.pegawai) {
        allData.pegawai.push(payload);
        if (payload.jabatan_aktif) {
          allData.jabatan = allData.jabatan || [];
          allData.jabatan.push({
            id_jabatan: "JB-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
            nama: payload.nama,
            nama_jabatan: payload.jabatan_aktif,
            rincian_tugas: "",
            unit_tugas: payload.unit,
            status_data: "Aktif"
          });
        }
      }
      showToast("✓ [Mode Demo] Pegawai baru berhasil ditambahkan!", "success");
      closeModal("modal-add-pegawai");
      btn.disabled = false; btn.textContent = "Simpan Pegawai Baru";
      buildFilterDropdowns();
      buildProfilDropdown();
      applyFilters();
      buildDasbor();
    }, 500);
    return;
  }

  try {
    const r = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "addEmployee", data: payload }),
      redirect: "follow"
    });
    const j = await r.json();
    if (j.status === "ok") {
      showToast("✓ Pegawai baru berhasil ditambahkan!", "success");
      closeModal("modal-add-pegawai");
      reloadData();
    } else {
      throw new Error(j.message || "Gagal menambah pegawai");
    }
  } catch (err) {
    showToast("Gagal: " + err.message, "error");
  }
  btn.disabled = false; btn.textContent = "Simpan Pegawai Baru";
}

function openQuickStatusModal(nama, currentStatus) {
  selectedPegawaiForAction = nama;
  document.getElementById("m-status-pegawai-nama").textContent = "Pegawai: " + nama;
  setVal("m-status-val", currentStatus || "Aktif");
  setVal("m-status-ket", "");
  openModal("modal-update-status");
}

async function submitUpdateStatus() {
  if (!selectedPegawaiForAction) return;
  const btn = document.getElementById("btn-submit-status");
  btn.disabled = true; btn.textContent = "Memperbarui...";

  const newStatus = getVal("m-status-val");
  const payload = {
    nama: selectedPegawaiForAction,
    status_pegawai: newStatus,
    keterangan: getVal("m-status-ket").trim()
  };

  if (isDemoMode || !API_URL || API_URL.includes("GANTI_DENGAN")) {
    setTimeout(() => {
      if (allData && allData.pegawai) {
        const p = allData.pegawai.find(x => x.nama === selectedPegawaiForAction);
        if (p) p.status_pegawai = newStatus;
        allData.kepegawaian = allData.kepegawaian || [];
        allData.kepegawaian.push({
          nama: selectedPegawaiForAction,
          status_kepegawaian: "Perubahan Status",
          tanggal_mulai: new Date().toISOString().slice(0, 10),
          tanggal_selesai: newStatus === "Aktif" ? "" : new Date().toISOString().slice(0, 10),
          status_data: newStatus === "Aktif" ? "Aktif" : "Tidak Aktif",
          durasi: payload.keterangan || ("Status diubah ke " + newStatus),
          kelompok_masa_kerja: "-"
        });
      }
      showToast("✓ [Mode Demo] Status pegawai diperbarui ke: " + newStatus, "success");
      closeModal("modal-update-status");
      btn.disabled = false; btn.textContent = "Update Status";
      applyFilters();
      buildDasbor();
    }, 500);
    return;
  }

  try {
    const r = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "updateStatus", data: payload }),
      redirect: "follow"
    });
    const j = await r.json();
    if (j.status === "ok") {
      showToast("✓ Status pegawai diperbarui!", "success");
      closeModal("modal-update-status");
      reloadData();
    } else {
      throw new Error(j.message || "Gagal memperbarui status");
    }
  } catch(err) {
    showToast("Gagal: " + err.message, "error");
  }
  btn.disabled = false; btn.textContent = "Update Status";
}

function openQuickJabatanModal(nama, currentJabatan, currentUnit) {
  selectedPegawaiForAction = nama;
  document.getElementById("m-jabatan-pegawai-nama").textContent = "Pegawai: " + nama;
  setVal("m-jabatan-nama-val", "");
  setVal("m-jabatan-unit-val", currentUnit || "SDIT");
  setVal("m-jabatan-rincian-val", "");
  openModal("modal-add-jabatan");
}

async function submitAddJabatan() {
  if (!selectedPegawaiForAction) return;
  const namaJabatan = getVal("m-jabatan-nama-val").trim();
  if (!namaJabatan) { showToast("Nama jabatan baru wajib diisi", "error"); return; }

  const btn = document.getElementById("btn-submit-jabatan");
  btn.disabled = true; btn.textContent = "Menetapkan...";

  const payload = {
    nama: selectedPegawaiForAction,
    nama_jabatan: namaJabatan,
    unit_tugas: getVal("m-jabatan-unit-val"),
    rincian_tugas: getVal("m-jabatan-rincian-val").trim()
  };

  if (isDemoMode || !API_URL || API_URL.includes("GANTI_DENGAN")) {
    setTimeout(() => {
      if (allData && allData.pegawai) {
        const p = allData.pegawai.find(x => x.nama === selectedPegawaiForAction);
        if (p) {
          p.jabatan_aktif = payload.nama_jabatan;
          p.rincian_tugas = payload.rincian_tugas;
          p.unit_jabatan = payload.unit_tugas;
        }
        allData.jabatan = allData.jabatan || [];
        allData.jabatan.forEach(j => {
          if (j.nama === selectedPegawaiForAction && j.status_data === "Aktif") j.status_data = "Tidak Aktif";
        });
        allData.jabatan.push({
          id_jabatan: "JB-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
          nama: selectedPegawaiForAction,
          nama_jabatan: payload.nama_jabatan,
          rincian_tugas: payload.rincian_tugas,
          unit_tugas: payload.unit_tugas,
          status_data: "Aktif"
        });
      }
      showToast("✓ [Mode Demo] Jabatan baru berhasil ditetapkan!", "success");
      closeModal("modal-add-jabatan");
      btn.disabled = false; btn.textContent = "Tetapkan Jabatan Baru";
      buildFilterDropdowns();
      applyFilters();
      buildDasbor();
    }, 500);
    return;
  }

  try {
    const r = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "addJabatan", data: payload }),
      redirect: "follow"
    });
    const j = await r.json();
    if (j.status === "ok") {
      showToast("✓ Jabatan baru berhasil ditetapkan!", "success");
      closeModal("modal-add-jabatan");
      reloadData();
    } else {
      throw new Error(j.message || "Gagal menambah jabatan");
    }
  } catch(err) {
    showToast("Gagal: " + err.message, "error");
  }
  btn.disabled = false; btn.textContent = "Tetapkan Jabatan Baru";
}

// ===== MANAJEMEN CUTI PEGAWAI =====

function openRecordCutiModal(namaPegawai) {
  const sel = document.getElementById("m-cuti-nama");
  if (!sel) return;
  
  // Populate dropdown nama pegawai
  const names = (allData?.pegawai || []).map(p => p.nama).sort();
  sel.innerHTML = '<option value="">-- Pilih Pegawai --</option>' + 
    names.map(n => `<option value="${escHtml(n)}">${escHtml(n)}</option>`).join("");
  
  if (namaPegawai && typeof namaPegawai === "string") {
    sel.value = namaPegawai.trim();
  } else {
    sel.value = "";
  }
  onCutiPegawaiChange();

  // Reset field modal
  setVal("m-cuti-jenis", "Cuti Melahirkan");
  const today = new Date().toISOString().slice(0, 10);
  setVal("m-cuti-tgl-mulai", today);
  setVal("m-cuti-tgl-selesai", "");
  setVal("m-cuti-durasi", "");
  setVal("m-cuti-inval", "");
  setVal("m-cuti-ket", "");
  setVal("m-cuti-status", "Disetujui");

  openModal("modal-record-cuti");
}

function onCutiPegawaiChange() {
  const nama = getVal("m-cuti-nama");
  const p = (allData?.pegawai || []).find(x => x.nama === nama);
  const u = p?.unit || p?.unit_jabatan || "Divisi Yayasan";
  setVal("m-cuti-unit", u === "Yayasan" ? "Divisi Yayasan" : u);
}

function calcCutiDays() {
  const mulai = getVal("m-cuti-tgl-mulai");
  const selesai = getVal("m-cuti-tgl-selesai");
  if (!mulai || !selesai) return;
  const d1 = new Date(mulai);
  const d2 = new Date(selesai);
  if (!isNaN(d1.getTime()) && !isNaN(d2.getTime()) && d2 >= d1) {
    const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
    setVal("m-cuti-durasi", diff);
  }
}

async function submitRecordCuti() {
  const nama = getVal("m-cuti-nama");
  const jenis = getVal("m-cuti-jenis");
  const tglMulai = getVal("m-cuti-tgl-mulai");
  const tglSelesai = getVal("m-cuti-tgl-selesai");

  if (!nama) { showToast("Pilih nama pegawai", "error"); return; }
  if (!tglMulai || !tglSelesai) { showToast("Pilih tanggal mulai dan tanggal selesai cuti", "error"); return; }
  if (new Date(tglSelesai) < new Date(tglMulai)) { showToast("Tanggal selesai tidak boleh sebelum tanggal mulai", "error"); return; }

  const btn = document.getElementById("btn-submit-cuti");
  btn.disabled = true; btn.textContent = "Menyimpan...";

  calcCutiDays();
  const durasi = parseInt(getVal("m-cuti-durasi")) || 1;

  const payload = {
    nama: nama,
    unit: getVal("m-cuti-unit"),
    jenis_cuti: jenis,
    tanggal_mulai: tglMulai,
    tanggal_selesai: tglSelesai,
    durasi_hari: String(durasi),
    pengganti_inval: getVal("m-cuti-inval").trim(),
    keterangan: getVal("m-cuti-ket").trim(),
    status_persetujuan: getVal("m-cuti-status") || "Disetujui"
  };

  // Mode Demo / Fallback Lokal
  if (isDemoMode || !API_URL || API_URL.includes("GANTI_DENGAN")) {
    setTimeout(() => {
      allData.cuti = allData.cuti || [];
      const idCuti = "CUTI-" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
      allData.cuti.unshift({
        id_cuti: idCuti,
        nama: payload.nama,
        unit: payload.unit,
        jenis_cuti: payload.jenis_cuti,
        tanggal_mulai: payload.tanggal_mulai,
        tanggal_selesai: payload.tanggal_selesai,
        durasi_hari: payload.durasi_hari,
        pengganti_inval: payload.pengganti_inval,
        keterangan: payload.keterangan,
        status_persetujuan: payload.status_persetujuan,
        created_at: new Date().toISOString()
      });

      // Update status pegawai ke Cuti jika berlangsung hari ini
      const today = new Date().toISOString().slice(0, 10);
      if (payload.tanggal_mulai <= today && payload.tanggal_selesai >= today) {
        const p = (allData.pegawai || []).find(x => x.nama === payload.nama);
        if (p) p.status_pegawai = "Cuti";
      }

      showToast("✓ [Mode Demo] Data cuti berhasil dicatat!", "success");
      closeModal("modal-record-cuti");
      btn.disabled = false; btn.textContent = "Simpan Data Cuti";
      buildDasbor();
      applyFilters();
      if (activeTab === "profil") renderProfil(payload.nama);
    }, 500);
    return;
  }

  try {
    const r = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "recordCuti", data: payload }),
      redirect: "follow"
    });
    const j = await r.json();
    if (j.status === "ok") {
      showToast("✓ Data cuti berhasil dicatat di database!", "success");
      closeModal("modal-record-cuti");
      reloadData();
    } else {
      throw new Error(j.message || "Gagal mencatat cuti");
    }
  } catch(err) {
    showToast("Gagal: " + err.message, "error");
  }
  btn.disabled = false; btn.textContent = "Simpan Data Cuti";
}

function openQuickCutiByIndex(idx) {
  const p = (window._currentTableData || [])[idx];
  if (!p) return;
  openRecordCutiModal(p.nama);
}

// ===== MANAJEMEN PEMBINAAN & SANKSI PEGAWAI =====

function openQuickSanksiByIndex(idx) {
  const p = (window._currentTableData || [])[idx];
  if (!p) return;
  openRecordSanksiModal(p.nama);
}

function openRecordSanksiModal(namaPegawai) {
  const sel = document.getElementById("m-sanksi-nama");
  if (!sel) return;
  const names = (allData?.pegawai || []).map(p => p.nama).sort();
  sel.innerHTML = '<option value="">-- Pilih Pegawai --</option>' +
    names.map(n => `<option value="${escHtml(n)}">${escHtml(n)}</option>`).join("");
  sel.value = (namaPegawai && typeof namaPegawai === "string") ? namaPegawai.trim() : "";
  onSanksiPegawaiChange();

  setVal("m-sanksi-jenis", "Teguran Lisan");
  setVal("m-sanksi-tanggal", new Date().toISOString().slice(0, 10));
  setVal("m-sanksi-nosurat", "");
  setVal("m-sanksi-pelanggaran", "");
  setVal("m-sanksi-tindak", "");
  setVal("m-sanksi-status", "Aktif");
  setVal("m-sanksi-link", "");
  onSanksiJenisChange();
  openModal("modal-record-sanksi");
}

function onSanksiPegawaiChange() {
  const nama = getVal("m-sanksi-nama");
  const p = (allData?.pegawai || []).find(x => x.nama === nama);
  const u = p?.unit || p?.unit_jabatan || "Divisi Yayasan";
  setVal("m-sanksi-unit", u === "Yayasan" ? "Divisi Yayasan" : u);
}

function onSanksiJenisChange() {
  const jenis = getVal("m-sanksi-jenis");
  const warn = document.getElementById("m-sanksi-pecat-warn");
  if (warn) warn.classList.toggle("hidden", jenis !== "Pecat");
}

async function submitRecordSanksi() {
  const nama = getVal("m-sanksi-nama");
  const jenis = getVal("m-sanksi-jenis");
  const tanggal = getVal("m-sanksi-tanggal");
  const pelanggaran = getVal("m-sanksi-pelanggaran").trim();

  if (!nama) { showToast("Pilih nama pegawai terlebih dahulu", "error"); return; }
  if (!tanggal) { showToast("Tanggal wajib diisi", "error"); return; }
  if (!pelanggaran) { showToast("Uraian pelanggaran / alasan wajib diisi", "error"); return; }
  if (jenis === "Pecat" && !confirm(`Konfirmasi: Anda akan mencatat sanksi PECAT untuk ${nama} dan mengubah statusnya menjadi Dipecat. Lanjutkan?`)) return;

  const btn = document.getElementById("btn-submit-sanksi");
  btn.disabled = true; btn.textContent = "Menyimpan...";

  const payload = {
    nama,
    unit: getVal("m-sanksi-unit"),
    jenis_sanksi: jenis,
    tanggal,
    no_surat: getVal("m-sanksi-nosurat").trim(),
    pelanggaran,
    tindak_lanjut: getVal("m-sanksi-tindak").trim(),
    status_sanksi: getVal("m-sanksi-status") || "Aktif",
    link_dokumen: getVal("m-sanksi-link").trim()
  };

  if (isDemoMode || !API_URL || API_URL.includes("GANTI_DENGAN")) {
    setTimeout(() => {
      allData.sanksi = allData.sanksi || [];
      allData.sanksi.unshift({
        id_sanksi: "SKS-" + tanggal.replace(/-/g, "") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase(),
        ...payload,
        created_at: new Date().toISOString()
      });
      if (jenis === "Pecat") {
        const p = (allData.pegawai || []).find(x => x.nama === nama);
        if (p) p.status_pegawai = "Dipecat";
      }
      showToast("✓ [Mode Demo] Catatan sanksi berhasil disimpan!", "success");
      closeModal("modal-record-sanksi");
      btn.disabled = false; btn.textContent = "Simpan Catatan Sanksi";
      renderSanksiTab();
      buildDasbor();
      applyFilters();
      if (activeTab === "profil") renderProfil(nama);
    }, 450);
    return;
  }

  try {
    const r = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "recordSanksi", data: payload }),
      redirect: "follow"
    });
    const j = await r.json();
    if (j.status === "ok") {
      showToast("✓ Catatan pembinaan/sanksi tersimpan!", "success");
      closeModal("modal-record-sanksi");
      reloadData();
    } else {
      throw new Error(j.message || "Gagal menyimpan data sanksi");
    }
  } catch (err) {
    showToast("Gagal: " + err.message, "error");
  }
  btn.disabled = false; btn.textContent = "Simpan Catatan Sanksi";
}

function renderSanksiTab() {
  if (!allData) return;
  const rows = allData.sanksi || [];
  const cnt = (j) => rows.filter(r => r.jenis_sanksi === j).length;
  const setCnt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setCnt("sanksi-cnt-lisan", cnt("Teguran Lisan"));
  setCnt("sanksi-cnt-tertulis", cnt("Teguran Tertulis"));
  setCnt("sanksi-cnt-sp1", cnt("SP 1"));
  setCnt("sanksi-cnt-sp2", cnt("SP 2"));
  setCnt("sanksi-cnt-pecat", cnt("Pecat"));

  const q = (document.getElementById("f-sanksi-search")?.value || "").toLowerCase().trim();
  const fJenis = document.getElementById("f-sanksi-jenis")?.value || "";
  const fUnit = document.getElementById("f-sanksi-unit")?.value || "";

  const filtered = rows.filter(r => {
    const u = r.unit === "Yayasan" ? "Divisi Yayasan" : (r.unit || "");
    if (fJenis && r.jenis_sanksi !== fJenis) return false;
    if (fUnit && u !== fUnit) return false;
    if (q) {
      const hay = `${r.nama || ""} ${r.no_surat || ""} ${r.pelanggaran || ""} ${r.tindak_lanjut || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => (b.tanggal || "").localeCompare(a.tanggal || ""));

  const tb = document.getElementById("sanksi-table-body");
  if (!tb) return;
  if (!filtered.length) {
    tb.innerHTML = '<tr><td colspan="9" class="text-center text-slate-400 py-8">Belum ada data pembinaan / sanksi</td></tr>';
    return;
  }

  const sBadge = {
    "Teguran Lisan": "badge-sky",
    "Teguran Tertulis": "badge-gold",
    "SP 1": "badge-orange",
    "SP 2": "badge-rose",
    "Pecat": "badge-dark"
  };

  tb.innerHTML = filtered.map(r => {
    const u = r.unit === "Yayasan" ? "Divisi Yayasan" : (r.unit || "–");
    return `<tr>
      <td class="whitespace-nowrap text-xs text-slate-600">${r.tanggal ? formatDate(r.tanggal) : "–"}</td>
      <td class="font-medium text-slate-800"><a href="#" onclick="openProfil('${escHtml(r.nama).replace(/'/g, "\\'")}');return false;" class="hover:text-sky-600">${escHtml(r.nama)}</a></td>
      <td><span class="badge badge-slate">${escHtml(u)}</span></td>
      <td><span class="badge ${sBadge[r.jenis_sanksi] || "badge-slate"}">${escHtml(r.jenis_sanksi)}</span></td>
      <td class="text-xs font-mono text-slate-500">${escHtml(r.no_surat) || "–"}</td>
      <td class="text-slate-700">${escHtml(r.pelanggaran) || "–"}</td>
      <td class="text-xs text-slate-600">${escHtml(r.tindak_lanjut) || "–"}</td>
      <td><span class="badge ${r.status_sanksi === "Selesai" ? "badge-green" : "badge-rose"}">${escHtml(r.status_sanksi || "Aktif")}</span></td>
      <td>${r.link_dokumen ? `<a href="${escHtml(r.link_dokumen)}" target="_blank" rel="noopener" class="text-sky-600 hover:underline text-xs font-semibold">Lihat →</a>` : "–"}</td>
    </tr>`;
  }).join("");
}

// ===== MANAJEMEN DATA SK KEGIATAN GURU / PEGAWAI =====

function openQuickSkByIndex(idx) {
  const p = (window._currentTableData || [])[idx];
  if (!p) return;
  openRecordSkModal(p.nama);
}

function openRecordSkModal(namaPegawai) {
  const sel = document.getElementById("m-sk-nama");
  if (!sel) return;
  const names = (allData?.pegawai || []).map(p => p.nama).sort();
  sel.innerHTML = '<option value="">-- Pilih Pegawai --</option>' +
    names.map(n => `<option value="${escHtml(n)}">${escHtml(n)}</option>`).join("");
  sel.value = (namaPegawai && typeof namaPegawai === "string") ? namaPegawai.trim() : "";

  const today = new Date().toISOString().slice(0, 10);
  setVal("m-sk-kegiatan", "");
  setVal("m-sk-peran", "");
  setVal("m-sk-tingkat", "Divisi Yayasan");
  setVal("m-sk-nomor", "");
  setVal("m-sk-tanggal", today);
  setVal("m-sk-tahun", today.slice(0, 4));
  setVal("m-sk-link", "");
  setVal("m-sk-ket", "");
  openModal("modal-record-sk");
}

function onSkTanggalChange() {
  const tgl = getVal("m-sk-tanggal");
  if (tgl && tgl.length >= 4) setVal("m-sk-tahun", tgl.slice(0, 4));
}

async function submitRecordSk() {
  const nama = getVal("m-sk-nama");
  const kegiatan = getVal("m-sk-kegiatan").trim();
  const peran = getVal("m-sk-peran").trim();
  const no_sk = getVal("m-sk-nomor").trim();
  const tahun = getVal("m-sk-tahun").trim() || new Date().getFullYear().toString();

  if (!nama) { showToast("Pilih nama guru / pegawai", "error"); return; }
  if (!kegiatan) { showToast("Nama kegiatan wajib diisi", "error"); return; }
  if (!peran) { showToast("Peran / jabatan wajib diisi", "error"); return; }
  if (!no_sk) { showToast("Nomor SK wajib diisi", "error"); return; }

  const btn = document.getElementById("btn-submit-sk");
  btn.disabled = true; btn.textContent = "Menyimpan...";

  const payload = {
    nama,
    kegiatan,
    peran,
    tahun,
    tingkat: getVal("m-sk-tingkat") || "Divisi Yayasan",
    no_sk,
    tanggal_sk: getVal("m-sk-tanggal"),
    link_dokumen: getVal("m-sk-link").trim(),
    keterangan: getVal("m-sk-ket").trim()
  };

  if (isDemoMode || !API_URL || API_URL.includes("GANTI_DENGAN")) {
    setTimeout(() => {
      allData.kepanitiaan = allData.kepanitiaan || [];
      allData.kepanitiaan.unshift(payload);
      showToast("✓ [Mode Demo] Data SK Kegiatan berhasil ditambahkan!", "success");
      closeModal("modal-record-sk");
      btn.disabled = false; btn.textContent = "Simpan Data SK";
      renderSkTab();
      if (activeTab === "profil") renderProfil(nama);
    }, 450);
    return;
  }

  try {
    const r = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "recordSkKegiatan", data: payload }),
      redirect: "follow"
    });
    const j = await r.json();
    if (j.status === "ok") {
      showToast("✓ Data SK Kegiatan berhasil disimpan!", "success");
      closeModal("modal-record-sk");
      reloadData();
    } else {
      throw new Error(j.message || "Gagal menyimpan data SK");
    }
  } catch (err) {
    showToast("Gagal: " + err.message, "error");
  }
  btn.disabled = false; btn.textContent = "Simpan Data SK";
}

function renderSkTab() {
  if (!allData) return;
  const rows = allData.kepanitiaan || [];
  const thisYear = String(new Date().getFullYear());
  const setCnt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setCnt("sk-cnt-total", rows.length);
  setCnt("sk-cnt-pegawai", new Set(rows.map(r => (r.nama || "").trim().toLowerCase()).filter(Boolean)).size);
  setCnt("sk-cnt-tahun", rows.filter(r => String(r.tahun) === thisYear).length);

  // Populate tahun dropdown while preserving current selection
  const selTahun = document.getElementById("f-sk-tahun");
  if (selTahun) {
    const curVal = selTahun.value;
    const years = [...new Set(rows.map(r => String(r.tahun || "")).filter(Boolean))].sort((a, b) => b.localeCompare(a));
    selTahun.innerHTML = '<option value="">Semua Tahun</option>' + years.map(y => `<option value="${escHtml(y)}">${escHtml(y)}</option>`).join("");
    selTahun.value = curVal;
  }

  const pegUnitMap = {};
  (allData.pegawai || []).forEach(p => {
    if (p.nama) {
      const u = p.unit || p.unit_jabatan || "";
      pegUnitMap[p.nama.trim().toLowerCase()] = u === "Yayasan" ? "Divisi Yayasan" : u;
    }
  });

  const q = (document.getElementById("f-sk-search")?.value || "").toLowerCase().trim();
  const fTingkat = document.getElementById("f-sk-tingkat")?.value || "";
  const fTahun = document.getElementById("f-sk-tahun")?.value || "";

  const filtered = rows.filter(r => {
    const tingkatNorm = r.tingkat === "Yayasan" ? "Divisi Yayasan" : (r.tingkat || "");
    if (fTingkat && tingkatNorm !== fTingkat) return false;
    if (fTahun && String(r.tahun) !== fTahun) return false;
    if (q) {
      const hay = `${r.nama || ""} ${r.kegiatan || ""} ${r.peran || ""} ${r.no_sk || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => String(b.tahun || "").localeCompare(String(a.tahun || "")));

  const tb = document.getElementById("sk-table-body");
  if (!tb) return;
  if (!filtered.length) {
    tb.innerHTML = '<tr><td colspan="8" class="text-center text-slate-400 py-8">Belum ada data SK kegiatan</td></tr>';
    return;
  }

  tb.innerHTML = filtered.map(r => {
    const unit = pegUnitMap[(r.nama || "").trim().toLowerCase()] || "–";
    const tingkatNorm = r.tingkat === "Yayasan" ? "Divisi Yayasan" : (r.tingkat || "–");
    const tglText = r.tanggal_sk ? `${escHtml(r.tahun || "")} · <span class="text-xs text-slate-400">${formatDate(r.tanggal_sk)}</span>` : escHtml(r.tahun || "–");
    return `<tr>
      <td class="font-medium text-slate-800"><a href="#" onclick="openProfil('${escHtml(r.nama).replace(/'/g, "\\'")}');return false;" class="hover:text-sky-600">${escHtml(r.nama)}</a></td>
      <td><span class="badge badge-slate">${escHtml(unit)}</span></td>
      <td class="font-medium text-slate-800">${escHtml(r.kegiatan)}${r.keterangan ? `<div class="text-xs text-slate-400 font-normal">${escHtml(r.keterangan)}</div>` : ""}</td>
      <td>${escHtml(r.peran)}</td>
      <td class="text-xs font-mono text-slate-600">${escHtml(r.no_sk) || "–"}</td>
      <td class="whitespace-nowrap text-xs text-slate-600">${tglText}</td>
      <td><span class="badge ${tingkatNorm === "Divisi Yayasan" ? "badge-sky" : "badge-slate"}">${escHtml(tingkatNorm)}</span></td>
      <td>${r.link_dokumen ? `<a href="${escHtml(r.link_dokumen)}" target="_blank" rel="noopener" class="text-sky-600 hover:underline text-xs font-semibold">Lihat SK →</a>` : "–"}</td>
    </tr>`;
  }).join("");
}
