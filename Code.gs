// ================================================================
// HRIS Yayasan Ar-Rahmah Sulawesi — Google Apps Script Backend
// v3.2 — Penanganan Database Otomatis, Multi-mode Spreadsheet & Keamanan
// ================================================================

// Kosongkan string jika script ini dibuka langsung dari Google Sheet (Extensions > Apps Script).
// Isi dengan ID Spreadsheet jika Anda menggunakan Apps Script Standalone (script.google.com).
const SPREADSHEET_ID = "114B4C-rLxkwULmuvf5IE2VwnHgHSSfQ_5QBeB7lT0PE";
const HRD_DRIVE_FOLDER_ID = "";

/**
 * Mendapatkan referensi Google Spreadsheet secara tangguh (baik bound maupun standalone).
 */
function getSpreadsheet() {
  try {
    if (typeof SPREADSHEET_ID === "string" && SPREADSHEET_ID.trim() !== "") {
      return SpreadsheetApp.openById(SPREADSHEET_ID.trim());
    }
  } catch (e) {
    Logger.log("openById gagal: " + e.message);
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  throw new Error("Spreadsheet tidak ditemukan. Harap pastikan script dibuka dari Google Sheet (Extensions > Apps Script) atau isi konstanta SPREADSHEET_ID.");
}

const SHEET_CONFIG = {
  "Master Pegawai": {
    key: "pegawai",
    fields: [
      "niy","nama","unit","tempat_lahir","tanggal_lahir",
      "usia","kelompok_usia","status_pegawai","jenis_kelamin",
      "golongan_darah","status_pernikahan",
      "akun_youtube","akun_facebook","akun_instagram","akun_tiktok","akun_threads",
      "pilar_sdm","tahun_masuk","status_kepegawaian","golongan","tmt_golongan"
    ]
  },
  "Riwayat Kepegawaian": {
    key: "kepegawaian",
    fields: [
      "nama","status_kepegawaian","tanggal_mulai","tanggal_selesai",
      "status_data","durasi","kelompok_masa_kerja"
    ]
  },
  "Riwayat Jabatan": {
    key: "jabatan",
    fields: [
      "id_jabatan","nama","nama_jabatan","rincian_tugas","unit_tugas","status_data"
    ]
  },
  "Riwayat Kepanitiaan": {
    key: "kepanitiaan",
    fields: [
      "nama","kegiatan","peran","tahun","tingkat","no_sk","tanggal_sk","link_dokumen","keterangan"
    ]
  },
  "Riwayat Pendidikan": {
    key: "pendidikan",
    fields: [
      "nama","jenjang","institusi","jurusan","thn_masuk","thn_lulus","gelar","keterangan"
    ]
  },
  "Sertifikasi & Pelatihan": {
    key: "sertifikasi",
    fields: [
      "nama","nama_sertifikasi","jenis","no_sertifikat","lembaga_penerbit",
      "bidang_studi","tgl_terbit","tgl_kadaluarsa","thn_lulus_serdik","link_dokumen"
    ]
  },
  "Data Keluarga": {
    key: "keluarga",
    fields: [
      "nama","hubungan","nama_anggota","tempat_lahir","tanggal_lahir","pekerjaan","keterangan"
    ]
  },
  "Data Assessment": {
    key: "assessment",
    fields: [
      "nama","jenis_assessment","hasil_tipe","skor","kategori",
      "tanggal","lembaga_platform","keterangan"
    ]
  },
  "Data Dokumen": {
    key: "dokumen",
    fields: [
      "nama","nik","npwp","bpjs_kes","bpjs_tk",
      "rekening","bank","no_hp","email","alamat","updated_at"
    ]
  },
  "Data Cuti": {
    key: "cuti",
    fields: [
      "id_cuti","nama","unit","jenis_cuti","tanggal_mulai","tanggal_selesai",
      "durasi_hari","pengganti_inval","keterangan","status_persetujuan","created_at"
    ]
  },
  "Data Sanksi": {
    key: "sanksi",
    fields: [
      "id_sanksi","nama","unit","jenis_sanksi","tanggal","no_surat",
      "pelanggaran","tindak_lanjut","status_sanksi","link_dokumen","created_at"
    ]
  }
};

function setupCredentials() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty("ADMIN_PIN")) {
    props.setProperty("ADMIN_PIN", "098765");
  }
  if (!props.getProperty("API_KEY")) {
    props.setProperty("API_KEY", "d5837bd7-c4c1-455c-8d40-9eca36ce782c");
  }
  Logger.log("=== KREDENSIAL HRIS YAYASAN AR-RAHMAH ===");
  Logger.log("ADMIN_PIN : " + props.getProperty("ADMIN_PIN"));
  Logger.log("API_KEY   : " + props.getProperty("API_KEY"));
}

function changePin(newPin) {
  if (!newPin || String(newPin).length < 4) return;
  PropertiesService.getScriptProperties().setProperty("ADMIN_PIN", String(newPin));
}

function validateApiKey(e) {
  const stored = PropertiesService.getScriptProperties().getProperty("API_KEY");
  if (!stored) return true;
  const provided = e?.parameter?.key || "";
  return provided === stored;
}

function checkLockout(lockKey) {
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty(lockKey);
  if (!raw) return { locked: false, attempts: 0 };
  const data = JSON.parse(raw);
  const now = Date.now();
  if (data.lockedUntil && now < data.lockedUntil) {
    return { locked: true, remainingMs: data.lockedUntil - now };
  }
  if (data.lockedUntil && now >= data.lockedUntil) {
    props.deleteProperty(lockKey);
    return { locked: false, attempts: 0 };
  }
  return { locked: false, attempts: data.attempts || 0 };
}

function registerFailedAttempt(lockKey, maxAttempts, lockoutMs) {
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty(lockKey);
  const data = raw ? JSON.parse(raw) : { attempts: 0 };
  data.attempts = (data.attempts || 0) + 1;
  if (data.attempts >= maxAttempts) {
    data.lockedUntil = Date.now() + lockoutMs;
    data.attempts = 0;
  }
  props.setProperty(lockKey, JSON.stringify(data));
}

function clearAttempts(lockKey) {
  PropertiesService.getScriptProperties().deleteProperty(lockKey);
}

function sanitizeCell(val) {
  if (val === null || val === undefined) return "";
  let s = String(val);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
function sanitizeRow(arr) { return arr.map(sanitizeCell); }

function calcUsiaGroup(birthDateStr) {
  if (!birthDateStr) return { usia: "", kelompok_usia: "" };
  try {
    const bd = new Date(birthDateStr);
    if (isNaN(bd.getTime())) return { usia: "", kelompok_usia: "" };
    const today = new Date();
    let age = today.getFullYear() - bd.getFullYear();
    const m = today.getMonth() - bd.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < bd.getDate())) age--;
    
    let grp = ">55 Tahun";
    if (age < 25) grp = "<25 Tahun";
    else if (age <= 35) grp = "25-35 Tahun";
    else if (age <= 45) grp = "36-45 Tahun";
    else if (age <= 55) grp = "46-55 Tahun";
    
    return { usia: String(age), kelompok_usia: grp };
  } catch(e) {
    return { usia: "", kelompok_usia: "" };
  }
}

function doGet(e) {
  try {
    const action = e?.parameter?.action || "";

    if (action === "getNames") {
      const ss    = getSpreadsheet();
      const rows  = readSheet(ss, "Master Pegawai", SHEET_CONFIG["Master Pegawai"].fields);
      const names = rows
        .filter(p => p.status_pegawai !== "Resign" && p.nama)
        .map(p => p.nama)
        .sort();
      return jsonResponse({ status: "ok", names: names });
    }

    if (action === "getMyRecord") {
      const nama = (e?.parameter?.nama || "").trim();
      const niy  = (e?.parameter?.niy  || "").trim();
      if (!nama || !niy) return jsonResponse({ status: "error", message: "Nama dan NIY wajib diisi" });

      const lockKey = "lock_myrecord_" + nama.toLowerCase();
      const lock = checkLockout(lockKey);
      if (lock.locked) {
        return jsonResponse({ status: "error", message: "Terlalu banyak percobaan. Coba lagi nanti." });
      }

      const ss  = getSpreadsheet();
      const peg = readSheet(ss, "Master Pegawai", SHEET_CONFIG["Master Pegawai"].fields)
        .find(p => p.nama && p.nama.trim().toLowerCase() === nama.toLowerCase());
      if (!peg || String(peg.niy).trim().toLowerCase() !== niy.toLowerCase()) {
        registerFailedAttempt(lockKey, 5, 5 * 60 * 1000);
        return jsonResponse({ status: "error", message: "NIY tidak sesuai dengan nama yang dipilih" });
      }
      clearAttempts(lockKey);

      const matchNama = d => d.nama && d.nama.trim().toLowerCase() === nama.toLowerCase();
      const pendidikan  = readSheet(ss, "Riwayat Pendidikan", SHEET_CONFIG["Riwayat Pendidikan"].fields).filter(matchNama);
      const keluarga    = readSheet(ss, "Data Keluarga", SHEET_CONFIG["Data Keluarga"].fields).filter(matchNama);
      const sertifikasi = readSheet(ss, "Sertifikasi & Pelatihan", SHEET_CONFIG["Sertifikasi & Pelatihan"].fields).filter(matchNama);
      const assessment  = readSheet(ss, "Data Assessment", SHEET_CONFIG["Data Assessment"].fields).filter(matchNama);
      const dokumen     = readSheet(ss, "Data Dokumen", SHEET_CONFIG["Data Dokumen"].fields).find(matchNama) || null;

      return jsonResponse({ status: "ok", data: { pegawai: peg, pendidikan, keluarga, sertifikasi, assessment, dokumen } });
    }

    if (!validateApiKey(e)) {
      return jsonResponse({ status: "error", message: "API key tidak valid" });
    }

    const ss   = getSpreadsheet();
    const data = {};
    for (const [sheetName, config] of Object.entries(SHEET_CONFIG)) {
      data[config.key] = readSheet(ss, sheetName, config.fields);
    }
    enrichPegawai(data);
    data.generated_at = new Date().toISOString();
    return jsonResponse({ status: "ok", data: data });

  } catch (err) {
    return jsonResponse({ status: "error", message: err.message });
  }
}

function doPost(e) {
  try {
    const body   = JSON.parse(e.postData.contents);
    const action = body.action;

    if (action === "verifyPin") {
      const lockKey = "lock_pin_admin";
      const lock = checkLockout(lockKey);
      if (lock.locked) {
        const mins = Math.ceil(lock.remainingMs / 60000);
        return jsonResponse({ status: "error", message: "Terlalu banyak percobaan PIN salah. Coba lagi dalam " + mins + " menit." });
      }
      const pin    = String(body.pin || "");
      const stored = PropertiesService.getScriptProperties().getProperty("ADMIN_PIN") || "098765";
      if (pin === stored) {
        clearAttempts(lockKey);
        return jsonResponse({ status: "ok", message: "PIN valid" });
      }
      registerFailedAttempt(lockKey, 5, 5 * 60 * 1000);
      return jsonResponse({ status: "error", message: "PIN salah" });
    }

    if (action === "submitPending" || action === "submitForm") {
      return handleFormSubmission(body.data);
    }

    if (action === "addEmployee") {
      return handleAddEmployee(body.data);
    }

    if (action === "updateStatus") {
      return handleUpdateStatus(body.data);
    }

    if (action === "addJabatan") {
      return handleAddJabatan(body.data);
    }

    if (action === "recordCuti" || action === "addCuti") {
      return handleRecordCuti(body.data);
    }

    if (action === "recordSanksi") {
      return handleRecordSanksi(body.data);
    }

    if (action === "recordSkKegiatan") {
      return handleRecordSkKegiatan(body.data);
    }

    if (action === "uploadFile") {
      return handleUploadFile(body);
    }

    return jsonResponse({ status: "error", message: "Action tidak dikenali: " + action });

  } catch (err) {
    return jsonResponse({ status: "error", message: err.message });
  }
}

function readSheet(ss, sheetName, fields) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const maxCol = sheet.getMaxColumns();
  if (maxCol < fields.length) {
    sheet.insertColumnsAfter(maxCol, fields.length - maxCol);
  }

  const lastCol = fields.length;
  const rows    = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();

  return rows
    .filter(row => row.some(cell => cell !== "" && cell !== null))
    .map(row => {
      const obj = {};
      fields.forEach((field, i) => {
        let val = row[i];
        if (val instanceof Date) {
          val = Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd");
        }
        obj[field] = val !== "" && val !== null ? String(val) : "";
      });
      return obj;
    });
}

function enrichPegawai(data) {
  const pegawai      = data.pegawai      || [];
  const jabatan      = data.jabatan      || [];
  const kepegawaian  = data.kepegawaian  || [];

  pegawai.forEach(p => {
    const jabAktif = jabatan.find(j => j.nama && j.nama.trim().toLowerCase() === p.nama.trim().toLowerCase() && j.status_data === "Aktif");
    if (jabAktif) {
      p.jabatan_aktif = jabAktif.nama_jabatan || "";
      p.rincian_tugas = jabAktif.rincian_tugas || "";
      p.unit_jabatan  = jabAktif.unit_tugas || p.unit || "";
    } else {
      p.jabatan_aktif = "";
      p.rincian_tugas = "";
      p.unit_jabatan  = p.unit || "";
    }

    const kepAktif = kepegawaian.find(k => k.nama && k.nama.trim().toLowerCase() === p.nama.trim().toLowerCase() && k.status_data === "Aktif");
    if (kepAktif) {
      p.durasi_pengabdian    = kepAktif.durasi || "";
      p.kelompok_masa_kerja  = kepAktif.kelompok_masa_kerja || "";
    } else {
      const kepAll = kepegawaian.filter(k => k.nama && k.nama.trim().toLowerCase() === p.nama.trim().toLowerCase());
      const last   = kepAll[kepAll.length - 1];
      p.durasi_pengabdian   = last ? last.durasi || "" : "";
      p.kelompok_masa_kerja = last ? last.kelompok_masa_kerja || "" : "";
    }

    // Fallback otomatis jika riwayat kepegawaian belum diinput tapi tahun_masuk ada
    if (!p.kelompok_masa_kerja && p.tahun_masuk) {
      const thn = parseInt(p.tahun_masuk);
      if (!isNaN(thn) && thn > 1970) {
        const diff = Math.max(0, new Date().getFullYear() - thn);
        p.durasi_pengabdian = diff + " Tahun";
        if (diff < 1) p.kelompok_masa_kerja = "<1 Tahun";
        else if (diff <= 3) p.kelompok_masa_kerja = "1-3 Tahun";
        else if (diff <= 7) p.kelompok_masa_kerja = "4-7 Tahun";
        else if (diff <= 15) p.kelompok_masa_kerja = "8-15 Tahun";
        else p.kelompok_masa_kerja = ">15 Tahun";
      }
    }
  });
}

/** Form Submission Handler v3.1 — mendukung Sosial Media & Kepegawaian lengkap */
function handleFormSubmission(d) {
  if (!d || !d.nama) {
    return jsonResponse({ status: "error", message: "Data tidak valid: nama kosong" });
  }

  const ss  = getSpreadsheet();
  const log = [];

  try {
    const pegSheet = ss.getSheetByName("Master Pegawai");
    if (pegSheet) {
      const pegData = pegSheet.getDataRange().getValues();
      let rowFound  = -1;
      for (let i = 1; i < pegData.length; i++) {
        if (String(pegData[i][1]).trim().toLowerCase() === String(d.nama).trim().toLowerCase()) {
          rowFound = i + 1;
          break;
        }
      }

      const uG = calcUsiaGroup(d.tanggal_lahir);

      if (rowFound > 0) {
        // Update baris yang sudah ada (termasuk unit, sosmed, kepegawaian, golongan, dll)
        const updates = [
          [3,  d.unit],
          [4,  d.tempat_lahir],
          [5,  d.tanggal_lahir],
          [6,  uG.usia],
          [7,  uG.kelompok_usia],
          [9,  d.jenis_kelamin],
          [10, d.golongan_darah],
          [11, d.status_pernikahan],
          [12, d.akun_youtube],
          [13, d.akun_facebook],
          [14, d.akun_instagram],
          [15, d.akun_tiktok],
          [16, d.akun_threads],
          [17, d.pilar_sdm],
          [18, d.tahun_masuk],
          [19, d.status_kepegawaian],
          [20, d.golongan],
          [21, d.tmt_golongan]
        ];
        updates.forEach(([col, val]) => {
          if (val !== undefined && val !== null) pegSheet.getRange(rowFound, col).setValue(sanitizeCell(val));
        });
        log.push("Master Pegawai: biodata, sosmed & kepegawaian diperbarui");
      } else {
        // Append pegawai baru
        const nextNiy = d.niy || ("ARR-" + String(pegData.length).padStart(3, "0"));
        const newRow = [
          nextNiy, d.nama, d.unit || "SDIT", d.tempat_lahir || "", d.tanggal_lahir || "",
          uG.usia, uG.kelompok_usia, "Aktif", d.jenis_kelamin || "Perempuan",
          d.golongan_darah || "-", d.status_pernikahan || "Belum Menikah",
          d.akun_youtube || "", d.akun_facebook || "", d.akun_instagram || "", d.akun_tiktok || "", d.akun_threads || "",
          d.pilar_sdm || "Tenaga Pendidik", d.tahun_masuk || new Date().getFullYear().toString(),
          d.status_kepegawaian || "PTY", d.golongan || "", d.tmt_golongan || ""
        ];
        pegSheet.appendRow(sanitizeRow(newRow));
        log.push("Master Pegawai: pegawai baru ditambahkan (" + nextNiy + ")");
      }
    }

    // Riwayat Pendidikan
    if (Array.isArray(d.pendidikan) && d.pendidikan.length) {
      const sheet = ss.getSheetByName("Riwayat Pendidikan");
      if (sheet) {
        clearRowsByName(sheet, d.nama);
        d.pendidikan.forEach(p => {
          sheet.appendRow(sanitizeRow([d.nama, p.jenjang||"", p.institusi||"", p.jurusan||"", p.thn_masuk||"", p.thn_lulus||"", p.gelar||"", p.keterangan||""]));
        });
        log.push("Riwayat Pendidikan: " + d.pendidikan.length + " baris");
      }
    }

    // Data Keluarga
    if (Array.isArray(d.keluarga) && d.keluarga.length) {
      const sheet = ss.getSheetByName("Data Keluarga");
      if (sheet) {
        clearRowsByName(sheet, d.nama);
        d.keluarga.forEach(k => {
          sheet.appendRow(sanitizeRow([d.nama, k.hubungan||"", k.nama_anggota||"", k.tempat_lahir||"", k.tanggal_lahir||"", k.pekerjaan||"", k.keterangan||""]));
        });
        log.push("Data Keluarga: " + d.keluarga.length + " baris");
      }
    }

    // Sertifikasi
    if (Array.isArray(d.sertifikasi) && d.sertifikasi.length) {
      const sheet = ss.getSheetByName("Sertifikasi & Pelatihan");
      if (sheet) {
        clearRowsByName(sheet, d.nama);
        d.sertifikasi.forEach(s => {
          sheet.appendRow(sanitizeRow([d.nama, s.nama||"", s.jenis||"", s.nomor||"", s.lembaga||"", s.bidang||"", s.tgl_terbit||"", s.tgl_exp||"", s.thn_serdik||"", s.link_dokumen||""]));
        });
        log.push("Sertifikasi: " + d.sertifikasi.length + " baris");
      }
    }

    // Assessment
    if (d.assessment && Object.keys(d.assessment).length) {
      const sheet = ss.getSheetByName("Data Assessment");
      if (sheet) {
        clearRowsByName(sheet, d.nama);
        const aMap = {
          talent_mapping: "Talent Mapping",
          tes_iq:         "Tes IQ / Kognitif",
          minat_bakat:    "Minat & Bakat",
          kepribadian:    "MBTI/DISC/Enneagram",
          psikotes:       "Psikotes",
          pkg_skp:        "PKG / SKP"
        };
        Object.entries(d.assessment).forEach(([key, val]) => {
          if (!Object.values(val||{}).some(v=>v)) return;
          sheet.appendRow(sanitizeRow([
            d.nama,
            aMap[key] || key,
            val.hasil || val.tipe || val.minat || val.skor || val.nilai || "",
            val.skor || val.nilai || "",
            val.kategori || val.predikat || val.rekomendasi || val.kekuatan || val.bakat || "",
            val.tgl || val.tahun || "",
            val.lembaga || val.platform || val.alat || val.periode || "",
            JSON.stringify(val)
          ]));
        });
        log.push("Data Assessment: ditambahkan");
      }
    }

    // Data Dokumen
    const hasDokumen = d.nik || d.npwp || d.bpjs_kes || d.bpjs_tk || d.rekening || d.no_hp || d.email || d.alamat;
    if (hasDokumen) {
      let dokSheet = ss.getSheetByName("Data Dokumen");
      if (!dokSheet) {
        dokSheet = ss.insertSheet("Data Dokumen");
        dokSheet.appendRow(["Nama","NIK","NPWP","BPJS Kesehatan","BPJS Ketenagakerjaan","No Rekening","Bank","No HP","Email","Alamat","Updated At"]);
        dokSheet.getRange(1,1,1,11).setBackground("#0F172A").setFontColor("white").setFontWeight("bold");
      }
      const dokData = dokSheet.getDataRange().getValues();
      let dokRowFound = -1;
      for (let i = 1; i < dokData.length; i++) {
        if (String(dokData[i][0]).trim().toLowerCase() === String(d.nama).trim().toLowerCase()) { dokRowFound = i+1; break; }
      }
      const dokRow = sanitizeRow([
        d.nama, d.nik||"", d.npwp||"", d.bpjs_kes||"", d.bpjs_tk||"",
        d.rekening||"", d.bank||"", d.no_hp||"", d.email||"", d.alamat||"",
        new Date().toISOString()
      ]);
      if (dokRowFound > 0) {
        dokSheet.getRange(dokRowFound, 1, 1, dokRow.length).setValues([dokRow]);
      } else {
        dokSheet.appendRow(dokRow);
      }
      log.push("Data Dokumen: disimpan");
    }

    return jsonResponse({ status: "ok", message: "Data berhasil disimpan", log: log });

  } catch(err) {
    return jsonResponse({ status: "error", message: err.message, log: log });
  }
}

function handleAddEmployee(d) {
  if (!d || !d.nama) return jsonResponse({ status: "error", message: "Nama pegawai wajib diisi" });
  const ss = getSpreadsheet();
  const pegSheet = ss.getSheetByName("Master Pegawai");
  if (!pegSheet) return jsonResponse({ status: "error", message: "Sheet Master Pegawai tidak ditemukan. Harap jalankan setupDatabase() terlebih dahulu." });
  const data = pegSheet.getDataRange().getValues();
  
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][1]).trim().toLowerCase() === String(d.nama).trim().toLowerCase()) {
      return jsonResponse({ status: "error", message: "Pegawai dengan nama tersebut sudah ada" });
    }
  }

  const niy = d.niy || ("ARR-" + String(data.length).padStart(3, "0"));
  const uG = calcUsiaGroup(d.tanggal_lahir);
  const row = [
    niy, d.nama, d.unit || "SDIT", d.tempat_lahir || "", d.tanggal_lahir || "",
    uG.usia, uG.kelompok_usia, d.status_pegawai || "Aktif", d.jenis_kelamin || "Laki-laki",
    d.golongan_darah || "O", d.status_pernikahan || "Belum Menikah",
    d.akun_youtube || "", d.akun_facebook || "", d.akun_instagram || "", d.akun_tiktok || "", d.akun_threads || "",
    d.pilar_sdm || "Tenaga Pendidik", d.tahun_masuk || new Date().getFullYear().toString(),
    d.status_kepegawaian || "PTY", d.golongan || "", d.tmt_golongan || ""
  ];

  pegSheet.appendRow(sanitizeRow(row));

  if (d.jabatan) {
    const jabSheet = ss.getSheetByName("Riwayat Jabatan");
    if (jabSheet) {
      jabSheet.appendRow(sanitizeRow([
        "JB-" + Utilities.getUuid().slice(0,6), d.nama, d.jabatan, d.rincian_tugas || "", d.unit || "SDIT", "Aktif"
      ]));
    }
  }

  return jsonResponse({ status: "ok", message: "Pegawai baru berhasil ditambahkan", niy: niy });
}

function handleUpdateStatus(d) {
  if (!d || !d.nama || !d.status_pegawai) {
    return jsonResponse({ status: "error", message: "Nama dan Status Pegawai wajib diisi" });
  }

  const ss = getSpreadsheet();
  const pegSheet = ss.getSheetByName("Master Pegawai");
  if (!pegSheet) return jsonResponse({ status: "error", message: "Sheet Master Pegawai tidak ditemukan." });
  const data = pegSheet.getDataRange().getValues();
  let rowFound = -1;

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][1]).trim().toLowerCase() === String(d.nama).trim().toLowerCase()) {
      rowFound = i + 1;
      break;
    }
  }

  if (rowFound === -1) return jsonResponse({ status: "error", message: "Pegawai tidak ditemukan" });

  pegSheet.getRange(rowFound, 8).setValue(sanitizeCell(d.status_pegawai));

  const kepSheet = ss.getSheetByName("Riwayat Kepegawaian");
  if (kepSheet) {
    const tglNow = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    kepSheet.appendRow(sanitizeRow([
      d.nama, d.status_kepegawaian || "Perubahan Status", tglNow, d.status_pegawai === "Aktif" ? "" : tglNow,
      d.status_pegawai === "Aktif" ? "Aktif" : "Tidak Aktif", d.keterangan || ("Status diubah ke " + d.status_pegawai), "-"
    ]));
  }

  return jsonResponse({ status: "ok", message: "Status pegawai berhasil diperbarui ke: " + d.status_pegawai });
}

function handleAddJabatan(d) {
  if (!d || !d.nama || !d.nama_jabatan) {
    return jsonResponse({ status: "error", message: "Nama dan Nama Jabatan wajib diisi" });
  }

  const ss = getSpreadsheet();
  const jabSheet = ss.getSheetByName("Riwayat Jabatan");
  if (!jabSheet) return jsonResponse({ status: "error", message: "Sheet Riwayat Jabatan tidak ditemukan" });

  const rows = jabSheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][1]).trim().toLowerCase() === String(d.nama).trim().toLowerCase() && rows[i][5] === "Aktif") {
      jabSheet.getRange(i + 1, 6).setValue("Tidak Aktif");
    }
  }

  const idJab = "JB-" + Utilities.getUuid().slice(0, 6);
  jabSheet.appendRow(sanitizeRow([
    idJab, d.nama, d.nama_jabatan, d.rincian_tugas || "", d.unit_tugas || "Divisi Yayasan", "Aktif"
  ]));

  return jsonResponse({ status: "ok", message: "Jabatan baru berhasil ditambahkan untuk " + d.nama });
}

function handleRecordCuti(d) {
  if (!d || !d.nama || !d.jenis_cuti || !d.tanggal_mulai || !d.tanggal_selesai) {
    return jsonResponse({ status: "error", message: "Nama, Jenis Cuti, Tanggal Mulai, dan Tanggal Selesai wajib diisi." });
  }

  const ss = getSpreadsheet();
  let cutiSheet = ss.getSheetByName("Data Cuti");
  if (!cutiSheet) {
    cutiSheet = ss.insertSheet("Data Cuti");
    cutiSheet.appendRow(["ID Cuti", "Nama Pegawai", "Unit", "Jenis Cuti", "Tanggal Mulai", "Tanggal Selesai", "Durasi (Hari)", "Pengganti (Inval)", "Keterangan", "Status Persetujuan", "Created At"]);
    const range = cutiSheet.getRange(1, 1, 1, 11);
    range.setBackground("#0F172A").setFontColor("#FFFFFF").setFontWeight("bold").setFontSize(10);
    cutiSheet.setFrozenRows(1);
  }

  const tglMulai = new Date(d.tanggal_mulai);
  const tglSelesai = new Date(d.tanggal_selesai);
  let durasiHari = parseInt(d.durasi_hari) || 0;
  if (!durasiHari && !isNaN(tglMulai.getTime()) && !isNaN(tglSelesai.getTime())) {
    durasiHari = Math.max(1, Math.round((tglSelesai - tglMulai) / (1000 * 60 * 60 * 24)) + 1);
  }

  const idCuti = "CUTI-" + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd") + "-" + Utilities.getUuid().slice(0, 4).toUpperCase();
  const createdAt = new Date().toISOString();

  cutiSheet.appendRow(sanitizeRow([
    idCuti,
    d.nama,
    d.unit || "",
    d.jenis_cuti,
    d.tanggal_mulai,
    d.tanggal_selesai,
    String(durasiHari),
    d.pengganti_inval || "-",
    d.keterangan || "-",
    d.status_persetujuan || "Disetujui",
    createdAt
  ]));

  // Jika cuti berlangsung saat ini, otomatis update status di Master Pegawai
  const todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
  if (d.tanggal_mulai <= todayStr && d.tanggal_selesai >= todayStr) {
    const pegSheet = ss.getSheetByName("Master Pegawai");
    if (pegSheet) {
      const data = pegSheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][1]).trim().toLowerCase() === String(d.nama).trim().toLowerCase()) {
          pegSheet.getRange(i + 1, 8).setValue("Cuti");
          break;
        }
      }
    }
  }

  return jsonResponse({ status: "ok", message: "Data cuti berhasil dicatat dengan ID: " + idCuti, id_cuti: idCuti });
}

function handleRecordSanksi(d) {
  if (!d || !d.nama || !d.jenis_sanksi || !d.tanggal) {
    return jsonResponse({ status: "error", message: "Nama, Jenis Sanksi, dan Tanggal wajib diisi." });
  }

  const ss = getSpreadsheet();
  let sanksiSheet = ss.getSheetByName("Data Sanksi");
  if (!sanksiSheet) {
    sanksiSheet = ss.insertSheet("Data Sanksi");
    sanksiSheet.appendRow(["ID Sanksi", "Nama Pegawai", "Unit", "Jenis Sanksi", "Tanggal", "No. Surat", "Pelanggaran / Uraian", "Tindak Lanjut", "Status Sanksi", "Link Dokumen", "Created At"]);
    const range = sanksiSheet.getRange(1, 1, 1, 11);
    range.setBackground("#072B49").setFontColor("#FFFFFF").setFontWeight("bold").setFontSize(10);
    sanksiSheet.setFrozenRows(1);
  }

  const idSanksi = "SKS-" + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd") + "-" + Utilities.getUuid().slice(0, 4).toUpperCase();
  const createdAt = new Date().toISOString();

  sanksiSheet.appendRow(sanitizeRow([
    idSanksi,
    d.nama,
    d.unit || "",
    d.jenis_sanksi,
    d.tanggal,
    d.no_surat || "-",
    d.pelanggaran || "-",
    d.tindak_lanjut || "-",
    d.status_sanksi || "Aktif",
    d.link_dokumen || "",
    createdAt
  ]));

  // Jika sanksi adalah Pecat, otomatis ubah status pegawai menjadi Dipecat
  if (d.jenis_sanksi === "Pecat") {
    const pegSheet = ss.getSheetByName("Master Pegawai");
    if (pegSheet) {
      const data = pegSheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][1]).trim().toLowerCase() === String(d.nama).trim().toLowerCase()) {
          pegSheet.getRange(i + 1, 8).setValue("Dipecat");
          break;
        }
      }
    }
    const kepSheet = ss.getSheetByName("Riwayat Kepegawaian");
    if (kepSheet) {
      kepSheet.appendRow(sanitizeRow([
        d.nama, "Pemberhentian (Pecat)", d.tanggal, d.tanggal, "Tidak Aktif", d.no_surat || d.pelanggaran || "Dipecat", "-"
      ]));
    }
  }

  return jsonResponse({ status: "ok", message: "Catatan sanksi berhasil disimpan dengan ID: " + idSanksi, id_sanksi: idSanksi });
}

function handleRecordSkKegiatan(d) {
  if (!d || !d.nama || !d.kegiatan || !d.peran) {
    return jsonResponse({ status: "error", message: "Nama, Kegiatan, dan Peran wajib diisi." });
  }

  const ss = getSpreadsheet();
  let panSheet = ss.getSheetByName("Riwayat Kepanitiaan");
  if (!panSheet) {
    panSheet = ss.insertSheet("Riwayat Kepanitiaan");
    panSheet.appendRow(["Nama Pegawai", "Nama Kegiatan", "Peran / Jabatan", "Tahun", "Tingkat", "No SK", "Tanggal SK", "Link Dokumen SK", "Keterangan"]);
    const range = panSheet.getRange(1, 1, 1, 9);
    range.setBackground("#072B49").setFontColor("#FFFFFF").setFontWeight("bold").setFontSize(10);
    panSheet.setFrozenRows(1);
  }

  panSheet.appendRow(sanitizeRow([
    d.nama,
    d.kegiatan,
    d.peran,
    d.tahun || new Date().getFullYear().toString(),
    d.tingkat || "Divisi Yayasan",
    d.no_sk || "-",
    d.tanggal_sk || "",
    d.link_dokumen || "",
    d.keterangan || ""
  ]));

  return jsonResponse({ status: "ok", message: "Data SK Kegiatan berhasil disimpan untuk " + d.nama });
}

function handleUploadFile(body) {
  if (!body.base64 || !body.fileName) {
    return jsonResponse({ status: "error", message: "File base64 dan nama file wajib disertakan" });
  }

  try {
    let folder;
    if (HRD_DRIVE_FOLDER_ID && HRD_DRIVE_FOLDER_ID.trim() !== "") {
      folder = DriveApp.getFolderById(HRD_DRIVE_FOLDER_ID);
    } else {
      const folders = DriveApp.getFoldersByName("Arsip SDM Yayasan Ar-Rahmah");
      if (folders.hasNext()) {
        folder = folders.next();
      } else {
        folder = DriveApp.createFolder("Arsip SDM Yayasan Ar-Rahmah");
      }
    }

    const data = Utilities.base64Decode(body.base64.split(",")[1] || body.base64);
    const blob = Utilities.newBlob(data, body.mimeType || "application/pdf", body.fileName);
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    return jsonResponse({ status: "ok", url: file.getUrl(), fileId: file.getId() });
  } catch (err) {
    return jsonResponse({ status: "error", message: "Gagal mengunggah file: " + err.message });
  }
}

function clearRowsByName(sheet, nama) {
  const data = sheet.getDataRange().getValues();
  for (let i = data.length - 1; i >= 1; i--) {
    if (String(data[i][0]).trim().toLowerCase() === String(nama).trim().toLowerCase()) {
      sheet.deleteRow(i + 1);
    }
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Jalankan fungsi ini SATU KALI dari Google Apps Script editor (pilih setupDatabase lalu klik Run)
 * untuk membuat seluruh Sheet database beserta header tabel dan format rapi secara otomatis.
 */
function setupDatabase() {
  const ss = getSpreadsheet();
  
  const tables = [
    {
      name: "Master Pegawai",
      headers: [
        "NIY", "Nama Lengkap", "Unit Tugas", "Tempat Lahir", "Tanggal Lahir",
        "Usia", "Kelompok Usia", "Status Pegawai", "Jenis Kelamin",
        "Golongan Darah", "Status Pernikahan",
        "Akun YouTube", "Akun Facebook", "Akun Instagram", "Akun TikTok", "Akun Threads",
        "Pilar SDM", "Tahun Masuk", "Status Kepegawaian", "Golongan", "TMT Golongan"
      ]
    },
    {
      name: "Riwayat Kepegawaian",
      headers: ["Nama Pegawai", "Status Kepegawaian", "Tanggal Mulai", "Tanggal Selesai", "Status Data", "Durasi / Keterangan", "Kelompok Masa Kerja"]
    },
    {
      name: "Riwayat Jabatan",
      headers: ["ID Jabatan", "Nama Pegawai", "Nama Jabatan", "Rincian Tugas / SK", "Unit Tugas", "Status Data"]
    },
    {
      name: "Riwayat Kepanitiaan",
      headers: ["Nama Pegawai", "Nama Kegiatan", "Peran / Jabatan", "Tahun", "Tingkat", "No SK", "Tanggal SK", "Link Dokumen SK", "Keterangan"]
    },
    {
      name: "Riwayat Pendidikan",
      headers: ["Nama Pegawai", "Jenjang", "Institusi", "Jurusan / Prodi", "Thn Masuk", "Thn Lulus", "Gelar", "Keterangan"]
    },
    {
      name: "Sertifikasi & Pelatihan",
      headers: ["Nama Pegawai", "Nama Sertifikasi", "Jenis", "No Sertifikat", "Lembaga Penerbit", "Bidang Studi", "Tgl Terbit", "Tgl Kadaluarsa", "Thn Lulus Serdik", "Link Dokumen"]
    },
    {
      name: "Data Keluarga",
      headers: ["Nama Pegawai", "Hubungan", "Nama Anggota", "Tempat Lahir", "Tanggal Lahir", "Pekerjaan", "Keterangan"]
    },
    {
      name: "Data Assessment",
      headers: ["Nama Pegawai", "Jenis Assessment", "Hasil / Tipe", "Skor / Nilai", "Kategori / Predikat", "Tanggal / Tahun", "Lembaga / Platform", "Detail JSON"]
    },
    {
      name: "Data Dokumen",
      headers: ["Nama Pegawai", "NIK", "NPWP", "BPJS Kesehatan", "BPJS Ketenagakerjaan", "No Rekening", "Bank", "No HP", "Email", "Alamat", "Updated At"]
    },
    {
      name: "Data Cuti",
      headers: ["ID Cuti", "Nama Pegawai", "Unit", "Jenis Cuti", "Tanggal Mulai", "Tanggal Selesai", "Durasi (Hari)", "Pengganti (Inval)", "Keterangan", "Status Persetujuan", "Created At"]
    },
    {
      name: "Data Sanksi",
      headers: ["ID Sanksi", "Nama Pegawai", "Unit", "Jenis Sanksi", "Tanggal", "No. Surat", "Pelanggaran / Uraian", "Tindak Lanjut", "Status Sanksi", "Link Dokumen", "Created At"]
    }
  ];

  tables.forEach(t => {
    let sheet = ss.getSheetByName(t.name);
    if (!sheet) {
      sheet = ss.insertSheet(t.name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(t.headers);
    } else {
      sheet.getRange(1, 1, 1, t.headers.length).setValues([t.headers]);
    }
    // Styling Header
    const range = sheet.getRange(1, 1, 1, t.headers.length);
    range.setBackground("#0F172A")
         .setFontColor("#FFFFFF")
         .setFontWeight("bold")
         .setFontFamily("Arial")
         .setFontSize(10);
    sheet.setFrozenRows(1);
  });

  setupCredentials();
  Logger.log("✅ Seluruh sheet database HRIS Yayasan Ar-Rahmah berhasil dibuat & disiapkan!");
}
