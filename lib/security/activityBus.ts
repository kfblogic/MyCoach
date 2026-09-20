// lib/security/activityBus.ts
// Jembatan tanpa dependensi antara AppLockGate (pemilik timer idle) dan komponen yang sentuhannya
// tidak sampai ke View akar, mis. <Modal> (window native terpisah). Modul ini sengaja tidak
// mengimpor apa pun supaya tidak membuat siklus impor.
let handler: (() => void) | null = null;

export const setActivityHandler = (fn: (() => void) | null) => {
  handler = fn;
};

/** Panggil dari sentuhan user di area di luar View akar AppLockGate. */
export const touchActivity = () => handler?.();
