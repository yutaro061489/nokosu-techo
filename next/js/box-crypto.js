// 安心ボックスの鍵：合言葉から鍵を作り（PBKDF2）、中身を AES-GCM で暗号化する。
// 画面を使わない部品にしておく（本人の安心ボックスと、預かったファイルを開く画面の両方で使う。テストでも使う）。

export const ITERATIONS = 200000;

const enc = new TextEncoder();
const dec = new TextDecoder();

export function b64(buf) { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
export function unb64(str) { const s = atob(str); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }

export function newSalt() { return crypto.getRandomValues(new Uint8Array(16)); }

export async function deriveKey(pass, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** 中身を暗号化して、保存する形（salt は呼ぶ側が持つ base64）にする */
export async function encryptItems(items, key, salt) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(items)));
  return { v: 1, salt, iv: b64(iv), ct: b64(ct) };
}

/** 合言葉で開く。違えば null。開けたら鍵と中身を返す */
export async function openBox(box, pass) {
  const key = await deriveKey(pass, unb64(box.salt));
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct));
    const items = JSON.parse(dec.decode(pt));
    return { key, items: Array.isArray(items) ? items : [] };
  } catch {
    return null;
  }
}
