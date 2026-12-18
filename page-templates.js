export const pageTemplates = {
  "index": {
    "main": "\n    <div class=\"card songFilters\">\n      <input id=\"q\" aria-label=\"楽曲を検索\" class=\"input\" placeholder=\"曲名／ボカロP／ボカロで検索\" />\n      <div class=\"row\" style=\"margin-top:10px;\">\n        <div class=\"selectWrap\"><select id=\"sort\" aria-label=\"並べ替え\">\n  <option value=\"new\">新しい順</option>\n  <option value=\"old\">古い順</option>\n  <option value=\"kana\">かな順</option>\n</select></div>\n        <div class=\"selectWrap\"><select id=\"tag\" aria-label=\"タグ\">\n          <option value=\"\">タグ</option>\n        </select></div>\n        <div class=\"selectWrap\"><select id=\"genre\" aria-label=\"ジャンル\"><option value=\"\">ジャンル</option></select></div>\n        <div class=\"selectWrap\"><select id=\"feature\" aria-label=\"特徴\"><option value=\"\">特徴</option></select></div>\n      </div>\n      <p class=\"muted\" id=\"count\" role=\"status\"></p>\n    </div>\n     \n    <div id=\"list\" class=\"grid\"></div>\n  ",
    "title": "VOCALOG",
    "active": "songs",
    "description": "ボカロ曲を探す・知るための音楽情報サイト",
    "canonical": "https://vocalog.jp/"
  },
  "producers": {
    "main": "\n    <div class=\"card\">\n      <div class=\"producerControls\">\n        <div class=\"producerControl\">\n          <div class=\"selectWrap\"><select id=\"sort\" aria-label=\"並べ替え\"><option value=\"new\">新しい順</option><option value=\"old\">古い順</option><option value=\"kana\">かな順</option></select></div>\n        </div>\n        <div class=\"producerControl\">\n          <input id=\"q\" class=\"input\" aria-label=\"ボカロP検索\" placeholder=\"名前・別名で検索\" />\n        </div>\n      </div>\n      <p class=\"muted\" id=\"count\" role=\"status\"></p>\n    </div>\n    <div id=\"list\" class=\"grid\"></div>\n  ",
    "title": "ボカロP - VOCALOG",
    "active": "producers",
    "description": "VOCALOGのボカロP一覧。名前や別名で検索できます",
    "canonical": "https://vocalog.jp/producers.html"
  },
  "vocals": {
    "main": "\n    <div class=\"card\">\n      <input id=\"q\" aria-label=\"ボカロを検索\" class=\"input\" placeholder=\"名前・エンジンで検索\" />\n      <p class=\"muted\" id=\"count\" role=\"status\"></p>\n    </div>\n    <div id=\"list\" class=\"grid\"></div>\n  ",
    "title": "ボカロ - VOCALOG",
    "active": "vocals",
    "description": "VOCALOGのボカロ一覧。名前や音声合成エンジンで検索できます",
    "canonical": "https://vocalog.jp/vocals.html"
  },
  "history": {
    "main": "\n    <div class=\"card\">\n      <div class=\"row historyControls\">\n        <div class=\"selectWrap\"><select id=\"year\" aria-label=\"年で絞り込む\">\n          <option value=\"\">全ての年</option>\n        </select></div>\n        <input id=\"q\" aria-label=\"出来事を検索\" class=\"input\" placeholder=\"出来事を検索\" />\n      </div>\n      <p class=\"muted\" id=\"count\" role=\"status\"></p>\n    </div>\n\n    <div id=\"list\" class=\"grid\"></div>\n  ",
    "title": "歴史 - VOCALOG",
    "active": "history",
    "description": "VOCALOGのボカロ年表。年やキーワードで出来事を検索できます",
    "canonical": "https://vocalog.jp/history.html"
  },
  "new": {
    "main": "\n    <div class=\"card\">\n      <h2 class=\"title\" style=\"margin:0;\">新着</h2>\n      <p class=\"muted\" id=\"sub\"></p>\n    </div>\n\n    <section class=\"card\">\n      <h3 class=\"title\" style=\"margin:0;\">今月のおすすめ</h3>\n      <p class=\"muted\">今月追加の中からピックアップ</p>\n      <div id=\"weeklyPicks\" class=\"grid\"></div>\n    </section>\n\n    <section class=\"card\">\n      <h3 class=\"title\" style=\"margin:0;\">今月追加</h3>\n      <p class=\"muted\" id=\"weekCount\"></p>\n      <div id=\"weekList\" class=\"grid\"></div>\n    </section>\n\n    <section class=\"card\">\n      <div class=\"row\" style=\"align-items:center;\">\n        <h3 class=\"title\" style=\"margin:0;\">新着一覧</h3>\n      </div>\n      <p class=\"muted\">月ごとにまとめて表示</p>\n      <div id=\"archive\" class=\"list\"></div>\n    </section>\n\n  ",
    "title": "新着 - VOCALOG",
    "active": "new",
    "description": "VOCALOGに追加された新着曲と月ごとの履歴です",
    "canonical": "https://vocalog.jp/new.html"
  },
  "recommend": {
    "main": "\n    <section class=\"card\">\n      <h3 class=\"title\" style=\"margin:0;\">今月の新着おすすめ</h3>\n      <p class=\"muted\">今月追加の中から全体のおすすめに追加</p>\n      <div id=\"weeklyPicks\" class=\"grid\"></div>\n    </section>\n\n    <section class=\"card\">\n      <div class=\"row recommendControls\">\n        <h3 class=\"title\" style=\"margin:0;\">全体のおすすめ</h3>\n        <div class=\"selectWrap\"><select id=\"recTag\" aria-label=\"特徴で絞り込む\">\n          <option value=\"\" selected>特徴</option>\n        </select></div>\n      </div>\n      <p class=\"muted\" id=\"tagHint\" role=\"status\"></p>\n      <div id=\"tagList\" class=\"grid\"></div>\n    </section>\n\n  ",
    "title": "おすすめ - VOCALOG",
    "active": "recommend",
    "description": "VOCALOGのおすすめ曲を特徴で絞り込めます",
    "canonical": "https://vocalog.jp/recommend.html"
  },
  "request": {
    "main": "\n\n    <div class=\"card\">\n      <h2 class=\"title\">楽曲リクエスト</h2>\n\n      <p class=\"muted\">\n        ※お送りいただいた内容を確認のうえ、掲載を検討いたします（すべてのリクエストにお応えできるとは限りません）\n      </p>\n\n      <div class=\"links\" style=\"margin-top:12px;\">\n        <a class=\"link\" target=\"_blank\" rel=\"noopener\" href=\"https://forms.gle/RHHBJB7LUn1uF7kf7\">\n          リクエストフォーム\n        </a>\n      </div>\n    </div>\n\n\n  ",
    "title": "リクエスト - VOCALOG",
    "active": "request",
    "description": "VOCALOGへの掲載リクエスト窓口です",
    "canonical": "https://vocalog.jp/request.html"
  },
  "contact": {
    "main": "\n    <div class=\"card\">\n      <h2 class=\"title\">公式X</h2>\n      <p class=\"muted\">\n        毎月10曲の追加予定曲の予告や、サイトの使い方などを発信中<br>\n        お問い合わせは、XのDMまでご連絡ください</p>\n      <div class=\"links\">\n        <a class=\"link\" href=\"https://x.com/vocalog_jp\" target=\"_blank\" rel=\"noopener\">X（@vocalog_jp）</a>\n      </div>\n    </div>\n  ",
    "title": "お問い合わせ - VOCALOG",
    "active": "contact",
    "description": "VOCALOGのお問い合わせ窓口です",
    "canonical": "https://vocalog.jp/contact.html"
  }
}
