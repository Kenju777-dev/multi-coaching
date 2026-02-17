# インフラ構成

## Azure サブスクリプション

| サブスクリプション | 用途 | Key Vault |
|-------------------|------|-----------|
| **wish-box** | 顧客向けプロダクト（テスト/本番環境） | wishbox-kv |
| **internal-systems** | 社内システム | internal-kv |

**Key Vault はサブスクリプション単位で 1 つ共有**。環境ごとにシークレット名で区別する。

---

## リソースグループ構成

### wish-box サブスクリプション

```
wish-box/
├── wishbox-shared-rg              # 共有リソース
│   └── wishbox-kv                 # Key Vault（サブスクリプション共通）
│
├── wishbox-demo-rg                # 共通テスト環境（リソース共有）
│   ├── wishbox-demo-plan          # App Service Plan（共通）
│   │   ├── {project}-demo-api     # 個別プロジェクトの API
│   │   ├── {project}-demo-web     # 個別プロジェクトの Web
│   │   └── ...
│   │
│   └── wishbox-demo-pg            # PostgreSQL（共通、スキーマで分離）
│       ├── schema: {project}
│       └── ...
│
└── {customer}-prod-rg             # 本番環境（顧客ごとに分離）
    ├── {customer}-prod-plan       # 専用 App Service Plan
    ├── {customer}-prod-api
    ├── {customer}-prod-web
    └── {customer}-prod-pg         # 専用 PostgreSQL
```

### テスト環境 vs 本番環境

| 項目 | テスト環境 | 本番環境 |
|------|-----------|---------|
| Resource Group | 共通（wishbox-demo-rg） | 顧客ごと |
| App Service Plan | 共通 | 顧客ごと |
| PostgreSQL | 共通（スキーマ分離） | 顧客ごと |
| Key Vault | 共通（wishbox-kv） | 共通（wishbox-kv） |

### internal-systems サブスクリプション

```
internal-systems/
├── internal-shared-rg          # 共有リソース
│   └── internal-kv             # Key Vault（サブスクリプション共通）
│
├── {project}-{env}-rg          # プロジェクト環境
│   ├── {project}-{env}-plan
│   ├── {project}-{env}-api
│   ├── {project}-{env}-web
│   └── {project}-{env}-pg
```

---

## Key Vault 設計

### サブスクリプション単位で共有

```
wish-box サブスクリプション
└── wishbox-shared-rg
    └── wishbox-kv                    ← 全環境で共有
        │
        │  # テスト環境（共通 DB なのでパスワードは1つ）
        ├── demo-pg-password
        │
        │  # 本番環境（顧客ごと）
        ├── customerA-prod-pg-password
        ├── customerB-prod-pg-password
        │
        │  # 個別プロジェクトの API キー等
        ├── projectX-demo-stripe-key
        ├── customerA-prod-stripe-key
        └── ...

internal-systems サブスクリプション
└── internal-shared-rg
    └── internal-kv               ← 全環境で共有
        ├── dev-pg-password
        ├── prod-pg-password
        └── ...
```

### シークレット命名規則

| 環境 | 形式 | 例 |
|------|------|-----|
| テスト環境 DB | `demo-pg-password` | 共通（1つ） |
| 本番環境 DB | `{customer}-prod-pg-password` | customerA-prod-pg-password |
| API キー（テスト） | `{project}-demo-{service}-key` | sfa-demo-stripe-key |
| API キー（本番） | `{customer}-prod-{service}-key` | customerA-prod-stripe-key |

---

## 命名規則

| リソース | 形式 | 例 |
|---------|------|-----|
| Resource Group (共有) | `{project}-shared-rg` | wishbox-shared-rg |
| Resource Group (環境) | `{project}-{env}-rg` | wishbox-demo-rg |
| App Service Plan | `{project}-{env}-plan` | wishbox-demo-plan |
| Web App | `{project}-{env}-web` | wishbox-demo-web |
| API App | `{project}-{env}-api` | wishbox-demo-api |
| PostgreSQL | `{project}-{env}-pg` | wishbox-demo-pg |
| Key Vault | `{project}-kv` | wishbox-kv |

---

## テスト環境でのプロジェクト追加

共通リソース（wishbox-demo-plan, wishbox-demo-pg）を使用。

### 1. App Service 作成（共通 Plan を使用）

```bash
# API App
az webapp create \
  --name {project}-demo-api \
  --resource-group wishbox-demo-rg \
  --plan wishbox-demo-plan \
  --runtime "NODE|22-lts"

# Web App
az webapp create \
  --name {project}-demo-web \
  --resource-group wishbox-demo-rg \
  --plan wishbox-demo-plan \
  --runtime "NODE|22-lts"

# HTTP/2 有効化
az webapp config set --name {project}-demo-api --resource-group wishbox-demo-rg --http20-enabled true
az webapp config set --name {project}-demo-web --resource-group wishbox-demo-rg --http20-enabled true
```

### 2. PostgreSQL スキーマ作成（共通 DB を使用）

```bash
# psql で接続してスキーマ作成
psql "postgresql://pgadmin:<password>@wishbox-demo-pg.postgres.database.azure.com:5432/postgres?sslmode=require"

CREATE SCHEMA {project};
GRANT ALL ON SCHEMA {project} TO pgadmin;
```

### 3. 環境変数設定

```bash
# API 環境変数
az webapp config appsettings set \
  --name {project}-demo-api \
  --resource-group wishbox-demo-rg \
  --settings \
    DATABASE_URL="postgresql://pgadmin:<password>@wishbox-demo-pg.postgres.database.azure.com:5432/postgres?sslmode=require&schema={project}" \
    NODE_ENV=development \
    FRONTEND_URL="https://{project}-demo-web.azurewebsites.net"

# Web 環境変数
az webapp config appsettings set \
  --name {project}-demo-web \
  --resource-group wishbox-demo-rg \
  --settings \
    NEXT_PUBLIC_API_URL="https://{project}-demo-api.azurewebsites.net" \
    NODE_ENV=development
```

---

## 本番環境構築（顧客ごと）

顧客ごとに専用リソースを作成。

### 1. Resource Group 作成

```bash
az group create --name {customer}-prod-rg --location japaneast
```

### 2. App Service Plan 作成

```bash
az appservice plan create \
  --name {customer}-prod-plan \
  --resource-group {customer}-prod-rg \
  --sku B1 \
  --is-linux \
  --location japaneast
```

### 3. App Service 作成

```bash
# API
az webapp create \
  --name {customer}-prod-api \
  --resource-group {customer}-prod-rg \
  --plan {customer}-prod-plan \
  --runtime "NODE|22-lts"

# Web
az webapp create \
  --name {customer}-prod-web \
  --resource-group {customer}-prod-rg \
  --plan {customer}-prod-plan \
  --runtime "NODE|22-lts"

# HTTP/2 有効化
az webapp config set --name {customer}-prod-api --resource-group {customer}-prod-rg --http20-enabled true
az webapp config set --name {customer}-prod-web --resource-group {customer}-prod-rg --http20-enabled true
```

### 4. PostgreSQL 作成

```bash
az postgres flexible-server create \
  --name {customer}-prod-pg \
  --resource-group {customer}-prod-rg \
  --location japaneast \
  --tier Burstable \
  --sku-name Standard_B1ms \
  --storage-size 32 \
  --version 16 \
  --admin-user pgadmin \
  --admin-password <password>

# パスワードを Key Vault に保存
az keyvault secret set \
  --vault-name wishbox-kv \
  --name {customer}-prod-pg-password \
  --value <password>
```

### 5. 環境変数設定

```bash
# API 環境変数
az webapp config appsettings set \
  --name {customer}-prod-api \
  --resource-group {customer}-prod-rg \
  --settings \
    DATABASE_URL="postgresql://pgadmin:<password>@{customer}-prod-pg.postgres.database.azure.com:5432/{customer}?sslmode=require" \
    NODE_ENV=production \
    FRONTEND_URL="https://{customer}-prod-web.azurewebsites.net"

# Web 環境変数
az webapp config appsettings set \
  --name {customer}-prod-web \
  --resource-group {customer}-prod-rg \
  --settings \
    NEXT_PUBLIC_API_URL="https://{customer}-prod-api.azurewebsites.net" \
    NODE_ENV=production
```

---

## リソース SKU 一覧

| リソース | SKU | 備考 |
|---------|-----|------|
| App Service Plan | Linux B1 | Basic tier |
| PostgreSQL | Standard_B1ms | Burstable, 32GB |
| Key Vault | Standard | 操作課金 |

---

## コスト目安

| リソース | SKU | 月額目安 |
|---------|-----|---------|
| App Service Plan | Linux B1 | ~¥1,500 |
| PostgreSQL | Standard_B1ms (32GB) | ~¥2,500 |
| Key Vault | Standard | ~¥0（操作課金） |
| **合計** | | **~¥4,000/月** |

※ テスト環境想定。本番は負荷に応じてスケールアップ。

---

## 環境変数一覧

| App | 変数 | 説明 |
|-----|------|------|
| API | `DATABASE_URL` | PostgreSQL 接続文字列 |
| API | `NODE_ENV` | development / production |
| API | `FRONTEND_URL` | Web App の URL（CORS 用） |
| Web | `NEXT_PUBLIC_API_URL` | API App の URL |
| Web | `NODE_ENV` | development / production |

---

## 接続文字列形式

```
postgresql://{user}:{password}@{host}.postgres.database.azure.com:5432/{database}?sslmode=require
```

| パラメータ | 値 |
|-----------|-----|
| user | pgadmin |
| password | Key Vault から取得 |
| host | {project}-{env}-pg |
| database | {project} |

---

## 新規サブスクリプションでの構築手順

### 1. サブスクリプション切り替え

```bash
# サブスクリプション一覧
az account list -o table

# 切り替え
az account set --subscription "internal-systems"
```

### 2. 共有リソース作成

```bash
# 共有 RG
az group create --name internal-shared-rg --location japaneast

# Key Vault
az keyvault create \
  --name internal-kv \
  --resource-group internal-shared-rg \
  --location japaneast
```

### 3. 環境リソース作成

```bash
# 環境 RG
az group create --name tool-dev-rg --location japaneast

# App Service Plan
az appservice plan create \
  --name tool-dev-plan \
  --resource-group tool-dev-rg \
  --sku B1 --is-linux --location japaneast

# PostgreSQL
az postgres flexible-server create \
  --name tool-dev-pg \
  --resource-group tool-dev-rg \
  --location japaneast \
  --tier Burstable --sku-name Standard_B1ms \
  --storage-size 32 --version 16 \
  --admin-user pgadmin --admin-password <password>

# パスワードを Key Vault に保存
az keyvault secret set \
  --vault-name internal-kv \
  --name dev-pg-password \
  --value <password>

# API App
az webapp create \
  --name tool-dev-api \
  --resource-group tool-dev-rg \
  --plan tool-dev-plan \
  --runtime "NODE|22-lts"

# Web App
az webapp create \
  --name tool-dev-web \
  --resource-group tool-dev-rg \
  --plan tool-dev-plan \
  --runtime "NODE|22-lts"

# HTTP/2 有効化
az webapp config set --name tool-dev-api --resource-group tool-dev-rg --http20-enabled true
az webapp config set --name tool-dev-web --resource-group tool-dev-rg --http20-enabled true
```

### 4. 環境変数設定

```bash
az webapp config appsettings set \
  --name tool-dev-api \
  --resource-group tool-dev-rg \
  --settings \
    DATABASE_URL="postgresql://pgadmin:<password>@tool-dev-pg.postgres.database.azure.com:5432/tool?sslmode=require" \
    NODE_ENV=development \
    FRONTEND_URL="https://tool-dev-web.azurewebsites.net"

az webapp config appsettings set \
  --name tool-dev-web \
  --resource-group tool-dev-rg \
  --settings \
    NEXT_PUBLIC_API_URL="https://tool-dev-api.azurewebsites.net" \
    NODE_ENV=development
```

---

## nickq CLI との連携

### データベース操作

```bash
nickq db status --demo       # 接続確認
nickq db push --demo         # スキーマ反映（開発用）
nickq db migrate --demo      # マイグレーション実行
nickq db studio --demo       # Drizzle Studio 起動
nickq db setup --demo        # セットアップ（スキーマ作成 + .env.local 生成）
nickq db exec --demo --file seed.sql   # SQL 実行
```

### シークレット管理

```bash
nickq secret show --demo             # 現在の環境変数を表示
nickq secret diff --demo             # ローカルとリモートの差分確認
nickq secret set --demo              # App Service に環境変数を設定
nickq secret set --production        # 本番環境に環境変数を設定
nickq secret set --production --force  # 既存の JWT_SECRET 等も上書き
```

### デプロイ

```bash
nickq deploy --demo --target all     # API + Web 両方
nickq deploy --demo --target api     # API のみ
nickq deploy --demo --target web     # Web のみ
nickq deploy --demo --dry-run        # 確認のみ
```

### インフラ構築

```bash
nickq infra status                           # 環境状態確認
nickq infra create-prod --customer <name>    # 本番環境一括作成
nickq infra create-prod --customer <name> --dry-run  # 事前確認
```

### 自動デプロイ（Phase 7）

```bash
# GitHub リポジトリ + Azure インフラ + OIDC + CI/CD 一括セットアップ
node .claude/scripts/auto-deploy.mjs --customer <name> --dry-run   # 事前確認
node .claude/scripts/auto-deploy.mjs --customer <name>             # 実行
```

> nickq CLI は `.claude/config/deploy-settings.json` で環境設定を管理する。

---

## 自動デプロイ セットアップガイド

> Azure サブスクリプションは既存のものを使用する前提。新規契約は不要。
>
> **用語**: 本ガイドで `{customer}` / 「システム」とは、NickQ-system フレームワークが生成・デプロイするシステム（リポジトリ）を指す。CLI 引数の `--customer <name>` に対応する。

---

### 人が手動でやること

NickQ-system フレームワークの CI を動かすために、以下の初期設定が必要。
全てのコマンドは**ローカル PC のターミナル**（PowerShell / bash / zsh 等）で実行する。

> これらは Azure / GitHub の仕様上、ブラウザ操作や対話的認証が必要なため自動化できない項目。
> 初回セットアップ完了後は、PAT の有効期限切れ時のみ対応が必要。

---

#### Step 1: Azure OIDC 初期構築（組織で1回だけ）

GitHub Actions が Azure にパスワードなしでログインするための仕組み（OIDC）を構築する。
ローカル PC で Azure CLI にログインし、auto-deploy.mjs を1回実行する。

**1-1. Azure CLI のインストール確認**

```powershell
# Azure CLI がインストールされているか確認
az --version

# 未インストールの場合:
# Windows: winget install -e --id Microsoft.AzureCLI
# Mac:     brew install azure-cli
# Linux:   curl -sL https://aka.ms/InstallAzureCLIDeb | sudo bash
```

**1-2. Azure にログイン**

```powershell
# ブラウザが開いて Azure の認証画面が表示される
# 組織の Azure アカウントでログインする
az login
```

- ブラウザでの対話的認証が必要なため、CI では実行できない（だからこの Step だけローカル）
- ログイン後、使用するサブスクリプションが自動選択される

```powershell
# 正しいサブスクリプションが選択されているか確認
az account show --query "{name:name, id:id}" -o table

# 違うサブスクリプションを使いたい場合
az account list --query "[].{name:name, id:id}" -o table
az account set --subscription "<サブスクリプション名 or ID>"
```

**1-3. auto-deploy.mjs を初回実行**

```powershell
# NickQ-system リポジトリのルートに移動
cd <NickQ-system のパス>

# まず dry-run で実行計画を確認（実際には何も変更しない）
node .claude/scripts/auto-deploy.mjs --customer <最初のシステム名> --dry-run

# 問題なければ実行（OIDC App Registration + GitHub Secrets が自動設定される）
node .claude/scripts/auto-deploy.mjs --customer <最初のシステム名>
```

この実行により以下が自動構築される:
- Azure App Registration + Service Principal（OIDC 用）
- Federated Credentials（GitHub Actions → Azure 連携）
- RBAC 割り当て（Contributor, Key Vault Secrets User）
- GitHub Secrets（`AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`）
- GitHub Environment（`production`, `development`）

> **以降、`az login` のローカル実行は不要。**
> 2回目以降のシステムデプロイは CI（auto-deploy.yml）が OIDC で Azure にログインするため、
> ローカルでの認証は必要ない。

---

#### Step 2: GitHub PAT の作成と登録（組織で1回 + 期限切れ時に再実施）

auto-deploy.yml がシステムのリポジトリを作成・操作するために、GitHub PAT が必要。

**2-1. PAT の作成（GitHub UI）**

1. ブラウザで GitHub にログイン
2. 右上のアイコン → **Settings** をクリック
3. 左メニュー最下部の **Developer settings** をクリック
4. **Personal access tokens** → **Fine-grained tokens** をクリック
5. **Generate new token** をクリック
6. 以下を入力：

| 設定項目 | 値 | 補足 |
|---------|-----|------|
| Token name | `nickq-auto-deploy` | 任意の名前。用途がわかるように |
| Expiration | **90 days**（推奨） | 最大1年。短いほど安全だが更新頻度が上がる |
| Description | `NickQ auto-deploy CI` | 任意 |
| Resource owner | 自分のアカウント or 組織 | auto-deploy.mjs がリポ作成する先のオーナー |
| Repository access | **All repositories** | システムリポを新規作成するため |

7. **Permissions** を展開して以下を設定：

| カテゴリ | 権限名 | レベル | 理由 |
|---------|--------|-------|------|
| Repository | Administration | **Read and write** | リポジトリの作成・設定変更 |
| Repository | Contents | **Read and write** | ソースコードの push |
| Repository | Metadata | **Read-only** | リポジトリ情報の取得（自動付与） |
| Repository | Secrets | **Read and write** | GitHub Secrets の設定 |
| Repository | Variables | **Read and write** | GitHub Variables の設定 |
| Repository | Environments | **Read and write** | GitHub Environment の作成 |
| Repository | Workflows | **Read and write** | ワークフローファイルの push |
| Organization | Members | **Read-only** | コラボレーター招待 |

8. **Generate token** をクリック
9. **表示されたトークン（`github_pat_...`）をコピー**

> **重要**: この画面を閉じるとトークンは二度と表示されない。
> 必ずコピーしてから次の Step に進むこと。

**2-2. PAT を GitHub Secrets に登録**

1. ブラウザで **NickQ-system リポジトリ** を開く
2. **Settings** → **Secrets and variables** → **Actions** をクリック
3. **New repository secret** をクリック
4. 以下を登録：

| Name | Secret |
|------|--------|
| `GH_DEPLOY_PAT` | Step 2-1 でコピーした PAT |

5. **Add secret** をクリック

> Step 1 の auto-deploy.mjs 初回実行で `AZURE_CLIENT_ID`、`AZURE_TENANT_ID`、
> `AZURE_SUBSCRIPTION_ID` は自動設定済み。手動での登録は不要。

---

#### 初回セットアップ完了の確認

以下の状態になっていれば初回セットアップは完了:

| 確認項目 | 確認方法 |
|---------|---------|
| GitHub Secrets に 4 件登録済み | リポ Settings → Secrets → `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `GH_DEPLOY_PAT` が存在 |
| GitHub Environment が存在 | リポ Settings → Environments → `production`, `development` が存在 |
| Azure に App Registration が存在 | Azure Portal → Microsoft Entra ID → App registrations → `nickq-system-oidc` 等の名前で存在 |

**以降は全て CI が自動で行う。人の操作は PAT の期限切れ時のみ。**

---

#### 定期メンテナンス: GitHub PAT の更新

GitHub PAT には有効期限がある（推奨90日）。期限切れになると auto-deploy.yml がシステムリポを操作できなくなる。

**期限切れの症状:**
- auto-deploy.yml の実行が「Resource not accessible by integration」等のエラーで失敗する
- GitHub から「Your personal access token has expired」のメール通知が届く

**更新手順:**

1. 上記 **Step 2-1** と同じ手順で新しい PAT を作成する
   - 以前と同じ権限設定で OK
2. NickQ-system リポジトリの **Settings** → **Secrets and variables** → **Actions** を開く
3. `GH_DEPLOY_PAT` の横にある鉛筆アイコン（Edit）をクリック
4. 新しい PAT を貼り付けて **Update secret** をクリック

> 古い PAT は GitHub の Settings → Developer settings → Personal access tokens で削除できる。
> 新しい PAT が正常に動作することを確認してから削除すること。

---

### フレームワーク CI: auto-deploy.yml（システムデプロイ）

新しいシステムのデプロイは、フレームワークが `auto-deploy.yml`（`workflow_dispatch`）を通じて CI 上で自動実行する。

**ワークフロー**: `.github/workflows/auto-deploy.yml`
**トリガー**: `workflow_dispatch`（フレームワークの Phase 7 またはGitHub UI から手動実行）
**認証**: Azure OIDC（`AZURE_CLIENT_ID` 等）+ GitHub PAT（`GH_DEPLOY_PAT`）

#### 入力パラメータ

| パラメータ | 必須 | 説明 |
|-----------|:----:|------|
| `customer` | Yes | システム名（小文字英数字 + ハイフン） |
| `owner` | Yes | GitHub リポジトリオーナー（org or user） |
| `repo-name` | No | リポジトリ名（デフォルト: customer 名） |
| `dry-run` | No | true で事前確認のみ（実行しない） |
| `skip-oidc` | No | 既存 App Registration を使う場合 true（デフォルト: true） |
| `oidc-app-id` | No | skip-oidc=true 時の App Registration appId |

#### auto-deploy.mjs が実行する処理（全て冪等）

| # | 処理 | 備考 |
|---|------|------|
| 1 | GitHub private リポジトリ作成 + コラボレーター招待 | 既存なら skip |
| 2 | ソースコード同期（.deployignore ベース） | 差分のみ同期 |
| 3 | Azure 本番インフラ一括構築（RG, Plan, App Service, PG） | `nickq infra create-prod` |
| 4 | Azure 共有リソース確認/作成（KV, demo RG, Plan, PG） | 既存なら skip |
| 5 | OIDC App Registration + Service Principal 作成 | システムリポ用の Azure ↔ GitHub 連携 |
| 6 | Federated Credentials 設定 | システムリポの CI が Azure にログインするため |
| 7 | RBAC 割り当て（Contributor, Key Vault Secrets User） | デプロイ権限 |
| 8 | GitHub Secrets 設定（CLIENT_ID, TENANT_ID, SUBSCRIPTION_ID） | システムリポの CI 認証情報 |
| 9 | GitHub Environment + Variables 設定（CUSTOMER_NAME 等） | システムリポの CI がリソース名を解決するため |
| 10 | develop / production ブランチ push → デプロイ CI 自動起動 | push トリガーで下記 CI が走る |

---

### デプロイ CI: deploy-demo.yml / deploy-production.yml

コード push 時に自動実行されるデプロイワークフロー。

| ワークフロー | トリガー | 環境 |
|-------------|---------|------|
| `deploy-demo.yml` | `develop` ブランチに push | Demo（共有リソース） |
| `deploy-production.yml` | `production` ブランチに push | 本番（システム専用リソース） |

#### 各ステップ（全て自動）

| # | 処理 | タイミング |
|---|------|-----------|
| 1 | Azure OIDC ログイン（パスワードなし） | 毎回 |
| 2 | App Service 自動作成（Demo: 共有 Plan / Prod: `nickq infra create-prod`） | 未存在時のみ |
| 3 | 環境変数の自動設定（`nickq secret set`） | 毎回 |
| 4 | PostgreSQL DB 自動作成 | 未存在時のみ |
| 5 | PostgreSQL ファイアウォール開閉 | 毎回（CI Runner IP を一時許可） |
| 6 | App Service へのデプロイ（`nickq deploy`） | 毎回 |

---

### 全体フロー図

```
[初回ブートストラップ（人が1回だけ実施）]
  GitHub PAT 作成 → GitHub Secrets 設定 → Environment 作成
  （OIDC 未構築なら: az login → auto-deploy.mjs を1回ローカル実行）
                    ↓
[フレームワーク Phase 7 / 手動トリガー]
  auto-deploy.yml (workflow_dispatch)
                    ↓
[auto-deploy.mjs が CI 上で全自動実行]
  ├── システム GitHub リポ作成 + ソースコード同期
  ├── Azure インフラ構築（本番 RG, Plan, App Service, PG）
  ├── OIDC 設定（App Registration → Federated Credentials → RBAC）
  ├── システムリポ GitHub Secrets/Variables 設定
  └── develop + production ブランチ push
                    ↓
[デプロイ CI が自動実行（push トリガー）]
  ├── develop push → deploy-demo.yml
  │     ├── App Service 自動作成（未存在時）
  │     ├── DB 自動作成 + 環境変数設定
  │     └── Demo 環境にデプロイ
  └── production push → deploy-production.yml
        ├── 本番インフラ確認/作成
        └── 本番環境にデプロイ
                    ↓
[完了] Demo + 本番の両環境が稼働
```

---

### トラブルシューティング

| 症状 | 原因 | 対処 |
|------|------|------|
| auto-deploy.yml で OIDC ログイン失敗 | GitHub Secrets 未設定 or App Registration 不一致 | 「初回ブートストラップ Step 2」を確認 |
| auto-deploy.yml でシステムリポ作成失敗 | `GH_DEPLOY_PAT` 未設定 or PAT 権限不足 | PAT を再作成し `GH_DEPLOY_PAT` を更新 |
| デプロイ CI で OIDC ログイン失敗 | システムリポの GitHub Secrets 未設定 | auto-deploy.yml を再実行（冪等） |
| デプロイ CI で App Service 作成失敗 | RBAC 権限不足 or Plan 未作成 | auto-deploy.yml を再実行 |
| デプロイ CI で DB 接続失敗 | ファイアウォール or DB 未作成 | CI を再実行（自動で FW 開閉・DB 作成される） |
| GitHub PAT 期限切れ | PAT の Expiration 超過 | PAT 再作成 → `GH_DEPLOY_PAT` Secret 更新 |
