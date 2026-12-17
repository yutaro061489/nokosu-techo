import { h, append } from '../dom.js';
import { pageHead } from '../components.js';

const MERITS = [
  { title: '目標を一歩ずつ', text: '行きたい場所や会いたい人を書いて、進めた一歩に印を付けていきます。' },
  { title: '備えは3段階で', text: 'まずは残したいことと伝えたいことの7問から。くわしい手帖、法的に有効な遺言へと進めます。' },
  { title: '見せる相手と時期を選べる', text: '人ごと・項目ごとに選べて、見え方をその場で確かめられます。' },
  { title: '家族の手続きまで', text: '書いた口座や保険、仲間の集まりから、ご家族がすることのリストができます。' },
];

const STEPS = [
  { img: 'guide-1', text: '「これから」のいちばん上に、目標ごとの「次の一歩」が写真といっしょに大きく出ます。数秒ごとに次の目標へ切り替わり、指でめくることもできます。進めたら「進めた」を押します。' },
  { img: 'guide-2', text: '目標は4種類（行きたい場所・会いたい人・やってみたいこと・続けたいこと）で、写真の表紙で並びます。目標の画面の「表紙を変える」で写真を選べます。自分の写真も使えます（この端末の中だけにしまいます）。書くことに迷ったら「例から選ぶ」を押してください。' },
  { img: 'guide-3', text: '「備え」は3段階です。写真の大きな数字が段の順番です。1は残したいことと伝えたいことの7問、2は手帖・安心ボックスなど、3は法的に有効な遺言の作り方と、相談の前にそろえることです。' },
  { img: 'guide-4', text: '質問は1問ずつ答えられます。答えにくい質問は「あとで」で飛ばせます。入力した内容は自動で保存されます。', note: { title: '番号や暗証番号は書きません', text: '口座は「〇〇銀行に口座がある」と、あることだけ書けば十分です。パスワードは手帖には書かず、合言葉で鍵をかける「安心ボックス」にしまえます。' } },
  { img: 'guide-5', text: '「誰に・いつ見せるか」で、人ごとに見せる時期を選びます。「見え方を確かめる」を開くと、その人が見る内容だけが表示され、そのまま「受け渡しシート」として印刷できます。' },
  { img: 'guide-6', text: 'もしものときは、ご家族が画面下の「ご家族へ」を開いて亡くなった日を入れます。仲間に知らせることや、期限つきの手続きのリストができ、終わったものに印をつけられます。' },
];

const FAQ = [
  { q: '暗証番号を忘れたら？', a: 'ロックしたままでは開けず、手帖を消すしかありません。番号は紙に書いて、通帳などと同じ場所に置いてください。データの控え（ファイル）があれば、消したあとで戻せます。' },
  { q: 'この手帖に法的な効力はありますか？', a: 'ありません。財産の分け方を決めたい場合は遺言書を作ってください。「備え」の3段目「法的に有効な遺言」に、公式の2つの作り方と、相談の前に手帖でそろえることをまとめています。遺言書があるか、どこにあるかを手帖に書いておくと、ご家族が見つけやすくなります。' },
  { q: '家族もアプリを入れる必要がありますか？', a: 'いりません。「誰に・いつ見せるか」の人ごとの欄で「見え方を確かめる」を開き、受け渡しシートを印刷して渡すか、「ファイルで渡す」で送れます。ファイルは届いたときに読めるので、亡くなったあとに渡したいものは印刷して封をするのがおすすめです。' },
  { q: 'データはどこに保存されますか？', a: 'お使いの端末のブラウザの中だけです。運営者を含め、ほかの人には送られません。機種を変える前やブラウザの履歴を消す前には、「印刷・控え」からデータを書き出してください。' },
  { q: 'パスワードはどこにしまえばいいですか？', a: '「安心ボックス」にしまってください。合言葉で鍵をかけて、この端末の中だけに保存します。合言葉は信頼できる人に伝えておいてください。合言葉を忘れると、誰も開けられません。' },
];

export function renderGuide(main) {
  append(main,
    pageHead('使い方', null),

    h('section', { class: 'guide-sec', 'aria-labelledby': 'merit-title' },
      h('h2', { class: 'guide-h2', id: 'merit-title', text: 'できること' }),
      h('img', { class: 'guide-photo', src: 'img/hero.jpg', alt: 'ソファで母と娘がスマホをのぞきこんで笑っている', width: 1200, height: 670 }),
      h('div', { class: 'guide-merits' }, MERITS.map((m) => h('div', { class: 'guide-merit' },
        h('h3', { class: 'guide-pill', text: m.title }),
        h('p', { text: m.text }))))),

    h('section', { class: 'guide-sec', 'aria-labelledby': 'steps-title' },
      h('h2', { class: 'guide-h2', id: 'steps-title', text: '使いはじめるまで' }),
      h('ol', { class: 'guide-steps' }, STEPS.map((s, i) => h('li', { class: 'guide-step' },
        h('figure', { class: 'guide-shot' },
          h('img', { src: `img/${s.img}.png`, alt: `手順${i + 1}の画面`, width: 375, height: 667, loading: 'lazy' })),
        h('div', { class: 'guide-step-body' },
          h('span', { class: 'guide-num', 'aria-hidden': 'true', text: String(i + 1) }),
          h('p', { text: s.text }),
          s.note ? h('div', { class: 'guide-note' },
            h('p', { class: 'guide-note-title', text: s.note.title }),
            h('p', { text: s.note.text })) : null))))),

    h('div', { class: 'guide-cta' },
      h('a', { class: 'btn btn-primary', href: '#/home', text: 'はじめる' })),

    h('section', { class: 'guide-sec', 'aria-labelledby': 'faq-title' },
      h('h2', { class: 'guide-h2', id: 'faq-title', text: 'よくある質問' }),
      h('div', { class: 'guide-faq' }, FAQ.map((f) => h('details', { class: 'faq' },
        h('summary', { class: 'faq-q', text: f.q }),
        h('p', { class: 'faq-a', text: f.a }))))),
  );
}
