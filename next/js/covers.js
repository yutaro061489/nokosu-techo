// 目標の表紙の写真
// 種類ごとに用意した写真（出典は docs/credits.md）と、自分の写真。自分の写真はこの端末の中だけにしまう。
// 2026-12-12 にユーザーが「分野に対応した写真をこっちで用意しておく」でよいと決めた

export const COVER_PHOTOS = [
  { id: 'place-1', kind: 'place', src: 'img/covers/place-1.jpg', label: '富士山と桜' },
  { id: 'place-2', kind: 'place', src: 'img/covers/place-2.jpg', label: '海の中の鳥居' },
  { id: 'place-3', kind: 'place', src: 'img/covers/place-3.jpg', label: '海辺の町と山' },
  { id: 'person-1', kind: 'person', src: 'img/covers/person-1.jpg', label: 'ソファで話す二人' },
  { id: 'person-2', kind: 'person', src: 'img/covers/person-2.jpg', label: 'お茶を囲む仲間' },
  { id: 'person-3', kind: 'person', src: 'img/covers/person-3.jpg', label: '手紙を書く手' },
  { id: 'try-1', kind: 'try', src: 'img/covers/try-1.jpg', label: '筆で字を書く' },
  { id: 'try-2', kind: 'try', src: 'img/covers/try-2.jpg', label: 'ペンで文字を書く' },
  { id: 'try-3', kind: 'try', src: 'img/covers/try-3.jpg', label: 'ピアノを弾く' },
  { id: 'keep-1', kind: 'keep', src: 'img/covers/keep-1.jpg', label: '公園の小道' },
  { id: 'keep-2', kind: 'keep', src: 'img/covers/keep-2.jpg', label: '並木道' },
  { id: 'keep-3', kind: 'keep', src: 'img/covers/keep-3.jpg', label: '収穫した野菜' },
];

/** 自分の写真（data URL）の長さの上限。縮めてから入れるので、ふつうは 15 万字ほど */
export const OWN_PHOTO_MAX = 700000;
const OWN_PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** 保存されている表紙の指定を確かめる。おかしなものは捨てる（自動で選ぶ扱いになる） */
export function cleanCover(c) {
  if (!c || typeof c !== 'object') return undefined;
  if (c.type === 'none') return { type: 'none' };
  if (c.type === 'preset' && COVER_PHOTOS.some((p) => p.id === c.id)) return { type: 'preset', id: c.id };
  if (c.type === 'own' && typeof c.data === 'string' && c.data.length <= OWN_PHOTO_MAX && OWN_PHOTO_RE.test(c.data)) {
    return { type: 'own', data: c.data };
  }
  return undefined;
}

function hash(s) {
  let n = 0;
  for (const ch of String(s)) n = (n * 31 + ch.codePointAt(0)) >>> 0;
  return n;
}

/** 目標の表紙。{ src, label, own } か、写真を使わないときは null */
export function coverOf(goal) {
  const c = goal.cover;
  if (c?.type === 'none') return null;
  if (c?.type === 'own') return { src: c.data, label: '自分の写真', own: true };
  if (c?.type === 'preset') {
    const p = COVER_PHOTOS.find((x) => x.id === c.id);
    if (p) return { src: p.src, label: p.label, own: false };
  }
  // 決めていないときは、種類の写真から目標ごとに1枚（いつも同じ写真になるように）
  const list = COVER_PHOTOS.filter((p) => p.kind === goal.kind);
  if (!list.length) return null;
  const p = list[hash(goal.id) % list.length];
  return { src: p.src, label: p.label, own: false };
}
