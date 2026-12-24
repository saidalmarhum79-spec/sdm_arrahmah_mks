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
  setVal("m-cuti-unit", p?.unit || p?.unit_jabatan || "Yayasan");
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
