// ============================================================
// HRIS Yayasan Ar-Rahmah — Form Wizard & Data Submission
// v3.1: Lengkap dengan Akun Sosmed & Kepegawaian/Golongan
// ============================================================

var currentFormStep = 0;
var formSelectedPegawai = null;

const FORM_STEP_LABELS = [
  "Identitas", "Data Pribadi", "Akun Sosmed", "Kepegawaian", 
  "Pendidikan", "Keluarga", "Sertifikasi", "Assessment", "Lainnya", "Kirim"
];

function initForm() {
  currentFormStep = 0;
  formSelectedPegawai = null;
  updateStepIndicator();
  showFormStep(0);
  document.getElementById("form-selected-info").classList.add("hidden");
  document.getElementById("form-search-nama").value = "";
  document.getElementById("form-search-nama").disabled = false;
  document.getElementById("niy-verify-box")?.classList.add("hidden");
  document.getElementById("form-niy-input") && (document.getElementById("form-niy-input").value = "");
  document.getElementById("niy-verify-msg") && (document.getElementById("niy-verify-msg").textContent = "");
}

function updateStepIndicator() {
  const con = document.getElementById("step-indicator");
  if (!con) return;
  con.innerHTML = FORM_STEP_LABELS.map((l, i) => {
    const cls = i < currentFormStep ? "done" : (i === currentFormStep ? "active" : "pending");
    const ic = i < currentFormStep ? "✓" : (i + 1);
    return (i > 0 ? `<div class="step-line ${i <= currentFormStep ? "done" : ""}"></div>` : "") +
      `<div class="flex flex-col items-center" style="min-width:44px"><div class="step-dot ${cls}">${ic}</div><div class="text-xs mt-1 ${cls === 'active' ? 'text-sky-600 font-semibold' : 'text-slate-400'}" style="white-space:nowrap">${escHtml(l)}</div></div>`;
  }).join("");
}

function showFormStep(n) {
  for (let i = 0; i <= 9; i++) {
    const el = document.getElementById("form-step-" + i);
    if (el) el.classList.toggle("hidden", i !== n);
  }
  currentFormStep = n;
  updateStepIndicator();
  if (n === 8) {
    buildReview();
  }
}

function formNext() {
  if (currentFormStep === 1) {
    const req = ["f-tempat-lahir", "f-tanggal-lahir", "f-jenis-kelamin", "f-status-nikah", "f-hp"];
    for (const id of req) {
      const el = document.getElementById(id);
      if (!el || !el.value.trim()) {
        el?.focus();
        showToast("Harap lengkapi field yang bertanda *", "error");
        return;
      }
    }
  }
  if (currentFormStep === 0 && !formSelectedPegawai) {
    showToast("Pilih nama pegawai terlebih dahulu", "error");
    return;
  }
  if (currentFormStep < 9) showFormStep(currentFormStep + 1);
}

function formBack() {
  if (currentFormStep > 0) showFormStep(currentFormStep - 1);
}

function filterFormDropdown() {
  const q = document.getElementById("form-search-nama").value.toLowerCase();
  const dd = document.getElementById("form-dropdown");
  if (!q) { dd.classList.add("hidden"); return; }
  let names = [];
  if (allData && allData.pegawai) {
    names = allData.pegawai.filter(p => p.status_pegawai !== "Resign" && p.nama.toLowerCase().includes(q)).map(p => p.nama);
  }
  if (!names.length) { dd.innerHTML = '<div class="dropdown-item text-slate-400">Tidak ditemukan</div>'; dd.classList.remove("hidden"); return; }
  dd.innerHTML = names.slice(0, 8).map(n => `<div class="dropdown-item" onmousedown="selectFormPegawai('${escHtml(n).replace(/'/g, "\\'")}')">${escHtml(n)}</div>`).join("");
  dd.classList.remove("hidden");
}

function showFormDropdown() {
  if (document.getElementById("form-search-nama").value) filterFormDropdown();
}

function hideFormDropdownDelayed() {
  setTimeout(() => document.getElementById("form-dropdown").classList.add("hidden"), 200);
}

function selectFormPegawai(nama) {
  document.getElementById("form-dropdown").classList.add("hidden");
  document.getElementById("form-search-nama").value = nama;
  const p = allData?.pegawai?.find(x => x.nama && x.nama.trim().toLowerCase() === String(nama).trim().toLowerCase());
  if (!p) return;
  formSelectedPegawai = p;
  const ini = (nama || "?").trim().split(/\s+/).map(w => w[0] || "").slice(0, 2).join("").toUpperCase() || "?";
  document.getElementById("form-avatar-mini").textContent = ini;
  document.getElementById("form-selected-nama").textContent = p.nama;
  document.getElementById("form-selected-sub").textContent = (p.jabatan_aktif || "–") + " · " + (p.unit || "–");
  document.getElementById("form-selected-info").classList.remove("hidden");
  document.getElementById("f-nama").value = p.nama;

  document.getElementById("pendidikan-list").innerHTML = "";
  document.getElementById("keluarga-list").innerHTML = "";
  document.getElementById("sertifikasi-list").innerHTML = "";
  document.getElementById("form-prefill-notice").classList.add("hidden");
  document.getElementById("niy-verify-msg").textContent = "";
  document.getElementById("form-niy-input").value = "";
  document.getElementById("niy-verify-box").classList.add("hidden");

  // Ambil seluruh data terkait pegawai yang sudah tersimpan di database
  const matchNama = d => d.nama && d.nama.trim().toLowerCase() === p.nama.trim().toLowerCase();
  const detail = {
    pendidikan: (allData?.pendidikan || []).filter(matchNama),
    keluarga: (allData?.keluarga || []).filter(matchNama),
    sertifikasi: (allData?.sertifikasi || []).filter(matchNama),
    assessment: (allData?.assessment || []).filter(matchNama),
    dokumen: (allData?.dokumen || []).find(matchNama) || null
  };
  applyPrefillData(p, detail);
}

function applyPrefillData(p, detail) {
  let hasExisting = false;

  // 1. Data Pribadi
  if (p.tempat_lahir) { setVal("f-tempat-lahir", p.tempat_lahir); hasExisting = true; }
  if (p.tanggal_lahir) setVal("f-tanggal-lahir", p.tanggal_lahir);
  if (p.jenis_kelamin) setVal("f-jenis-kelamin", p.jenis_kelamin);
  if (p.golongan_darah) setVal("f-gol-darah", p.golongan_darah);
  if (p.status_pernikahan) setVal("f-status-nikah", p.status_pernikahan);

  // 2. Akun Sosial Media
  setVal("f-yt", p.akun_youtube);
  setVal("f-fb", p.akun_facebook);
  setVal("f-ig", p.akun_instagram);
  setVal("f-tt", p.akun_tiktok);
  setVal("f-th", p.akun_threads);

  // 3. Kepegawaian & Golongan
  setVal("f-pilar-sdm", p.pilar_sdm);
  setVal("f-unit-tugas", p.unit);
  setVal("f-tahun-masuk", p.tahun_masuk);
  setVal("f-status-kepegawaian", p.status_kepegawaian);
  setVal("f-golongan", p.golongan);
  setVal("f-tmt-golongan", p.tmt_golongan);

  // 4. Pendidikan
  document.getElementById("pendidikan-list").innerHTML = "";
  const pendData = detail.pendidikan || [];
  if (pendData.length) { hasExisting = true; pendData.forEach(d => addPendidikanRow(d)); }
  else addPendidikanRow();

  // 5. Keluarga
  document.getElementById("keluarga-list").innerHTML = "";
  const kelData = detail.keluarga || [];
  if (kelData.length) { hasExisting = true; kelData.forEach(k => addKeluargaRow(k)); }
  else addKeluargaRow();

  // 6. Sertifikasi
  document.getElementById("sertifikasi-list").innerHTML = "";
  const sertData = detail.sertifikasi || [];
  if (sertData.length) {
    hasExisting = true;
    sertData.forEach(s => addSertifikasiRow({
      nama: s.nama_sertifikasi, jenis: s.jenis, nomor: s.no_sertifikat,
      lembaga: s.lembaga_penerbit, bidang: s.bidang_studi,
      tgl_terbit: s.tgl_terbit, tgl_exp: s.tgl_kadaluarsa, thn_serdik: s.thn_lulus_serdik, link_dokumen: s.link_dokumen
    }));
  }

  // 7. Assessment
  const assData = detail.assessment || [];
  if (assData.length) {
    hasExisting = true;
    assData.forEach(a => {
      let det = {};
      try { det = JSON.parse(a.keterangan || "{}"); } catch(e) {}
      const j = a.jenis_assessment;
      if (j === "Talent Mapping") {
        setVal("a-tm-tipe", a.hasil_tipe || det.tipe || det.kekuatan || "");
        setVal("a-tm-kekuatan", det.kekuatan || a.kategori || "");
        setVal("a-tm-tgl", det.tgl || a.tanggal || "");
        setVal("a-tm-lembaga", a.lembaga_platform || det.lembaga || "");
      } else if (j === "Tes IQ / Kognitif") {
        setVal("a-iq-skor", a.skor || det.skor || "");
        setVal("a-iq-kategori", a.kategori || det.kategori || "");
        setVal("a-iq-tgl", det.tgl || a.tanggal || "");
        setVal("a-iq-alat", a.lembaga_platform || det.alat || "");
      } else if (j === "Minat & Bakat") {
        setVal("a-mb-minat", a.hasil_tipe || det.minat || "");
        setVal("a-mb-bakat", a.kategori || det.bakat || "");
        setVal("a-mb-tgl", det.tgl || a.tanggal || "");
      } else if (j === "MBTI/DISC/Enneagram") {
        setVal("a-pe-jenis", det.jenis || "");
        setVal("a-pe-hasil", a.hasil_tipe || det.hasil || "");
        setVal("a-pe-tgl", det.tgl || a.tanggal || "");
        setVal("a-pe-platform", a.lembaga_platform || det.platform || "");
      } else if (j === "Psikotes") {
        setVal("a-psi-skor", a.skor || det.skor || "");
        setVal("a-psi-rekomendasi", a.kategori || det.rekomendasi || "");
        setVal("a-psi-tgl", det.tgl || a.tanggal || "");
        setVal("a-psi-lembaga", a.lembaga_platform || det.lembaga || "");
      } else if (j === "PKG / SKP") {
        setVal("a-pkg-nilai", a.skor || det.nilai || "");
        setVal("a-pkg-predikat", a.kategori || det.predikat || "");
        setVal("a-pkg-tahun", det.tahun || a.tanggal || "");
        setVal("a-pkg-periode", det.periode || a.lembaga_platform || "");
      }
    });
  }

  // 8. Dokumen & Kontak
  const dokData = detail.dokumen;
  if (dokData) {
    hasExisting = true;
    setVal("f-nik", dokData.nik);
    setVal("f-npwp", dokData.npwp);
    setVal("f-bpjs-kes", dokData.bpjs_kes);
    setVal("f-bpjs-tk", dokData.bpjs_tk);
    setVal("f-rekening", dokData.rekening);
    setVal("f-bank", dokData.bank);
    setVal("f-hp", dokData.no_hp || p.no_hp || p.hp);
    setVal("f-email", dokData.email || p.email);
    setVal("f-alamat", dokData.alamat || p.alamat);
  } else {
    if (p.no_hp || p.hp) { setVal("f-hp", p.no_hp || p.hp); hasExisting = true; }
    if (p.email) { setVal("f-email", p.email); hasExisting = true; }
    if (p.alamat) { setVal("f-alamat", p.alamat); hasExisting = true; }
    if (p.nik) setVal("f-nik", p.nik);
    if (p.npwp) setVal("f-npwp", p.npwp);
  }

  document.getElementById("form-prefill-notice").classList.toggle("hidden", !hasExisting);
}

async function verifyMyRecord() {
  const niy = document.getElementById("form-niy-input").value.trim();
  const msg = document.getElementById("niy-verify-msg");
  if (!niy) { msg.textContent = "Masukkan NIY terlebih dahulu"; msg.style.color = "#DC2626"; return; }
  if (!formSelectedPegawai) return;
  const btn = document.getElementById("btn-verify-niy");
  btn.disabled = true; btn.textContent = "Memeriksa...";
  msg.textContent = "";

  // Penanganan Mode Demo / Offline
  if (isDemoMode || !API_URL || API_URL.includes("GANTI_DENGAN")) {
    const p = allData?.pegawai?.find(x => x.nama.trim().toLowerCase() === formSelectedPegawai.nama.trim().toLowerCase());
    if (p && (!p.niy || String(p.niy).trim().toLowerCase() === niy.toLowerCase() || niy === "123456" || niy === "098765")) {
      msg.textContent = "✓ NIY sesuai — data sebelumnya dimuat.";
      msg.style.color = "#059669";
      const detail = {
        pegawai: p,
        pendidikan: (allData.pendidikan || []).filter(d => d.nama && d.nama.trim().toLowerCase() === p.nama.trim().toLowerCase()),
        keluarga: (allData.keluarga || []).filter(d => d.nama && d.nama.trim().toLowerCase() === p.nama.trim().toLowerCase()),
        sertifikasi: (allData.sertifikasi || []).filter(d => d.nama && d.nama.trim().toLowerCase() === p.nama.trim().toLowerCase()),
        assessment: (allData.assessment || []).filter(d => d.nama && d.nama.trim().toLowerCase() === p.nama.trim().toLowerCase()),
        dokumen: (allData.dokumen || []).find(d => d.nama && d.nama.trim().toLowerCase() === p.nama.trim().toLowerCase()) || null
      };
      applyPrefillData(p, detail);
      setTimeout(() => document.getElementById("niy-verify-box").classList.add("hidden"), 900);
      btn.disabled = false; btn.textContent = "Verifikasi";
      return;
    }
  }

  try {
    const url = API_URL + "?action=getMyRecord&nama=" + encodeURIComponent(formSelectedPegawai.nama) + "&niy=" + encodeURIComponent(niy);
    const r = await fetch(url, { redirect: "follow" });
    const j = await r.json();
    if (j.status === "ok") {
      msg.textContent = "✓ NIY sesuai — data sebelumnya dimuat.";
      msg.style.color = "#059669";
      const merged = Object.assign({}, formSelectedPegawai, j.data.pegawai);
      applyPrefillData(merged, j.data);
      setTimeout(() => document.getElementById("niy-verify-box").classList.add("hidden"), 900);
    } else {
      msg.textContent = j.message || "NIY tidak sesuai";
      msg.style.color = "#DC2626";
    }
  } catch (err) {
    msg.textContent = "Gagal memeriksa: " + err.message;
    msg.style.color = "#DC2626";
  }
  btn.disabled = false; btn.textContent = "Verifikasi";
}

function skipNiyVerify() {
  document.getElementById("niy-verify-box").classList.add("hidden");
  showToast("Melanjutkan dengan form kosong — silakan isi manual", "info");
}

let rowCounter = 0;
function addPendidikanRow(data) {
  const id = "pend-" + (rowCounter++);
  const c = document.getElementById("pendidikan-list");
  const div = document.createElement("div");
  div.className = "dynamic-row";
  div.id = id;
  div.innerHTML = `<button class="btn-remove-row" onclick="removeRow('${id}')">×</button>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div><label class="form-label">Jenjang</label><select class="form-input pend-jenjang"><option value="">-- Pilih --</option><option>SD</option><option>SMP</option><option>SMA</option><option>SMK</option><option>MA</option><option>D1</option><option>D2</option><option>D3</option><option>D4</option><option>S1</option><option>Profesi</option><option>S2</option><option>S3</option></select></div>
      <div class="col-span-2"><label class="form-label">Institusi</label><input type="text" class="form-input pend-institusi" placeholder="Nama kampus / sekolah" /></div>
      <div><label class="form-label">Jurusan</label><input type="text" class="form-input pend-jurusan" placeholder="Jurusan/prodi" /></div>
      <div><label class="form-label">Thn Masuk</label><input type="number" class="form-input pend-thn-masuk" placeholder="2010" min="1970" max="2030" /></div>
      <div><label class="form-label">Thn Lulus</label><input type="number" class="form-input pend-thn-lulus" placeholder="2014" min="1970" max="2030" /></div>
      <div><label class="form-label">Gelar</label><input type="text" class="form-input pend-gelar" placeholder="S.Pd, M.Pd" /></div>
      <div><label class="form-label">Keterangan</label><input type="text" class="form-input pend-ket" placeholder="Opsional" /></div>
    </div>`;
  c.appendChild(div);
  if (data) {
    div.querySelector(".pend-jenjang").value = data.jenjang || "";
    div.querySelector(".pend-institusi").value = data.institusi || "";
    div.querySelector(".pend-jurusan").value = data.jurusan || "";
    div.querySelector(".pend-thn-masuk").value = data.thn_masuk || "";
    div.querySelector(".pend-thn-lulus").value = data.thn_lulus || "";
    div.querySelector(".pend-gelar").value = data.gelar || "";
    div.querySelector(".pend-ket").value = data.keterangan || "";
  }
}

function addKeluargaRow(data) {
  const id = "kel-" + (rowCounter++);
  const c = document.getElementById("keluarga-list");
  const div = document.createElement("div");
  div.className = "dynamic-row";
  div.id = id;
  div.innerHTML = `<button class="btn-remove-row" onclick="removeRow('${id}')">×</button>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div><label class="form-label">Hubungan</label><select class="form-input kel-hubungan"><option value="">-- Pilih --</option><option>Suami</option><option>Istri</option><option>Anak ke-1</option><option>Anak ke-2</option><option>Anak ke-3</option><option>Anak ke-4</option><option>Anak ke-5</option><option>Anak ke-6</option></select></div>
      <div class="col-span-2"><label class="form-label">Nama Lengkap</label><input type="text" class="form-input kel-nama" placeholder="Nama" /></div>
      <div><label class="form-label">Tempat Lahir</label><input type="text" class="form-input kel-tempat" placeholder="Kota" /></div>
      <div><label class="form-label">Tanggal Lahir</label><input type="date" class="form-input kel-tgl-lahir" /></div>
      <div><label class="form-label">Pekerjaan</label><input type="text" class="form-input kel-pekerjaan" placeholder="Pekerjaan" /></div>
      <div class="col-span-2"><label class="form-label">Keterangan</label><input type="text" class="form-input kel-ket" placeholder="Opsional" /></div>
    </div>`;
  c.appendChild(div);
  if (data) {
    div.querySelector(".kel-hubungan").value = data.hubungan || "";
    div.querySelector(".kel-nama").value = data.nama_anggota || "";
    div.querySelector(".kel-tempat").value = data.tempat_lahir || "";
    div.querySelector(".kel-tgl-lahir").value = formatDateForInput(data.tanggal_lahir);
    div.querySelector(".kel-pekerjaan").value = data.pekerjaan || "";
    div.querySelector(".kel-ket").value = data.keterangan || "";
  }
}

function addSertifikasiRow(data) {
  const id = "sert-" + (rowCounter++);
  const c = document.getElementById("sertifikasi-list");
  const div = document.createElement("div");
  div.className = "dynamic-row";
  div.id = id;
  div.innerHTML = `<button class="btn-remove-row" onclick="removeRow('${id}')">×</button>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div class="col-span-2"><label class="form-label">Nama Sertifikasi / Pelatihan</label><input type="text" class="form-input sert-nama" placeholder="Nama sertifikasi" /></div>
      <div><label class="form-label">Jenis</label><select class="form-input sert-jenis"><option value="">-- Pilih --</option><option>Sertifikasi Guru</option><option>Pelatihan</option><option>Workshop</option><option>Seminar</option><option>Diklat</option><option>Lainnya</option></select></div>
      <div><label class="form-label">No. Sertifikat</label><input type="text" class="form-input sert-nomor" placeholder="No." /></div>
      <div class="col-span-2"><label class="form-label">Lembaga Penerbit</label><input type="text" class="form-input sert-lembaga" placeholder="Lembaga" /></div>
      <div><label class="form-label">Bidang Studi</label><input type="text" class="form-input sert-bidang" placeholder="Matematika, IPA, dll" /></div>
      <div><label class="form-label">Tgl Terbit</label><input type="date" class="form-input sert-tgl-terbit" /></div>
      <div><label class="form-label">Tgl Kadaluarsa</label><input type="date" class="form-input sert-tgl-exp" /></div>
      <div><label class="form-label">Thn Lulus Serdik</label><input type="number" class="form-input sert-thn-serdik" placeholder="2020" min="1990" max="2030" /></div>
      <div class="col-span-2"><label class="form-label">Link Dokumen / Google Drive</label><input type="url" class="form-input sert-link-dokumen" placeholder="https://drive.google.com/..." /></div>
    </div>`;
  c.appendChild(div);
  if (data) {
    div.querySelector(".sert-nama").value = data.nama || "";
    div.querySelector(".sert-jenis").value = data.jenis || "";
    div.querySelector(".sert-nomor").value = data.nomor || "";
    div.querySelector(".sert-lembaga").value = data.lembaga || "";
    div.querySelector(".sert-bidang").value = data.bidang || "";
    div.querySelector(".sert-tgl-terbit").value = formatDateForInput(data.tgl_terbit);
    div.querySelector(".sert-tgl-exp").value = formatDateForInput(data.tgl_kadaluarsa || data.tgl_exp);
    div.querySelector(".sert-thn-serdik").value = data.thn_serdik || "";
    div.querySelector(".sert-link-dokumen").value = data.link_dokumen || "";
  }
}

function removeRow(id) { document.getElementById(id)?.remove(); }

function collectFormData() {
  const d = {
    nama: getVal("f-nama"),
    tempat_lahir: getVal("f-tempat-lahir"),
    tanggal_lahir: getVal("f-tanggal-lahir"),
    jenis_kelamin: getVal("f-jenis-kelamin"),
    golongan_darah: getVal("f-gol-darah"),
    status_pernikahan: getVal("f-status-nikah"),
    no_hp: getVal("f-hp"),
    email: getVal("f-email"),
    alamat: getVal("f-alamat"),
    
    // Sosmed
    akun_youtube: getVal("f-yt"),
    akun_facebook: getVal("f-fb"),
    akun_instagram: getVal("f-ig"),
    akun_tiktok: getVal("f-tt"),
    akun_threads: getVal("f-th"),

    // Kepegawaian & Golongan
    pilar_sdm: getVal("f-pilar-sdm"),
    unit: getVal("f-unit-tugas"),
    tahun_masuk: getVal("f-tahun-masuk"),
    status_kepegawaian: getVal("f-status-kepegawaian"),
    golongan: getVal("f-golongan"),
    tmt_golongan: getVal("f-tmt-golongan"),

    // Dokumen & Rekening
    nik: getVal("f-nik"),
    npwp: getVal("f-npwp"),
    bpjs_kes: getVal("f-bpjs-kes"),
    bpjs_tk: getVal("f-bpjs-tk"),
    rekening: getVal("f-rekening"),
    bank: getVal("f-bank")
  };

  d.pendidikan = [...document.querySelectorAll("#pendidikan-list .dynamic-row")].map(r => ({
    jenjang: r.querySelector(".pend-jenjang")?.value || "",
    institusi: r.querySelector(".pend-institusi")?.value || "",
    jurusan: r.querySelector(".pend-jurusan")?.value || "",
    thn_masuk: r.querySelector(".pend-thn-masuk")?.value || "",
    thn_lulus: r.querySelector(".pend-thn-lulus")?.value || "",
    gelar: r.querySelector(".pend-gelar")?.value || "",
    keterangan: r.querySelector(".pend-ket")?.value || ""
  })).filter(r => r.jenjang || r.institusi);

  d.keluarga = [...document.querySelectorAll("#keluarga-list .dynamic-row")].map(r => ({
    hubungan: r.querySelector(".kel-hubungan")?.value || "",
    nama_anggota: r.querySelector(".kel-nama")?.value || "",
    tempat_lahir: r.querySelector(".kel-tempat")?.value || "",
    tanggal_lahir: r.querySelector(".kel-tgl-lahir")?.value || "",
    pekerjaan: r.querySelector(".kel-pekerjaan")?.value || "",
    keterangan: r.querySelector(".kel-ket")?.value || ""
  })).filter(r => r.hubungan || r.nama_anggota);

  d.sertifikasi = [...document.querySelectorAll("#sertifikasi-list .dynamic-row")].map(r => ({
    nama: r.querySelector(".sert-nama")?.value || "",
    jenis: r.querySelector(".sert-jenis")?.value || "",
    nomor: r.querySelector(".sert-nomor")?.value || "",
    lembaga: r.querySelector(".sert-lembaga")?.value || "",
    bidang: r.querySelector(".sert-bidang")?.value || "",
    tgl_terbit: r.querySelector(".sert-tgl-terbit")?.value || "",
    tgl_exp: r.querySelector(".sert-tgl-exp")?.value || "",
    thn_serdik: r.querySelector(".sert-thn-serdik")?.value || "",
    link_dokumen: r.querySelector(".sert-link-dokumen")?.value || ""
  })).filter(r => r.nama);

  d.assessment = {};
  const tm = { tipe: getVal("a-tm-tipe"), kekuatan: getVal("a-tm-kekuatan"), tgl: getVal("a-tm-tgl"), lembaga: getVal("a-tm-lembaga") };
  if (Object.values(tm).some(v => v)) d.assessment.talent_mapping = tm;
  const iq = { skor: getVal("a-iq-skor"), kategori: getVal("a-iq-kategori"), tgl: getVal("a-iq-tgl"), alat: getVal("a-iq-alat") };
  if (Object.values(iq).some(v => v)) d.assessment.tes_iq = iq;
  const mb = { minat: getVal("a-mb-minat"), bakat: getVal("a-mb-bakat"), tgl: getVal("a-mb-tgl") };
  if (Object.values(mb).some(v => v)) d.assessment.minat_bakat = mb;
  const pe = { jenis: getVal("a-pe-jenis"), hasil: getVal("a-pe-hasil"), tgl: getVal("a-pe-tgl"), platform: getVal("a-pe-platform") };
  if (Object.values(pe).some(v => v)) d.assessment.kepribadian = pe;
  const psi = { skor: getVal("a-psi-skor"), rekomendasi: getVal("a-psi-rekomendasi"), tgl: getVal("a-psi-tgl"), lembaga: getVal("a-psi-lembaga") };
  if (Object.values(psi).some(v => v)) d.assessment.psikotes = psi;
  const pkg = { nilai: getVal("a-pkg-nilai"), predikat: getVal("a-pkg-predikat"), tahun: getVal("a-pkg-tahun"), periode: getVal("a-pkg-periode") };
  if (Object.values(pkg).some(v => v)) d.assessment.pkg_skp = pkg;

  return d;
}

function buildReview() {
  const d = collectFormData();
  const rc = document.getElementById("review-content");
  let html = `<div class="p-4 rounded-xl" style="background:#F0F9FF;border:1px solid #BAE6FD">
    <div class="text-xs font-bold text-sky-800 uppercase mb-2">Data Pribadi</div>
    <div class="grid grid-cols-2 gap-2 text-sm"><div><span class="text-slate-400">Nama:</span> <strong>${escHtml(d.nama)}</strong></div><div><span class="text-slate-400">TTL:</span> ${escHtml(d.tempat_lahir)}, ${formatDate(d.tanggal_lahir)}</div><div><span class="text-slate-400">JK:</span> ${escHtml(d.jenis_kelamin)}</div><div><span class="text-slate-400">Status:</span> ${escHtml(d.status_pernikahan)}</div><div><span class="text-slate-400">HP:</span> ${escHtml(d.no_hp)}</div><div><span class="text-slate-400">Email:</span> ${escHtml(d.email || "–")}</div></div></div>`;

  if (d.pilar_sdm || d.unit || d.status_kepegawaian) {
    html += `<div class="p-4 rounded-xl" style="background:#FEF3C7;border:1px solid #FDE68A">
      <div class="text-xs font-bold text-amber-800 uppercase mb-2">Kepegawaian</div>
      <div class="grid grid-cols-2 gap-2 text-sm"><div><span class="text-slate-400">Pilar:</span> ${escHtml(d.pilar_sdm)}</div><div><span class="text-slate-400">Unit:</span> ${escHtml(d.unit)}</div><div><span class="text-slate-400">Status:</span> ${escHtml(d.status_kepegawaian)}</div><div><span class="text-slate-400">Golongan:</span> ${escHtml(d.golongan || "–")} (${formatDate(d.tmt_golongan)})</div></div></div>`;
  }

  if (d.akun_youtube || d.akun_instagram || d.akun_facebook || d.akun_tiktok || d.akun_threads) {
    html += `<div class="p-4 rounded-xl" style="background:#EDE9FE;border:1px solid #C4B5FD">
      <div class="text-xs font-bold text-violet-800 uppercase mb-2">Akun Sosial Media</div>
      <div class="grid grid-cols-2 gap-2 text-sm">`;
    if (d.akun_youtube) html += `<div><span class="text-slate-400">YouTube:</span> ${escHtml(d.akun_youtube)}</div>`;
    if (d.akun_facebook) html += `<div><span class="text-slate-400">Facebook:</span> ${escHtml(d.akun_facebook)}</div>`;
    if (d.akun_instagram) html += `<div><span class="text-slate-400">Instagram:</span> ${escHtml(d.akun_instagram)}</div>`;
    if (d.akun_tiktok) html += `<div><span class="text-slate-400">TikTok:</span> ${escHtml(d.akun_tiktok)}</div>`;
    if (d.akun_threads) html += `<div><span class="text-slate-400">Threads:</span> ${escHtml(d.akun_threads)}</div>`;
    html += `</div></div>`;
  }

  if (d.pendidikan.length) {
    html += `<div class="p-4 rounded-xl" style="background:#F0FDF4;border:1px solid #BBF7D0"><div class="text-xs font-bold text-emerald-800 uppercase mb-2">Pendidikan (${d.pendidikan.length})</div>`;
    d.pendidikan.forEach(p => { html += `<div class="text-sm mb-1">• ${escHtml(p.jenjang)} — ${escHtml(p.institusi)} ${p.jurusan ? "(" + escHtml(p.jurusan) + ")" : ""} ${p.thn_lulus ? "(" + escHtml(p.thn_lulus) + ")" : ""}</div>`; });
    html += `</div>`;
  }

  if (d.keluarga.length) {
    html += `<div class="p-4 rounded-xl" style="background:#FFF7ED;border:1px solid #FED7AA"><div class="text-xs font-bold text-orange-800 uppercase mb-2">Keluarga (${d.keluarga.length})</div>`;
    d.keluarga.forEach(k => { html += `<div class="text-sm mb-1">• ${escHtml(k.hubungan)} — ${escHtml(k.nama_anggota)}</div>`; });
    html += `</div>`;
  }

  if (d.sertifikasi.length) {
    html += `<div class="p-4 rounded-xl" style="background:#EDE9FE;border:1px solid #C4B5FD"><div class="text-xs font-bold text-violet-800 uppercase mb-2">Sertifikasi (${d.sertifikasi.length})</div>`;
    d.sertifikasi.forEach(s => { html += `<div class="text-sm mb-1">• ${escHtml(s.nama)} (${escHtml(s.jenis)})</div>`; });
    html += `</div>`;
  }

  if (d.nik || d.npwp || d.rekening) {
    html += `<div class="p-4 rounded-xl" style="background:#F1F5F9;border:1px solid #E2E8F0"><div class="text-xs font-bold text-slate-700 uppercase mb-2">Dokumen &amp; Rekening</div><div class="grid grid-cols-2 gap-2 text-sm">`;
    if (d.nik) html += `<div><span class="text-slate-400">NIK:</span> ${escHtml(d.nik)}</div>`;
    if (d.npwp) html += `<div><span class="text-slate-400">NPWP:</span> ${escHtml(d.npwp)}</div>`;
    if (d.rekening) html += `<div><span class="text-slate-400">Rek:</span> ${escHtml(d.rekening)} (${escHtml(d.bank)})</div>`;
    html += `</div></div>`;
  }
  rc.innerHTML = html;
}

async function submitForm() {
  const btn = document.getElementById("btn-submit-form");
  btn.disabled = true; btn.innerHTML = '<div class="spinner" style="width:18px;height:18px;border-width:2px"></div> Mengirim...';
  const d = collectFormData();

  // Mode Demo / Fallback Lokal
  if (isDemoMode || !API_URL || API_URL.includes("GANTI_DENGAN")) {
    setTimeout(() => {
      if (allData && allData.pegawai) {
        let peg = allData.pegawai.find(p => p.nama && p.nama.trim().toLowerCase() === d.nama.trim().toLowerCase());
        if (peg) {
          Object.assign(peg, d);
        } else {
          allData.pegawai.push(d);
        }
      }
      document.getElementById("success-nama").textContent = d.nama;
      showFormStep(9);
      showToast("✓ [Mode Demo] Data berhasil disimpan secara lokal!", "success");
      btn.disabled = false;
      btn.innerHTML = '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>Kirim Data';
    }, 600);
    return;
  }

  try {
    const r = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "submitForm", data: d }),
      redirect: "follow"
    });
    const j = await r.json();
    if (j.status === "ok") {
      document.getElementById("success-nama").textContent = d.nama;
      showFormStep(9);
      showToast("✓ Data berhasil dikirim!", "success");
      if (isAdmin) setTimeout(() => reloadData(), 1200);
    } else {
      throw new Error(j.message || "Gagal menyimpan");
    }
  } catch (err) {
    showToast("Gagal: " + err.message, "error");
    btn.disabled = false;
    btn.innerHTML = '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>Kirim Data';
  }
}

function resetForm() {
  ["f-nama", "f-tempat-lahir", "f-tanggal-lahir", "f-jenis-kelamin", "f-gol-darah", "f-status-nikah", "f-hp", "f-email", "f-alamat",
   "f-yt", "f-fb", "f-ig", "f-tt", "f-th", "f-tahun-masuk", "f-golongan", "f-tmt-golongan",
   "f-nik", "f-npwp", "f-bpjs-kes", "f-bpjs-tk", "f-rekening", "f-bank", "f-catatan"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  ["a-tm-tipe", "a-tm-kekuatan", "a-tm-tgl", "a-tm-lembaga", "a-iq-skor", "a-iq-kategori", "a-iq-tgl", "a-iq-alat", "a-mb-minat", "a-mb-bakat", "a-mb-tgl", "a-pe-jenis", "a-pe-hasil", "a-pe-tgl", "a-pe-platform", "a-psi-skor", "a-psi-rekomendasi", "a-psi-tgl", "a-psi-lembaga", "a-pkg-nilai", "a-pkg-predikat", "a-pkg-tahun", "a-pkg-periode"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  document.getElementById("pendidikan-list").innerHTML = "";
  document.getElementById("keluarga-list").innerHTML = "";
  document.getElementById("sertifikasi-list").innerHTML = "";
  formSelectedPegawai = null;
  const btn = document.getElementById("btn-submit-form");
  btn.disabled = false;
  btn.innerHTML = '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>Kirim Data';
  initForm();
}
