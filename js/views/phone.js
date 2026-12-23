// スマホの鍵（2026-12-19）
// 「亡くなったとき、携帯を開くまでに2〜3週間から1か月かかる。開けないと連絡できない人がいっぱいいる。
//  ロックを開くメカニズムを明確にしたい」→ 案1（紙での準備を主役に）と案2（安心ボックスを預ける）。
// このアプリの中身はこの端末の中にしかなく、スマホにロックがかかると家族は見られない。
// だから、番号と連絡先は、紙と、前もって渡したファイルで届ける。
// 法律事務所に預ける形（案3）も、預ける相手に事務所を書けば、同じファイルで預けられる（事務所側の流れは未定）。

import { h, append, announce, printContent } from '../dom.js';
import { photoHead, notice, renderSheet } from '../components.js';
import { phoneSteps, boxStale, ownerName, getPeople, formatDateJa, todayKey, buildSendoffContent, sendoffCount } from '../logic.js';
import { boxHtml, sheetHtml, shareOrSave } from '../sheet-file.js';

const dayOf = (iso) => (iso ? formatDateJa(todayKey(new Date(iso))) : '');

/** 財布に入るカード。番号そのものは載せず、置き場所と預け先だけ */
export function spareKeyCard(state) {
  const k = state.digital.spareKey;
  const owner = ownerName(state);
  const holder = state.vault.box ? state.vault.handedTo : '';
  return h('div', { class: 'spare-card' },
    h('p', { class: 'spare-card-title' }, h('span', { class: 'spare-card-seal', 'aria-hidden': 'true', text: '鍵' }), 'スマホのスペアキー'),
    h('dl', { class: 'spare-card-dl' },
      h('div', null, h('dt', { text: '端末' }), h('dd', { text: k.device || '（未記入）' })),
      h('div', null, h('dt', { text: '解除方法の置き場所' }), h('dd', { text: k.unlockHint || '（未記入）' })),
      holder ? h('div', null, h('dt', { text: '安心ボックスを預けた相手' }), h('dd', { text: holder })) : null,
      k.contact ? h('div', null, h('dt', { text: '困ったときの連絡先' }), h('dd', { text: k.contact })) : null),
    h('p', { class: 'spare-card-foot', text: owner ? `${owner}　next 手帖` : 'next 手帖' }));
}

function field(label, input) {
  return h('div', { class: 'field' }, h('label', { class: 'field-label', for: input.id, text: label }), input);
}
const textInput = (id, value, placeholder, onInput, maxlength = 100) => h('input', {
  class: 'input', type: 'text', id, value: value || '', placeholder, autocomplete: 'off', maxlength,
  oninput: (e) => onInput(e.target.value),
});

let shownRatio = 0;

export function renderPhone(main, ctx) {
  const { store } = ctx;
  const st = () => store.state;

  // 上：写真に、4つのうちいくつ済んだか（これからの目標と同じ、数字と黄色い棒）
  // 2026-12-19「写真いりのC」：上に写真、4つの準備は1枚の白い紙に
  // 12/21「済じゃないほうがいい」→ 済んだら、数字が青い丸の ✓ に（ほかの画面の一歩と同じ）
  const num = h('span', { class: 'top-stage-num' });
  const fill = h('span', { class: 'top-stage-fill' });
  const head = photoHead('スマホの鍵', 'img/photo-digital.jpg', h('div', { class: 'top-stage-progress' }, num, h('span', { class: 'top-stage-bar', 'aria-hidden': 'true' }, fill)));

  const steps = [];
  const step = (n, title, ...body) => {
    const mark = h('span', { class: 'phone-step-mark', 'aria-hidden': 'true', text: String(n) });
    const sr = h('span', { class: 'visually-hidden' });
    const titleId = `phone-step-${n}`;
    const el = h('li', { class: 'phone-step', 'aria-labelledby': titleId },
      h('div', { class: 'phone-step-head' }, mark,
        h('h2', { class: 'phone-step-title', id: titleId }, sr, h('span', { text: title }))),
      ...body);
    steps.push({ el, mark, sr, n });
    return el;
  };

  const refresh = (first = false) => {
    const s = phoneSteps(st());
    const done = s.filter((x) => x.done).length;
    s.forEach((x, i) => {
      const o = steps[i];
      o.el.classList.toggle('is-done', x.done);
      o.mark.textContent = x.done ? '✓' : String(o.n);
      o.sr.textContent = `${o.n}つめ${x.done ? '（済み）' : ''}　`;
    });
    num.textContent = `${done} / ${s.length}`;
    num.setAttribute('aria-label', `${s.length}つの準備のうち${done}つ済み`);
    const ratio = done / s.length;
    fill.style.setProperty('--from', String(first ? shownRatio : ratio));
    fill.style.setProperty('--to', String(ratio));
    shownRatio = ratio;
    boxState();
  };
  // カードの見本は、書いた内容でその場で描き直す
  const cardBox = h('div', { class: 'spare-preview', 'aria-label': 'カードの見本' });
  const save = (fn) => { store.update(fn); cardBox.replaceChildren(spareKeyCard(st())); refresh(); };

  // ── 1：番号を紙に書いて封筒に ──
  const k = st().digital.spareKey;
  const s1 = step(1, '番号を紙に書いて封筒にしまう',
    h('p', { class: 'phone-step-text', text: 'スマホを開ける番号を紙に書き、封をして、家族に分かる場所にしまいます。アプリには番号を書きません。' }),
    h('div', { class: 'field-grid' },
      field('端末の名前', textInput('phone-device', k.device, '例：iPhone（黒いケース）', (v) => save((s) => { s.digital.spareKey.device = v; }), 60)),
      field('封筒の置き場所', textInput('phone-hint', k.unlockHint, '例：寝室の金庫の中', (v) => save((s) => { s.digital.spareKey.unlockHint = v; }))),
    ));

  // ── 2：財布に入れるカード ──
  const printedLine = h('p', { class: 'phone-step-state', role: 'status' });
  const showPrinted = () => { const at = st().digital.spareKey.printedAt; printedLine.textContent = at ? `${dayOf(at)}に印刷しました` : ''; };
  const s2 = step(2, '財布に入れるカードを印刷する',
    h('p', { class: 'phone-step-text', text: '封筒の置き場所を書いたカードです。番号そのものは載りません。' }),
    h('div', { class: 'field-grid' },
      field('困ったときの連絡先（なくてもよい）', textInput('phone-contact', k.contact, '例：長女 花子', (v) => save((s) => { s.digital.spareKey.contact = v; }), 60))),
    cardBox,
    h('button', {
      type: 'button', class: 'btn btn-primary needs-print', id: 'phone-print',
      onclick: () => {
        store.update((s) => { s.digital.spareKey.printedAt = new Date().toISOString(); }, { immediate: true, meta: true });
        showPrinted();
        refresh();
        printContent(h('div', { class: 'print-cards' }, spareKeyCard(st()), spareKeyCard(st())), 'card');
      },
    }, h('span', { text: 'カードを印刷' })),
    printedLine);

  // ── 3：安心ボックスを預ける ──
  const boxSlot = h('div', { class: 'phone-box' });
  const boxState = () => {
    const v = st().vault;
    if (!v.box) return;
    const line = boxSlot.querySelector('.phone-step-state');
    const warn = boxSlot.querySelector('.phone-box-warn');
    if (line) line.textContent = v.handedAt ? `${dayOf(v.handedAt)}に渡しました${v.handedTo ? `（${v.handedTo}）` : ''}` : '';
    if (warn) warn.textContent = boxStale(st()) ? '渡したあとで中身を変えました。新しいファイルを渡し直してください。' : '';
  };
  const people = getPeople(st());
  const holders = st().vault.holders.map((id) => people.find((p) => p.id === id)?.name).filter(Boolean);
  if (!st().vault.box) {
    append(boxSlot,
      h('p', { class: 'phone-step-text', text: '先に安心ボックスを作り、スマホの番号やパスワードをしまってください。' }),
      h('a', { class: 'btn btn-secondary', href: '#/vault', text: '安心ボックスを開く' }));
  } else {
    append(boxSlot,
      field('預ける相手', textInput('phone-handed-to', st().vault.handedTo, '例：長女 花子、〇〇法律事務所', (v) => save((s) => { s.vault.handedTo = v.trim().slice(0, 60); }), 60)),
      h('p', { class: 'phone-step-text' },
        holders.length ? `合言葉を伝えてある人：${holders.join('、')}` : '合言葉を伝えてある人は、まだ選んでいません。',
        '　', h('a', { href: '#/vault', text: '安心ボックスで選ぶ' })),
      notice('important', '合言葉は、ファイルとは別に、口で伝えるか紙で渡してください。ファイルと同じところに書くと、誰でも開けてしまいます。'),
      h('button', {
        type: 'button', class: 'btn btn-primary needs-download', id: 'phone-box-send',
        onclick: async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          store.flush();
          const at = new Date().toISOString();
          const owner = ownerName(st());
          const openUrl = `${window.location.origin}${window.location.pathname}#/box`;
          const html = boxHtml({ box: st().vault.box, owner, at, openUrl });
          const result = await shareOrSave(html, `next手帖_安心ボックス${owner ? `_${owner.replace(/[\\/:*?"<>|]/g, '')}` : ''}.html`, '安心ボックス（next 手帖）');
          btn.disabled = false;
          if (result === 'cancel') return;
          store.update((s) => { s.vault.handedAt = at; }, { immediate: true, meta: true });
          refresh();
          announce(result === 'saved' ? 'ファイルを保存しました。預ける相手に渡してください。' : 'ファイルを渡しました');
        },
      }, h('span', { text: 'ファイルで渡す' })),
      h('p', { class: 'phone-step-state', role: 'status' }),
      h('p', { class: 'field-warn phone-box-warn', role: 'alert' }));
  }
  const s3 = step(3, '安心ボックスを預ける',
    h('p', { class: 'phone-step-text', text: 'スマホやほかのパスワードをしまった安心ボックスを、鍵をかけたままファイルにして、信頼できる人や事務所に預けます。合言葉を知っている人しか開けません。' }),
    boxSlot);

  // ── 4：連絡してほしい人を紙で ──
  // 12/23 監査：手帖ぜんぶの受け渡しシートではなく、連絡してほしい人と見送りの希望だけを1枚にして渡す
  const cnt = sendoffCount(st());
  const sheetLine = h('p', { class: 'phone-step-state', role: 'status' });
  const showSheet = () => { const at = st().settings.lastSheetAt; sheetLine.textContent = at ? `${dayOf(at)}に作りました` : ''; };
  const sendoffSheet = () => renderSheet(buildSendoffContent(st()), { ownerName: ownerName(st()), kind: 'sendoff' });
  const markSheet = () => { store.update((s) => { s.settings.lastSheetAt = new Date().toISOString(); }, { immediate: true, meta: true }); showSheet(); refresh(); };
  const s4 = step(4, '連絡してほしい人を紙で渡す',
    h('p', { class: 'phone-step-text', text: '仲間の集まりと中心の人、知らせてほしい範囲、見送りの希望を、1枚のシートにして家族に渡します。スマホが開かなくても連絡できます。' }),
    ...(cnt.communities + cnt.people === 0
      ? [h('p', { class: 'phone-step-text', id: 'phone-sheet-empty', text: '連絡してほしい人が、まだ書かれていません。先に、仲間の集まりと中心の人を書いてください。' }),
        h('a', { class: 'btn btn-secondary', href: '#/note/level1', text: '仲間の集まりを書く' })]
      : [h('p', { class: 'phone-step-text', id: 'phone-sheet-count', text: `いま書かれているのは、仲間の集まり${cnt.communities}つ、家族や大切な人${cnt.people}人です。` }),
        h('div', { class: 'btn-row' },
          h('button', { type: 'button', class: 'btn btn-primary needs-print', id: 'phone-sheet-print',
            onclick: () => { markSheet(); printContent(sendoffSheet(), 'sheet'); } }, h('span', { text: '印刷する' })),
          h('button', { type: 'button', class: 'btn btn-secondary needs-download', id: 'phone-sheet-send',
            onclick: async (e) => {
              const btn = e.currentTarget; btn.disabled = true; store.flush();
              const title = '連絡してほしい人のシート';
              const owner = ownerName(st());
              const result = await shareOrSave(sheetHtml(sendoffSheet(), title), `next手帖_連絡してほしい人${owner ? `_${owner.replace(/[\\/:*?"<>|]/g, '')}` : ''}.html`, title);
              btn.disabled = false;
              if (result === 'cancel') return;
              markSheet();
              announce(result === 'saved' ? 'ファイルを保存しました。家族に渡してください。' : 'ファイルを渡しました');
            } }, h('span', { text: 'ファイルで渡す' }))),
        h('p', { class: 'phone-step-text' }, '人ごとに見せる内容を分けて渡すときは、', h('a', { href: '#/disclosure', text: '受け渡しシート' }), 'から。')]),
    sheetLine);

  append(main,
    h('p', { class: 'crumb' }, h('a', { href: '#/sonae', text: '備えへ戻る', dataset: { back: '備え' } })),
    head,
    h('p', { class: 'phone-lead', text: 'このアプリの中身は、このスマホの中にあります。スマホにロックがかかると、家族はアプリを見られません。番号と連絡先は、紙とファイルで前もって渡しておきます。' }),
    h('ol', { class: 'phone-steps' }, s1, s2, s3, s4));
  cardBox.append(spareKeyCard(st()));
  showPrinted();
  showSheet();
  refresh(true);
}

/** 備えの一番上に出す行の数字 */
export function phoneProgress(state) {
  const s = phoneSteps(state);
  return { done: s.filter((x) => x.done).length, total: s.length };
}

