/**
 * Data Contoh Mode Pratinjau Lokal (digunakan HANYA saat GAS_URL di js/config.js kosong).
 * Tidak memuat kata sandi asli, token, atau rahasia apa pun.
 */
window.DEMO_SEED = {
  institusi: {
    nama: 'Kecamatan Sukaresmi',
    kab: 'Kabupaten Garut',
    alamat: 'Jl. Raya Sukaresmi No. 45, Kab. Garut, Jawa Barat',
    jam: 'Senin–Jumat, 08.00–15.30 WIB'
  },
  layanan: [
    { id_layanan: 'LYN-01', kode_layanan: 'SKTM', icon: 'heart', nama_layanan: 'Surat Keterangan Tidak Mampu (SKTM)', kategori: 'Sosial & Kesejahteraan', deskripsi_singkat: 'Pengajuan rekomendasi SKTM untuk keperluan pendidikan, kesehatan, dan bantuan sosial.', estimasi_sla_jam: 24, de_template_id: 'TPL-SKTM', ada_template_de: true, link_video_edukasi: 'https://www.youtube.com/embed/dQw4w9WgXcQ' },
    { id_layanan: 'LYN-02', kode_layanan: 'IUMK', icon: 'store', nama_layanan: 'Rekomendasi Izin Usaha (IUMK)', kategori: 'Perizinan & Usaha', deskripsi_singkat: 'Penerbitan rekomendasi izin usaha mikro dan kecil bagi pelaku UMKM di Kecamatan Sukaresmi.', estimasi_sla_jam: 24, de_template_id: 'TPL-IUMK', ada_template_de: true, link_video_edukasi: '' },
    { id_layanan: 'LYN-03', kode_layanan: 'KTPKK', icon: 'idCard', nama_layanan: 'Pelayanan KTP dan KK', kategori: 'Kependudukan', deskripsi_singkat: 'Surat pengantar resmi kecamatan untuk perekaman KTP-el baru, perubahan data, kehilangan, cetak ulang, atau pembaruan KK.', estimasi_sla_jam: 24, de_template_id: 'TPL-KTP', ada_template_de: true, link_video_edukasi: '', sub_layanan: [
      { id: 'SUB-KTP', nama: 'KTP', kode: 'KTP', estimasi_sla_jam: 24, status_aktif: 'AKTIF', sub_layanan: [
        { id: 'SUB-KTP-BARU', nama: 'KTP Baru', kode: 'KTP-BR', estimasi_sla_jam: 24, status_aktif: 'AKTIF', sub_layanan: [] },
        { id: 'SUB-KTP-PERB', nama: 'KTP Perbaikan', kode: 'KTP-PB', estimasi_sla_jam: 24, status_aktif: 'AKTIF', sub_layanan: [] },
        { id: 'SUB-KTP-HLG', nama: 'KTP Hilang', kode: 'KTP-HL', estimasi_sla_jam: 24, status_aktif: 'AKTIF', sub_layanan: [] },
        { id: 'SUB-KTP-CTK', nama: 'Cetak KTP', kode: 'KTP-CT', estimasi_sla_jam: 4, status_aktif: 'AKTIF', sub_layanan: [] }
      ]},
      { id: 'SUB-KK', nama: 'KK', kode: 'KK', estimasi_sla_jam: 24, status_aktif: 'AKTIF', sub_layanan: [] }
    ]},
    { id_layanan: 'LYN-04', kode_layanan: 'PINDAH', icon: 'trend', nama_layanan: 'Surat Keterangan Pindah Datang', kategori: 'Kependudukan', deskripsi_singkat: 'Rekomendasi perpindahan penduduk antar-kecamatan atau antar-kabupaten sesuai syarat Disdukcapil.', estimasi_sla_jam: 48, de_template_id: 'TPL-PNDH', ada_template_de: true, link_video_edukasi: '' },
    { id_layanan: 'LYN-05', kode_layanan: 'DOMUS', icon: 'building', nama_layanan: 'Surat Keterangan Domisili Usaha', kategori: 'Perizinan & Usaha', deskripsi_singkat: 'Pengesahan domisili tempat usaha atau lembaga berbadan hukum di wilayah Kecamatan Sukaresmi.', estimasi_sla_jam: 24, de_template_id: 'TPL-DOM', ada_template_de: true, link_video_edukasi: '' },
    { id_layanan: 'LYN-06', kode_layanan: 'LEGAL', icon: 'shieldCheck', nama_layanan: 'Legalisasi Dokumen & Surat', kategori: 'Umum & Hukum', deskripsi_singkat: 'Pengesahan fotokopi dokumen kependudukan dan surat keterangan tingkat desa/kecamatan.', estimasi_sla_jam: 4, de_template_id: 'TPL-LEG', ada_template_de: true, link_video_edukasi: '' },
    { id_layanan: 'LYN-07', kode_layanan: 'NIKAH', icon: 'heart', nama_layanan: 'Rekomendasi Nikah & Dispensasi', kategori: 'Kependudukan', deskripsi_singkat: 'Penerbitan surat rekomendasi nikah dan dispensasi waktu pencatatan untuk diteruskan ke KUA.', estimasi_sla_jam: 24, de_template_id: 'TPL-NKH', ada_template_de: true, link_video_edukasi: '' },
    { id_layanan: 'LYN-08', kode_layanan: 'WARIS', icon: 'scale', nama_layanan: 'Surat Keterangan Ahli Waris', kategori: 'Umum & Hukum', deskripsi_singkat: 'Pengesahan pernyataan ahli waris berjenjang dari desa untuk keperluan perbankan atau pertanahan.', estimasi_sla_jam: 72, de_template_id: 'TPL-WRS', ada_template_de: true, link_video_edukasi: '' },
    { id_layanan: 'LYN-09', kode_layanan: 'BANSOS', icon: 'cap', nama_layanan: 'Rekomendasi Bantuan & Beasiswa', kategori: 'Sosial & Kesejahteraan', deskripsi_singkat: 'Surat pengantar verifikasi DTKS, KIP Kuliah, atau pengajuan bantuan sosial tingkat kabupaten.', estimasi_sla_jam: 24, de_template_id: 'TPL-BNS', ada_template_de: true, link_video_edukasi: '' },
    { id_layanan: 'LYN-10', kode_layanan: 'SKCK', icon: 'shieldCheck', nama_layanan: 'Surat Pengantar SKCK', kategori: 'Umum & Hukum', deskripsi_singkat: 'Pengesahan pengantar SKCK dari desa untuk penerbitan di Polsek atau Polres Garut.', estimasi_sla_jam: 4, de_template_id: 'TPL-SKCK', ada_template_de: true, link_video_edukasi: '' },
    { id_layanan: 'LYN-11', kode_layanan: 'RAMAI', icon: 'calendar', nama_layanan: 'Rekomendasi Izin Keramaian', kategori: 'Perizinan & Usaha', deskripsi_singkat: 'Rekomendasi penyelenggaraan kegiatan masyarakat, hajatan, atau turnamen tingkat kecamatan.', estimasi_sla_jam: 48, de_template_id: 'TPL-RMI', ada_template_de: true, link_video_edukasi: '' },
    { id_layanan: 'LYN-12', kode_layanan: 'SKU', icon: 'fileText', nama_layanan: 'Surat Keterangan Usaha (SKU)', kategori: 'Perizinan & Usaha', deskripsi_singkat: 'Legalisasi keterangan usaha warga untuk pengajuan pembiayaan KUR atau kemitraan usaha.', estimasi_sla_jam: 24, de_template_id: 'TPL-SKU', ada_template_de: true, link_video_edukasi: '' }
  ].map(function (l) {
    l.persyaratan = [
      { nama: 'Surat Pengantar RT/RW & Kepala Desa', wajib: true },
      { nama: 'Scan / Foto e-KTP Pemohon', wajib: true },
      { nama: 'Scan / Foto Kartu Keluarga (KK)', wajib: true },
      { nama: 'Formulir Permohonan Resmi (unduh di samping)', wajib: false }
    ];
    l.roadmap = [
      { urutan: 1, judul_tahap: 'Unduh Form & Siapkan Berkas', deskripsi_tahap: 'Pelajari video edukasi, panduan PDF, lalu unduh formulir.', estimasi_durasi: '10 Menit', penanggung_jawab: 'Warga' },
      { urutan: 2, judul_tahap: 'Ajukan Permohonan Online', deskripsi_tahap: 'Isi identitas, nomor WA/Email aktif, dan unggah berkas.', estimasi_durasi: '5 Menit', penanggung_jawab: 'Warga' },
      { urutan: 3, judul_tahap: 'Verifikasi & Approve Loket', deskripsi_tahap: 'Petugas loket memeriksa kelengkapan dan menyetujui layanan.', estimasi_durasi: '2–4 Jam', penanggung_jawab: 'Petugas Loket' },
      { urutan: 4, judul_tahap: 'Pembuatan Surat Otomatis', deskripsi_tahap: 'Mesin gas-doc-engine mengisi template dari database pemohon.', estimasi_durasi: '15 Menit', penanggung_jawab: 'Operator DE' },
      { urutan: 5, judul_tahap: 'TTD Penanggung Jawab / Pejabat', deskripsi_tahap: 'Tanda tangan elektronik (Google + PIN 6 digit) & QR eTTD.', estimasi_durasi: '2–6 Jam', penanggung_jawab: 'Pejabat TTE' },
      { urutan: 6, judul_tahap: 'Unduh Hasil Ber-QR & Cek Hash', deskripsi_tahap: 'Notifikasi WA/Email terkirim; unduh PDF sah & cek keaslian.', estimasi_durasi: 'Instan', penanggung_jawab: 'Warga' }
    ];
    return l;
  }),
  permohonan: [
    {
      no_tiket: 'GS-2026-0044', id_layanan: 'LYN-01', kode_layanan: 'SKTM', nama_layanan: 'Surat Keterangan Tidak Mampu (SKTM)',
      nik: '3205195501950002', nama_pemohon: 'Siti Rohmah', alamat_desa: 'Desa Cintadamai RT 03/01',
      no_wa: '628122334455', email: 'siti.r@example.com', status_tahap: 'BARU',
      catatan_pemohon: 'Untuk keperluan beasiswa KIP Kuliah anak.', catatan_petugas: '',
      tgl_pengajuan: '2026-12-27 09:15', sla_jam: 24, de_dokumen_id: '', berkas: [{ nama: 'Pengantar_Desa.pdf', ukuran: 248000 }, { nama: 'KTP_Siti.jpg', ukuran: 412000 }]
    },
    {
      no_tiket: 'GS-2026-0043', id_layanan: 'LYN-02', kode_layanan: 'IUMK', nama_layanan: 'Rekomendasi Izin Usaha (IUMK)',
      nik: '3205192408940003', nama_pemohon: 'Asep Kurniawan', alamat_desa: 'Kp. Cimuncang RT 02/04, Desa Sukaresmi',
      no_wa: '6281299887766', email: 'asep.k@example.com', status_tahap: 'DISETUJUI_LOKET',
      catatan_pemohon: 'Kedai Kopi & Sembako Berkah Jaya.', catatan_petugas: 'Berkas lengkap, sudah di-Approve untuk dibuatkan surat.',
      tgl_pengajuan: '2026-12-27 08:40', sla_jam: 24, de_dokumen_id: '', berkas: [{ nama: 'Pengantar_IUMK.pdf', ukuran: 310000 }, { nama: 'KK_Asep.pdf', ukuran: 520000 }]
    },
    {
      no_tiket: 'GS-2026-0042', id_layanan: 'LYN-02', kode_layanan: 'IUMK', nama_layanan: 'Rekomendasi Izin Usaha (IUMK)',
      nik: '3205191204880007', nama_pemohon: 'Dedi Supriatna', alamat_desa: 'Desa Mekarjaya RT 01/03',
      no_wa: '6281311223344', email: 'dedi.s@example.com', status_tahap: 'SELESAI',
      catatan_pemohon: 'Pengajuan usaha bengkel motor.', catatan_petugas: 'Dokumen terbit resmi No. 042/IUMK-KEC.SKR/XII/2026.',
      tgl_pengajuan: '2026-12-26 09:12', tgl_selesai: '2026-12-27 10:15', sla_jam: 24, de_dokumen_id: 'DOK-0042',
      kode_verifikasi_qr: 'GSKR2026A8F91C4B7E2D', nomor_surat: '042/IUMK-KEC.SKR/XII/2026',
      berkas: [{ nama: 'KTP_Dedi.jpg', ukuran: 290000 }]
    },
    {
      no_tiket: 'GS-2026-0041', id_layanan: 'LYN-03', kode_layanan: 'KTPKK', nama_layanan: 'Pengantar Pembuatan KTP-el & KK',
      nik: '3205196707910005', nama_pemohon: 'Rina Marlina', alamat_desa: 'Desa Padamukti RT 05/02',
      no_wa: '6281566778899', email: 'rina.m@example.com', status_tahap: 'MENUNGGU_TTD',
      catatan_pemohon: 'Perubahan status keluarga pada KK.', catatan_petugas: 'Draf surat diajukan ke Camat Sukaresmi.',
      tgl_pengajuan: '2026-12-26 13:10', sla_jam: 24, de_dokumen_id: 'DOK-0041', berkas: [{ nama: 'KK_Lama.pdf', ukuran: 380000 }]
    },
    {
      no_tiket: 'GS-2026-0039', id_layanan: 'LYN-01', kode_layanan: 'SKTM', nama_layanan: 'Surat Keterangan Tidak Mampu (SKTM)',
      nik: '3205190903850009', nama_pemohon: 'Hendra Wijaya', alamat_desa: 'Desa Sukajaya RT 02/02',
      no_wa: '6281899001122', email: 'hendra.w@example.com', status_tahap: 'REVISI',
      catatan_pemohon: 'SKTM pengobatan RSUD Garut.', catatan_petugas: 'Foto e-KTP buram dan surat pengantar desa belum distempel.',
      tgl_pengajuan: '2026-12-25 11:05', sla_jam: 24, de_dokumen_id: '', berkas: [{ nama: 'KTP_Buram.jpg', ukuran: 120000 }]
    }
  ],
  templates: [
    {
      id: 'TPL-IUMK', kode: 'IUMK', nama: 'Surat Rekomendasi IUMK', engine: 'docs', versi: 3, aktif: 'YA',
      keluaran: ['pdf', 'docx'], qrPerPenandatangan: 'TIDAK',
      bidang: [
        { kunci: 'PERIHAL', label: 'Perihal', tipe: 'teks', wajib: true, kategori: 'baku' },
        { kunci: 'NAMA_USAHA', label: 'Nama Usaha', tipe: 'teks', wajib: true, kategori: 'kustom' },
        { kunci: 'MODAL_USAHA', label: 'Modal Usaha (Rp)', tipe: 'angka', wajib: false, kategori: 'kustom' },
        { kunci: 'ISI', label: 'Isi Surat', tipe: 'naskah', wajib: true, kategori: 'baku' }
      ],
      slotTtd: [
        { slot: 1, label: 'Camat Sukaresmi', cara: 'pilih', pejabatId: 'PJB-01', tanda: 'qr+spesimen', urutan: 1, wajibSetuju: true }
      ]
    },
    {
      id: 'TPL-KTP', kode: 'KTPKK', nama: 'Surat Pengantar KTP-el & KK', engine: 'docs', versi: 2, aktif: 'YA',
      keluaran: ['pdf'], qrPerPenandatangan: 'YA',
      bidang: [
        { kunci: 'PERIHAL', label: 'Perihal', tipe: 'teks', wajib: true, kategori: 'baku' },
        { kunci: 'KEPERLUAN', label: 'Keperluan', tipe: 'teks', wajib: true, kategori: 'kustom' },
        { kunci: 'ISI', label: 'Isi Surat', tipe: 'naskah', wajib: true, kategori: 'baku' }
      ],
      slotTtd: [
        { slot: 1, label: 'Kasi Pelayanan (Penanggung Jawab)', cara: 'pilih', pejabatId: 'PJB-02', tanda: 'qr+spesimen', urutan: 1, wajibSetuju: true },
        { slot: 2, label: 'Camat Sukaresmi', cara: 'pilih', pejabatId: 'PJB-01', tanda: 'qr+spesimen', urutan: 2, wajibSetuju: true }
      ]
    },
    {
      id: 'TPL-SKTM', kode: 'SKTM', nama: 'Surat Keterangan Tidak Mampu', engine: 'docs', versi: 1, aktif: 'YA',
      keluaran: ['pdf'], qrPerPenandatangan: 'TIDAK',
      bidang: [
        { kunci: 'PERIHAL', label: 'Perihal', tipe: 'teks', wajib: true, kategori: 'baku' },
        { kunci: 'TUJUAN', label: 'Tujuan / Instansi', tipe: 'teks', wajib: true, kategori: 'baku' },
        { kunci: 'ISI', label: 'Isi Surat', tipe: 'naskah', wajib: true, kategori: 'baku' }
      ],
      slotTtd: [
        { slot: 1, label: 'Sekmat Sukaresmi', cara: 'pilih', pejabatId: 'PJB-02', tanda: 'qr+spesimen', urutan: 1, wajibSetuju: true }
      ]
    }
  ],
  pejabat: [
    { id: 'PJB-01', nama: 'H. Hendra Setiawan', gelar: 'S.Sos', nip: '197504122000031002', jabatan: 'Camat Sukaresmi', email: 'camat@sukaresmi.garutkab.go.id', adaPin: true, adaSpesimen: true, aktif: 'YA', mulai: '2024-01-01', selesai: '' },
    { id: 'PJB-02', nama: 'Dra. Hj. Neni Suryani', gelar: 'M.Si', nip: '197908212005012004', jabatan: 'Sekretaris Kecamatan (Sekmat)', email: 'sekmat@sukaresmi.garutkab.go.id', adaPin: true, adaSpesimen: true, aktif: 'YA', mulai: '2024-06-01', selesai: '' }
  ],
  dokumen: [
    {
      id: 'DOK-0041', templateId: 'TPL-KTP', templateNama: 'Surat Pengantar KTP-el & KK', engine: 'docs',
      nomor: '', status: 'MENUNGGU_TTD',
      dataIsian: {
        NO_TIKET: 'GS-2026-0041', NIK: '3205196707910005', NAMA_PEMOHON: 'Rina Marlina',
        ALAMAT_DESA: 'Desa Padamukti RT 05/02', NAMA_LAYANAN: 'Pengantar Pembuatan KTP-el & KK',
        PERIHAL: 'Pengantar Pembaruan Kartu Keluarga', KEPERLUAN: 'Perubahan status keluarga',
        ISI: 'Berdasarkan surat pengantar dari Desa Padamukti, bersama ini kami meneruskan permohonan pembaruan KK atas nama yang bersangkutan.'
      },
      penandatangan: [
        { slot: 1, label: 'Kasi Pelayanan / Sekmat', urutan: 1, pejabatId: 'PJB-02', nama: 'Dra. Hj. Neni Suryani, M.Si', jabatan: 'Sekretaris Kecamatan (Sekmat)', status: 'MENUNGGU', metode: '', waktu: '' },
        { slot: 2, label: 'Camat Sukaresmi', urutan: 2, pejabatId: 'PJB-01', nama: 'H. Hendra Setiawan, S.Sos', jabatan: 'Camat Sukaresmi', status: 'MENUNGGU', metode: '', waktu: '' }
      ],
      kodeVerifikasi: '', hashPdf: '', dibuat: '2026-12-26 14:35', terbit: '', oleh: 'rizal.loket@sukaresmi.garutkab.go.id'
    },
    {
      id: 'DOK-0042', templateId: 'TPL-IUMK', templateNama: 'Surat Rekomendasi IUMK', engine: 'docs',
      nomor: '042/IUMK-KEC.SKR/XII/2026', status: 'TERBIT',
      dataIsian: {
        NO_TIKET: 'GS-2026-0042', NIK: '3205191204880007', NAMA_PEMOHON: 'Dedi Supriatna',
        ALAMAT_DESA: 'Desa Mekarjaya RT 01/03', NAMA_LAYANAN: 'Rekomendasi Izin Usaha (IUMK)',
        PERIHAL: 'Rekomendasi Izin Usaha Bengkel Motor'
      },
      penandatangan: [
        { slot: 1, label: 'Camat Sukaresmi', urutan: 1, pejabatId: 'PJB-01', nama: 'H. Hendra Setiawan, S.Sos', jabatan: 'Camat Sukaresmi', status: 'SETUJU', metode: 'GOOGLE+PIN', waktu: '2026-12-27 10:15' }
      ],
      kodeVerifikasi: 'GSKR2026A8F91C4B7E2D',
      hashPdf: 'a3f8c2d1904b7e65a1c9f0d234567890abcdef1234567890abcdef1234567890',
      berkas: [{ format: 'pdf', nama: 'IUMK_GS-2026-0042.pdf' }, { format: 'docx', nama: 'IUMK_GS-2026-0042.docx' }],
      dibuat: '2026-12-26 14:20', terbit: '2026-12-27 10:15', oleh: 'rizal.loket@sukaresmi.garutkab.go.id'
    }
  ],
  logs: [
    { id: 'L1', no_tiket: 'GS-2026-0042', status_lama: 'MENUNGGU_TTD', status_baru: 'SELESAI', actor_nama: 'H. Hendra Setiawan, S.Sos', actor_role: 'CAMAT', catatan: 'Dokumen terbit resmi No. 042/IUMK-KEC.SKR/XII/2026 (GOOGLE+PIN) & terlapor ke Verifikasi Pusat.', waktu: '2026-12-27 10:15' },
    { id: 'L2', no_tiket: 'GS-2026-0042', status_lama: 'PEMBUATAN_DOKUMEN', status_baru: 'MENUNGGU_TTD', actor_nama: 'Rizal Maulana', actor_role: 'PETUGAS_LOKET', catatan: 'Draf surat diajukan ke Camat Sukaresmi.', waktu: '2026-12-26 14:35' },
    { id: 'L3', no_tiket: 'GS-2026-0042', status_lama: 'DISETUJUI_LOKET', status_baru: 'PEMBUATAN_DOKUMEN', actor_nama: 'Rizal Maulana', actor_role: 'PETUGAS_LOKET', catatan: 'Prefill otomatis data pemohon via gas-doc-engine.', waktu: '2026-12-26 14:20' },
    { id: 'L4', no_tiket: 'GS-2026-0043', status_lama: 'BARU', status_baru: 'DISETUJUI_LOKET', actor_nama: 'Rizal Maulana', actor_role: 'PETUGAS_LOKET', catatan: 'Berkas lengkap, disetujui (Approve) untuk pembuatan surat.', waktu: '2026-12-27 09:05' },
    { id: 'L5', no_tiket: 'GS-2026-0042', status_lama: '', status_baru: 'BARU', actor_nama: 'Dedi Supriatna', actor_role: 'WARGA', catatan: 'Permohonan baru diterima sistem.', waktu: '2026-12-26 09:12' },
    { id: 'L6', no_tiket: 'GS-2026-0039', status_lama: 'VERIFIKASI_LOKET', status_baru: 'REVISI', actor_nama: 'Rizal Maulana', actor_role: 'PETUGAS_LOKET', catatan: 'Foto e-KTP buram dan surat pengantar desa belum distempel.', waktu: '2026-12-25 14:10' }
  ],
  notifs: [
    { id: 'N1', no_tiket: 'GS-2026-0042', event_trigger: 'SELESAI', kanal: 'WA', tujuan: '62813****3344', status_kirim: 'TERKIRIM', waktu: '2026-12-27 10:15' },
    { id: 'N2', no_tiket: 'GS-2026-0042', event_trigger: 'SELESAI', kanal: 'EMAIL', tujuan: 'de***@example.com', status_kirim: 'TERKIRIM', waktu: '2026-12-27 10:15' },
    { id: 'N3', no_tiket: 'GS-2026-0041', event_trigger: 'MENUNGGU_TTD', kanal: 'WA', tujuan: '62815****8899', status_kirim: 'TERKIRIM', waktu: '2026-12-26 14:36' },
    { id: 'N4', no_tiket: 'GS-2026-0039', event_trigger: 'REVISI', kanal: 'WA', tujuan: '62818****1122', status_kirim: 'TERKIRIM', waktu: '2026-12-25 14:11' }
  ],
  users: [
    { id: 'USR-1', nama: 'Administrator Kecamatan', nip_jabatan: 'Admin Sistem', email: 'admin@sukaresmi.garutkab.go.id', no_wa: '6281200000001', role: 'SUPER_ADMIN', aktif: 'YA', last_login: '2026-12-27 08:00' },
    { id: 'USR-2', nama: 'Rizal Maulana', nip_jabatan: 'Petugas Loket', email: 'rizal.loket@sukaresmi.garutkab.go.id', no_wa: '6281200000002', role: 'PETUGAS_LOKET', aktif: 'YA', last_login: '2026-12-27 08:12' },
    { id: 'USR-3', nama: 'Dra. Hj. Neni Suryani, M.Si', nip_jabatan: 'Sekmat Sukaresmi', email: 'sekmat@sukaresmi.garutkab.go.id', no_wa: '6281200000003', role: 'SEKMAT', aktif: 'YA', last_login: '2026-12-26 16:45' },
    { id: 'USR-4', nama: 'H. Hendra Setiawan, S.Sos', nip_jabatan: 'Camat Sukaresmi', email: 'camat@sukaresmi.garutkab.go.id', no_wa: '6281200000004', role: 'CAMAT', aktif: 'YA', last_login: '2026-12-27 07:50' }
  ]
};
