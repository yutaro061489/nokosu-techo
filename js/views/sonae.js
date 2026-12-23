// 備え：いざというときに、家族や仲間が困らないための機能を並べる（前の版の機能はすべてここから開ける）

import { h, append, icon, SHARE_MODE } from '../dom.js';
import { pageHead, progressBar } from '../components.js';
import { overallProgress, disclosureWarnings, backupReminder, isAnswered } from '../logic.js';
import { NOTE_SETS, questionById } from '../questions.js';
import { phoneProgress } from './phone.js';

export function sonaeRow({ href, title, sub, bar, id }) {
  return h('li', null, h('a', { class: 'list-row sonae-row', href, id },
    h('span', { class: 'list-row-text' },
      h('span', { class: 'list-row-title', text: title }),
      sub ? h('span', { class: 'sonae-sub', text: sub }) : null,
      bar != null ? progressBar(bar, 'goal-bar') : null),
    h('span', { class: 'list-row-chevron', 'aria-hidden': 'true' }, icon('chevron'))));
}

// 3つの段は、写真の帯を上にのせたカードにする（2026-12-14「備えにも写真と色の雰囲気を広げて」）
// 2026-12-17「レベル1・2 とか消して」→ 札はやめ、写真の大きな数字だけで段を見せる（読み上げは「1段目」）
function levelCard(id, n, title, photo, ...rows) {
  return h('section', { class: 'group lv-card', 'aria-labelledby': id },
    h('div', { class: 'lv-photo' },
      h('img', { class: 'lv-img', src: photo, alt: '', decoding: 'async' }),
      h('span', { class: 'lv-shade', 'aria-hidden': 'true' }),
      // 段の番号を写真の右下に大きく（1→2→3 と順に進む段なので）。読み上げは見出しの「1段目」で足りる
      h('span', { class: 'lv-num', 'aria-hidden': 'true', text: String(n) }),
      h('h2', { class: 'lv-title', id },
        h('span', { class: 'visually-hidden', text: `${n}段目${title ? '　' : ''}` }),
        title ? h('span', { text: title }) : null)),
    h('ul', { class: 'group-body list' }, rows));
}

export function renderSonae(main, ctx) {
  const state = ctx.store.state;
  const o = overallProgress(state.answers);
  const people = Array.isArray(state.answers['family.people']) ? state.answers['family.people'] : [];
  const digital = state.digital.items.length;
  const letters = state.letters.length;
  const warn = o.answered > 0 ? disclosureWarnings(state).filter((w) => w.level === 'warn').length : 0;
  const backup = SHARE_MODE ? null : backupReminder(state);
  const box = state.vault.box;
  // 1段目「残したいことと伝えたいこと」（2026-12-11 の打ち合わせの3段階。名前は 12/17 に変更）
  const lv1 = NOTE_SETS.find((x) => x.id === 'level1');
  const lv1qs = lv1.ids.map(questionById).filter(Boolean);
  const lv1done = lv1qs.filter((q) => isAnswered(q, state.answers[q.id])).length;
  const heading = (id, text) => h('h2', { class: 'goal-group-title', id, text });
  const row = sonaeRow;
  // レベル3：法的に有効な遺言（作り方の紹介と、相談の前にそろえること）
  const WILL_SUB = { holograph: '自筆の遺言書があります', notarial: '公正証書遺言があります', planning: 'これから書く予定です' };
  const willSub = WILL_SUB[state.answers['will.exists']] || '作り方と、相談の前にそろえること';

  // 上は「これから」と同じ紺の舞台。1つめの段のカードが舞台に重なる
  const head = pageHead('備え');
  head.classList.add('top-stage');
  // スマホの鍵：このアプリの前提の目的なので、3つの段より上に置く（2026-12-19）
  const ph = phoneProgress(state);
  append(main,
    head,
    // 12/19「写真いりのC」：3つの段と同じ、写真の帯つきのカード（段ではないので大きな数字は置かない）
    h('section', { class: 'group lv-card phone-entry', 'aria-labelledby': 'phone-entry-title' },
      h('div', { class: 'lv-photo' },
        h('img', { class: 'lv-img', src: 'img/photo-digital.jpg', alt: '', decoding: 'async' }),
        h('span', { class: 'lv-shade', 'aria-hidden': 'true' }),
        h('h2', { class: 'lv-title', id: 'phone-entry-title', text: 'スマホの鍵' })),
      h('ul', { class: 'group-body list' },
        row({ href: '#/phone', id: 'phone-link', title: '家族に番号と連絡先を渡す', sub: `${ph.total}つの準備のうち${ph.done}つ`, bar: ph.done / ph.total }))),
    levelCard('lv1-title', 1, null, 'img/covers/person-3.jpg',
      row({ href: '#/note/level1', id: 'lv1-link', title: lv1.name, sub: `${lv1qs.length}問のうち${lv1done}問`, bar: lv1qs.length ? lv1done / lv1qs.length : 0 })),
    levelCard('lv2-title', 2, null, 'img/covers/person-1.jpg',
      row({ href: '#/note', title: '手帖', sub: `${o.total}問のうち${o.answered}問`, bar: o.total ? o.answered / o.total : 0 }),
      row({ href: '#/note/family', title: '大切な人', sub: people.length ? `家族・友人・仲間 ${people.length}人` : '家族・友人・仲間' }),
      row({ href: '#/vault', title: '安心ボックス', sub: box ? 'パスワードをしまってあります' : 'パスワード・スマホの番号' }),
      row({ href: '#/digital', title: 'デジタル', sub: digital ? `サービス ${digital}件` : 'スマホ・ネットのサービス' }),
      row({ href: '#/letters', title: '手紙', sub: letters ? `${letters}通` : null })),
    levelCard('lv3-title', 3, '法的に有効な遺言', 'img/covers/try-2.jpg',
      row({ href: '#/will', id: 'lv3-link', title: '遺言書を作る', sub: willSub })),
    h('section', { class: 'group', 'aria-labelledby': 'give-title' },
      heading('give-title', '渡す・見せる'),
      h('ul', { class: 'group-body list' },
        row({ href: '#/disclosure', title: '誰に・いつ見せるか', sub: warn ? `確認が${warn}件` : null }),
        row({ href: '#/export', title: '印刷・控え', sub: backup ? (backup.never ? '控えをまだ保存していません' : '半年以上、控えを保存していません') : null }),
        row({ href: '#/navi', title: 'ご家族の方へ' }))),
    h('section', { class: 'group', 'aria-label': 'そのほか' },
      h('ul', { class: 'group-body list' },
        row({ href: '#/settings', title: '設定' }),
        row({ href: '#/guide', title: '使い方' }))),
  );
}
