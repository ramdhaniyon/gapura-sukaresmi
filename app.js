/* ==========================================================================
 * GAPURA SUKARESMI — PWA Frontend SPA (v1.2 — Sinkron Stitch v1.1 & PRD v1.2)
 * Kecamatan Sukaresmi, Kabupaten Garut
 * Arsitektur: GAS REST API (POST text/plain) + Offline Preview Mode
 * ========================================================================== */
(function () {
  'use strict';

  var CFG = window.CONFIG || {};
  var GAS_URL = String(CFG.GAS_URL || '').trim();
  var IS_DEMO = !GAS_URL || GAS_URL.indexOf('https://script.google.com/') !== 0;

  var TESTIMONI = [
    { nama: 'Euis Kartika', desa: 'Desa Sukaresmi', teks: 'Syarat SKTM sangat jelas di video dan PDF. Tidak perlu bolak-balik ke kecamatan, cukup pantau dari HP sampai surat terbit!' },
    { nama: 'Asep Saepudin', desa: 'Desa Mekarjaya', teks: 'Pengajuan rekomendasi IUMK cepat sekali, dapat kabar otomatis lewat WhatsApp dan PDF resminya bisa langsung dicek QR-nya.' },
    { nama: 'Neng Siti Maryam', desa: 'Desa Padamukti', teks: 'Tampilannya sederhana dan ramah di ponsel. Orang tua saya juga mudah mengikuti tahapan roadmap sampai berkas selesai.' },
    { nama: 'Dadan Ramdani', desa: 'Desa Cintadamai', teks: 'Fitur verifikasi hash PDF membuat pihak bank langsung percaya dengan keaslian surat keterangan usaha dari kecamatan.' },
    { nama: 'Tatang Suryana', desa: 'Desa Sukajaya', teks: 'Pelayanan makin transparan, setiap perpindahan tahap dari loket sampai tanda tangan Camat selalu tercatat waktunya.' },
    { nama: 'Wiwik Hartini', desa: 'Desa Sukamulya', teks: 'Formulir persyaratan bisa langsung diunduh sebelum daftar. Proses di loket jadi jauh lebih singkat dan tertib.' }
  ];

  var STATE = {
    route: 'home',
    param: null,
    katFilter: 'Semua',
    searchSvc: '',
    testiIdx: 0,
    loketTab: 'SEMUA',
    loketLyn: '',
    loketQ: '',
    dashPeriode: '30 Hari',
    adminTab: 'layanan',
    pejabatSub: 'pejabat',
    auditQ: '',
    katalog: null,
    user: null,
    token: '',
    bootBadge: { baru: 0, revisi: 0, siapSurat: 0, menungguTtd: 0 },
    demo: null,
    installPrompt: null,
    deTiketId: null,
    deFormats: ['pdf'],
    deBlokRows: []
  };

  try {
    STATE.token = sessionStorage.getItem('gs_token') || '';
    var uRaw = sessionStorage.getItem('gs_user');
    if (uRaw) STATE.user = JSON.parse(uRaw);
  } catch (e) {}

  if (IS_DEMO && window.DEMO_SEED) {
    STATE.demo = JSON.parse(JSON.stringify(window.DEMO_SEED));
    STATE.demo.pengaturan = {
      NOTIF_WA_AKTIF: 'on',
      NOTIF_EMAIL_AKTIF: 'on',
      WA_TPL_STATUS: 'Halo {nama}, permohonan {layanan} (Tiket: {no_tiket}) berstatus: *{status}*. {catatan}\nCek detail: {link_lacak}',
      EMAIL_TPL_SUBJEK: '[GAPURA SUKARESMI] Update Tiket {no_tiket} — {status}'
    };
    STATE.katalog = { institusi: STATE.demo.institusi, layanan: STATE.demo.layanan };
  }

  // ─── Utilitas Aman ────────────────────────────────────────────────────────
  function esc(v) {
    return String(v === undefined || v === null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(id) { return document.getElementById(id); }
  function toast(msg, type) {
    var root = $('toastRoot');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'ok');
    el.innerHTML = ic(type === 'err' ? 'alert' : (type === 'info' ? 'bell' : 'checkCircle'), 'ic-sm') + '<span>' + esc(msg) + '</span>';
    root.appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 260); }, 3400);
  }
  function setProg(on) {
    var p = $('topProgress');
    if (!p) return;
    if (on) p.classList.add('on');
    else { p.style.width = '100%'; setTimeout(function () { p.classList.remove('on'); p.style.width = '0'; }, 180); }
  }
  function labelStatus(s) {
    var map = {
      BARU: 'Baru', VERIFIKASI_LOKET: 'Verifikasi', REVISI: 'Perlu Revisi',
      DITOLAK: 'Ditolak', DISETUJUI_LOKET: 'Disetujui / Siap Surat', PEMBUATAN_DOKUMEN: 'Pembuatan Surat',
      MENUNGGU_TTD: 'Menunggu TTD', SELESAI: 'Selesai / Terbit', TERBIT: 'Terbit (Sah)',
      DITARIK: 'Ditarik Kembali', DRAF: 'Draf', ANTRI: 'Antri', TERKIRIM: 'Terkirim', GAGAL: 'Gagal'
    };
    return map[s] || s || '-';
  }
  function badge(s, custom) {
    return '<span class="badge b-' + esc(s) + '">' + esc(custom || labelStatus(s)) + '</span>';
  }
  function maskName(n) {
    return String(n || '').split(/\s+/).map(function (w) { return w.length <= 1 ? w : w[0] + w.slice(1).replace(/./g, '*'); }).join(' ');
  }
  function maskNik(nik) {
    nik = String(nik || '');
    return nik.length >= 10 ? nik.slice(0, 6) + '******' + nik.slice(-4) : '••••';
  }
  function skelTable(n) {
    var rows = '';
    for (var i = 0; i < (n || 5); i++) {
      rows += '<div class="skel-row"><div class="skel skel-line"></div><div class="skel skel-line"></div><div class="skel skel-line"></div><div class="skel skel-line"></div><div class="skel skel-line"></div></div>';
    }
    return '<div class="table-wrap">' + rows + '</div>';
  }
  function exportCsvFile(filename, headers, rows) {
    var csvCell = function (v) {
      var s = String(v === undefined || v === null ? '' : v).replace(/"/g, '""');
      if (/^[=+\-@]/.test(s)) s = "'" + s;
      return '"' + s + '"';
    };
    var lines = [headers.map(csvCell).join(',')].concat(rows.map(function (r) { return r.map(csvCell).join(','); }));
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('CSV diunduh: ' + filename, 'ok');
  }

  // ─── Service Worker & PWA Install ─────────────────────────────────────────
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    STATE.installPrompt = e;
    var b = $('btnInstallPwa');
    if (b) b.classList.remove('hidden');
  });

  // ─── Klien API REST GAS (POST text/plain bebas CORS preflight) ────────────
  function api(action, payload) {
    if (IS_DEMO) return demoApi(action, payload || {});
    setProg(true);
    var req = { action: action, token: STATE.token, payload: payload || {} };
    return fetch(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(req),
      redirect: 'follow'
    }).then(function (r) { return r.json(); }).then(function (res) {
      setProg(false);
      if (res.tokenBaru) { STATE.token = res.tokenBaru; try { sessionStorage.setItem('gs_token', res.tokenBaru); } catch (e) {} }
      if (res.nq > 0) fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'notif.kuras', token: STATE.token, payload: {} }) }).catch(function () {});
      if (!res.ok) {
        var er = res.error || {};
        if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') logout(true);
        throw new Error(er.message || 'Terjadi kesalahan server.');
      }
      return res.data;
    }).catch(function (err) {
      setProg(false);
      throw err;
    });
  }

  // ─── Simulator Backend Lokal (HANYA saat GAS_URL kosong) ──────────────────
  function demoApi(action, p) {
    var d = STATE.demo;
    return new Promise(function (resolve, reject) {
      setTimeout(function () {
        if (action === 'publik.katalog') return resolve({ institusi: d.institusi, layanan: d.layanan });
        if (action === 'publik.ajukan') {
          var nik = String(p.nik || '').replace(/\D/g, '');
          if (nik.length !== 16) return reject(new Error('NIK wajib 16 digit angka.'));
          var lyn = d.layanan.find(function (l) { return l.id_layanan === p.id_layanan; });
          var no = 'GS-2026-00' + (45 + d.permohonan.length);
          var now = new Date().toISOString().slice(0, 16).replace('T', ' ');
          d.permohonan.unshift({
            no_tiket: no, id_layanan: p.id_layanan, kode_layanan: lyn.kode_layanan, nama_layanan: lyn.nama_layanan,
            nik: nik, nama_pemohon: p.nama_pemohon, alamat_desa: p.alamat_desa, no_wa: p.no_wa, email: p.email,
            catatan_pemohon: p.catatan_pemohon || '', status_tahap: 'BARU', catatan_petugas: '',
            tgl_pengajuan: now, sla_jam: lyn.estimasi_sla_jam, de_dokumen_id: '',
            berkas: (p.berkas || []).map(function (b) { return { nama: b.nama, ukuran: 180000 }; })
          });
          d.logs.unshift({ id: 'L' + Date.now(), no_tiket: no, status_lama: '', status_baru: 'BARU', actor_nama: p.nama_pemohon, actor_role: 'WARGA', catatan: 'Permohonan baru diterima sistem.', waktu: now });
          d.notifs.unshift({ id: 'N' + Date.now(), no_tiket: no, event_trigger: 'BARU', kanal: 'WA', tujuan: p.no_wa, status_kirim: 'TERKIRIM', waktu: now });
          return resolve({ no_tiket: no, nama_layanan: lyn.nama_layanan, status_tahap: 'BARU' });
        }
        if (action === 'publik.lacak') {
          var t = d.permohonan.find(function (x) { return x.no_tiket.toUpperCase() === String(p.no_tiket || '').trim().toUpperCase(); });
          if (!t) return reject(new Error('Nomor tiket "' + p.no_tiket + '" tidak ditemukan.'));
          var dok = t.de_dokumen_id ? d.dokumen.find(function (x) { return x.id === t.de_dokumen_id; }) : null;
          return resolve({
            no_tiket: t.no_tiket, nama_layanan: t.nama_layanan, status_tahap: t.status_tahap,
            nama_masked: maskName(t.nama_pemohon), nik_masked: maskNik(t.nik), alamat_desa: t.alamat_desa,
            catatan_petugas: t.catatan_petugas, tgl_pengajuan: t.tgl_pengajuan, tgl_selesai: t.tgl_selesai || '',
            kode_verifikasi: t.kode_verifikasi_qr || (dok ? dok.kodeVerifikasi : ''),
            nomor_surat: dok && dok.status === 'TERBIT' ? dok.nomor : '',
            hash_pdf: dok && dok.status === 'TERBIT' ? dok.hashPdf : '',
            berkas_hasil: dok && dok.status === 'TERBIT' ? (dok.berkas || []) : [],
            logs: d.logs.filter(function (l) { return l.no_tiket === t.no_tiket; }),
            notifs: d.notifs.filter(function (n) { return n.no_tiket === t.no_tiket; })
          });
        }
        if (action === 'publik.verifikasi') {
          var kode = String(p.kode || '').trim().replace(/^[A-Z]+-/, '').replace(/-\d+$/, '');
          var dk = d.dokumen.find(function (x) { return x.kodeVerifikasi === kode; });
          if (!dk) return resolve({ valid: false, status: 'TIDAK_DITEMUKAN', message: 'Kode tidak terdaftar. Coba: GSKR2026A8F91C4B7E2D' });
          return resolve({
            valid: dk.status === 'TERBIT', status: dk.status, kode_verifikasi: dk.kodeVerifikasi,
            nomor: dk.nomor, perihal: (dk.dataIsian || {}).PERIHAL || dk.templateNama,
            instansi: 'Kecamatan Sukaresmi, Kabupaten Garut', terbit: dk.terbit, hash_pdf: dk.hashPdf,
            penandatangan: dk.penandatangan, alasan: dk.alasan || ''
          });
        }
        if (action === 'auth.login') {
          var email = String(p.email || '').toLowerCase();
          var u = d.users.find(function (x) { return x.email.toLowerCase() === email; }) || d.users[0];
          return resolve({ token: 'DEMO_TOKEN', me: u });
        }
        if (action === 'auth.boot') {
          return resolve({
            me: STATE.user,
            badge: {
              baru: d.permohonan.filter(function (r) { return r.status_tahap === 'BARU'; }).length,
              revisi: d.permohonan.filter(function (r) { return r.status_tahap === 'REVISI'; }).length,
              siapSurat: d.permohonan.filter(function (r) { return r.status_tahap === 'DISETUJUI_LOKET' || r.status_tahap === 'PEMBUATAN_DOKUMEN'; }).length,
              menungguTtd: d.dokumen.filter(function (x) { return x.status === 'MENUNGGU_TTD'; }).length
            }
          });
        }
        if (action === 'permohonan.list') {
          var arr = d.permohonan.slice();
          if (p.status && p.status !== 'SEMUA') {
            arr = arr.filter(function (r) {
              return p.status === 'SIAP_SURAT' ? (r.status_tahap === 'DISETUJUI_LOKET' || r.status_tahap === 'PEMBUATAN_DOKUMEN') : r.status_tahap === p.status;
            });
          }
          if (p.id_layanan) arr = arr.filter(function (r) { return r.id_layanan === p.id_layanan; });
          if (p.q) {
            var q = p.q.toLowerCase();
            arr = arr.filter(function (r) { return (r.no_tiket + ' ' + r.nama_pemohon + ' ' + r.alamat_desa + ' ' + r.nama_layanan).toLowerCase().indexOf(q) >= 0; });
          }
          return resolve(arr);
        }
        if (action === 'permohonan.aksiLoket') {
          var row2 = d.permohonan.find(function (r) { return r.no_tiket === p.no_tiket; });
          if (!row2) return reject(new Error('Tiket tidak ditemukan.'));
          if ((p.status_baru === 'REVISI' || p.status_baru === 'DITOLAK') && String(p.catatan || '').trim().length < 4) {
            return reject(new Error('Catatan alasan wajib diisi untuk Revisi/Tolak.'));
          }
          var lama = row2.status_tahap;
          row2.status_tahap = p.status_baru; row2.catatan_petugas = p.catatan || '';
          d.logs.unshift({ id: 'L' + Date.now(), no_tiket: row2.no_tiket, status_lama: lama, status_baru: p.status_baru, actor_nama: (STATE.user || {}).nama || 'Petugas', actor_role: (STATE.user || {}).role || 'PETUGAS_LOKET', catatan: p.catatan || (p.status_baru === 'DISETUJUI_LOKET' ? 'APPROVE — Berkas disetujui untuk pembuatan surat.' : 'Diproses petugas loket.'), waktu: new Date().toISOString().slice(0, 16).replace('T', ' ') });
          return resolve({ no_tiket: row2.no_tiket, status_tahap: p.status_baru });
        }
        if (action === 'de.template.list') return resolve(d.templates);
        if (action === 'de.pejabat.list') return resolve(d.pejabat);
        if (action === 'de.pin.atur') {
          if (!/^\d{6}$/.test(String(p.pin || ''))) return reject(new Error('PIN harus tepat 6 angka.'));
          var pj = d.pejabat.find(function (x) { return x.email.toLowerCase() === ((STATE.user || {}).email || '').toLowerCase(); });
          if (pj) pj.adaPin = true;
          return resolve({ message: 'PIN 6 digit berhasil diperbarui.' });
        }
        if (action === 'de.dokumen.listTtd') return resolve(d.dokumen.filter(function (x) { return x.status === 'MENUNGGU_TTD'; }));
        if (action === 'de.dokumen.listAll') return resolve(d.dokumen.map(function (x) { return { id: x.id, nomor: x.nomor, status: x.status, templateId: x.templateId, kodeVerifikasi: x.kodeVerifikasi, terbit: x.terbit, no_tiket: (x.dataIsian || {}).NO_TIKET || '' }; }));
        if (action === 'de.dokumen.buatDariTiket') {
          var tkt = d.permohonan.find(function (r) { return r.no_tiket === p.no_tiket; });
          var tpl = d.templates.find(function (x) { return x.id === p.templateId; }) || d.templates[0];
          var dId = tkt.de_dokumen_id || ('DOK-' + Math.floor(1000 + Math.random() * 9000));
          var now2 = new Date().toISOString().slice(0, 16).replace('T', ' ');
          var ttdList = tpl.slotTtd.map(function (s) {
            var pjb = d.pejabat.find(function (x) { return x.id === s.pejabatId; }) || d.pejabat[0];
            return { slot: s.slot, label: s.label, urutan: s.urutan, pejabatId: pjb.id, nama: pjb.nama + ', ' + pjb.gelar, jabatan: pjb.jabatan, status: 'MENUNGGU', metode: '', waktu: '' };
          });
          var dkObj = { id: dId, templateId: tpl.id, templateNama: tpl.nama, engine: tpl.engine, nomor: '', status: p.ajukanTtd ? 'MENUNGGU_TTD' : 'DRAF', dataIsian: Object.assign({}, p.dataIsian, { NO_TIKET: tkt.no_tiket, NIK: tkt.nik, NAMA_PEMOHON: tkt.nama_pemohon, ALAMAT_DESA: tkt.alamat_desa, NAMA_LAYANAN: tkt.nama_layanan }), penandatangan: ttdList, kodeVerifikasi: '', hashPdf: '', berkas: [], dibuat: now2, terbit: '' };
          var idx = d.dokumen.findIndex(function (x) { return x.id === dId; });
          if (idx >= 0) d.dokumen[idx] = dkObj; else d.dokumen.unshift(dkObj);
          tkt.de_dokumen_id = dId;
          tkt.status_tahap = p.ajukanTtd ? 'MENUNGGU_TTD' : 'PEMBUATAN_DOKUMEN';
          d.logs.unshift({ id: 'L' + Date.now(), no_tiket: tkt.no_tiket, status_lama: 'DISETUJUI_LOKET', status_baru: tkt.status_tahap, actor_nama: (STATE.user || {}).nama || 'Operator', actor_role: (STATE.user || {}).role || 'PETUGAS_LOKET', catatan: p.ajukanTtd ? 'BUAT_SURAT — Diajukan ke slot penanda tangan.' : 'Draf surat disimpan.', waktu: now2 });
          return resolve({ dokumenId: dId, status: dkObj.status, status_tiket: tkt.status_tahap });
        }
        if (action === 'de.ttd.setujui') {
          var doc = d.dokumen.find(function (x) { return x.id === p.dokumenId; });
          var slot = doc.penandatangan.find(function (s) { return Number(s.slot) === Number(p.slot); });
          var pre = doc.penandatangan.some(function (x) { return Number(x.urutan) < Number(slot.urutan) && x.status !== 'SETUJU'; });
          if (pre) return reject(new Error('Menunggu persetujuan penanda tangan urutan sebelumnya.'));
          if (!p.bypass && !/^\d{6}$/.test(String(p.pin || ''))) return reject(new Error('Masukkan tepat 6 digit angka PIN.'));
          if (p.bypass && String(p.catatan || '').trim().length < 5) return reject(new Error('Alasan bypass minimal 5 karakter.'));
          slot.status = 'SETUJU'; slot.metode = p.bypass ? 'BYPASS' : 'GOOGLE+PIN'; slot.waktu = new Date().toISOString().slice(0, 16).replace('T', ' ');
          var rem = doc.penandatangan.filter(function (s) { return s.status !== 'SETUJU'; }).length;
          if (rem > 0) return resolve({ status: 'MENUNGGU_TTD', sisa: rem, message: 'Slot disetujui (' + slot.metode + '). Menunggu ' + rem + ' pejabat lagi.' });
          doc.status = 'TERBIT';
          doc.nomor = '043/' + doc.templateId.replace('TPL-', '') + '-KEC.SKR/XII/2026';
          doc.kodeVerifikasi = 'GSKR2026' + Math.random().toString(36).slice(2, 14).toUpperCase();
          doc.hashPdf = '9f2c8b7a6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a';
          doc.terbit = slot.waktu;
          doc.berkas = [{ format: 'pdf', nama: doc.id + '.pdf' }, { format: 'docx', nama: doc.id + '.docx' }];
          var tk = d.permohonan.find(function (x) { return x.de_dokumen_id === doc.id || x.no_tiket === doc.dataIsian.NO_TIKET; });
          if (tk) {
            tk.status_tahap = 'SELESAI'; tk.kode_verifikasi_qr = doc.kodeVerifikasi; tk.nomor_surat = doc.nomor; tk.tgl_selesai = slot.waktu;
            d.logs.unshift({ id: 'L' + Date.now(), no_tiket: tk.no_tiket, status_lama: 'MENUNGGU_TTD', status_baru: 'SELESAI', actor_nama: slot.nama, actor_role: 'PEJABAT_TTE', catatan: 'TERBIT — No. ' + doc.nomor + ' (' + slot.metode + '), hashPdf & Verifikasi Pusat aktif.', waktu: slot.waktu });
          }
          return resolve({ status: 'TERBIT', nomor: doc.nomor, kodeVerifikasi: doc.kodeVerifikasi, hashPdf: doc.hashPdf, berkas: doc.berkas });
        }
        if (action === 'de.dokumen.tarikKembali') {
          var dr = d.dokumen.find(function (x) { return x.id === p.dokumenId; });
          if (!dr) return reject(new Error('Dokumen tidak ditemukan.'));
          if (String(p.alasan || '').trim().length < 5) return reject(new Error('Alasan penarikan wajib minimal 5 karakter.'));
          dr.status = 'DITARIK'; dr.alasan = p.alasan;
          var tr = d.permohonan.find(function (x) { return x.de_dokumen_id === dr.id; });
          if (tr) tr.status_tahap = 'DITARIK';
          d.logs.unshift({ id: 'L' + Date.now(), no_tiket: (dr.dataIsian || {}).NO_TIKET || dr.id, status_lama: 'SELESAI', status_baru: 'DITARIK', actor_nama: (STATE.user || {}).nama || 'Admin', actor_role: 'SUPER_ADMIN', catatan: 'DITARIK — ' + p.alasan, waktu: new Date().toISOString().slice(0, 16).replace('T', ' ') });
          return resolve({ status: 'DITARIK' });
        }
        if (action === 'dash.kpi') {
          var rows = d.permohonan;
          var mult = STATE.dashPeriode === 'Hari Ini' ? 0.08 : (STATE.dashPeriode === '7 Hari' ? 0.32 : (STATE.dashPeriode === 'Triwulan' ? 2.8 : 1));
          return resolve({
            total: Math.round(1248 * mult), selesai: Math.round(944 * mult), persen_selesai: 92.4,
            siap_surat: rows.filter(function (x) { return x.status_tahap === 'DISETUJUI_LOKET' || x.status_tahap === 'PEMBUATAN_DOKUMEN'; }).length,
            menunggu_ttd: d.dokumen.filter(function (x) { return x.status === 'MENUNGGU_TTD'; }).length,
            revisi: rows.filter(function (x) { return x.status_tahap === 'REVISI'; }).length,
            by_layanan: [
              { kode: 'SKTM', jumlah: Math.round(246 * mult) }, { kode: 'IUMK', jumlah: Math.round(198 * mult) }, { kode: 'KTP', jumlah: Math.round(174 * mult) }, { kode: 'DOM', jumlah: Math.round(142 * mult) },
              { kode: 'LEG', jumlah: Math.round(118 * mult) }, { kode: 'SKCK', jumlah: Math.round(94 * mult) }, { kode: 'NKH', jumlah: Math.round(72 * mult) }, { kode: 'WRS', jumlah: Math.round(61 * mult) },
              { kode: 'PND', jumlah: Math.round(53 * mult) }, { kode: 'BNS', jumlah: Math.round(41 * mult) }, { kode: 'RMI', jumlah: Math.round(29 * mult) }, { kode: 'SKU', jumlah: Math.round(20 * mult) }
            ],
            prioritas: rows.filter(function (x) { return x.status_tahap !== 'SELESAI'; })
          });
        }
        if (action === 'admin.audit.list') return resolve(d.logs);
        if (action === 'admin.notif.log') return resolve(d.notifs);
        if (action === 'admin.notif.kirimUlang') {
          var nf = d.notifs.find(function (x) { return x.id === p.id; });
          if (nf) nf.status_kirim = 'TERKIRIM';
          return resolve({ status_kirim: 'TERKIRIM', message: 'Notifikasi berhasil dikirim ulang.' });
        }
        if (action === 'admin.pengaturan.ambil') return resolve(d.pengaturan);
        if (action === 'admin.pengaturan.simpan') { Object.assign(d.pengaturan, p); return resolve({ message: 'Pengaturan disimpan.' }); }
        if (action === 'admin.users.list') return resolve(d.users);
        if (action === 'admin.users.simpan') {
          var uid = p.id || ('USR-' + Math.floor(100 + Math.random() * 900));
          var uIdx = d.users.findIndex(function (x) { return x.id === uid; });
          var uObj = { id: uid, nama: p.nama, nip_jabatan: p.nip_jabatan || '', email: p.email, no_wa: p.no_wa || '', role: p.role, aktif: 'YA', last_login: '-' };
          if (uIdx >= 0) d.users[uIdx] = uObj; else d.users.push(uObj);
          return resolve({ id: uid, message: 'Pengguna berhasil disimpan.' });
        }
        if (action === 'layanan.list') return resolve(d.layanan);
        if (action === 'layanan.simpan') {
          var li = d.layanan.findIndex(function (x) { return x.id_layanan === p.id_layanan; });
          if (li >= 0) Object.assign(d.layanan[li], p);
          else d.layanan.push(Object.assign({ persyaratan: [], roadmap: [], sub_layanan: [], status_aktif: 'AKTIF', estimasi_sla_jam: 24 }, p));
          STATE.katalog = { institusi: d.institusi, layanan: d.layanan };
          return resolve(p);
        }
        if (action === 'de.pejabat.simpan') {
          var pid = p.id || ('PJB-' + ('00' + (d.pejabat.length + 1)).slice(-2));
          var pi = d.pejabat.findIndex(function (x) { return x.id === pid; });
          var pObj = Object.assign({ adaPin: false, adaSpesimen: true, aktif: 'YA' }, pi >= 0 ? d.pejabat[pi] : {}, p, { id: pid });
          if (pi >= 0) d.pejabat[pi] = pObj; else d.pejabat.push(pObj);
          return resolve({ id: pid, message: 'Data pejabat & pegawai tersimpan.' });
        }
        if (action === 'admin.rahasia.status') return resolve({ WA_API_TOKEN: { ada: false, tersamar: '' }, VP_URL: { ada: false, tersamar: '' }, VP_KUNCI: { ada: false, tersamar: '' } });
        resolve({});
      }, 90);
    });
  }

  // ─── Routing ──────────────────────────────────────────────────────────────
  function nav(route, param) {
    STATE.route = route;
    STATE.param = param || null;
    location.hash = '#/' + route + (param ? '/' + encodeURIComponent(param) : '');
    window.scrollTo({ top: 0, behavior: 'instant' });
    render();
  }
  window.addEventListener('hashchange', function () { parseHash(); render(); });
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, '').split('/');
    STATE.route = h[0] || 'home';
    STATE.param = h[1] ? decodeURIComponent(h[1]) : null;
  }
  function logout(silent) {
    STATE.token = ''; STATE.user = null;
    try { sessionStorage.removeItem('gs_token'); sessionStorage.removeItem('gs_user'); } catch (e) {}
    if (!silent) toast('Anda telah keluar dari Portal Internal.', 'info');
    nav('home');
  }

  // ─── Komponen Bersama: Navbar & Footer Publik ─────────────────────────────
  function pubNavbar() {
    var r = STATE.route;
    return (IS_DEMO ? '<div class="demo-strip">Mode Pratinjau Lokal (Data Contoh) — Isi <code>GAS_URL</code> di <code>js/config.js</code> untuk terhubung ke Google Sheets &amp; Drive live.</div>' : '') +
      '<header class="pub-nav"><div class="container pub-nav-inner">' +
      '<div class="brand" data-nav="home"><div class="brand-mark">' + ic('building') + '</div>' +
      '<div class="brand-text"><strong>GAPURA SUKARESMI</strong><span>Kec. Sukaresmi • Kab. Garut</span></div></div>' +
      '<nav class="pub-links" id="pubLinks">' +
      '<a data-nav="home" class="' + (r === 'home' ? 'active' : '') + '">Beranda</a>' +
      '<a data-scroll="katalog">12 Layanan</a>' +
      '<a data-scroll="alur">Alur Layanan</a>' +
      '<a data-nav="lacak" class="' + (r === 'lacak' ? 'active' : '') + '">Lacak Tiket</a>' +
      '<a data-nav="verifikasi" class="' + (r === 'verifikasi' ? 'active' : '') + '">Verifikasi QR</a>' +
      '<a data-scroll="kontak">Kontak</a>' +
      '</nav>' +
      '<div class="pub-actions">' +
      '<button class="btn btn-sm btn-outline hidden" id="btnInstallPwa">' + ic('download', 'ic-sm') + ' Install</button>' +
      '<button class="btn btn-sm btn-soft" data-nav="lacak">Lacak Tiket</button>' +
      '<button class="btn btn-sm btn-accent" data-nav="' + (STATE.user ? 'dashboard' : 'login') + '">' + (STATE.user ? 'Panel Internal' : 'Masuk Petugas') + ' ' + ic('arrowRight', 'ic-sm') + '</button>' +
      '<button class="nav-toggle" id="btnMenuMob" aria-label="Menu">' + ic('menu') + '</button>' +
      '</div></div></header>';
  }

  function pubFooter() {
    return '<footer class="footer" id="kontak"><div class="container">' +
      '<div class="footer-grid">' +
      '<div><div class="brand" style="margin-bottom:12px"><div class="brand-mark">' + ic('building') + '</div>' +
      '<div class="brand-text"><strong>GAPURA SUKARESMI</strong><span>Kecamatan Sukaresmi · Kab. Garut</span></div></div>' +
      '<p style="font-size:13px;color:var(--text-2);max-width:280px">Portal Pelayanan Publik Digital resmi Pemerintah Kecamatan Sukaresmi, Kabupaten Garut dengan surat otomatis &amp; verifikasi QR eTTD.</p></div>' +
      '<div><h4>Tautan Cepat</h4><ul><li><a data-nav="home">Beranda</a></li><li><a data-scroll="katalog">12 Jenis Layanan</a></li><li><a data-scroll="alur">Alur 3 Langkah</a></li><li><a data-nav="login">Login Staf &amp; Pejabat</a></li></ul></div>' +
      '<div><h4>Informasi Layanan</h4><ul><li><a data-nav="detail" data-param="LYN-01">SKTM &amp; Bantuan Sosial</a></li><li><a data-nav="detail" data-param="LYN-02">Rekomendasi IUMK</a></li><li><a data-nav="lacak">Lacak Status Tiket</a></li><li><a data-nav="verifikasi">Verifikasi Pusat QR</a></li></ul></div>' +
      '<div><h4>Kontak Resmi</h4><ul><li style="display:flex;gap:7px">' + ic('mapPin', 'ic-sm') + '<span>Jl. Raya Sukaresmi No. 45, Kab. Garut, Jawa Barat</span></li><li style="display:flex;gap:7px">' + ic('clock', 'ic-sm') + '<span>Senin–Jumat, 08.00–15.30 WIB</span></li><li style="display:flex;gap:7px">' + ic('mail', 'ic-sm') + '<span>pelayanan@sukaresmi.garutkab.go.id</span></li></ul></div>' +
      '</div>' +
      '<div class="footer-bottom"><span>&copy; 2026 Kecamatan Sukaresmi, Kabupaten Garut. Seluruh hak dilindungi.</span><span>Didukung gas-doc-engine &amp; Verifikasi QR eTTD</span></div>' +
      '</div></footer>';
  }

  // ─── 1. BERANDA & KATALOG 12 LAYANAN (Stitch v1.1 Complete) ───────────────
  function viewHome() {
    var list = (STATE.katalog && STATE.katalog.layanan) || [];
    var cats = ['Semua', 'Kependudukan', 'Perizinan & Usaha', 'Sosial & Kesejahteraan', 'Umum & Hukum'];
    var filtered = list.filter(function (l) {
      var okCat = STATE.katFilter === 'Semua' || l.kategori === STATE.katFilter;
      var q = STATE.searchSvc.toLowerCase();
      return okCat && (!q || (l.nama_layanan + ' ' + l.deskripsi_singkat + ' ' + l.kode_layanan).toLowerCase().indexOf(q) >= 0);
    });
    var testiSlice = [0, 1, 2].map(function (i) { return TESTIMONI[(STATE.testiIdx + i) % TESTIMONI.length]; });

    return pubNavbar() +
      '<section class="hero"><div class="container hero-grid">' +
      '<div>' +
      '<div class="hero-eyebrow"><span class="hero-dot"></span> Portal Resmi • Kecamatan Sukaresmi, Kab. Garut</div>' +
      '<h1>Urus Layanan Lebih Cepat &amp; <span class="hero-accent-gold">Transparan</span></h1>' +
      '<p class="hero-sub">12 jenis layanan publik Kecamatan Sukaresmi dengan panduan video/PDF, surat terbit otomatis dari data pemohon, tanda tangan PIN pejabat, dan verifikasi QR eTTD.</p>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">' +
      '<button class="btn btn-accent btn-lg" data-scroll="katalog">Pilih 12 Layanan ' + ic('arrowRight', 'ic-sm') + '</button>' +
      '<button class="btn btn-outline btn-lg" data-scroll="panduan">' + ic('play', 'ic-sm') + ' Tonton Panduan</button></div>' +
      '<form class="hero-track" id="heroTrackForm">' + ic('ticket', 'ic-sm') +
      '<input id="heroTrackInput" type="text" placeholder="Lacak tiket cepat: contoh GS-2026-0042">' +
      '<button class="btn btn-primary btn-sm" type="submit">Lacak ' + ic('search', 'ic-sm') + '</button></form>' +
      '<div class="hero-meta"><span class="avatar-stack"><i>ES</i><i>AS</i><i>NS</i><i>DR</i></span><span>Melayani 7 Desa Kec. Sukaresmi · Notifikasi WA &amp; Email</span></div>' +
      '</div>' +
      '<div class="mockup-stage">' +
      '<div class="tablet-mock">' +
      '<div class="tablet-head"><span>Dashboard Eksekutif — Kec. Sukaresmi</span><span class="badge b-ok" style="padding:2px 8px;font-size:9.5px">Live SLA 98,4%</span></div>' +
      '<div class="tablet-body"><div class="tablet-side"><span class="act">Dashboard</span><span>Antrean Loket</span><span>Buat Surat (DE)</span><span>TTD &amp; PIN</span></div>' +
      '<div class="tablet-main"><div class="mini-kpis"><div class="mini-kpi"><small>Permohonan</small><b>124</b></div><div class="mini-kpi"><small>Terbit TTE</small><b style="color:var(--ok-text)">98</b></div><div class="mini-kpi"><small>Menunggu TTD</small><b style="color:var(--info-text)">18</b></div></div>' +
      '<div class="mini-bars"><div class="mini-bar gold" style="height:88%"></div><div class="mini-bar" style="height:72%"></div><div class="mini-bar" style="height:64%"></div><div class="mini-bar" style="height:52%"></div><div class="mini-bar" style="height:42%"></div><div class="mini-bar" style="height:34%"></div></div></div></div></div>' +
      '<div class="phone-mock"><div class="phone-top"><span>Status Tiket</span><span class="mono">GS-0042</span></div><div class="phone-body"><strong>IUMK Usaha Mikro</strong><div class="phone-ok">' + ic('checkCircle', 'ic-sm') + ' Dokumen Terbit</div><div style="color:var(--text-2);font-size:9.5px">QR &amp; Hash SHA-256 Aktif</div><div class="phone-btn">Unduh PDF Ber-QR</div></div></div>' +
      '</div></div></section>' +

      '<section class="section" style="padding:30px 0 22px"><div class="container"><div class="benefits">' +
      '<div class="benefit-card"><div class="ic-chip chip-green">' + ic('layout') + '</div><div><h4>12 Layanan Terpadu</h4><p>Semua layanan kecamatan dalam satu portal ramah ponsel.</p></div></div>' +
      '<div class="benefit-card"><div class="ic-chip chip-gold">' + ic('sparkles') + '</div><div><h4>Surat Otomatis Template</h4><p>Terisi langsung dari data pemohon via gas-doc-engine.</p></div></div>' +
      '<div class="benefit-card"><div class="ic-chip chip-blue">' + ic('penTool') + '</div><div><h4>TTD Pejabat + QR eTTD</h4><p>Persetujuan PIN 6 digit &amp; cek keaslian hash PDF.</p></div></div>' +
      '<div class="benefit-card"><div class="ic-chip chip-green">' + ic('message') + '</div><div><h4>Notifikasi WA &amp; Email</h4><p>Kabar status otomatis di setiap tahapan permohonan.</p></div></div>' +
      '</div></div></section>' +

      '<section class="section section-white" id="panduan"><div class="container showcase-3">' +
      '<div class="showcase-photo"><img src="./assets/officer-hero.png" alt="Pelayanan ramah Kecamatan Sukaresmi"></div>' +
      '<div><span class="badge b-primary">Edukasi Terpadu</span>' +
      '<h2 style="font-size:clamp(24px,3vw,32px);margin:12px 0">Semua Panduan dalam <span style="color:var(--primary)">Satu Portal</span></h2>' +
      '<p style="color:var(--text-2);font-size:14.5px">Pelajari prosedur lengkap sebelum mengunggah berkas sehingga permohonan langsung disetujui tanpa revisi berulang.</p>' +
      '<div class="showcase-list" style="grid-template-columns:1fr;margin:16px 0 20px">' +
      '<div class="showcase-item">' + ic('checkCircle', 'ic-sm') + ' Video Pembelajaran Interaktif</div>' +
      '<div class="showcase-item">' + ic('checkCircle', 'ic-sm') + ' Preview PDF Panduan Resmi</div>' +
      '<div class="showcase-item">' + ic('checkCircle', 'ic-sm') + ' Unduh Formulir Persyaratan</div>' +
      '<div class="showcase-item">' + ic('checkCircle', 'ic-sm') + ' Roadmap Alur &amp; Estimasi SLA</div></div>' +
      '<button class="btn btn-accent" data-scroll="katalog">Jelajahi Layanan ' + ic('arrowRight', 'ic-sm') + '</button></div>' +
      '<div class="tile-2x2">' +
      '<div class="tile-3d"><div class="ic-chip chip-gold">' + ic('video') + '</div><b>Video</b><small>Tutorial Alur</small></div>' +
      '<div class="tile-3d"><div class="ic-chip chip-blue">' + ic('fileText') + '</div><b>PDF</b><small>Preview Resmi</small></div>' +
      '<div class="tile-3d"><div class="ic-chip chip-green">' + ic('download') + '</div><b>Formulir</b><small>Siap Unduh</small></div>' +
      '<div class="tile-3d"><div class="ic-chip chip-red">' + ic('route') + '</div><b>Roadmap</b><small>6 Tahap SLA</small></div>' +
      '</div></div></section>' +

      '<section class="section" style="padding:22px 0"><div class="container"><div class="stat-bar">' +
      '<div><b>12</b><span>Jenis Layanan</span></div><div><b>Otomatis</b><span>Terbit Surat DE</span></div>' +
      '<div><b>24/7</b><span>Akses Portal</span></div><div><b>QR + Hash</b><span>Verifikasi Keaslian</span></div>' +
      '</div></div></section>' +

      '<section class="section" id="katalog"><div class="container">' +
      '<div class="section-head"><div><span class="badge b-gold" style="margin-bottom:8px">Katalog Resmi Kecamatan</span>' +
      '<h2>12 Jenis Pelayanan Publik</h2><p>Pilih layanan untuk mempelajari panduan lengkap, mengunduh formulir, atau mengajukan permohonan daring.</p></div>' +
      '<div class="search-box">' + ic('search', 'ic-sm') + '<input id="svcSearch" type="text" placeholder="Cari layanan (mis. SKTM, IUMK)..." value="' + esc(STATE.searchSvc) + '"></div></div>' +
      '<div class="filter-row"><div class="pill-tabs">' +
      cats.map(function (c) { return '<button class="pill-tab ' + (STATE.katFilter === c ? 'active' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + (c === 'Semua' ? ' (' + list.length + ')' : '') + '</button>'; }).join('') +
      '</div></div>' +
      (filtered.length ? '<div class="svc-grid">' + filtered.map(function (l) {
        var hasSub = hasActiveSubMenu(l);
        return '<article class="svc-card" data-nav="' + (hasSub ? 'sub-menu' : 'detail') + '" data-param="' + esc(l.id_layanan) + '">' +
          '<div><div class="svc-top"><div class="ic-chip chip-green">' + ic(l.icon || 'fileText') + '</div>' +
          '<div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end">' + (hasSub ? '<span class="badge b-info">Sub-Menu</span>' : '') + '<span class="badge b-ok">Aktif</span><span class="badge ' + (l.estimasi_sla_jam <= 24 ? 'b-primary' : 'b-warn') + '">SLA ' + (l.estimasi_sla_jam < 24 ? l.estimasi_sla_jam + 'j' : Math.round(l.estimasi_sla_jam / 24) + 'h') + '</span></div></div>' +
          '<h3>' + esc(l.nama_layanan) + '</h3><p>' + esc(l.deskripsi_singkat) + '</p>' +
          '<div style="font-size:11px;color:var(--text-2);margin-bottom:10px">Video • PDF • Form • Surat Otomatis</div></div>' +
          '<div class="svc-foot"><span class="svc-cat">' + esc(l.kategori) + '</span><span class="svc-cta">' + (hasSub ? 'Pilih Sub-Menu ' : 'Pelajari &amp; Ajukan ') + ic('arrowRight', 'ic-sm') + '</span></div></article>';
      }).join('') + '</div>' :
      '<div class="card empty-state"><div class="empty-ic">' + ic('search') + '</div><h3>Layanan tidak ditemukan</h3><p style="margin:6px 0 14px">Layanan tidak ditemukan untuk kata kunci tersebut.</p><button class="btn btn-outline" id="btnResetSvc">Reset Pencarian</button></div>') +
      '</div></section>' +

      '<section class="section section-white"><div class="container">' +
      '<div class="section-head"><div><span class="badge b-primary" style="margin-bottom:8px">Testimoni Warga</span><h2>Apa Kata Warga Sukaresmi</h2></div>' +
      '<div style="display:flex;gap:8px"><button class="testi-arrow" id="btnTestiPrev" aria-label="Sebelumnya">' + ic('arrowLeft', 'ic-sm') + '</button><button class="testi-arrow" id="btnTestiNext" aria-label="Berikutnya">' + ic('arrowRight', 'ic-sm') + '</button></div></div>' +
      '<div class="testi-grid">' + testiSlice.map(function (t) {
        var ini = t.nama.split(' ').slice(0, 2).map(function (w) { return w[0]; }).join('');
        return '<div class="testi-card"><span class="testi-quote">&ldquo;</span><p style="font-size:13.5px;color:var(--text);line-height:1.6">&ldquo;' + esc(t.teks) + '&rdquo;</p>' +
          '<div class="testi-stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div>' +
          '<div class="testi-head"><div class="avatar">' + esc(ini) + '</div><div><strong style="font-size:13.5px">' + esc(t.nama) + '</strong><div style="font-size:12px;color:var(--text-2)">' + esc(t.desa) + '</div></div></div></div>';
      }).join('') + '</div></div></section>' +

      '<section class="section" id="alur"><div class="container">' +
      '<div style="text-align:center;margin-bottom:28px"><span class="badge b-gold" style="margin-bottom:8px">Alur Mudah</span><h2 style="font-size:clamp(24px,3vw,30px)">3 Langkah Urus Layanan</h2></div>' +
      '<div class="flow3-grid">' +
      '<div class="flow3-card"><div><span class="badge b-muted">Langkah 1</span><h3 style="margin:10px 0 4px">Pelajari &amp; Ajukan Online</h3><p style="font-size:13px;color:var(--text-2)">Siapkan dokumen dari rumah lewat panduan terpadu.</p>' +
      '<ul class="flow3-list"><li>' + ic('checkCircle', 'ic-sm') + ' Tonton video &amp; preview PDF panduan</li><li>' + ic('checkCircle', 'ic-sm') + ' Unduh formulir persyaratan resmi</li><li>' + ic('checkCircle', 'ic-sm') + ' Isi form 3 langkah &amp; unggah berkas</li></ul></div>' +
      '<button class="btn btn-outline" style="width:100%" data-scroll="katalog">Lihat Panduan</button></div>' +
      '<div class="flow3-card hl"><span class="flow3-pill">Paling Mudah</span><div><span class="badge b-primary">Langkah 2</span><h3 style="margin:10px 0 4px">Disetujui &amp; Dibuatkan Surat</h3><p style="font-size:13px;color:var(--text-2)">Otomatisasi penuh dengan gas-doc-engine &amp; TTD PIN.</p>' +
      '<ul class="flow3-list"><li>' + ic('checkCircle', 'ic-sm') + ' Loket memeriksa &amp; Approve berkas</li><li>' + ic('checkCircle', 'ic-sm') + ' Surat terisi otomatis dari data pemohon</li><li>' + ic('checkCircle', 'ic-sm') + ' Tanda tangan pejabat dengan PIN 6 digit</li></ul></div>' +
      '<button class="btn btn-accent" style="width:100%" data-scroll="katalog">Ajukan Sekarang ' + ic('arrowRight', 'ic-sm') + '</button></div>' +
      '<div class="flow3-card"><div><span class="badge b-muted">Langkah 3</span><h3 style="margin:10px 0 4px">Unduh Hasil &amp; Cek QR</h3><p style="font-size:13px;color:var(--text-2)">Dokumen resmi langsung terkirim ke warga.</p>' +
      '<ul class="flow3-list"><li>' + ic('checkCircle', 'ic-sm') + ' Notifikasi otomatis via WA &amp; Email</li><li>' + ic('checkCircle', 'ic-sm') + ' Unduh hasil PDF / DOCX / XLSX / PNG</li><li>' + ic('checkCircle', 'ic-sm') + ' Cek QR &amp; hash SHA-256 di Verifikasi Pusat</li></ul></div>' +
      '<button class="btn btn-outline" style="width:100%" data-nav="lacak">Lacak &amp; Cek QR</button></div>' +
      '</div></div></section>' +

      '<section class="section" style="padding-top:10px"><div class="container"><div class="cta-banner">' +
      '<div><h2>Siap Mengurus Layanan Tanpa Antre?</h2><p>Pilih 1 dari 12 jenis pelayanan publik Kecamatan Sukaresmi, ajukan dari ponsel, dan pantau hingga dokumen resmi terbit ber-QR eTTD.</p></div>' +
      '<button class="btn btn-accent btn-lg" data-scroll="katalog">Mulai Ajukan ' + ic('arrowRight', 'ic-sm') + '</button>' +
      '</div></div></section>' + pubFooter();
  }

  // ─── 2. DETAIL LAYANAN ────────────────────────────────────────────────────
  function viewDetail(id) {
    var list = (STATE.katalog && STATE.katalog.layanan) || [];
    var l = list.find(function (x) { return x.id_layanan === id; }) || list[0];
    if (!l) return pubNavbar() + '<div class="container section"><div class="card empty-state">Layanan tidak ditemukan.</div></div>' + pubFooter();
    var subChoices = [];
    (function collectSubs(nodes, prefix) {
      (nodes || []).forEach(function (n, idx) {
        if (n.status_aktif === 'NONAKTIF') return;
        var label = prefix ? (prefix + ' › ' + n.nama) : n.nama;
        subChoices.push({ key: (n.id || label), label: label, node: n });
        if (Array.isArray(n.sub_layanan) && n.sub_layanan.length) collectSubs(n.sub_layanan, label);
      });
    })(l.sub_layanan || [], '');
    var selSub = subChoices.find(function (s) { return s.key === STATE._detailSubKey; }) || null;
    var activeObj = selSub ? selSub.node : l;
    var af = getAssetFlags(activeObj);
    var activeVideo = activeObj.link_video_edukasi || l.link_video_edukasi || '';
    var activeRoadmap = (Array.isArray(activeObj.roadmap) && activeObj.roadmap.length) ? activeObj.roadmap : (l.roadmap || []);
    var activeSla = activeObj.estimasi_sla_jam || l.estimasi_sla_jam;
    var activeKode = activeObj.kode || l.kode_layanan;

    return pubNavbar() +
      '<section class="section"><div class="container">' +
      '<div style="margin-bottom:16px;display:flex;gap:8px;flex-wrap:wrap">' +
      (hasActiveSubMenu(l) ? '<button class="btn btn-sm btn-outline" data-nav="sub-menu" data-param="' + esc(l.id_layanan) + '">' + ic('arrowLeft', 'ic-sm') + ' Kembali ke Sub-Menu</button>' : '') +
      '<button class="btn btn-sm btn-outline" data-nav="home">' + ic('arrowLeft', 'ic-sm') + ' Kembali ke Layanan</button></div>' +
      '<div class="detail-grid">' +
      '<div style="display:flex;flex-direction:column;gap:18px">' +
      '<div class="card"><span class="badge b-primary" style="margin-bottom:8px">' + esc(l.kategori) + '</span> <span class="badge b-ok">Aktif</span> <span class="badge b-gold">SLA ' + esc(activeSla) + ' Jam</span>' +
      '<h1 style="font-size:28px;margin:8px 0 6px">' + esc(l.nama_layanan) + (selSub ? ' — ' + esc(selSub.node.nama) : '') + '</h1><p style="color:var(--text-2)">' + esc(l.deskripsi_singkat) + '</p>' +
      (subChoices.length ? '<div class="sub-picker-box" style="margin-top:14px"><strong style="font-size:12.5px;color:var(--primary)">Pilih Sub-Pelayanan:</strong><div class="sub-picker-pills">' +
        '<button type="button" class="sub-pick-pill ' + (!selSub ? 'active' : '') + '" data-pick-detail-sub="">Umum / Utama</button>' +
        subChoices.map(function (sc) {
          return '<button type="button" class="sub-pick-pill ' + (STATE._detailSubKey === sc.key ? 'active' : '') + '" data-pick-detail-sub="' + esc(sc.key) + '">' + esc(sc.label) + '</button>';
        }).join('') + '</div></div>' : '') + '</div>' +
      (af.video ? '<div class="card"><h3 style="margin-bottom:12px;display:flex;align-items:center;gap:8px">' + ic('video', 'ic-sm') + ' Video Pembelajaran Alur</h3>' +
      (activeVideo ? '<div class="video-box"><iframe src="' + esc(activeVideo) + '" allowfullscreen title="Video Panduan"></iframe></div>' :
      '<div class="video-box"><div>' + ic('play', 'ic-lg') + '<p style="margin-top:8px;font-size:13.5px;opacity:.9">Video pembelajaran sedang disiapkan oleh Tim Kecamatan Sukaresmi.</p></div></div>') + '</div>' : '') +
      (af.pdf ? '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:8px;flex-wrap:wrap"><h3 style="display:flex;align-items:center;gap:8px">' + ic('fileText', 'ic-sm') + ' Preview PDF Panduan Resmi</h3><button class="btn btn-sm btn-outline" onclick="window.print()">Buka Layar Penuh</button></div>' +
      '<div class="pdf-preview">' + ic('fileText', 'ic-lg') + '<strong>Panduan_Resmi_' + esc(activeKode) + '.pdf</strong><small style="color:var(--text-2)">Preview otomatis terhubung ke file Drive ID panduan yang diunggah Admin.</small></div></div>' : '') +
      '<div class="card"><h3 style="margin-bottom:12px;display:flex;align-items:center;gap:8px">' + ic('listChecks', 'ic-sm') + ' Checklist Persyaratan</h3>' +
      '<div style="display:flex;flex-direction:column;gap:10px">' +
      (l.persyaratan || []).map(function (sy, idx) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:var(--bg);border-radius:10px;border:1px solid var(--border);gap:10px">' +
          '<span style="font-size:13.5px;font-weight:500"><b>' + (idx + 1) + '.</b> ' + esc(sy.nama) + '</span>' +
          '<span class="badge ' + (sy.wajib ? 'b-err' : 'b-muted') + '">' + (sy.wajib ? 'Wajib' : 'Opsional') + '</span></div>';
      }).join('') + '</div></div>' +
      (af.roadmap && activeRoadmap.length ? '<div class="card"><h3 style="margin-bottom:14px;display:flex;align-items:center;gap:8px">' + ic('route', 'ic-sm') + ' Roadmap Alur Layanan (' + activeRoadmap.length + ' Tahap)</h3>' +
      '<div class="timeline">' + activeRoadmap.map(function (rm, rIdx) {
        return '<div class="tl-item"><div class="tl-dot" style="background:var(--primary);color:#fff">' + esc(rm.urutan || (rIdx + 1)) + '</div>' +
          '<div class="tl-content"><div class="tl-head"><strong>' + esc(rm.judul_tahap) + '</strong><span>' + esc(rm.estimasi_durasi || '-') + ' · ' + esc(rm.penanggung_jawab || '-') + '</span></div>' +
          '<div class="tl-note">' + esc(rm.deskripsi_tahap || '') + '</div></div></div>';
      }).join('') + '</div></div>' : '') + '</div>' +
      '<aside class="sticky-box"><div class="card card-hl">' +
      '<span class="badge b-gold" style="margin-bottom:10px">Template DE: ' + (l.ada_template_de ? 'Aktif' : 'Belum') + '</span>' +
      '<h3 style="font-size:18px;margin-bottom:6px">Siap Mengajukan?</h3>' +
      '<p style="font-size:13px;color:var(--text-2);margin-bottom:16px">Setelah berkas di-Approve loket, surat dibuat otomatis oleh <b>gas-doc-engine</b> dan ditandatangani pejabat ber-PIN 6 digit.</p>' +
      '<div style="display:flex;flex-direction:column;gap:10px">' +
      '<button class="btn btn-accent btn-lg" style="width:100%" data-nav="ajukan" data-param="' + esc(l.id_layanan) + '">Ajukan Layanan Ini ' + ic('arrowRight', 'ic-sm') + '</button>' +
      (af.form ? '<button class="btn btn-outline" style="width:100%" id="btnUnduhForm">' + ic('download', 'ic-sm') + ' Unduh Formulir Persyaratan (.PDF)</button>' : '') + '</div>' +
      '<div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);font-size:12px;color:var(--text-2);display:flex;flex-direction:column;gap:6px">' +
      '<span>' + ic('message', 'ic-sm') + ' Update status otomatis ke WhatsApp</span>' +
      '<span>' + ic('mail', 'ic-sm') + ' Tautan unduh hasil dikirim ke Email</span></div></div></aside>' +
      '</div></div></section>' + pubFooter();
  }

  // ─── 2B. KATALOG SUB MENU PELAYANAN (HINGGA 4 LEVEL) ─────────────────────
  function hasActiveSubMenu(l) {
    if (!l || !Array.isArray(l.sub_layanan)) return false;
    return l.sub_layanan.some(function (s) { return s && s.status_aktif !== 'NONAKTIF'; });
  }

  function viewSubMenu(id) {
    var list = (STATE.katalog && STATE.katalog.layanan) || [];
    var withSubs = list.filter(hasActiveSubMenu);
    var l = list.find(function (x) { return x.id_layanan === id; }) || withSubs[0] || list[0];
    if (!l) return pubNavbar() + '<div class="container section"><div class="card empty-state">Layanan tidak ditemukan.</div></div>' + pubFooter();
    if (STATE._subMenuParentId !== l.id_layanan) {
      STATE._subMenuParentId = l.id_layanan;
      STATE._subMenuDrill = [];
      STATE._subMenuSearch = '';
    }
    var drill = Array.isArray(STATE._subMenuDrill) ? STATE._subMenuDrill : [];
    var q = (STATE._subMenuSearch || '').trim().toLowerCase();

    function activeKids(nodes) {
      return (nodes || []).filter(function (n) { return n && n.status_aktif !== 'NONAKTIF'; });
    }
    function nodeKey(n, idx) { return n.id || (n.kode || '') + '_' + idx + '_' + n.nama; }

    var curNodes = activeKids(l.sub_layanan);
    var trail = [{ id: null, title: (l.kode_layanan || l.id_layanan) + ' · ' + l.nama_layanan }];
    var validDrill = [];
    for (var i = 0; i < drill.length; i++) {
      var found = null;
      for (var j = 0; j < curNodes.length; j++) {
        if (nodeKey(curNodes[j], j) === drill[i]) { found = curNodes[j]; break; }
      }
      if (!found) break;
      var fk = activeKids(found.sub_layanan);
      if (!fk.length) break;
      validDrill.push(drill[i]);
      trail.push({ id: drill[i], title: found.nama });
      curNodes = fk;
    }
    STATE._subMenuDrill = validDrill;

    var displayItems = [];
    if (q) {
      (function collectAll(nodes, lvl, pathArr) {
        activeKids(nodes).forEach(function (n, idx) {
          var kids = activeKids(n.sub_layanan);
          var match = (n.nama + ' ' + (n.kode || '') + ' ' + pathArr.join(' ')).toLowerCase().indexOf(q) >= 0;
          if (!kids.length && match) {
            displayItems.push({ node: n, key: nodeKey(n, idx), level: lvl, hasKids: false, pathHint: pathArr.join(' › ') });
          } else if (kids.length) {
            if (match && !kids.some(function (c) { return c.nama.toLowerCase().indexOf(q) >= 0; })) {
              displayItems.push({ node: n, key: nodeKey(n, idx), level: lvl, hasKids: true, kidsCount: kids.length, pathHint: pathArr.join(' › ') });
            }
            collectAll(kids, lvl + 1, pathArr.concat([n.nama]));
          }
        });
      })(l.sub_layanan, 2, []);
    } else {
      var lvlNow = validDrill.length + 2;
      displayItems = curNodes.map(function (n, idx) {
        var kids = activeKids(n.sub_layanan);
        return { node: n, key: nodeKey(n, idx), level: lvlNow, hasKids: kids.length > 0, kidsCount: kids.length, pathHint: '' };
      });
    }

    var tabList = withSubs.length ? withSubs : [l];
    var slaRoot = l.estimasi_sla_jam < 24 ? (l.estimasi_sla_jam + ' Jam') : (Math.round(l.estimasi_sla_jam / 24) + ' Hari Kerja');

    return pubNavbar() +
      '<section class="subcat-hero"><div class="container">' +
      '<div class="subcat-crumb-top"><button type="button" data-nav="home">Beranda</button><span>›</span><span style="color:var(--text);font-weight:700">Katalog Sub Menu Pelayanan</span></div>' +
      '<div class="subcat-top-row">' +
      '<div style="max-width:650px"><span class="badge b-primary" style="margin-bottom:8px">' + ic('route', 'ic-sm') + ' Hierarki Sub-Layanan Hingga 4 Level</span>' +
      '<h1 style="font-size:clamp(26px,3.6vw,40px);line-height:1.15;margin-bottom:8px">Katalog Sub Menu Pelayanan</h1>' +
      '<p style="color:var(--text-2);font-size:15px">Telusuri cabang sub-layanan kecamatan secara bertingkat (Level 1 hingga Level 4). Pilih sub-menu yang sesuai kebutuhan Anda, lalu klik <b>Pelajari &amp; Ajukan</b> untuk melihat rincian persyaratan berkas.</p></div>' +
      '<div class="subcat-metrics">' +
      '<div class="subcat-metric"><b>' + esc(l.kode_layanan || l.id_layanan) + '</b><span>Layanan Aktif</span></div>' +
      '<div class="subcat-metric"><b>' + (q ? 'Cari' : 'Level ' + (validDrill.length + 2)) + '</b><span>Posisi Menu</span></div>' +
      '<div class="subcat-metric"><b>' + displayItems.length + '</b><span>Card Menu</span></div>' +
      '</div></div>' +
      '<div class="subcat-filter-row">' +
      '<div class="search-box" style="flex:1;min-width:260px;max-width:460px">' + ic('search', 'ic-sm') +
      '<input id="subMenuSearch" type="search" placeholder="Cari sub-layanan: contoh KTP Baru, KTP Perbaikan, KK..." value="' + esc(STATE._subMenuSearch || '') + '"></div>' +
      '<div class="subcat-tabs">' + tabList.map(function (t) {
        var isAct = t.id_layanan === l.id_layanan;
        return '<button type="button" class="subcat-tab ' + (isAct ? 'active' : '') + '" data-submenu-parent="' + esc(t.id_layanan) + '">' + esc(t.kode_layanan || t.id_layanan) + ' · ' + esc(t.nama_layanan) + '</button>';
      }).join('') + '</div></div></div></section>' +

      '<section class="section" style="padding:28px 0 48px"><div class="container">' +
      (displayItems.length ? '<article class="subcat-card">' +
        '<header class="subcat-card-head"><div>' +
        '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">' +
        '<span class="badge b-primary mono">' + esc(l.kode_layanan || l.id_layanan) + '</span>' +
        '<span class="badge b-ok">Hingga 4 Level</span>' +
        '<span class="badge b-muted">' + esc(slaRoot) + '</span></div>' +
        '<h2 style="font-size:19px">' + esc(l.nama_layanan) + '</h2></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        (validDrill.length && !q ? '<button type="button" class="btn btn-sm btn-outline" id="btnSubMenuBack">' + ic('arrowLeft', 'ic-sm') + ' Kembali</button>' : '') +
        '<button type="button" class="btn btn-sm btn-outline" data-submenu-rootdetail="' + esc(l.id_layanan) + '">Pelajari &amp; Ajukan ' + ic('arrowRight', 'ic-sm') + '</button></div></header>' +
        '<div class="subcat-crumb-bar">' +
        (q ? '<span style="color:var(--primary);font-weight:600">Hasil pencarian "' + esc(STATE._subMenuSearch) + '" pada ' + esc(l.kode_layanan || l.id_layanan) + '</span>'
          : trail.map(function (tr, idx) {
            var last = idx === trail.length - 1;
            if (last) return '<span style="font-weight:700;color:var(--text)">' + esc(tr.title) + '</span>';
            return '<button type="button" class="subcat-crumb-btn" data-submenu-crumb="' + idx + '">' + esc(tr.title) + '</button><span style="color:var(--text-2)">›</span>';
          }).join('')) +
        '</div>' +
        '<div class="subcat-grid">' + displayItems.map(function (it) {
          var n = it.node;
          var af = getAssetFlags(n);
          var slaTxt = (n.estimasi_sla_jam || l.estimasi_sla_jam) < 24
            ? ((n.estimasi_sla_jam || l.estimasi_sla_jam) + ' Jam')
            : (Math.round((n.estimasi_sla_jam || l.estimasi_sla_jam) / 24) + ' Hari Kerja');
          if (it.hasKids) {
            return '<button type="button" class="subcat-item" data-submenu-drill="' + esc(it.key) + '">' +
              '<div><div class="subcat-item-top"><span class="badge b-primary mono">Level ' + it.level + '</span><span class="badge b-muted">' + it.kidsCount + ' Sub-Menu</span></div>' +
              '<h3>' + esc(n.nama) + '</h3>' +
              '<p>Pilih dari ' + it.kidsCount + ' sub-menu di dalam kategori ' + esc(n.nama) + '.</p></div>' +
              '<div class="subcat-item-foot"><span style="color:var(--text-2);display:inline-flex;align-items:center;gap:5px">' + ic('route', 'ic-sm') + ' Buka Cabang</span>' +
              '<span style="color:var(--primary);font-weight:700;display:inline-flex;align-items:center;gap:4px">Pilih Menu ' + ic('arrowRight', 'ic-sm') + '</span></div></button>';
          }
          return '<button type="button" class="subcat-item" data-submenu-leaf="' + esc(it.key) + '">' +
            '<div><div class="subcat-item-top"><span class="badge b-muted mono">Level ' + it.level + '</span><span class="badge b-ok">' + esc(slaTxt) + '</span></div>' +
            (it.pathHint ? '<div style="font-size:11.5px;font-weight:600;color:var(--primary);margin-top:6px">' + esc(it.pathHint) + '</div>' : '') +
            '<h3>' + esc(n.nama) + '</h3>' +
            '<p>Layanan resmi ' + esc(n.nama) + ' Kecamatan Sukaresmi.</p></div>' +
            '<div class="subcat-item-foot"><div class="subcat-icons">' +
            '<span class="' + (af.video ? 'subcat-ic-on' : 'subcat-ic-off') + '" title="Video">' + ic('video', 'ic-sm') + '</span>' +
            '<span class="' + (af.pdf ? 'subcat-ic-on' : 'subcat-ic-off') + '" title="PDF">' + ic('fileText', 'ic-sm') + '</span>' +
            '<span class="' + (af.form ? 'subcat-ic-on' : 'subcat-ic-off') + '" title="Form">' + ic('listChecks', 'ic-sm') + '</span>' +
            '<span class="' + (af.roadmap ? 'subcat-ic-on' : 'subcat-ic-off') + '" title="Roadmap">' + ic('route', 'ic-sm') + '</span></div>' +
            '<span style="color:var(--primary);font-weight:700;display:inline-flex;align-items:center;gap:4px">Pelajari &amp; Ajukan ' + ic('arrowRight', 'ic-sm') + '</span></div></button>';
        }).join('') + '</div></article>'
        : '<div class="card empty-state"><div class="empty-ic">' + ic('search') + '</div><h3>Sub-layanan tidak ditemukan</h3><p style="margin:6px 0 14px">Coba kata kunci lain atau tampilkan kembali seluruh sub-layanan.</p><button type="button" class="btn btn-primary" id="btnResetSubMenu">Tampilkan Semua Sub-Layanan</button></div>') +
      '</div></section>' + pubFooter();
  }

  // ─── 3. FORMULIR PENGAJUAN ONLINE ─────────────────────────────────────────
  function viewAjukan(id) {
    var list = (STATE.katalog && STATE.katalog.layanan) || [];
    var l = list.find(function (x) { return x.id_layanan === id; }) || list[0];
    var subLabel = '';
    if (STATE._detailSubKey && Array.isArray(l.sub_layanan)) {
      (function findLbl(nodes, pref) {
        (nodes || []).forEach(function (n, idx) {
          var lbl = pref ? (pref + ' › ' + n.nama) : n.nama;
          if ((n.id || (n.kode || '') + '_' + idx + '_' + n.nama) === STATE._detailSubKey || n.id === STATE._detailSubKey) subLabel = lbl;
          if (!subLabel && Array.isArray(n.sub_layanan)) findLbl(n.sub_layanan, lbl);
        });
      })(l.sub_layanan, '');
    }
    return pubNavbar() +
      '<section class="section"><div class="container" style="max-width:780px">' +
      '<button class="btn btn-sm btn-outline" style="margin-bottom:14px" data-nav="detail" data-param="' + esc(l.id_layanan) + '">' + ic('arrowLeft', 'ic-sm') + ' Kembali ke Detail</button>' +
      '<div class="stepper"><div class="step active"><span class="num">1</span> Data Pemohon</div><div class="step active"><span class="num">2</span> Unggah Berkas</div><div class="step"><span class="num">3</span> Konfirmasi &amp; Kirim</div></div>' +
      '<form class="card" id="formAjukan" data-id="' + esc(l.id_layanan) + '" data-sub-label="' + esc(subLabel) + '">' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"><span class="badge b-primary">' + esc(l.kode_layanan) + '</span>' + (subLabel ? '<span class="badge b-info">Sub: ' + esc(subLabel) + '</span>' : '') + '</div>' +
      '<h1 style="font-size:24px;margin-bottom:4px">Pengajuan: ' + esc(l.nama_layanan) + (subLabel ? ' — ' + esc(subLabel) : '') + '</h1>' +
      '<p style="font-size:13.5px;color:var(--text-2);margin-bottom:20px">Data ini otomatis menjadi dasar pembuatan surat resmi melalui <b>gas-doc-engine</b>.</p>' +
      '<div class="form-grid">' +
      '<div class="form-group"><label>NIK (16 Digit) <span class="req">*</span></label><input class="input mono" name="nik" maxlength="16" placeholder="320519xxxxxxxxxx" required></div>' +
      '<div class="form-group"><label>Nama Lengkap (Sesuai KTP) <span class="req">*</span></label><input class="input" name="nama_pemohon" placeholder="Nama lengkap pemohon" required></div>' +
      '<div class="form-group"><label>Nomor WhatsApp Aktif <span class="req">*</span></label><input class="input" name="no_wa" placeholder="0812xxxxxxxx" required></div>' +
      '<div class="form-group"><label>Email Aktif</label><input class="input" type="email" name="email" placeholder="nama@email.com"></div></div>' +
      '<div class="form-group"><label>Alamat / Desa <span class="req">*</span></label><input class="input" name="alamat_desa" placeholder="Kp. ..., RT/RW, Desa ..., Kec. Sukaresmi" required></div>' +
      '<div class="form-group"><label>Catatan / Keperluan</label><textarea class="textarea" name="catatan_pemohon" rows="3" placeholder="Tuliskan keperluan singkat pengajuan..."></textarea></div>' +
      '<div class="form-group"><label>Unggah Berkas Persyaratan (PDF, JPG, PNG maks. 5 MB/file)</label>' +
      '<label class="dropzone">' + ic('upload', 'ic-lg') + '<div><strong>Seret berkas ke sini atau klik untuk memilih file</strong></div><small id="fileCountInfo">Belum ada berkas dipilih.</small>' +
      '<input id="inputBerkas" type="file" multiple accept=".pdf,.jpg,.jpeg,.png" class="hidden"></label></div>' +
      '<div class="alert-box alert-info" style="margin-bottom:18px">' + ic('bell', 'ic-sm') + '<span>Dengan mengirim permohonan, Anda menyetujui pengiriman update status otomatis via WhatsApp dan Email.</span></div>' +
      '<div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap">' +
      '<button type="button" class="btn btn-outline" data-nav="home">Batal</button>' +
      '<button type="submit" class="btn btn-primary btn-lg" id="btnSubmitAjukan">Kirim Permohonan ' + ic('arrowRight', 'ic-sm') + '</button></div></form></div></section>' + pubFooter();
  }

  // ─── 4. LACAK TIKET & UNDUH MULTI-FORMAT ──────────────────────────────────
  function viewLacak(tiketPrefill) {
    return pubNavbar() +
      '<section class="section"><div class="container" style="max-width:960px">' +
      '<div style="margin-bottom:20px"><span class="badge b-primary" style="margin-bottom:8px">Transparansi &amp; Validasi Resmi</span>' +
      '<h1 style="font-size:30px">Lacak Status Permohonan</h1>' +
      '<p style="color:var(--text-2);margin-top:4px">Pantau progres real-time mulai dari verifikasi, pembuatan surat otomatis, hingga dokumen terbit ber-QR eTTD.</p></div>' +
      '<form class="card" id="formLacak" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px">' +
      '<input class="input mono" id="inputTiketLacak" style="flex:1;min-width:220px" placeholder="Masukkan Nomor Tiket (cth. GS-2026-0042)" value="' + esc(tiketPrefill || 'GS-2026-0042') + '">' +
      '<button class="btn btn-primary" type="submit">Cek Status ' + ic('search', 'ic-sm') + '</button></form>' +
      (IS_DEMO ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px;font-size:12px;align-items:center"><span style="color:var(--text-2)">Contoh cepat:</span>' +
      '<button class="pill-tab" data-quick-tiket="GS-2026-0042">GS-2026-0042 (Selesai)</button>' +
      '<button class="pill-tab" data-quick-tiket="GS-2026-0043">GS-2026-0043 (Siap Surat)</button>' +
      '<button class="pill-tab" data-quick-tiket="GS-2026-0039">GS-2026-0039 (Revisi)</button></div>' : '') +
      '<div id="hasilLacak">' + skelTable(3) + '</div></div></section>' + pubFooter();
  }

  function renderHasilLacak(d) {
    var box = $('hasilLacak'); if (!box) return;
    if (!d) {
      box.innerHTML = '<div class="card empty-state"><div class="empty-ic">' + ic('search') + '</div><p>Nomor tiket belum dimasukkan atau tidak ditemukan.</p><button class="btn btn-outline" style="margin-top:12px" data-scroll="katalog">Ajukan Layanan Baru</button></div>';
      return;
    }
    var actionHtml = '';
    if (d.status_tahap === 'SELESAI') {
      var files = d.berkas_hasil || [{ format: 'pdf', nama: 'hasil.pdf' }];
      var extraBtns = files.filter(function (f) { return f.format !== 'pdf'; }).map(function (f) {
        return '<button class="btn btn-sm btn-outline" data-dl-fmt="' + esc(f.format.toUpperCase()) + '">' + esc(f.format.toUpperCase()) + '</button>';
      }).join('');
      actionHtml = '<div class="alert-box alert-ok" style="justify-content:space-between;flex-wrap:wrap;align-items:center;margin-top:14px">' +
        '<div><strong>Dokumen Hasil Telah Terbit (' + esc(d.nomor_surat || 'TERBIT') + ')</strong><br><small>Dilindungi QR eTTD &amp; Hash SHA-256.</small></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-sm btn-accent" data-dl-fmt="PDF">' + ic('download', 'ic-sm') + ' Unduh PDF</button>' + extraBtns +
        '<button class="btn btn-sm btn-outline" data-nav="verifikasi" data-param="' + esc(d.kode_verifikasi) + '">' + ic('qr', 'ic-sm') + ' Buka Verifikasi Pusat</button></div></div>';
    } else if (d.status_tahap === 'REVISI') {
      actionHtml = '<div class="alert-box alert-err" style="justify-content:space-between;flex-wrap:wrap;align-items:center;margin-top:14px">' +
        '<div><strong>Perlu Perbaikan Berkas:</strong> ' + esc(d.catatan_petugas) + '</div>' +
        '<button class="btn btn-sm btn-danger" id="btnReuploadRevisi" data-tiket="' + esc(d.no_tiket) + '">Perbaiki &amp; Unggah Ulang</button></div>';
    }
    box.innerHTML = '<div class="detail-grid">' +
      '<div style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="card"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center"><span class="mono" style="font-weight:700">' + esc(d.no_tiket) + '</span>' + badge(d.status_tahap) + '</div>' +
      '<h2 style="margin-top:8px;font-size:21px">' + esc(d.nama_layanan) + '</h2>' + actionHtml + '</div>' +
      '<div class="card"><h3 style="margin-bottom:14px">Riwayat Status Permohonan</h3><div class="timeline">' +
      (d.logs || []).map(function (lg) {
        return '<div class="tl-item"><div class="tl-dot" style="background:var(--primary-soft);color:var(--primary)">' + ic('check', 'ic-sm') + '</div>' +
          '<div class="tl-content"><div class="tl-head"><strong>' + esc(labelStatus(lg.status_baru)) + '</strong><span>' + esc(lg.waktu) + '</span></div>' +
          '<div class="tl-note">' + esc(lg.actor_nama) + ' (' + esc(lg.actor_role) + ') · ' + esc(lg.catatan) + '</div></div></div>';
      }).join('') + '</div></div></div>' +
      '<div style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="card"><h3 style="margin-bottom:10px;font-size:15px">Data Pemohon (Disamarkan)</h3>' +
      '<div style="font-size:13px;display:flex;flex-direction:column;gap:8px">' +
      '<div style="display:flex;justify-content:space-between"><span style="color:var(--text-2)">Nama</span><b>' + esc(d.nama_masked) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between"><span style="color:var(--text-2)">NIK</span><b class="mono">' + esc(d.nik_masked) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between"><span style="color:var(--text-2)">Desa</span><b>' + esc(d.alamat_desa) + '</b></div></div></div>' +
      '<div class="card"><h3 style="margin-bottom:10px;font-size:15px">Status Notifikasi</h3>' +
      ((d.notifs || []).length ? d.notifs.map(function (n) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid var(--border);border-radius:10px;margin-bottom:8px;font-size:12.5px">' +
          '<div><b>' + esc(n.kanal) + '</b><div style="color:var(--text-2);font-size:11.5px">' + esc(n.tujuan) + '</div></div>' + badge(n.status) + '</div>';
      }).join('') : '<small style="color:var(--text-2)">Belum ada log notifikasi.</small>') + '</div></div></div>';
    var ru = $('btnReuploadRevisi');
    if (ru) ru.onclick = function () { openRevisiModal(d.no_tiket); };
  }

  function openRevisiModal(noTiket) {
    $('modalRoot').innerHTML = '<div class="overlay" id="modalBg"><form class="modal" id="formRevisiUpload">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3>Perbaiki &amp; Unggah Ulang Berkas</h3><button type="button" class="btn btn-sm btn-ghost" id="btnCloseModal">' + ic('x') + '</button></div>' +
      '<p style="font-size:13px;color:var(--text-2);margin-bottom:12px">Tiket <b class="mono">' + esc(noTiket) + '</b>. Unggah berkas perbaikan agar petugas loket memeriksa ulang.</p>' +
      '<label class="dropzone" style="margin-bottom:14px">' + ic('upload', 'ic-lg') + '<div><strong>Pilih berkas perbaikan (.PDF/.JPG/.PNG)</strong></div><input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" class="hidden"></label>' +
      '<div class="form-group"><label>Catatan Perbaikan</label><textarea class="textarea" id="revNote" rows="2" placeholder="Sudah melampirkan foto KTP jelas dan pengantar desa berstempel."></textarea></div>' +
      '<div style="display:flex;justify-content:flex-end;gap:10px"><button type="button" class="btn btn-outline" id="btnCancelRev">Batal</button><button class="btn btn-primary" type="submit">Kirim Perbaikan</button></div></form></div>';
    $('btnCloseModal').onclick = $('btnCancelRev').onclick = closeModal;
    $('modalBg').onclick = function (e) { if (e.target.id === 'modalBg') closeModal(); };
    $('formRevisiUpload').onsubmit = function (e) {
      e.preventDefault();
      closeModal();
      toast('Perbaikan berkas untuk ' + noTiket + ' dikirim ke Petugas Loket.', 'ok');
    };
  }

  // ─── 5. VERIFIKASI PUSAT QR & HASH SHA-256 ────────────────────────────────
  function viewVerifikasi(kodePrefill) {
    return pubNavbar() +
      '<section class="section"><div class="container" style="max-width:600px">' +
      '<div class="card" style="text-align:center;margin-bottom:18px">' +
      '<div class="empty-ic" style="background:var(--primary-soft)">' + ic('qr', 'ic-lg') + '</div>' +
      '<h1 style="font-size:26px;margin-bottom:6px">Verifikasi Pusat Dokumen QR</h1>' +
      '<p style="color:var(--text-2);font-size:14px;margin-bottom:16px">Pindai kode QR pada dokumen resmi Kecamatan Sukaresmi untuk mengecek status SAH / DITARIK dan integritas SHA-256 PDF.</p>' +
      '<form id="formVerif" style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<input class="input mono" id="inputKodeVerif" style="flex:1;min-width:200px" placeholder="GSKR2026A8F91C4B7E2D" value="' + esc(kodePrefill || 'GSKR2026A8F91C4B7E2D') + '">' +
      '<button class="btn btn-primary" type="submit">Cek Keaslian</button></form></div>' +
      '<div id="hasilVerif"></div></div></section>' + pubFooter();
  }

  function renderHasilVerif(v) {
    var box = $('hasilVerif'); if (!box) return;
    if (!v.valid && v.status === 'TIDAK_DITEMUKAN') {
      box.innerHTML = '<div class="alert-box alert-err">' + ic('alert') + '<div><strong>DOKUMEN TIDAK VALID / TIDAK DITEMUKAN</strong><br>' + esc(v.message) + '</div></div>';
      return;
    }
    var ok = v.status === 'TERBIT';
    box.innerHTML = '<div class="card" style="padding:0;overflow:hidden">' +
      '<div style="background:' + (ok ? 'var(--ok-bg)' : 'var(--danger-bg)') + ';color:' + (ok ? 'var(--ok-text)' : 'var(--danger-text)') + ';padding:22px;text-align:center">' +
      ic(ok ? 'shieldCheck' : 'alert', 'ic-lg') + '<h2 style="color:inherit;margin-top:6px">' + (ok ? 'DOKUMEN SAH &amp; TERBIT' : 'DOKUMEN DITARIK / TIDAK VALID') + '</h2>' +
      (v.alasan ? '<p style="font-size:12.5px;margin-top:4px">Alasan penarikan: ' + esc(v.alasan) + '</p>' : '') + '</div>' +
      '<div style="padding:22px;display:flex;flex-direction:column;gap:10px;font-size:13.5px">' +
      '<div style="display:flex;justify-content:space-between;border-bottom:1px solid #F1F5F9;padding-bottom:8px"><span style="color:var(--text-2)">Kode Verifikasi</span><b class="mono">' + esc(v.kode_verifikasi) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;border-bottom:1px solid #F1F5F9;padding-bottom:8px"><span style="color:var(--text-2)">Nomor Surat Resmi</span><b class="mono">' + esc(v.nomor) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;border-bottom:1px solid #F1F5F9;padding-bottom:8px"><span style="color:var(--text-2)">Perihal / Layanan</span><b>' + esc(v.perihal) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;border-bottom:1px solid #F1F5F9;padding-bottom:8px"><span style="color:var(--text-2)">Instansi</span><b>' + esc(v.instansi) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;border-bottom:1px solid #F1F5F9;padding-bottom:8px"><span style="color:var(--text-2)">Tanggal Terbit</span><b>' + esc(v.terbit) + '</b></div>' +
      '<div style="margin-top:6px"><strong>Daftar Penanda Tangan:</strong>' +
      (v.penandatangan || []).map(function (p) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:var(--bg);border-radius:9px;margin-top:6px"><div><b>' + esc(p.nama) + '</b><div style="font-size:11.5px;color:var(--text-2)">' + esc(p.jabatan) + ' · ' + esc(p.waktu) + '</div></div><span class="badge ' + (p.metode === 'BYPASS' ? 'b-warn' : 'b-ok') + '">' + esc(p.metode === 'BYPASS' ? 'BYPASS ADMIN' : p.metode) + '</span></div>';
      }).join('') + '</div>' +
      (v.hash_pdf ? '<div style="margin-top:10px;padding-top:12px;border-top:1px solid var(--border)"><strong style="font-size:13px">Cek Keaslian File PDF Anda (Hitung SHA-256 Lokal)</strong>' +
      '<div class="mono" style="font-size:10.5px;color:var(--text-2);word-break:break-all;margin:4px 0 10px">Hash Tercatat: ' + esc(v.hash_pdf) + '</div>' +
      '<label class="dropzone" style="padding:12px">' + ic('upload', 'ic-sm') + ' <b>Seret / pilih file PDF untuk mencocokkan hash</b><input type="file" id="inputCekHash" accept=".pdf" class="hidden"></label><div id="hasilHash" style="margin-top:8px"></div></div>' : '') +
      '</div></div>';
    var inpHash = $('inputCekHash');
    if (inpHash) {
      inpHash.onchange = function () {
        var f = inpHash.files[0]; if (!f || !window.crypto || !crypto.subtle) return;
        f.arrayBuffer().then(function (buf) { return crypto.subtle.digest('SHA-256', buf); }).then(function (digest) {
          var hex = Array.from(new Uint8Array(digest)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
          var match = hex === String(v.hash_pdf || '').toLowerCase();
          $('hasilHash').innerHTML = '<div class="alert-box ' + (match ? 'alert-ok' : 'alert-err') + '">' + ic(match ? 'checkCircle' : 'alert', 'ic-sm') + '<span>' + (match ? 'File Asli &amp; Utuh (Hash SHA-256 cocok!).' : 'File Telah Dimodifikasi / Berbeda.') + '</span></div>';
        });
      };
    }
  }

  // ─── 6. LOGIN PORTAL INTERNAL ─────────────────────────────────────────────
  function viewLogin() {
    return '<div class="login-wrap">' +
      '<div class="login-left"><div><div class="brand"><div class="brand-mark">' + ic('building') + '</div>' +
      '<div class="brand-text"><strong>Pemerintah Kabupaten Garut</strong><span>Kecamatan Sukaresmi</span></div></div>' +
      '<h1>GAPURA SUKARESMI</h1><p>Ruang Kerja Terpadu Pelayanan Publik Kecamatan Sukaresmi — Verifikasi Loket, Pembuatan Surat Otomatis (gas-doc-engine), dan TTD PIN Multi-Pejabat.</p>' +
      '<div class="trust-chips"><span>RBAC Aman</span><span>TTE &amp; Verifikasi QR</span><span>Audit Real-Time</span></div></div>' +
      '<small style="opacity:.7">&copy; 2026 Kecamatan Sukaresmi · Google Apps Script REST API</small></div>' +
      '<div class="login-right"><form class="login-card" id="formLogin">' +
      '<span class="badge b-primary" style="margin-bottom:10px">Portal Internal</span>' +
      '<h2 style="font-size:24px">Masuk ke Akun Petugas</h2>' +
      '<p style="font-size:13px;color:var(--text-2);margin:4px 0 18px">Petugas Loket · Pejabat TTE · Sekmat · Camat · Admin</p>' +
      (IS_DEMO ? '<div class="alert-box alert-warn" style="margin-bottom:14px">' + ic('sparkles', 'ic-sm') + '<span>Mode Pratinjau: pilih peran lalu klik Masuk.</span></div>' +
      '<div class="form-group"><label>Simulasi Peran</label><select class="select" id="demoRoleEmail">' +
      '<option value="admin@sukaresmi.garutkab.go.id">Super Admin</option>' +
      '<option value="rizal.loket@sukaresmi.garutkab.go.id">Petugas Loket / Operator DE</option>' +
      '<option value="sekmat@sukaresmi.garutkab.go.id">Sekmat (Penanda Tangan Slot 1)</option>' +
      '<option value="camat@sukaresmi.garutkab.go.id">Camat (Penanda Tangan Slot 2)</option></select></div>' :
      '<div class="form-group"><label>Email Dinas / NIP <span class="req">*</span></label><input class="input" id="loginEmail" required placeholder="nama@sukaresmi.garutkab.go.id"></div>' +
      '<div class="form-group"><label>Kata Sandi <span class="req">*</span></label><div class="pass-wrap"><input class="input" id="loginPass" type="password" required placeholder="••••••••"><button type="button" class="pass-eye" id="btnEyePass" aria-label="Tampilkan sandi">' + ic('eye', 'ic-sm') + '</button></div></div>' +
      '<label style="display:flex;align-items:center;gap:7px;font-size:12.5px;color:var(--text-2);margin-bottom:12px"><input type="checkbox" checked> Ingat sesi saya</label>') +
      '<button class="btn btn-primary btn-lg btn-sq" style="width:100%;margin-top:6px" type="submit" id="btnLogin">Masuk ' + ic('arrowRight', 'ic-sm') + '</button>' +
      '<div style="text-align:center;margin-top:16px"><button type="button" class="btn btn-ghost btn-sm" data-nav="home">' + ic('arrowLeft', 'ic-sm') + ' Kembali ke Portal Warga</button></div>' +
      '</form></div></div>';
  }

  // ─── INTERNAL SHELL ───────────────────────────────────────────────────────
  function internalShell(title, subtitle, bodyHtml) {
    if (!STATE.user) { nav('login'); return ''; }
    var u = STATE.user, r = STATE.route, b = STATE.bootBadge;
    var initials = (u.nama || 'U').split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
    var hasUnread = (b.baru + b.menungguTtd) > 0;
    return '<div class="shell">' +
      '<aside class="sidebar" id="sidebar">' +
      '<div class="brand" data-nav="home"><div class="brand-mark">' + ic('building') + '</div><div class="brand-text"><strong>GAPURA SUKARESMI</strong><span>Kec. Sukaresmi • Garut</span></div></div>' +
      '<nav class="side-nav">' +
      '<a class="side-link ' + (r === 'dashboard' ? 'active' : '') + '" data-nav="dashboard">' + ic('layout', 'ic-sm') + ' Dashboard Eksekutif</a>' +
      '<a class="side-link ' + (r === 'loket' ? 'active' : '') + '" data-nav="loket">' + ic('inbox', 'ic-sm') + ' Antrean Loket ' + (b.baru ? '<span class="cnt">' + b.baru + '</span>' : '') + '</a>' +
      '<a class="side-link ' + (r === 'doc-engine' ? 'active' : '') + '" data-nav="doc-engine">' + ic('sparkles', 'ic-sm') + ' Buat Surat (Doc Engine) ' + (b.siapSurat ? '<span class="cnt">' + b.siapSurat + '</span>' : '') + '</a>' +
      '<a class="side-link ' + (r === 'ttd' ? 'active' : '') + '" data-nav="ttd">' + ic('penTool', 'ic-sm') + ' Antrean TTD &amp; PIN ' + (b.menungguTtd ? '<span class="cnt">' + b.menungguTtd + '</span>' : '') + '</a>' +
      '<div class="side-div"></div>' +
      '<a class="side-link ' + (r === 'admin' && STATE.adminTab === 'layanan' ? 'active' : '') + '" data-admin-tab="layanan">' + ic('fileText', 'ic-sm') + ' Master Pelayanan</a>' +
      '<a class="side-link ' + (r === 'admin' && STATE.adminTab === 'template' ? 'active' : '') + '" data-admin-tab="template">' + ic('sparkles', 'ic-sm') + ' Template Dokumen</a>' +
      '<a class="side-link ' + (r === 'admin' && STATE.adminTab === 'pejabat' ? 'active' : '') + '" data-admin-tab="pejabat">' + ic('users', 'ic-sm') + ' Pejabat &amp; RBAC</a>' +
      '<a class="side-link ' + (r === 'admin' && STATE.adminTab === 'notif' ? 'active' : '') + '" data-admin-tab="notif">' + ic('bell', 'ic-sm') + ' Notifikasi WA &amp; Email</a>' +
      '<a class="side-link ' + (r === 'admin' && STATE.adminTab === 'audit' ? 'active' : '') + '" data-admin-tab="audit">' + ic('history', 'ic-sm') + ' Log Audit</a>' +
      '</nav>' +
      '<div class="side-user"><div class="side-user-row"><div class="avatar">' + esc(initials) + '</div>' +
      '<div style="font-size:12px;min-width:0"><strong style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(u.nama) + '</strong><span style="opacity:.75">' + esc(u.role) + '</span></div></div>' +
      '<div style="display:flex;gap:6px"><button class="btn btn-sm btn-outline-light" style="flex:1;padding:0 8px" id="btnAturPin">' + ic('key', 'ic-sm') + ' Atur PIN</button>' +
      '<button class="btn btn-sm btn-outline-light" style="flex:1;padding:0 8px;color:#FCA5A5;border-color:rgba(252,165,165,0.35)" id="btnLogout">' + ic('logout', 'ic-sm') + ' Keluar</button></div></div>' +
      '</aside>' +
      '<div class="main-col"><header class="topbar">' +
      '<div style="display:flex;align-items:center;gap:10px"><button class="mob-only btn btn-sm btn-outline" id="btnSideToggle">' + ic('menu', 'ic-sm') + '</button>' +
      '<div><h1>' + esc(title) + '</h1><small>' + esc(subtitle) + '</small></div></div>' +
      '<div style="display:flex;align-items:center;gap:10px">' +
      '<button class="bell-btn" title="Antrean baru &amp; menunggu TTD" data-nav="loket">' + ic('bell', 'ic-sm') + (hasUnread ? '<span class="bell-dot"></span>' : '') + '</button>' +
      '<span class="badge b-gold">' + esc(u.role) + '</span>' +
      '<button class="btn btn-sm btn-outline" data-nav="home">Portal Warga</button></div></header>' +
      '<main class="main-pad">' + (IS_DEMO ? '<div class="alert-box alert-warn" style="margin-bottom:16px">' + ic('sparkles', 'ic-sm') + '<span>Mode Pratinjau Lokal aktif — perubahan tersimpan sementara di memori browser.</span></div>' : '') +
      bodyHtml + '</main></div></div>';
  }

  function openAturPinModal() {
    $('modalRoot').innerHTML = '<div class="overlay" id="modalBg"><form class="modal" id="formAturPin">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3>Atur / Ganti PIN TTD 6 Digit</h3><button type="button" class="btn btn-sm btn-ghost" id="btnCloseModal">' + ic('x') + '</button></div>' +
      '<p style="font-size:13px;color:var(--text-2);margin-bottom:10px">PIN digunakan saat menandatangani surat resmi atas nama <b>' + esc((STATE.user || {}).email) + '</b> (disimpan sebagai hash SHA-256 + salt).</p>' +
      '<div class="pin-row">' + [0,1,2,3,4,5].map(function () { return '<input class="pin-box set-pin-box" type="password" inputmode="numeric" maxlength="1" autocomplete="off">'; }).join('') + '</div>' +
      '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px"><button type="button" class="btn btn-outline" id="btnCancelSetPin">Batal</button><button type="submit" class="btn btn-primary">Simpan PIN</button></div></form></div>';
    var boxes = Array.from(document.querySelectorAll('.set-pin-box'));
    boxes[0].focus();
    boxes.forEach(function (bx, i) {
      bx.oninput = function () { if (bx.value && i < 5) boxes[i + 1].focus(); };
      bx.onkeydown = function (e) { if (e.key === 'Backspace' && !bx.value && i > 0) boxes[i - 1].focus(); };
    });
    $('btnCloseModal').onclick = $('btnCancelSetPin').onclick = closeModal;
    $('modalBg').onclick = function (e) { if (e.target.id === 'modalBg') closeModal(); };
    $('formAturPin').onsubmit = function (e) {
      e.preventDefault();
      var pin = boxes.map(function (b) { return b.value; }).join('');
      api('de.pin.atur', { pin: pin }).then(function (r) { closeModal(); toast(r.message || 'PIN disimpan.', 'ok'); }).catch(function (err) { toast(err.message, 'err'); });
    };
  }

  // ─── 7. DASHBOARD EKSEKUTIF (CAMAT & SEKMAT) ──────────────────────────────
  function viewDashboard() {
    var periods = ['Hari Ini', '7 Hari', '30 Hari', 'Triwulan'];
    return internalShell('Dashboard Eksekutif Pelayanan', 'Kecamatan Sukaresmi, Kab. Garut — Monitoring 12 Layanan Real-Time',
      '<div class="filter-row" style="margin-bottom:16px"><div class="pill-tabs">' +
      periods.map(function (pr) { return '<button class="pill-tab ' + (STATE.dashPeriode === pr ? 'active' : '') + '" data-period="' + pr + '">' + pr + '</button>'; }).join('') +
      '</div><button class="btn btn-sm btn-outline" onclick="window.print()">' + ic('download', 'ic-sm') + ' Unduh Laporan PDF</button></div>' +
      '<div id="dashBody">' + skelTable(4) + '</div>');
  }

  function renderDashData(d) {
    var box = $('dashBody'); if (!box) return;
    var maxBar = Math.max.apply(null, (d.by_layanan || []).map(function (x) { return x.jumlah; }).concat([1]));
    var barsHtml = (d.by_layanan || []).map(function (x, i) {
      var h = Math.max(12, Math.round((x.jumlah / maxBar) * 150));
      var col = i === 0 ? '#D4A017' : (i < 3 ? '#1B4332' : '#2D6A4F');
      return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:26px">' +
        '<span style="font-size:10.5px;font-weight:700;color:var(--text)">' + x.jumlah + '</span>' +
        '<div style="width:100%;height:' + h + 'px;background:' + col + ';border-radius:6px 6px 0 0;opacity:' + (i === 0 ? 1 : 0.85) + '"></div>' +
        '<span style="font-size:10px;color:var(--text-2);font-weight:600">' + esc(x.kode) + '</span></div>';
    }).join('');
    box.innerHTML =
      '<div class="kpi-grid">' +
      '<div class="kpi-card"><div class="k-top"><span>Total Permohonan (' + esc(STATE.dashPeriode) + ')</span><div class="ic-chip chip-green" style="width:32px;height:32px">' + ic('fileText', 'ic-sm') + '</div></div><b>' + esc(d.total) + '</b><span class="badge b-ok">+14% tren</span></div>' +
      '<div class="kpi-card"><div class="k-top"><span>Tingkat Penyelesaian</span><div class="ic-chip chip-green" style="width:32px;height:32px">' + ic('checkCircle', 'ic-sm') + '</div></div><b>' + esc(d.persen_selesai) + '%</b><span class="badge b-ok">Sesuai Target</span></div>' +
      '<div class="kpi-card"><div class="k-top"><span>Rata-rata Waktu SLA</span><div class="ic-chip chip-blue" style="width:32px;height:32px">' + ic('clock', 'ic-sm') + '</div></div><b>1,4 Hari</b><span class="badge b-ok">Sesuai Standar</span></div>' +
      '<div class="kpi-card"><div class="k-top"><span>Antrean Buat Surat &amp; TTD</span><div class="ic-chip chip-gold" style="width:32px;height:32px">' + ic('penTool', 'ic-sm') + '</div></div><b>' + (Number(d.siap_surat || 0) + Number(d.menunggu_ttd || 0)) + '</b><span class="badge b-warn">Perlu Tinjauan</span></div></div>' +
      '<div class="chart-grid">' +
      '<div class="card"><h3 style="margin-bottom:4px">Volume Permohonan per 12 Jenis Layanan</h3><small style="color:var(--text-2)">Layanan tertinggi disorot emas (#D4A017).</small><div style="display:flex;align-items:flex-end;gap:8px;height:210px;margin-top:18px;overflow-x:auto">' + barsHtml + '</div></div>' +
      '<div class="card"><h3 style="margin-bottom:14px">Status Penyelesaian &amp; Kepatuhan SLA</h3>' +
      '<div style="display:grid;place-items:center;margin:10px 0 18px"><svg width="160" height="160" viewBox="0 0 36 36">' +
      '<circle cx="18" cy="18" r="14" fill="none" stroke="#E5E7EB" stroke-width="4.5"></circle>' +
      '<circle cx="18" cy="18" r="14" fill="none" stroke="#166534" stroke-width="4.5" stroke-dasharray="66 100"></circle>' +
      '<circle cx="18" cy="18" r="14" fill="none" stroke="#1D4ED8" stroke-width="4.5" stroke-dasharray="14 100" stroke-dashoffset="-66"></circle>' +
      '<circle cx="18" cy="18" r="14" fill="none" stroke="#D4A017" stroke-width="4.5" stroke-dasharray="10 100" stroke-dashoffset="-80"></circle>' +
      '<text x="18" y="19" text-anchor="middle" font-size="5" font-weight="800" fill="#111827">' + esc(d.persen_selesai) + '%</text>' +
      '<text x="18" y="23" text-anchor="middle" font-size="2.6" fill="#6B7280">Selesai</text></svg></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><span class="badge b-ok">Selesai: 75,4%</span><span class="badge b-info">Siap TTD: 12,5%</span><span class="badge b-warn">Verifikasi: 7,6%</span><span class="badge b-err">Revisi: 4,5%</span></div></div></div>' +
      '<div class="table-wrap"><div style="padding:16px 18px;display:flex;justify-content:space-between;align-items:center"><h3>Monitoring Tiket Prioritas &amp; Mendekati SLA</h3><button class="btn btn-sm btn-outline" data-nav="loket">Lihat Antrean ' + ic('arrowRight', 'ic-sm') + '</button></div>' +
      '<table><thead><tr><th>No. Tiket</th><th>Pemohon</th><th>Layanan</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
      ((d.prioritas || []).length ? d.prioritas.map(function (r) {
        return '<tr><td class="mono" style="font-weight:700">' + esc(r.no_tiket) + '</td><td><b>' + esc(r.nama_pemohon) + '</b><div style="font-size:11.5px;color:var(--text-2)">' + esc(r.alamat_desa) + '</div></td><td>' + esc(r.nama_layanan) + '</td><td>' + badge(r.status_tahap) + '</td><td><button class="btn btn-sm btn-outline" data-nav="loket">Tinjau</button></td></tr>';
      }).join('') : '<tr><td colspan="5" class="empty-state">Tidak ada tiket tertunda.</td></tr>') + '</tbody></table></div>';
  }

  // ─── 8. ANTREAN LOKET & VERIFIKASI TTE (Sesuai Referensi) ─────────────────
  function viewLoket() {
    var counts = STATE._loketCounts || { SEMUA: 0, BARU: 0, REVISI: 0, SIAP_SURAT: 0, MENUNGGU_TTD: 0, SELESAI: 0 };
    var tabs = [
      ['SEMUA', 'Semua (' + counts.SEMUA + ')'],
      ['BARU', 'Baru (' + counts.BARU + ')'],
      ['REVISI', 'Perlu Revisi (' + counts.REVISI + ')'],
      ['SIAP_SURAT', 'Siap Buat Surat (' + counts.SIAP_SURAT + ')'],
      ['MENUNGGU_TTD', 'Menunggu TTD (' + counts.MENUNGGU_TTD + ')'],
      ['SELESAI', 'Selesai (' + counts.SELESAI + ')']
    ];
    var lyns = (STATE.katalog && STATE.katalog.layanan) || [];
    return internalShell('Antrean Loket & Verifikasi TTE', 'Portal Internal · Ruang Kerja Petugas',
      '<div class="filter-row"><div class="pill-tabs" id="loketTabRow">' + tabs.map(function (t) {
        return '<button class="pill-tab ' + (STATE.loketTab === t[0] ? 'active' : '') + '" data-ltab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
      '<div class="search-box" style="min-width:190px">' + ic('search', 'ic-sm') + '<input id="loketSearch" placeholder="No. Tiket / NIK / Nama..." value="' + esc(STATE.loketQ) + '"></div>' +
      '<select class="select" id="loketLynFilter" style="height:36px;width:auto;min-width:170px"><option value="">Semua 12 Layanan</option>' +
      lyns.map(function (l) { return '<option value="' + esc(l.id_layanan) + '"' + (STATE.loketLyn === l.id_layanan ? ' selected' : '') + '>' + esc(l.id_layanan) + ' · ' + esc(l.kode_layanan) + '</option>'; }).join('') + '</select>' +
      '<button class="btn btn-sm btn-outline" id="btnExportLoket">' + ic('download', 'ic-sm') + ' Export CSV</button>' +
      '<button class="btn btn-sm btn-outline" id="btnToggleSkelLoket">' + ic('clock', 'ic-sm') + ' Skeleton</button></div></div>' +
      '<div id="loketTable">' + skelTable(6) + '</div>');
  }

  function slaBadgeFor(r) {
    if (r.status_tahap === 'SELESAI') return '<span class="badge b-ok">Terpenuhi</span>';
    if (r.status_tahap === 'REVISI') return '<span class="badge b-muted">Menunggu Warga</span>';
    if (r.status_tahap === 'MENUNGGU_TTD') return '<span class="badge b-warn">Mendekati (21j)</span>';
    if (r.status_tahap === 'DISETUJUI_LOKET' || r.status_tahap === 'PEMBUATAN_DOKUMEN') return '<span class="badge b-warn">Mendekati (18j)</span>';
    return '<span class="badge b-ok">Aman (2j)</span>';
  }

  function renderLoketTable(rows) {
    var box = $('loketTable'); if (!box) return;
    STATE._lastLoketRows = rows;
    // Perbarui counter tab dari dataset penuh saat filter SEMUA atau inisialisasi
    if (STATE.loketTab === 'SEMUA' && !STATE.loketQ && !STATE.loketLyn) {
      STATE._loketCounts = {
        SEMUA: rows.length,
        BARU: rows.filter(function (x) { return x.status_tahap === 'BARU'; }).length,
        REVISI: rows.filter(function (x) { return x.status_tahap === 'REVISI'; }).length,
        SIAP_SURAT: rows.filter(function (x) { return x.status_tahap === 'DISETUJUI_LOKET' || x.status_tahap === 'PEMBUATAN_DOKUMEN'; }).length,
        MENUNGGU_TTD: rows.filter(function (x) { return x.status_tahap === 'MENUNGGU_TTD'; }).length,
        SELESAI: rows.filter(function (x) { return x.status_tahap === 'SELESAI'; }).length
      };
      var tr = $('loketTabRow');
      if (tr) {
        var c = STATE._loketCounts;
        tr.innerHTML = [['SEMUA','Semua ('+c.SEMUA+')'],['BARU','Baru ('+c.BARU+')'],['REVISI','Perlu Revisi ('+c.REVISI+')'],['SIAP_SURAT','Siap Buat Surat ('+c.SIAP_SURAT+')'],['MENUNGGU_TTD','Menunggu TTD ('+c.MENUNGGU_TTD+')'],['SELESAI','Selesai ('+c.SELESAI+')']].map(function (t) {
          return '<button class="pill-tab ' + (STATE.loketTab === t[0] ? 'active' : '') + '" data-ltab="' + t[0] + '">' + t[1] + '</button>';
        }).join('');
      }
    }
    if (!rows.length) {
      box.innerHTML = '<div class="card empty-state"><div class="empty-ic">' + ic('inbox') + '</div><h3>Tidak ada permohonan pada tab antrean ini.</h3><p style="margin:6px 0 12px">Coba ubah kata kunci pencarian atau reset filter layanan.</p><button class="btn btn-outline" data-ltab="SEMUA">Lihat Semua Tiket</button></div>';
      return;
    }
    box.innerHTML = '<div class="table-wrap"><table><thead><tr><th>No. Tiket</th><th>Pemohon</th><th>Jenis Layanan</th><th>Tanggal Masuk</th><th>SLA</th><th>Status</th><th style="text-align:right">Aksi</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var btn;
        if (r.status_tahap === 'DISETUJUI_LOKET' || r.status_tahap === 'PEMBUATAN_DOKUMEN') btn = '<button class="btn btn-sm btn-primary" data-periksa="' + esc(r.no_tiket) + '" data-dmode="docengine">Buat Surat</button>';
        else if (r.status_tahap === 'MENUNGGU_TTD') btn = '<button class="btn btn-sm btn-accent" data-periksa="' + esc(r.no_tiket) + '" data-dmode="tte">Proses TTE</button>';
        else if (r.status_tahap === 'SELESAI') btn = '<button class="btn btn-sm btn-outline" data-periksa="' + esc(r.no_tiket) + '" data-dmode="tte">Detail</button>';
        else btn = '<button class="btn btn-sm btn-primary" data-periksa="' + esc(r.no_tiket) + '" data-dmode="loket">Periksa</button>';
        return '<tr><td class="mono" style="font-weight:700;color:var(--primary)">' + esc(r.no_tiket) + '</td><td><b>' + esc(r.nama_pemohon) + '</b><div style="font-size:11.5px;color:var(--text-2)">' + esc(r.alamat_desa) + '</div></td><td>' + esc(r.nama_layanan) + ' (' + esc(r.id_layanan) + ')</td><td style="font-size:12.5px;color:var(--text-2)">' + esc(r.tgl_pengajuan) + '</td><td>' + slaBadgeFor(r) + '</td><td>' + badge(r.status_tahap) + '</td><td style="text-align:right">' + btn + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<div class="table-foot"><span>Menampilkan 1–' + rows.length + ' dari ' + rows.length + ' permohonan</span>' +
      '<div class="pg-row"><button class="pg-btn" type="button">Sebelumnya</button><button class="pg-btn active" type="button">1</button><button class="pg-btn" type="button">Berikutnya</button></div></div></div>';
  }

  function openDrawerPeriksa(noTiket, initMode) {
    Promise.all([api('permohonan.list', { q: noTiket }), api('de.template.list')]).then(function (allRes) {
      var r = (allRes[0] || []).find(function (x) { return x.no_tiket === noTiket; }); if (!r) return;
      var tpls = allRes[1] || [];
      var curMode = initMode || (r.status_tahap === 'MENUNGGU_TTD' ? 'tte' : ((r.status_tahap === 'DISETUJUI_LOKET' || r.status_tahap === 'PEMBUATAN_DOKUMEN') ? 'docengine' : 'loket'));
      $('modalRoot').innerHTML = '<div class="overlay overlay-drawer" id="modalBg"><div class="drawer">' +
        '<div class="drawer-head"><div><div style="display:flex;align-items:center;gap:8px"><span class="mono" style="font-weight:700;color:var(--primary)">' + esc(r.no_tiket) + '</span>' + badge(r.status_tahap) + '</div><div style="font-size:13px;color:var(--text-2);margin-top:3px">' + esc(r.nama_layanan) + '</div></div><button class="btn btn-sm btn-ghost" id="btnCloseModal">' + ic('x') + '</button></div>' +
        '<div class="drawer-body">' +
        '<div class="role-switch-bar"><span style="font-size:12px;font-weight:600;color:var(--primary-soft-text)">Tampilan Peran:</span><div style="display:flex;gap:5px;flex-wrap:wrap">' +
        '<button type="button" class="pill-tab ' + (curMode === 'loket' ? 'active' : '') + '" data-swmode="loket">Loket</button>' +
        '<button type="button" class="pill-tab ' + (curMode === 'docengine' ? 'active' : '') + '" data-swmode="docengine">Buat Surat (DE)</button>' +
        '<button type="button" class="pill-tab ' + (curMode === 'tte' ? 'active' : '') + '" data-swmode="tte">Pejabat TTE</button></div></div>' +
        '<div class="card" style="background:var(--bg);padding:14px;font-size:13px"><strong style="display:block;margin-bottom:8px">Data Pemohon</strong><div class="form-grid" style="gap:8px"><div><small style="color:var(--text-2)">Nama</small><div><b>' + esc(r.nama_pemohon) + '</b></div></div><div><small style="color:var(--text-2)">NIK</small><div class="mono"><b>' + esc(r.nik) + '</b></div></div><div><small style="color:var(--text-2)">Desa Asal</small><div>' + esc(r.alamat_desa) + '</div></div><div><small style="color:var(--text-2)">WhatsApp</small><div class="mono" style="color:var(--primary)">' + esc(r.no_wa) + '</div></div></div><div style="margin-top:8px;color:var(--text-2)"><b>Catatan:</b> ' + esc(r.catatan_pemohon || '-') + '</div></div>' +
        '<div><strong style="font-size:13px">Berkas Persyaratan Terunggah (' + (r.berkas || []).length + ')</strong>' +
        ((r.berkas || []).map(function (b) { return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid var(--border);border-radius:8px;margin-top:6px;font-size:12.5px"><span>' + ic('fileText', 'ic-sm') + ' ' + esc(b.nama) + '</span><span class="badge b-ok">Terverifikasi</span></div>'; }).join('') || '<div style="font-size:12.5px;color:var(--text-2);margin-top:4px">Tidak ada lampiran.</div>') + '</div>' +
        '<div id="paneLoket" class="' + (curMode === 'loket' ? '' : 'hidden') + '" style="border-top:1px solid var(--border);padding-top:14px"><div class="form-group"><label>Catatan Verifikasi / Disposisi</label><textarea class="textarea" id="catLoket" rows="3" placeholder="Tulis catatan kelengkapan berkas atau instruksi revisi..."></textarea></div><label style="display:flex;gap:8px;align-items:center;font-size:12.5px;color:var(--text-2);margin-bottom:14px"><input type="checkbox" id="chkAutoNotif" checked> Kirim update otomatis via WA &amp; Email</label><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><button class="btn btn-danger-outline btn-sq" id="btnRevisiLoket">Minta Revisi / Tolak</button><button class="btn btn-primary btn-sq" id="btnApproveLoket">Teruskan ke Pejabat TTE ' + ic('arrowRight', 'ic-sm') + '</button></div></div>' +
        '<div id="paneDocEngine" class="' + (curMode === 'docengine' ? '' : 'hidden') + '" style="border-top:1px solid var(--border);padding-top:14px"><div class="alert-box alert-info" style="margin-bottom:12px">' + ic('sparkles', 'ic-sm') + '<span>Diisi otomatis (prefill) dari Tiket <b class="mono">' + esc(r.no_tiket) + '</b> — Database Permohonan</span></div><div class="form-group"><label>Template Resmi (DE_Template)</label><select class="select" id="drwTpl">' + tpls.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.id) + ' · ' + esc(x.nama) + '</option>'; }).join('') + '</select></div><div class="form-group"><label class="mono">{{PERIHAL}}</label><input class="input" id="drwPerihal" value="' + esc(r.nama_layanan + (r.catatan_pemohon ? ' — ' + r.catatan_pemohon : '')) + '"></div><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><button class="btn btn-outline btn-sq" id="btnOpenFullDe">Editor Penuh</button><button class="btn btn-primary btn-sq" id="btnDrwAjukanTtd">Ajukan TTD ' + ic('arrowRight', 'ic-sm') + '</button></div></div>' +
        '<div id="paneTte" class="' + (curMode === 'tte' ? '' : 'hidden') + '" style="border-top:1px solid var(--border);padding-top:14px"><div class="alert-box alert-warn" style="margin-bottom:12px">' + ic('penTool', 'ic-sm') + '<span>Draf siap ditandatangani dengan Login Google + PIN 6 digit (terkunci 15 menit bila salah 5×).</span></div><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><button class="btn btn-outline btn-sq" data-nav="ttd">Buka Antrean TTD</button><button class="btn btn-accent btn-sq" id="btnDrwSignNow">Setujui &amp; Tanda Tangani</button></div></div>' +
        '</div></div></div>';
      $('btnCloseModal').onclick = closeModal;
      $('modalBg').onclick = function (e) { if (e.target.id === 'modalBg') closeModal(); };
      document.querySelectorAll('[data-swmode]').forEach(function (b) {
        b.onclick = function () {
          var m = b.dataset.swmode;
          document.querySelectorAll('[data-swmode]').forEach(function (x) { x.classList.toggle('active', x.dataset.swmode === m); });
          $('paneLoket').classList.toggle('hidden', m !== 'loket');
          $('paneDocEngine').classList.toggle('hidden', m !== 'docengine');
          $('paneTte').classList.toggle('hidden', m !== 'tte');
        };
      });
      var proses = function (st, lanjutDe) {
        api('permohonan.aksiLoket', { no_tiket: r.no_tiket, status_baru: st, catatan: ($('catLoket') ? $('catLoket').value.trim() : ''), kirimNotif: $('chkAutoNotif') ? $('chkAutoNotif').checked : true }).then(function () {
          closeModal(); toast('Status ' + r.no_tiket + ' → ' + labelStatus(st) + '.', 'ok'); refreshBoot();
          if (lanjutDe) { STATE.deTiketId = r.no_tiket; nav('doc-engine', r.no_tiket); } else render();
        }).catch(function (e) { toast(e.message, 'err'); });
      };
      $('btnRevisiLoket').onclick = function () { proses('REVISI', false); };
      $('btnApproveLoket').onclick = function () { proses('DISETUJUI_LOKET', true); };
      $('btnOpenFullDe').onclick = function () { closeModal(); STATE.deTiketId = r.no_tiket; nav('doc-engine', r.no_tiket); };
      $('btnDrwAjukanTtd').onclick = function () {
        api('de.dokumen.buatDariTiket', { no_tiket: r.no_tiket, templateId: $('drwTpl').value, dataIsian: { PERIHAL: $('drwPerihal').value.trim(), ISI: 'Surat resmi otomatis dari data permohonan ' + r.no_tiket }, ajukanTtd: true })
          .then(function () { closeModal(); toast('Draf diajukan ke Penanda Tangan (MENUNGGU_TTD).', 'ok'); refreshBoot(); nav('ttd'); }).catch(function (e) { toast(e.message, 'err'); });
      };
      $('btnDrwSignNow').onclick = function () { closeModal(); nav('ttd'); };
    });
  }

  // ─── 9. PEMBUAT SURAT OTOMATIS (gas-doc-engine) ───────────────────────────
  function viewDocEngine() {
    return internalShell('Pembuatan Surat Otomatis (gas-doc-engine)', 'Prefill otomatis data pemohon → Pratinjau Draf → Multi-Slot TTD PIN',
      '<div id="deBody">' + skelTable(4) + '</div>');
  }

  function renderDocEngine(tikets, templates, pejabat) {
    var box = $('deBody'); if (!box) return;
    var siap = tikets.filter(function (t) { return t.status_tahap === 'DISETUJUI_LOKET' || t.status_tahap === 'PEMBUATAN_DOKUMEN'; });
    var active = siap.find(function (t) { return t.no_tiket === (STATE.param || STATE.deTiketId); }) || siap[0];
    if (!active) {
      box.innerHTML = '<div class="card empty-state"><div class="empty-ic">' + ic('sparkles') + '</div><h3>Belum ada permohonan siap dibuatkan surat</h3><p style="margin:6px 0 14px">Approve berkas warga terlebih dahulu di menu Antrean Loket.</p><button class="btn btn-primary" data-nav="loket">Buka Antrean Loket</button></div>';
      return;
    }
    var tpl = templates.find(function (x) { return x.kode === active.kode_layanan; }) || templates[0];
    var draftKey = 'de_draft_' + active.no_tiket;
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(draftKey) || '{}'); } catch (e) {}
    var perihalDef = saved.perihal || (active.nama_layanan + (active.catatan_pemohon ? ' — ' + active.catatan_pemohon : ''));
    var isiDef = saved.isi || ('Berdasarkan surat pengantar desa dan hasil verifikasi berkas permohonan ' + active.no_tiket + ', bersama ini kami menerangkan bahwa warga tersebut di atas benar merupakan penduduk Kecamatan Sukaresmi dan memenuhi persyaratan untuk diterbitkan ' + active.nama_layanan + '.');

    box.innerHTML =
      '<div class="alert-box alert-info" style="justify-content:space-between;flex-wrap:wrap;align-items:center;margin-bottom:18px">' +
      '<div><strong>Data Dasar Terisi Otomatis dari Permohonan ' + esc(active.no_tiket) + '</strong> <span class="badge b-ok" id="badgeAutoSave">Auto-Saved Draf</span><br><small>Template: <b>' + esc(tpl.nama) + ' v' + esc(tpl.versi) + ' • ' + esc(tpl.engine.toUpperCase()) + '</b> (makeCopy aman, master tidak tersentuh).</small></div>' +
      '<select class="select" id="pickTiketDe" style="max-width:260px;height:36px">' + siap.map(function (t) { return '<option value="' + esc(t.no_tiket) + '"' + (t.no_tiket === active.no_tiket ? ' selected' : '') + '>' + esc(t.no_tiket) + ' — ' + esc(t.nama_pemohon) + '</option>'; }).join('') + '</select></div>' +
      '<div class="de-grid"><div style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3>1. Template &amp; Data Database Pemohon</h3><span class="badge b-ok">Dari Database Pemohon</span></div>' +
      '<select class="select" id="pickTplDe" style="margin-bottom:12px">' + templates.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === tpl.id ? ' selected' : '') + '>' + esc(x.id) + ' · ' + esc(x.nama) + ' (' + esc(x.engine) + ' · v' + esc(x.versi) + ')</option>'; }).join('') + '</select>' +
      '<div class="form-grid">' +
      '<div style="background:var(--bg);padding:10px 12px;border-radius:10px;border:1px solid var(--border)"><small class="mono" style="color:var(--text-2)">{{NIK}}</small><div style="font-weight:700">' + esc(active.nik) + '</div></div>' +
      '<div style="background:var(--bg);padding:10px 12px;border-radius:10px;border:1px solid var(--border)"><small class="mono" style="color:var(--text-2)">{{NAMA_PEMOHON}}</small><div style="font-weight:700">' + esc(active.nama_pemohon) + '</div></div>' +
      '<div style="background:var(--bg);padding:10px 12px;border-radius:10px;border:1px solid var(--border);grid-column:1/-1"><small class="mono" style="color:var(--text-2)">{{ALAMAT_DESA}} · {{NO_WA}} · {{EMAIL}}</small><div style="font-weight:600">' + esc(active.alamat_desa) + ' · ' + esc(active.no_wa) + ' · ' + esc(active.email || '-') + '</div></div></div></div>' +
      '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3>2. Kolom Tambahan &amp; Naskah Surat</h3><span class="badge b-warn">Lengkapi Operator</span></div>' +
      '<div class="form-group"><label class="mono">{{PERIHAL}} <span class="req">*</span></label><input class="input" id="dePerihal" value="' + esc(perihalDef) + '"></div>' +
      '<div class="form-group"><label class="mono">{{ISI}} — Editor Naskah Kaya <span class="req">*</span></label>' +
      '<div class="rich-editor"><div class="rich-bar"><button type="button" onclick="document.execCommand(\'bold\')">B</button><button type="button" onclick="document.execCommand(\'italic\')"><i>I</i></button><button type="button" onclick="document.execCommand(\'underline\')"><u>U</u></button><button type="button" onclick="document.execCommand(\'insertUnorderedList\')">• List</button><span style="margin-left:auto;font-size:11px;color:var(--text-2)">Sanitasi paste aktif</span></div>' +
      '<div class="rich-area" id="deIsi" contenteditable="true">' + esc(isiDef) + '</div></div></div>' +
      '<div class="form-group"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><label class="mono" style="margin:0">{{#BLOK}} Lampiran / Rincian Berulang</label><button type="button" class="btn btn-sm btn-outline" id="btnAddBlok">' + ic('plus', 'ic-sm') + ' Tambah Baris</button></div><div id="blokList"></div></div>' +
      '<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:16px">' +
      '<button class="btn btn-ghost" data-nav="loket">Kembali</button>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-outline" id="btnDeDraf">Simpan Draf</button><button class="btn btn-accent" id="btnDeAjukan">Ajukan untuk Tanda Tangan ' + ic('arrowRight', 'ic-sm') + '</button></div></div></div></div>' +

      '<div class="sticky-box" style="display:flex;flex-direction:column;gap:14px">' +
      '<div class="card"><div style="display:flex;justify-content:space-between;margin-bottom:8px"><h3>' + ic('eye', 'ic-sm') + ' Pratinjau Draf</h3><span class="badge b-muted">Nomor Belum Terkunci</span></div>' +
      '<div class="chip-row" style="margin-bottom:10px"><span style="font-size:11.5px;color:var(--text-2);align-self:center">Keluaran:</span>' +
      ['pdf', 'docx', 'xlsx', 'png'].map(function (fmt) { return '<button type="button" class="chip-btn ' + (STATE.deFormats.indexOf(fmt) >= 0 ? 'active' : '') + '" data-fmt="' + fmt + '">' + fmt.toUpperCase() + '</button>'; }).join('') + '</div>' +
      '<div class="paper-preview"><div class="paper-kop"><small>PEMERINTAH KABUPATEN GARUT</small><h4>KECAMATAN SUKARESMI</h4><small>Jl. Raya Sukaresmi No. 45, Kab. Garut · Kode Pos 44163</small></div>' +
      '<div class="paper-title">' + esc(tpl.nama.toUpperCase()) + '</div><div class="paper-no">Nomor: ___/' + esc(tpl.kode) + '-KEC.SKR/XII/2026</div>' +
      '<div class="paper-kv"><span>Perihal</span><b id="pvPerihal">' + esc(perihalDef) + '</b><span>Nama</span><b>' + esc(active.nama_pemohon) + '</b><span>NIK</span><b class="mono">' + esc(active.nik) + '</b><span>Alamat</span><span>' + esc(active.alamat_desa) + '</span></div>' +
      '<p id="pvIsi" style="text-align:justify">' + esc(isiDef) + '</p>' +
      '<div class="paper-ttd"><div><div>Sukaresmi, 28 Desember 2026</div><b>' + esc((tpl.slotTtd[0] || {}).label || 'Camat Sukaresmi') + '</b><div class="qr-box">{{QR}}</div><span class="badge b-warn" style="font-size:9.5px">Menunggu TTD + PIN</span></div></div></div></div>' +
      '<div class="card"><h3 style="font-size:14.5px;margin-bottom:8px">Pipeline Multi-Slot Penanda Tangan</h3>' +
      (tpl.slotTtd || []).map(function (s) {
        var pj = pejabat.find(function (p) { return p.id === s.pejabatId; }) || pejabat[0] || {};
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid var(--border);border-radius:9px;margin-top:6px;font-size:12.5px"><div><b>Slot ' + s.slot + ' (Urutan ' + s.urutan + ')</b><div style="color:var(--text-2);font-size:11.5px">' + esc(pj.nama || s.label) + '</div></div><span class="badge b-info">' + esc(s.tanda) + '</span></div>';
      }).join('') + '</div></div></div>';

    var drawBlok = function () {
      $('blokList').innerHTML = STATE.deBlokRows.map(function (b, idx) {
        return '<div style="display:flex;gap:8px;margin-bottom:6px"><input class="input" style="height:36px" placeholder="Nama item / keterangan..." value="' + esc(b) + '" data-bidx="' + idx + '"><button type="button" class="btn btn-sm btn-danger-outline" data-bdel="' + idx + '">' + ic('x', 'ic-sm') + '</button></div>';
      }).join('') || '<small style="color:var(--text-2)">Opsional — klik "+ Tambah Baris" bila template memakai tabel berulang.</small>';
    };
    drawBlok();
    $('btnAddBlok').onclick = function () { STATE.deBlokRows.push(''); drawBlok(); };
    $('blokList').onclick = function (e) { var b = e.target.closest('[data-bdel]'); if (b) { STATE.deBlokRows.splice(Number(b.dataset.bdel), 1); drawBlok(); } };
    var autoSave = function () {
      try { localStorage.setItem(draftKey, JSON.stringify({ perihal: $('dePerihal').value, isi: $('deIsi').innerText })); } catch (e) {}
      $('pvPerihal').textContent = $('dePerihal').value;
      $('pvIsi').textContent = $('deIsi').innerText;
    };
    $('dePerihal').oninput = autoSave;
    $('deIsi').oninput = autoSave;
    $('pickTiketDe').onchange = function () { STATE.deTiketId = this.value; nav('doc-engine', this.value); };
    var simpan = function (ajukan) {
      api('de.dokumen.buatDariTiket', {
        no_tiket: active.no_tiket, templateId: $('pickTplDe').value,
        dataIsian: { PERIHAL: $('dePerihal').value.trim(), ISI: $('deIsi').innerHTML }, ajukanTtd: ajukan
      }).then(function () {
        if (ajukan) try { localStorage.removeItem(draftKey); } catch (e) {}
        toast(ajukan ? 'Draf surat diajukan ke Pejabat Penanda Tangan!' : 'Draf surat berhasil disimpan.', 'ok');
        refreshBoot();
        if (ajukan) nav('ttd'); else render();
      }).catch(function (e) { toast(e.message, 'err'); });
    };
    $('btnDeDraf').onclick = function () { simpan(false); };
    $('btnDeAjukan').onclick = function () { simpan(true); };
  }

  // ─── 10. ANTREAN TTD & MODAL PIN 6 DIGIT ──────────────────────────────────
  function viewTtd() {
    return internalShell('Antrean TTD & PIN 6 Digit', 'Persetujuan multi-slot penanggung jawab layanan / pejabat ber-QR eTTD & Hash SHA-256',
      '<div id="lastPublishBanner"></div><div id="ttdBody">' + skelTable(4) + '</div>');
  }

  function renderTtdList(list) {
    var box = $('ttdBody'); if (!box) return;
    if (!list.length) {
      box.innerHTML = '<div class="card empty-state"><div class="empty-ic">' + ic('penTool') + '</div><h3>Semua dokumen telah ditandatangani</h3><p>Tidak ada antrean dokumen berstatus MENUNGGU_TTD.</p></div>';
      return;
    }
    box.innerHTML = '<div style="display:flex;flex-direction:column;gap:14px">' + list.map(function (d) {
      var slots = d.penandatangan || [];
      return '<div class="card"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:flex-start">' +
        '<div><span class="mono" style="font-weight:700;color:var(--primary)">' + esc(d.id) + '</span> ' + badge('MENUNGGU_TTD') +
        '<h3 style="margin-top:6px">' + esc(d.templateNama) + '</h3>' +
        '<p style="font-size:13px;color:var(--text-2)">Pemohon: <b>' + esc((d.dataIsian || {}).NAMA_PEMOHON) + '</b> (Tiket ' + esc((d.dataIsian || {}).NO_TIKET) + ') · Perihal: ' + esc((d.dataIsian || {}).PERIHAL) + '</p></div></div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-top:14px">' +
        slots.map(function (s) {
          var done = s.status === 'SETUJU';
          return '<div style="padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--bg);display:flex;justify-content:space-between;align-items:center;gap:8px">' +
            '<div><div style="font-size:11.5px;color:var(--text-2);font-weight:600">Slot ' + s.slot + ' / ' + slots.length + ' (Urutan ' + s.urutan + ')</div><b>' + esc(s.nama || s.label) + '</b><div style="font-size:11.5px;color:var(--text-2)">' + esc(s.jabatan) + '</div></div>' +
            (done ? '<span class="badge b-ok">' + esc(s.metode) + '</span>' : '<button class="btn btn-sm btn-accent" data-sign-dok="' + esc(d.id) + '" data-sign-slot="' + s.slot + '">Tinjau &amp; TTD</button>') + '</div>';
        }).join('') + '</div></div>';
    }).join('') + '</div>';
  }

  function openPinModal(dokId, slotNo) {
    var canBypass = STATE.user && STATE.user.role === 'SUPER_ADMIN';
    $('modalRoot').innerHTML = '<div class="overlay" id="modalBg"><form class="modal" id="formPinSign">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><h3>Persetujuan Tanda Tangan (PIN 6 Digit)</h3><button type="button" class="btn btn-sm btn-ghost" id="btnCloseModal">' + ic('x') + '</button></div>' +
      '<div class="alert-box alert-info" style="margin-bottom:10px;padding:8px 12px">' + ic('shieldCheck', 'ic-sm') + '<span>Akun terverifikasi: <b>' + esc((STATE.user || {}).email) + '</b> · Dokumen <b class="mono">' + esc(dokId) + '</b> Slot #' + esc(slotNo) + '</span></div>' +
      '<p style="font-size:12.5px;color:var(--text-2);text-align:center">Masukkan PIN 6 digit (terkunci 15 menit bila 5× salah).</p>' +
      '<div class="pin-row">' + [0,1,2,3,4,5].map(function () { return '<input class="pin-box" type="password" inputmode="numeric" maxlength="1" autocomplete="off">'; }).join('') + '</div>' +
      '<div class="form-group"><label>Catatan (Opsional / Wajib bila Bypass)</label><textarea class="textarea" id="pinCatatan" rows="2" placeholder="Catatan persetujuan..."></textarea></div>' +
      (canBypass ? '<details style="margin-bottom:14px"><summary style="cursor:pointer;font-size:12.5px;font-weight:600;color:var(--accent-text)">Bypass Persetujuan (Khusus SUPER_ADMIN — Wajib Alasan)</summary><label style="display:flex;gap:8px;align-items:center;font-size:12.5px;background:var(--accent-soft);padding:8px 10px;border-radius:8px;margin-top:8px"><input type="checkbox" id="chkBypass"> Aktifkan Bypass tanpa PIN (tercatat sebagai BYPASS ADMIN)</label></details>' : '') +
      '<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><button type="button" class="btn btn-outline" id="btnCancelPin">Kembalikan / Batal</button><button type="submit" class="btn btn-primary">Setujui &amp; Tanda Tangani</button></div></form></div>';
    var boxes = Array.from(document.querySelectorAll('.pin-box'));
    boxes[0].focus();
    boxes.forEach(function (bx, i) {
      bx.oninput = function () { if (bx.value && i < 5) boxes[i + 1].focus(); };
      bx.onkeydown = function (e) { if (e.key === 'Backspace' && !bx.value && i > 0) boxes[i - 1].focus(); };
    });
    $('btnCloseModal').onclick = $('btnCancelPin').onclick = closeModal;
    $('modalBg').onclick = function (e) { if (e.target.id === 'modalBg') closeModal(); };
    $('formPinSign').onsubmit = function (e) {
      e.preventDefault();
      var pin = boxes.map(function (b) { return b.value; }).join('');
      var bypass = $('chkBypass') && $('chkBypass').checked;
      api('de.ttd.setujui', { dokumenId: dokId, slot: slotNo, pin: pin, catatan: $('pinCatatan').value.trim(), bypass: !!bypass }).then(function (res) {
        closeModal(); refreshBoot();
        if (res.status === 'TERBIT') {
          toast('TERBIT RESMI! No. ' + res.nomor, 'ok');
          var bn = $('lastPublishBanner');
          if (bn) bn.innerHTML = '<div class="alert-box alert-ok" style="margin-bottom:16px;justify-content:space-between;flex-wrap:wrap;align-items:center"><div><strong>Dokumen TERBIT (Beku) — Nomor: <span class="mono">' + esc(res.nomor) + '</span></strong><br><small class="mono">Kode QR: ' + esc(res.kodeVerifikasi) + ' · Hash SHA-256: ' + esc(String(res.hashPdf || '').slice(0, 24)) + '…</small></div><button class="btn btn-sm btn-primary" data-nav="verifikasi" data-param="' + esc(res.kodeVerifikasi) + '">Cek Verifikasi Pusat</button></div>';
          api('de.dokumen.listTtd').then(renderTtdList);
        } else {
          toast(res.message, 'ok'); render();
        }
      }).catch(function (err) { toast(err.message, 'err'); });
    };
  }

  // ─── 11. PANEL ADMIN (5 TAB LENGKAP) ──────────────────────────────────────
  function viewAdmin() {
    var tabs = [['layanan', 'Master Pelayanan'], ['template', 'Master Template DE_*'], ['pejabat', 'Pejabat & RBAC'], ['notif', 'Notifikasi WA & Email'], ['audit', 'Log Audit & DITARIK']];
    return internalShell('Panel Admin (5 Tab)', 'Kelola master pelayanan & sub-layanan (maks. 4 tingkat), template gas-doc-engine, pejabat, notifikasi, dan audit',
      '<div class="pill-tabs" style="margin-bottom:18px">' + tabs.map(function (t) {
        return '<button class="pill-tab ' + (STATE.adminTab === t[0] ? 'active' : '') + '" data-admin-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div><div id="adminBody">' + skelTable(5) + '</div>');
  }

  function loadAdminTab() {
    var box = $('adminBody'); if (!box) return;
    var tab = STATE.adminTab;
    if (tab === 'layanan') {
      api('layanan.list').then(function (rows) {
        STATE._adminLayananRows = rows;
        STATE._collapsedRootLyn = STATE._collapsedRootLyn || {};
        var q = (STATE._lynSearch || '').toLowerCase().trim();
        var flat = flattenLayananHierarchy(rows, STATE._collapsedRootLyn, q);
        var totalSub = 0;
        rows.forEach(function (r) { totalSub += hitungSubStats(r.sub_layanan).total; });

        box.innerHTML =
          '<div class="filter-row" style="margin-bottom:14px">' +
          '<div class="search-box" style="min-width:260px;max-width:340px;flex:1">' + ic('search', 'ic-sm') +
          '<input id="lynSearchIn" type="search" placeholder="Cari kode atau nama layanan..." value="' + esc(STATE._lynSearch || '') + '"></div>' +
          '<button class="btn btn-sm btn-primary btn-sq" id="btnAddLayanan">' + ic('plus', 'ic-sm') + ' Tambah / Edit Layanan</button></div>' +

          '<div class="hier-table-wrap"><div class="hier-scroll"><table class="hier-table">' +
          '<thead><tr>' +
          '<th>Urutan</th>' +
          '<th>Kode &amp; Hierarki Layanan (Maks. 4 Level)</th>' +
          '<th>Level</th>' +
          '<th>Kategori</th>' +
          '<th>SLA</th>' +
          '<th>Status Aset (Video · PDF · Form · Roadmap)</th>' +
          '<th>Aktif</th>' +
          '<th class="col-aksi">Aksi</th>' +
          '</tr></thead><tbody>' +
          (flat.length ? flat.map(function (it) {
            var isChild = it.level > 1;
            var isCollapsed = !!STATE._collapsedRootLyn[it.rootId];
            var lvlLbl = it.level === 1 ? 'L1 · Induk' : (it.level === 4 ? 'L4 · Varian' : 'L' + it.level + ' · Sub');
            var catLow = String(it.kategori || '').toLowerCase();
            var catCls = (catLow.indexOf('sosial') >= 0 || catLow.indexOf('izin') >= 0 || catLow.indexOf('usaha') >= 0) ? 'green' : 'muted';
            var catShort = catLow.indexOf('sosial') >= 0 ? 'Sosial' : (catLow.indexOf('izin') >= 0 || catLow.indexOf('usaha') >= 0 ? 'Perizinan' : (catLow.indexOf('kependudukan') >= 0 ? 'Kependudukan' : 'Umum'));
            var leadHtml = '';
            if (it.level === 1) {
              leadHtml = it.hasChildren
                ? '<button type="button" class="hier-toggle" data-toggle-hierroot="' + esc(it.rootId) + '" title="' + (isCollapsed ? 'Tampilkan sub-pelayanan' : 'Sembunyikan sub-pelayanan') + '">' + (isCollapsed ? '▸' : '▾') + '</button>'
                : '<span class="hier-toggle-spacer"></span>';
            } else {
              leadHtml = '<span class="hier-arrow ' + (it.level === 4 ? 'l4' : '') + '">↳</span>';
            }
            var pStr = it.path.join('.');
            var af = getAssetFlags(it.raw);
            var assetDefs = [
              ['video', 'Video'],
              ['pdf', 'PDF'],
              ['form', 'Form'],
              ['roadmap', 'Roadmap']
            ];
            var assets = assetDefs.map(function (ad) {
              var on = !!af[ad[0]];
              return '<button type="button" class="asset-pill ' + (on ? 'ok' : 'off') + '" aria-pressed="' + (on ? 'true' : 'false') + '" data-toggle-asset="' + ad[0] + '" data-asset-root="' + esc(it.rootId) + '" data-sub-path="' + esc(pStr) + '" data-asset-code="' + esc(it.code) + '" title="Klik untuk ' + (on ? 'menonaktifkan' : 'mengaktifkan') + ' ' + ad[1] + '">' + ad[1] + '</button>';
            });
            var addSubBtn = it.level < 4
              ? '<button type="button" class="act-pill sub" data-add-subnode="' + esc(it.rootId) + '" data-sub-path="' + esc(pStr) + '" data-next-lvl="' + (it.level + 1) + '">+ Sub</button>'
              : '';
            var rmCount = Array.isArray(it.raw.roadmap) ? it.raw.roadmap.length : 0;
            var rmBtn = '<button type="button" class="act-pill rm" data-roadmap-node="' + esc(it.rootId) + '" data-sub-path="' + esc(pStr) + '" title="Atur tahapan Roadmap Portal Warga">Roadmap' + (rmCount ? ' (' + rmCount + ')' : '') + '</button>';
            var editBtn = '<button type="button" class="act-pill edit" data-edit-subnode="' + esc(it.rootId) + '" data-sub-path="' + esc(pStr) + '">Edit</button>';
            return '<tr class="' + (isChild ? 'hier-row-child' : '') + '">' +
              '<td class="mono" style="color:var(--text-2);font-size:12px;white-space:nowrap">' + esc(it.urutan) + '</td>' +
              '<td><div class="hier-cell lvl-' + it.level + '">' + leadHtml + '<span class="hier-code">' + esc(it.code) + '</span><span class="hier-name l' + it.level + '">' + esc(it.nama) + '</span></div></td>' +
              '<td><span class="lvl-pill lvl-' + it.level + '">' + lvlLbl + '</span></td>' +
              '<td><span class="cat-pill ' + catCls + '">' + esc(catShort) + '</span></td>' +
              '<td class="mono" style="white-space:nowrap">' + esc(it.sla) + ' Jam</td>' +
              '<td><div class="asset-pills">' + assets.join('') + '</div></td>' +
              '<td><input type="checkbox" class="hier-chk" ' + (it.aktif ? 'checked' : '') + ' data-toggle-hier="' + esc(it.rootId) + '" data-sub-path="' + esc(pStr) + '" aria-label="Aktifkan ' + esc(it.nama) + '"></td>' +
              '<td style="text-align:right"><div class="hier-actions">' + addSubBtn + rmBtn + editBtn + '</div></td></tr>';
          }).join('') : '<tr><td colspan="8" style="text-align:center;color:var(--text-2);padding:28px">Tidak ada layanan yang cocok dengan pencarian.</td></tr>') +
          '</tbody></table></div>' +
          '<div class="hier-foot">Menampilkan <b>' + rows.length + '</b> layanan utama &amp; <b>' + totalSub + '</b> sub-pelayanan (maks. 4 level: <code class="mono" style="color:var(--primary)">L1 → L2 → L3 → L4</code>), masing-masing tertaut ke <code class="mono" style="color:var(--primary)">de_template_id</code>.</div></div>';

        $('btnAddLayanan').onclick = function () { openLayananModal(null); };
        $('lynSearchIn').oninput = function () {
          STATE._lynSearch = this.value;
          var pos = this.selectionStart;
          loadAdminTab();
          setTimeout(function () { var el = $('lynSearchIn'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) {} } }, 0);
        };
      });
    } else if (tab === 'template') {
      Promise.all([api('de.template.list'), api('layanan.list')]).then(function (allRes) {
        var tpls = allRes[0] || [], lyns = allRes[1] || [];
        var isNewTpl = STATE._selTplId === 'BARU';
        var tpl = isNewTpl
          ? { id: 'BARU', kode: 'TPL-BARU-2026', nama: 'Template Baru', engine: 'docs', versi: 1, aktif: 'YA', fileId: '', bidang: [], slotTtd: [], keluaran: ['pdf'], qrPerPenandatangan: 'YA' }
          : (tpls.find(function (x) { return x.id === STATE._selTplId; }) || tpls[0] || { id: 'BARU', kode: 'TPL-BARU-2026', nama: 'Template Baru', engine: 'docs', versi: 1, aktif: 'YA', fileId: '', bidang: [], slotTtd: [], keluaran: ['pdf'], qrPerPenandatangan: 'YA' });
        STATE._selTplId = tpl.id;
        var aktifCount = tpls.filter(function (x) { return String(x.aktif || 'YA').toUpperCase() === 'YA'; }).length;
        var listHtml =
          '<div class="table-wrap" style="margin-bottom:18px">' +
          '<div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">' +
          '<div><h3>Daftar Template Aktif (<code class="mono">DE_Template</code>)</h3><p style="font-size:12.5px;color:var(--text-2)">Pilih template untuk melihat pemetaan placeholder, slot TTD, atau memindai ulang dokumen sumber.</p></div>' +
          '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="badge b-ok mono">' + aktifCount + ' Template Aktif</span>' +
          '<button class="btn btn-sm btn-primary btn-sq" id="btnNewTpl">' + ic('plus', 'ic-sm') + ' Template Baru</button></div></div>' +
          '<table><thead><tr><th>Kode</th><th>Nama Template</th><th>Layanan Terkait</th><th>Engine</th><th>Versi &amp; Kolom</th><th>Status</th><th style="text-align:right">Aksi</th></tr></thead><tbody>' +
          (tpls.length ? tpls.map(function (t) {
            var isSel = !isNewTpl && t.id === tpl.id;
            var linked = lyns.filter(function (l) { return l.de_template_id === t.id; });
            var linkedTxt = linked.length ? linked.map(function (l) { return esc(l.kode_layanan || l.id_layanan); }).join(', ') : '<span style="color:var(--text-2)">Belum tertaut</span>';
            var engLbl = t.engine === 'sheets' ? 'Sheets' : (t.engine === 'slides' ? 'Slides' : 'Docs');
            var bCount = Array.isArray(t.bidang) ? t.bidang.length : 0;
            var isAktif = String(t.aktif || 'YA').toUpperCase() === 'YA';
            return '<tr class="' + (isSel ? 'row-selected' : '') + '">' +
              '<td class="mono" style="font-weight:700;color:var(--primary)">' + esc(t.kode || t.id) + '</td>' +
              '<td><b>' + esc(t.nama || t.kode) + '</b><div class="mono" style="font-size:11px;color:var(--text-2)">' + esc(t.id) + '</div></td>' +
              '<td style="font-size:12.5px">' + linkedTxt + '</td>' +
              '<td><span class="badge b-info">' + engLbl + '</span></td>' +
              '<td class="mono" style="font-size:12px">v' + esc(t.versi || 1) + ' • ' + bCount + ' bidang</td>' +
              '<td><span class="badge ' + (isAktif ? 'b-ok' : 'b-muted') + '">' + (isAktif ? 'Aktif' : 'Nonaktif') + '</span></td>' +
              '<td style="text-align:right"><button class="btn btn-sm ' + (isSel ? 'btn-soft' : 'btn-outline') + '" data-pick-tpl="' + esc(t.id) + '">' + (isSel ? 'Dipilih' : 'Kelola') + '</button></td></tr>';
          }).join('') : '<tr><td colspan="7" style="text-align:center;color:var(--text-2);padding:20px">Belum ada template aktif di DE_Template. Klik <b>+ Template Baru</b> lalu pindai URL Google Docs/Sheets/Slides.</td></tr>') +
          '</tbody></table></div>';
        box.innerHTML =
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px">' +
          '<button class="btn btn-sm btn-ghost" data-admin-tab="layanan">' + ic('arrowLeft', 'ic-sm') + ' Kembali ke Master Pelayanan</button>' +
          '<div style="display:flex;gap:6px"><span class="badge ' + (isNewTpl ? 'b-warn' : 'b-ok') + ' mono">' + (isNewTpl ? 'Template Baru' : 'DE_Template · Aktif') + '</span><span class="badge b-primary mono" id="tplVersiBadge">Versi ' + esc(tpl.versi || 1) + '</span></div></div>' +

          listHtml +

          '<div class="card" style="margin-bottom:16px"><div class="sec-head"><div><h3>Tautan Layanan &amp; Sumber Template</h3><p style="font-size:13px;color:var(--text-2)">Pilih layanan publik dan tautkan template <b>Google Docs / Sheets / Slides</b> dari folder <code class="mono">05_Template_DE/</code> (bukan file <code class="mono">.docx</code> mentah).</p></div>' +
          '<label style="display:flex;align-items:center;gap:7px;font-size:13px;font-weight:600;cursor:pointer"><input type="checkbox" checked> Jadikan Template Default Layanan</label></div>' +
          '<div class="grid-3" style="margin-bottom:14px">' +
          '<div class="form-group" style="margin:0"><label>Layanan Terkait (<code class="mono">de_template_id</code>)</label><select class="select" id="tplSelLyn">' + lyns.map(function (l) { return '<option value="' + esc(l.id_layanan) + '"' + (l.de_template_id === tpl.id ? ' selected' : '') + '>' + esc(l.id_layanan) + ' · ' + esc(l.nama_layanan) + '</option>'; }).join('') + '</select></div>' +
          '<div class="form-group" style="margin:0"><label>Engine Template</label><select class="select" id="tplSelEngine"><option value="docs"' + (tpl.engine === 'docs' ? ' selected' : '') + '>Google Docs (Surat Resmi)</option><option value="sheets"' + (tpl.engine === 'sheets' ? ' selected' : '') + '>Google Sheets (Daftar / Lampiran)</option><option value="slides"' + (tpl.engine === 'slides' ? ' selected' : '') + '>Google Slides (Sertifikat / Piagam)</option></select></div>' +
          '<div class="form-group" style="margin:0"><label>Kode Template (<code class="mono">kode</code>)</label><input class="input mono" id="tplKodeIn" value="' + esc(tpl.kode) + '"></div></div>' +
          '<div class="form-group" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:6px"><label style="margin:0">URL Template Google Drive (<code class="mono">05_Template_DE/</code>)</label><span class="badge b-ok">' + ic('shieldCheck', 'ic-sm') + ' Tervalidasi di folder 05_Template_DE/</span></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><input class="input mono" id="tplUrlIn" style="flex:1;min-width:220px" value="' + esc(tpl.fileId ? 'https://docs.google.com/document/d/' + tpl.fileId + '/edit' : '') + '" placeholder="https://docs.google.com/document/d/.../edit">' +
          '<button class="btn btn-primary btn-sq" id="btnPindaiTpl">' + ic('sparkles', 'ic-sm') + ' Pindai Placeholder</button></div>' +
          '<small style="display:block;margin-top:6px;color:var(--text-2);font-size:11.5px">Jika file masih berformat <b>.docx</b>, buka di Google Docs lalu klik <b>File → Save as Google Docs</b> terlebih dahulu, kemudian tempel URL file Google Docs yang baru.</small></div>' +
          '<div class="alert-box alert-warn" id="tplAlertSkema" style="justify-content:space-between;align-items:center;flex-wrap:wrap">' +
          '<div style="display:flex;gap:8px;align-items:center">' + ic('alert', 'ic-sm') + '<span>Peringatan skema (<code class="mono">skema.hilang</code>): 1 placeholder lama (<code class="mono">{{NAMA_USAHA_LAMA}}</code>) tidak lagi ditemukan pada dokumen versi terbaru.</span></div>' +
          '<button class="btn btn-sm btn-outline btn-sq" id="btnArsipSkema">Arsipkan Kolom Hilang</button></div></div>' +

          '<div class="table-wrap" style="margin-bottom:16px"><div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
          '<div><h3>Atur Kolom &amp; Pemetaan Placeholder (<code class="mono">bidang</code>)</h3><p style="font-size:12.5px;color:var(--text-2)">Atur tipe input, kewajiban isi, dan pengubah format untuk hasil pemindaian template.</p></div>' +
          '<span class="badge b-muted mono">' + ((tpl.bidang || []).length + 3) + ' Placeholder Terdeteksi</span></div>' +
          '<table><thead><tr><th>Placeholder</th><th>Label Formulir</th><th>Sumber / Tipe</th><th>Pengubah</th><th>Wajib</th><th style="text-align:right">Urutan</th></tr></thead><tbody>' +
          '<tr><td class="mono" style="color:var(--primary);font-weight:700">{{NIK}}</td><td><input class="input" style="height:34px" value="NIK Pemohon"></td><td><span class="badge b-ok">Prefill Permohonan</span></td><td class="mono" style="color:var(--text-2)">—</td><td><input type="checkbox" checked></td><td class="mono" style="text-align:right">01</td></tr>' +
          '<tr><td class="mono" style="color:var(--primary);font-weight:700">{{NAMA_PEMOHON}}</td><td><input class="input" style="height:34px" value="Nama Lengkap Pemohon"></td><td><span class="badge b-ok">Prefill Permohonan</span></td><td class="mono" style="color:var(--primary)">|kapital</td><td><input type="checkbox" checked></td><td class="mono" style="text-align:right">02</td></tr>' +
          '<tr><td class="mono" style="color:var(--primary);font-weight:700">{{ALAMAT_DESA}}</td><td><input class="input" style="height:34px" value="Alamat &amp; Desa"></td><td><span class="badge b-ok">Prefill Permohonan</span></td><td class="mono" style="color:var(--primary)">|judul</td><td><input type="checkbox" checked></td><td class="mono" style="text-align:right">03</td></tr>' +
          (tpl.bidang || []).map(function (b, idx) {
            return '<tr><td class="mono" style="color:var(--primary);font-weight:700">{{' + esc(b.kunci) + '}}</td><td><input class="input" style="height:34px" value="' + esc(b.label) + '"></td><td><select class="select" style="height:34px"><option' + (b.tipe === 'teks' ? ' selected' : '') + '>Teks Singkat</option><option' + (b.tipe === 'naskah' ? ' selected' : '') + '>Naskah Kaya</option><option' + (b.tipe === 'angka' ? ' selected' : '') + '>Angka</option></select></td><td class="mono" style="color:var(--text-2)">' + (b.tipe === 'naskah' ? 'Sanitasi HTML' : '—') + '</td><td><input type="checkbox"' + (b.wajib ? ' checked' : '') + '></td><td class="mono" style="text-align:right">0' + (idx + 4) + '</td></tr>';
          }).join('') + '</tbody></table></div>' +

          '<div class="split-2" style="margin-bottom:16px">' +
          '<div class="card"><div class="sec-head"><div><h3>Slot Penanda Tangan (<code class="mono">DE_Pejabat</code>)</h3><p style="font-size:12px;color:var(--text-2)">Atur urutan slot TTD, mode pemilihan, dan tampilan spesimen/QR.</p></div>' +
          '<button class="btn btn-sm btn-outline btn-sq" id="btnAddSlotTpl">' + ic('plus', 'ic-sm') + ' Tambah Slot</button></div>' +
          '<div id="tplSlotList" style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px">' +
          (tpl.slotTtd || []).map(function (s) {
            return '<div class="tpl-slot-card"><div style="display:flex;justify-content:space-between;align-items:center"><b>Slot ' + s.slot + ' · ' + esc(s.label) + '</b><span class="badge b-info">wajibSetuju</span></div><div style="font-size:12px;color:var(--text-2)">Mode: <b>' + esc(s.cara || 'pilih') + '</b> · Visual: <b>' + esc(s.tanda) + '</b> · Urutan: <b>' + s.urutan + '</b></div></div>';
          }).join('') + '</div>' +
          '<div style="border-top:1px solid var(--border);padding-top:12px;display:flex;flex-direction:column;gap:10px;font-size:13px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span style="font-weight:600">Alur Persetujuan Multi-Slot</span><select class="select" style="height:32px;width:auto"><option>Berurutan (Slot 1 → Slot 2)</option><option>Paralel (Bebas Urutan)</option></select></div>' +
          '<label style="display:flex;justify-content:space-between;align-items:center;cursor:pointer"><span style="font-weight:600">Sematkan QR per Penanda Tangan (<code class="mono">qrPerPenandatangan</code>)</span><input type="checkbox" ' + (tpl.qrPerPenandatangan === 'YA' ? 'checked' : '') + '></label></div></div>' +

          '<div class="card"><div class="sec-head"><div><h3>Format Keluaran, Nomor &amp; Versi</h3><p style="font-size:12px;color:var(--text-2)">Ekspor otomatis saat dokumen terbit (<code class="mono">TERBIT = beku</code>).</p></div></div>' +
          '<div class="form-group"><label>Format Ekspor ke Google Drive (<code class="mono">04_Dokumen_Hasil_TTE/</code>)</label><div style="display:flex;flex-wrap:wrap;gap:14px;font-size:13px;padding-top:4px">' +
          '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" checked disabled> PDF (Wajib + SHA-256)</label>' +
          '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox"' + ((tpl.keluaran || []).indexOf('docx') >= 0 ? ' checked' : '') + '> DOCX</label>' +
          '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox"' + ((tpl.keluaran || []).indexOf('xlsx') >= 0 ? ' checked' : '') + '> XLSX</label>' +
          '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox"' + ((tpl.keluaran || []).indexOf('png') >= 0 ? ' checked' : '') + '> PNG</label></div></div>' +
          '<div class="form-group"><label>Format Penomoran Otomatis (<code class="mono">DE_Nomor</code>)</label><input class="input mono" value="503/{{URUT}}/Kec.Skr/{{BULAN_ROMAWI}}/{{TAHUN}}"><small style="color:var(--text-2);font-size:12px">Pratinjau nomor berikutnya: <code class="mono" style="color:var(--primary)">503/0148/Kec.Skr/XII/2026</code></small></div>' +
          '<div style="border-top:1px solid var(--border);padding-top:10px"><strong style="font-size:13px">Riwayat Versi (<code class="mono">DE_Template_Versi</code>)</strong>' +
          '<div class="ver-row"><span><b class="mono">v' + esc(tpl.versi || 3) + '</b> · 27 Des 2026 · oleh Admin</span><span class="badge b-ok">Aktif</span></div>' +
          '<div class="ver-row"><span style="color:var(--text-2)"><b class="mono">v' + Math.max(1, Number(tpl.versi || 3) - 1) + '</b> · 12 Des 2026 · oleh Admin</span><button type="button" class="link-btn" onclick="alert(\'Salinan template versi sebelumnya siap dibuka dari Drive.\')">Lihat</button></div></div></div></div>' +

          '<div class="tpl-foot-bar"><span style="font-size:12.5px;color:var(--text-2)">Perubahan skema otomatis membersihkan cache <code class="mono">CacheService</code> agar form operator langsung terbarui.</span>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-outline btn-sq" id="btnSaveTplVer">Simpan sebagai Versi Baru (v' + (Number(tpl.versi || 1) + 1) + ')</button><button class="btn btn-primary btn-sq" id="btnSaveTplAktif">Simpan Pengaturan Aktif</button></div></div>';

        $('btnNewTpl').onclick = function () { STATE._selTplId = 'BARU'; loadAdminTab(); toast('Mode tambah template baru aktif. Tempel URL Google Docs/Sheets/Slides lalu klik Pindai Placeholder.', 'ok'); };
        $('btnArsipSkema').onclick = function () { $('tplAlertSkema').classList.add('hidden'); toast('Placeholder lama diarsipkan.', 'ok'); };
        $('btnAddSlotTpl').onclick = function () {
          var l = $('tplSlotList'), n = l.children.length + 1, div = document.createElement('div');
          div.className = 'tpl-slot-card';
          div.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b>Slot ' + n + ' · Pejabat Tambahan</b><span class="badge b-muted">opsional</span></div><div style="font-size:12px;color:var(--text-2)">Mode: <b>pilih</b> · Visual: <b>qr</b> · Urutan: <b>' + n + '</b></div>';
          l.appendChild(div); toast('Slot penanda tangan ke-' + n + ' ditambahkan.', 'ok');
        };
        $('btnSaveTplVer').onclick = function () { $('tplVersiBadge').textContent = 'Versi ' + (Number(tpl.versi || 1) + 1); toast('Template disimpan sebagai versi baru di DE_Template_Versi.', 'ok'); };
        $('btnSaveTplAktif').onclick = function () { toast('Pengaturan template aktif layanan berhasil disimpan.', 'ok'); };
        $('btnPindaiTpl').onclick = function () {
          if (IS_DEMO) return toast('Pemindaian placeholder {{...}} selesai (Mode Pratinjau).', 'ok');
          var urlVal = $('tplUrlIn').value.trim();
          if (!urlVal) return toast('Tempel URL Google Docs/Sheets/Slides terlebih dahulu.', 'err');
          api('de.template.pindai', { url: urlVal, kode: $('tplKodeIn').value.trim(), id: isNewTpl ? '' : tpl.id })
            .then(function (r) { toast('Berhasil pindai ' + r.jumlahPenanda + ' placeholder!', 'ok'); if (r.id) STATE._selTplId = r.id; loadAdminTab(); })
            .catch(function (e) {
              var msg = String(e.message || e);
              if (msg.indexOf('wordprocessingml') >= 0) {
                toast('File masih berformat .docx mentah. Buka di Google Docs → File → Save as Google Docs, lalu gunakan URL file yang baru.', 'err');
              } else {
                toast(msg, 'err');
              }
            });
        };
      });
    } else if (tab === 'pejabat') {
      Promise.all([api('de.pejabat.list'), api('admin.users.list')]).then(function (res) {
        var pjb = res[0] || [], usr = res[1] || [];
        var combined = pjb.map(function (p) { return { id: p.id, nama: p.nama + (p.gelar ? ', ' + p.gelar : ''), nip: p.nip || '-', jabatan: p.jabatan || '', role: p.jabatan.toLowerCase().indexOf('camat') >= 0 && p.jabatan.toLowerCase().indexOf('sek') < 0 ? 'Camat' : (p.jabatan.toLowerCase().indexOf('sek') >= 0 ? 'Sekmat' : 'Pejabat TTE'), email: p.email, mulai: p.mulai || '2024-01-01', selesai: p.selesai || '2028-12-31', tteLabel: p.adaPin ? 'PIN + Spesimen' : 'Belum Atur PIN', tteCls: p.adaPin ? 'b-ok' : 'b-warn', isPejabat: true, aktif: p.aktif }; })
          .concat(usr.filter(function (u) { return !pjb.some(function (p) { return p.email.toLowerCase() === u.email.toLowerCase(); }); }).map(function (u) { return { id: u.id, nama: u.nama, nip: u.nip_jabatan || '-', jabatan: u.nip_jabatan || u.role, role: u.role === 'SUPER_ADMIN' || u.role === 'ADMIN' ? 'Admin' : 'Petugas Loket', email: u.email, mulai: '2023-01-01', selesai: 'Aktif', tteLabel: u.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'Operator DE', tteCls: u.role === 'SUPER_ADMIN' ? 'b-gold' : 'b-muted', isPejabat: false, aktif: u.aktif }; }));
        var q = (STATE._pjbQ || '').toLowerCase(), rf = STATE._pjbRole || 'ALL';
        var shown = combined.filter(function (x) { return (rf === 'ALL' || x.role === rf) && (!q || (x.nama + ' ' + x.nip + ' ' + x.jabatan + ' ' + x.email).toLowerCase().indexOf(q) >= 0); });
        var sel = STATE._selPjbId === 'BARU' ? { id: 'BARU', nama: '', nip: '', jabatan: '', role: 'Pejabat TTE', email: '', mulai: '2025-01-01', selesai: '2029-01-01', aktif: 'YA' }
          : (combined.find(function (x) { return x.id === STATE._selPjbId; }) || combined[0] || { id: 'BARU', nama: '', nip: '', jabatan: '', email: '', mulai: '', selesai: '', aktif: 'YA' });
        STATE._selPjbId = sel.id;

        box.innerHTML =
          '<div class="kpi-grid">' +
          '<div class="kpi-card"><div class="k-top"><span>PEGAWAI AKTIF</span></div><b>' + combined.length + '</b><span style="font-size:12px;color:var(--ok-text);font-weight:600">5 Peran RBAC</span></div>' +
          '<div class="kpi-card"><div class="k-top"><span>PEJABAT PENANDA TANGAN</span></div><b style="color:var(--primary)">' + pjb.length + '</b><span style="font-size:12px;color:var(--text-2)">Terdaftar di DE_Pejabat</span></div>' +
          '<div class="kpi-card"><div class="k-top"><span>PIN 6 DIGIT AKTIF</span></div><b style="color:var(--ok-text)">' + pjb.filter(function (p) { return p.adaPin; }).length + ' / ' + pjb.length + '</b><span style="font-size:12px;color:var(--text-2)">Login Google + PIN</span></div>' +
          '<div class="kpi-card"><div class="k-top"><span>SPESIMEN &amp; STEMPEL</span></div><b>100%</b><span style="font-size:12px;color:var(--text-2)">Privat · 06_Spesimen_Pejabat</span></div></div>' +

          '<div class="split-pjb">' +
          '<div class="table-wrap"><div style="padding:16px 18px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
          '<h3>Daftar Pegawai &amp; Pejabat</h3><button class="btn btn-sm btn-primary btn-sq" id="btnTambahPegawai">' + ic('plus', 'ic-sm') + ' Tambah Pegawai</button></div>' +
          '<div style="padding:12px 16px;background:var(--bg);border-bottom:1px solid var(--border);display:flex;gap:8px;flex-wrap:wrap">' +
          '<div class="search-box" style="flex:1;min-width:180px">' + ic('search', 'ic-sm') + '<input id="pjbSearch" placeholder="Cari nama, NIP, atau jabatan..." value="' + esc(STATE._pjbQ || '') + '"></div>' +
          '<select class="select" id="pjbRoleFilter" style="height:38px;width:auto"><option value="ALL"' + (rf === 'ALL' ? ' selected' : '') + '>Semua Peran</option><option value="Camat"' + (rf === 'Camat' ? ' selected' : '') + '>Camat</option><option value="Sekmat"' + (rf === 'Sekmat' ? ' selected' : '') + '>Sekmat</option><option value="Pejabat TTE"' + (rf === 'Pejabat TTE' ? ' selected' : '') + '>Pejabat TTE</option><option value="Petugas Loket"' + (rf === 'Petugas Loket' ? ' selected' : '') + '>Petugas Loket</option><option value="Admin"' + (rf === 'Admin' ? ' selected' : '') + '>Admin</option></select></div>' +
          '<table><thead><tr><th>Nama &amp; NIP</th><th>Jabatan / Peran</th><th>Masa Jabatan</th><th>TTE &amp; PIN</th><th style="text-align:right">Aksi</th></tr></thead><tbody>' +
          shown.map(function (item) {
            var isSel = item.id === sel.id;
            return '<tr class="' + (isSel ? 'row-selected' : '') + '" data-pick-pjb="' + esc(item.id) + '" style="cursor:pointer">' +
              '<td><b>' + esc(item.nama) + '</b><div class="mono" style="font-size:11px;color:var(--text-2)">NIP ' + esc(item.nip) + '</div></td>' +
              '<td><div style="font-size:12.5px">' + esc(item.jabatan) + '</div><span class="badge ' + (item.role === 'Camat' ? 'b-warn' : (item.role === 'Admin' ? 'b-primary' : 'b-info')) + '" style="margin-top:3px">' + esc(item.role) + '</span></td>' +
              '<td class="mono" style="font-size:11.5px;color:var(--text-2)">' + esc(item.mulai.slice(0, 4)) + ' – ' + esc(item.selesai.slice(0, 4)) + '</td>' +
              '<td><span class="badge ' + item.tteCls + '">' + esc(item.tteLabel) + '</span></td>' +
              '<td style="text-align:right"><button class="btn btn-sm ' + (isSel ? 'btn-soft' : 'btn-outline') + '" data-pick-pjb="' + esc(item.id) + '">' + (isSel ? 'Dipilih' : 'Kelola') + '</button></td></tr>';
          }).join('') + '</tbody></table></div>' +

          '<form class="card" id="formDetailPejabat"><div class="sec-head"><div><h3>Detail Pejabat (<code class="mono">DE_Pejabat</code>)</h3><p style="font-size:12px;color:var(--text-2)">Atur identitas resmi, masa jabatan, spesimen privat, dan PIN 6 digit.</p></div><span class="badge b-primary mono" id="pjbIdBadge">' + esc(sel.id) + '</span></div>' +
          '<div class="form-group"><label>Nama Lengkap &amp; Gelar <span class="req">*</span></label><input class="input" name="nama" value="' + esc(sel.nama) + '" required></div>' +
          '<div class="form-grid"><div class="form-group"><label>NIP</label><input class="input mono" name="nip" value="' + esc(sel.nip === '-' ? '' : sel.nip) + '"></div><div class="form-group"><label>Jabatan Resmi</label><input class="input" name="jabatan" value="' + esc(sel.jabatan) + '"></div></div>' +
          '<div class="form-group"><label>Email Akun Google (Validasi TTE) <span class="req">*</span></label><input class="input mono" type="email" name="email" value="' + esc(sel.email) + '" required></div>' +
          '<div class="form-grid"><div class="form-group"><label>Masa Jabatan Mulai</label><input class="input mono" type="date" name="mulai" value="' + esc(sel.mulai.length === 10 ? sel.mulai : '2024-01-15') + '"></div><div class="form-group"><label>Masa Jabatan Selesai</label><input class="input mono" type="date" name="selesai" value="' + esc(sel.selesai.length === 10 ? sel.selesai : '2028-01-15') + '"></div></div>' +
          '<div style="border-top:1px solid var(--border);padding-top:12px;margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px"><b>Spesimen TTD &amp; Stempel Privat</b><span style="color:var(--ok-text);font-weight:600">06_Spesimen_Pejabat/</span></div>' +
          '<div class="spec-grid"><div class="spec-card"><small>Spesimen TTD</small><div class="spec-box"><svg width="88" height="36" viewBox="0 0 120 48" fill="none" stroke="#1B4332" stroke-width="2.5" stroke-linecap="round"><path d="M12 34 C22 14, 34 10, 38 30 C42 42, 54 16, 66 24 C74 30, 82 14, 96 22 C102 25, 108 22, 112 20"/></svg></div><button type="button" class="link-btn" id="btnGantiTtd">Ganti TTD</button></div>' +
          '<div class="spec-card"><small>Stempel Dinas</small><div class="spec-box"><svg width="44" height="44" viewBox="0 0 48 48" fill="none" stroke="#1B4332" stroke-width="1.8"><circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="12" stroke-dasharray="3 2"/><text x="24" y="27" text-anchor="middle" font-size="7" fill="#1B4332" stroke="none" font-weight="bold">GARUT</text></svg></div><button type="button" class="link-btn" id="btnGantiStempel">Ganti Stempel</button></div></div></div>' +
          '<div style="border-top:1px solid var(--border);padding-top:12px;margin-bottom:14px"><div style="display:flex;justify-content:space-between;margin-bottom:6px"><label style="margin:0;font-size:13px;font-weight:600">PIN Persetujuan TTE (6 Digit)</label><span class="badge b-ok">pinHash Aktif</span></div><div style="display:flex;gap:8px"><input class="input mono" id="pjbPinNew" type="password" inputmode="numeric" maxlength="6" placeholder="Atur PIN 6 digit baru..."><button type="button" class="btn btn-sm btn-outline btn-sq" id="btnUpdatePinPjb">Perbarui PIN</button></div><small style="font-size:11.5px;color:var(--text-2)">PIN di-hash dengan salt; terkunci 15 menit jika salah 5×.</small></div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border);padding-top:12px"><label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600"><input type="checkbox" name="aktif" ' + (sel.aktif !== 'TIDAK' ? 'checked' : '') + '> Status Aktif</label><button type="submit" class="btn btn-primary btn-sq">Simpan Data Pegawai</button></div></form></div>';

        $('pjbSearch').oninput = function () { STATE._pjbQ = this.value; loadAdminTab(); };
        $('pjbRoleFilter').onchange = function () { STATE._pjbRole = this.value; loadAdminTab(); };
        $('btnTambahPegawai').onclick = function () { STATE._selPjbId = 'BARU'; loadAdminTab(); toast('Formulir pegawai/pejabat baru siap diisi.', 'info'); };
        $('btnGantiTtd').onclick = function () { toast('Unggah spesimen TTD ke folder privat 06_Spesimen_Pejabat/.', 'info'); };
        $('btnGantiStempel').onclick = function () { toast('Unggah stempel dinas ke folder privat 06_Spesimen_Pejabat/.', 'info'); };
        $('btnUpdatePinPjb').onclick = function () {
          var v = $('pjbPinNew').value.trim();
          if (!/^\d{6}$/.test(v)) return toast('Masukkan tepat 6 digit angka PIN.', 'err');
          api('de.pin.atur', { pin: v }).then(function () { $('pjbPinNew').value = ''; toast('PIN 6 digit berhasil diperbarui (pinHash + salt).', 'ok'); }).catch(function (e) { toast(e.message, 'err'); });
        };
        $('formDetailPejabat').onsubmit = function (e) {
          e.preventDefault(); var fd = new FormData(e.target);
          api('de.pejabat.simpan', {
            id: sel.id === 'BARU' ? '' : sel.id,
            nama: fd.get('nama'), nip: fd.get('nip'), jabatan: fd.get('jabatan'),
            email: fd.get('email'), mulai: fd.get('mulai'), selesai: fd.get('selesai'),
            aktif: fd.get('aktif') ? 'YA' : 'TIDAK'
          }).then(function (r) { STATE._selPjbId = r.id || sel.id; toast(r.message || 'Data pegawai & pejabat disimpan.', 'ok'); loadAdminTab(); }).catch(function (err) { toast(err.message, 'err'); });
        };
      });
    } else if (tab === 'notif') {
      Promise.all([api('admin.rahasia.status'), api('admin.pengaturan.ambil'), api('admin.notif.log')]).then(function (res) {
        var st = res[0], cfg = res[1] || {}, logs = res[2];
        box.innerHTML = '<div class="form-grid" style="margin-bottom:16px">' +
          '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3>WhatsApp Gateway (Fonnte)</h3><label class="switch"><input type="checkbox" id="swWa" ' + (cfg.NOTIF_WA_AKTIF !== 'off' ? 'checked' : '') + '><span class="slider"></span></label></div>' +
          '<div class="chip-row" style="margin-bottom:10px">' + Object.keys(st).map(function (k) { return '<span class="badge ' + (st[k].ada ? 'b-ok' : 'b-muted') + '">' + esc(k) + ': ' + (st[k].ada ? esc(st[k].tersamar) : 'Script Properties') + '</span>'; }).join('') + '</div>' +
          '<textarea class="textarea" id="tplWa" rows="3">' + esc(cfg.WA_TPL_STATUS || '') + '</textarea>' +
          '<div class="chip-row">' + ['{nama}', '{no_tiket}', '{layanan}', '{status}', '{link_lacak}'].map(function (ph) { return '<button type="button" class="chip-btn" data-ins-ph="' + ph + '">' + ph + '</button>'; }).join('') + '</div></div>' +
          '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3>Email Otomatis (GmailApp)</h3><label class="switch"><input type="checkbox" id="swEmail" ' + (cfg.NOTIF_EMAIL_AKTIF !== 'off' ? 'checked' : '') + '><span class="slider"></span></label></div>' +
          '<div class="form-group"><label>Subjek Email</label><input class="input" id="tplEmailSub" value="' + esc(cfg.EMAIL_TPL_SUBJEK || '') + '"></div>' +
          '<button class="btn btn-primary btn-sm" id="btnSimpanNotif">Simpan Pengaturan</button></div></div>' +
          '<div class="table-wrap"><table><thead><tr><th>Waktu</th><th>Tiket</th><th>Kanal</th><th>Tujuan</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
          logs.map(function (n) { return '<tr><td style="font-size:12px">' + esc(n.waktu) + '</td><td class="mono">' + esc(n.no_tiket) + '</td><td><b>' + esc(n.kanal) + '</b></td><td>' + esc(n.tujuan) + '</td><td>' + badge(n.status_kirim) + '</td><td><button class="btn btn-sm btn-ghost" data-resend="' + esc(n.id) + '">Kirim Ulang</button></td></tr>'; }).join('') + '</tbody></table></div>';
        $('btnSimpanNotif').onclick = function () {
          api('admin.pengaturan.simpan', {
            NOTIF_WA_AKTIF: $('swWa').checked ? 'on' : 'off',
            NOTIF_EMAIL_AKTIF: $('swEmail').checked ? 'on' : 'off',
            WA_TPL_STATUS: $('tplWa').value, EMAIL_TPL_SUBJEK: $('tplEmailSub').value
          }).then(function () { toast('Pengaturan notifikasi tersimpan.', 'ok'); }).catch(function (e) { toast(e.message, 'err'); });
        };
      });
    } else {
      Promise.all([api('admin.audit.list'), api('de.dokumen.listAll')]).then(function (res) {
        var logs = res[0], doks = (res[1] || []).filter(function (d) { return d.status === 'TERBIT'; });
        var q = STATE.auditQ.toLowerCase();
        var fLogs = q ? logs.filter(function (l) { return (l.no_tiket + ' ' + l.actor_nama + ' ' + l.catatan + ' ' + l.status_baru).toLowerCase().indexOf(q) >= 0; }) : logs;
        STATE._lastAuditLogs = fLogs;
        box.innerHTML = '<div class="filter-row"><div class="search-box">' + ic('search', 'ic-sm') + '<input id="auditSearch" placeholder="Cari aktor / tiket / aksi..." value="' + esc(STATE.auditQ) + '"></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-sm btn-outline" id="btnExportAudit">' + ic('download', 'ic-sm') + ' Export CSV</button>' +
          (doks.length ? '<button class="btn btn-sm btn-danger-outline" id="btnOpenTarik">Tarik Kembali Dokumen</button>' : '') + '</div></div>' +
          '<div class="table-wrap"><table><thead><tr><th>Waktu</th><th>Tiket</th><th>Status / Aksi</th><th>Aktor</th><th>Catatan</th></tr></thead><tbody>' +
          fLogs.map(function (l) { return '<tr><td style="font-size:12px">' + esc(l.waktu) + '</td><td class="mono">' + esc(l.no_tiket) + '</td><td>' + badge(l.status_baru) + '</td><td><b>' + esc(l.actor_nama) + '</b><div style="font-size:11px;color:var(--text-2)">' + esc(l.actor_role) + '</div></td><td style="font-size:12.5px">' + esc(l.catatan) + '</td></tr>'; }).join('') + '</tbody></table></div>';
        $('auditSearch').oninput = function () { STATE.auditQ = this.value; loadAdminTab(); };
        $('btnExportAudit').onclick = function () { exportCsvFile('audit_gapura_sukaresmi.csv', ['Waktu', 'Tiket', 'Status', 'Aktor', 'Peran', 'Catatan'], fLogs.map(function (l) { return [l.waktu, l.no_tiket, l.status_baru, l.actor_nama, l.actor_role, l.catatan]; })); };
        var bt = $('btnOpenTarik');
        if (bt) bt.onclick = function () { openTarikModal(doks); };
      });
    }
  }

  // ─── Helper Struktur Sub Pelayanan (Rekursif Maks. 4 Tingkat) ─────────────
  function getAssetFlags(obj) {
    var o = obj || {};
    var a = o.aset_aktif;
    if (a && typeof a === 'object') {
      return {
        video: !!a.video,
        pdf: !!a.pdf,
        form: !!a.form,
        roadmap: !!a.roadmap
      };
    }
    return {
      video: !!o.link_video_edukasi,
      pdf: !!o.file_id_pdf_panduan,
      form: !!o.file_id_formulir,
      roadmap: Array.isArray(o.roadmap) ? o.roadmap.length > 0 : true
    };
  }

  function renderAssetConfigHtml(af) {
    return '<div class="form-group" style="margin-top:4px"><label>Pengaturan Status Aset Terpisah</label>' +
      '<div class="asset-grid-2x2">' +
      '<label class="asset-check-card"><span>Video Edukasi</span><input type="checkbox" name="aset_video"' + (af.video ? ' checked' : '') + '></label>' +
      '<label class="asset-check-card"><span>PDF Panduan</span><input type="checkbox" name="aset_pdf"' + (af.pdf ? ' checked' : '') + '></label>' +
      '<label class="asset-check-card"><span>Form Pengajuan</span><input type="checkbox" name="aset_form"' + (af.form ? ' checked' : '') + '></label>' +
      '<label class="asset-check-card"><span>Roadmap Alur</span><input type="checkbox" name="aset_roadmap"' + (af.roadmap ? ' checked' : '') + '></label>' +
      '</div></div>';
  }

  function flattenLayananHierarchy(rows, collapsedMap, q) {
    var out = [];
    (rows || []).forEach(function (l, rIdx) {
      var ord1 = ('00' + (rIdx + 1)).slice(-2);
      var subs = Array.isArray(l.sub_layanan) ? l.sub_layanan : [];
      var rootItems = [];
      function walk(nodes, lvl, ordPrefix, codePrefix, pathPrefix) {
        (nodes || []).forEach(function (n, idx) {
          var curOrd = lvl === 4 ? (ordPrefix + String.fromCharCode(97 + (idx % 26))) : (ordPrefix + '.' + (idx + 1));
          var curCode = n.kode || (codePrefix + '.' + (lvl === 4 ? String.fromCharCode(97 + (idx % 26)) : (idx + 1)));
          var curPath = pathPrefix.concat([idx]);
          var kids = (lvl < 4 && Array.isArray(n.sub_layanan)) ? n.sub_layanan : [];
          rootItems.push({
            level: lvl, rootId: l.id_layanan, path: curPath, urutan: curOrd,
            code: curCode, nama: n.nama || '(Tanpa Nama)', kategori: n.kategori || l.kategori || 'Umum',
            sla: n.estimasi_sla_jam || l.estimasi_sla_jam || 24,
            aktif: n.status_aktif !== 'NONAKTIF', hasChildren: kids.length > 0, raw: n
          });
          if (kids.length) walk(kids, lvl + 1, curOrd, curCode, curPath);
        });
      }
      walk(subs, 2, ord1, l.id_layanan || l.kode_layanan, []);
      var rootEntry = {
        level: 1, rootId: l.id_layanan, path: [], urutan: ord1,
        code: l.id_layanan || l.kode_layanan, nama: l.nama_layanan, kategori: l.kategori || 'Umum',
        sla: l.estimasi_sla_jam || 24, aktif: (l.status_aktif || 'AKTIF') === 'AKTIF',
        hasChildren: subs.length > 0, raw: l
      };
      if (q) {
        var rMatch = (rootEntry.code + ' ' + rootEntry.nama + ' ' + (l.kode_layanan || '')).toLowerCase().indexOf(q) >= 0;
        var matchedKids = rootItems.filter(function (c) { return (c.code + ' ' + c.nama).toLowerCase().indexOf(q) >= 0; });
        if (rMatch) { out.push(rootEntry); rootItems.forEach(function (c) { out.push(c); }); }
        else if (matchedKids.length) { out.push(rootEntry); matchedKids.forEach(function (c) { out.push(c); }); }
      } else {
        out.push(rootEntry);
        if (!collapsedMap || !collapsedMap[l.id_layanan]) {
          rootItems.forEach(function (c) { out.push(c); });
        }
      }
    });
    return out;
  }

  function openHierNodeModal(opts) {
    var rows = STATE._adminLayananRows || [];
    var root = rows.find(function (x) { return x.id_layanan === opts.rootId; });
    if (!root) return;
    var isAdd = opts.mode === 'add-sub';
    var parentPath = opts.parentPath || [];
    var editPath = opts.path || [];
    var targetLvl = isAdd ? opts.nextLevel : (editPath.length + 1);
    var curNode = isAdd ? { nama: '', kode: '', estimasi_sla_jam: Number(root.estimasi_sla_jam || 24), status_aktif: 'AKTIF', link_video_edukasi: '', file_id_pdf_panduan: '', file_id_formulir: '', de_template_id: '', sub_layanan: [] }
      : getNodeAtPath(root.sub_layanan || [], editPath).node;
    if (!curNode) return;

    var parentLabel = root.id_layanan + ' · ' + root.nama_layanan + ' (L1)';
    if (isAdd && parentPath.length) {
      var pref = getNodeAtPath(root.sub_layanan || [], parentPath);
      if (pref && pref.node) parentLabel = (pref.node.kode || 'SUB') + ' · ' + pref.node.nama + ' (L' + (parentPath.length + 1) + ')';
    } else if (!isAdd && editPath.length > 1) {
      var pref2 = getNodeAtPath(root.sub_layanan || [], editPath.slice(0, -1));
      if (pref2 && pref2.node) parentLabel = (pref2.node.kode || 'SUB') + ' · ' + pref2.node.nama + ' (L' + editPath.length + ')';
    }

    $('modalRoot').innerHTML = '<div class="overlay" id="modalBg"><form class="modal" id="formHierSub" style="max-width:540px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h3>' + (isAdd ? 'Tambah Sub-Pelayanan (Level ' + targetLvl + ')' : 'Edit Sub-Pelayanan (Level ' + targetLvl + ')') + '</h3>' +
      '<button type="button" class="btn btn-sm btn-ghost" id="btnCloseModal">' + ic('x') + '</button></div>' +
      '<div class="form-grid">' +
      '<div class="form-group"><label>Level Layanan</label><input class="input" value="Level ' + targetLvl + ' — ' + (targetLvl === 4 ? 'Varian Spesifik' : 'Sub-Layanan') + '" readonly></div>' +
      '<div class="form-group"><label>Induk Layanan (Parent)</label><input class="input" value="' + esc(parentLabel) + '" readonly></div></div>' +
      '<div class="form-grid">' +
      '<div class="form-group"><label>Kode Sub-Layanan</label><input class="input mono" name="kode" value="' + esc(curNode.kode || '') + '" placeholder="KTP-BR"></div>' +
      '<div class="form-group"><label>Estimasi SLA (Jam)</label><input class="input" type="number" min="1" name="estimasi_sla_jam" value="' + esc(curNode.estimasi_sla_jam || 24) + '"></div></div>' +
      '<div class="form-group"><label>Nama Sub-Layanan <span class="req">*</span></label><input class="input" name="nama" value="' + esc(curNode.nama || '') + '" placeholder="Contoh: KTP Baru / SKTM Pendidikan" required></div>' +
      '<div class="form-group"><label>Link Video Edukasi (Embed URL)</label><input class="input" name="link_video_edukasi" value="' + esc(curNode.link_video_edukasi || '') + '" placeholder="https://www.youtube.com/embed/..."></div>' +
      '<div class="form-grid">' +
      '<div class="form-group"><label>Drive File ID — PDF Panduan</label><input class="input mono" name="file_id_pdf_panduan" value="' + esc(curNode.file_id_pdf_panduan || '') + '" placeholder="Opsional"></div>' +
      '<div class="form-group"><label>Drive File ID — Formulir</label><input class="input mono" name="file_id_formulir" value="' + esc(curNode.file_id_formulir || '') + '" placeholder="Opsional"></div></div>' +
      '<div class="form-grid">' +
      '<div class="form-group"><label>Template DE (<code class="mono">de_template_id</code>)</label><input class="input mono" name="de_template_id" value="' + esc(curNode.de_template_id || '') + '" placeholder="Opsional"></div>' +
      '<div class="form-group"><label>Status</label><select class="select" name="status_aktif"><option value="AKTIF"' + (curNode.status_aktif !== 'NONAKTIF' ? ' selected' : '') + '>AKTIF</option><option value="NONAKTIF"' + (curNode.status_aktif === 'NONAKTIF' ? ' selected' : '') + '>NONAKTIF</option></select></div></div>' +
      renderAssetConfigHtml(getAssetFlags(curNode)) +
      (!isAdd ? '<div style="background:#EEF2FF;border:1px solid #C7D2FE;border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;margin:4px 0 8px"><div style="font-size:12.5px"><b>Roadmap Portal Warga</b><div style="color:var(--text-2);font-size:11.5px">' + ((curNode.roadmap && curNode.roadmap.length) ? curNode.roadmap.length + ' tahap khusus' : 'Mengikuti roadmap layanan induk') + '</div></div><button type="button" class="btn btn-sm btn-outline" id="btnOpenRmSub">Atur Roadmap</button></div>' : '') +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px">' +
      (!isAdd ? '<button type="button" class="btn btn-sm btn-outline" style="color:var(--danger-text);border-color:#FECACA" id="btnDelHierSub">Hapus Sub</button>' : '<span></span>') +
      '<div style="display:flex;gap:8px"><button type="button" class="btn btn-outline" id="btnCancelHier">Batal</button><button type="submit" class="btn btn-primary">Simpan Perubahan</button></div></div></form></div>';

    $('btnCloseModal').onclick = $('btnCancelHier').onclick = closeModal;
    $('modalBg').onclick = function (e) { if (e.target.id === 'modalBg') closeModal(); };
    var rmSubBtn = $('btnOpenRmSub');
    if (rmSubBtn) rmSubBtn.onclick = function () { openRoadmapModal({ rootId: root.id_layanan, path: editPath }); };
    var delBtn = $('btnDelHierSub');
    if (delBtn) delBtn.onclick = function () {
      var cloned = JSON.parse(JSON.stringify(root.sub_layanan || []));
      var refD = getNodeAtPath(cloned, editPath);
      if (refD) refD.list.splice(refD.index, 1);
      api('layanan.simpan', Object.assign({}, root, { sub_layanan: cloned }))
        .then(function () { closeModal(); toast('Sub-pelayanan dihapus.', 'ok'); loadAdminTab(); })
        .catch(function (err) { toast(err.message, 'err'); });
    };
    $('formHierSub').onsubmit = function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var cloned = JSON.parse(JSON.stringify(root.sub_layanan || []));
      var newAssets = {
        video: !!fd.get('aset_video'),
        pdf: !!fd.get('aset_pdf'),
        form: !!fd.get('aset_form'),
        roadmap: !!fd.get('aset_roadmap')
      };
      var newData = {
        id: isAdd ? ('SUB-' + Math.random().toString(36).slice(2, 7).toUpperCase()) : curNode.id,
        nama: fd.get('nama').trim(),
        kode: fd.get('kode').trim().toUpperCase(),
        estimasi_sla_jam: Number(fd.get('estimasi_sla_jam') || 24),
        link_video_edukasi: fd.get('link_video_edukasi').trim(),
        file_id_pdf_panduan: fd.get('file_id_pdf_panduan').trim(),
        file_id_formulir: fd.get('file_id_formulir').trim(),
        de_template_id: fd.get('de_template_id').trim(),
        status_aktif: fd.get('status_aktif'),
        aset_aktif: newAssets,
        roadmap: isAdd ? [] : (curNode.roadmap || []),
        sub_layanan: isAdd ? [] : (curNode.sub_layanan || [])
      };
      if (isAdd) {
        if (!parentPath.length) cloned.push(newData);
        else {
          var prefA = getNodeAtPath(cloned, parentPath);
          if (prefA && prefA.node) {
            if (!Array.isArray(prefA.node.sub_layanan)) prefA.node.sub_layanan = [];
            prefA.node.sub_layanan.push(newData);
          }
        }
      } else {
        var refE = getNodeAtPath(cloned, editPath);
        if (refE) refE.list[refE.index] = newData;
      }
      api('layanan.simpan', Object.assign({}, root, { sub_layanan: cloned }))
        .then(function () {
          STATE._collapsedRootLyn = STATE._collapsedRootLyn || {};
          STATE._collapsedRootLyn[root.id_layanan] = false;
          closeModal();
          toast('Hierarki layanan (Level ' + targetLvl + ') berhasil disimpan.', 'ok');
          loadAdminTab();
        }).catch(function (err) { toast(err.message, 'err'); });
    };
  }

  function hitungSubStats(nodes, lvl) {
    var curLvl = lvl || 1;
    var total = 0, maxDepth = 0;
    (nodes || []).forEach(function (n) {
      total += 1;
      if (curLvl > maxDepth) maxDepth = curLvl;
      if (Array.isArray(n.sub_layanan) && n.sub_layanan.length) {
        var c = hitungSubStats(n.sub_layanan, curLvl + 1);
        total += c.total;
        if (c.depth > maxDepth) maxDepth = c.depth;
      }
    });
    return { top: (nodes || []).length, total: total, depth: maxDepth };
  }

  function renderSubPreviewItems(nodes, lvl, prefix) {
    return (nodes || []).map(function (n, idx) {
      var num = prefix ? (prefix + '.' + (idx + 1)) : String(idx + 1);
      var pad = (lvl - 1) * 20;
      var line = '<div class="sub-prev-item" style="padding-left:' + pad + 'px">' +
        '<span class="sub-lvl-pill sub-lvl-' + lvl + '">Sub ' + lvl + '</span>' +
        '<span class="sub-prev-branch">' + esc(num) + '.</span>' +
        '<b>' + esc(n.nama || '(Tanpa Nama)') + '</b>' +
        (n.kode ? '<span class="mono" style="font-size:11px;color:var(--text-2)">(' + esc(n.kode) + ')</span>' : '') +
        '<span style="font-size:11px;color:var(--text-2)">• SLA ' + esc(n.estimasi_sla_jam || 24) + 'j</span>' +
        (n.status_aktif === 'NONAKTIF' ? '<span class="badge b-muted">Nonaktif</span>' : '') +
        '</div>';
      var kids = (lvl < 4 && Array.isArray(n.sub_layanan) && n.sub_layanan.length)
        ? renderSubPreviewItems(n.sub_layanan, lvl + 1, num) : '';
      return line + kids;
    }).join('');
  }

  function getNodeAtPath(root, pathArr) {
    var list = root;
    var node = null;
    for (var i = 0; i < pathArr.length; i++) {
      node = list[pathArr[i]];
      if (!node) return null;
      if (i < pathArr.length - 1) {
        if (!Array.isArray(node.sub_layanan)) node.sub_layanan = [];
        list = node.sub_layanan;
      }
    }
    return { list: list, index: pathArr[pathArr.length - 1], node: node };
  }

  function openSubLayananModal(lyn) {
    if (!lyn) return;
    var tree = JSON.parse(JSON.stringify(Array.isArray(lyn.sub_layanan) ? lyn.sub_layanan : []));
    function genId() { return 'SUB-' + Math.random().toString(36).slice(2, 7).toUpperCase(); }

    function renderNodes(nodes, lvl, pathPrefix) {
      if (!nodes.length) return '';
      return nodes.map(function (n, idx) {
        var p = pathPrefix ? (pathPrefix + '.' + idx) : String(idx);
        var canAddChild = lvl < 4;
        var html = '<div class="sub-node lvl-' + lvl + '">' +
          '<div class="sub-node-row">' +
          '<span class="sub-lvl-pill sub-lvl-' + lvl + '">Sub ' + lvl + '</span>' +
          '<input class="input" data-sub-field="nama" data-sub-path="' + p + '" value="' + esc(n.nama || '') + '" placeholder="Nama Sub Pelayanan (contoh: KTP Baru)">' +
          '<input class="input mono" data-sub-field="kode" data-sub-path="' + p + '" value="' + esc(n.kode || '') + '" placeholder="Kode">' +
          '<input class="input" type="number" min="1" data-sub-field="estimasi_sla_jam" data-sub-path="' + p + '" value="' + esc(n.estimasi_sla_jam || 24) + '" title="SLA (Jam)">' +
          '<label class="switch" title="Aktif/Nonaktif"><input type="checkbox" data-sub-field="status_aktif" data-sub-path="' + p + '" ' + (n.status_aktif !== 'NONAKTIF' ? 'checked' : '') + '><span class="slider"></span></label>' +
          '</div>' +
          '<div class="sub-node-actions">' +
          '<span style="font-size:11px;color:var(--text-2)">' + (canAddChild ? 'Dapat ditambah sub tingkat ' + (lvl + 1) : 'Batas maksimal: tingkat 4') + '</span>' +
          '<div class="sub-node-btns">' +
          (canAddChild ? '<button type="button" class="btn btn-sm btn-soft" data-sub-add="' + p + '">+ Sub ' + (lvl + 1) + '</button>' : '') +
          '<button type="button" class="btn btn-sm btn-outline" data-sub-up="' + p + '" title="Naik"' + (idx === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button type="button" class="btn btn-sm btn-outline" data-sub-dn="' + p + '" title="Turun"' + (idx === nodes.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button type="button" class="btn btn-sm btn-outline" style="color:var(--danger-text);border-color:#FECACA" data-sub-del="' + p + '">Hapus</button>' +
          '</div></div></div>';
        if (canAddChild && Array.isArray(n.sub_layanan) && n.sub_layanan.length) {
          html += renderNodes(n.sub_layanan, lvl + 1, p);
        }
        return html;
      }).join('');
    }

    function paintModal() {
      var stats = hitungSubStats(tree);
      $('modalRoot').innerHTML = '<div class="overlay" id="modalBg"><div class="modal" style="max-width:780px">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px">' +
        '<div><h3>Pengaturan Sub Pelayanan — ' + esc(lyn.nama_layanan) + '</h3>' +
        '<div style="font-size:12.5px;color:var(--text-2);margin-top:3px">Kode: <span class="mono">' + esc(lyn.kode_layanan) + '</span> • Total: <b>' + stats.total + ' sub</b> • Kedalaman: <b>' + stats.depth + '/4 tingkat</b></div></div>' +
        '<button type="button" class="btn btn-sm btn-ghost" id="btnCloseModal">' + ic('x') + '</button></div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap">' +
        '<div style="font-size:12px;color:var(--text-2)">Struktur kolom: <span class="mono">Tingkat • Nama Sub • Kode • SLA (Jam) • Aktif</span></div>' +
        '<button type="button" class="btn btn-sm btn-primary btn-sq" id="btnAddSubRoot">' + ic('plus', 'ic-sm') + ' Tambah Sub Tingkat 1</button></div>' +
        '<div class="sub-builder" id="subBuilderBox">' +
        (tree.length ? renderNodes(tree, 1, '') : '<div class="empty-state" style="padding:28px"><h4>Belum ada Sub Pelayanan</h4><p>Klik <b>Tambah Sub Tingkat 1</b> untuk membagi layanan ini (contoh: <b>1. KTP</b>, <b>2. KK</b>).</p></div>') +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:16px;padding-top:12px;border-top:1px solid var(--border);flex-wrap:wrap">' +
        '<span style="font-size:11.5px;color:var(--text-2)">Perubahan disimpan ke Master Pelayanan dan dapat bercabang hingga 4 tingkat.</span>' +
        '<div style="display:flex;gap:8px"><button type="button" class="btn btn-outline" id="btnCancelSub">Batal</button>' +
        '<button type="button" class="btn btn-primary" id="btnSaveSub">Simpan Sub Pelayanan</button></div></div></div></div>';

      $('btnCloseModal').onclick = $('btnCancelSub').onclick = closeModal;
      $('modalBg').onclick = function (e) { if (e.target.id === 'modalBg') closeModal(); };
      $('btnAddSubRoot').onclick = function () {
        tree.push({ id: genId(), nama: '', kode: '', estimasi_sla_jam: Number(lyn.estimasi_sla_jam || 24), status_aktif: 'AKTIF', sub_layanan: [] });
        paintModal();
      };
      var builder = $('subBuilderBox');
      builder.oninput = function (e) {
        var el = e.target;
        var field = el.dataset.subField, pathStr = el.dataset.subPath;
        if (!field || pathStr === undefined) return;
        var ref = getNodeAtPath(tree, pathStr.split('.').map(Number));
        if (!ref) return;
        if (field === 'estimasi_sla_jam') ref.node[field] = Number(el.value || 24);
        else if (field === 'kode') ref.node[field] = el.value.toUpperCase();
        else if (field !== 'status_aktif') ref.node[field] = el.value;
      };
      builder.onchange = function (e) {
        var el = e.target;
        if (el.dataset.subField !== 'status_aktif') return;
        var ref = getNodeAtPath(tree, el.dataset.subPath.split('.').map(Number));
        if (ref) ref.node.status_aktif = el.checked ? 'AKTIF' : 'NONAKTIF';
      };
      builder.onclick = function (e) {
        var addBtn = e.target.closest('[data-sub-add]');
        if (addBtn) {
          var arr = addBtn.dataset.subAdd.split('.').map(Number);
          if (arr.length >= 4) { toast('Maksimal 4 tingkat sub pelayanan.', 'err'); return; }
          var refA = getNodeAtPath(tree, arr);
          if (!refA) return;
          if (!Array.isArray(refA.node.sub_layanan)) refA.node.sub_layanan = [];
          refA.node.sub_layanan.push({ id: genId(), nama: '', kode: '', estimasi_sla_jam: Number(refA.node.estimasi_sla_jam || 24), status_aktif: 'AKTIF', sub_layanan: [] });
          paintModal();
          return;
        }
        var delBtn = e.target.closest('[data-sub-del]');
        if (delBtn) {
          var refD = getNodeAtPath(tree, delBtn.dataset.subDel.split('.').map(Number));
          if (refD) { refD.list.splice(refD.index, 1); paintModal(); }
          return;
        }
        var upBtn = e.target.closest('[data-sub-up]');
        if (upBtn) {
          var refU = getNodeAtPath(tree, upBtn.dataset.subUp.split('.').map(Number));
          if (refU && refU.index > 0) {
            var tmpU = refU.list[refU.index - 1];
            refU.list[refU.index - 1] = refU.list[refU.index];
            refU.list[refU.index] = tmpU;
            paintModal();
          }
          return;
        }
        var dnBtn = e.target.closest('[data-sub-dn]');
        if (dnBtn) {
          var refN = getNodeAtPath(tree, dnBtn.dataset.subDn.split('.').map(Number));
          if (refN && refN.index < refN.list.length - 1) {
            var tmpN = refN.list[refN.index + 1];
            refN.list[refN.index + 1] = refN.list[refN.index];
            refN.list[refN.index] = tmpN;
            paintModal();
          }
          return;
        }
      };
      $('btnSaveSub').onclick = function () {
        var cleaned = tree.filter(function (x) { return String(x.nama || '').trim() !== ''; });
        function pruneEmpty(list) {
          return (list || []).filter(function (x) { return String(x.nama || '').trim() !== ''; }).map(function (x) {
            return Object.assign({}, x, { nama: x.nama.trim(), sub_layanan: pruneEmpty(x.sub_layanan) });
          });
        }
        var finalSub = pruneEmpty(cleaned);
        api('layanan.simpan', Object.assign({}, lyn, { sub_layanan: finalSub }))
          .then(function () {
            STATE._expandedSubLyn = STATE._expandedSubLyn || {};
            STATE._expandedSubLyn[lyn.id_layanan] = finalSub.length > 0;
            closeModal();
            toast('Struktur sub pelayanan disimpan.', 'ok');
            loadAdminTab();
          }).catch(function (err) { toast(err.message, 'err'); });
      };
    }

    paintModal();
  }

  function openLayananModal(lyn) {
    var isNew = !lyn;
    var l = lyn || { id_layanan: 'LYN-' + ('00' + (((STATE._adminLayananRows || []).length) + 1)).slice(-2), kode_layanan: '', nama_layanan: '', kategori: 'Kependudukan', deskripsi_singkat: '', estimasi_sla_jam: 24, link_video_edukasi: '', file_id_pdf_panduan: '', file_id_formulir: '', de_template_id: '', status_aktif: 'AKTIF', sub_layanan: [] };
    var existingSub = Array.isArray(l.sub_layanan) ? l.sub_layanan : [];
    var subStats = hitungSubStats(existingSub);
    $('modalRoot').innerHTML = '<div class="overlay" id="modalBg"><form class="modal" id="formEditLyn" style="max-width:580px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3>' + (isNew ? 'Tambah Pelayanan Baru' : 'Edit Pelayanan — ' + esc(l.id_layanan)) + '</h3><button type="button" class="btn btn-sm btn-ghost" id="btnCloseModal">' + ic('x') + '</button></div>' +
      '<div class="form-grid"><div class="form-group"><label>ID Layanan <span class="req">*</span></label><input class="input mono" name="id_layanan" value="' + esc(l.id_layanan) + '" ' + (isNew ? '' : 'readonly') + ' required></div>' +
      '<div class="form-group"><label>Kode Layanan <span class="req">*</span></label><input class="input mono" name="kode_layanan" value="' + esc(l.kode_layanan) + '" placeholder="SKTM" required></div></div>' +
      '<div class="form-group"><label>Nama Pelayanan <span class="req">*</span></label><input class="input" name="nama_layanan" value="' + esc(l.nama_layanan) + '" required></div>' +
      '<div class="form-grid"><div class="form-group"><label>Kategori</label><select class="select" name="kategori"><option' + (l.kategori === 'Kependudukan' ? ' selected' : '') + '>Kependudukan</option><option' + (l.kategori === 'Perizinan & Usaha' ? ' selected' : '') + '>Perizinan & Usaha</option><option' + (l.kategori === 'Sosial & Kesejahteraan' ? ' selected' : '') + '>Sosial & Kesejahteraan</option><option' + (l.kategori === 'Umum & Hukum' ? ' selected' : '') + '>Umum & Hukum</option></select></div>' +
      '<div class="form-group"><label>Estimasi SLA (Jam)</label><input class="input" type="number" min="1" name="estimasi_sla_jam" value="' + esc(l.estimasi_sla_jam || 24) + '"></div></div>' +
      '<div class="form-group"><label>Deskripsi Singkat</label><textarea class="textarea" name="deskripsi_singkat" rows="2">' + esc(l.deskripsi_singkat || '') + '</textarea></div>' +
      '<div class="form-group"><label>Link Video Edukasi (Embed URL)</label><input class="input" name="link_video_edukasi" value="' + esc(l.link_video_edukasi || '') + '" placeholder="https://www.youtube.com/embed/..."></div>' +
      '<div class="form-grid"><div class="form-group"><label>Drive File ID Panduan PDF</label><input class="input mono" name="file_id_pdf_panduan" value="' + esc(l.file_id_pdf_panduan || '') + '"></div>' +
      '<div class="form-group"><label>Drive File ID Formulir</label><input class="input mono" name="file_id_formulir" value="' + esc(l.file_id_formulir || '') + '"></div></div>' +
      '<div class="form-grid"><div class="form-group"><label>Template Surat DE (<code class="mono">de_template_id</code>)</label><input class="input mono" name="de_template_id" value="' + esc(l.de_template_id || '') + '" placeholder="TPL-SKTM"></div>' +
      '<div class="form-group"><label>Status</label><select class="select" name="status_aktif"><option value="AKTIF"' + (l.status_aktif !== 'NONAKTIF' ? ' selected' : '') + '>AKTIF</option><option value="NONAKTIF"' + (l.status_aktif === 'NONAKTIF' ? ' selected' : '') + '>NONAKTIF</option></select></div></div>' +
      renderAssetConfigHtml(getAssetFlags(l)) +
      (!isNew ? '<div style="background:#EEF2FF;border:1px solid #C7D2FE;border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;margin:4px 0 8px"><div style="font-size:12.5px"><b>Roadmap Portal Warga</b><div style="color:var(--text-2);font-size:11.5px">Saat ini: ' + ((l.roadmap || []).length) + ' tahap alur layanan</div></div><button type="button" class="btn btn-sm btn-outline" id="btnOpenRmL1">Atur Roadmap</button></div>' : '') +
      (!isNew ? '<div style="background:var(--primary-soft);border:1px solid #C6EBD3;border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;margin:4px 0 8px"><div style="font-size:12.5px"><b>Sub Pelayanan (Maks. 4 Tingkat)</b><div style="color:var(--text-2);font-size:11.5px">Saat ini: ' + subStats.total + ' sub (kedalaman ' + subStats.depth + '/4)</div></div><button type="button" class="btn btn-sm btn-primary" id="btnOpenSubFromEdit">Atur Sub</button></div>' : '') +
      '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px"><button type="button" class="btn btn-outline" id="btnCancelLyn">Batal</button><button type="submit" class="btn btn-primary">Simpan Pelayanan</button></div></form></div>';
    $('btnCloseModal').onclick = $('btnCancelLyn').onclick = closeModal;
    $('modalBg').onclick = function (e) { if (e.target.id === 'modalBg') closeModal(); };
    var btnSubEdit = $('btnOpenSubFromEdit');
    if (btnSubEdit) btnSubEdit.onclick = function () { openSubLayananModal(l); };
    var btnRmL1 = $('btnOpenRmL1');
    if (btnRmL1) btnRmL1.onclick = function () { openRoadmapModal({ rootId: l.id_layanan, path: [] }); };
    $('formEditLyn').onsubmit = function (e) {
      e.preventDefault(); var fd = new FormData(e.target);
      api('layanan.simpan', {
        id_layanan: fd.get('id_layanan').trim(),
        kode_layanan: fd.get('kode_layanan').trim().toUpperCase(),
        nama_layanan: fd.get('nama_layanan').trim(),
        kategori: fd.get('kategori'),
        estimasi_sla_jam: Number(fd.get('estimasi_sla_jam') || 24),
        deskripsi_singkat: fd.get('deskripsi_singkat').trim(),
        link_video_edukasi: fd.get('link_video_edukasi').trim(),
        file_id_pdf_panduan: fd.get('file_id_pdf_panduan').trim(),
        file_id_formulir: fd.get('file_id_formulir').trim(),
        de_template_id: fd.get('de_template_id').trim(),
        status_aktif: fd.get('status_aktif'),
        aset_aktif: {
          video: !!fd.get('aset_video'),
          pdf: !!fd.get('aset_pdf'),
          form: !!fd.get('aset_form'),
          roadmap: !!fd.get('aset_roadmap')
        },
        roadmap: Array.isArray(l.roadmap) ? l.roadmap : [],
        sub_layanan: existingSub
      }).then(function () { closeModal(); toast(isNew ? 'Pelayanan baru berhasil ditambahkan.' : 'Perubahan pelayanan disimpan.', 'ok'); loadAdminTab(); }).catch(function (err) { toast(err.message, 'err'); });
    };
  }

  function openRoadmapModal(opts) {
    var rows = STATE._adminLayananRows || [];
    var root = rows.find(function (x) { return x.id_layanan === opts.rootId; });
    if (!root) return;
    var pathArr = opts.path || [];
    var isSub = pathArr.length > 0;
    var targetObj = isSub ? (getNodeAtPath(root.sub_layanan || [], pathArr) || {}).node : root;
    if (!targetObj) return;
    var targetName = isSub ? (targetObj.nama + ' (' + root.nama_layanan + ')') : root.nama_layanan;
    var af = getAssetFlags(targetObj);
    var showInPortal = !!af.roadmap;
    var steps = JSON.parse(JSON.stringify(Array.isArray(targetObj.roadmap) ? targetObj.roadmap : []));

    var stdSteps = [
      { urutan: 1, judul_tahap: 'Unduh Form & Siapkan Berkas', estimasi_durasi: '10 Menit', penanggung_jawab: 'Warga', deskripsi_tahap: 'Pelajari video edukasi, panduan PDF, lalu unduh formulir.' },
      { urutan: 2, judul_tahap: 'Ajukan Permohonan Online', estimasi_durasi: '5 Menit', penanggung_jawab: 'Warga', deskripsi_tahap: 'Isi identitas, nomor WA/Email aktif, dan unggah berkas.' },
      { urutan: 3, judul_tahap: 'Verifikasi & Approve Loket', estimasi_durasi: '2–4 Jam', penanggung_jawab: 'Petugas Loket', deskripsi_tahap: 'Petugas loket memeriksa kelengkapan dan menyetujui layanan.' },
      { urutan: 4, judul_tahap: 'Pembuatan Surat Otomatis', estimasi_durasi: '15 Menit', penanggung_jawab: 'Operator DE', deskripsi_tahap: 'Mesin gas-doc-engine mengisi template dari database pemohon.' },
      { urutan: 5, judul_tahap: 'TTD Penanggung Jawab / Pejabat', estimasi_durasi: '2–6 Jam', penanggung_jawab: 'Pejabat TTE', deskripsi_tahap: 'Tanda tangan elektronik (Google + PIN 6 digit) & QR eTTD.' },
      { urutan: 6, judul_tahap: 'Unduh Hasil Ber-QR & Cek Hash', estimasi_durasi: 'Instan', penanggung_jawab: 'Warga', deskripsi_tahap: 'Notifikasi WA/Email terkirim; unduh PDF sah & cek keaslian.' }
    ];

    function paintRm() {
      $('modalRoot').innerHTML = '<div class="overlay" id="modalBg"><div class="modal" style="max-width:780px">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px">' +
        '<div><h3>Pengaturan Roadmap Portal Warga</h3>' +
        '<div style="font-size:12.5px;color:var(--text-2);margin-top:3px">' + esc(targetName) + ' • <b>' + steps.length + ' Tahap</b></div></div>' +
        '<button type="button" class="btn btn-sm btn-ghost" id="btnCloseModal">' + ic('x') + '</button></div>' +

        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;background:var(--primary-soft);border:1px solid #C6EBD3;border-radius:10px;padding:10px 12px;margin-bottom:12px">' +
        '<label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;cursor:pointer"><input type="checkbox" id="chkShowRmPortal" ' + (showInPortal ? 'checked' : '') + ' style="width:16px;height:16px;accent-color:var(--primary)"> Tampilkan Roadmap ini di Portal Warga</label>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
        '<button type="button" class="btn btn-sm btn-outline" id="btnFillStdRm">Isi 6 Tahap Standar</button>' +
        '<button type="button" class="btn btn-sm btn-primary btn-sq" id="btnAddRmStep">' + ic('plus', 'ic-sm') + ' Tambah Tahap</button></div></div>' +

        '<div class="rm-editor-list" id="rmEditorList">' +
        (steps.length ? steps.map(function (st, idx) {
          return '<div class="rm-editor-item">' +
            '<div class="rm-editor-top">' +
            '<div style="display:flex;align-items:center;gap:8px"><span class="rm-num">' + (idx + 1) + '</span><strong style="font-size:13px">Tahap ' + (idx + 1) + '</strong></div>' +
            '<div style="display:flex;gap:4px">' +
            '<button type="button" class="btn btn-sm btn-outline" data-rm-up="' + idx + '"' + (idx === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button type="button" class="btn btn-sm btn-outline" data-rm-dn="' + idx + '"' + (idx === steps.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button type="button" class="btn btn-sm btn-outline" style="color:var(--danger-text);border-color:#FECACA" data-rm-del="' + idx + '">Hapus</button></div></div>' +
            '<div class="rm-grid-3">' +
            '<input class="input" data-rm-f="judul_tahap" data-rm-i="' + idx + '" value="' + esc(st.judul_tahap || '') + '" placeholder="Judul Tahap (mis. Verifikasi Loket)">' +
            '<input class="input" data-rm-f="estimasi_durasi" data-rm-i="' + idx + '" value="' + esc(st.estimasi_durasi || '') + '" placeholder="Durasi (mis. 2–4 Jam)">' +
            '<input class="input" data-rm-f="penanggung_jawab" data-rm-i="' + idx + '" value="' + esc(st.penanggung_jawab || '') + '" placeholder="Penanggung Jawab">' +
            '</div>' +
            '<input class="input" data-rm-f="deskripsi_tahap" data-rm-i="' + idx + '" value="' + esc(st.deskripsi_tahap || '') + '" placeholder="Deskripsi singkat yang tampil ke warga di Portal Warga">' +
            '</div>';
        }).join('') : '<div class="empty-state" style="padding:26px"><h4>Belum ada tahapan Roadmap</h4><p>Klik <b>Tambah Tahap</b> atau <b>Isi 6 Tahap Standar</b> untuk menyusun alur yang tampil di Portal Warga.</p></div>') +
        '</div>' +

        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:14px;padding-top:12px;border-top:1px solid var(--border);flex-wrap:wrap">' +
        '<span style="font-size:11.5px;color:var(--text-2)">Perubahan langsung muncul pada kartu <b>Roadmap Alur Layanan</b> di Portal Warga.</span>' +
        '<div style="display:flex;gap:8px"><button type="button" class="btn btn-outline" id="btnCancelRm">Batal</button>' +
        '<button type="button" class="btn btn-primary" id="btnSaveRm">Simpan Roadmap</button></div></div></div></div>';

      $('btnCloseModal').onclick = $('btnCancelRm').onclick = closeModal;
      $('modalBg').onclick = function (e) { if (e.target.id === 'modalBg') closeModal(); };
      $('chkShowRmPortal').onchange = function () { showInPortal = this.checked; };
      $('btnAddRmStep').onclick = function () {
        steps.push({ urutan: steps.length + 1, judul_tahap: '', estimasi_durasi: '1 Jam', penanggung_jawab: 'Petugas Loket', deskripsi_tahap: '' });
        paintRm();
      };
      $('btnFillStdRm').onclick = function () {
        steps = JSON.parse(JSON.stringify(stdSteps));
        paintRm();
      };
      var listBox = $('rmEditorList');
      listBox.oninput = function (e) {
        var el = e.target;
        var f = el.dataset.rmF, i = el.dataset.rmI;
        if (!f || i === undefined) return;
        steps[Number(i)][f] = el.value;
      };
      listBox.onclick = function (e) {
        var del = e.target.closest('[data-rm-del]');
        if (del) { steps.splice(Number(del.dataset.rmDel), 1); paintRm(); return; }
        var up = e.target.closest('[data-rm-up]');
        if (up) {
          var iu = Number(up.dataset.rmUp);
          if (iu > 0) { var tu = steps[iu - 1]; steps[iu - 1] = steps[iu]; steps[iu] = tu; paintRm(); }
          return;
        }
        var dn = e.target.closest('[data-rm-dn]');
        if (dn) {
          var idn = Number(dn.dataset.rmDn);
          if (idn < steps.length - 1) { var tdn = steps[idn + 1]; steps[idn + 1] = steps[idn]; steps[idn] = tdn; paintRm(); }
          return;
        }
      };
      $('btnSaveRm').onclick = function () {
        var cleaned = steps
          .filter(function (s) { return String(s.judul_tahap || '').trim() !== ''; })
          .map(function (s, idx) {
            return {
              urutan: idx + 1,
              judul_tahap: s.judul_tahap.trim(),
              estimasi_durasi: String(s.estimasi_durasi || '').trim() || '-',
              penanggung_jawab: String(s.penanggung_jawab || '').trim() || '-',
              deskripsi_tahap: String(s.deskripsi_tahap || '').trim()
            };
          });
        var nextAf = Object.assign({}, af, { roadmap: showInPortal });
        var payload;
        if (!isSub) {
          payload = Object.assign({}, root, { roadmap: cleaned, aset_aktif: nextAf });
        } else {
          var clSub = JSON.parse(JSON.stringify(root.sub_layanan || []));
          var refR = getNodeAtPath(clSub, pathArr);
          if (refR && refR.node) {
            refR.node.roadmap = cleaned;
            refR.node.aset_aktif = nextAf;
          }
          payload = Object.assign({}, root, { sub_layanan: clSub });
        }
        api('layanan.simpan', payload).then(function () {
          closeModal();
          toast('Roadmap Portal Warga (' + cleaned.length + ' tahap) berhasil disimpan.', 'ok');
          loadAdminTab();
        }).catch(function (err) { toast(err.message, 'err'); });
      };
    }

    paintRm();
  }

  function openAddUserModal() {
    $('modalRoot').innerHTML = '<div class="overlay" id="modalBg"><form class="modal" id="formAddUsr">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3>Tambah Akun Pengguna</h3><button type="button" class="btn btn-sm btn-ghost" id="btnCloseModal">' + ic('x') + '</button></div>' +
      '<div class="form-group"><label>Nama Lengkap <span class="req">*</span></label><input class="input" name="nama" required></div>' +
      '<div class="form-group"><label>Email Dinas <span class="req">*</span></label><input class="input" type="email" name="email" required></div>' +
      '<div class="form-group"><label>Peran (RBAC) <span class="req">*</span></label><select class="select" name="role"><option>PETUGAS_LOKET</option><option>PEJABAT_TTE</option><option>SEKMAT</option><option>CAMAT</option><option>ADMIN</option><option>SUPER_ADMIN</option></select></div>' +
      '<div class="form-group"><label>Kata Sandi Awal (min. 6 karakter)</label><input class="input" type="password" name="password" placeholder="••••••"></div>' +
      '<div style="display:flex;justify-content:flex-end;gap:10px"><button type="button" class="btn btn-outline" id="btnCancelUsr">Batal</button><button type="submit" class="btn btn-primary">Simpan</button></div></form></div>';
    $('btnCloseModal').onclick = $('btnCancelUsr').onclick = closeModal;
    $('formAddUsr').onsubmit = function (e) {
      e.preventDefault(); var fd = new FormData(e.target);
      api('admin.users.simpan', { nama: fd.get('nama'), email: fd.get('email'), role: fd.get('role'), password: fd.get('password') }).then(function () { closeModal(); toast('Pengguna disimpan.', 'ok'); loadAdminTab(); }).catch(function (err) { toast(err.message, 'err'); });
    };
  }

  function openTarikModal(doks) {
    $('modalRoot').innerHTML = '<div class="overlay" id="modalBg"><form class="modal" id="formTarik">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3>Tarik Kembali Dokumen TERBIT</h3><button type="button" class="btn btn-sm btn-ghost" id="btnCloseModal">' + ic('x') + '</button></div>' +
      '<div class="alert-box alert-err" style="margin-bottom:12px">' + ic('alert', 'ic-sm') + '<span>Status dokumen akan berubah menjadi <b>DITARIK</b> dan langsung dilaporkan ke Verifikasi Pusat.</span></div>' +
      '<div class="form-group"><label>Pilih Dokumen TERBIT</label><select class="select" id="pickTarik">' + doks.map(function (d) { return '<option value="' + esc(d.id) + '">' + esc(d.nomor) + ' (' + esc(d.no_tiket) + ')</option>'; }).join('') + '</select></div>' +
      '<div class="form-group"><label>Alasan Penarikan <span class="req">*</span></label><textarea class="textarea" id="alasanTarik" rows="3" required placeholder="Contoh: Koreksi ejaan nama pemohon sesuai KK terbaru."></textarea></div>' +
      '<div style="display:flex;justify-content:flex-end;gap:10px"><button type="button" class="btn btn-outline" id="btnCancelTarik">Batal</button><button type="submit" class="btn btn-danger">Konfirmasi Tarik Kembali</button></div></form></div>';
    $('btnCloseModal').onclick = $('btnCancelTarik').onclick = closeModal;
    $('formTarik').onsubmit = function (e) {
      e.preventDefault();
      api('de.dokumen.tarikKembali', { dokumenId: $('pickTarik').value, alasan: $('alasanTarik').value.trim() }).then(function () { closeModal(); toast('Dokumen ditandai DITARIK & dilaporkan ke Verifikasi Pusat.', 'warn'); loadAdminTab(); }).catch(function (err) { toast(err.message, 'err'); });
    };
  }

  function closeModal() { $('modalRoot').innerHTML = ''; }
  function refreshBoot() {
    if (!STATE.user) return;
    api('auth.boot').then(function (b) { STATE.bootBadge = b.badge || STATE.bootBadge; }).catch(function () {});
  }

  // ─── Render Utama & Event Binding ─────────────────────────────────────────
  function render() {
    var app = $('app'), r = STATE.route;
    if (r === 'home') app.innerHTML = viewHome();
    else if (r === 'sub-menu') app.innerHTML = viewSubMenu(STATE.param);
    else if (r === 'detail') app.innerHTML = viewDetail(STATE.param);
    else if (r === 'ajukan') app.innerHTML = viewAjukan(STATE.param);
    else if (r === 'lacak') { app.innerHTML = viewLacak(STATE.param); runLacak(STATE.param || 'GS-2026-0042'); }
    else if (r === 'verifikasi') { app.innerHTML = viewVerifikasi(STATE.param); runVerif(STATE.param || 'GSKR2026A8F91C4B7E2D'); }
    else if (r === 'login') app.innerHTML = viewLogin();
    else if (r === 'dashboard') { app.innerHTML = viewDashboard(); api('dash.kpi').then(renderDashData).catch(function (e) { toast(e.message, 'err'); }); }
    else if (r === 'loket') { app.innerHTML = viewLoket(); api('permohonan.list', { status: STATE.loketTab, id_layanan: STATE.loketLyn, q: STATE.loketQ }).then(renderLoketTable).catch(function (e) { toast(e.message, 'err'); }); }
    else if (r === 'doc-engine') { app.innerHTML = viewDocEngine(); Promise.all([api('permohonan.list', {}), api('de.template.list'), api('de.pejabat.list')]).then(function (x) { renderDocEngine(x[0], x[1], x[2]); }); }
    else if (r === 'ttd') { app.innerHTML = viewTtd(); api('de.dokumen.listTtd').then(renderTtdList); }
    else if (r === 'admin') { app.innerHTML = viewAdmin(); loadAdminTab(); }
    else app.innerHTML = viewHome();
    bindEvents();
  }

  function runLacak(no) {
    if (!no) return renderHasilLacak(null);
    api('publik.lacak', { no_tiket: no }).then(renderHasilLacak).catch(function (e) {
      $('hasilLacak').innerHTML = '<div class="alert-box alert-err">' + ic('alert') + '<span>' + esc(e.message) + '</span></div>';
    });
  }
  function runVerif(k) {
    if (!k) return;
    api('publik.verifikasi', { kode: k }).then(renderHasilVerif).catch(function (e) { toast(e.message, 'err'); });
  }

  function bindEvents() {
    if ($('btnMenuMob')) $('btnMenuMob').onclick = function () { $('pubLinks').classList.toggle('open'); };
    if ($('btnSideToggle')) $('btnSideToggle').onclick = function () { $('sidebar').classList.toggle('open'); };
    if ($('btnLogout')) $('btnLogout').onclick = function () { logout(false); };
    if ($('btnAturPin')) $('btnAturPin').onclick = openAturPinModal;
    if ($('btnTestiPrev')) $('btnTestiPrev').onclick = function () { STATE.testiIdx = (STATE.testiIdx - 1 + TESTIMONI.length) % TESTIMONI.length; render(); };
    if ($('btnTestiNext')) $('btnTestiNext').onclick = function () { STATE.testiIdx = (STATE.testiIdx + 1) % TESTIMONI.length; render(); };
    if ($('btnEyePass')) $('btnEyePass').onclick = function () { var ip = $('loginPass'); ip.type = ip.type === 'password' ? 'text' : 'password'; };
    if ($('btnInstallPwa') && STATE.installPrompt) {
      $('btnInstallPwa').classList.remove('hidden');
      $('btnInstallPwa').onclick = function () { STATE.installPrompt.prompt(); STATE.installPrompt = null; $('btnInstallPwa').classList.add('hidden'); };
    }
    if ($('heroTrackForm')) $('heroTrackForm').onsubmit = function (e) { e.preventDefault(); nav('lacak', $('heroTrackInput').value.trim() || 'GS-2026-0042'); };
    if ($('subMenuSearch')) $('subMenuSearch').oninput = function () { STATE._subMenuSearch = this.value; render(); var el = $('subMenuSearch'); if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (_) {} } };
    if ($('btnResetSubMenu')) $('btnResetSubMenu').onclick = function () { STATE._subMenuSearch = ''; render(); };
    if ($('btnSubMenuBack')) $('btnSubMenuBack').onclick = function () { if (Array.isArray(STATE._subMenuDrill)) STATE._subMenuDrill.pop(); render(); };
    if ($('svcSearch')) $('svcSearch').oninput = function () { STATE.searchSvc = this.value; render(); var el = $('svcSearch'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } };
    if ($('btnResetSvc')) $('btnResetSvc').onclick = function () { STATE.searchSvc = ''; STATE.katFilter = 'Semua'; render(); };
    if ($('btnUnduhForm')) $('btnUnduhForm').onclick = function () { toast('Formulir persyaratan diunduh.', 'info'); };
    if ($('inputBerkas')) $('inputBerkas').onchange = function () { $('fileCountInfo').textContent = $('inputBerkas').files.length + ' berkas siap diunggah.'; };
    if ($('formAjukan')) $('formAjukan').onsubmit = function (e) {
      e.preventDefault(); var fd = new FormData(e.target), btn = $('btnSubmitAjukan');
      var subLbl = e.target.dataset.subLabel || '';
      var catTxt = String(fd.get('catatan_pemohon') || '').trim();
      var fullCatatan = subLbl ? ('[Sub: ' + subLbl + '] ' + catTxt).trim() : catTxt;
      btn.disabled = true; btn.textContent = 'Mengirim...';
      api('publik.ajukan', {
        id_layanan: e.target.dataset.id, nik: fd.get('nik'), nama_pemohon: fd.get('nama_pemohon'),
        no_wa: fd.get('no_wa'), email: fd.get('email'), alamat_desa: fd.get('alamat_desa'),
        catatan_pemohon: fullCatatan, berkas: []
      }).then(function (res) { toast('Terkirim! Nomor Tiket: ' + res.no_tiket, 'ok'); nav('lacak', res.no_tiket); })
        .catch(function (err) { btn.disabled = false; btn.textContent = 'Kirim Permohonan'; toast(err.message, 'err'); });
    };
    if ($('formLacak')) $('formLacak').onsubmit = function (e) { e.preventDefault(); runLacak($('inputTiketLacak').value.trim()); };
    if ($('formVerif')) $('formVerif').onsubmit = function (e) { e.preventDefault(); runVerif($('inputKodeVerif').value.trim()); };
    if ($('formLogin')) $('formLogin').onsubmit = function (e) {
      e.preventDefault();
      var email = IS_DEMO ? $('demoRoleEmail').value : $('loginEmail').value.trim();
      var pass = IS_DEMO ? 'demo' : $('loginPass').value;
      api('auth.login', { email: email, password: pass }).then(function (res) {
        STATE.token = res.token; STATE.user = res.me;
        try { sessionStorage.setItem('gs_token', res.token); sessionStorage.setItem('gs_user', JSON.stringify(res.me)); } catch (err) {}
        toast('Selamat datang, ' + res.me.nama + '!', 'ok'); refreshBoot();
        nav(res.me.role === 'PETUGAS_LOKET' ? 'loket' : 'dashboard');
      }).catch(function (err) { toast(err.message, 'err'); });
    };
    if ($('loketSearch')) $('loketSearch').oninput = function () { STATE.loketQ = this.value; api('permohonan.list', { status: STATE.loketTab, id_layanan: STATE.loketLyn, q: STATE.loketQ }).then(renderLoketTable); };
    if ($('loketLynFilter')) $('loketLynFilter').onchange = function () { STATE.loketLyn = this.value; api('permohonan.list', { status: STATE.loketTab, id_layanan: STATE.loketLyn, q: STATE.loketQ }).then(renderLoketTable); };
    if ($('btnExportLoket')) $('btnExportLoket').onclick = function () {
      var rows = STATE._lastLoketRows || [];
      exportCsvFile('antrean_loket_gapura.csv', ['No Tiket', 'Nama', 'NIK', 'Desa', 'Layanan', 'Status', 'Tanggal'], rows.map(function (r) { return [r.no_tiket, r.nama_pemohon, r.nik, r.alamat_desa, r.nama_layanan, r.status_tahap, r.tgl_pengajuan]; }));
    };
  }

  document.addEventListener('click', function (e) {
    var navEl = e.target.closest('[data-nav]');
    if (navEl) { e.preventDefault(); if (navEl.dataset.nav === 'detail') STATE._detailSubKey = ''; nav(navEl.dataset.nav, navEl.dataset.param || null); return; }
    var smp = e.target.closest('[data-submenu-parent]');
    if (smp) { STATE._subMenuParentId = smp.dataset.submenuParent; STATE._subMenuDrill = []; STATE._subMenuSearch = ''; nav('sub-menu', smp.dataset.submenuParent); return; }
    var smc = e.target.closest('[data-submenu-crumb]');
    if (smc) { STATE._subMenuDrill = (STATE._subMenuDrill || []).slice(0, Number(smc.dataset.submenuCrumb)); render(); return; }
    var smd = e.target.closest('[data-submenu-drill]');
    if (smd) { STATE._subMenuDrill = (STATE._subMenuDrill || []).concat([smd.dataset.submenuDrill]); render(); return; }
    var sml = e.target.closest('[data-submenu-leaf]');
    if (sml) { STATE._detailSubKey = sml.dataset.submenuLeaf; nav('detail', STATE._subMenuParentId); return; }
    var smr = e.target.closest('[data-submenu-rootdetail]');
    if (smr) { STATE._detailSubKey = ''; nav('detail', smr.dataset.submenuRootdetail); return; }
    var scEl = e.target.closest('[data-scroll]');
    if (scEl) {
      e.preventDefault();
      if (STATE.route !== 'home') { nav('home'); setTimeout(function () { var t = $(scEl.dataset.scroll); if (t) t.scrollIntoView({ behavior: 'smooth' }); }, 80); }
      else { var t = $(scEl.dataset.scroll); if (t) t.scrollIntoView({ behavior: 'smooth' }); }
      return;
    }
    var catEl = e.target.closest('[data-cat]');
    if (catEl) { STATE.katFilter = catEl.dataset.cat; render(); return; }
    var pds = e.target.closest('[data-pick-detail-sub]');
    if (pds) { STATE._detailSubKey = pds.dataset.pickDetailSub || ''; render(); return; }
    var qt = e.target.closest('[data-quick-tiket]');
    if (qt) { $('inputTiketLacak').value = qt.dataset.quickTiket; runLacak(qt.dataset.quickTiket); return; }
    var dl = e.target.closest('[data-dl-fmt]');
    if (dl) { toast('Mengunduh dokumen resmi format ' + dl.dataset.dlFmt + '...', 'ok'); return; }
    var prd = e.target.closest('[data-period]');
    if (prd) { STATE.dashPeriode = prd.dataset.period; render(); return; }
    var lt = e.target.closest('[data-ltab]');
    if (lt) { STATE.loketTab = lt.dataset.ltab; render(); return; }
    var pr = e.target.closest('[data-periksa]');
    if (pr) { openDrawerPeriksa(pr.dataset.periksa, pr.dataset.dmode || null); return; }
    var bs = e.target.closest('[data-buat-surat]');
    if (bs) { STATE.deTiketId = bs.dataset.buatSurat; nav('doc-engine', bs.dataset.buatSurat); return; }
    var sg = e.target.closest('[data-sign-dok]');
    if (sg) { openPinModal(sg.dataset.signDok, sg.dataset.signSlot); return; }
    var at = e.target.closest('[data-admin-tab]');
    if (at) { STATE.adminTab = at.dataset.adminTab; nav('admin'); return; }
    var ps = e.target.closest('[data-pjb-sub]');
    if (ps) { STATE.pejabatSub = ps.dataset.pjbSub; loadAdminTab(); return; }
    var rs = e.target.closest('[data-resend]');
    if (rs) { api('admin.notif.kirimUlang', { id: rs.dataset.resend }).then(function (r) { toast(r.message, 'ok'); loadAdminTab(); }).catch(function (err) { toast(err.message, 'err'); }); return; }
    var ph = e.target.closest('[data-ins-ph]');
    if (ph && $('tplWa')) { $('tplWa').value += ' ' + ph.dataset.insPh; return; }
    var fm = e.target.closest('[data-fmt]');
    if (fm) {
      var f = fm.dataset.fmt, i = STATE.deFormats.indexOf(f);
      if (i >= 0 && STATE.deFormats.length > 1) STATE.deFormats.splice(i, 1); else if (i < 0) STATE.deFormats.push(f);
      fm.classList.toggle('active'); return;
    }
    var tl = e.target.closest('[data-toggle-lyn]');
    if (tl) {
      var listLyn = (STATE.katalog && STATE.katalog.layanan) || [];
      var curLyn = listLyn.find(function (x) { return x.id_layanan === tl.dataset.toggleLyn; }) || {};
      api('layanan.simpan', Object.assign({}, curLyn, { id_layanan: tl.dataset.toggleLyn, nama_layanan: curLyn.nama_layanan || tl.dataset.toggleLyn, status_aktif: tl.checked ? 'AKTIF' : 'NONAKTIF' }))
        .then(function () { toast('Status layanan diperbarui.', 'ok'); }).catch(function (err) { toast(err.message, 'err'); });
      return;
    }
    var el = e.target.closest('[data-edit-lyn]');
    if (el) {
      var found = (STATE._adminLayananRows || []).find(function (x) { return x.id_layanan === el.dataset.editLyn; });
      openLayananModal(found || null);
      return;
    }
    var sl = e.target.closest('[data-sub-lyn]');
    if (sl) {
      var foundSub = (STATE._adminLayananRows || []).find(function (x) { return x.id_layanan === sl.dataset.subLyn; });
      openSubLayananModal(foundSub || null);
      return;
    }
    var tp = e.target.closest('[data-toggle-subprev]');
    if (tp) {
      STATE._expandedSubLyn = STATE._expandedSubLyn || {};
      STATE._expandedSubLyn[tp.dataset.toggleSubprev] = !STATE._expandedSubLyn[tp.dataset.toggleSubprev];
      loadAdminTab();
      return;
    }
    var thr = e.target.closest('[data-toggle-hierroot]');
    if (thr) {
      STATE._collapsedRootLyn = STATE._collapsedRootLyn || {};
      STATE._collapsedRootLyn[thr.dataset.toggleHierroot] = !STATE._collapsedRootLyn[thr.dataset.toggleHierroot];
      loadAdminTab();
      return;
    }
    var asn = e.target.closest('[data-add-subnode]');
    if (asn) {
      var pArr = asn.dataset.subPath ? asn.dataset.subPath.split('.').map(Number) : [];
      openHierNodeModal({ mode: 'add-sub', rootId: asn.dataset.addSubnode, parentPath: pArr, nextLevel: Number(asn.dataset.nextLvl || 2) });
      return;
    }
    var esn = e.target.closest('[data-edit-subnode]');
    if (esn) {
      var eRoot = (STATE._adminLayananRows || []).find(function (x) { return x.id_layanan === esn.dataset.editSubnode; });
      if (!esn.dataset.subPath) openLayananModal(eRoot || null);
      else openHierNodeModal({ mode: 'edit-sub', rootId: esn.dataset.editSubnode, path: esn.dataset.subPath.split('.').map(Number) });
      return;
    }
    var rmn = e.target.closest('[data-roadmap-node]');
    if (rmn) {
      var rPath = rmn.dataset.subPath ? rmn.dataset.subPath.split('.').map(Number) : [];
      openRoadmapModal({ rootId: rmn.dataset.roadmapNode, path: rPath });
      return;
    }
    var thChk = e.target.closest('[data-toggle-hier]');
    if (thChk) {
      var tRoot = (STATE._adminLayananRows || []).find(function (x) { return x.id_layanan === thChk.dataset.toggleHier; });
      if (!tRoot) return;
      var payload;
      if (!thChk.dataset.subPath) {
        payload = Object.assign({}, tRoot, { status_aktif: thChk.checked ? 'AKTIF' : 'NONAKTIF' });
      } else {
        var clSub = JSON.parse(JSON.stringify(tRoot.sub_layanan || []));
        var refT = getNodeAtPath(clSub, thChk.dataset.subPath.split('.').map(Number));
        if (refT && refT.node) refT.node.status_aktif = thChk.checked ? 'AKTIF' : 'NONAKTIF';
        payload = Object.assign({}, tRoot, { sub_layanan: clSub });
      }
      api('layanan.simpan', payload).then(function () { toast('Status layanan diperbarui.', 'ok'); loadAdminTab(); }).catch(function (err) { toast(err.message, 'err'); });
      return;
    }
    var astBtn = e.target.closest('[data-toggle-asset]');
    if (astBtn) {
      var aKey = astBtn.dataset.toggleAsset;
      var aLbl = astBtn.textContent.trim();
      var aCode = astBtn.dataset.assetCode || astBtn.dataset.assetRoot;
      var aRoot = (STATE._adminLayananRows || []).find(function (x) { return x.id_layanan === astBtn.dataset.assetRoot; });
      if (!aRoot) return;
      var aPayload, nextState;
      if (!astBtn.dataset.subPath) {
        var curAf = getAssetFlags(aRoot);
        nextState = !curAf[aKey];
        curAf[aKey] = nextState;
        aPayload = Object.assign({}, aRoot, { aset_aktif: curAf });
      } else {
        var clSubA = JSON.parse(JSON.stringify(aRoot.sub_layanan || []));
        var refA2 = getNodeAtPath(clSubA, astBtn.dataset.subPath.split('.').map(Number));
        if (!refA2 || !refA2.node) return;
        var curAf2 = getAssetFlags(refA2.node);
        nextState = !curAf2[aKey];
        curAf2[aKey] = nextState;
        refA2.node.aset_aktif = curAf2;
        aPayload = Object.assign({}, aRoot, { sub_layanan: clSubA });
      }
      api('layanan.simpan', aPayload).then(function () {
        toast('Status aset ' + aLbl + ' (' + aCode + '): ' + (nextState ? 'Aktif' : 'Nonaktif'), 'ok');
        loadAdminTab();
      }).catch(function (err) { toast(err.message, 'err'); });
      return;
    }
    var pkPjb = e.target.closest('[data-pick-pjb]');
    if (pkPjb) { STATE._selPjbId = pkPjb.dataset.pickPjb; loadAdminTab(); return; }
    var pkTpl = e.target.closest('[data-pick-tpl]');
    if (pkTpl) { STATE._selTplId = pkTpl.dataset.pickTpl; loadAdminTab(); return; }
    if (e.target.closest('#btnToggleSkelLoket')) {
      var lb = $('loketTable'); if (lb) { if (lb.dataset.skel === '1') { lb.dataset.skel = '0'; renderLoketTable(STATE._lastLoketRows || []); } else { lb.dataset.skel = '1'; lb.innerHTML = skelTable(6); } }
      return;
    }
  });

  parseHash();
  if (IS_DEMO) render();
  else {
    api('publik.katalog').then(function (data) { STATE.katalog = data; render(); })
      .catch(function (err) { toast('Gagal memuat katalog GAS: ' + err.message, 'err'); render(); });
  }
})();
