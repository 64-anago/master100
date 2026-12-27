# 百人一首マスター

百人一首を覚えるためのWebアプリです。スマートフォン、タブレット、パソコンで使え、公開版はホーム画面に追加してオフラインでも使えます。

## できること

| 機能 | 内容 |
|---|---|
| 歌の選択 | 個別チェック、プリントの17首・一字決まり・大山札などの一括選択、タグ |
| ペア暗記 | 上の句と下の句のフラッシュカード。ヒントとメモ、間違えた札の即復習 |
| 早押し特訓 | むすめふさほせの4択。反応時間と自己ベストを記録 |
| 大山札特訓 | 1文字ずつ表示し、紛らわしい札から選ぶ |
| 実践読み上げ | 音声または字幕で読み、最大9枚の札から取る |
| 今日の復習 | 覚えてから72時間以上たった札と、3回以上間違えた札 |
| 百人一首マップ | 100首の進み具合を色で表示 |
| 設定 | バックアップと復元、読み上げ速度 |

## 使い始める

Node.js 20.19以上、または22.12以上が必要です。

```bash
npm install
npm run dev
```

表示されたURL（通常は http://localhost:5173/ ）を開きます。

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバー |
| `npm test` | 保存処理のテスト |
| `npm run build` | 公開用ファイルを `dist/` に作成 |
| `npm run preview` | `dist/` を手元で確認（http://localhost:4173/ ） |
| `npm run voices` | VOICEVOXの声の一覧 |
| `npm run audio -- 番号` | 100首の音声を作成 |

## データ

| ファイル | 内容 |
|---|---|
| `src/data/poems.json` | 100首の本文、語呂合わせ、解説 |
| `src/data/sheet.json` | 配布プリントの17首（初期チェック） |
| `src/data/yomi.json` | 読み上げ用の表記（現代の読み） |

同じ歌番号は `poems.json` が優先されます。

学習記録とメモは、端末のブラウザ内（IndexedDB と localStorage）に保存されます。端末どうしは同期しません。移すときは「設定・バックアップ」で書き出して復元します。

## 音声を作る（任意）

音声ファイルがない場合は、端末の読み上げ音声を使います。

1. [VOICEVOX](https://voicevox.hiroshiba.jp/) をインストールして起動します。
2. `npm run voices` で声の番号を調べます。
3. `npm run audio -- 番号` を実行します。`public/audio/kami/` と `public/audio/shimo/` に上の句・下の句の音声が各100首分できます。
4. `npm run build` で公開用ファイルを作り直します。

「接続できません」と出る場合は、VOICEVOXが起動し終わっているか確認し、`curl http://127.0.0.1:50021/version` を試してください。接続先が違うときは `VOICEVOX_URL=http://127.0.0.1:番号 npm run voices` のように指定します。

音声には「VOICEVOX:声の名前」のクレジットが必要です（読み上げ画面に表示されます）。公開する前に、使う声の利用規約を確認してください。

## HTTPSで公開する

オフライン対応は、HTTPSで公開した場合（と手元の `localhost`）で働きます。公開したページは、URLを知っている人なら誰でも開けます。

### 方法A：Netlify Drop（手軽）

1. `npm run build` を実行します。
2. [Netlify Drop](https://app.netlify.com/drop) を開き、`dist` フォルダをドラッグします。
3. 表示された `https://～.netlify.app` のURLを開いて確認します。サイトを残すには無料アカウントでの登録が必要です。

更新するときは、ビルドし直して、そのサイトの「Deploys」画面に `dist` をドラッグします。新しいサイトを作るとURLが変わり、学習記録は引き継がれません。

### 方法B：GitHub Pages（pushで自動公開）

無料プランでは、リポジトリを公開（Public）にする必要があります。

1. GitHubにリポジトリを作ります。
2. **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を選びます。
3. `.github/workflows/deploy.yml` を次の内容で作ります。

```yaml
name: Deploy to GitHub Pages
on:
  push:
    branches: ['main', 'master']
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version: lts/*
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: actions/configure-pages@45bfe0192ca1faeb007ade9deae92b16b8254a0d # v6.0.0
      - uses: actions/upload-pages-artifact@fc324d3547104276b827a68afc52ff2a11cc49c9 # v5.0.0
        with:
          path: ./dist
      - uses: actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346 # v5.0.1
```

4. コミットして push します。`package-lock.json`、`src/data/poems.json`、作成した `public/audio/` も含めてください。

```bash
git add .
git commit -m "公開設定を追加"
git remote add origin https://github.com/ユーザー名/リポジトリ名.git   # 初回のみ
git push -u origin HEAD
```

5. **Actions** タブで成功を確認します。URLは `https://ユーザー名.github.io/リポジトリ名/` です。

`vite.config.js` は `base: './'` にしてあるので、リポジトリ名に合わせた変更は不要です。

## 端末のホーム画面に追加する

- **Android（Chrome）:** 公開URLを開き、メニューから「ホーム画面に追加」または「アプリをインストール」を選びます。
- **iPad（Safari）:** 公開URLを開き、共有ボタンから「ホーム画面に追加」を選びます。

追加したアイコンから一度開き、そのあと機内モードでも起動できるか確認してください。iPadでは、Safariとホーム画面のアプリで学習記録が別になることがあるので、追加したあとはアイコンから使ってください。

更新を公開したあとは、インターネットにつないだ状態でアプリを開き、一度閉じてから開き直すと反映されます。
