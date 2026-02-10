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

## mesh CLI との連携

### 初期化（既存環境に接続）

```bash
mesh init --azure demo
```

- Key Vault からパスワード取得
- DATABASE_URL を .env.local に設定
- config.json に Azure 設定を保存

### データベース操作

```bash
mesh db status    # 接続確認
mesh db push      # スキーマ反映（開発用）
mesh db migrate   # マイグレーション実行
mesh db studio    # Drizzle Studio 起動
```

### デプロイ（GitHub Actions）

```bash
# Phase 6（UAT）: demo 環境へデプロイ
gh workflow run deploy -f environment=demo

# Phase 7（本番移行）: prod 環境へデプロイ
gh workflow run deploy -f environment=prod

# デプロイ状況確認
gh run list --workflow=deploy --limit 3
```

> **注意**: デプロイは Phase 5 では実行しない。Phase 6 以降で GitHub Actions ワークフローにより実行する。
> ワークフロー定義: `.github/workflows/deploy.yml`（テンプレート: `.claude/docs/成果物テンプレート/06_本番移行/github-actions-deploy.yml`）
