// 備え：いざというときに、家族や仲間が困らないための機能を並べる（前の版の機能はすべてここから開ける）

import { h, append, icon, SHARE_MODE } from '../dom.js';
import { pageHead, progressBar } from '../components.js';
import { overallProgress, disclosureWarnings, backupReminder } from '../logic.js';

function row({ href, title, sub, bar, id }) {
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

  append(main,
    pageHead('備え'),
    h('section', { class: 'group', 'aria-label': '書いておくこと' },
      h('ul', { class: 'group-body list' },
        row({ href: '#/note', title: '手帖', sub: `${o.total}問のうち${o.answered}問`, bar: o.total ? o.answered / o.total : 0 }),
        row({ href: '#/note/family', title: '大切な人', sub: people.length ? `家族・友人・仲間 ${people.length}人` : '家族・友人・仲間' }),
        row({ href: '#/vault', title: '安心ボックス', sub: box ? 'パスワードをしまってあります' : 'パスワード・スマホの番号' }),
        row({ href: '#/digital', title: 'デジタル', sub: digital ? `サービス ${digital}件` : 'スマホ・ネットのサービス' }),
        row({ href: '#/letters', title: '手紙', sub: letters ? `${letters}通` : null }))),
    h('section', { class: 'group', 'aria-label': '渡す・見せる' },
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
