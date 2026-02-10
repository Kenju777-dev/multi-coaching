// VitePress 設定テンプレート
// apps/docs/.vitepress/config.ts として配置する
//
// 【カスタマイズポイント】
// - title: プロジェクト名に変更
// - description: プロジェクトの説明に変更
// - sidebar: 画面・機能に合わせてセクション追加
// - base: デプロイパスに合わせて変更（Azure Static Web Apps では通常 '/'）

import { defineConfig } from 'vitepress'

export default defineConfig({
  lang: 'ja-JP',
  title: '{プロジェクト名} 利用マニュアル',
  description: '{プロジェクト名}のシステム利用マニュアル',

  // Azure Static Web Apps のルートにデプロイする場合は '/'
  base: '/',

  themeConfig: {
    // ローカル検索（外部サービス不要）
    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '検索', buttonAriaLabel: '検索' },
          modal: {
            noResultsText: '該当する結果がありません',
            resetButtonTitle: 'リセット',
            footer: { selectText: '選択', navigateText: '移動', closeText: '閉じる' }
          }
        }
      }
    },

    // サイドバー
    sidebar: [
      {
        text: 'はじめに',
        items: [
          { text: 'システム概要', link: '/guide/overview' },
          { text: 'ログイン・ログアウト', link: '/guide/login' },
        ]
      },
      {
        text: '基本操作',
        items: [
          // 【画面ごとにページを追加】
          // { text: '{画面名}', link: '/guide/{画面スラグ}' },
        ]
      },
      {
        text: 'よくある質問',
        items: [
          { text: 'FAQ', link: '/guide/faq' },
        ]
      }
    ],

    // ナビゲーション
    nav: [
      { text: 'ホーム', link: '/' },
      { text: 'ガイド', link: '/guide/overview' },
    ],

    // フッター
    footer: {
      message: '{プロジェクト名} 利用マニュアル',
    },

    // 「前へ/次へ」リンクの日本語化
    docFooter: {
      prev: '前のページ',
      next: '次のページ'
    },

    outline: {
      label: '目次'
    },

    // 外部リンク
    socialLinks: []
  }
})
