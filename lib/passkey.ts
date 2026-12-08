import { supabase } from './supabase'

export const MAKS_PASSKEY = 2

export type Passkey = {
  id: string
  friendly_name: string | null
  created_at: string
  last_used_at: string | null
}

type GalatAuth = { code?: string; message?: string; name?: string } | null | undefined

// Terjemahkan galat passkey ke bahasa yang dimengerti ibu-ibu
function pesanGalat(e: GalatAuth): string {
  const teks = `${e?.name ?? ''} ${e?.message ?? ''}`
  if (/NotAllowed|cancel|abort/i.test(teks)) {
    return 'Dibatalkan atau waktu habis. Silakan coba lagi.'
  }
  switch (e?.code) {
    case 'passkey_disabled':
      return 'Login sidik jari sedang dimatikan oleh pengelola. Pakai PIN.'
    case 'too_many_passkeys':
      return `Maksimal ${MAKS_PASSKEY} HP. Hapus salah satu dulu.`
    case 'webauthn_credential_exists':
      return 'HP ini sudah terdaftar.'
    case 'webauthn_credential_not_found':
      return 'Sidik jari di HP ini belum terdaftar untuk Bank Dawis. Masuk pakai PIN dulu, lalu aktifkan di menu Akun.'
    case 'webauthn_challenge_not_found':
    case 'webauthn_challenge_expired':
      return 'Waktu habis. Silakan coba lagi.'
    case 'webauthn_verification_failed':
      return 'Sidik jari tidak bisa diverifikasi. Coba lagi atau pakai PIN.'
    case 'user_banned':
      return 'Akun ini diblokir. Hubungi teller.'
  }
  return 'Gagal: ' + (e?.message ?? 'tidak diketahui')
}

// HP ini punya sensor sidik jari / kunci layar yang bisa dipakai passkey?
export async function passkeyDidukung(): Promise<boolean> {
  try {
    if (typeof window === 'undefined' || !window.PublicKeyCredential) return false
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}

function namaPerangkat(): string {
  const ua = navigator.userAgent
  const jenis = /iPhone|iPad/i.test(ua) ? 'iPhone' : /Android/i.test(ua) ? 'HP Android' : 'Perangkat'
  const tgl = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date())
  return `${jenis} · didaftarkan ${tgl}`
}

export async function daftarPasskey(): Promise<Passkey[]> {
  try {
    const { data, error } = await supabase.auth.passkey.list()
    if (error) throw error
    const isi = data as unknown
    const daftar = Array.isArray(isi) ? isi : ((isi as { passkeys?: unknown[] } | null)?.passkeys ?? [])
    return daftar as Passkey[]
  } catch (e) {
    throw new Error(pesanGalat(e as GalatAuth))
  }
}

export async function aktifkanPasskey(): Promise<void> {
  const ada = await daftarPasskey()
  if (ada.length >= MAKS_PASSKEY) {
    throw new Error(`Maksimal ${MAKS_PASSKEY} HP. Hapus salah satu dulu.`)
  }

  let idBaru: string | undefined
  try {
    const { data, error } = await supabase.auth.registerPasskey()
    if (error) throw error
    idBaru = (data as { id?: string } | null)?.id
  } catch (e) {
    throw new Error(pesanGalat(e as GalatAuth))
  }

  // beri nama yang mudah dikenali; kalau gagal, tidak masalah
  if (idBaru) {
    try {
      await supabase.auth.passkey.update({ passkeyId: idBaru, friendlyName: namaPerangkat() })
    } catch {
      /* abaikan */
    }
  }
}

export async function hapusPasskey(passkeyId: string): Promise<void> {
  try {
    const { error } = await supabase.auth.passkey.delete({ passkeyId })
    if (error) throw error
  } catch (e) {
    throw new Error(pesanGalat(e as GalatAuth))
  }
}

export async function masukDenganPasskey(): Promise<void> {
  try {
    const { error } = await supabase.auth.signInWithPasskey()
    if (error) throw error
  } catch (e) {
    throw new Error(pesanGalat(e as GalatAuth))
  }
}