# API・外部IF基本仕様書

| 項目 | 内容 |
|------|------|
| プロジェクト名 | Core-Coach（仮）〜AIコーチが伴走する趣味特化型の戦績・タスク管理アプリ〜 |
| 文書番号 | PJ001-API-001 |
| 版数 | 1.0 |
| 作成日 | 2026-03-07 |
| 担当AIエージェント | orchestrator |
| ユーザー承認日 | （未承認） |

---

## 1. 自システムAPI仕様

### 1.1 API設計方針

| 項目 | 方針 |
|------|------|
| アーキテクチャスタイル | REST |
| ベースURL | `/api/v1` |
| APIフレームワーク | Hono 4.x on Cloud Run |
| 認証方式 | JWT（RS256）- Authorization: Bearer {JWT}。ログイン/コールバック以外の全エンドポイントで必須 |
| バージョニング | URLパス（`/api/v1/`） |
| レスポンス形式 | JSON（`Content-Type: application/json; charset=utf-8`） |
| バリデーション | Zod（フロント・バックエンド共通スキーマ） |
| ページネーション | offset-limit方式（`?offset=0&limit=20`） |
| ソート | `?sort=field&order=asc|desc` |
| 日時フォーマット | ISO 8601（`YYYY-MM-DDTHH:mm:ss.sssZ`） |
| ID体系 | 連番（INTEGER）またはUUID（v4） |

### 1.2 共通リクエストヘッダ

| ヘッダ | 値 | 必須 | 備考 |
|--------|-----|:----:|------|
| `Authorization` | `Bearer {JWT}` | 要（※1） | ※1 API-0001, API-0002 を除く全エンドポイント |
| `Content-Type` | `application/json` | 要（POST/PUT/PATCH） | リクエストボディがある場合 |
| `Accept` | `application/json` | 任意 | レスポンス形式指定 |

### 1.3 共通レスポンス形式

#### 成功時

**単一リソース:**
```json
{
  "data": { ... }
}
```

**リスト（ページネーション付き）:**
```json
{
  "data": [ ... ],
  "pagination": {
    "total": 100,
    "offset": 0,
    "limit": 20
  }
}
```

**操作成功（ボディなし）:**
```
HTTP/1.1 204 No Content
```

#### エラー時

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "人間が読めるエラーメッセージ",
    "details": []
  }
}
```

### 1.4 エラー応答体系

| HTTPステータス | 用途 | エラーコード例 | 説明 |
|:---:|------|------|------|
| 200 | 成功（取得・更新） | - | リソース取得・更新成功 |
| 201 | 作成成功 | - | リソース新規作成成功 |
| 204 | 成功（ボディなし） | - | 削除成功 |
| 400 | バリデーションエラー | `VALIDATION_ERROR` | リクエストパラメータ不正 |
| 401 | 認証エラー | `UNAUTHORIZED` | JWT未指定・期限切れ・不正 |
| 403 | 認可エラー | `FORBIDDEN` | 他ユーザーのリソースへのアクセス |
| 404 | リソース不在 | `NOT_FOUND` | 指定IDのリソースが存在しない |
| 409 | 競合 | `CONFLICT` | 重複データの登録（ジャンル名重複等） |
| 422 | 処理不能 | `UNPROCESSABLE_ENTITY` | リクエスト形式は正しいが処理不能（AI分析の前提条件不足等） |
| 500 | サーバーエラー | `INTERNAL_ERROR` | サーバー内部エラー |

#### バリデーションエラー詳細

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "入力値に誤りがあります",
    "details": [
      {
        "field": "genre_name",
        "message": "ジャンル名は必須です",
        "code": "REQUIRED"
      },
      {
        "field": "game_name",
        "message": "ゲーム名は100文字以内で入力してください",
        "code": "MAX_LENGTH"
      }
    ]
  }
}
```

### 1.5 エンドポイント一覧

| API-ID | メソッド | パス | 概要 | 認証 | 対応REQ |
|--------|---------|------|------|:----:|---------|
| API-0001 | POST | /api/v1/auth/google | Google OAuth認証開始 | 不要 | REQ-0001 |
| API-0002 | GET | /api/v1/auth/callback | OAuthコールバック | 不要 | REQ-0001 |
| API-0003 | POST | /api/v1/auth/logout | ログアウト | 要 | REQ-0001 |
| API-0004 | GET | /api/v1/auth/me | 自分のユーザー情報取得 | 要 | REQ-0001 |
| API-0005 | POST | /api/v1/records | 戦績登録 | 要 | REQ-0002 |
| API-0006 | GET | /api/v1/records | 戦績一覧取得 | 要 | REQ-0003 |
| API-0007 | GET | /api/v1/records/:id | 戦績詳細取得 | 要 | REQ-0004 |
| API-0008 | PUT | /api/v1/records/:id | 戦績更新 | 要 | REQ-0004 |
| API-0009 | DELETE | /api/v1/records/:id | 戦績削除 | 要 | REQ-0004 |
| API-0010 | POST | /api/v1/prompt/generate | プロンプト生成 | 要 | REQ-0005 |
| API-0011 | GET | /api/v1/stats/summary | 総合集計 | 要 | REQ-0006 |
| API-0012 | GET | /api/v1/stats/by-genre | ジャンル別集計 | 要 | REQ-0006 |
| API-0013 | GET | /api/v1/stats/by-game | ゲーム別集計 | 要 | REQ-0006 |
| API-0014 | GET | /api/v1/stats/trend | トレンド（直近N戦） | 要 | REQ-0006 |
| API-0015 | POST | /api/v1/coach/analyze | AI分析・タスク生成 | 要 | REQ-0008 |
| API-0016 | POST | /api/v1/coach/refresh | タスク再生成 | 要 | REQ-0008 |
| API-0017 | GET | /api/v1/tasks | タスク一覧取得 | 要 | REQ-0009 |
| API-0018 | GET | /api/v1/tasks/:id | タスク詳細取得 | 要 | REQ-0009 |
| API-0019 | PATCH | /api/v1/tasks/:id/status | タスクステータス更新 | 要 | REQ-0009 |
| API-0020 | GET | /api/v1/genres | ジャンル一覧取得 | 要 | REQ-0007 |
| API-0021 | POST | /api/v1/genres | ジャンル追加 | 要 | REQ-0007 |
| API-0022 | PUT | /api/v1/genres/:id | ジャンル更新 | 要 | REQ-0007 |
| API-0023 | DELETE | /api/v1/genres/:id | ジャンル削除 | 要 | REQ-0007 |
| API-0024 | GET | /api/v1/games | ゲーム一覧取得 | 要 | REQ-0007 |
| API-0025 | POST | /api/v1/games | ゲーム追加 | 要 | REQ-0007 |
| API-0026 | PUT | /api/v1/games/:id | ゲーム更新 | 要 | REQ-0007 |
| API-0027 | DELETE | /api/v1/games/:id | ゲーム削除 | 要 | REQ-0007 |
| API-0028 | GET | /api/v1/templates | テンプレート一覧取得 | 要 | REQ-0010 |
| API-0029 | POST | /api/v1/templates | テンプレート作成 | 要 | REQ-0010 |
| API-0030 | PUT | /api/v1/templates/:id | テンプレート更新 | 要 | REQ-0010 |
| API-0031 | DELETE | /api/v1/templates/:id | テンプレート削除 | 要 | REQ-0010 |
| API-0032 | GET | /api/v1/games/:gameId/focus-points | 意識ポイント一覧取得 | 要 | REQ-0009 |
| API-0033 | POST | /api/v1/games/:gameId/focus-points | 意識ポイント作成 | 要 | REQ-0009 |
| API-0034 | PATCH | /api/v1/games/:gameId/focus-points/:id | 意識ポイント完了切替 | 要 | REQ-0009 |
| API-0035 | DELETE | /api/v1/games/:gameId/focus-points/:id | 意識ポイント削除 | 要 | REQ-0009 |
| API-0036 | GET | /api/v1/games/:gameId/resources | ゲームリソース一覧取得 | 要 | REQ-0007 |
| API-0037 | POST | /api/v1/games/:gameId/resources | ゲームリソース作成 | 要 | REQ-0007 |
| API-0038 | PUT | /api/v1/games/:gameId/resources/:id | ゲームリソース更新 | 要 | REQ-0007 |
| API-0039 | DELETE | /api/v1/games/:gameId/resources/:id | ゲームリソース削除 | 要 | REQ-0007 |
| API-0040 | GET | /api/v1/games/:gameId/strategies | 戦略メモ一覧取得 | 要 | REQ-0007 |
| API-0041 | POST | /api/v1/games/:gameId/strategies | 戦略メモ作成 | 要 | REQ-0007 |
| API-0042 | PUT | /api/v1/games/:gameId/strategies/:id | 戦略メモ更新 | 要 | REQ-0007 |
| API-0043 | DELETE | /api/v1/games/:gameId/strategies/:id | 戦略メモ削除 | 要 | REQ-0007 |
| API-0044 | GET | /api/v1/games/:gameId/parties | パーティ一覧取得 | 要 | REQ-0007 |
| API-0045 | GET | /api/v1/games/:gameId/parties/:id | パーティ詳細取得 | 要 | REQ-0007 |
| API-0046 | POST | /api/v1/games/:gameId/parties | パーティ作成 | 要 | REQ-0007 |
| API-0047 | PUT | /api/v1/games/:gameId/parties/:id | パーティ更新 | 要 | REQ-0007 |
| API-0048 | DELETE | /api/v1/games/:gameId/parties/:id | パーティ削除 | 要 | REQ-0007 |
| API-0049 | GET | /api/v1/games/:gameId/events | 大会/イベント一覧取得 | 要 | REQ-0007 |
| API-0050 | POST | /api/v1/games/:gameId/events | 大会/イベント作成 | 要 | REQ-0007 |
| API-0051 | PUT | /api/v1/games/:gameId/events/:id | 大会/イベント更新 | 要 | REQ-0007 |
| API-0052 | DELETE | /api/v1/games/:gameId/events/:id | 大会/イベント削除 | 要 | REQ-0007 |
| API-0053 | GET | /api/v1/games/:gameId/archives | アーカイブ一覧取得 | 要 | REQ-0007 |
| API-0054 | POST | /api/v1/games/:gameId/archives | アーカイブ作成 | 要 | REQ-0007 |
| API-0055 | PUT | /api/v1/games/:gameId/archives/:id | アーカイブ更新 | 要 | REQ-0007 |
| API-0056 | DELETE | /api/v1/games/:gameId/archives/:id | アーカイブ削除 | 要 | REQ-0007 |

---

## 2. エンドポイント詳細仕様

### 2.1 認証系（REQ-0001）

#### API-0001: POST /api/v1/auth/google

Google OAuth認証を開始する。Google認可画面へのリダイレクトURLを返却する。

| 項目 | 内容 |
|------|------|
| メソッド | POST |
| パス | `/api/v1/auth/google` |
| 認証 | 不要 |
| 対応REQ | REQ-0001 |

**リクエストボディ:** なし

**レスポンス（200 OK）:**
```json
{
  "data": {
    "redirect_url": "https://accounts.google.com/o/oauth2/v2/auth?client_id=...&redirect_uri=...&scope=openid+email+profile&response_type=code&state=..."
  }
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 500 | `INTERNAL_ERROR` | OAuth設定の読み込みに失敗 |

---

#### API-0002: GET /api/v1/auth/callback

Google OAuthコールバック。認可コードを受け取り、トークン交換・ユーザー情報取得・JWT発行を行う。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/auth/callback` |
| 認証 | 不要 |
| 対応REQ | REQ-0001 |

**クエリパラメータ:**

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `code` | String | 要 | Google認可コード |
| `state` | String | 要 | CSRF防止用ランダム文字列 |

**レスポンス（200 OK）:**
```json
{
  "data": {
    "token": "eyJhbGciOiJSUzI1NiIs...",
    "user": {
      "id": 1,
      "email": "user@example.com",
      "display_name": "ユーザー名",
      "profile_image_url": "https://lh3.googleusercontent.com/..."
    }
  }
}
```

> **補足**: JWTはレスポンスボディに加え、HttpOnly Cookie（`Set-Cookie: token=...; HttpOnly; Secure; SameSite=Lax`）としても設定される。

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 400 | `VALIDATION_ERROR` | `code`または`state`パラメータ不正 |
| 401 | `AUTH_FAILED` | Google認可コードが無効、state不一致（CSRF検出） |
| 500 | `INTERNAL_ERROR` | Googleトークンエンドポイントへの接続失敗 |

---

#### API-0003: POST /api/v1/auth/logout

ログアウト。JWTを無効化（HttpOnly Cookieの削除）する。

| 項目 | 内容 |
|------|------|
| メソッド | POST |
| パス | `/api/v1/auth/logout` |
| 認証 | 要 |
| 対応REQ | REQ-0001 |

**リクエストボディ:** なし

**レスポンス（204 No Content）:** ボディなし

> **補足**: `Set-Cookie: token=; HttpOnly; Secure; SameSite=Lax; Max-Age=0` でCookieを削除する。

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0004: GET /api/v1/auth/me

認証済みユーザー自身の情報を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/auth/me` |
| 認証 | 要 |
| 対応REQ | REQ-0001 |

**レスポンス（200 OK）:**
```json
{
  "data": {
    "id": 1,
    "google_id": "1234567890",
    "email": "user@example.com",
    "display_name": "ユーザー名",
    "profile_image_url": "https://lh3.googleusercontent.com/...",
    "created_at": "2026-03-07T10:00:00.000Z",
    "updated_at": "2026-03-07T10:00:00.000Z"
  }
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

### 2.2 戦績系（REQ-0002, REQ-0003, REQ-0004）

#### API-0005: POST /api/v1/records

戦績を新規登録する。

| 項目 | 内容 |
|------|------|
| メソッド | POST |
| パス | `/api/v1/records` |
| 認証 | 要 |
| 対応REQ | REQ-0002 |

**リクエストボディ:**
```json
{
  "genre_id": 1,
  "game_id": 1,
  "played_at": "2026-03-07T14:30:00.000Z",
  "result": "win",
  "opponent": "対戦相手名",
  "my_score": "3",
  "opponent_score": "1",
  "character_deck": "リザードンex",
  "context_tags": {
    "デッキタイプ": "リザードン",
    "先行/後攻": "先行",
    "敗因/勝因タグ": ["読み勝ち"]
  },
  "memo": "後半でうまくリソース管理できた"
}
```

| フィールド | 型 | 必須 | バリデーション | 備考 |
|-----------|-----|:----:|------|------|
| `genre_id` | Integer | 要 | 存在するジャンルIDであること | DAT-0002参照 |
| `game_id` | Integer | 要 | 存在するゲームIDであること、指定genre_idに紐付くこと | DAT-0003参照 |
| `played_at` | String (ISO 8601) | 要 | 有効な日時文字列。未来日時は不可 | |
| `result` | String (Enum) | 要 | `"win"` / `"lose"` / `"draw"` のいずれか | |
| `opponent` | String | 任意 | 最大200文字 | |
| `my_score` | String | 任意 | 最大50文字 | |
| `opponent_score` | String | 任意 | 最大50文字 | |
| `character_deck` | String | 任意 | 最大200文字 | |
| `context_tags` | Object (JSON) | 任意 | DAT-0006のoptions_schemaに準拠する構造 | |
| `memo` | String | 任意 | 最大2000文字 | |

**レスポンス（201 Created）:**
```json
{
  "data": {
    "id": 1,
    "user_id": 1,
    "genre_id": 1,
    "game_id": 1,
    "played_at": "2026-03-07T14:30:00.000Z",
    "result": "win",
    "opponent": "対戦相手名",
    "my_score": "3",
    "opponent_score": "1",
    "character_deck": "リザードンex",
    "context_tags": {
      "デッキタイプ": "リザードン",
      "先行/後攻": "先行",
      "敗因/勝因タグ": ["読み勝ち"]
    },
    "memo": "後半でうまくリソース管理できた",
    "created_at": "2026-03-07T14:35:00.000Z",
    "updated_at": "2026-03-07T14:35:00.000Z"
  }
}
```

> **補足**: 戦績登録成功後、バックグラウンドでAIコーチ分析（API-0015相当の内部処理）がトリガーされる。この処理はユーザーへのレスポンスをブロックしない。

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 400 | `VALIDATION_ERROR` | 必須項目未入力、型不正、値域外 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 404 | `NOT_FOUND` | 指定genre_idまたはgame_idが存在しない |

---

#### API-0006: GET /api/v1/records

戦績一覧を取得する。フィルタリング・ページネーション対応。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/records` |
| 認証 | 要 |
| 対応REQ | REQ-0003 |

**クエリパラメータ:**

| パラメータ | 型 | 必須 | デフォルト値 | 説明 |
|-----------|-----|:----:|------------|------|
| `genre_id` | Integer | 任意 | - | ジャンルでフィルタ |
| `game_id` | Integer | 任意 | - | ゲームでフィルタ |
| `result` | String | 任意 | - | 勝敗でフィルタ（`win`/`lose`/`draw`） |
| `from` | String (ISO 8601) | 任意 | - | 対戦日時の開始日 |
| `to` | String (ISO 8601) | 任意 | - | 対戦日時の終了日 |
| `offset` | Integer | 任意 | `0` | 取得開始位置 |
| `limit` | Integer | 任意 | `20` | 取得件数（最大100） |
| `sort` | String | 任意 | `played_at` | ソート対象フィールド |
| `order` | String | 任意 | `desc` | ソート順（`asc`/`desc`） |

**レスポンス（200 OK）:**
```json
{
  "data": [
    {
      "id": 1,
      "genre_id": 1,
      "genre_name": "カードゲーム",
      "game_id": 1,
      "game_name": "ポケモンカード",
      "played_at": "2026-03-07T14:30:00.000Z",
      "result": "win",
      "opponent": "対戦相手名",
      "my_score": "3",
      "opponent_score": "1",
      "character_deck": "リザードンex",
      "context_tags": { ... },
      "memo": "...",
      "created_at": "2026-03-07T14:35:00.000Z",
      "updated_at": "2026-03-07T14:35:00.000Z"
    }
  ],
  "pagination": {
    "total": 150,
    "offset": 0,
    "limit": 20
  }
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 400 | `VALIDATION_ERROR` | クエリパラメータ不正（日付形式不正等） |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0007: GET /api/v1/records/:id

戦績の詳細情報を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/records/:id` |
| 認証 | 要 |
| 対応REQ | REQ-0004 |

**パスパラメータ:**

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `id` | Integer | 要 | 戦績ID |

**レスポンス（200 OK）:**
```json
{
  "data": {
    "id": 1,
    "user_id": 1,
    "genre_id": 1,
    "genre_name": "カードゲーム",
    "game_id": 1,
    "game_name": "ポケモンカード",
    "played_at": "2026-03-07T14:30:00.000Z",
    "result": "win",
    "opponent": "対戦相手名",
    "my_score": "3",
    "opponent_score": "1",
    "character_deck": "リザードンex",
    "context_tags": {
      "デッキタイプ": "リザードン",
      "先行/後攻": "先行",
      "敗因/勝因タグ": ["読み勝ち"]
    },
    "memo": "後半でうまくリソース管理できた",
    "created_at": "2026-03-07T14:35:00.000Z",
    "updated_at": "2026-03-07T14:35:00.000Z"
  }
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーの戦績にアクセス |
| 404 | `NOT_FOUND` | 指定IDの戦績が存在しない |

---

#### API-0008: PUT /api/v1/records/:id

戦績を更新する。

| 項目 | 内容 |
|------|------|
| メソッド | PUT |
| パス | `/api/v1/records/:id` |
| 認証 | 要 |
| 対応REQ | REQ-0004 |

**パスパラメータ:**

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `id` | Integer | 要 | 戦績ID |

**リクエストボディ:** API-0005と同一スキーマ（全フィールド指定による完全置換）

**レスポンス（200 OK）:** API-0007と同一構造（更新後のリソース）

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 400 | `VALIDATION_ERROR` | 必須項目未入力、型不正、値域外 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーの戦績を更新 |
| 404 | `NOT_FOUND` | 指定IDの戦績が存在しない |

---

#### API-0009: DELETE /api/v1/records/:id

戦績を削除する。

| 項目 | 内容 |
|------|------|
| メソッド | DELETE |
| パス | `/api/v1/records/:id` |
| 認証 | 要 |
| 対応REQ | REQ-0004 |

**パスパラメータ:**

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `id` | Integer | 要 | 戦績ID |

**レスポンス（204 No Content）:** ボディなし

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーの戦績を削除 |
| 404 | `NOT_FOUND` | 指定IDの戦績が存在しない |

---

### 2.3 プロンプト出力系（REQ-0005）

#### API-0010: POST /api/v1/prompt/generate

戦績データを生成AI用マークダウン形式のプロンプトテキストに変換して返却する。

| 項目 | 内容 |
|------|------|
| メソッド | POST |
| パス | `/api/v1/prompt/generate` |
| 認証 | 要 |
| 対応REQ | REQ-0005 |

**リクエストボディ:**
```json
{
  "genre_id": 1,
  "game_id": 1,
  "from": "2026-01-01T00:00:00.000Z",
  "to": "2026-03-07T23:59:59.000Z",
  "include_fields": ["played_at", "genre", "game", "opponent", "result", "score", "character_deck", "context_tags", "memo"]
}
```

| フィールド | 型 | 必須 | デフォルト値 | 説明 |
|-----------|-----|:----:|------------|------|
| `genre_id` | Integer | 任意 | null（全ジャンル） | 対象ジャンル |
| `game_id` | Integer | 任意 | null（全ゲーム） | 対象ゲーム |
| `from` | String (ISO 8601) | 任意 | null（全期間） | 対象期間の開始日 |
| `to` | String (ISO 8601) | 任意 | null（全期間） | 対象期間の終了日 |
| `include_fields` | Array<String> | 任意 | 全項目ON | 出力に含める項目の配列 |

**レスポンス（200 OK）:**
```json
{
  "data": {
    "markdown": "# 戦績データ\n\n## 概要\n- 期間: 2026/01/01 - 2026/03/07\n- 総試合数: 50件\n- 勝率: 62.0%\n\n## 戦績一覧\n\n| 日時 | ジャンル | ゲーム名 | 対戦相手 | 勝敗 | スコア | キャラ/デッキ | メモ |\n|------|---------|---------|---------|------|-------|-------------|------|\n| 2026/03/07 | カードゲーム | ポケモンカード | 対戦相手名 | 勝ち | 3-1 | リザードンex | ... |\n",
    "record_count": 50,
    "period": {
      "from": "2026-01-01T00:00:00.000Z",
      "to": "2026-03-07T23:59:59.000Z"
    },
    "win_rate": 62.0
  }
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 400 | `VALIDATION_ERROR` | 日付形式不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 422 | `UNPROCESSABLE_ENTITY` | 条件に合致する戦績が0件 |

---

### 2.4 集計系（REQ-0006）

#### API-0011: GET /api/v1/stats/summary

全体の集計情報（総合勝率、勝敗数、連勝/連敗等）を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/stats/summary` |
| 認証 | 要 |
| 対応REQ | REQ-0006 |

**クエリパラメータ:**

| パラメータ | 型 | 必須 | デフォルト値 | 説明 |
|-----------|-----|:----:|------------|------|
| `genre_id` | Integer | 任意 | - | ジャンルでフィルタ |
| `game_id` | Integer | 任意 | - | ゲームでフィルタ |
| `from` | String (ISO 8601) | 任意 | - | 対象期間の開始日 |
| `to` | String (ISO 8601) | 任意 | - | 対象期間の終了日 |

**レスポンス（200 OK）:**
```json
{
  "data": {
    "total_matches": 150,
    "wins": 90,
    "losses": 50,
    "draws": 10,
    "win_rate": 60.0,
    "max_win_streak": 8,
    "max_lose_streak": 4,
    "current_streak": {
      "type": "win",
      "count": 3
    }
  }
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0012: GET /api/v1/stats/by-genre

ジャンル別の集計情報を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/stats/by-genre` |
| 認証 | 要 |
| 対応REQ | REQ-0006 |

**クエリパラメータ:**

| パラメータ | 型 | 必須 | デフォルト値 | 説明 |
|-----------|-----|:----:|------------|------|
| `from` | String (ISO 8601) | 任意 | - | 対象期間の開始日 |
| `to` | String (ISO 8601) | 任意 | - | 対象期間の終了日 |

**レスポンス（200 OK）:**
```json
{
  "data": [
    {
      "genre_id": 1,
      "genre_name": "カードゲーム",
      "total_matches": 80,
      "wins": 50,
      "losses": 25,
      "draws": 5,
      "win_rate": 62.5
    },
    {
      "genre_id": 2,
      "genre_name": "格闘ゲーム",
      "total_matches": 70,
      "wins": 40,
      "losses": 25,
      "draws": 5,
      "win_rate": 57.1
    }
  ]
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0013: GET /api/v1/stats/by-game

ゲーム別の集計情報を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/stats/by-game` |
| 認証 | 要 |
| 対応REQ | REQ-0006 |

**クエリパラメータ:**

| パラメータ | 型 | 必須 | デフォルト値 | 説明 |
|-----------|-----|:----:|------------|------|
| `genre_id` | Integer | 任意 | - | ジャンルでフィルタ |
| `from` | String (ISO 8601) | 任意 | - | 対象期間の開始日 |
| `to` | String (ISO 8601) | 任意 | - | 対象期間の終了日 |

**レスポンス（200 OK）:**
```json
{
  "data": [
    {
      "game_id": 1,
      "game_name": "ポケモンカード",
      "genre_id": 1,
      "genre_name": "カードゲーム",
      "total_matches": 50,
      "wins": 30,
      "losses": 17,
      "draws": 3,
      "win_rate": 60.0
    }
  ]
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0014: GET /api/v1/stats/trend

直近N戦の勝率推移を時系列で取得する。成長グラフ表示用。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/stats/trend` |
| 認証 | 要 |
| 対応REQ | REQ-0006 |

**クエリパラメータ:**

| パラメータ | 型 | 必須 | デフォルト値 | 説明 |
|-----------|-----|:----:|------------|------|
| `genre_id` | Integer | 任意 | - | ジャンルでフィルタ |
| `game_id` | Integer | 任意 | - | ゲームでフィルタ |
| `last_n` | Integer | 任意 | `50` | 直近N戦（最大200） |
| `interval` | String | 任意 | `match` | 集計単位（`match`: 1戦ごと、`day`: 日別、`week`: 週別） |

**レスポンス（200 OK）:**
```json
{
  "data": {
    "points": [
      {
        "index": 1,
        "date": "2026-02-15",
        "cumulative_win_rate": 50.0,
        "result": "win"
      },
      {
        "index": 2,
        "date": "2026-02-16",
        "cumulative_win_rate": 66.7,
        "result": "win"
      },
      {
        "index": 3,
        "date": "2026-02-17",
        "cumulative_win_rate": 50.0,
        "result": "lose"
      }
    ],
    "total_matches": 3,
    "overall_win_rate": 55.6
  }
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 400 | `VALIDATION_ERROR` | `last_n`が1未満または200超過 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

### 2.5 AIコーチ系（REQ-0008）

#### API-0015: POST /api/v1/coach/analyze

戦績データのAI分析を実行し、練習タスクを生成する。

| 項目 | 内容 |
|------|------|
| メソッド | POST |
| パス | `/api/v1/coach/analyze` |
| 認証 | 要 |
| 対応REQ | REQ-0008 |

**リクエストボディ:**
```json
{
  "genre_id": 1,
  "game_id": 1
}
```

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `genre_id` | Integer | 任意 | 分析対象のジャンル（未指定時は全ジャンル） |
| `game_id` | Integer | 任意 | 分析対象のゲーム（未指定時は全ゲーム） |

**レスポンス（200 OK）:**
```json
{
  "data": {
    "analysis": {
      "summary": "直近20戦の分析結果です。対リザードンデッキへの勝率が30%と低く、手札事故の発生率が高い傾向にあります。",
      "strengths": ["先行時の勝率が70%と高い", "ミラーマッチの勝率が良好"],
      "weaknesses": ["対リザードンの勝率が30%", "手札事故が5回発生"]
    },
    "tasks": [
      {
        "id": 10,
        "task_type": "red",
        "title": "対リザードンデッキ対策",
        "description": "対リザードンの勝率が30%です。対策カードの投入を検討し、想定盤面での一人回しを3回行いましょう。",
        "due_date": "2026-03-14",
        "status": "todo",
        "generated_at": "2026-03-07T15:00:00.000Z"
      },
      {
        "id": 11,
        "task_type": "blue",
        "title": "マリガン判断の基準整理",
        "description": "手札事故が直近10戦で5回発生しています。初手キープ/マリガンの判断基準をリスト化し、次の5戦で意識して実践しましょう。",
        "due_date": "2026-03-10",
        "status": "todo",
        "generated_at": "2026-03-07T15:00:00.000Z"
      }
    ]
  }
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 422 | `UNPROCESSABLE_ENTITY` | 戦績データが5件未満で分析不可 |
| 500 | `INTERNAL_ERROR` | AI API接続失敗（タイムアウト含む） |

> **補足**: AI API障害時もHTTP 500を返すが、既存のタスクデータは影響を受けない。フロントエンドは前回生成済みタスクを引き続き表示する。

---

#### API-0016: POST /api/v1/coach/refresh

既存タスクを破棄し、最新の戦績データに基づいてタスクを再生成する。

| 項目 | 内容 |
|------|------|
| メソッド | POST |
| パス | `/api/v1/coach/refresh` |
| 認証 | 要 |
| 対応REQ | REQ-0008 |

**リクエストボディ:**
```json
{
  "genre_id": 1,
  "game_id": 1
}
```

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `genre_id` | Integer | 任意 | 再生成対象のジャンル |
| `game_id` | Integer | 任意 | 再生成対象のゲーム |

**レスポンス（200 OK）:** API-0015と同一構造

**エラーケース:** API-0015と同一

---

### 2.6 タスク管理系（REQ-0009）

#### API-0017: GET /api/v1/tasks

AIコーチが生成したタスクの一覧を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/tasks` |
| 認証 | 要 |
| 対応REQ | REQ-0009 |

**クエリパラメータ:**

| パラメータ | 型 | 必須 | デフォルト値 | 説明 |
|-----------|-----|:----:|------------|------|
| `status` | String | 任意 | - | ステータスフィルタ（`todo`/`in_progress`/`done`） |
| `task_type` | String | 任意 | - | タスク種別フィルタ（`red`/`blue`/`gold`） |
| `offset` | Integer | 任意 | `0` | 取得開始位置 |
| `limit` | Integer | 任意 | `20` | 取得件数（最大100） |

**レスポンス（200 OK）:**
```json
{
  "data": [
    {
      "id": 10,
      "task_type": "gold",
      "title": "大会前の総仕上げ",
      "description": "連勝中のリザードンデッキをさらに強化...",
      "status": "todo",
      "due_date": "2026-03-14",
      "generated_at": "2026-03-07T15:00:00.000Z",
      "completed_at": null,
      "related_record_id": 45,
      "created_at": "2026-03-07T15:00:00.000Z",
      "updated_at": "2026-03-07T15:00:00.000Z"
    }
  ],
  "pagination": {
    "total": 5,
    "offset": 0,
    "limit": 20
  },
  "summary": {
    "total_tasks": 5,
    "completed_tasks": 2,
    "completion_rate": 40.0
  }
}
```

> **補足**: デフォルトソート順はGold → Red → Blue の優先度順。同一カテゴリ内は生成日時降順。

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0018: GET /api/v1/tasks/:id

タスクの詳細情報を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/tasks/:id` |
| 認証 | 要 |
| 対応REQ | REQ-0009 |

**パスパラメータ:**

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `id` | Integer | 要 | タスクID |

**レスポンス（200 OK）:**
```json
{
  "data": {
    "id": 10,
    "user_id": 1,
    "task_type": "red",
    "title": "対リザードンデッキ対策",
    "description": "対リザードンの勝率が30%です。対策カードの投入を検討し、想定盤面での一人回しを3回行いましょう。",
    "status": "todo",
    "due_date": "2026-03-14",
    "generated_at": "2026-03-07T15:00:00.000Z",
    "completed_at": null,
    "related_record_id": 45,
    "created_at": "2026-03-07T15:00:00.000Z",
    "updated_at": "2026-03-07T15:00:00.000Z"
  }
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのタスクにアクセス |
| 404 | `NOT_FOUND` | 指定IDのタスクが存在しない |

---

#### API-0019: PATCH /api/v1/tasks/:id/status

タスクのステータスを更新する（未着手→進行中→完了等）。

| 項目 | 内容 |
|------|------|
| メソッド | PATCH |
| パス | `/api/v1/tasks/:id/status` |
| 認証 | 要 |
| 対応REQ | REQ-0009 |

**パスパラメータ:**

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `id` | Integer | 要 | タスクID |

**リクエストボディ:**
```json
{
  "status": "done"
}
```

| フィールド | 型 | 必須 | バリデーション | 説明 |
|-----------|-----|:----:|------|------|
| `status` | String (Enum) | 要 | `"todo"` / `"in_progress"` / `"done"` のいずれか | 更新後のステータス |

**レスポンス（200 OK）:**
```json
{
  "data": {
    "id": 10,
    "task_type": "red",
    "title": "対リザードンデッキ対策",
    "status": "done",
    "completed_at": "2026-03-10T18:00:00.000Z",
    "updated_at": "2026-03-10T18:00:00.000Z"
  }
}
```

> **補足**: `status`を`"done"`に変更した場合、`completed_at`に現在日時が自動設定される。`"done"`から他のステータスに戻した場合、`completed_at`はnullにリセットされる。

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 400 | `VALIDATION_ERROR` | status値が不正 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのタスクを更新 |
| 404 | `NOT_FOUND` | 指定IDのタスクが存在しない |

---

### 2.7 マスタ管理系（REQ-0007）

#### API-0020: GET /api/v1/genres

ジャンル一覧を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/genres` |
| 認証 | 要 |
| 対応REQ | REQ-0007 |

**レスポンス（200 OK）:**
```json
{
  "data": [
    {
      "id": 1,
      "genre_name": "カードゲーム",
      "sort_order": 1,
      "game_count": 3,
      "created_at": "2026-03-07T10:00:00.000Z",
      "updated_at": "2026-03-07T10:00:00.000Z"
    },
    {
      "id": 2,
      "genre_name": "格闘ゲーム",
      "sort_order": 2,
      "game_count": 2,
      "created_at": "2026-03-07T10:00:00.000Z",
      "updated_at": "2026-03-07T10:00:00.000Z"
    }
  ]
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0021: POST /api/v1/genres

ジャンルを新規追加する。

| 項目 | 内容 |
|------|------|
| メソッド | POST |
| パス | `/api/v1/genres` |
| 認証 | 要 |
| 対応REQ | REQ-0007 |

**リクエストボディ:**
```json
{
  "genre_name": "スポーツ",
  "sort_order": 3
}
```

| フィールド | 型 | 必須 | バリデーション | 説明 |
|-----------|-----|:----:|------|------|
| `genre_name` | String | 要 | 1〜100文字、同一ユーザー内で重複不可 | ジャンル名 |
| `sort_order` | Integer | 任意 | 0以上 | 表示順序 |

**レスポンス（201 Created）:**
```json
{
  "data": {
    "id": 3,
    "genre_name": "スポーツ",
    "sort_order": 3,
    "created_at": "2026-03-07T12:00:00.000Z",
    "updated_at": "2026-03-07T12:00:00.000Z"
  }
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 400 | `VALIDATION_ERROR` | ジャンル名が空、文字数超過 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 409 | `CONFLICT` | 同名のジャンルが既に存在する |

---

#### API-0022: PUT /api/v1/genres/:id

ジャンル情報を更新する。

| 項目 | 内容 |
|------|------|
| メソッド | PUT |
| パス | `/api/v1/genres/:id` |
| 認証 | 要 |
| 対応REQ | REQ-0007 |

**パスパラメータ:**

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `id` | Integer | 要 | ジャンルID |

**リクエストボディ:**
```json
{
  "genre_name": "カードゲーム（TCG）",
  "sort_order": 1
}
```

| フィールド | 型 | 必須 | バリデーション | 説明 |
|-----------|-----|:----:|------|------|
| `genre_name` | String | 要 | 1〜100文字、同一ユーザー内で重複不可（自身を除く） | ジャンル名 |
| `sort_order` | Integer | 任意 | 0以上 | 表示順序 |

**レスポンス（200 OK）:** API-0021の201レスポンスと同一構造

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 400 | `VALIDATION_ERROR` | ジャンル名が空、文字数超過 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのジャンルを更新 |
| 404 | `NOT_FOUND` | 指定IDのジャンルが存在しない |
| 409 | `CONFLICT` | 変更後のジャンル名が既存のジャンルと重複 |

---

#### API-0023: DELETE /api/v1/genres/:id

ジャンルを削除する。

| 項目 | 内容 |
|------|------|
| メソッド | DELETE |
| パス | `/api/v1/genres/:id` |
| 認証 | 要 |
| 対応REQ | REQ-0007 |

**パスパラメータ:**

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `id` | Integer | 要 | ジャンルID |

**レスポンス（204 No Content）:** ボディなし

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのジャンルを削除 |
| 404 | `NOT_FOUND` | 指定IDのジャンルが存在しない |
| 409 | `CONFLICT` | 戦績が紐付いているジャンルを削除しようとした場合 |

---

#### API-0024: GET /api/v1/games

ゲーム/競技名の一覧を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/games` |
| 認証 | 要 |
| 対応REQ | REQ-0007 |

**クエリパラメータ:**

| パラメータ | 型 | 必須 | デフォルト値 | 説明 |
|-----------|-----|:----:|------------|------|
| `genre_id` | Integer | 任意 | - | ジャンルでフィルタ |

**レスポンス（200 OK）:**
```json
{
  "data": [
    {
      "id": 1,
      "genre_id": 1,
      "genre_name": "カードゲーム",
      "game_name": "ポケモンカード",
      "sort_order": 1,
      "record_count": 50,
      "created_at": "2026-03-07T10:00:00.000Z",
      "updated_at": "2026-03-07T10:00:00.000Z"
    }
  ]
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0025: POST /api/v1/games

ゲーム/競技名を新規追加する。

| 項目 | 内容 |
|------|------|
| メソッド | POST |
| パス | `/api/v1/games` |
| 認証 | 要 |
| 対応REQ | REQ-0007 |

**リクエストボディ:**
```json
{
  "genre_id": 1,
  "game_name": "ワンピースカード",
  "sort_order": 4
}
```

| フィールド | 型 | 必須 | バリデーション | 説明 |
|-----------|-----|:----:|------|------|
| `genre_id` | Integer | 要 | 存在するジャンルIDであること | 所属ジャンル |
| `game_name` | String | 要 | 1〜200文字、同一ジャンル内で重複不可 | ゲーム/競技名 |
| `sort_order` | Integer | 任意 | 0以上 | 同一ジャンル内の表示順序 |

**レスポンス（201 Created）:**
```json
{
  "data": {
    "id": 4,
    "genre_id": 1,
    "game_name": "ワンピースカード",
    "sort_order": 4,
    "created_at": "2026-03-07T12:30:00.000Z",
    "updated_at": "2026-03-07T12:30:00.000Z"
  }
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 400 | `VALIDATION_ERROR` | ゲーム名が空、文字数超過 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 404 | `NOT_FOUND` | 指定genre_idが存在しない |
| 409 | `CONFLICT` | 同一ジャンル内に同名のゲームが既に存在する |

---

#### API-0026: PUT /api/v1/games/:id

ゲーム/競技名情報を更新する。

| 項目 | 内容 |
|------|------|
| メソッド | PUT |
| パス | `/api/v1/games/:id` |
| 認証 | 要 |
| 対応REQ | REQ-0007 |

**パスパラメータ:**

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `id` | Integer | 要 | ゲームID |

**リクエストボディ:**
```json
{
  "genre_id": 1,
  "game_name": "ポケモンカードゲーム",
  "sort_order": 1
}
```

| フィールド | 型 | 必須 | バリデーション | 説明 |
|-----------|-----|:----:|------|------|
| `genre_id` | Integer | 要 | 存在するジャンルIDであること | 所属ジャンル（変更可能） |
| `game_name` | String | 要 | 1〜200文字、同一ジャンル内で重複不可（自身を除く） | ゲーム/競技名 |
| `sort_order` | Integer | 任意 | 0以上 | 表示順序 |

**レスポンス（200 OK）:** API-0025の201レスポンスと同一構造

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 400 | `VALIDATION_ERROR` | ゲーム名が空、文字数超過 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームを更新 |
| 404 | `NOT_FOUND` | 指定IDのゲームまたはgenre_idが存在しない |
| 409 | `CONFLICT` | 変更後のゲーム名が同一ジャンル内で重複 |

---

#### API-0027: DELETE /api/v1/games/:id

ゲーム/競技名を削除する。

| 項目 | 内容 |
|------|------|
| メソッド | DELETE |
| パス | `/api/v1/games/:id` |
| 認証 | 要 |
| 対応REQ | REQ-0007 |

**パスパラメータ:**

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `id` | Integer | 要 | ゲームID |

**レスポンス（204 No Content）:** ボディなし

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのゲームを削除 |
| 404 | `NOT_FOUND` | 指定IDのゲームが存在しない |
| 409 | `CONFLICT` | 戦績が紐付いているゲームを削除しようとした場合 |

---

### 2.8 テンプレート管理系（REQ-0010）

#### API-0028: GET /api/v1/templates

入力テンプレートの一覧を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/templates` |
| 認証 | 要 |
| 対応REQ | REQ-0010 |

**クエリパラメータ:**

| パラメータ | 型 | 必須 | デフォルト値 | 説明 |
|-----------|-----|:----:|------------|------|
| `genre_id` | Integer | 任意 | - | ジャンルでフィルタ |
| `game_id` | Integer | 任意 | - | ゲームでフィルタ |

**レスポンス（200 OK）:**
```json
{
  "data": [
    {
      "id": 1,
      "genre_id": 1,
      "game_id": 1,
      "template_name": "ポケカ用テンプレート",
      "options_schema": {
        "categories": [
          {
            "name": "デッキタイプ",
            "type": "single_select",
            "options": ["リザードン", "ミュウツー", "パルキア", "その他"]
          },
          {
            "name": "先行/後攻",
            "type": "single_select",
            "options": ["先行", "後攻"]
          },
          {
            "name": "敗因/勝因タグ",
            "type": "multi_select",
            "options": ["プレミ", "手札事故", "相性負け", "読み勝ち", "デッキ相性", "トップ解決"]
          }
        ]
      },
      "created_at": "2026-03-07T10:00:00.000Z",
      "updated_at": "2026-03-07T10:00:00.000Z"
    }
  ]
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |

---

#### API-0029: POST /api/v1/templates

入力テンプレートを新規作成する。

| 項目 | 内容 |
|------|------|
| メソッド | POST |
| パス | `/api/v1/templates` |
| 認証 | 要 |
| 対応REQ | REQ-0010 |

**リクエストボディ:**
```json
{
  "genre_id": 1,
  "game_id": 1,
  "template_name": "ポケカ用テンプレート",
  "options_schema": {
    "categories": [
      {
        "name": "デッキタイプ",
        "type": "single_select",
        "options": ["リザードン", "ミュウツー", "パルキア", "その他"]
      },
      {
        "name": "先行/後攻",
        "type": "single_select",
        "options": ["先行", "後攻"]
      },
      {
        "name": "敗因/勝因タグ",
        "type": "multi_select",
        "options": ["プレミ", "手札事故", "相性負け", "読み勝ち", "デッキ相性", "トップ解決"]
      }
    ]
  }
}
```

| フィールド | 型 | 必須 | バリデーション | 説明 |
|-----------|-----|:----:|------|------|
| `genre_id` | Integer | 要 | 存在するジャンルIDであること | 紐付けるジャンル |
| `game_id` | Integer | 要 | 存在するゲームIDであること、指定genre_idに紐付くこと | 紐付けるゲーム |
| `template_name` | String | 要 | 1〜100文字 | テンプレート名 |
| `options_schema` | Object | 要 | DAT-0006のJSON仕様に準拠すること | 選択肢セット定義 |

**options_schema バリデーション詳細:**

| チェック | 内容 |
|---------|------|
| `categories` | 配列であること。1件以上含むこと |
| `categories[].name` | 必須。1〜50文字 |
| `categories[].type` | 必須。`"single_select"` または `"multi_select"` |
| `categories[].options` | 必須。配列であること。1件以上含むこと。各要素は1〜100文字の文字列 |

**レスポンス（201 Created）:**
```json
{
  "data": {
    "id": 1,
    "genre_id": 1,
    "game_id": 1,
    "template_name": "ポケカ用テンプレート",
    "options_schema": { ... },
    "created_at": "2026-03-07T10:00:00.000Z",
    "updated_at": "2026-03-07T10:00:00.000Z"
  }
}
```

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 400 | `VALIDATION_ERROR` | テンプレート名が空、options_schemaが不正なJSON構造 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 404 | `NOT_FOUND` | 指定genre_idまたはgame_idが存在しない |

---

#### API-0030: PUT /api/v1/templates/:id

入力テンプレートを更新する。

| 項目 | 内容 |
|------|------|
| メソッド | PUT |
| パス | `/api/v1/templates/:id` |
| 認証 | 要 |
| 対応REQ | REQ-0010 |

**パスパラメータ:**

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `id` | Integer | 要 | テンプレートID |

**リクエストボディ:** API-0029と同一スキーマ

**レスポンス（200 OK）:** API-0029の201レスポンスと同一構造

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 400 | `VALIDATION_ERROR` | テンプレート名が空、options_schemaが不正なJSON構造 |
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのテンプレートを更新 |
| 404 | `NOT_FOUND` | 指定IDのテンプレートまたはgenre_id/game_idが存在しない |

---

#### API-0031: DELETE /api/v1/templates/:id

入力テンプレートを削除する。

| 項目 | 内容 |
|------|------|
| メソッド | DELETE |
| パス | `/api/v1/templates/:id` |
| 認証 | 要 |
| 対応REQ | REQ-0010 |

**パスパラメータ:**

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|:----:|------|
| `id` | Integer | 要 | テンプレートID |

**レスポンス（204 No Content）:** ボディなし

**エラーケース:**

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのテンプレートを削除 |
| 404 | `NOT_FOUND` | 指定IDのテンプレートが存在しない |

---

### 2.9 種目別ダッシュボード系（SC-0009新規）

> プロトタイプ同期で追加されたゲーム別サブリソースAPI群。全エンドポイントは `/api/v1/games/:gameId/` 配下にネストされる。

#### API-0032: GET /api/v1/games/:gameId/focus-points

指定ゲームの意識ポイント一覧を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/games/:gameId/focus-points` |
| 認証 | 要 |
| 対応REQ | REQ-0009 |

**レスポンス（200 OK）:**
```json
{
  "data": [
    {
      "id": "fp-001",
      "game_id": "game-001",
      "text": "ラウンド開始10秒のポジション取りを意識する",
      "priority": "high",
      "source": "AI",
      "completed": false,
      "created_at": "2026-03-07T00:00:00.000Z"
    }
  ]
}
```

---

#### API-0033: POST /api/v1/games/:gameId/focus-points

意識ポイントを新規作成する。

| 項目 | 内容 |
|------|------|
| メソッド | POST |
| パス | `/api/v1/games/:gameId/focus-points` |
| 認証 | 要 |

**リクエストボディ:**
```json
{
  "text": "対空精度を上げる",
  "priority": "high",
  "source": "自分"
}
```

| フィールド | 型 | 必須 | バリデーション | 説明 |
|-----------|-----|:----:|------|------|
| `text` | String | 要 | 1〜500文字 | 意識ポイントのテキスト |
| `priority` | String | 要 | `"high"` / `"medium"` / `"low"` | 優先度 |
| `source` | String | 要 | `"AI"` / `"自分"` | ソース（AIコーチ or ユーザー自身） |

**レスポンス（201 Created）:** 作成されたリソースを返却

---

#### API-0034: PATCH /api/v1/games/:gameId/focus-points/:id

意識ポイントの完了状態を切り替える。

| 項目 | 内容 |
|------|------|
| メソッド | PATCH |
| パス | `/api/v1/games/:gameId/focus-points/:id` |
| 認証 | 要 |

**リクエストボディ:**
```json
{
  "completed": true
}
```

**レスポンス（200 OK）:** 更新後のリソースを返却

---

#### API-0035: DELETE /api/v1/games/:gameId/focus-points/:id

意識ポイントを削除する。

**レスポンス（204 No Content）:** ボディなし

---

#### API-0036: GET /api/v1/games/:gameId/resources

指定ゲームのリソース（ブックマーク）一覧を取得する。ピン留めリソースが先頭に、非ピン留めが後続する順序で返却。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/games/:gameId/resources` |
| 認証 | 要 |

**レスポンス（200 OK）:**
```json
{
  "data": [
    {
      "id": "res-001",
      "title": "攻略Wiki",
      "url": "https://example.com/wiki",
      "category": "攻略サイト",
      "pinned": true,
      "emoji": "📖",
      "sort_order": 1
    }
  ]
}
```

---

#### API-0037〜0039: リソースCRUD

POST（作成）/ PUT（更新）/ DELETE（削除）。API-0036と同一パス配下。リクエスト/レスポンスはリソースエンティティに準拠。

---

#### API-0040: GET /api/v1/games/:gameId/strategies

指定ゲームの戦略メモ一覧を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/games/:gameId/strategies` |
| 認証 | 要 |

**レスポンス（200 OK）:**
```json
{
  "data": [
    {
      "id": "str-001",
      "title": "アセント攻め定石",
      "content": "Aサイトはスモーク2つでメイン封鎖...",
      "tags": ["アセント", "攻め"],
      "updated_at": "2026-03-06T00:00:00.000Z"
    }
  ]
}
```

---

#### API-0041〜0043: 戦略メモCRUD

POST（作成）/ PUT（更新）/ DELETE（削除）。API-0040と同一パス配下。

---

#### API-0044: GET /api/v1/games/:gameId/parties

指定ゲームのパーティ/デッキ一覧を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/games/:gameId/parties` |
| 認証 | 要 |

**レスポンス（200 OK）:**
```json
{
  "data": [
    {
      "id": "pty-001",
      "name": "Jett / デュエリスト",
      "description": "メインエージェント。エントリー+OP担当",
      "win_rate": 68.5,
      "match_count": 10,
      "tags": ["デュエリスト", "OP"],
      "image_url": "/images/party/jett.png",
      "deck_code": null,
      "detailed_memo": "ダッシュを使ったエントリーが得意..."
    }
  ]
}
```

---

#### API-0045: GET /api/v1/games/:gameId/parties/:id

パーティの詳細情報を取得する。SC-0010（パーティ詳細画面）で使用。

**レスポンス（200 OK）:** API-0044の単一リソース版（`data` オブジェクト）

---

#### API-0046〜0048: パーティCRUD

POST（作成）/ PUT（更新）/ DELETE（削除）。

**作成・更新リクエストボディ:**
```json
{
  "name": "リザードンex デッキ",
  "description": "メインデッキ。安定性重視の構築",
  "tags": ["リザードン", "炎"],
  "image_url": "/images/party/charizard.png",
  "deck_code": "VVpLZk-0dR3Qz-fFfkFk",
  "detailed_memo": "基本展開: 1T マグマッグ → ..."
}
```

| フィールド | 型 | 必須 | バリデーション | 説明 |
|-----------|-----|:----:|------|------|
| `name` | String | 要 | 1〜100文字 | パーティ/デッキ名 |
| `description` | String | 任意 | 最大500文字 | 短い説明 |
| `tags` | Array[String] | 任意 | 各要素1〜50文字 | タグ配列 |
| `image_url` | String | 任意 | URL形式 | 画像URL |
| `deck_code` | String | 任意 | 最大100文字 | デッキコード（カードゲーム用） |
| `detailed_memo` | String | 任意 | 最大5000文字 | 詳細メモ |

> **補足**: `win_rate` と `match_count` は戦績データから自動算出されるため、作成・更新リクエストには含まない。

---

#### API-0049: GET /api/v1/games/:gameId/events

指定ゲームの大会/イベント一覧を取得する。戦績タブのグルーピング表示で使用。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/games/:gameId/events` |
| 認証 | 要 |

**レスポンス（200 OK）:**
```json
{
  "data": [
    {
      "id": "evt-001",
      "game_id": "game-007",
      "event_name": "第3回ロルカナ交流会",
      "event_date": "2026-03-02",
      "location": "渋谷カードショップ",
      "memo": null,
      "record_count": 4
    }
  ]
}
```

---

#### API-0050〜0052: 大会/イベントCRUD

POST（作成）/ PUT（更新）/ DELETE（削除）。

**作成・更新リクエストボディ:**
```json
{
  "event_name": "ショップバトル #12",
  "event_date": "2026-02-25",
  "location": "新宿カードショップ",
  "memo": "メモ"
}
```

---

#### API-0053: GET /api/v1/games/:gameId/archives

指定ゲームのアーカイブエントリ一覧を取得する。

| 項目 | 内容 |
|------|------|
| メソッド | GET |
| パス | `/api/v1/games/:gameId/archives` |
| 認証 | 要 |

**レスポンス（200 OK）:**
```json
{
  "data": [
    {
      "id": "arc-001",
      "title": "3月第1週 振り返り",
      "type": "analysis",
      "date": "2026-03-07",
      "summary": "勝率68%。アセントでの攻めが改善。バインドが課題。"
    }
  ]
}
```

---

#### API-0054〜0056: アーカイブCRUD

POST（作成）/ PUT（更新）/ DELETE（削除）。

**作成・更新リクエストボディ:**
```json
{
  "title": "ランク戦振り返り",
  "type": "メモ",
  "date": "2026-03-07",
  "summary": "概要テキスト"
}
```

| フィールド | 型 | 必須 | バリデーション | 説明 |
|-----------|-----|:----:|------|------|
| `title` | String | 要 | 1〜200文字 | タイトル |
| `type` | String | 要 | `"メモ"` / `"スクショ"` / `"リプレイ"` / `"分析"` | 種別 |
| `date` | String | 要 | ISO 8601 日付 | 日付 |
| `summary` | String | 任意 | 最大500文字 | サマリー |

---

### 2.10 共通エラーケース（API-0032〜0056）

全ゲーム別サブリソースAPIに共通のエラーケース:

| HTTPステータス | エラーコード | 条件 |
|:---:|------|------|
| 401 | `UNAUTHORIZED` | JWT未指定・期限切れ |
| 403 | `FORBIDDEN` | 他ユーザーのリソースにアクセス |
| 404 | `NOT_FOUND` | 指定gameIdまたはリソースIDが存在しない |

---

## 3. 外部連携一覧

| # | IF要求ID | 連携先 | パターン | 方向 | 連携方式 | 頻度 | 認証 |
|---|---------|--------|---------|:----:|---------|------|------|
| 1 | IF-0001 | Google OAuth 2.0 | A: 相手API利用 | 双方向 | REST（OAuth 2.0 Authorization Code Flow） | ユーザーログイン時（1日1〜数回） | クライアントID + クライアントシークレット |
| 2 | IF-0002 | AI分析API（Claude API / OpenAI API） | A: 相手API利用 | 双方向 | REST API（HTTPS） | 戦績登録時（1日1〜30回） | APIキー認証 |

---

## 4. 外部連携仕様（連携先別）

### 4.1 Google OAuth 2.0（IF-0001）

#### 基本情報

| 項目 | 内容 |
|------|------|
| 連携先システム | Google OAuth 2.0（Google Identity Services） |
| 連携パターン | A: 相手API利用 |
| データの方向 | 双方向（本アプリ→Google: 認証リクエスト / Google→本アプリ: 認可コード・トークン・ユーザー情報） |
| 連携頻度 | ユーザーログイン時（1日あたり1〜数回程度） |
| 認証方式 | OAuth 2.0（クライアントID + クライアントシークレット） |
| スコープ | `openid`, `email`, `profile` |
| 通信プロトコル | HTTPS（TLS 1.2以上） |
| データ形式 | JSON / UTF-8 |

#### 認証フロー

```
1. ユーザーがログインボタンを押下
2. 本アプリ → Google Authorization Server: 認可リクエスト
   - パラメータ: client_id, redirect_uri, scope(openid email profile), response_type=code, state
3. Google → ユーザー: Googleログイン画面表示・同意取得
4. Google → 本アプリ: 認可コード（redirect_uriへリダイレクト）
5. 本アプリ(BE) → Google Token Endpoint: トークンリクエスト（code, client_id, client_secret）
6. Google → 本アプリ(BE): access_token + id_token
7. 本アプリ(BE) → Google UserInfo Endpoint: ユーザー情報取得（access_token使用）
8. Google → 本アプリ(BE): ユーザー情報（email, name, picture）
9. 本アプリ(BE): JWT(RS256)生成 → HttpOnly Cookie で返却
```

#### 連携インターフェース定義

| エンドポイント | メソッド | 用途 | リクエスト | レスポンス |
|--------------|---------|------|-----------|-----------|
| `https://accounts.google.com/o/oauth2/v2/auth` | GET | 認可リクエスト | client_id, redirect_uri, scope, state, response_type | 認可画面リダイレクト |
| `https://oauth2.googleapis.com/token` | POST | トークン取得 | code, client_id, client_secret, redirect_uri, grant_type | access_token, id_token, refresh_token |
| `https://openidconnect.googleapis.com/v1/userinfo` | GET | ユーザー情報取得 | Authorization: Bearer {access_token} | email, name, picture, sub |
| `https://oauth2.googleapis.com/revoke` | POST | トークン無効化 | token | 200 OK |

#### コールバックURL

| 環境 | URL |
|------|-----|
| ローカル開発 | `http://localhost:3000/api/v1/auth/callback` |
| 本番（Cloud Run） | `https://<Cloud Run URL>/api/v1/auth/callback` |

#### トークン管理

| 項目 | 内容 |
|------|------|
| Google アクセストークン有効期限 | 3600秒（Google既定） |
| Google リフレッシュトークン有効期限 | 無期限（Google既定） |
| 自アプリ JWT有効期限 | 1時間（アクセストークン）、7日（リフレッシュ） |
| JWT署名アルゴリズム | RS256 |
| JWT配送方式 | HttpOnly Cookie（Secure; SameSite=Lax） |

#### データマッピング

| Google側項目 | 自システム項目（DAT-0001） | 変換ルール |
|:---|:---|:---|
| sub | google_id | そのまま格納 |
| email | email | そのまま格納 |
| name | display_name | そのまま格納 |
| picture | profile_image_url | そのまま格納 |
| - | user_id | 自動生成（初回ログイン時にINSERT） |
| - | created_at | 初回ログイン時の現在日時 |
| - | updated_at | ログイン時に毎回更新 |

#### エラー処理

| エラー種別 | 発生条件 | HTTPステータス | 対応方法 |
|-----------|---------|:---:|---------|
| 認可拒否 | ユーザーがGoogle同意画面でキャンセル | N/A（redirect パラメータ`error=access_denied`） | ログイン画面に戻しエラーメッセージ表示 |
| トークン取得失敗 | 認可コード不正・期限切れ | 400/401 | ログイン画面に戻し再試行を促すメッセージ表示 |
| トークン期限切れ | アクセストークンの有効期限切れ | 401 | リフレッシュトークンで再取得。失敗時は再ログインを要求 |
| CSRF検出 | stateパラメータ不一致 | N/A | セッション無効化、ログイン画面にリダイレクト |
| Google側障害 | Googleサーバー障害 | 500/503 | エラーメッセージ「認証サービスに接続できません」を表示 |
| ネットワークエラー | 通信断 | N/A | エラーメッセージ「ネットワーク接続を確認してください」を表示 |

#### 制約・前提

| 項目 | 内容 |
|------|------|
| IP制限 | なし |
| VPN接続 | 不要 |
| レート制限 | 10,000リクエスト/日（Google Cloud プロジェクト単位） |
| 時間帯制限 | 制限なし（24時間365日） |
| テスト環境 | Google Cloud Console の「テスト」ステータスのOAuthクライアントを使用 |
| クレデンシャル管理 | 環境変数で管理（ハードコード禁止）。Secret Manager経由でCloud Runに注入 |

---

### 4.2 AI分析API（IF-0002）

#### 基本情報

| 項目 | 内容 |
|------|------|
| 連携先システム | Claude API（Anthropic Messages API v1）/ OpenAI Chat Completions API v1 |
| 連携パターン | A: 相手API利用 |
| データの方向 | 双方向（本アプリ→AI API: 分析リクエスト / AI API→本アプリ: 分析結果・タスクリスト） |
| 連携頻度 | 戦績登録時（1日あたり1〜30回程度） |
| 認証方式 | APIキー認証（Authorizationヘッダー） |
| 通信プロトコル | HTTPS（TLS 1.2以上） |
| データ形式 | JSON / UTF-8 |
| API選択方針 | 環境変数（`AI_PROVIDER`）により切替可能。Claude APIを第一候補とし、障害時のフォールバックとしてOpenAI APIを検討 |

#### 連携インターフェース定義

| エンドポイント | メソッド | 用途 | リクエスト | レスポンス |
|--------------|---------|------|-----------|-----------|
| `https://api.anthropic.com/v1/messages` | POST | 分析リクエスト（Claude API） | model, system, messages, max_tokens | content[].text（分析結果+タスクJSON） |
| `https://api.openai.com/v1/chat/completions` | POST | 分析リクエスト（OpenAI API） | model, messages, max_tokens | choices[].message.content（分析結果+タスクJSON） |

#### リクエストマッピング（戦績データ → AI APIリクエスト）

**システムプロンプト（概要）:**
```
あなたは対戦ゲームの練習コーチです。以下の戦績データを分析し、
弱点・傾向を特定した上で、具体的な練習タスクをJSON形式で生成してください。

タスクカテゴリ:
- red: 弱点克服タスク（特定の弱点・苦手パターンを克服）
- blue: 基礎練習タスク（基礎力を維持・向上するための日常練習）
- gold: 大会/本番準備タスク（重要な本番に向けた準備）

出力フォーマット:
{
  "analysis": {
    "summary": "分析結果の要約",
    "strengths": ["強み1", "強み2"],
    "weaknesses": ["弱み1", "弱み2"]
  },
  "tasks": [
    {
      "task_type": "red|blue|gold",
      "title": "タスクタイトル",
      "description": "具体的なアドバイス文",
      "due_days": 7
    }
  ]
}
```

**ユーザーメッセージ（構成）:**

| データ項目 | 内容 | 取得元 |
|-----------|------|--------|
| ジャンル名 | 分析対象のジャンル | DAT-0002 |
| ゲーム名 | 分析対象のゲーム | DAT-0003 |
| 直近N件の戦績 | 勝敗、対戦相手、使用キャラ/デッキ、コンテキストタグ、メモ | DAT-0004（直近20〜50件） |
| 勝率サマリー | 全体勝率、直近10戦勝率、連勝/連敗状況 | 集計計算 |
| 過去のタスク消化状況 | 完了済みタスクのタイトル一覧 | DAT-0005（任意） |

#### レスポンスマッピング（AI応答 → タスクリスト）

| AI応答項目 | 自システム項目（DAT-0005） | 変換ルール |
|:---|:---|:---|
| tasks[].task_type | task_type | `"red"`/`"blue"`/`"gold"` をそのまま格納 |
| tasks[].title | title | そのまま格納（最大200文字で切り詰め） |
| tasks[].description | description | そのまま格納 |
| tasks[].due_days | due_date | 現在日時 + due_days日をDATE型で格納 |
| - | user_id | JWTから取得したユーザーID |
| - | status | `"todo"`（固定） |
| - | generated_at | 現在日時 |
| - | related_record_id | トリガーとなった戦績ID（あれば） |

#### タイムアウト設定

| 項目 | 値 |
|------|-----|
| 接続タイムアウト | 5秒 |
| 読取りタイムアウト | 30秒 |
| 合計タイムアウト | 35秒 |

#### エラー処理

| エラー種別 | 発生条件 | HTTPステータス | 対応方法 |
|-----------|---------|:---:|---------|
| 認証エラー | APIキー無効・期限切れ | 401 | エラーログ記録。タスク生成をスキップ。管理者にAPIキー確認を通知 |
| レート制限超過 | リクエスト頻度超過 | 429 | エクスポネンシャルバックオフでリトライ（最大3回、1s→2s→4s） |
| 応答解析失敗 | AIの応答がJSON形式でない | 200（内容不正） | エラーログに応答内容を記録。タスク生成をスキップ |
| サーバーエラー | AI API側障害 | 500/502/503 | リトライ（最大3回、エクスポネンシャルバックオフ）。全リトライ失敗時はタスク生成をスキップ |
| タイムアウト | 30秒以内に応答なし | N/A | タスク生成をスキップ。戦績記録のみ完了 |
| ネットワークエラー | 通信断 | N/A | タスク生成をスキップ。戦績記録のみ完了 |

> **重要**: いかなるAI API障害においても、戦績記録自体は必ず完了する。AI APIとの連携はバックグラウンド処理として実行し、戦績登録のユーザー体験を阻害しない。

#### 制約・前提

| 項目 | 内容 |
|------|------|
| IP制限 | なし |
| VPN接続 | 不要 |
| レート制限 | Claude API: Tier依存（初期50 RPM）、OpenAI API: Tier依存（初期60 RPM） |
| 時間帯制限 | 制限なし（24時間365日） |
| 月額コスト目安 | $1〜5（個人利用規模） |
| トークン量目安 | 入力: 約1,000〜5,000トークン/回、出力: 約500〜2,000トークン/回 |
| テスト環境 | 本番APIキーと同一（テスト/本番の区別なし）。テスト時はモック化可能 |
| クレデンシャル管理 | 環境変数で管理（ハードコード禁止）。Secret Manager経由でCloud Runに注入 |

---

## 5. 信頼性設計

### 5.1 リトライポリシー

| 対象 | リトライ回数 | 間隔 | 方式 | 打ち切り後の対応 |
|------|:---:|------|------|:---|
| Google OAuth（トークン取得） | 3回 | 指数バックオフ（1s, 2s, 4s） | 自動 | ログイン画面にエラー表示。再ログインを促す |
| AI分析API | 3回 | 指数バックオフ（1s, 2s, 4s） | 自動 | タスク生成をスキップ。戦績記録のみ完了。エラーログ記録 |
| Cloud SQL | 3回 | 固定（500ms） | 自動 | HTTP 500を返却。エラーログ記録 |

### 5.2 冪等性設計

| 対象操作 | 冪等性保証方式 | 備考 |
|---------|:---|:---|
| 戦績登録（POST /records） | クライアント側のデバウンス + サーバー側の短期間重複チェック | 同一ユーザー・同一秒の重複登録を防止 |
| ジャンル・ゲーム登録 | UNIQUE制約（同一ユーザー内でのname重複不可） | DB制約で保証 |
| タスクステータス更新 | PUT/PATCH冪等性（同一ステータスへの更新は副作用なし） | 自然冪等 |
| Google OAuth コールバック | 認可コードの一回使用制限（Google側で保証） | 二重実行しても2回目はエラー |
| AI分析API | 非冪等（同一入力でも出力は毎回異なる） | 意図的に非冪等。結果の一貫性は不要 |

### 5.3 サーキットブレーカ

| 対象 | Open条件 | Half-Open条件 | Closed条件 |
|------|---------|:---|:---|
| AI分析API | エラー率50%超過（直近10件） | Open後60秒経過 | 3件連続成功 |

> **設計判断**: Google OAuth はユーザーが明示的にトリガーする操作のため、サーキットブレーカは適用しない。AI分析APIはバックグラウンド処理のため、障害時に無駄なリクエストを防止するためサーキットブレーカを適用する。

### 5.4 フォールバック

| 対象 | 障害時の代替動作 | 業務影響 |
|------|:---|:---|
| AI分析API | タスク生成をスキップ。前回生成済みタスクを引き続き表示 | タスクが更新されないが、戦績記録は正常動作 |
| Google OAuth | エラーメッセージ表示。ログイン不可 | 全機能利用不可（認証が前提のため） |
| Cloud SQL | HTTP 500返却 | 全データ操作が一時的に不可 |

---

## 6. イベント連携仕様

### 6.1 内部イベント（バックグラウンド処理）

| イベント名 | 発火条件 | 処理内容 | 備考 |
|-----------|---------|---------|------|
| `record.created` | 戦績登録成功（API-0005） | AIコーチ分析をバックグラウンドで実行 | ユーザーレスポンスをブロックしない |
| `task.generated` | AI分析完了 | 生成タスクをDBに保存 | フロントエンドは次回取得時に反映 |

> **補足**: 本アプリケーションではメッセージキュー（MQ）は使用しない。バックグラウンド処理はHonoサーバー内の非同期処理（Promise）として実行する。Cloud Run上での実行時間制限（最大300秒）内に完了する設計とする。DLQ（Dead Letter Queue）は不要。

---

## 7. 要件トレーサビリティ

### 7.1 API-ID → REQ-ID 対応表

| API-ID | エンドポイント | REQ-ID | 機能名 |
|--------|--------------|--------|--------|
| API-0001 | POST /api/v1/auth/google | REQ-0001 | Google OAuth認証 |
| API-0002 | GET /api/v1/auth/callback | REQ-0001 | Google OAuth認証 |
| API-0003 | POST /api/v1/auth/logout | REQ-0001 | Google OAuth認証 |
| API-0004 | GET /api/v1/auth/me | REQ-0001 | Google OAuth認証 |
| API-0005 | POST /api/v1/records | REQ-0002 | 戦績登録（ピンシステム型超速入力） |
| API-0006 | GET /api/v1/records | REQ-0003 | 戦績一覧表示・検索・フィルタリング |
| API-0007 | GET /api/v1/records/:id | REQ-0004 | 戦績詳細表示・編集・削除 |
| API-0008 | PUT /api/v1/records/:id | REQ-0004 | 戦績詳細表示・編集・削除 |
| API-0009 | DELETE /api/v1/records/:id | REQ-0004 | 戦績詳細表示・編集・削除 |
| API-0010 | POST /api/v1/prompt/generate | REQ-0005 | プロンプト出力 |
| API-0011 | GET /api/v1/stats/summary | REQ-0006 | 基本集計 |
| API-0012 | GET /api/v1/stats/by-genre | REQ-0006 | 基本集計 |
| API-0013 | GET /api/v1/stats/by-game | REQ-0006 | 基本集計 |
| API-0014 | GET /api/v1/stats/trend | REQ-0006 | 基本集計 |
| API-0015 | POST /api/v1/coach/analyze | REQ-0008 | AIコーチ（タスク自動生成） |
| API-0016 | POST /api/v1/coach/refresh | REQ-0008 | AIコーチ（タスク自動生成） |
| API-0017 | GET /api/v1/tasks | REQ-0009 | タスク管理 |
| API-0018 | GET /api/v1/tasks/:id | REQ-0009 | タスク管理 |
| API-0019 | PATCH /api/v1/tasks/:id/status | REQ-0009 | タスク管理 |
| API-0020 | GET /api/v1/genres | REQ-0007 | ジャンル/ゲーム管理 |
| API-0021 | POST /api/v1/genres | REQ-0007 | ジャンル/ゲーム管理 |
| API-0022 | PUT /api/v1/genres/:id | REQ-0007 | ジャンル/ゲーム管理 |
| API-0023 | DELETE /api/v1/genres/:id | REQ-0007 | ジャンル/ゲーム管理 |
| API-0024 | GET /api/v1/games | REQ-0007 | ジャンル/ゲーム管理 |
| API-0025 | POST /api/v1/games | REQ-0007 | ジャンル/ゲーム管理 |
| API-0026 | PUT /api/v1/games/:id | REQ-0007 | ジャンル/ゲーム管理 |
| API-0027 | DELETE /api/v1/games/:id | REQ-0007 | ジャンル/ゲーム管理 |
| API-0028 | GET /api/v1/templates | REQ-0010 | コンテキスト入力テンプレート管理 |
| API-0029 | POST /api/v1/templates | REQ-0010 | コンテキスト入力テンプレート管理 |
| API-0030 | PUT /api/v1/templates/:id | REQ-0010 | コンテキスト入力テンプレート管理 |
| API-0031 | DELETE /api/v1/templates/:id | REQ-0010 | コンテキスト入力テンプレート管理 |

### 7.2 REQ-ID → API-ID 逆引き

| REQ-ID | 機能名 | API-ID（関連エンドポイント） |
|--------|--------|---------------------------|
| REQ-0001 | Google OAuth認証 | API-0001, API-0002, API-0003, API-0004 |
| REQ-0002 | 戦績登録（ピンシステム型超速入力） | API-0005 |
| REQ-0003 | 戦績一覧表示・検索・フィルタリング | API-0006 |
| REQ-0004 | 戦績詳細表示・編集・削除 | API-0007, API-0008, API-0009 |
| REQ-0005 | プロンプト出力 | API-0010 |
| REQ-0006 | 基本集計 | API-0011, API-0012, API-0013, API-0014 |
| REQ-0007 | ジャンル/ゲーム管理 | API-0020, API-0021, API-0022, API-0023, API-0024, API-0025, API-0026, API-0027 |
| REQ-0008 | AIコーチ（タスク自動生成） | API-0015, API-0016 |
| REQ-0009 | タスク管理 | API-0017, API-0018, API-0019 |
| REQ-0010 | コンテキスト入力テンプレート管理 | API-0028, API-0029, API-0030, API-0031 |

### 7.3 IF-ID → API-ID 対応

| IF-ID | 連携先 | 関連API-ID | 連携内容 |
|-------|--------|-----------|---------|
| IF-0001 | Google OAuth 2.0 | API-0001, API-0002, API-0003 | 認証開始→コールバック→ログアウト |
| IF-0002 | AI分析API | API-0015, API-0016 | AI分析・タスク生成、タスク再生成 |

### 7.4 DAT-ID → API-ID 対応

| DAT-ID | エンティティ | CUD操作のAPI-ID | 参照操作のAPI-ID |
|--------|------------|----------------|----------------|
| DAT-0001 | ユーザー | API-0002（自動作成） | API-0004 |
| DAT-0002 | ジャンル | API-0021, API-0022, API-0023 | API-0020 |
| DAT-0003 | ゲーム/競技 | API-0025, API-0026, API-0027 | API-0024 |
| DAT-0004 | 戦績 | API-0005, API-0008, API-0009 | API-0006, API-0007 |
| DAT-0005 | タスク | API-0015, API-0016, API-0019 | API-0017, API-0018 |
| DAT-0006 | 入力テンプレート | API-0029, API-0030, API-0031 | API-0028 |

---

## 改訂履歴

| 版数 | 日付 | 変更内容 | 担当エージェント | ユーザー確認 |
|------|------|----------|------------------|--------------|
| 1.0 | 2026-03-07 | 初版作成 | orchestrator | |
| 1.1 | 2026-03-08 | API-0032〜0056追加（種目別ダッシュボード系: 意識ポイント、リソース、戦略メモ、パーティ、大会/イベント、アーカイブ）。プロトタイプ同期 | orchestrator | |
