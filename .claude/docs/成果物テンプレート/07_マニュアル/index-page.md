---
# VitePress トップページテンプレート
# apps/docs/index.md として配置する
#
# 【カスタマイズポイント】
# - hero.name / text / tagline: プロジェクトに合わせて変更
# - hero.actions: 主要な導線リンクを設定
# - features: 主要機能を3〜4つ紹介

layout: home

hero:
  name: '{プロジェクト名}'
  text: 'システム利用マニュアル'
  tagline: '{プロジェクトの一言説明}'
  actions:
    - theme: brand
      text: 使い方を見る
      link: /guide/overview
    - theme: alt
      text: ログイン手順
      link: /guide/login

features:
  - title: '{機能1}'
    details: '{機能1の概要説明}'
    # icon: 📋
  - title: '{機能2}'
    details: '{機能2の概要説明}'
    # icon: 👥
  - title: '{機能3}'
    details: '{機能3の概要説明}'
    # icon: 📊
---
