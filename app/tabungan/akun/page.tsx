'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePengguna, keluar } from '@/lib/sesi'
import { supabase } from '@/lib/supabase'
import { rekeningSaya } from '@/lib/bank'
import { hpTampil, tanggalJam } from '@/lib/format'
import {
  passkeyDidukung, daftarPasskey, aktifkanPasskey, hapusPasskey,
  MAKS_PASSKEY, type Passkey,
} from '@/lib/passkey'
import { Ikon } from '@/components/ikon'
import { NavNasabah } from '@/components/nav-nasabah'

export default function Akun() {
  const { pengguna, galat } = usePengguna()
  const [hp, setHp] = useState('')
  const [noRek, setNoRek] = useState('')
  const [didukung, setDidukung] = useState(false)
  const [kunci, setKunci] = useState<Passkey[] | null>(null)
  const [sibuk, setSibuk] = useState(false)
  const [yakinHapus, setYakinHapus] = useState<string | null>(null)
  const [pesan, setPesan] = useState('')
  const [info, setInfo] = useState('')

  async function muatKunci() {
    try {
      setKunci(await daftarPasskey())
    } catch (e) {
      setKunci([])
      setPesan((e as Error).message)
    }
  }

  useEffect(() => {
    if (!pengguna) return
    const wargaId = pengguna.warga_id

    supabase.auth.getUser().then(({ data }) => {
      // email login = 62xxxx@bankdawis.invalid → ambil nomornya
      const email = data.user?.email ?? ''
      setHp(hpTampil(email.split('@')[0]))
    })
    if (wargaId) {
      rekeningSaya(wargaId).then((r) => setNoRek(r?.no_rekening ?? 'Belum ada'))
    } else {
      setNoRek('Belum ada')
    }
    passkeyDidukung().then(setDidukung)
    muatKunci()
  }, [pengguna])

  async function aktifkan() {
    setPesan('')
    setInfo('')
    setSibuk(true)
    try {
      await aktifkanPasskey()
      setInfo('Login sidik jari aktif di HP ini.')
      await muatKunci()
    } catch (e) {
      setPesan((e as Error).message)
    } finally {
      setSibuk(false)
    }
  }

  async function hapus(id: string) {
    // ketukan pertama: minta yakin; ketukan kedua: hapus
    if (yakinHapus !== id) {
      setYakinHapus(id)
      return
    }
    setPesan('')
    setInfo('')
    setSibuk(true)
    try {
      await hapusPasskey(id)
      setYakinHapus(null)
      setInfo('HP dihapus dari login sidik jari.')
      await muatKunci()
    } catch (e) {
      setPesan((e as Error).message)
    } finally {
      setSibuk(false)
    }
  }

  if (galat) return <main className="layar"><div className="kartu" style={{ marginTop: 40 }}>{galat}</div></main>

  const teller = pengguna?.peran.includes('teller')
  const modeKerja = teller ? '/teller' : pengguna?.peran.includes('pengawas') ? '/pengawas' : null
  const penuh = (kunci?.length ?? 0) >= MAKS_PASSKEY

  return (
    <main className="layar nasabah">
      <div className="atas">
        <h1 style={{ paddingLeft: 8 }}>Akun</h1>
      </div>

      <div className="kartu" style={{ marginTop: 16 }}>
        <p className="redup kecil">Nama</p>
        <p className="tebal" style={{ marginBottom: 12 }}>{pengguna?.nama ?? '…'}</p>
        <p className="redup kecil">Nomor HP untuk login</p>
        <p className="tebal" style={{ marginBottom: 12 }}>{hp || '…'}</p>
        <p className="redup kecil">No. rekening</p>
        <p className="tebal">{noRek || '…'}</p>
      </div>

      {/* ---------- LOGIN SIDIK JARI ---------- */}
      <div className="judul-bagian">
        <span>Login sidik jari</span>
        <span className="redup kecil">{kunci?.length ?? 0} / {MAKS_PASSKEY} HP</span>
      </div>

      {info && <div className="spanduk info" style={{ marginTop: 0, marginBottom: 12 }}><Ikon nama="cek" ukuran={18} />{info}</div>}
      {pesan && <p className="galat" style={{ margin: '0 20px 12px' }}>{pesan}</p>}

      <div className="daftar">
        {kunci === null && <p className="redup" style={{ padding: '14px 0' }}>Memuat…</p>}
        {kunci?.length === 0 && <p className="redup" style={{ padding: '14px 0' }}>Belum ada HP terdaftar.</p>}
        {kunci?.map((k) => (
          <div key={k.id} className="baris">
            <span className="ikon-mutasi" style={{ background: '#E3F4F9', color: 'var(--utama)' }}>
              <Ikon nama="sidikJari" ukuran={20} />
            </span>
            <span className="isi">
              <span className="nama">{k.friendly_name || 'HP terdaftar'}</span>
              <span className="redup kecil">
                {k.last_used_at ? `Terakhir dipakai ${tanggalJam(k.last_used_at)}` : 'Belum pernah dipakai'}
              </span>
            </span>
            <button
              className="tombol-kecil"
              onClick={() => hapus(k.id)}
              disabled={sibuk}
              style={{ background: 'var(--merah-muda)', color: 'var(--merah)' }}
            >
              {yakinHapus === k.id ? 'Yakin hapus?' : 'Hapus'}
            </button>
          </div>
        ))}
      </div>

      <div style={{ padding: '12px 20px 0' }}>
        {!didukung ? (
          <p className="redup kecil" style={{ lineHeight: 1.6 }}>
            HP ini belum mendukung login sidik jari (atau belum memasang kunci layar). Tetap bisa masuk pakai PIN.
          </p>
        ) : penuh ? (
          <p className="redup kecil" style={{ lineHeight: 1.6 }}>
            Sudah {MAKS_PASSKEY} HP terdaftar. Hapus salah satu kalau ingin mendaftarkan HP lain.
          </p>
        ) : (
          <button className="tombol garis" onClick={aktifkan} disabled={sibuk || kunci === null}>
            <Ikon nama="sidikJari" ukuran={20} />
            {sibuk ? 'Memproses…' : 'Aktifkan di HP ini'}
          </button>
        )}
        <p className="redup kecil" style={{ marginTop: 10, lineHeight: 1.6 }}>
          Sidik jari siapa pun yang terdaftar di HP ini bisa membuka akun Ibu. Jangan aktifkan kalau HP dipakai bersama.
        </p>
      </div>

      {/* ---------- MENU LAIN ---------- */}
      <div className="daftar" style={{ marginTop: 20 }}>
        <Link href="/ganti-pin" className="baris">
          <span className="ikon-mutasi" style={{ background: '#E3F4F9', color: 'var(--utama)' }}><Ikon nama="gembok" ukuran={20} /></span>
          <span className="isi"><span className="nama">Ganti PIN</span></span>
        </Link>
        {modeKerja && (
          <Link href={modeKerja} className="baris">
            <span className="ikon-mutasi" style={{ background: '#E3F4F9', color: 'var(--utama)' }}><Ikon nama="tukar" ukuran={20} /></span>
            <span className="isi"><span className="nama">Kembali ke mode {teller ? 'teller' : 'pengawas'}</span></span>
          </Link>
        )}
        <button className="baris" onClick={keluar}>
          <span className="ikon-mutasi keluar"><Ikon nama="logout" ukuran={20} /></span>
          <span className="isi"><span className="nama teks-merah">Keluar</span></span>
        </button>
      </div>

      <p className="redup kecil" style={{ textAlign: 'center', margin: '24px 20px' }}>
        Bank Dawis · Tabungan anggota Dasa Wisma
      </p>

      <NavNasabah />
    </main>
  )
}