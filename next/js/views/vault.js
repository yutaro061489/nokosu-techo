// 安心ボックス：スマホやパソコンを開ける番号、パスワードをしまう。
// 合言葉から鍵を作り（PBKDF2）、中身を AES-GCM で暗号化して端末に保存する。合言葉と中身は平文で保存しない。
// 開いている間だけ、中身を画面の中（メモリ）に持つ。ほかの画面へ移ると閉じる。

import { h, append, icon, announce, nextId, DEMO_MODE } from '../dom.js';
import { pageHead, photoHead, notice } from '../components.js';
import { uid, parseBoxFile, cleanBoxItems, formatDateJa, todayKey } from '../logic.js';
import { b64, newSalt, deriveKey, encryptItems, openBox } from '../box-crypto.js';

const KINDS = ['スマホ・タブレット', 'パソコン', 'ネットのアカウント', 'その他'];

// 開いている間の鍵と中身（保存しない）
const open = { key: null, items: null, busy: false };
export function closeVault() { open.key = null; open.items = null; }

/** 中身を暗号化して保存する。保存できなければ元に戻して false */
async function seal(store, items, key, salt) {
  const box = await encryptItems(items, key, salt);
  const before = { box: store.state.vault.box, changedAt: store.state.vault.changedAt };
  // 中身を変えた日時。預けたファイルより新しくなったら「渡し直して」と出す
  store.update((s) => { s.vault.box = box; s.vault.changedAt = new Date().toISOString(); }, { immediate: true });
  if (store.flush() !== 'saved') {
    store.update((s) => { s.vault.box = before.box; s.vault.changedAt = before.changedAt; }, { immediate: true });
    return false;
  }
  return true;
}

async function tryOpen(store, pass) {
  const r = await openBox(store.state.vault.box, pass);
  if (!r) return false;
  open.key = r.key;
  open.items = r.items;
  return true;
}

function field(label, input, help) {
  const id = input.id || nextId('v');
  input.id = id;
  return h('div', { class: 'field' },
    h('label', { class: 'field-label', for: id, text: label }), input,
    help ? h('p', { class: 'field-help', text: help }) : null);
}
const textInput = (props = {}) => h('input', { class: 'input', type: 'text', autocomplete: 'off', ...props });

export function renderVault(main, ctx) {
  const { store } = ctx;
  if (!window.crypto?.subtle) {
    append(main, pageHead('安心ボックス'), notice('warn', 'このブラウザでは使えません。新しいブラウザで開いてください。'));
    return;
  }
  const box = store.state.vault.box;
  const people = Array.isArray(store.state.answers['family.people']) ? store.state.answers['family.people'] : [];
  const msg = h('p', { class: 'field-warn', role: 'alert' });

  const parts = [
    h('p', { class: 'crumb' }, h('a', { href: '#/sonae', text: '備えへ戻る', dataset: { back: '備え' } })),
    pageHead('安心ボックス'),
    DEMO_MODE ? notice('warn', '見本の版です。本物のパスワードは入れないでください。') : null,
    notice('important', '合言葉で鍵をかけて、この端末の中だけに保存します。合言葉を忘れると、中身は誰も開けられません。'),
  ];

  if (!box) {
    // 作る
    const p1 = h('input', { class: 'input', type: 'password', id: 'vault-pass', autocomplete: 'new-password', maxlength: 100 });
    const p2 = h('input', { class: 'input', type: 'password', id: 'vault-pass2', autocomplete: 'new-password', maxlength: 100 });
    const btn = h('button', {
      type: 'button', class: 'btn btn-primary btn-block', id: 'vault-create', text: '作る',
      onclick: async () => {
        if (open.busy) return;
        if (p1.value.length < 8) { msg.textContent = '合言葉は8文字以上にしてください。'; p1.focus(); return; }
        if (p1.value !== p2.value) { msg.textContent = '2つの合言葉が違います。'; p2.focus(); return; }
        open.busy = true; btn.disabled = true;
        const salt = newSalt();
        const key = await deriveKey(p1.value, salt);
        const ok = await seal(store, [], key, b64(salt));
        open.busy = false;
        if (!ok) { btn.disabled = false; msg.textContent = '保存できませんでした。空き容量を確かめて、もう一度押してください。'; return; }
        open.key = key; open.items = [];
        ctx.rerender('#vault-add');
        announce('安心ボックスを作りました');
      },
    });
    parts.push(h('section', { class: 'group vault-form' },
      field('合言葉', p1, '8文字以上'),
      field('もう一度', p2),
      msg, btn));
  } else if (!open.items) {
    // 開ける
    const pass = h('input', { class: 'input', type: 'password', id: 'vault-pass', autocomplete: 'current-password', maxlength: 100 });
    const btn = h('button', {
      type: 'button', class: 'btn btn-primary btn-block', id: 'vault-open', text: '開ける',
      onclick: async () => {
        if (open.busy) return;
        if (!pass.value) { msg.textContent = '合言葉を入れてください。'; pass.focus(); return; }
        open.busy = true; btn.disabled = true; msg.textContent = '';
        const ok = await tryOpen(store, pass.value);
        open.busy = false;
        if (!ok) { btn.disabled = false; msg.textContent = '合言葉が違います。'; pass.select(); return; }
        ctx.rerender('#vault-list-title');
      },
    });
    pass.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) btn.click(); });
    parts.push(h('section', { class: 'group vault-form' }, field('合言葉', pass), msg, btn));
  } else {
    parts.push(openSection(main, ctx));
  }

  // 合言葉を伝えてある人（大切な人から選ぶ）。家族向けの画面に名前を出す
  if (box || open.items) {
    const holders = store.state.vault.holders;
    parts.push(h('section', { class: 'group', 'aria-labelledby': 'holders-title' },
      h('h2', { class: 'goal-group-title', id: 'holders-title', text: '合言葉を伝えてある人' }),
      people.length ? h('div', { class: 'choices' }, people.map((p) => {
        const id = `holder-${p.id}`;
        return h('label', { class: 'choice', for: id },
          h('input', {
            type: 'checkbox', id, checked: holders.includes(p.id),
            onchange: (e) => {
              const on = e.currentTarget.checked;
              store.update((s) => {
                s.vault.holders = on ? [...new Set([...s.vault.holders, p.id])] : s.vault.holders.filter((x) => x !== p.id);
              }, { immediate: true });
            },
          }),
          h('span', { class: 'choice-label', text: p.name || '（名前なし）' }));
      })) : h('p', { class: 'page-note' }, '先に ', h('a', { href: '#/note/family', text: '大切な人' }), ' を書くと、ここで選べます。'),
      // 鍵をかけたまま人や事務所に預ける（スマホが開かなくても家族に届くように）
      h('p', { class: 'page-note' }, '鍵をかけたままファイルにして預けるときは、', h('a', { href: '#/phone', text: 'スマホの鍵' }), ' から。')));
  }

  append(main, ...parts);
}

function openSection(main, ctx) {
  const { store } = ctx;
  const items = open.items;
  const box = () => store.state.vault.box;

  const list = h('ul', { class: 'group-body list vault-list' },
    items.length ? items.map((it) => {
      const secret = h('span', { class: 'vault-secret', text: '••••••' });
      const show = h('button', {
        type: 'button', class: 'btn btn-small btn-quiet', 'aria-pressed': 'false', text: '見る',
        'aria-label': `「${it.name}」の番号・パスワードを見る`,
        onclick: () => {
          const on = show.getAttribute('aria-pressed') !== 'true';
          secret.textContent = on ? it.secret : '••••••';
          show.setAttribute('aria-pressed', String(on));
          show.textContent = on ? '隠す' : '見る';
        },
      });
      const del = h('button', {
        type: 'button', class: 'icon-btn', 'aria-label': `「${it.name}」を消す`,
        onclick: async () => {
          if (open.busy) return;
          const before = open.items;
          const next = before.filter((x) => x.id !== it.id);
          open.busy = true;
          const ok = await seal(store, next, open.key, box().salt);
          open.busy = false;
          if (!ok) { announce('保存できませんでした'); return; }
          open.items = next;
          ctx.rerender('#vault-list-title');
          undo(main, `「${it.name}」を消しました`, async () => {
            if (!open.key) return;
            if (await seal(store, before, open.key, box().salt)) { open.items = before; ctx.rerender('#vault-list-title'); announce('元に戻しました'); }
          });
        },
      }, icon('trash'));
      return h('li', { class: 'vault-item' },
        h('span', { class: 'list-row-text' },
          h('span', { class: 'list-row-title', text: it.name }),
          h('span', { class: 'list-row-sub', text: [it.kind, it.login].filter(Boolean).join('・') }),
          secret,
          it.note ? h('span', { class: 'list-row-sub', text: it.note }) : null),
        show, del);
    }) : h('li', { class: 'vault-empty' }, h('p', { text: 'まだ何も入っていません。' })));

  // 足す
  let kind = KINDS[0];
  const name = textInput({ id: 'vault-name', maxlength: 60, placeholder: '例：iPhone、Gmail' });
  const login = textInput({ id: 'vault-login', maxlength: 100 });
  const secret = textInput({ id: 'vault-secret', maxlength: 200, spellcheck: 'false' });
  const note = textInput({ id: 'vault-note', maxlength: 200, placeholder: '例：写真は長女に残してほしい' });
  const warn = h('p', { class: 'field-warn', role: 'alert' });
  const radio = nextId('vk');
  const form = h('div', { class: 'vault-add-form', hidden: true },
    h('div', { class: 'choices', role: 'radiogroup', 'aria-label': '種類' }, KINDS.map((k, i) => h('label', { class: 'choice' },
      h('input', { type: 'radio', name: radio, value: k, checked: i === 0, onchange: () => { kind = k; } }),
      h('span', { class: 'choice-label', text: k })))),
    h('div', { class: 'field-grid' },
      field('名前', name),
      field('ID（なくてもよい）', login),
      field('番号・パスワード', secret),
      field('渡し方の希望（なくてもよい）', note)),
    warn,
    h('button', {
      type: 'button', class: 'btn btn-primary btn-block', id: 'vault-save', text: 'しまう',
      onclick: async (e) => {
        if (open.busy) return;
        if (!name.value.trim() || !secret.value) { warn.textContent = '名前と、番号・パスワードを入れてください。'; return; }
        const item = { id: uid(), kind, name: name.value.trim(), login: login.value.trim(), secret: secret.value, note: note.value.trim() };
        const next = [...open.items, item];
        open.busy = true; e.currentTarget.disabled = true;
        const ok = await seal(store, next, open.key, box().salt);
        open.busy = false;
        if (!ok) { e.currentTarget.disabled = false; warn.textContent = '保存できませんでした。入れた内容は残っています。'; return; }
        open.items = next;
        ctx.rerender('#vault-add');
        announce(`「${item.name}」をしまいました`);
      },
    }));

  const addBtn = h('button', {
    type: 'button', class: 'btn btn-secondary', id: 'vault-add', text: '足す',
    onclick: () => { form.hidden = false; addBtn.hidden = true; name.focus(); },
  });

  return h('section', { class: 'group', 'aria-labelledby': 'vault-list-title' },
    h('h2', { class: 'goal-group-title', id: 'vault-list-title', tabindex: '-1', text: 'しまってあるもの' }),
    list,
    h('div', { class: 'btn-row vault-actions' }, addBtn,
      h('button', { type: 'button', class: 'btn btn-quiet', id: 'vault-close', text: '閉じる', onclick: () => { closeVault(); ctx.rerender('#vault-pass'); } })),
    form);
}

function undo(main, text, onUndo) {
  main.querySelector('.undo-bar')?.remove();
  const bar = h('div', { class: 'undo-bar', role: 'status' },
    h('span', { text }),
    h('button', { type: 'button', class: 'btn btn-small btn-quiet', text: '取り消す', onclick: () => { bar.remove(); onUndo(); } }));
  main.append(bar);
  window.setTimeout(() => bar.remove(), 8000);
}

// ───────── 預かった安心ボックス（2026-12-19）─────────
// 本人から預かったファイルを選び、合言葉を入れて開く。この端末には何も保存しない（画面を離れたら忘れる）。
// 受け取った人は、自分の手帖がなくても使える。

const received = { file: null, items: null, busy: false };
export function closeReceived() { received.file = null; received.items = null; }

export function renderBoxReceived(main, ctx) {
  const msg = h('p', { class: 'field-warn', role: 'alert' });
  const parts = [
    h('p', { class: 'crumb' }, h('a', { href: '#/navi', text: 'ご家族の方へ戻る', dataset: { back: 'ご家族へ' } })),
    photoHead('預かった安心ボックス', 'img/photo-digital.jpg'),
  ];
  if (!window.crypto?.subtle) {
    append(main, ...parts, notice('warn', 'このブラウザでは開けません。新しいブラウザで開いてください。'));
    return;
  }

  const fileInput = h('input', {
    type: 'file', id: 'box-file', accept: '.html,text/html', hidden: true, tabindex: '-1', 'aria-label': '預かったファイルを選ぶ',
    onchange: async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const r = parseBoxFile(await file.text());
      if (!r.ok) { msg.textContent = r.error; return; }
      received.file = r;
      received.items = null;
      ctx.rerender('#box-pass');
    },
  });
  const pick = h('button', { type: 'button', class: received.file ? 'btn btn-secondary' : 'btn btn-primary btn-block', id: 'box-pick', text: received.file ? '別のファイルを選ぶ' : 'ファイルを選ぶ', onclick: () => fileInput.click() });

  if (!received.file) {
    parts.push(
      h('p', { class: 'phone-lead', text: '本人から預かったファイルを選び、本人から聞いた合言葉を入れると、スマホやパスワードの番号が見られます。この端末には保存しません。' }),
      h('section', { class: 'group vault-form phone-sheet' }, pick, fileInput, msg));
  } else if (!received.items) {
    const f = received.file;
    const pass = h('input', { class: 'input', type: 'password', id: 'box-pass', autocomplete: 'off', maxlength: 100 });
    const btn = h('button', {
      type: 'button', class: 'btn btn-primary btn-block', id: 'box-open', text: '開ける',
      onclick: async () => {
        if (received.busy) return;
        if (!pass.value) { msg.textContent = '合言葉を入れてください。'; pass.focus(); return; }
        received.busy = true; btn.disabled = true; msg.textContent = '';
        const r = await openBox(f.box, pass.value);
        received.busy = false;
        if (!r) { btn.disabled = false; msg.textContent = '合言葉が違います。'; pass.select(); return; }
        received.items = cleanBoxItems(r.items);
        ctx.rerender('#box-list-title');
      },
    });
    pass.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) btn.click(); });
    const day = f.at ? formatDateJa(todayKey(new Date(f.at))) : '';
    parts.push(
      h('p', { class: 'phone-lead', id: 'box-which', text: `${f.owner ? `${f.owner}さんの` : ''}安心ボックスです${day ? `（${day}に預けたもの）` : ''}。` }),
      h('section', { class: 'group vault-form phone-sheet' }, field('合言葉', pass), msg, btn),
      h('div', { class: 'btn-row' }, pick, fileInput));
  } else {
    const items = received.items;
    parts.push(h('section', { class: 'group phone-sheet-list', 'aria-labelledby': 'box-list-title' },
      h('h2', { class: 'goal-group-title', id: 'box-list-title', tabindex: '-1', text: received.file.owner ? `${received.file.owner}さんの安心ボックス` : '安心ボックスの中身' }),
      h('ul', { class: 'group-body list vault-list' },
        items.length ? items.map((it) => {
          const secret = h('span', { class: 'vault-secret', text: '••••••' });
          const show = h('button', {
            type: 'button', class: 'btn btn-small btn-quiet', 'aria-pressed': 'false', text: '見る',
            'aria-label': `「${it.name}」の番号・パスワードを見る`,
            onclick: () => {
              const on = show.getAttribute('aria-pressed') !== 'true';
              secret.textContent = on ? it.secret : '••••••';
              show.setAttribute('aria-pressed', String(on));
              show.textContent = on ? '隠す' : '見る';
            },
          });
          return h('li', { class: 'vault-item' },
            h('span', { class: 'list-row-text' },
              h('span', { class: 'list-row-title', text: it.name || '（名前なし）' }),
              it.kind || it.login ? h('span', { class: 'list-row-sub', text: [it.kind, it.login].filter(Boolean).join('・') }) : null,
              secret,
              it.note ? h('span', { class: 'list-row-sub', text: it.note }) : null),
            show);
        }) : h('li', { class: 'vault-empty' }, h('p', { text: '何も入っていません。' }))),
      h('div', { class: 'btn-row vault-actions' },
        h('button', { type: 'button', class: 'btn btn-quiet', id: 'box-close', text: '閉じる', onclick: () => { received.items = null; ctx.rerender('#box-pass'); } }))));
  }
  append(main, ...parts);
}
