// これからの目標（ホーム）・目標ごとの画面・目標を足す画面
// 主役は「進めたい一歩」と進み具合。終わりを意識させる言葉は使わない。

import { h, append, icon, announce, confirmDialog } from '../dom.js';
import { pageHead, progressBar } from '../components.js';
import { GOAL_KINDS, GOAL_TITLE_MAX, goalProgress, newGoal, uid } from '../logic.js';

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
// 上に「次の一歩」を大きく出し（案1）、目標は種類ごとの色の表紙で2列に並べる（案2の本の表紙）。2026-12-12 にユーザーが選んだ

const KIND_ORDER = GOAL_KINDS.map((k) => k.id);
const byKind = (goals) => goals.slice().sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
const goalHref = (g) => `#/goal/${encodeURIComponent(g.id)}`;
const DOTS_MAX = 5;
// 「次の一歩」でいま見ている目標（画面を描き直しても同じ目標のまま）
let heroGoalId = null;

/** 次の一歩のカード。「進めた」で印が付き、その目標の次の一歩（なければ次の目標）に移る */
function nextCard(main, ctx, list) {
  const { store } = ctx;
  const card = (...body) => h('section', { class: 'next-card', 'aria-labelledby': 'next-label' },
    h('p', { class: 'next-label', id: 'next-label', text: '次の一歩' }), ...body);

  if (!list.length) {
    return card(
      h('p', { class: 'next-step', text: '目標を1つ書く' }),
      h('div', { class: 'next-actions' },
        h('a', { class: 'next-btn', id: 'next-write', href: '#/goal/new/place', text: '書く' })));
  }
  const pending = list.filter((g) => g.steps.some((st) => !st.done));
  if (!pending.length) {
    const g = list.find((x) => !x.steps.length) || list[0];
    return card(
      h('p', { class: 'next-step', text: '次の一歩を足す' }),
      h('p', { class: 'next-goal' }, h('a', { href: goalHref(g), text: g.title })),
      h('div', { class: 'next-actions' },
        h('a', { class: 'next-btn', id: 'next-add', href: goalHref(g), text: '足す' })));
  }

  const g = pending.find((x) => x.id === heroGoalId) || pending[0];
  heroGoalId = g.id;
  const st = g.steps.find((x) => !x.done);
  const p = goalProgress(g);
  const setDone = (on) => store.update(() => {
    const s2 = store.state.goals.find((x) => x.id === g.id)?.steps.find((x) => x.id === st.id);
    if (s2) s2.done = on;
  }, { immediate: true });

  const doneBtn = h('button', {
    type: 'button', class: 'next-btn', id: 'next-done', 'aria-label': `「${st.text}」を進めた`,
    onclick: () => {
      setDone(true);
      ctx.rerender('#next-done, .next-btn');
      announce(`「${st.text}」に印を付けました`);
      undoBar(main, `「${st.text}」に印を付けました`, () => {
        setDone(false);
        heroGoalId = g.id;
        ctx.rerender('#next-done');
        announce('元に戻しました');
      });
    },
  }, h('span', { class: 'next-btn-mark', 'aria-hidden': 'true', text: '✓' }), '進めた');

  // ほかの目標の次の一歩へ（少ないときは点、多いときは前・次）
  const show = (id) => { heroGoalId = id; ctx.rerender('.next-dot[aria-pressed="true"], .next-arrow'); };
  const i = pending.indexOf(g);
  let others = null;
  if (pending.length > 1 && pending.length <= DOTS_MAX) {
    others = h('div', { class: 'next-dots', role: 'group', 'aria-label': 'ほかの目標の次の一歩' },
      pending.map((x) => h('button', {
        type: 'button', class: 'next-dot', 'aria-pressed': String(x.id === g.id), 'aria-label': x.title,
        onclick: () => show(x.id),
      })));
  } else if (pending.length > DOTS_MAX) {
    others = h('div', { class: 'next-dots', role: 'group', 'aria-label': 'ほかの目標の次の一歩' },
      h('button', { type: 'button', class: 'next-arrow', 'aria-label': '前の目標', text: '‹', onclick: () => show(pending[(i - 1 + pending.length) % pending.length].id) }),
      h('span', { class: 'next-count', text: `${i + 1} / ${pending.length}` }),
      h('button', { type: 'button', class: 'next-arrow', 'aria-label': '次の目標', text: '›', onclick: () => show(pending[(i + 1) % pending.length].id) }));
  }

  return card(
    h('p', { class: 'next-step', text: st.text }),
    h('p', { class: 'next-goal' },
      h('a', { href: goalHref(g), text: g.title }),
      h('span', { class: 'next-goal-num', 'aria-label': `${p.total}の一歩のうち${p.done}つ進めた`, text: pctText(p) })),
    h('div', { class: 'next-actions' }, doneBtn, others));
}

/** 本の表紙のような目標のカード（種類ごとの色） */
function cover(g) {
  const k = kindOf(g.kind);
  return h('li', null, h('a', { class: `cover cover-${k.id}`, href: goalHref(g) },
    h('span', { class: 'cover-kind', text: k.name }),
    h('span', { class: 'cover-title', text: g.title }),
    progressLine(g)));
}

export function renderGoals(main, ctx) {
  const { store } = ctx;
  const list = byKind(store.state.goals);
  const all = goalProgress(list);

  append(main,
    pageHead('これからの目標'),
    nextCard(main, ctx, list),
    h('section', { class: 'goal-shelf', 'aria-labelledby': 'goals-title' },
      h('div', { class: 'goal-group-head' },
        h('h2', { class: 'goal-group-title', id: 'goals-title', text: '目標' }),
        all.total ? h('span', { class: 'goals-total', 'aria-label': `一歩 ${all.total}のうち${all.done}`, text: `一歩 ${pctText(all)}` }) : null),
      h('ul', { class: 'cover-grid' },
        list.length
          ? [list.map(cover), h('li', null, h('a', { class: 'cover cover-new', href: '#/goal/new/place' },
            h('span', { class: 'cover-new-plus', 'aria-hidden': 'true', text: '＋' }),
            h('span', { text: '目標を書く' })))]
          // まだ目標がないときは、4つの種類を例といっしょに見せる（何を書けばいいか迷わないように）
          : GOAL_KINDS.map((k) => h('li', null, h('a', { class: `cover cover-${k.id} cover-empty`, href: `#/goal/new/${k.id}` },
            h('span', { class: 'cover-kind', text: k.name }),
            h('span', { class: 'cover-example', text: k.example }),
            h('span', { class: 'cover-write', text: '＋ 書く' })))))));
}

// ───────── 目標を足す ─────────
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
      window.location.replace('#/home');
      // ホームに移ってから「取り消す」を出す
      window.setTimeout(() => {
        const m = document.getElementById('main');
        undoBar(m, `「${removed.title}」を消しました`, () => {
          store.update((s) => { s.goals.splice(Math.min(index, s.goals.length), 0, removed); }, { immediate: true });
          ctx.rerender();
          announce('元に戻しました');
        });
      }, 50);
    },
  });

  append(main,
    h('nav', { class: 'crumb' }, h('a', { href: '#/home', text: 'これから' })),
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
