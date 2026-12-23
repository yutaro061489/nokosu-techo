// これからの目標（ホーム）・目標ごとの画面・目標を足す画面
// 主役は「進めたい一歩」と進み具合。終わりを意識させる言葉は使わない。

import { h, append, icon, announce, confirmDialog } from '../dom.js';
import { pageHead, progressBar } from '../components.js';
import { GOAL_KINDS, GOAL_TITLE_MAX, goalProgress, newGoal, uid, keepCommunities } from '../logic.js';
import { COVER_PHOTOS, OWN_PHOTO_MAX, coverOf } from '../covers.js';

const kindOf = (id) => GOAL_KINDS.find((k) => k.id === id) || GOAL_KINDS[0];
const pctText = (p) => `${p.done} / ${p.total}`;
const PIP_MAX = 10;

// 「決める」を押した時刻。二度押しの2回目が、開いたばかりの目標の画面（一歩の印など）に当たらないようにする
let createdAt = 0;
document.addEventListener('click', (e) => {
  if (Date.now() - createdAt < 700 && e.target instanceof Element && e.target.closest('main')) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

/** 一歩ごとの丸。進めた一歩の数だけ埋まる（多いときは細いバー）。読み上げでは隠し、数字で伝える */
function pips(goal) {
  if (goal.steps.length > PIP_MAX) return progressBar(goalProgress(goal).ratio, 'goal-bar');
  return h('span', { class: 'pips', 'aria-hidden': 'true' },
    goal.steps.map((st) => h('span', { class: st.done ? 'pip is-on' : 'pip' })));
}

/** 進み具合：丸（またはバー）と「2 / 3」 */
function progressLine(goal) {
  const p = goalProgress(goal);
  if (!p.total) return h('span', { class: 'goal-progress' }, h('span', { class: 'goal-progress-none', text: '一歩はまだありません' }));
  return h('span', { class: 'goal-progress' },
    pips(goal),
    h('span', { class: 'goal-progress-num', 'aria-label': `${p.total}の一歩のうち${p.done}つ進めた` }, pctText(p)));
}

/** 大きな数字の進み具合（ホームの全体と、目標ごとの画面） */
function bigProgress(p, label, extraClass = '') {
  return h('section', { class: `goal-overall ${extraClass}`.trim(), 'aria-label': `${label}：${p.total}のうち${p.done}` },
    h('p', { class: 'goal-overall-label', 'aria-hidden': 'true', text: label }),
    h('p', { class: 'goal-overall-num', 'aria-hidden': 'true' },
      h('span', { class: 'goal-overall-done', text: String(p.done) }),
      h('span', { class: 'goal-overall-total', text: ` / ${p.total}` })),
    progressBar(p.ratio, 'goal-bar goal-bar-lg'));
}

/** 消したあと、その場で「取り消す」を出す（書き直さずに戻せるように） */
function undoBar(main, text, onUndo) {
  main.querySelector('.undo-bar')?.remove();
  const bar = h('div', { class: 'undo-bar', role: 'status' },
    h('span', { text }),
    h('button', {
      type: 'button', class: 'btn btn-small btn-quiet', text: '取り消す',
      onclick: () => { bar.remove(); onUndo(); },
    }));
  main.append(bar);
  window.setTimeout(() => bar.remove(), 8000);
}

// ───────── ホーム：これからの目標 ─────────
// 上は「次の一歩」のスライド（写真の上に大きく。6秒ごとに次の目標へ自動で切り替わる）、
// 下は目標の写真の表紙を2列で。2026-12-12 にユーザーが選んだ（案1＋案2、SouSou の色、スライドショー、写真の表紙）

const KIND_ORDER = GOAL_KINDS.map((k) => k.id);
const byKind = (goals) => goals.slice().sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
const goalHref = (g) => `#/goal/${encodeURIComponent(g.id)}`;
const SHOW_MS = 6000;          // 次のスライドへ自動で移るまで
const DOTS_MAX = 8;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let heroGoalId = null;         // いま見ているスライドの目標（描き直しても同じ目標から）
let shownRatio = 0;            // 上の黄色い棒が前に示していた割合（そこから今の割合まで伸ばす）
let showTimer = null;

/** 写真（なければ SouSou の青の面）。飾りなので読み上げない */
function coverImage(goal, cls, first = false) {
  const c = goal ? coverOf(goal) : COVER_PHOTOS[0];
  // 1枚目はすぐに読み込む（開いたときに写真が出ているように）
  return c ? h('img', { class: cls, src: c.src, alt: '', loading: first ? 'eager' : 'lazy', fetchpriority: first ? 'high' : 'auto', decoding: 'async' })
    : h('span', { class: `${cls} is-plain`, 'aria-hidden': 'true' });
}

function slide(goal, i, n, body) {
  return h('article', { class: 'show-slide', 'aria-roledescription': 'スライド', 'aria-label': `${i + 1} / ${n}`, dataset: { goal: goal ? goal.id : '' } },
    coverImage(goal, 'show-img', i === 0),
    h('span', { class: 'show-shade', 'aria-hidden': 'true' }),
    h('div', { class: 'show-body' }, h('p', { class: 'show-label', text: '次の一歩' }), ...body));
}

function nextShow(main, ctx, list) {
  const { store } = ctx;
  const pending = list.filter((g) => g.steps.some((st) => !st.done));
  let slides;
  if (!list.length) {
    slides = [slide(null, 0, 1, [
      h('p', { class: 'show-step', text: '目標を1つ書く' }),
      h('p', { class: 'show-goal', text: '行きたい場所、会いたい人、やってみたいこと。' }),
      h('a', { class: 'show-btn', id: 'next-write', href: '#/goal/new/place', text: '書く' })])];
  } else if (!pending.length) {
    const g = list.find((x) => !x.steps.length) || list[0];
    slides = [slide(g, 0, 1, [
      h('p', { class: 'show-step', text: '次の一歩を足す' }),
      h('p', { class: 'show-goal' }, h('a', { href: goalHref(g), text: g.title })),
      h('a', { class: 'show-btn', id: 'next-add', href: goalHref(g), text: '足す' })])];
  } else {
    slides = pending.map((g, i) => {
      const st = g.steps.find((x) => !x.done);
      const p = goalProgress(g);
      const setDone = (on) => store.update(() => {
        const s2 = store.state.goals.find((x) => x.id === g.id)?.steps.find((x) => x.id === st.id);
        if (s2) s2.done = on;
      }, { immediate: true });
      return slide(g, i, pending.length, [
        h('p', { class: 'show-step', text: st.text }),
        h('p', { class: 'show-goal' },
          h('a', { href: goalHref(g), text: g.title }),
          h('span', { class: 'show-num', 'aria-label': `${p.total}の一歩のうち${p.done}つ進めた`, text: pctText(p) })),
        h('button', {
          type: 'button', class: 'show-btn', id: `next-done-${g.id}`, 'aria-label': `「${st.text}」を進めた`,
          onclick: () => {
            heroGoalId = g.id;
            setDone(true);
            ctx.rerender(`#next-done-${CSS.escape(g.id)}, .show-btn`);
            announce(`「${st.text}」に印を付けました`);
            undoBar(main, `「${st.text}」に印を付けました`, () => {
              setDone(false);
              heroGoalId = g.id;
              ctx.rerender(`#next-done-${CSS.escape(g.id)}`);
              announce('元に戻しました');
            });
          },
        }, h('span', { class: 'show-btn-mark', 'aria-hidden': 'true', text: '✓' }), '進めた'),
      ]);
    });
  }

  const n = slides.length;
  const track = h('div', { class: 'show-track' }, slides);
  const dots = n > 1 && n <= DOTS_MAX ? slides.map((sl, i) => h('button', {
    type: 'button', class: 'show-dot', 'aria-label': pending[i]?.title || `${i + 1}枚目`,
    onclick: () => { go(i, true); },
  })) : [];
  const count = n > DOTS_MAX ? h('span', { class: 'show-count' }) : null;
  const section = h('section', { class: 'show', 'aria-labelledby': 'show-title' },
    h('h2', { class: 'visually-hidden', id: 'show-title', text: '次の一歩' }),
    track,
    n > 1 ? h('div', { class: 'show-ctrl' }, h('div', { class: 'show-dots', role: 'group', 'aria-label': 'ほかの目標の次の一歩' }, dots, count)) : null);

  // ── 自動で切り替える ──
  // 「止める」ボタンは置かない（2026-12-14 ユーザーの判断）。触っている間・カーソルがある間は動かさず、
  // 端末で「動きを減らす」にしている人には自動で切り替えない
  let cur = 0;
  let lastTouch = Date.now();
  let hold = false;
  const stopped = () => reduceMotion.matches;
  // いま見えているスライドに is-on を付ける。写真は付いた時から寄っていく（CSS の show-zoom）。
  // 前のスライドは、流れて見えなくなってから外す（見えている間に写真が戻って跳ねないように）
  let on = -1;
  const light = (i) => {
    if (i === on || !slides[i]) return;
    const prev = slides[on];
    on = i;
    slides[i].classList.add('is-on');
    if (prev) window.setTimeout(() => { if (prev !== slides[on]) prev.classList.remove('is-on'); }, 900);
  };
  const mark = (i) => {
    cur = i;
    light(i);
    dots.forEach((d, k) => d.setAttribute('aria-current', String(k === i)));
    if (count) count.textContent = `${i + 1} / ${n}`;
    const id = slides[i]?.dataset.goal;
    if (id) heroGoalId = id;
  };
  function go(i, byUser) {
    track.scrollTo({ left: i * track.clientWidth, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    mark(i);
    if (byUser) lastTouch = Date.now();
  }
  let raf = 0;
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => { if (track.clientWidth) mark(Math.round(track.scrollLeft / track.clientWidth)); });
  }, { passive: true });
  for (const ev of ['pointerdown', 'wheel', 'keydown']) track.addEventListener(ev, () => { lastTouch = Date.now(); }, { passive: true });
  section.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hold = true; });
  section.addEventListener('pointerleave', () => { hold = false; lastTouch = Date.now(); });
  section.addEventListener('focusin', () => { hold = true; });
  section.addEventListener('focusout', (e) => { if (!section.contains(e.relatedTarget)) { hold = false; lastTouch = Date.now(); } });

  clearInterval(showTimer);
  if (n > 1) {
    showTimer = setInterval(() => {
      if (!track.isConnected) { clearInterval(showTimer); return; }
      if (stopped() || hold || document.hidden || Date.now() - lastTouch < SHOW_MS) return;
      go((cur + 1) % n, false);
      lastTouch = Date.now();
    }, 500);
  }

  // 前に見ていた目標のスライドから始める（画面に入ってから位置を合わせる）
  const start = Math.max(0, slides.findIndex((sl) => sl.dataset.goal === heroGoalId));
  mark(start);
  queueMicrotask(() => { track.scrollLeft = start * track.clientWidth; });
  return section;
}

/** 写真の表紙のカード */
function cover(g) {
  const k = kindOf(g.kind);
  const c = coverOf(g);
  return h('li', null, h('a', { class: `cover${c ? ' has-photo' : ''}`, href: goalHref(g) },
    c ? h('img', { class: 'cover-img', src: c.src, alt: '', loading: 'lazy', decoding: 'async' }) : null,
    c ? h('span', { class: 'cover-shade', 'aria-hidden': 'true' }) : null,
    h('span', { class: 'cover-kind', text: k.name }),
    h('span', { class: 'cover-title', text: g.title }),
    progressLine(g)));
}

export function renderGoals(main, ctx) {
  const { store } = ctx;
  const list = byKind(store.state.goals);
  const all = goalProgress(list);
  const keep = keepCommunities(store.state);

  // 上は紺の舞台：大きな見出しと、進めた一歩の黄色い棒（2026-12-16「周りのデザインをもっとダイナミックに」）。
  // 棒は前に見せていた長さから今の長さまで伸びる（初めて開いたときは 0 から。同じなら動かない）
  const fill = h('span', { class: 'top-stage-fill' });
  fill.style.setProperty('--from', String(shownRatio));
  fill.style.setProperty('--to', String(all.ratio));
  shownRatio = all.ratio;
  const head = pageHead('これからの目標', null, all.total ? h('div', { class: 'top-stage-progress' },
    h('span', { class: 'goals-total top-stage-num', 'aria-label': `${all.total}の一歩のうち${all.done}つ進めた`, text: pctText(all) }),
    h('span', { class: 'top-stage-bar', 'aria-hidden': 'true' }, fill)) : null);
  head.classList.add('top-stage');

  append(main,
    head,
    nextShow(main, ctx, list),
    h('section', { class: 'goal-shelf', 'aria-labelledby': 'goals-title' },
      h('div', { class: 'goal-group-head' },
        h('h2', { class: 'goal-group-title', id: 'goals-title', text: '目標' })),
      h('ul', { class: 'cover-grid' },
        list.length
          ? [list.map(cover), h('li', null, h('a', { class: 'cover cover-new', href: '#/goal/new/place' },
            h('span', { class: 'cover-new-plus', 'aria-hidden': 'true', text: '＋' }),
            h('span', { text: '目標を書く' })))]
          // まだ目標がないときは、4つの種類を写真と例といっしょに見せる（何を書けばいいか迷わないように）
          : GOAL_KINDS.map((k) => {
            const p = COVER_PHOTOS.find((x) => x.kind === k.id);
            return h('li', null, h('a', { class: 'cover has-photo cover-empty', href: `#/goal/new/${k.id}` },
              p ? h('img', { class: 'cover-img', src: p.src, alt: '', loading: 'lazy', decoding: 'async' }) : null,
              h('span', { class: 'cover-shade', 'aria-hidden': 'true' }),
              h('span', { class: 'cover-kind', text: k.name }),
              h('span', { class: 'cover-example', text: k.example }),
              h('span', { class: 'cover-write', text: '＋ 書く' })));
          }))),
    // 備えに書いた「これからも大切にしたい」仲間を、会う目標につなげる（12/23 監査：2つのゴールをつなぐ）
    keep.length ? h('section', { class: 'group keep-friends', 'aria-labelledby': 'keep-title' },
      h('h2', { class: 'goal-group-title', id: 'keep-title', text: '大切にしたい仲間' }),
      h('ul', { class: 'group-body list' }, keep.map((name) => h('li', null, h('a', {
        class: 'list-row sonae-row keep-row', href: '#/goal/new/person',
        onclick: () => { prefill = `${name}の仲間と会う`; },
      },
        h('span', { class: 'list-row-text' },
          h('span', { class: 'list-row-title', text: name }),
          h('span', { class: 'sonae-sub', text: '会う目標を書く' })),
        h('span', { class: 'list-row-chevron', 'aria-hidden': 'true' }, icon('chevron'))))))) : null);
}

// ───────── 目標を足す ─────────
// 「大切にしたい仲間」から来たときに、目標の欄に先に入れておく文（1回使ったら消す）
let prefill = '';

export function renderGoalNew(main, ctx, kindId) {
  const { store } = ctx;
  let kind = kindOf(kindId).id;
  const titleId = 'goal-title-input';
  const warn = h('p', { class: 'field-warn', role: 'alert' });
  const input = h('input', {
    class: 'input', id: titleId, type: 'text', maxlength: GOAL_TITLE_MAX, placeholder: kindOf(kind).example, autocomplete: 'off',
    oninput: () => { warn.textContent = ''; },
  });
  // 何を書けばいいか迷う人のために、例を出す（押すと欄に入る。あとで直せる）
  const ideas = h('div', { class: 'goal-ideas' });
  const showIdeas = () => {
    ideas.replaceChildren(...kindOf(kind).ideas.map((t) => h('button', {
      type: 'button', class: 'btn btn-quiet btn-small goal-idea', text: t,
      onclick: () => { input.value = t; warn.textContent = ''; input.focus(); announce(`「${t}」を入れました`); },
    })));
  };
  showIdeas();
  if (prefill) { input.value = prefill.slice(0, GOAL_TITLE_MAX); prefill = ''; }
  const name = 'goal-kind';
  const kinds = h('div', { class: 'choices', role: 'radiogroup', 'aria-label': '種類' },
    GOAL_KINDS.map((k) => h('label', { class: 'choice' },
      h('input', {
        type: 'radio', name, value: k.id, checked: k.id === kind,
        onchange: () => { kind = k.id; input.placeholder = k.example; showIdeas(); },
      }),
      h('span', { class: 'choice-label', text: k.name }))));

  let busy = false;
  const create = () => {
    if (busy) return;
    const title = input.value.trim();
    if (!title) { warn.textContent = '目標を書いてください。'; input.focus(); return; }
    busy = true;
    createdAt = Date.now();
    const g = newGoal(kind, title);
    store.update((s) => { s.goals.push(g); }, { immediate: true });
    if (store.flush() !== 'saved') {
      // 保存できなくても書いた目標は画面に残す（帯の「もう一度保存」で保存し直せる）
      announce('保存できませんでした。もう一度保存してください。');
    }
    // 戻るで「足す」画面に戻らないよう、履歴を置き換える
    window.location.replace(`#/goal/${encodeURIComponent(g.id)}`);
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) create(); });

  append(main,
    h('nav', { class: 'crumb' }, h('a', { href: '#/home', text: 'これから' })),
    pageHead('目標を書く'),
    h('section', { class: 'group' }, h('h2', { class: 'goal-group-title', text: '種類' }), kinds),
    h('div', { class: 'field goal-field' },
      h('label', { class: 'field-label', for: titleId, text: '目標' }), input, warn),
    h('section', { class: 'group', 'aria-labelledby': 'ideas-title' },
      h('h2', { class: 'goal-group-title', id: 'ideas-title', text: '例から選ぶ' }), ideas),
    h('button', { type: 'button', class: 'btn btn-primary btn-block', text: '決める', onclick: create }));
}

// ───────── 表紙の写真を選ぶ ─────────
const OWN_SIZES = [[960, 0.8], [720, 0.72], [560, 0.66]];
let pickerOpenFor = null;   // 表紙を選んだ直後の描き直しで、選ぶ場所を開いておく目標

/** 選んだ写真を縮めて data URL にする（この端末の中だけ。どこにも送らない） */
async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, ng) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = ng;
      im.src = url;
    });
    for (const [max, q] of OWN_SIZES) {
      const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * r));
      c.height = Math.max(1, Math.round(img.naturalHeight * r));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const data = c.toDataURL('image/jpeg', q);
      if (data.length <= OWN_PHOTO_MAX) return data;
    }
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function coverPicker(main, ctx, g) {
  const { store } = ctx;
  const find = () => store.state.goals.find((x) => x.id === g.id);
  const cur = coverOf(g);
  const warn = h('p', { class: 'field-warn', role: 'alert' });

  // 表紙を変える。前の表紙には「取り消す」で戻れる
  const setCover = (next, focusSel, text) => {
    const before = find().cover;
    let failed = false;
    const off = store.subscribe((st) => { if (st === 'error') failed = true; });
    store.update(() => { const gg = find(); if (next) gg.cover = next; else delete gg.cover; }, { immediate: true });
    off();
    if (failed) {
      // 写真が大きくて保存できなかったときは、元の表紙に戻す
      store.update(() => { const gg = find(); if (before) gg.cover = before; else delete gg.cover; }, { immediate: true });
      pickerOpenFor = g.id;
      ctx.rerender('#cover-own-label');
      const w = document.getElementById('cover-warn');
      if (w) w.textContent = '写真を保存できませんでした。この端末の空きが足りないようです。表紙は元のままです。';
      return;
    }
    pickerOpenFor = g.id;
    ctx.rerender(focusSel);
    announce(text);
    undoBar(main, text, () => {
      store.update(() => { const gg = find(); if (before) gg.cover = before; else delete gg.cover; }, { immediate: true });
      ctx.rerender('#goal-cover-change');
      announce('元に戻しました');
    });
  };

  const own = g.cover?.type === 'own';
  const none = g.cover?.type === 'none';
  const chosenId = g.cover?.type === 'preset' ? g.cover.id : (!g.cover && cur ? COVER_PHOTOS.find((x) => x.src === cur.src)?.id : null);
  const kindFirst = COVER_PHOTOS.filter((x) => x.kind === g.kind).concat(COVER_PHOTOS.filter((x) => x.kind !== g.kind));

  const fileInput = h('input', {
    type: 'file', accept: 'image/*', id: 'cover-own-file', class: 'visually-hidden',
    onchange: async (e) => {
      const file = e.currentTarget.files?.[0];
      e.currentTarget.value = '';
      warn.textContent = '';
      if (!file) return;
      if (!file.type.startsWith('image/')) { warn.textContent = '写真のファイルを選んでください。'; return; }
      let data = null;
      try { data = await shrinkPhoto(file); } catch { data = null; }
      if (!data) { warn.textContent = 'この写真は読み込めませんでした。別の写真を選んでください。'; return; }
      setCover({ type: 'own', data }, '#cover-own-label', '自分の写真を表紙にしました');
    },
  });

  const body = h('div', { class: 'cover-pick', id: 'cover-pick', hidden: true },
    h('p', { class: 'cover-pick-note', text: '写真を押すと、表紙が変わります。' }),
    h('ul', { class: 'cover-pick-grid' }, kindFirst.map((ph) => h('li', null, h('button', {
      type: 'button', class: 'cover-pick-btn', id: `cover-pick-${ph.id}`, 'aria-pressed': String(chosenId === ph.id && !own && !none), 'aria-label': ph.label,
      onclick: () => setCover({ type: 'preset', id: ph.id }, `#cover-pick-${ph.id}`, `表紙を「${ph.label}」にしました`),
    }, h('img', { src: ph.src, alt: '', loading: 'lazy', decoding: 'async' }))))),
    h('div', { class: 'cover-pick-more' },
      fileInput,
      h('label', { class: `btn btn-secondary${own ? ' is-on' : ''}`, for: 'cover-own-file', id: 'cover-own-label', tabindex: '0',
        onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } } }, '自分の写真を使う'),
      h('button', {
        type: 'button', class: 'btn btn-quiet', id: 'cover-none', 'aria-pressed': String(none), text: '写真を使わない',
        onclick: () => setCover({ type: 'none' }, '#cover-none', '表紙の写真を外しました'),
      })),
    h('p', { class: 'cover-pick-note', text: '自分の写真は、この端末の中だけにしまいます。どこにも送りません。' }),
    h('p', { class: 'field-warn', role: 'alert', id: 'cover-warn' }),
    warn);

  const toggle = h('button', {
    type: 'button', class: 'goal-cover-change', id: 'goal-cover-change', 'aria-expanded': 'false', 'aria-controls': 'cover-pick', text: '表紙を変える',
    onclick: (e) => {
      const open = body.hidden;
      body.hidden = !open;
      e.currentTarget.setAttribute('aria-expanded', String(open));
    },
  });
  // 選んだあとの描き直しでは、選ぶ場所を開いたままにする
  if (pickerOpenFor === g.id) { body.hidden = false; toggle.setAttribute('aria-expanded', 'true'); }
  pickerOpenFor = null;

  const banner = h('div', { class: `goal-banner${cur ? ' has-photo' : ''}` },
    cur ? h('img', { class: 'goal-banner-img', src: cur.src, alt: '' }) : null,
    toggle);
  return [banner, body];
}

// ───────── 目標ごとの画面 ─────────
export function renderGoal(main, ctx, id) {
  const { store } = ctx;
  const g = store.state.goals.find((x) => x.id === id);
  if (!g) { ctx.notFound(); return; }
  const k = kindOf(g.kind);
  const p = goalProgress(g);
  const find = () => store.state.goals.find((x) => x.id === id);

  // 題は押すと直せる
  const titleWarn = h('p', { class: 'field-warn', role: 'alert' });
  const titleInput = h('input', { class: 'input', type: 'text', maxlength: GOAL_TITLE_MAX, value: g.title, 'aria-label': '目標の名前' });
  const titleEdit = h('div', { class: 'goal-title-edit', hidden: true },
    titleInput, titleWarn,
    h('div', { class: 'btn-row' },
      h('button', {
        type: 'button', class: 'btn btn-primary btn-small', text: '直す',
        onclick: () => {
          const t = titleInput.value.trim();
          if (!t) { titleWarn.textContent = '目標を書いてください。'; return; }
          store.update(() => { find().title = Array.from(t).slice(0, GOAL_TITLE_MAX).join(''); }, { immediate: true });
          ctx.rerender('#page-title');
        },
      }),
      h('button', { type: 'button', class: 'btn btn-quiet btn-small', text: 'やめる', onclick: () => ctx.rerender('#goal-rename') })));
  titleInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) titleEdit.querySelector('.btn-primary').click(); });

  const head = pageHead(g.title, null,
    h('p', { class: 'goal-kind-label', text: k.name }),
    h('button', {
      type: 'button', class: 'btn btn-quiet btn-small goal-rename', id: 'goal-rename', text: '名前を直す',
      onclick: (e) => { e.currentTarget.hidden = true; titleEdit.hidden = false; titleInput.focus(); titleInput.select(); },
    }),
    titleEdit);

  const progress = p.total ? bigProgress(p, '進めた一歩', `goal-overall-sm cover-${k.id}`) : null;

  // 進めたい一歩
  const steps = h('div', { class: 'choices goal-steps' },
    g.steps.map((st) => {
      const cbId = `step-${st.id}`;
      return h('div', { class: 'goal-step' },
        h('label', { class: 'choice', for: cbId },
          h('input', {
            type: 'checkbox', id: cbId, checked: st.done,
            onchange: (e) => {
              const on = e.currentTarget.checked;
              store.update(() => { const s2 = find().steps.find((x) => x.id === st.id); if (s2) s2.done = on; }, { immediate: true });
              ctx.rerender(`#${cbId}`);
              announce(on ? `「${st.text}」に印を付けました` : `「${st.text}」の印を外しました`);
            },
          }),
          h('span', { class: 'choice-label', text: st.text })),
        h('button', {
          type: 'button', class: 'icon-btn goal-step-del', 'aria-label': `「${st.text}」を消す`,
          onclick: () => {
            const before = find().steps.slice();
            store.update(() => { const gg = find(); gg.steps = gg.steps.filter((x) => x.id !== st.id); }, { immediate: true });
            ctx.rerender('#new-step');
            undoBar(main, `「${st.text}」を消しました`, () => {
              store.update(() => { find().steps = before; }, { immediate: true });
              ctx.rerender(`#${cbId}`);
              announce('元に戻しました');
            });
          },
        }, icon('trash')));
    }));

  const newWarn = h('p', { class: 'field-warn', role: 'alert' });
  const newInput = h('input', {
    class: 'input', id: 'new-step', type: 'text', maxlength: GOAL_TITLE_MAX, placeholder: '一歩を足す', 'aria-label': '足す一歩', autocomplete: 'off',
    oninput: () => { newWarn.textContent = ''; },
  });
  const addStep = () => {
    const t = newInput.value.trim();
    if (!t) { newWarn.textContent = '一歩を書いてください。'; newInput.focus(); return; }
    store.update(() => { find().steps.push({ id: uid(), text: Array.from(t).slice(0, GOAL_TITLE_MAX).join(''), done: false }); }, { immediate: true });
    ctx.rerender('#new-step');
    announce(`「${t}」を足しました`);
  };
  newInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) addStep(); });

  const del = h('button', {
    type: 'button', class: 'btn btn-quiet btn-danger-text', text: 'この目標を消す',
    onclick: async () => {
      const ok = await confirmDialog({ title: 'この目標を消しますか', message: `「${g.title}」と、その一歩をすべて消します。`, okLabel: '消す', danger: true });
      if (!ok) return;
      const list = store.state.goals.slice();
      const index = list.findIndex((x) => x.id === id);
      const removed = list[index];
      store.update((s) => { s.goals = s.goals.filter((x) => x.id !== id); }, { immediate: true });
      // ホームを描き終えてから「取り消す」を出す（先に出すと、ホームを描くときに消えてしまう）
      ctx.afterNextRender(() => {
        undoBar(document.getElementById('main'), `「${removed.title}」を消しました`, () => {
          store.update((s) => { s.goals.splice(Math.min(index, s.goals.length), 0, removed); }, { immediate: true });
          ctx.rerender();
          announce('元に戻しました');
        });
      });
      window.location.replace('#/home');
    },
  });

  const [banner, picker] = coverPicker(main, ctx, g);
  append(main,
    h('nav', { class: 'crumb' }, h('a', { href: '#/home', text: 'これから' })),
    banner,
    picker,
    head,
    progress,
    h('section', { class: 'group', 'aria-labelledby': 'steps-title' },
      h('h2', { class: 'goal-group-title', id: 'steps-title', text: '進めたい一歩' }),
      g.steps.length ? steps : h('p', { class: 'page-note', text: 'まだ一歩がありません。' }),
      h('div', { class: 'goal-add-step' }, newInput,
        h('button', { type: 'button', class: 'btn btn-secondary', text: '足す', onclick: addStep })),
      newWarn),
    h('div', { class: 'goal-danger' }, del));
}
