// 備え：いざというときに、家族や仲間が困らないための機能を並べる（前の版の機能はすべてここから開ける）

import { h, append, icon, SHARE_MODE } from '../dom.js';
import { pageHead, progressBar } from '../components.js';
import { overallProgress, disclosureWarnings, backupReminder, isAnswered } from '../logic.js';
import { NOTE_SETS, questionById } from '../questions.js';

export function sonaeRow({ href, title, sub, bar, id }) {
  return h('li', null, h('a', { class: 'list-row sonae-row', href, id },
    h('span', { class: 'list-row-text' },
      h('span', { class: 'list-row-title', text: title }),
      sub ? h('span', { class: 'sonae-sub', text: sub }) : null,
      bar != null ? progressBar(bar, 'goal-bar') : null),
    h('span', { class: 'list-row-chevron', 'aria-hidden': 'true' }, icon('chevron'))));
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
  // レベル1：葬儀のことと、伝えたいことばだけを先に（2026-12-11 の打ち合わせの3段階）
  const lv1 = NOTE_SETS.find((x) => x.id === 'level1');
  const lv1qs = lv1.ids.map(questionById).filter(Boolean);
  const lv1done = lv1qs.filter((q) => isAnswered(q, state.answers[q.id])).length;
  const heading = (id, text) => h('h2', { class: 'goal-group-title', id, text });
  const row = sonaeRow;
  // レベル3：法的に有効な遺言（作り方の紹介と、相談の前にそろえること）
  const WILL_SUB = { holograph: '自筆の遺言書があります', notarial: '公正証書遺言があります', planning: 'これから書く予定です' };
  const willSub = WILL_SUB[state.answers['will.exists']] || '作り方と、相談の前にそろえること';

  append(main,
    pageHead('備え'),
    h('section', { class: 'group', 'aria-labelledby': 'lv1-title' },
      heading('lv1-title', 'レベル1　まずはここから'),
      h('ul', { class: 'group-body list' },
        row({ href: '#/note/level1', id: 'lv1-link', title: lv1.name, sub: `${lv1qs.length}問のうち${lv1done}問`, bar: lv1qs.length ? lv1done / lv1qs.length : 0 }))),
    h('section', { class: 'group', 'aria-labelledby': 'lv2-title' },
      heading('lv2-title', 'レベル2　くわしく'),
      h('ul', { class: 'group-body list' },
        row({ href: '#/note', title: '手帖', sub: `${o.total}問のうち${o.answered}問`, bar: o.total ? o.answered / o.total : 0 }),
        row({ href: '#/note/family', title: '大切な人', sub: people.length ? `家族・友人・仲間 ${people.length}人` : '家族・友人・仲間' }),
        row({ href: '#/vault', title: '安心ボックス', sub: box ? 'パスワードをしまってあります' : 'パスワード・スマホの番号' }),
        row({ href: '#/digital', title: 'デジタル', sub: digital ? `サービス ${digital}件` : 'スマホ・ネットのサービス' }),
        row({ href: '#/letters', title: '手紙', sub: letters ? `${letters}通` : null }))),
    h('section', { class: 'group', 'aria-labelledby': 'lv3-title' },
      heading('lv3-title', 'レベル3　法的に有効な遺言'),
      h('ul', { class: 'group-body list' },
        row({ href: '#/will', id: 'lv3-link', title: '遺言書を作る', sub: willSub }))),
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
