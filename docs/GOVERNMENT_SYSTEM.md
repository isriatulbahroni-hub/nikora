# Pemerintahan Virtual

**Status:** aspirasi sistem permainan. Tidak ditemukan simulasi pemerintahan global dalam repository.

## Pisahkan dari dunia nyata

Role `admin`, `moderator`, `MC`, pemilik/editor proyek dunia, atau staff yang ada adalah role teknis/penyelenggara konten. Role tersebut bukan presiden, menteri, gubernur, pegawai negeri atau pejabat resmi. Sistem dalam game kelak harus selalu disebut **pemerintahan virtual NIKORA** dan tidak boleh mengklaim mandat/kewenangan pemerintah nyata.

## Target domain (belum dibangun)

- Konstitusi/aturan game dan ruang lingkup yurisdiksi virtual.
- Pemilu dengan identitas pemilih yang sah di dalam game, syarat kandidat, masa jabatan, proses audit, sengketa, dan mekanisme pemberhentian.
- Partai, parlemen, kabinet dan jabatan wilayah yang memengaruhi kebijakan simulasi saja.
- Anggaran game, proposal kebijakan, voting, konflik kepentingan, transparansi dan audit.
- Pemerintahan regional yang konsisten dengan satu dunia logis; pembagian region game bukan negara berdaulat baru.

## Model konseptual

```text
VirtualJurisdiction(id, parent_id, region_id, rules_version)
Office(id, jurisdiction_id, title, eligibility_rule, term_length)
Election(id, office_id, opens_at, closes_at, rules_version, status)
Candidate(election_id, character_id, consent_at)
Ballot(election_id, voter_id, encrypted_choice, cast_at)
Policy(id, jurisdiction_id, author_id, status, effective_at)
AuditEvent(id, actor_id, action, object_id, timestamp, reason)
```

Contoh ini hanya membantu diskusi; tidak ada tabel/API tersebut di repository. Desain final memerlukan threat model terhadap multi-akun, pemaksaan suara, manipulasi identitas, pembelian suara, konflik kepentingan, auditabilitas dan privasi ballot.

## Persyaratan sebelum implementasi

1. Setujui aturan virtual yang dapat dipahami, dapat diaudit dan dapat diajukan banding.
2. Pisahkan akun/game role dari klaim identitas politik dunia nyata.
3. Simpan suara dengan kerahasiaan yang sesuai, cegah suara ganda dan publikasikan hasil yang dapat diverifikasi.
4. Pastikan hak moderator/pemilik platform tidak dapat menyamar sebagai hasil pemilu.
5. Tetapkan batas konten politik, usia, moderasi, keselamatan dan peraturan hukum lintas negara.

Fitur ini berada setelah identitas, persistence, moderasi dan kebijakan wilayah pada [roadmap](./IMPLEMENTATION_ROADMAP.md). Tidak ada perubahan implementasi dalam audit ini.
