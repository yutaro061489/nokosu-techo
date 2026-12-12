// レベル3：法的に有効な遺言（2026-12-11 の打ち合わせの3段階の3段目）
// 手帖そのものには法的効力がないので、公式の2つの作り方と、相談の前に手帖でそろえられることを並べる。
// 法律事務所と一緒に作る仕組みは、まだ決まっていない（決まったらここに足す）。
// 下の作り方の説明は 2026-12-12 に法務省・日本公証人連合会のページで確かめた。費用や手続きが変わったら直す。

import { h, append } from '../dom.js';
import { pageHead } from '../components.js';
import { isAnswered } from '../logic.js';
import { QUESTIONS, questionById } from '../questions.js';
import { sonaeRow } from './sonae.js';

export const WILL_CHECKED = '2026年12月12日';

const MOJ = [
  { href: 'https://www.moj.go.jp/MINJI/01.html', text: '法務省「遺言書保管制度とは？」' },
  { href: 'https://www.moj.go.jp/MINJI/02.html', text: '法務省「遺言者の手続」' },
  { href: 'https://www.moj.go.jp/MINJI/03.html', text: '法務省「遺言書の様式等についての注意事項」' },
];
const KOSHONIN = [
  { href: 'https://www.koshonin.gr.jp/notary/ow02/2-q07', text: '日本公証人連合会「公正証書遺言とは、どのようなものですか？」' },
  { href: 'https://www.koshonin.gr.jp/notary/ow02/2-q19', text: '日本公証人連合会「公正証書遺言と自筆証書遺言には、どのような違いがありますか？」' },
];

export const WILL_WAYS = [
  {
    id: 'holograph',
    title: '自分で書く（自筆証書遺言）',
    points: [
      '全文・日付・氏名を自分で書き、印を押します。日付は「〇月吉日」ではなく、日まで書きます。',
      '財産の一覧（財産目録）は、パソコンや通帳のコピーでも作れます。その場合は、一覧のすべてのページに署名と押印が要ります。',
      '法務局に預けられます。手数料は1通3,900円で、本人が出向いて申請します（代理や郵送はできません）。',
      '法務局に預けると、家庭裁判所の検認がいりません。申請のときに希望すれば、亡くなったことが確かめられたとき、指定した人（3名まで）に知らせが届きます。',
      '法務局は形式を確かめますが、中身が有効かどうかは保証しません。中身の相談にも応じていません。',
    ],
    sources: MOJ,
  },
  {
    id: 'notarial',
    title: '公証役場で作る（公正証書遺言）',
    points: [
      '公証人が作り、証人2人が立ち会います。',
      '家庭裁判所の検認がいりません。',
      '原本は公証役場に保管されます。',
    ],
    sources: KOSHONIN,
  },
];

/** 相談の前に、手帖でそろえておくこと（ids か cat のどちらかで設問を指す） */
export const WILL_PREP = [
  { id: 'exists', title: '遺言書があるか・どこにあるか', ids: ['will.exists', 'will.storage', 'will.place'], href: '#/note/will' },
  { id: 'money', title: 'お金と財産', cat: 'money', href: '#/note/money' },
  { id: 'people', title: '家族・大切な人', ids: ['family.people'], href: '#/note/family' },
  { id: 'wish', title: '財産への気持ちと、形見分けの希望', ids: ['will.wish', 'words.keepsakes'], href: '#/note/will' },
  { id: 'expert', title: '相談している専門家', ids: ['will.expert'], href: '#/note/will' },
];

export function willPrepProgress(answers) {
  return WILL_PREP.map((p) => {
    const qs = p.cat ? QUESTIONS.filter((q) => q.cat === p.cat) : p.ids.map(questionById).filter(Boolean);
    const done = qs.filter((q) => isAnswered(q, answers[q.id])).length;
    return { ...p, done, total: qs.length };
  });
}

const sources = (list) => h('div', { class: 'will-sources' },
  h('p', { class: 'will-sources-title', text: '出典' }),
  h('ul', null, list.map((s) => h('li', null, h('a', { href: s.href, target: '_blank', rel: 'noopener', text: s.text })))));

export function renderWill(main, ctx) {
  const prep = willPrepProgress(ctx.store.state.answers);
  append(main,
    h('p', { class: 'crumb' }, h('a', { href: '#/sonae', text: '備えへ戻る', dataset: { back: '備え' } })),
    pageHead('法的に有効な遺言'),
    h('div', { class: 'will-intro' },
      h('p', { text: 'この手帖に書いたことには、法的な効力がありません。財産の分け方を決めるには、法律の決まりに沿った遺言書が要ります。' }),
      h('p', { text: '法律事務所と一緒に作れる仕組みを準備しています。それまでは、手帖でそろえられることから始めてください。' })),

    h('section', { class: 'group', 'aria-labelledby': 'will-prep-title' },
      h('h2', { class: 'goal-group-title', id: 'will-prep-title', text: '相談の前に、手帖でそろえること' }),
      h('ul', { class: 'group-body list', id: 'will-prep' }, prep.map((p) => sonaeRow({
        href: p.href, title: p.title, sub: `${p.total}問のうち${p.done}問`, bar: p.total ? p.done / p.total : 0,
      })))),
    h('div', { class: 'btn-row will-actions' },
      h('a', { class: 'btn btn-primary', href: '#/note/will', id: 'will-answer', text: '相続・遺言の質問に答える' }),
      h('a', { class: 'btn btn-quiet', href: '#/export', text: '相談に持っていく控えを印刷する' })),

    h('section', { class: 'group', 'aria-labelledby': 'will-ways-title' },
      h('h2', { class: 'goal-group-title', id: 'will-ways-title', text: '公式の2つの作り方' }),
      WILL_WAYS.map((w) => h('div', { class: 'will-way', id: `will-${w.id}` },
        h('h3', { class: 'will-way-title', text: w.title }),
        h('ul', { class: 'will-points' }, w.points.map((t) => h('li', { text: t }))),
        sources(w.sources)))),
    h('p', { class: 'will-checked', text: `${WILL_CHECKED}に、上の公式のページで確かめた内容です。費用や手続きは変わることがあるので、作る前に法務局・公証役場で確かめてください。` }),
  );
}
