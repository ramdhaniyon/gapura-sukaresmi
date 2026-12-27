/* ==========================================================================
 * GAPURA SUKARESMI — PWA Frontend SPA (v1.1)
 * Kecamatan Sukaresmi, Kabupaten Garut
 * Arsitektur: GAS REST API (POST text/plain) + SWR Cache + Offline Demo Mode
 * ========================================================================== */
(function () {
  'use strict';

  var CFG = window.CONFIG || {};
  var GAS_URL = String(CFG.GAS_URL || '').trim();
  var IS_DEMO = !GAS_URL || GAS_URL.indexOf('https://script.google.com/') !== 0;

  var STATE = {
    route: 'home',
    param: null,
    katFilter: 'Semua',
    searchSvc: '',
    loketTab: 'SEMUA',
    loketQ: '',
    adminTab: 'layanan',
    katalog: null,
    user: null,
    token: '',
    bootBadge: { baru: 0, revisi: 0, siapSurat: 0, menungguTtd: 0 },
    demo: null,
    installPrompt: null,
    cache: {},
    drawerTiket: null,
    deTiketId: null
  };

  // Pulihkan sesi petugas dari sessionStorage (sesuai gas-scale-turbo2)
  try {
    STATE.token = sessionStorage.getItem('gs_token') || '';
    var uRaw = sessionStorage.getItem('gs_user');
    if (uRaw) STATE.user = JSON.parse(uRaw);
  } catch (e) {}

  // Inisialisasi demo lokal (HANYA saat GAS_URL kosong)
  if (IS_DEMO && window.DEMO_SEED) {
    STATE.demo = JSON.parse(JSON.stringify(window.DEMO_SEED));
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
    setTimeout(function () { el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 260); }, 3200);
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
      DITOLAK: 'Ditolak', DISETUJUI_LOKET: 'Siap Buat Surat', PEMBUATAN_DOKUMEN: 'Pembuatan Surat',
      MENUNGGU_TTD: 'Menunggu TTD', SELESAI: 'Selesai / Terbit', TERBIT: 'Terbit (Sah)',
      DITARIK: 'Ditarik Kembali', DRAF: 'Draf'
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
  function api(action, payload, opts) {
    opts = opts || {};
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
        if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') { logout(true); }
        throw new Error(er.message || 'Terjadi kesalahan server.');
      }
      return res.data;
    }).catch(function (err) {
      setProg(false);
      throw err;
    });
  }

  // ─── Simulator Backend Lokal (HANYA saat IS_DEMO = true) ──────────────────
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
          var row = {
            no_tiket: no, id_layanan: p.id_layanan, kode_layanan: lyn.kode_layanan, nama_layanan: lyn.nama_layanan,
            nik: nik, nama_pemohon: p.nama_pemohon, alamat_desa: p.alamat_desa, no_wa: p.no_wa, email: p.email,
            catatan_pemohon: p.catatan_pemohon || '', status_tahap: 'BARU', catatan_petugas: '',
            tgl_pengajuan: new Date().toISOString().slice(0, 16).replace('T', ' '), sla_jam: lyn.estimasi_sla_jam,
            de_dokumen_id: '', berkas: (p.berkas || []).map(function (b) { return { nama: b.nama, ukuran: 180000 }; })
          };
          d.permohonan.unshift(row);
          d.logs.unshift({ id: 'L' + Date.now(), no_tiket: no, status_lama: '', status_baru: 'BARU', actor_nama: p.nama_pemohon, actor_role: 'WARGA', catatan: 'Permohonan baru diterima sistem (Pratinjau Lokal).', waktu: row.tgl_pengajuan });
          d.notifs.unshift({ id: 'N' + Date.now(), no_tiket: no, event_trigger: 'BARU', kanal: 'WA', tujuan: p.no_wa, status_kirim: 'TERKIRIM', waktu: row.tgl_pengajuan });
          return resolve({ no_tiket: no, nama_layanan: lyn.nama_layanan, status_tahap: 'BARU' });
        }
        if (action === 'publik.lacak') {
          var t = d.permohonan.find(function (x) { return x.no_tiket.toUpperCase() === String(p.no_tiket || '').trim().toUpperCase(); });
          if (!t) return reject(new Error('Nomor tiket "' + p.no_tiket + '" tidak ditemukan. Coba GS-2026-0042 atau GS-2026-0043.'));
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
            penandatangan: dk.penandatangan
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
          if (p.status && p.status !== 'SEMUA') arr = arr.filter(function (r) { return r.status_tahap === p.status; });
          if (p.q) {
            var q = p.q.toLowerCase();
            arr = arr.filter(function (r) { return (r.no_tiket + ' ' + r.nama_pemohon + ' ' + r.alamat_desa + ' ' + r.nama_layanan).toLowerCase().indexOf(q) >= 0; });
          }
          return resolve(arr);
        }
        if (action === 'permohonan.aksiLoket') {
          var row2 = d.permohonan.find(function (r) { return r.no_tiket === p.no_tiket; });
          if (!row2) return reject(new Error('Tiket tidak ditemukan.'));
          var lama = row2.status_tahap;
          row2.status_tahap = p.status_baru; row2.catatan_petugas = p.catatan || '';
          d.logs.unshift({ id: 'L' + Date.now(), no_tiket: row2.no_tiket, status_lama: lama, status_baru: p.status_baru, actor_nama: (STATE.user || {}).nama || 'Petugas', actor_role: (STATE.user || {}).role || 'PETUGAS_LOKET', catatan: p.catatan || 'Diproses petugas loket.', waktu: new Date().toISOString().slice(0, 16).replace('T', ' ') });
          return resolve({ no_tiket: row2.no_tiket, status_tahap: p.status_baru });
        }
        if (action === 'de.template.list') return resolve(d.templates);
        if (action === 'de.pejabat.list') return resolve(d.pejabat);
        if (action === 'de.dokumen.listTtd') return resolve(d.dokumen.filter(function (x) { return x.status === 'MENUNGGU_TTD'; }));
        if (action === 'de.dokumen.buatDariTiket') {
          var tkt = d.permohonan.find(function (r) { return r.no_tiket === p.no_tiket; });
          var tpl = d.templates.find(function (x) { return x.id === p.templateId; }) || d.templates[0];
          var dId = tkt.de_dokumen_id || ('DOK-' + Math.floor(1000 + Math.random() * 9000));
          var now = new Date().toISOString().slice(0, 16).replace('T', ' ');
          var ttdList = tpl.slotTtd.map(function (s) {
            var pjb = d.pejabat.find(function (x) { return x.id === s.pejabatId; }) || d.pejabat[0];
            return { slot: s.slot, label: s.label, urutan: s.urutan, pejabatId: pjb.id, nama: pjb.nama + ', ' + pjb.gelar, jabatan: pjb.jabatan, status: 'MENUNGGU', metode: '', waktu: '' };
          });
          var dkObj = { id: dId, templateId: tpl.id, templateNama: tpl.nama, engine: tpl.engine, nomor: '', status: p.ajukanTtd ? 'MENUNGGU_TTD' : 'DRAF', dataIsian: Object.assign({}, p.dataIsian, { NO_TIKET: tkt.no_tiket, NIK: tkt.nik, NAMA_PEMOHON: tkt.nama_pemohon, ALAMAT_DESA: tkt.alamat_desa, NAMA_LAYANAN: tkt.nama_layanan }), penandatangan: ttdList, kodeVerifikasi: '', hashPdf: '', berkas: [], dibuat: now, terbit: '' };
          var idx = d.dokumen.findIndex(function (x) { return x.id === dId; });
          if (idx >= 0) d.dokumen[idx] = dkObj; else d.dokumen.unshift(dkObj);
          tkt.de_dokumen_id = dId;
          tkt.status_tahap = p.ajukanTtd ? 'MENUNGGU_TTD' : 'PEMBUATAN_DOKUMEN';
          d.logs.unshift({ id: 'L' + Date.now(), no_tiket: tkt.no_tiket, status_lama: 'DISETUJUI_LOKET', status_baru: tkt.status_tahap, actor_nama: (STATE.user || {}).nama || 'Operator', actor_role: (STATE.user || {}).role || 'PETUGAS_LOKET', catatan: p.ajukanTtd ? 'Draf surat diajukan untuk TTD pejabat.' : 'Draf surat disimpan.', waktu: now });
          return resolve({ dokumenId: dId, status: dkObj.status, status_tiket: tkt.status_tahap });
        }
        if (action === 'de.ttd.setujui') {
          var doc = d.dokumen.find(function (x) { return x.id === p.dokumenId; });
          var slot = doc.penandatangan.find(function (s) { return Number(s.slot) === Number(p.slot); });
          if (!p.bypass && !/^\d{6}$/.test(String(p.pin || ''))) return reject(new Error('Masukkan tepat 6 digit angka PIN.'));
          if (p.bypass && String(p.catatan || '').trim().length < 5) return reject(new Error('Alasan bypass minimal 5 karakter.'));
          slot.status = 'SETUJU'; slot.metode = p.bypass ? 'BYPASS' : 'GOOGLE+PIN'; slot.waktu = new Date().toISOString().slice(0, 16).replace('T', ' ');
          var rem = doc.penandatangan.filter(function (s) { return s.status !== 'SETUJU'; }).length;
          if (rem > 0) return resolve({ status: 'MENUNGGU_TTD', sisa: rem, message: 'Slot disetujui. Menunggu ' + rem + ' pejabat lagi.' });
          doc.status = 'TERBIT';
          doc.nomor = '043/' + doc.templateId.replace('TPL-', '') + '-KEC.SKR/XII/2026';
          doc.kodeVerifikasi = 'GSKR2026' + Math.random().toString(36).slice(2, 14).toUpperCase();
          doc.hashPdf = '9f2c8b7a6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a';
          doc.terbit = slot.waktu;
          doc.berkas = [{ format: 'pdf', nama: doc.id + '.pdf' }];
          var tk = d.permohonan.find(function (x) { return x.de_dokumen_id === doc.id || x.no_tiket === doc.dataIsian.NO_TIKET; });
          if (tk) {
            tk.status_tahap = 'SELESAI'; tk.kode_verifikasi_qr = doc.kodeVerifikasi; tk.nomor_surat = doc.nomor; tk.tgl_selesai = slot.waktu;
            d.logs.unshift({ id: 'L' + Date.now(), no_tiket: tk.no_tiket, status_lama: 'MENUNGGU_TTD', status_baru: 'SELESAI', actor_nama: slot.nama, actor_role: 'PEJABAT_TTE', catatan: 'Terbit resmi No. ' + doc.nomor + ' (' + slot.metode + ').', waktu: slot.waktu });
          }
          return resolve({ status: 'TERBIT', nomor: doc.nomor, kodeVerifikasi: doc.kodeVerifikasi, hashPdf: doc.hashPdf });
        }
        if (action === 'de.dokumen.tarikKembali') {
          var dr = d.dokumen.find(function (x) { return x.id === p.dokumenId; });
          if (!dr) return reject(new Error('Dokumen tidak ditemukan.'));
          dr.status = 'DITARIK';
          var tr = d.permohonan.find(function (x) { return x.de_dokumen_id === dr.id; });
          if (tr) tr.status_tahap = 'DITARIK';
          return resolve({ status: 'DITARIK' });
        }
        if (action === 'dash.kpi') {
          var rows = d.permohonan;
          var tot = rows.length + 1243;
          var sel = rows.filter(function (x) { return x.status_tahap === 'SELESAI'; }).length + 939;
          return resolve({
            total: tot, selesai: sel, persen_selesai: 92.4,
            siap_surat: rows.filter(function (x) { return x.status_tahap === 'DISETUJUI_LOKET' || x.status_tahap === 'PEMBUATAN_DOKUMEN'; }).length,
            menunggu_ttd: d.dokumen.filter(function (x) { return x.status === 'MENUNGGU_TTD'; }).length,
            revisi: rows.filter(function (x) { return x.status_tahap === 'REVISI'; }).length,
            by_layanan: [
              { kode: 'SKTM', jumlah: 246 }, { kode: 'IUMK', jumlah: 198 }, { kode: 'KTP', jumlah: 174 }, { kode: 'DOM', jumlah: 142 },
              { kode: 'LEG', jumlah: 118 }, { kode: 'SKCK', jumlah: 94 }, { kode: 'NKH', jumlah: 72 }, { kode: 'WRS', jumlah: 61 },
              { kode: 'PND', jumlah: 53 }, { kode: 'BNS', jumlah: 41 }, { kode: 'RMI', jumlah: 29 }, { kode: 'SKU', jumlah: 20 }
            ],
            prioritas: rows.filter(function (x) { return x.status_tahap !== 'SELESAI'; })
          });
        }
        if (action === 'admin.audit.list') return resolve(d.logs);
        if (action === 'admin.notif.log') return resolve(d.notifs);
        if (action === 'admin.users.list') return resolve(d.users);
        if (action === 'admin.rahasia.status') return resolve({ WA_API_TOKEN: { ada: false, tersamar: '' }, VP_URL: { ada: false, tersamar: '' }, VP_KUNCI: { ada: false, tersamar: '' } });
        if (action === 'layanan.list') return resolve(d.layanan);
        resolve({});
      }, 100);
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
  window.addEventListener('hashchange', function () {
    parseHash(); render();
  });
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
      '<div class="brand-text"><strong>GAPURA SUKARESMI</strong><span>Kecamatan Sukaresmi · Kab. Garut</span></div></div>' +
      '<nav class="pub-links" id="pubLinks">' +
      '<a data-nav="home" class="' + (r === 'home' ? 'active' : '') + '">Beranda</a>' +
      '<a data-scroll="katalog">12 Layanan</a>' +
      '<a data-scroll="panduan">Panduan &amp; Alur</a>' +
      '<a data-nav="lacak" class="' + (r === 'lacak' ? 'active' : '') + '">Lacak Tiket</a>' +
      '<a data-nav="verifikasi" class="' + (r === 'verifikasi' ? 'active' : '') + '">Verifikasi QR</a>' +
      '</nav>' +
      '<div class="pub-actions">' +
      '<button class="btn btn-sm btn-outline-light hidden" id="btnInstallPwa">' + ic('download', 'ic-sm') + ' Install App</button>' +
      '<button class="btn btn-sm btn-outline-light" data-nav="' + (STATE.user ? 'dashboard' : 'login') + '">' + (STATE.user ? 'Panel Internal' : 'Portal Pegawai') + '</button>' +
      '<button class="btn btn-sm btn-accent" data-scroll="katalog">Ajukan ' + ic('arrowRight', 'ic-sm') + '</button>' +
      '<button class="nav-toggle" id="btnMenuMob" aria-label="Menu">' + ic('menu') + '</button>' +
      '</div></div></header>';
  }

  function pubFooter() {
    return '<footer class="footer"><div class="container">' +
      '<div class="footer-grid">' +
      '<div><div class="brand" style="margin-bottom:12px"><div class="brand-mark">' + ic('building') + '</div>' +
      '<div class="brand-text"><strong style="color:var(--primary)">GAPURA SUKARESMI</strong><span style="color:var(--text-2)">Kecamatan Sukaresmi · Kab. Garut</span></div></div>' +
      '<p style="font-size:13px;color:var(--text-2);max-width:280px">Portal Pelayanan Publik Digital resmi Pemerintah Kecamatan Sukaresmi, Kabupaten Garut dengan otomasi surat &amp; verifikasi QR eTTD.</p></div>' +
      '<div><h4>Layanan Populer</h4><ul><li><a data-nav="detail" data-param="LYN-01">SKTM &amp; Bantuan Sosial</a></li><li><a data-nav="detail" data-param="LYN-02">Rekomendasi IUMK</a></li><li><a data-nav="detail" data-param="LYN-03">Pengantar KTP-el &amp; KK</a></li><li><a data-nav="detail" data-param="LYN-06">Legalisasi Dokumen</a></li></ul></div>' +
      '<div><h4>Akses Portal</h4><ul><li><a data-nav="lacak">Lacak Status Tiket</a></li><li><a data-nav="verifikasi">Verifikasi Dokumen QR</a></li><li><a data-scroll="panduan">Panduan &amp; Video Edukasi</a></li><li><a data-nav="login">Login Staf &amp; Pejabat TTE</a></li></ul></div>' +
      '<div><h4>Kantor Kecamatan</h4><ul><li style="display:flex;gap:7px">' + ic('mapPin', 'ic-sm') + '<span>Jl. Raya Sukaresmi No. 45, Kab. Garut, Jawa Barat</span></li><li style="display:flex;gap:7px">' + ic('clock', 'ic-sm') + '<span>Senin–Jumat, 08.00–15.30 WIB</span></li></ul></div>' +
      '</div>' +
      '<div class="footer-bottom"><span>&copy; 2026 Kecamatan Sukaresmi, Kabupaten Garut. Seluruh hak dilindungi.</span><span>Didukung Sistem Surat Otomatis gas-doc-engine &amp; QR eTTD</span></div>' +
      '</div></footer>';
  }

  // ─── 1. BERANDA & KATALOG 12 LAYANAN ──────────────────────────────────────
  function viewHome() {
    var list = (STATE.katalog && STATE.katalog.layanan) || [];
    var cats = ['Semua', 'Kependudukan', 'Perizinan & Usaha', 'Sosial & Kesejahteraan', 'Umum & Hukum'];
    var filtered = list.filter(function (l) {
      var okCat = STATE.katFilter === 'Semua' || l.kategori === STATE.katFilter;
      var q = STATE.searchSvc.toLowerCase();
      var okQ = !q || (l.nama_layanan + ' ' + l.deskripsi_singkat + ' ' + l.kode_layanan).toLowerCase().indexOf(q) >= 0;
      return okCat && okQ;
    });

    return pubNavbar() +
      '<section class="hero"><div class="container hero-grid">' +
      '<div>' +
      '<div class="hero-eyebrow"><span class="hero-dot"></span> Portal Resmi Pelayanan Publik Digital</div>' +
      '<h1>Urus Layanan Kecamatan Lebih <span class="hero-accent">Cepat &amp; Pasti</span></h1>' +
      '<p class="hero-sub">Akses 12 jenis pelayanan publik Kecamatan Sukaresmi dari ponsel tanpa harus login. Pelajari panduan, ajukan daring, surat terbit otomatis &amp; terverifikasi QR eTTD.</p>' +
      '<form class="hero-track" id="heroTrackForm">' + ic('ticket', 'ic-sm') +
      '<input id="heroTrackInput" type="text" placeholder="Lacak tiket: contoh GS-2026-0042" value="">' +
      '<button class="btn btn-accent" type="submit">Lacak Tiket ' + ic('search', 'ic-sm') + '</button></form>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
      '<button class="btn btn-outline" data-scroll="katalog">' + ic('layout', 'ic-sm') + ' Jelajahi 12 Layanan</button>' +
      '<button class="btn btn-ghost" data-nav="verifikasi">' + ic('qr', 'ic-sm') + ' Verifikasi Dokumen QR</button></div>' +
      '<div class="hero-meta"><span>' + ic('shieldCheck', 'ic-sm') + ' Notifikasi WA &amp; Email Otomatis</span><span>' + ic('sparkles', 'ic-sm') + ' Surat Otomatis gas-doc-engine</span></div>' +
      '</div>' +
      '<div class="mockup-stage">' +
      '<div class="tablet-mock">' +
      '<div class="tablet-head"><span>Panel Monitoring Layanan — Kec. Sukaresmi</span><span class="badge b-ok" style="padding:2px 8px;font-size:9.5px">Live SLA 98,4%</span></div>' +
      '<div class="tablet-body"><div class="tablet-side"><span class="act">Dashboard</span><span>Antrean Loket</span><span>Buat Surat (DE)</span><span>Verifikasi TTE</span></div>' +
      '<div class="tablet-main"><div class="mini-kpis"><div class="mini-kpi"><small>Permohonan</small><b>148</b></div><div class="mini-kpi"><small>Terbit TTE</small><b style="color:var(--ok-text)">112</b></div><div class="mini-kpi"><small>Siap TTD</small><b style="color:var(--info-text)">18</b></div></div>' +
      '<div class="mini-bars"><div class="mini-bar gold" style="height:88%"></div><div class="mini-bar" style="height:72%"></div><div class="mini-bar" style="height:62%"></div><div class="mini-bar" style="height:54%"></div><div class="mini-bar" style="height:44%"></div><div class="mini-bar" style="height:36%"></div></div></div></div></div>' +
      '<div class="phone-mock"><div class="phone-top"><span>Lacak Tiket</span><span class="mono">GS-0042</span></div><div class="phone-body"><strong>IUMK Usaha Mikro</strong><div class="phone-ok">' + ic('checkCircle', 'ic-sm') + ' Dokumen Terbit</div><div style="color:var(--text-2);font-size:9.5px">QR &amp; Hash PDF Aktif</div><div class="phone-btn">Unduh PDF Ber-QR</div></div></div>' +
      '</div></div></section>' +

      '<section class="section" style="padding-top:34px;padding-bottom:24px"><div class="container"><div class="benefits">' +
      '<div class="benefit-card"><div class="ic-chip chip-green">' + ic('zap') + '</div><div><h4>Tanpa Login Warga</h4><p>Ajukan &amp; pantau berkas cukup memakai NIK dan nomor tiket.</p></div></div>' +
      '<div class="benefit-card"><div class="ic-chip chip-green">' + ic('book') + '</div><div><h4>Panduan Lengkap</h4><p>Tersedia video edukasi, preview PDF, dan formulir unduh.</p></div></div>' +
      '<div class="benefit-card"><div class="ic-chip chip-gold">' + ic('sparkles') + '</div><div><h4>Surat Otomatis (DE)</h4><p>Setelah Approve, surat terisi otomatis dari database pemohon.</p></div></div>' +
      '<div class="benefit-card"><div class="ic-chip chip-blue">' + ic('qr') + '</div><div><h4>TTD PIN &amp; Verifikasi QR</h4><p>Ditandatangani pejabat dengan PIN 6 digit &amp; cek hash PDF.</p></div></div>' +
      '</div></div></section>' +

      '<section class="section section-white" id="panduan"><div class="container showcase">' +
      '<div class="showcase-photo"><img src="./assets/officer-hero.png" alt="Pelayanan ramah Kecamatan Sukaresmi"></div>' +
      '<div><span class="badge b-primary">Edukasi &amp; Persyaratan Terpadu</span>' +
      '<h2>Semua Panduan Layanan dalam <span style="color:var(--primary)">Satu Tempat</span></h2>' +
      '<p style="color:var(--text-2);font-size:15px">Tidak perlu bolak-balik ke kantor kecamatan hanya untuk menanyakan syarat. Pelajari video, PDF panduan, dan unduh formulir sebelum mengajukan.</p>' +
      '<div class="showcase-list">' +
      '<div class="showcase-item">' + ic('video', 'ic-sm') + ' Video Edukasi Alur</div>' +
      '<div class="showcase-item">' + ic('fileText', 'ic-sm') + ' Preview PDF Panduan</div>' +
      '<div class="showcase-item">' + ic('listChecks', 'ic-sm') + ' Checklist Wajib &amp; Opsional</div>' +
      '<div class="showcase-item">' + ic('route', 'ic-sm') + ' Roadmap &amp; Estimasi SLA</div>' +
      '</div><button class="btn btn-primary btn-lg" data-scroll="katalog">Lihat Katalog 12 Layanan ' + ic('arrowRight', 'ic-sm') + '</button></div></div></section>' +

      '<section class="section" style="padding:22px 0"><div class="container"><div class="stat-bar">' +
      '<div><b>12</b><span>Layanan Publik</span></div><div><b>7 Desa</b><span>Wilayah Kec. Sukaresmi</span></div>' +
      '<div><b>98,4%</b><span>Kepatuhan SLA</span></div><div><b>1–2 Hari</b><span>Rata-rata Selesai</span></div>' +
      '</div></div></section>' +

      '<section class="section" id="katalog"><div class="container">' +
      '<div class="section-head"><div><span class="badge b-gold" style="margin-bottom:8px">Katalog Resmi Kecamatan</span>' +
      '<h2>12 Jenis Pelayanan Publik</h2><p>Pilih layanan untuk melihat video edukasi, panduan PDF, unduh formulir, atau langsung mengajukan permohonan.</p></div>' +
      '<div class="search-box">' + ic('search', 'ic-sm') + '<input id="svcSearch" type="text" placeholder="Cari layanan (mis. SKTM, IUMK)..." value="' + esc(STATE.searchSvc) + '"></div></div>' +
      '<div class="filter-row"><div class="pill-tabs">' +
      cats.map(function (c) { return '<button class="pill-tab ' + (STATE.katFilter === c ? 'active' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + (c === 'Semua' ? ' (' + list.length + ')' : '') + '</button>'; }).join('') +
      '</div></div>' +
      (filtered.length ? '<div class="svc-grid">' + filtered.map(function (l) {
        return '<article class="svc-card" data-nav="detail" data-param="' + esc(l.id_layanan) + '">' +
          '<div><div class="svc-top"><div class="ic-chip chip-green">' + ic(l.icon || 'fileText') + '</div>' +
          '<span class="badge ' + (l.estimasi_sla_jam <= 24 ? 'b-ok' : 'b-warn') + '">SLA ' + (l.estimasi_sla_jam < 24 ? l.estimasi_sla_jam + ' Jam' : Math.round(l.estimasi_sla_jam / 24) + ' Hari') + '</span></div>' +
          '<h3>' + esc(l.nama_layanan) + '</h3><p>' + esc(l.deskripsi_singkat) + '</p></div>' +
          '<div class="svc-foot"><span class="svc-cat">' + esc(l.kategori) + '</span><span class="svc-cta">Detail &amp; Ajukan ' + ic('arrowRight', 'ic-sm') + '</span></div></article>';
      }).join('') + '</div>' :
      '<div class="card empty-state"><div class="empty-ic">' + ic('search') + '</div><h3>Layanan tidak ditemukan</h3><p style="margin:6px 0 14px">Coba gunakan kata kunci lain atau tampilkan semua kategori.</p><button class="btn btn-outline" id="btnResetSvc">Reset Pencarian</button></div>') +
      '</div></section>' +

      '<section class="section" style="padding-top:10px"><div class="container"><div class="cta-banner">' +
      '<div><h2>' + ic('shieldCheck', 'ic-lg') + ' Verifikasi Keaslian Dokumen Hasil TTE</h2>' +
      '<p>Pindai kode QR pada dokumen PDF resmi atau cek hash SHA-256 berkas Anda untuk memastikan keabsahan surat dari Kecamatan Sukaresmi.</p></div>' +
      '<button class="btn btn-accent btn-lg" data-nav="verifikasi">' + ic('qr', 'ic-sm') + ' Cek Keaslian QR</button>' +
      '</div></div></section>' +
      pubFooter();
  }

  // ─── 2. DETAIL LAYANAN ────────────────────────────────────────────────────
  function viewDetail(id) {
    var list = (STATE.katalog && STATE.katalog.layanan) || [];
    var l = list.find(function (x) { return x.id_layanan === id; }) || list[0];
    if (!l) return pubNavbar() + '<div class="container section"><div class="card empty-state">Layanan tidak ditemukan.</div></div>' + pubFooter();
    return pubNavbar() +
      '<section class="section"><div class="container">' +
      '<div style="margin-bottom:18px"><button class="btn btn-sm btn-outline" data-nav="home">' + ic('arrowLeft', 'ic-sm') + ' Kembali ke 12 Layanan</button></div>' +
      '<div class="detail-grid">' +
      '<div style="display:flex;flex-direction:column;gap:18px">' +
      '<div class="card"><span class="badge b-primary" style="margin-bottom:8px">' + esc(l.kategori) + '</span> <span class="badge b-ok">Aktif</span>' +
      '<h1 style="font-size:28px;margin:8px 0 6px">' + esc(l.nama_layanan) + '</h1><p style="color:var(--text-2)">' + esc(l.deskripsi_singkat) + '</p></div>' +
      '<div class="card"><h3 style="margin-bottom:12px;display:flex;align-items:center;gap:8px">' + ic('video', 'ic-sm') + ' Video Pembelajaran Alur</h3>' +
      (l.link_video_edukasi ? '<div class="video-box"><iframe src="' + esc(l.link_video_edukasi) + '" allowfullscreen title="Video Panduan"></iframe></div>' :
      '<div class="video-box"><div>' + ic('play', 'ic-lg') + '<p style="margin-top:8px;font-size:13.5px;opacity:.9">Video pembelajaran untuk layanan ini sedang disiapkan oleh Tim Kecamatan Sukaresmi.</p></div></div>') +
      '</div>' +
      '<div class="card"><h3 style="margin-bottom:12px;display:flex;align-items:center;gap:8px">' + ic('fileText', 'ic-sm') + ' Preview PDF Panduan Resmi</h3>' +
      '<div class="pdf-preview">' + ic('fileText', 'ic-lg') + '<strong>Panduan_Resmi_' + esc(l.kode_layanan) + '.pdf</strong><small style="color:var(--text-2)">Tautan preview otomatis membaca file Drive ID yang diunggah Admin.</small><button class="btn btn-sm btn-outline" onclick="window.print()">Buka / Cetak Panduan</button></div></div>' +
      '<div class="card"><h3 style="margin-bottom:12px;display:flex;align-items:center;gap:8px">' + ic('listChecks', 'ic-sm') + ' Daftar Persyaratan</h3>' +
      '<div style="display:flex;flex-direction:column;gap:10px">' +
      (l.persyaratan || []).map(function (sy, idx) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:var(--bg);border-radius:10px;border:1px solid var(--border);gap:10px">' +
          '<span style="font-size:13.5px;font-weight:500"><b>' + (idx + 1) + '.</b> ' + esc(sy.nama) + '</span>' +
          '<span class="badge ' + (sy.wajib ? 'b-err' : 'b-muted') + '">' + (sy.wajib ? 'Wajib' : 'Opsional') + '</span></div>';
      }).join('') + '</div></div>' +
      '<div class="card"><h3 style="margin-bottom:14px;display:flex;align-items:center;gap:8px">' + ic('route', 'ic-sm') + ' Roadmap Alur Layanan (v1.1)</h3>' +
      '<div class="timeline">' + (l.roadmap || []).map(function (rm) {
        return '<div class="tl-item"><div class="tl-dot" style="background:var(--primary);color:#fff">' + rm.urutan + '</div>' +
          '<div class="tl-content"><div class="tl-head"><strong>' + esc(rm.judul_tahap) + '</strong><span>' + esc(rm.estimasi_durasi) + ' · ' + esc(rm.penanggung_jawab) + '</span></div>' +
          '<div class="tl-note">' + esc(rm.deskripsi_tahap) + '</div></div></div>';
      }).join('') + '</div></div></div>' +

      '<aside class="sticky-box"><div class="card card-hl">' +
      '<span class="badge b-gold" style="margin-bottom:10px">SLA: ' + esc(l.estimasi_sla_jam) + ' Jam Kerja</span>' +
      '<h3 style="font-size:18px;margin-bottom:6px">Siap Mengajukan?</h3>' +
      '<p style="font-size:13px;color:var(--text-2);margin-bottom:16px">Setelah berkas di-Approve loket, surat dibuat otomatis oleh <b>gas-doc-engine</b> dan ditandatangani pejabat ber-PIN.</p>' +
      '<div style="display:flex;flex-direction:column;gap:10px">' +
      '<button class="btn btn-accent btn-lg" style="width:100%" data-nav="ajukan" data-param="' + esc(l.id_layanan) + '">Ajukan Layanan Ini ' + ic('arrowRight', 'ic-sm') + '</button>' +
      '<button class="btn btn-outline" style="width:100%" id="btnUnduhForm">' + ic('download', 'ic-sm') + ' Unduh Formulir Persyaratan</button>' +
      '</div><div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);font-size:12px;color:var(--text-2);display:flex;flex-direction:column;gap:6px">' +
      '<span>' + ic('message', 'ic-sm') + ' Update status otomatis ke WhatsApp</span>' +
      '<span>' + ic('mail', 'ic-sm') + ' Tautan unduh hasil dikirim ke Email</span>' +
      '</div></div></aside></div></div></section>' + pubFooter();
  }

  // ─── 3. FORMULIR PENGAJUAN ONLINE ─────────────────────────────────────────
  function viewAjukan(id) {
    var list = (STATE.katalog && STATE.katalog.layanan) || [];
    var l = list.find(function (x) { return x.id_layanan === id; }) || list[0];
    return pubNavbar() +
      '<section class="section"><div class="container" style="max-width:780px">' +
      '<button class="btn btn-sm btn-outline" style="margin-bottom:14px" data-nav="detail" data-param="' + esc(l.id_layanan) + '">' + ic('arrowLeft', 'ic-sm') + ' Kembali ke Detail</button>' +
      '<div class="stepper"><div class="step active"><span class="num">1</span> Data Pemohon</div><div class="step active"><span class="num">2</span> Unggah Berkas</div><div class="step"><span class="num">3</span> Terima Nomor Tiket</div></div>' +
      '<form class="card" id="formAjukan" data-id="' + esc(l.id_layanan) + '">' +
      '<span class="badge b-primary" style="margin-bottom:8px">' + esc(l.kode_layanan) + '</span>' +
      '<h1 style="font-size:24px;margin-bottom:4px">Pengajuan: ' + esc(l.nama_layanan) + '</h1>' +
      '<p style="font-size:13.5px;color:var(--text-2);margin-bottom:20px">Data yang Anda isi menjadi dasar otomatis pembuatan surat resmi oleh Kecamatan Sukaresmi.</p>' +
      '<div class="form-grid">' +
      '<div class="form-group"><label>NIK (16 Digit) <span class="req">*</span></label><input class="input mono" name="nik" maxlength="16" placeholder="320519xxxxxxxxxx" required></div>' +
      '<div class="form-group"><label>Nama Lengkap (Sesuai KTP) <span class="req">*</span></label><input class="input" name="nama_pemohon" placeholder="Nama lengkap pemohon" required></div>' +
      '<div class="form-group"><label>Nomor WhatsApp Aktif <span class="req">*</span></label><input class="input" name="no_wa" placeholder="0812xxxxxxxx" required></div>' +
      '<div class="form-group"><label>Email Aktif</label><input class="input" type="email" name="email" placeholder="nama@email.com"></div>' +
      '</div>' +
      '<div class="form-group"><label>Alamat / Desa <span class="req">*</span></label><input class="input" name="alamat_desa" placeholder="Kp. ..., RT/RW, Desa ..., Kec. Sukaresmi" required></div>' +
      '<div class="form-group"><label>Catatan / Keperluan</label><textarea class="textarea" name="catatan_pemohon" rows="3" placeholder="Tuliskan keperluan singkat pengajuan..."></textarea></div>' +
      '<div class="form-group"><label>Unggah Berkas Persyaratan (PDF/JPG/PNG maks. 5 MB/file)</label>' +
      '<label class="dropzone">' + ic('upload', 'ic-lg') + '<div><strong>Klik untuk memilih berkas lampiran</strong></div><small id="fileCountInfo">Belum ada berkas dipilih (opsional pada mode uji).</small>' +
      '<input id="inputBerkas" type="file" multiple accept=".pdf,.jpg,.jpeg,.png" class="hidden"></label></div>' +
      '<div class="alert-box alert-info" style="margin-bottom:18px">' + ic('bell', 'ic-sm') + '<span>Dengan mengirim permohonan, Anda menyetujui pengiriman update status otomatis via WhatsApp dan Email.</span></div>' +
      '<div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap">' +
      '<button type="button" class="btn btn-outline" data-nav="home">Batal</button>' +
      '<button type="submit" class="btn btn-primary btn-lg" id="btnSubmitAjukan">Kirim Permohonan ' + ic('arrowRight', 'ic-sm') + '</button>' +
      '</div></form></div></section>' + pubFooter();
  }

  // ─── 4. LACAK TIKET & HASIL ───────────────────────────────────────────────
  function viewLacak(tiketPrefill) {
    return pubNavbar() +
      '<section class="section"><div class="container" style="max-width:960px">' +
      '<div style="margin-bottom:20px"><span class="badge b-primary" style="margin-bottom:8px">Transparansi &amp; Validasi Resmi</span>' +
      '<h1 style="font-size:30px">Lacak Status Permohonan</h1>' +
      '<p style="color:var(--text-2);margin-top:4px">Pantau progres real-time mulai dari verifikasi, pembuatan surat otomatis, hingga dokumen terbit ber-QR eTTD.</p></div>' +
      '<form class="card" id="formLacak" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px">' +
      '<input class="input mono" id="inputTiketLacak" style="flex:1;min-width:220px" placeholder="Masukkan Nomor Tiket (cth. GS-2026-0042)" value="' + esc(tiketPrefill || 'GS-2026-0042') + '">' +
      '<button class="btn btn-accent" type="submit">Cek Status ' + ic('search', 'ic-sm') + '</button></form>' +
      (IS_DEMO ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px;font-size:12px;align-items:center"><span style="color:var(--text-2)">Contoh cepat:</span>' +
      '<button class="pill-tab" data-quick-tiket="GS-2026-0042">GS-2026-0042 (Selesai)</button>' +
      '<button class="pill-tab" data-quick-tiket="GS-2026-0043">GS-2026-0043 (Siap Buat Surat)</button>' +
      '<button class="pill-tab" data-quick-tiket="GS-2026-0039">GS-2026-0039 (Revisi)</button></div>' : '') +
      '<div id="hasilLacak"></div></div></section>' + pubFooter();
  }

  function renderHasilLacak(d) {
    var box = $('hasilLacak');
    if (!box) return;
    if (!d) {
      box.innerHTML = '<div class="card empty-state"><div class="empty-ic">' + ic('search') + '</div><p>Masukkan nomor tiket Anda untuk menampilkan riwayat proses.</p></div>';
      return;
    }
    var doneCard = '';
    if (d.status_tahap === 'SELESAI') {
      doneCard = '<div class="alert-box alert-ok" style="justify-content:space-between;flex-wrap:wrap;align-items:center;margin-top:14px">' +
        '<div><strong>Dokumen Resmi Telah Terbit (' + esc(d.nomor_surat || 'TERBIT') + ')</strong><br><small>Dilindungi QR eTTD &amp; Hash SHA-256.</small></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-sm btn-primary" id="btnSimUnduh">' + ic('download', 'ic-sm') + ' Unduh PDF</button>' +
        '<button class="btn btn-sm btn-outline" data-nav="verifikasi" data-param="' + esc(d.kode_verifikasi) + '">' + ic('qr', 'ic-sm') + ' Verifikasi QR</button></div></div>';
    } else if (d.status_tahap === 'REVISI') {
      doneCard = '<div class="alert-box alert-err" style="margin-top:14px">' + ic('alert', 'ic-sm') + '<div><strong>Perlu Perbaikan Berkas:</strong> ' + esc(d.catatan_petugas) + '</div></div>';
    }
    box.innerHTML = '<div class="detail-grid">' +
      '<div style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="card"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center"><span class="mono" style="font-weight:700">' + esc(d.no_tiket) + '</span>' + badge(d.status_tahap) + '</div>' +
      '<h2 style="margin-top:8px;font-size:21px">' + esc(d.nama_layanan) + '</h2>' + doneCard + '</div>' +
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
      }).join('') : '<small style="color:var(--text-2)">Belum ada log notifikasi.</small>') +
      '</div></div></div>';
  }

  // ─── 5. VERIFIKASI QR & CEK HASH PDF SHA-256 ──────────────────────────────
  function viewVerifikasi(kodePrefill) {
    return pubNavbar() +
      '<section class="section"><div class="container" style="max-width:620px">' +
      '<div class="card" style="text-align:center;margin-bottom:18px">' +
      '<div class="empty-ic" style="background:var(--primary-soft)">' + ic('qr', 'ic-lg') + '</div>' +
      '<h1 style="font-size:26px;margin-bottom:6px">Verifikasi Keaslian Dokumen</h1>' +
      '<p style="color:var(--text-2);font-size:14px;margin-bottom:16px">Masukkan kode QR pada dokumen resmi Kecamatan Sukaresmi untuk mengecek status SAH / DITARIK dan daftar penanda tangan.</p>' +
      '<form id="formVerif" style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<input class="input mono" id="inputKodeVerif" style="flex:1;min-width:200px" placeholder="GSKR2026A8F91C4B7E2D" value="' + esc(kodePrefill || 'GSKR2026A8F91C4B7E2D') + '">' +
      '<button class="btn btn-primary" type="submit">Cek Keaslian</button></form></div>' +
      '<div id="hasilVerif"></div></div></section>' + pubFooter();
  }

  function renderHasilVerif(v) {
    var box = $('hasilVerif');
    if (!box) return;
    if (!v.valid && v.status === 'TIDAK_DITEMUKAN') {
      box.innerHTML = '<div class="alert-box alert-err">' + ic('alert') + '<div><strong>TIDAK DITEMUKAN</strong><br>' + esc(v.message) + '</div></div>';
      return;
    }
    var ok = v.status === 'TERBIT';
    box.innerHTML = '<div class="card" style="padding:0;overflow:hidden">' +
      '<div style="background:' + (ok ? 'var(--ok-bg)' : 'var(--danger-bg)') + ';color:' + (ok ? 'var(--ok-text)' : 'var(--danger-text)') + ';padding:20px;text-align:center">' +
      ic(ok ? 'shieldCheck' : 'alert', 'ic-lg') + '<h2 style="color:inherit;margin-top:6px">' + (ok ? 'DOKUMEN SAH &amp; TERBIT' : 'DOKUMEN DITARIK KEMBALI') + '</h2></div>' +
      '<div style="padding:20px;display:flex;flex-direction:column;gap:10px;font-size:13.5px">' +
      '<div style="display:flex;justify-content:space-between;border-bottom:1px solid #F1F5F9;padding-bottom:8px"><span style="color:var(--text-2)">Nomor Surat</span><b class="mono">' + esc(v.nomor) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;border-bottom:1px solid #F1F5F9;padding-bottom:8px"><span style="color:var(--text-2)">Perihal</span><b>' + esc(v.perihal) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;border-bottom:1px solid #F1F5F9;padding-bottom:8px"><span style="color:var(--text-2)">Instansi</span><b>' + esc(v.instansi) + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;border-bottom:1px solid #F1F5F9;padding-bottom:8px"><span style="color:var(--text-2)">Tanggal Terbit</span><b>' + esc(v.terbit) + '</b></div>' +
      '<div style="margin-top:6px"><strong>Pejabat Penanda Tangan:</strong>' +
      (v.penandatangan || []).map(function (p) {
        return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:var(--bg);border-radius:9px;margin-top:6px"><div><b>' + esc(p.nama) + '</b><div style="font-size:11.5px;color:var(--text-2)">' + esc(p.jabatan) + ' · ' + esc(p.waktu) + '</div></div><span class="badge ' + (p.metode === 'BYPASS' ? 'b-warn' : 'b-ok') + '">' + esc(p.metode) + '</span></div>';
      }).join('') + '</div>' +
      (v.hash_pdf ? '<div style="margin-top:10px;padding-top:12px;border-top:1px solid var(--border)"><strong style="font-size:13px">Cek Integritas File PDF (SHA-256 Lokal)</strong>' +
      '<div class="mono" style="font-size:10.5px;color:var(--text-2);word-break:break-all;margin:4px 0 10px">Hash Tercatat: ' + esc(v.hash_pdf) + '</div>' +
      '<label class="dropzone" style="padding:12px">' + ic('upload', 'ic-sm') + ' <b>Pilih PDF untuk mencocokkan hash</b><input type="file" id="inputCekHash" accept=".pdf" class="hidden"></label><div id="hasilHash" style="margin-top:8px"></div></div>' : '') +
      '</div></div>';
    var inpHash = $('inputCekHash');
    if (inpHash) {
      inpHash.onchange = function () {
        var f = inpHash.files[0]; if (!f || !window.crypto || !crypto.subtle) return;
        f.arrayBuffer().then(function (buf) { return crypto.subtle.digest('SHA-256', buf); }).then(function (digest) {
          var hex = Array.from(new Uint8Array(digest)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
          var match = hex === String(v.hash_pdf || '').toLowerCase();
          $('hasilHash').innerHTML = '<div class="alert-box ' + (match ? 'alert-ok' : 'alert-err') + '">' + ic(match ? 'checkCircle' : 'alert', 'ic-sm') + '<span>' + (match ? 'File ASLI &amp; UTUH (Hash SHA-256 cocok!).' : 'Peringatan: Hash tidak cocok! File mungkin berbeda atau telah dimodifikasi.') + '</span></div>';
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
      (IS_DEMO ? '<div class="alert-box alert-warn" style="margin-bottom:14px">' + ic('sparkles', 'ic-sm') + '<span>Mode Pratinjau: pilih peran di bawah &amp; klik Masuk.</span></div>' +
      '<div class="form-group"><label>Simulasi Peran</label><select class="select" id="demoRoleEmail">' +
      '<option value="admin@sukaresmi.garutkab.go.id">Super Admin</option>' +
      '<option value="rizal.loket@sukaresmi.garutkab.go.id">Petugas Loket / Operator DE</option>' +
      '<option value="sekmat@sukaresmi.garutkab.go.id">Sekmat (Penanda Tangan Slot 1)</option>' +
      '<option value="camat@sukaresmi.garutkab.go.id">Camat (Penanda Tangan Slot 2)</option></select></div>' :
      '<div class="form-group"><label>Email Dinas / NIP <span class="req">*</span></label><input class="input" id="loginEmail" required placeholder="nama@sukaresmi.garutkab.go.id"></div>' +
      '<div class="form-group"><label>Kata Sandi <span class="req">*</span></label><input class="input" id="loginPass" type="password" required placeholder="••••••••"></div>') +
      '<button class="btn btn-primary btn-lg btn-sq" style="width:100%;margin-top:6px" type="submit" id="btnLogin">Masuk ' + ic('arrowRight', 'ic-sm') + '</button>' +
      '<div style="text-align:center;margin-top:16px"><button type="button" class="btn btn-ghost btn-sm" data-nav="home">' + ic('arrowLeft', 'ic-sm') + ' Kembali ke Portal Warga</button></div>' +
      '</form></div></div>';
  }

  // ─── INTERNAL SHELL ───────────────────────────────────────────────────────
  function internalShell(title, subtitle, bodyHtml) {
    if (!STATE.user) { nav('login'); return ''; }
    var u = STATE.user, r = STATE.route, b = STATE.bootBadge;
    var initials = (u.nama || 'U').split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
    return '<div class="shell">' +
      '<aside class="sidebar" id="sidebar">' +
      '<div class="brand" data-nav="home"><div class="brand-mark">' + ic('building') + '</div><div class="brand-text"><strong>GAPURA SUKARESMI</strong><span>Kec. Sukaresmi · Garut</span></div></div>' +
      '<nav class="side-nav">' +
      '<a class="side-link ' + (r === 'dashboard' ? 'active' : '') + '" data-nav="dashboard">' + ic('layout', 'ic-sm') + ' Dashboard Eksekutif</a>' +
      '<a class="side-link ' + (r === 'loket' ? 'active' : '') + '" data-nav="loket">' + ic('inbox', 'ic-sm') + ' Antrean Loket ' + (b.baru ? '<span class="cnt">' + b.baru + '</span>' : '') + '</a>' +
      '<a class="side-link ' + (r === 'doc-engine' ? 'active' : '') + '" data-nav="doc-engine">' + ic('sparkles', 'ic-sm') + ' Buat Surat (DE) ' + (b.siapSurat ? '<span class="cnt">' + b.siapSurat + '</span>' : '') + '</a>' +
      '<a class="side-link ' + (r === 'ttd' ? 'active' : '') + '" data-nav="ttd">' + ic('penTool', 'ic-sm') + ' Verifikasi TTD &amp; PIN ' + (b.menungguTtd ? '<span class="cnt">' + b.menungguTtd + '</span>' : '') + '</a>' +
      '<div class="side-div"></div>' +
      '<a class="side-link ' + (r === 'admin' && STATE.adminTab === 'layanan' ? 'active' : '') + '" data-admin-tab="layanan">' + ic('fileText', 'ic-sm') + ' Master 12 Layanan</a>' +
      '<a class="side-link ' + (r === 'admin' && STATE.adminTab === 'template' ? 'active' : '') + '" data-admin-tab="template">' + ic('sparkles', 'ic-sm') + ' Template DE_*</a>' +
      '<a class="side-link ' + (r === 'admin' && STATE.adminTab === 'pejabat' ? 'active' : '') + '" data-admin-tab="pejabat">' + ic('users', 'ic-sm') + ' Pejabat &amp; RBAC</a>' +
      '<a class="side-link ' + (r === 'admin' && STATE.adminTab === 'notif' ? 'active' : '') + '" data-admin-tab="notif">' + ic('bell', 'ic-sm') + ' Notifikasi WA/Email</a>' +
      '<a class="side-link ' + (r === 'admin' && STATE.adminTab === 'audit' ? 'active' : '') + '" data-admin-tab="audit">' + ic('history', 'ic-sm') + ' Log Audit</a>' +
      '</nav>' +
      '<div class="side-user"><div class="side-user-row"><div class="avatar">' + esc(initials) + '</div>' +
      '<div style="font-size:12px;min-width:0"><strong style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(u.nama) + '</strong><span style="opacity:.75">' + esc(u.role) + '</span></div></div>' +
      '<button class="btn btn-sm btn-outline-light" style="width:100%" id="btnLogout">' + ic('logout', 'ic-sm') + ' Keluar</button></div>' +
      '</aside>' +
      '<div class="main-col"><header class="topbar">' +
      '<div style="display:flex;align-items:center;gap:10px"><button class="mob-only btn btn-sm btn-outline" id="btnSideToggle">' + ic('menu', 'ic-sm') + '</button>' +
      '<div><h1>' + esc(title) + '</h1><small>' + esc(subtitle) + '</small></div></div>' +
      '<div style="display:flex;align-items:center;gap:10px"><span class="badge b-gold">' + esc(u.role) + '</span>' +
      '<button class="btn btn-sm btn-outline" data-nav="home">Portal Warga</button></div></header>' +
      '<main class="main-pad">' + (IS_DEMO ? '<div class="alert-box alert-warn" style="margin-bottom:16px">' + ic('sparkles', 'ic-sm') + '<span>Mode Pratinjau Lokal aktif — perubahan hanya tersimpan sementara di memori browser.</span></div>' : '') +
      bodyHtml + '</main></div></div>';
  }

  // ─── 7. DASHBOARD EKSEKUTIF (CAMAT & SEKMAT) ──────────────────────────────
  function viewDashboard() {
    return internalShell('Dashboard Eksekutif Pelayanan', 'Kecamatan Sukaresmi, Kab. Garut — Monitoring 12 Layanan Real-Time',
      '<div id="dashBody"><div class="card">Memuat ringkasan KPI...</div></div>');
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
      '<div class="kpi-card"><div class="k-top"><span>Total Permohonan</span><div class="ic-chip chip-green" style="width:32px;height:32px">' + ic('fileText', 'ic-sm') + '</div></div><b>' + esc(d.total) + '</b><span class="badge b-ok">+14% bln ini</span></div>' +
      '<div class="kpi-card"><div class="k-top"><span>Tingkat Penyelesaian</span><div class="ic-chip chip-green" style="width:32px;height:32px">' + ic('checkCircle', 'ic-sm') + '</div></div><b>' + esc(d.persen_selesai) + '%</b><span class="badge b-ok">Sesuai Target</span></div>' +
      '<div class="kpi-card"><div class="k-top"><span>Rata-rata SLA</span><div class="ic-chip chip-blue" style="width:32px;height:32px">' + ic('clock', 'ic-sm') + '</div></div><b>1,4 Hari</b><span class="badge b-ok">Sesuai Standar</span></div>' +
      '<div class="kpi-card"><div class="k-top"><span>Buat Surat &amp; TTD</span><div class="ic-chip chip-gold" style="width:32px;height:32px">' + ic('penTool', 'ic-sm') + '</div></div><b>' + (Number(d.siap_surat || 0) + Number(d.menunggu_ttd || 0)) + '</b><span class="badge b-warn">Perlu Tinjauan</span></div>' +
      '</div>' +
      '<div class="chart-grid">' +
      '<div class="card"><h3 style="margin-bottom:4px">Volume Permohonan per 12 Jenis Layanan</h3><small style="color:var(--text-2)">Layanan tertinggi disorot warna emas.</small><div style="display:flex;align-items:flex-end;gap:8px;height:210px;margin-top:18px;overflow-x:auto">' + barsHtml + '</div></div>' +
      '<div class="card"><h3 style="margin-bottom:14px">Distribusi Status Layanan</h3>' +
      '<div style="display:grid;place-items:center;margin:10px 0 18px"><svg width="160" height="160" viewBox="0 0 36 36">' +
      '<circle cx="18" cy="18" r="14" fill="none" stroke="#E5E7EB" stroke-width="4.5"></circle>' +
      '<circle cx="18" cy="18" r="14" fill="none" stroke="#166534" stroke-width="4.5" stroke-dasharray="66 100" stroke-dashoffset="0"></circle>' +
      '<circle cx="18" cy="18" r="14" fill="none" stroke="#1D4ED8" stroke-width="4.5" stroke-dasharray="14 100" stroke-dashoffset="-66"></circle>' +
      '<circle cx="18" cy="18" r="14" fill="none" stroke="#D4A017" stroke-width="4.5" stroke-dasharray="10 100" stroke-dashoffset="-80"></circle>' +
      '<text x="18" y="19" text-anchor="middle" font-size="5" font-weight="800" fill="#111827">' + esc(d.persen_selesai) + '%</text>' +
      '<text x="18" y="23" text-anchor="middle" font-size="2.6" fill="#6B7280">Selesai</text></svg></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><span class="badge b-ok">Selesai: 75,4%</span><span class="badge b-info">Siap TTD: 12,5%</span><span class="badge b-warn">Verifikasi: 7,6%</span><span class="badge b-err">Revisi: 4,5%</span></div></div></div>' +
      '<div class="table-wrap"><div style="padding:16px 18px;display:flex;justify-content:space-between;align-items:center"><h3>Monitoring Tiket Prioritas</h3><button class="btn btn-sm btn-outline" data-nav="loket">Lihat Antrean ' + ic('arrowRight', 'ic-sm') + '</button></div>' +
      '<table><thead><tr><th>No. Tiket</th><th>Pemohon</th><th>Layanan</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
      ((d.prioritas || []).length ? d.prioritas.map(function (r) {
        return '<tr><td class="mono" style="font-weight:700">' + esc(r.no_tiket) + '</td><td><b>' + esc(r.nama_pemohon) + '</b><div style="font-size:11.5px;color:var(--text-2)">' + esc(r.alamat_desa) + '</div></td><td>' + esc(r.nama_layanan) + '</td><td>' + badge(r.status_tahap) + '</td><td><button class="btn btn-sm btn-outline" data-nav="loket">Tinjau</button></td></tr>';
      }).join('') : '<tr><td colspan="5" class="empty-state">Tidak ada tiket tertunda.</td></tr>') +
      '</tbody></table></div>';
  }

  // ─── 8. ANTREAN LOKET & APPROVE ───────────────────────────────────────────
  function viewLoket() {
    var tabs = [['SEMUA', 'Semua'], ['BARU', 'Baru'], ['REVISI', 'Revisi'], ['DISETUJUI_LOKET', 'Siap Buat Surat'], ['MENUNGGU_TTD', 'Menunggu TTD'], ['SELESAI', 'Selesai']];
    return internalShell('Antrean Loket & Approve', 'Verifikasi berkas masuk → Approve → Lanjut Pembuatan Surat (gas-doc-engine)',
      '<div class="filter-row"><div class="pill-tabs">' + tabs.map(function (t) {
        return '<button class="pill-tab ' + (STATE.loketTab === t[0] ? 'active' : '') + '" data-ltab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div><div class="search-box">' + ic('search', 'ic-sm') + '<input id="loketSearch" placeholder="Cari tiket / nama..." value="' + esc(STATE.loketQ) + '"></div></div>' +
      '<div id="loketTable"><div class="card">Memuat antrean...</div></div>');
  }

  function renderLoketTable(rows) {
    var box = $('loketTable'); if (!box) return;
    if (!rows.length) {
      box.innerHTML = '<div class="card empty-state"><div class="empty-ic">' + ic('inbox') + '</div><h3>Tidak ada permohonan</h3><p>Pada tab filter ini belum ada antrean.</p></div>';
      return;
    }
    box.innerHTML = '<div class="table-wrap"><table><thead><tr><th>No. Tiket</th><th>Pemohon</th><th>Jenis Layanan</th><th>Tanggal Masuk</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var btn = '';
        if (r.status_tahap === 'DISETUJUI_LOKET' || r.status_tahap === 'PEMBUATAN_DOKUMEN') {
          btn = '<button class="btn btn-sm btn-accent" data-buat-surat="' + esc(r.no_tiket) + '">Buat Surat ' + ic('arrowRight', 'ic-sm') + '</button>';
        } else if (r.status_tahap === 'MENUNGGU_TTD') {
          btn = '<button class="btn btn-sm btn-outline" data-nav="ttd">Proses TTD</button>';
        } else {
          btn = '<button class="btn btn-sm btn-primary" data-periksa="' + esc(r.no_tiket) + '">Periksa</button>';
        }
        return '<tr><td class="mono" style="font-weight:700">' + esc(r.no_tiket) + '</td><td><b>' + esc(r.nama_pemohon) + '</b><div style="font-size:11.5px;color:var(--text-2)">' + esc(r.alamat_desa) + '</div></td><td>' + esc(r.nama_layanan) + '</td><td style="font-size:12.5px;color:var(--text-2)">' + esc(r.tgl_pengajuan) + '</td><td>' + badge(r.status_tahap) + '</td><td>' + btn + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function openDrawerPeriksa(noTiket) {
    api('permohonan.list', { q: noTiket }).then(function (rows) {
      var r = rows.find(function (x) { return x.no_tiket === noTiket; });
      if (!r) return;
      $('modalRoot').innerHTML = '<div class="overlay overlay-drawer" id="modalBg"><div class="drawer">' +
        '<div class="drawer-head"><div><span class="mono" style="font-weight:700;color:var(--primary)">' + esc(r.no_tiket) + '</span><h3 style="margin-top:2px">' + esc(r.nama_layanan) + '</h3>' + badge(r.status_tahap) + '</div>' +
        '<button class="btn btn-sm btn-ghost" id="btnCloseModal">' + ic('x') + '</button></div>' +
        '<div class="drawer-body">' +
        '<div class="card" style="background:var(--bg);padding:14px;font-size:13px">' +
        '<div><b>Pemohon:</b> ' + esc(r.nama_pemohon) + '</div><div><b>NIK:</b> <span class="mono">' + esc(r.nik) + '</span></div>' +
        '<div><b>Desa/Alamat:</b> ' + esc(r.alamat_desa) + '</div><div><b>WA:</b> ' + esc(r.no_wa) + ' · <b>Email:</b> ' + esc(r.email || '-') + '</div>' +
        '<div style="margin-top:6px;color:var(--text-2)"><b>Catatan:</b> ' + esc(r.catatan_pemohon || '-') + '</div></div>' +
        '<div><strong style="font-size:13px">Berkas Lampiran (' + (r.berkas || []).length + ')</strong>' +
        ((r.berkas || []).map(function (b) { return '<div style="display:flex;justify-content:space-between;padding:8px 10px;border:1px solid var(--border);border-radius:8px;margin-top:6px;font-size:12.5px"><span>' + ic('fileText', 'ic-sm') + ' ' + esc(b.nama) + '</span><span class="badge b-ok">Ada</span></div>'; }).join('') || '<div style="font-size:12.5px;color:var(--text-2);margin-top:4px">Tidak ada lampiran.</div>') + '</div>' +
        '<div class="form-group"><label>Catatan Petugas (Wajib untuk Revisi/Tolak)</label><textarea class="textarea" id="catLoket" rows="3" placeholder="Tulis hasil pemeriksaan berkas..."></textarea></div>' +
        '</div>' +
        '<div class="drawer-foot">' +
        '<button class="btn btn-danger-outline" id="btnRevisiLoket">Minta Revisi</button>' +
        '<button class="btn btn-danger" id="btnTolakLoket">Tolak</button>' +
        '<button class="btn btn-primary" id="btnApproveLoket">Approve &amp; Buat Surat ' + ic('arrowRight', 'ic-sm') + '</button>' +
        '</div></div></div>';
      $('btnCloseModal').onclick = closeModal;
      $('modalBg').onclick = function (e) { if (e.target.id === 'modalBg') closeModal(); };
      var proses = function (st, lanjutDe) {
        var cat = $('catLoket').value.trim();
        api('permohonan.aksiLoket', { no_tiket: r.no_tiket, status_baru: st, catatan: cat }).then(function () {
          closeModal();
          toast('Status ' + r.no_tiket + ' diperbarui ke ' + labelStatus(st) + '.', 'ok');
          refreshBoot();
          if (lanjutDe) { STATE.deTiketId = r.no_tiket; nav('doc-engine', r.no_tiket); }
          else render();
        }).catch(function (e) { toast(e.message, 'err'); });
      };
      $('btnRevisiLoket').onclick = function () { proses('REVISI', false); };
      $('btnTolakLoket').onclick = function () { proses('DITOLAK', false); };
      $('btnApproveLoket').onclick = function () { proses('DISETUJUI_LOKET', true); };
    });
  }

  // ─── 9. PEMBUAT SURAT OTOMATIS (gas-doc-engine) ───────────────────────────
  function viewDocEngine(tiketParam) {
    return internalShell('Pembuatan Surat Otomatis (gas-doc-engine)', 'Prefill otomatis data pemohon dari sheet Permohonan → Pratinjau → Ajukan TTD',
      '<div id="deBody"><div class="card">Memuat template &amp; data pemohon...</div></div>');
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
    var perihalDef = active.nama_layanan + (active.catatan_pemohon ? ' — ' + active.catatan_pemohon : '');
    var isiDef = 'Berdasarkan surat pengantar desa dan hasil verifikasi berkas permohonan ' + active.no_tiket + ', bersama ini kami menerangkan bahwa warga tersebut di atas benar merupakan penduduk Kecamatan Sukaresmi dan memenuhi persyaratan untuk diterbitkan ' + active.nama_layanan + '.';

    box.innerHTML =
      '<div class="alert-box alert-info" style="justify-content:space-between;flex-wrap:wrap;align-items:center;margin-bottom:18px">' +
      '<div><strong>Diisi otomatis (prefill) dari Tiket ' + esc(active.no_tiket) + '</strong><br><small>Status: <b>' + labelStatus(active.status_tahap) + '</b> · Data ditarik langsung dari sheet <b>Permohonan</b> (makeCopy aman, master tidak tersentuh).</small></div>' +
      '<select class="select" id="pickTiketDe" style="max-width:260px;height:36px">' + siap.map(function (t) { return '<option value="' + esc(t.no_tiket) + '"' + (t.no_tiket === active.no_tiket ? ' selected' : '') + '>' + esc(t.no_tiket) + ' — ' + esc(t.nama_pemohon) + '</option>'; }).join('') + '</select></div>' +
      '<div class="de-grid">' +
      '<div style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="card"><h3 style="margin-bottom:10px">1. Template Dokumen Layanan (DE_Template)</h3>' +
      '<select class="select" id="pickTplDe">' + templates.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === tpl.id ? ' selected' : '') + '>' + esc(x.id) + ' · ' + esc(x.nama) + ' (' + esc(x.engine) + ' · v' + esc(x.versi) + ')</option>'; }).join('') + '</select></div>' +
      '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3>2. Placeholder Otomatis (Database Pemohon)</h3><span class="badge b-ok">Prefill 100%</span></div>' +
      '<div class="form-grid">' +
      '<div style="background:var(--bg);padding:10px 12px;border-radius:10px;border:1px solid var(--border)"><small class="mono" style="color:var(--text-2)">{{NIK}}</small><div style="font-weight:700">' + esc(active.nik) + '</div></div>' +
      '<div style="background:var(--bg);padding:10px 12px;border-radius:10px;border:1px solid var(--border)"><small class="mono" style="color:var(--text-2)">{{NAMA_PEMOHON}}</small><div style="font-weight:700">' + esc(active.nama_pemohon) + '</div></div>' +
      '<div style="background:var(--bg);padding:10px 12px;border-radius:10px;border:1px solid var(--border);grid-column:1/-1"><small class="mono" style="color:var(--text-2)">{{ALAMAT_DESA}} · {{NO_WA}}</small><div style="font-weight:600">' + esc(active.alamat_desa) + ' · ' + esc(active.no_wa) + '</div></div>' +
      '</div></div>' +
      '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3>3. Kolom Tambahan &amp; Naskah Surat</h3><span class="badge b-warn">Sanitasi XSS Aktif</span></div>' +
      '<div class="form-group"><label class="mono">{{PERIHAL}} <span class="req">*</span></label><input class="input" id="dePerihal" value="' + esc(perihalDef) + '"></div>' +
      '<div class="form-group"><label class="mono">{{ISI}} — Editor Naskah Kaya <span class="req">*</span></label>' +
      '<div class="rich-editor"><div class="rich-bar"><button type="button" onclick="document.execCommand(\'bold\')">B</button><button type="button" onclick="document.execCommand(\'italic\')"><i>I</i></button><button type="button" onclick="document.execCommand(\'insertUnorderedList\')">• List</button><span style="margin-left:auto;font-size:11px;color:var(--text-2)">findText → insertText</span></div>' +
      '<div class="rich-area" id="deIsi" contenteditable="true">' + esc(isiDef) + '</div></div></div>' +
      '<div style="padding:12px;background:var(--bg);border:1px solid var(--border);border-radius:10px;font-size:12.5px"><strong>Slot Penanda Tangan (DE_Pejabat):</strong>' +
      (tpl.slotTtd || []).map(function (s) {
        var pj = pejabat.find(function (p) { return p.id === s.pejabatId; }) || pejabat[0] || {};
        return '<div style="display:flex;justify-content:space-between;margin-top:6px"><span>Slot ' + s.slot + ': <b>' + esc(pj.nama || s.label) + '</b> (' + esc(s.label) + ')</span><span class="badge b-info">' + esc(s.tanda) + ' · wajibSetuju</span></div>';
      }).join('') + '</div>' +
      '<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:16px">' +
      '<button class="btn btn-outline" id="btnDeDraf">Simpan Draf</button>' +
      '<button class="btn btn-primary" id="btnDeAjukan">Ajukan ke Penanda Tangan ' + ic('arrowRight', 'ic-sm') + '</button></div></div></div>' +

      '<div class="sticky-box"><div class="card"><div style="display:flex;justify-content:space-between;margin-bottom:10px"><h3>' + ic('eye', 'ic-sm') + ' Pratinjau Langsung Draf</h3><span class="badge b-muted">A4 · DRAF</span></div>' +
      '<div class="paper-preview">' +
      '<div class="paper-kop"><small>PEMERINTAH KABUPATEN GARUT</small><h4>KECAMATAN SUKARESMI</h4><small>Jl. Raya Sukaresmi No. 45, Kab. Garut · Kode Pos 44163</small></div>' +
      '<div class="paper-title">' + esc(tpl.nama.toUpperCase()) + '</div>' +
      '<div class="paper-no">Nomor: ___/' + esc(tpl.kode) + '-KEC.SKR/XII/2026 (Terkunci saat terbit)</div>' +
      '<div class="paper-kv"><span>Perihal</span><b id="pvPerihal">' + esc(perihalDef) + '</b><span>Nama</span><b>' + esc(active.nama_pemohon) + '</b><span>NIK</span><b class="mono">' + esc(active.nik) + '</b><span>Alamat</span><span>' + esc(active.alamat_desa) + '</span></div>' +
      '<p id="pvIsi" style="text-align:justify">' + esc(isiDef) + '</p>' +
      '<div class="paper-ttd"><div><div>Sukaresmi, 27 Desember 2026</div><b>' + esc((tpl.slotTtd[0] || {}).label || 'Camat Sukaresmi') + '</b><div class="qr-box">{{QR}}</div><span class="badge b-warn" style="font-size:9.5px">Menunggu TTD + PIN</span></div></div>' +
      '</div></div></div></div>';

    // Sinkron live preview
    $('dePerihal').oninput = function () { $('pvPerihal').textContent = this.value; };
    $('deIsi').oninput = function () { $('pvIsi').textContent = this.innerText; };
    $('pickTiketDe').onchange = function () { STATE.deTiketId = this.value; nav('doc-engine', this.value); };

    var simpan = function (ajukan) {
      api('de.dokumen.buatDariTiket', {
        no_tiket: active.no_tiket,
        templateId: $('pickTplDe').value,
        dataIsian: { PERIHAL: $('dePerihal').value.trim(), ISI: $('deIsi').innerHTML },
        ajukanTtd: ajukan
      }).then(function () {
        toast(ajukan ? 'Draf surat diajukan ke Pejabat Penanda Tangan!' : 'Draf surat berhasil disimpan.', 'ok');
        refreshBoot();
        if (ajukan) nav('ttd'); else render();
      }).catch(function (e) { toast(e.message, 'err'); });
    };
    $('btnDeDraf').onclick = function () { simpan(false); };
    $('btnDeAjukan').onclick = function () { simpan(true); };
  }

  // ─── 10. ANTREAN TTD MULTI-SLOT + PIN 6 DIGIT ─────────────────────────────
  function viewTtd() {
    return internalShell('Verifikasi TTD & PIN 6 Digit', 'Tanda tangan resmi penanggung jawab layanan / pejabat ber-QR eTTD & Hash SHA-256',
      '<div id="ttdBody"><div class="card">Memuat antrean tanda tangan...</div></div>');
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
            '<div><div style="font-size:11.5px;color:var(--text-2);font-weight:600">Slot ' + s.slot + ' (Urutan ' + s.urutan + ')</div><b>' + esc(s.nama || s.label) + '</b><div style="font-size:11.5px;color:var(--text-2)">' + esc(s.jabatan) + '</div></div>' +
            (done ? '<span class="badge b-ok">' + esc(s.metode) + '</span>' :
            '<button class="btn btn-sm btn-accent" data-sign-dok="' + esc(d.id) + '" data-sign-slot="' + s.slot + '">TTD + PIN</button>') +
            '</div>';
        }).join('') + '</div></div>';
    }).join('') + '</div>';
  }

  function openPinModal(dokId, slotNo) {
    var canBypass = STATE.user && STATE.user.role === 'SUPER_ADMIN';
    $('modalRoot').innerHTML = '<div class="overlay" id="modalBg"><form class="modal" id="formPinSign">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3>Persetujuan Tanda Tangan (PIN 6 Digit)</h3><button type="button" class="btn btn-sm btn-ghost" id="btnCloseModal">' + ic('x') + '</button></div>' +
      '<p style="font-size:13px;color:var(--text-2)">Dokumen <b class="mono">' + esc(dokId) + '</b> · Slot #' + esc(slotNo) + '. Setelah slot terakhir menyetujui, nomor surat otomatis dikunci, QR eTTD &amp; Hash PDF dibuat, dan warga menerima notifikasi.</p>' +
      '<div class="pin-row" id="pinRow">' + [0,1,2,3,4,5].map(function () { return '<input class="pin-box" type="password" inputmode="numeric" maxlength="1" autocomplete="off">'; }).join('') + '</div>' +
      '<div class="form-group"><label>Catatan (Opsional / Wajib jika Bypass)</label><textarea class="textarea" id="pinCatatan" rows="2" placeholder="Catatan persetujuan..."></textarea></div>' +
      (canBypass ? '<label style="display:flex;gap:8px;align-items:center;font-size:12.5px;color:var(--accent-text);background:var(--accent-soft);padding:8px 10px;border-radius:8px;margin-bottom:14px"><input type="checkbox" id="chkBypass"> Bypass Admin (SUPER_ADMIN tanpa PIN, wajib alasan)</label>' : '') +
      '<div style="display:flex;justify-content:flex-end;gap:10px"><button type="button" class="btn btn-outline" id="btnCancelPin">Batal</button><button type="submit" class="btn btn-primary">Setujui &amp; Terbitkan</button></div>' +
      '</form></div>';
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
        closeModal();
        toast(res.status === 'TERBIT' ? 'TERBIT RESMI! No. ' + res.nomor : res.message, 'ok');
        refreshBoot();
        render();
      }).catch(function (err) { toast(err.message, 'err'); });
    };
  }

  // ─── 11. PANEL ADMIN (5 TAB) ──────────────────────────────────────────────
  function viewAdmin() {
    var tabs = [['layanan', 'Master 12 Layanan'], ['template', 'Template DE_*'], ['pejabat', 'Pejabat & RBAC'], ['notif', 'Notifikasi WA/Email'], ['audit', 'Log Audit']];
    return internalShell('Panel Admin & Konfigurasi', 'Kelola 12 layanan, template gas-doc-engine, pejabat, notifikasi, dan audit',
      '<div class="pill-tabs" style="margin-bottom:18px">' + tabs.map(function (t) {
        return '<button class="pill-tab ' + (STATE.adminTab === t[0] ? 'active' : '') + '" data-admin-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div><div id="adminBody"><div class="card">Memuat data...</div></div>');
  }

  function loadAdminTab() {
    var box = $('adminBody'); if (!box) return;
    var tab = STATE.adminTab;
    if (tab === 'layanan') {
      api('layanan.list').then(function (rows) {
        box.innerHTML = '<div class="table-wrap"><table><thead><tr><th>Kode</th><th>Nama Layanan</th><th>Kategori</th><th>SLA</th><th>Aset</th><th>Status</th></tr></thead><tbody>' +
          rows.map(function (l) {
            return '<tr><td class="mono" style="font-weight:700">' + esc(l.kode_layanan) + '</td><td><b>' + esc(l.nama_layanan) + '</b></td><td>' + esc(l.kategori) + '</td><td>' + esc(l.estimasi_sla_jam) + ' Jam</td>' +
              '<td><span class="badge ' + (l.de_template_id ? 'b-ok' : 'b-muted') + '">Template DE</span></td><td>' + badge(l.status_aktif || 'AKTIF') + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      });
    } else if (tab === 'template') {
      api('de.template.list').then(function (tpls) {
        box.innerHTML = '<div class="card" style="margin-bottom:16px"><h3 style="margin-bottom:6px">Pindai Template Baru (Google Docs / Sheets / Slides)</h3>' +
          '<p style="font-size:13px;color:var(--text-2);margin-bottom:12px">Tempel URL template di folder <code>05_Template_DE</code> untuk memindai placeholder <code>{{...}}</code> secara otomatis.</p>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><input class="input" id="tplUrlIn" style="flex:1;min-width:220px" placeholder="https://docs.google.com/document/d/...">' +
          '<button class="btn btn-primary" id="btnPindaiTpl">' + ic('sparkles', 'ic-sm') + ' Pindai Placeholder</button></div></div>' +
          '<div class="table-wrap"><table><thead><tr><th>ID / Kode</th><th>Nama Template</th><th>Engine</th><th>Versi</th><th>Slot TTD</th><th>Keluaran</th></tr></thead><tbody>' +
          tpls.map(function (t) {
            return '<tr><td class="mono" style="font-weight:700">' + esc(t.id) + '</td><td><b>' + esc(t.nama) + '</b></td><td><span class="badge b-primary">' + esc(t.engine) + '</span></td><td>v' + esc(t.versi) + '</td><td>' + (t.slotTtd || []).length + ' Slot</td><td>' + esc((t.keluaran || ['pdf']).join(', ').toUpperCase()) + '</td></tr>';
          }).join('') + '</tbody></table></div>';
        $('btnPindaiTpl').onclick = function () {
          if (IS_DEMO) return toast('Pindai URL aktif setelah terhubung ke backend Google Apps Script live.', 'info');
          api('de.template.pindai', { url: $('tplUrlIn').value.trim() }).then(function (r) { toast('Berhasil pindai ' + r.jumlahPenanda + ' placeholder!', 'ok'); loadAdminTab(); }).catch(function (e) { toast(e.message, 'err'); });
        };
      });
    } else if (tab === 'pejabat') {
      Promise.all([api('de.pejabat.list'), api('admin.users.list')]).then(function (res) {
        var pjb = res[0], usr = res[1];
        box.innerHTML = '<h3 style="margin-bottom:10px">Pejabat Penanda Tangan (DE_Pejabat)</h3>' +
          '<div class="table-wrap" style="margin-bottom:20px"><table><thead><tr><th>Nama &amp; Gelar</th><th>Jabatan</th><th>Email Google</th><th>PIN 6 Digit</th><th>Status</th></tr></thead><tbody>' +
          pjb.map(function (p) { return '<tr><td><b>' + esc(p.nama + (p.gelar ? ', ' + p.gelar : '')) + '</b></td><td>' + esc(p.jabatan) + '</td><td>' + esc(p.email) + '</td><td><span class="badge ' + (p.adaPin ? 'b-ok' : 'b-warn') + '">' + (p.adaPin ? 'PIN Aktif' : 'Belum Diatur') + '</span></td><td>' + badge(p.aktif === 'YA' ? 'AKTIF' : 'REVISI', p.aktif === 'YA' ? 'Aktif' : 'Nonaktif') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
          '<h3 style="margin-bottom:10px">Akun Pengguna &amp; RBAC</h3>' +
          '<div class="table-wrap"><table><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Login Terakhir</th></tr></thead><tbody>' +
          usr.map(function (u) { return '<tr><td><b>' + esc(u.nama) + '</b></td><td>' + esc(u.email) + '</td><td><span class="badge b-gold">' + esc(u.role) + '</span></td><td style="font-size:12.5px;color:var(--text-2)">' + esc(u.last_login || '-') + '</td></tr>'; }).join('') + '</tbody></table></div>';
      });
    } else if (tab === 'notif') {
      Promise.all([api('admin.rahasia.status'), api('admin.notif.log')]).then(function (res) {
        var st = res[0], logs = res[1];
        box.innerHTML = '<div class="card" style="margin-bottom:16px"><h3>Status Rahasia Integrasi (Script Properties)</h3>' +
          '<p style="font-size:12.5px;color:var(--text-2);margin:4px 0 12px">Seluruh token disimpan aman di Script Properties (tidak pernah di frontend atau Google Sheets).</p>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap">' + Object.keys(st).map(function (k) {
            return '<span class="badge ' + (st[k].ada ? 'b-ok' : 'b-muted') + '">' + esc(k) + ': ' + (st[k].ada ? esc(st[k].tersamar) : 'Belum diisi') + '</span>';
          }).join('') + '</div></div>' +
          '<div class="table-wrap"><table><thead><tr><th>Waktu</th><th>Tiket</th><th>Kanal</th><th>Tujuan</th><th>Status</th></tr></thead><tbody>' +
          logs.map(function (n) { return '<tr><td style="font-size:12px">' + esc(n.waktu) + '</td><td class="mono">' + esc(n.no_tiket) + '</td><td><b>' + esc(n.kanal) + '</b></td><td>' + esc(n.tujuan) + '</td><td>' + badge(n.status_kirim) + '</td></tr>'; }).join('') + '</tbody></table></div>';
      });
    } else {
      api('admin.audit.list').then(function (logs) {
        box.innerHTML = '<div class="table-wrap"><table><thead><tr><th>Waktu</th><th>Tiket</th><th>Transisi</th><th>Aktor</th><th>Catatan</th></tr></thead><tbody>' +
          logs.map(function (l) { return '<tr><td style="font-size:12px">' + esc(l.waktu) + '</td><td class="mono">' + esc(l.no_tiket) + '</td><td>' + badge(l.status_baru) + '</td><td><b>' + esc(l.actor_nama) + '</b><div style="font-size:11px;color:var(--text-2)">' + esc(l.actor_role) + '</div></td><td style="font-size:12.5px">' + esc(l.catatan) + '</td></tr>'; }).join('') + '</tbody></table></div>';
      });
    }
  }

  function closeModal() { $('modalRoot').innerHTML = ''; }
  function refreshBoot() {
    if (!STATE.user) return;
    api('auth.boot').then(function (b) { STATE.bootBadge = b.badge || STATE.bootBadge; }).catch(function () {});
  }

  // ─── Render Utama & Event Delegation ──────────────────────────────────────
  function render() {
    var app = $('app');
    var r = STATE.route;
    if (r === 'home') app.innerHTML = viewHome();
    else if (r === 'detail') app.innerHTML = viewDetail(STATE.param);
    else if (r === 'ajukan') app.innerHTML = viewAjukan(STATE.param);
    else if (r === 'lacak') { app.innerHTML = viewLacak(STATE.param); runLacak(STATE.param || 'GS-2026-0042'); }
    else if (r === 'verifikasi') { app.innerHTML = viewVerifikasi(STATE.param); runVerif(STATE.param || 'GSKR2026A8F91C4B7E2D'); }
    else if (r === 'login') app.innerHTML = viewLogin();
    else if (r === 'dashboard') { app.innerHTML = viewDashboard(); api('dash.kpi').then(renderDashData).catch(function (e) { toast(e.message, 'err'); }); }
    else if (r === 'loket') { app.innerHTML = viewLoket(); api('permohonan.list', { status: STATE.loketTab, q: STATE.loketQ }).then(renderLoketTable).catch(function (e) { toast(e.message, 'err'); }); }
    else if (r === 'doc-engine') { app.innerHTML = viewDocEngine(STATE.param); Promise.all([api('permohonan.list', {}), api('de.template.list'), api('de.pejabat.list')]).then(function (x) { renderDocEngine(x[0], x[1], x[2]); }); }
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
    var mBtn = $('btnMenuMob');
    if (mBtn) mBtn.onclick = function () { $('pubLinks').classList.toggle('open'); };
    var sBtn = $('btnSideToggle');
    if (sBtn) sBtn.onclick = function () { $('sidebar').classList.toggle('open'); };
    var lo = $('btnLogout');
    if (lo) lo.onclick = function () { logout(false); };
    var inst = $('btnInstallPwa');
    if (inst && STATE.installPrompt) {
      inst.classList.remove('hidden');
      inst.onclick = function () { STATE.installPrompt.prompt(); STATE.installPrompt = null; inst.classList.add('hidden'); };
    }
    var ht = $('heroTrackForm');
    if (ht) ht.onsubmit = function (e) { e.preventDefault(); nav('lacak', $('heroTrackInput').value.trim() || 'GS-2026-0042'); };
    var ss = $('svcSearch');
    if (ss) ss.oninput = function () { STATE.searchSvc = this.value; render(); var el = $('svcSearch'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } };
    var rs = $('btnResetSvc');
    if (rs) rs.onclick = function () { STATE.searchSvc = ''; STATE.katFilter = 'Semua'; render(); };
    var uf = $('btnUnduhForm');
    if (uf) uf.onclick = function () { toast('Formulir persyaratan diunduh (tautkan file_id_formulir Drive di Panel Admin untuk file PDF live).', 'info'); };
    var ib = $('inputBerkas');
    if (ib) ib.onchange = function () { $('fileCountInfo').textContent = ib.files.length + ' berkas siap diunggah.'; };
    var fa = $('formAjukan');
    if (fa) fa.onsubmit = function (e) {
      e.preventDefault();
      var fd = new FormData(fa);
      var btn = $('btnSubmitAjukan'); btn.disabled = true; btn.textContent = 'Mengirim...';
      api('publik.ajukan', {
        id_layanan: fa.dataset.id, nik: fd.get('nik'), nama_pemohon: fd.get('nama_pemohon'),
        no_wa: fd.get('no_wa'), email: fd.get('email'), alamat_desa: fd.get('alamat_desa'),
        catatan_pemohon: fd.get('catatan_pemohon'), berkas: []
      }).then(function (res) {
        toast('Permohonan terkirim! Nomor Tiket: ' + res.no_tiket, 'ok');
        nav('lacak', res.no_tiket);
      }).catch(function (err) { btn.disabled = false; btn.textContent = 'Kirim Permohonan'; toast(err.message, 'err'); });
    };
    var fl = $('formLacak');
    if (fl) fl.onsubmit = function (e) { e.preventDefault(); runLacak($('inputTiketLacak').value.trim()); };
    var fv = $('formVerif');
    if (fv) fv.onsubmit = function (e) { e.preventDefault(); runVerif($('inputKodeVerif').value.trim()); };
    var lg = $('formLogin');
    if (lg) lg.onsubmit = function (e) {
      e.preventDefault();
      var email = IS_DEMO ? $('demoRoleEmail').value : $('loginEmail').value.trim();
      var pass = IS_DEMO ? 'demo' : $('loginPass').value;
      api('auth.login', { email: email, password: pass }).then(function (res) {
        STATE.token = res.token; STATE.user = res.me;
        try { sessionStorage.setItem('gs_token', res.token); sessionStorage.setItem('gs_user', JSON.stringify(res.me)); } catch (err) {}
        toast('Selamat datang, ' + res.me.nama + '!', 'ok');
        refreshBoot();
        nav(res.me.role === 'PETUGAS_LOKET' ? 'loket' : 'dashboard');
      }).catch(function (err) { toast(err.message, 'err'); });
    };
    var ls = $('loketSearch');
    if (ls) ls.oninput = function () { STATE.loketQ = this.value; api('permohonan.list', { status: STATE.loketTab, q: STATE.loketQ }).then(renderLoketTable); };
    var su = $('btnSimUnduh');
    if (su) su.onclick = function () { toast('Membuka berkas PDF resmi terbit...', 'ok'); };
  }

  document.addEventListener('click', function (e) {
    var navEl = e.target.closest('[data-nav]');
    if (navEl) { e.preventDefault(); nav(navEl.dataset.nav, navEl.dataset.param || null); return; }
    var scEl = e.target.closest('[data-scroll]');
    if (scEl) {
      e.preventDefault();
      if (STATE.route !== 'home') { nav('home'); setTimeout(function () { var t = $(scEl.dataset.scroll); if (t) t.scrollIntoView({ behavior: 'smooth' }); }, 80); }
      else { var t = $(scEl.dataset.scroll); if (t) t.scrollIntoView({ behavior: 'smooth' }); }
      return;
    }
    var catEl = e.target.closest('[data-cat]');
    if (catEl) { STATE.katFilter = catEl.dataset.cat; render(); return; }
    var qt = e.target.closest('[data-quick-tiket]');
    if (qt) { $('inputTiketLacak').value = qt.dataset.quickTiket; runLacak(qt.dataset.quickTiket); return; }
    var lt = e.target.closest('[data-ltab]');
    if (lt) { STATE.loketTab = lt.dataset.ltab; render(); return; }
    var pr = e.target.closest('[data-periksa]');
    if (pr) { openDrawerPeriksa(pr.dataset.periksa); return; }
    var bs = e.target.closest('[data-buat-surat]');
    if (bs) { STATE.deTiketId = bs.dataset.buatSurat; nav('doc-engine', bs.dataset.buatSurat); return; }
    var sg = e.target.closest('[data-sign-dok]');
    if (sg) { openPinModal(sg.dataset.signDok, sg.dataset.signSlot); return; }
    var at = e.target.closest('[data-admin-tab]');
    if (at) { STATE.adminTab = at.dataset.adminTab; nav('admin'); return; }
  });

  // Boot awal aplikasi
  parseHash();
  if (IS_DEMO) render();
  else {
    api('publik.katalog').then(function (data) { STATE.katalog = data; render(); })
      .catch(function (err) { toast('Gagal memuat katalog GAS: ' + err.message, 'err'); render(); });
  }
})();
