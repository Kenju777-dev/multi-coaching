# 単体テスト仕様書

| 項目 | 内容 |
|------|------|
| プロジェクト | [プロジェクト名] |
| 作成日 | YYYY-MM-DD |
| 作成者 | test-case-writer |
| レビュー状態 | 未レビュー / PASS / FAIL |

## 0. 仕様意図サマリー

> **目的**: developer がRED確認時にテストの意図を素早く把握するためのセクション。

| 仕様項目ID | 仕様の要求 | 検証するテスト観点 | 対応テストケースID |
|-----------|-----------|-----------------|-----------------|
| [SPEC-XXX] | [仕様書のどの要求を検証するか] | [スモーク/入力契約/出力契約/認可/振る舞い] | [UT-XXX-001, ...] |

> - 全テストケースが少なくとも1つの仕様項目に紐づくこと
> - 仕様書の全要求が少なくとも1つのテストケースでカバーされること
> - developer はこのサマリーを読んで「なぜこのテストが必要か」を理解した上で実装すること

## 1. テスト対象モジュール一覧

| # | モジュール | 種別(FE/BE) | テストファイル | 観点数 | ケース数 |
|---|-----------|------------|--------------|--------|---------|
| 1 | [module-name] | FE/BE | [test-file] | [n] | [n] |

## 2. テスト観点マトリクス

各モジュールについて5観点の網羅状況:

| モジュール | スモーク | 入力契約 | 出力契約 | 認可 | 振る舞い | 合計 |
|-----------|---------|---------|---------|------|---------|------|
| [module] | [n]件 | [n]件 | [n]件 | [n]件 | [n]件 | [n]件 |

### 観点の定義

| 観点 | 内容 | 対象 |
|------|------|------|
| スモーク | 基本動作確認(正常系ハッピーパス) | 全機能 |
| 入力契約 | 必須フィールド、型チェック、境界値、危険値 | 入力あり機能 |
| 出力契約 | レスポンス形式、ステータスコード、エラー形式 | API |
| 認可 | 認証必須、ロール別アクセス制御 | 認証あり機能 |
| 振る舞い | ビジネスロジック、状態遷移、計算結果 | コア機能 |

## 3. FEテストレイヤー対応表(フロントエンドのみ)

| 画面ID | 画面名 | L1 存在 | L2 入力契約 | L3 振る舞い | L4 統合 |
|--------|-------|---------|-----------|-----------|---------|
| SCR-XXXX | [名前] | [n]件 | [n]件 | [n]件 | [n]件 |

### レイヤーの定義
- **L1**: コンポーネント存在(render テスト、props テスト)
- **L2**: 入力契約(フォームバリデーション、危険値テスト)
- **L3**: 振る舞い(ユーザーインタラクション、状態変更テスト)
- **L4**: 統合(API連携テスト、ページ全体レンダリングテスト)

## 4. エッジケース設計

### 4.1 同値分割表

| 入力項目 | 有効同値クラス | 無効同値クラス | テストケースID |
|---------|-------------|-------------|-------------|
| [field] | [valid class] | [invalid class] | [ID] |

### 4.2 境界値分析表

| 入力項目 | 最小値 | 最小値-1 | 最大値 | 最大値+1 | テストケースID |
|---------|-------|---------|-------|---------|-------------|
| [field] | [val] | [val] | [val] | [val] | [ID] |

### 4.3 危険値テスト

| 分類 | 値 | 対象(FE/BE/共通) | テスト目的 | テストケースID |
|------|---|-----------------|----------|-------------|
| Wire-level | `"not-a-date"` | BE | 型チェック | [ID] |
| Wire-level | `Number.MAX_SAFE_INTEGER` | BE | オーバーフロー | [ID] |
| Value-level | `NaN` | FE | 内部計算 | [ID] |
| 共通 | `null` | 共通 | null安全性 | [ID] |
| 共通 | `<script>alert(1)</script>` | 共通 | XSS | [ID] |
| 共通 | `' OR 1=1 --` | 共通 | SQLインジェクション | [ID] |
| 共通 | `../../etc/passwd` | 共通 | パストラバーサル | [ID] |

## 5. カバレッジ目標

| メトリクス | 目標 | 測定方法 |
|-----------|------|---------|
| Line | 80%+ | vitest --coverage / pytest --cov |
| Branch | 70%+ | 同上 |
| Function | 80%+ | 同上 |

## 6. モックポリシー

### 許可

| パターン | 用途 | 例 |
|---------|------|---|
| vi.fn() | DI(依存性注入) | `const mockRepo = { findById: vi.fn() }` |
| vi.fn() | コールバック検証 | `const onSubmit = vi.fn()` |

### 禁止

| パターン | 理由 |
|---------|------|
| vi.mock() | モジュール全体の置換は実装との乖離を生む |
| vi.spyOn().mockImplementation() | 内部実装への依存 |

## 7. テストケースサマリー

| 種別 | FE | BE | 合計 |
|------|----|----|------|
| スモーク | [n] | [n] | [n] |
| 入力契約 | [n] | [n] | [n] |
| 出力契約 | [n] | [n] | [n] |
| 認可 | [n] | [n] | [n] |
| 振る舞い | [n] | [n] | [n] |
| **合計** | **[n]** | **[n]** | **[n]** |

---

## 付録A. 記入例（テストケースの具体性基準）

> **重要**: 以下の記入例は「このレベルの具体性が最低限必要」という基準を示す。
> プレースホルダー（`[操作1]`、`[入力1]`等）をそのまま残してはならない。

---

### A-1. NG例（抽象的すぎる ← 禁止）

```markdown
## UT-ACC-001 -- 取引先作成テスト

| 観点 | テスト内容 | 期待結果 |
|------|-----------|---------|
| スモーク | 正常に作成できる | 作成される |
| 入力契約 | 不正データでエラーになる | エラーが返る |
| 出力契約 | 正しいレスポンスが返る | 正しい形式で返る |
```

**なぜNG**: 「何を入力して」「何が返るか」が一切書かれていない。このテストケースではテスト実行者が何をすべきか判断できない。

---

### A-2. OK例 -- BEサービス（AccountService.create）

```markdown
## UT-ACC-001 -- AccountService.create 正常系

| 観点 | テスト名 |
|------|---------|
| スモーク | 必須項目のみで取引先が作成される |

**テストコード設計:**

describe('AccountService.create', () => {
  it('必須項目のみで取引先が作成される', async () => {
    // Arrange
    const mockAccountRepo = {
      create: vi.fn().mockResolvedValue({ id: 'acc-001', name: '株式会社テスト', status: 'active' }),
      findByName: vi.fn().mockResolvedValue(null),  // 重複なし
    }
    const service = new AccountService(mockAccountRepo)
    const input = {
      name: '株式会社テスト',
      industry: '製造業',
      phone: '03-1234-5678',
    }

    // Act
    const result = await service.create(input)

    // Assert
    expect(result.id).toBe('acc-001')
    expect(result.name).toBe('株式会社テスト')
    expect(result.status).toBe('active')
    expect(mockAccountRepo.create).toHaveBeenCalledWith({
      name: '株式会社テスト',
      industry: '製造業',
      phone: '03-1234-5678',
    })
  })
})

**入力と期待結果:**

| 入力フィールド | 値 | 期待結果フィールド | 期待値 |
|--------------|---|-----------------|-------|
| name | `'株式会社テスト'` | result.id | `'acc-001'`（リポジトリ生成） |
| industry | `'製造業'` | result.name | `'株式会社テスト'` |
| phone | `'03-1234-5678'` | result.status | `'active'`（デフォルト） |
```

---

### A-3. OK例 -- BE入力契約（バリデーション）

```markdown
## UT-ACC-002 -- AccountService.create 入力契約

| 観点 | テスト名 |
|------|---------|
| 入力契約 | name未入力で ValidationError が発生する |
| 入力契約 | nameが256文字超で ValidationError が発生する |
| 入力契約 | phoneが不正形式で ValidationError が発生する |

**テストデータ一覧:**

| # | テスト名 | 入力 | 期待エラー | エラーメッセージ |
|---|---------|------|----------|---------------|
| 1 | name未入力 | `{ name: '', industry: '製造業' }` | ValidationError | `'名前は必須です'` |
| 2 | name 256文字超 | `{ name: 'あ'.repeat(257), industry: '製造業' }` | ValidationError | `'名前は256文字以内です'` |
| 3 | phone不正形式 | `{ name: 'テスト', phone: 'abc' }` | ValidationError | `'電話番号の形式が不正です'` |
| 4 | name重複 | `{ name: '既存会社' }`（findByName が既存返却） | ConflictError | `'同名の取引先が既に存在します'` |
```

---

### A-4. OK例 -- FEコンポーネント（AccountForm）

```markdown
## UT-FEACC-001 -- AccountForm コンポーネント

**レイヤー対応:**

| レイヤー | テスト名 | 検証内容 |
|---------|---------|---------|
| L1 存在 | フォームが正しくレンダリングされる | name, industry, phone の3フィールドと保存ボタンが存在 |
| L2 入力契約 | name空欄で保存ボタン押下時エラー表示 | 「名前は必須です」がフォーム上に表示される |
| L3 振る舞い | 保存ボタン押下で onSubmit コールバックが呼ばれる | onSubmit が `{ name: '入力値', industry: '製造業', phone: '03-1234-5678' }` で呼ばれる |
| L4 統合 | APIエラー時にエラーメッセージが表示される | 「保存に失敗しました」がフォーム上に表示される |

**L3テストコード設計:**

describe('AccountForm', () => {
  it('保存ボタン押下で onSubmit が入力データで呼ばれる', async () => {
    // Arrange
    const onSubmit = vi.fn()
    render(<AccountForm onSubmit={onSubmit} />)

    // Act
    await userEvent.type(screen.getByLabelText('取引先名'), '株式会社テスト')
    await userEvent.selectOptions(screen.getByLabelText('業種'), '製造業')
    await userEvent.type(screen.getByLabelText('電話番号'), '03-1234-5678')
    await userEvent.click(screen.getByRole('button', { name: '保存' }))

    // Assert
    expect(onSubmit).toHaveBeenCalledWith({
      name: '株式会社テスト',
      industry: '製造業',
      phone: '03-1234-5678',
    })
  })
})

**具体性チェック（このテストケースが以下を満たすか）:**

| チェック | 確認 |
|---------|:----:|
| 「どの画面/モジュールの」が明記されている | ✅ AccountForm |
| 「どんな操作で」が具体的に書かれている | ✅ name入力→業種選択→phone入力→保存ボタン押下 |
| 「どんなデータを入れて」が具体値で書かれている | ✅ '株式会社テスト', '製造業', '03-1234-5678' |
| 「どんな結果になるか」が検証可能な形で書かれている | ✅ onSubmit が特定の引数で呼ばれる |
```

---

### A-5. 具体性チェックリスト（全テストケースに適用）

> テストケース作成後、全ケースが以下を満たすことを確認すること。
> 1つでも「いいえ」があるテストケースは**書き直し**。

| # | チェック項目 | 基準 |
|---|------------|------|
| 1 | テスト対象が特定できるか | モジュール名・関数名・コンポーネント名が明記されている |
| 2 | 入力データが具体値で書かれているか | `'株式会社テスト'` のような実際の値がある（`[入力値]`は不可） |
| 3 | 期待結果が検証可能か | `expect(result.id).toBe('acc-001')` のような具体的なアサーション |
| 4 | エラーケースのエラーメッセージが書かれているか | `'名前は必須です'` のような具体的なメッセージ |
| 5 | テストコード設計が Arrange/Act/Assert で書かれているか | 各セクションが明確に分離されている |
| 6 | テスト観点カタログの該当カテゴリを網羅しているか | 機能タイプに応じた必須カテゴリの観点がカバーされている |

---

### A-6. OK例 -- 入力バリデーション網羅テスト（カタログカテゴリ1: 入力バリデーション）

> テスト観点カタログ カテゴリ1 の観点を網羅的にカバーする例。

```markdown
## UT-ACC-010 -- AccountService.create 入力バリデーション網羅

| 観点 | テスト名 |
|------|---------|
| 入力契約 | 文字種: サロゲートペアを含む名前が正しくカウントされる |
| 入力契約 | 文字種: 絵文字を含む名前が受理される |
| 入力契約 | 桁数: 名前が最大256文字ちょうどで受理される |
| 入力契約 | 桁数: 名前が257文字で拒否される |
| 入力契約 | 日付: 2024-02-29（うるう年）が受理される |
| 入力契約 | 日付: 2023-02-29（非うるう年）が拒否される |
| 入力契約 | 数値: 金額0が受理される（仕様上0は有効値） |
| 入力契約 | 数値: 負の金額が拒否される |
| 入力契約 | 危険値: XSS文字列がエスケープされる |

**テストデータ一覧:**

| # | テスト名 | 入力 | 期待結果 |
|---|---------|------|---------|
| 1 | サロゲートペア | `{ name: '𠮷田太郎' }` | 正常受理（name.length=4として処理） |
| 2 | 絵文字 | `{ name: '株式会社😀テスト' }` | 正常受理 |
| 3 | 最大桁ちょうど | `{ name: 'あ'.repeat(256) }` | 正常受理 |
| 4 | 最大桁超過 | `{ name: 'あ'.repeat(257) }` | ValidationError: '名前は256文字以内です' |
| 5 | うるう年正常 | `{ date: '2024-02-29' }` | 正常受理 |
| 6 | うるう年異常 | `{ date: '2023-02-29' }` | ValidationError: '有効な日付を入力してください' |
| 7 | 金額ゼロ | `{ amount: 0 }` | 正常受理 |
| 8 | 金額負数 | `{ amount: -100 }` | ValidationError: '金額は0以上で入力してください' |
| 9 | XSS | `{ name: '<script>alert(1)</script>' }` | エスケープされて保存 or ValidationError |
```

---

### A-7. OK例 -- 集計ロジック手計算検証テスト（カタログカテゴリ6: 集計）

```markdown
## UT-RPT-001 -- SalesReportService.aggregate 集計ロジック

| 観点 | テスト名 |
|------|---------|
| 振る舞い | 期間指定で売上合計が手計算値と一致する |
| 振る舞い | カテゴリ別集計の合計が総合計と一致する |
| 振る舞い | 端数処理: 平均値が四捨五入される |
| 振る舞い | 0件データで集計してもエラーにならない |
| 振る舞い | NULL金額を含むデータの集計で除外される |

**テストコード設計:**

describe('SalesReportService.aggregate', () => {
  it('期間指定で売上合計が手計算値と一致する', async () => {
    // Arrange: 手計算可能なデータセット
    const mockRepo = {
      findByPeriod: vi.fn().mockResolvedValue([
        { id: 1, amount: 100000, category: '新規' },
        { id: 2, amount: 200000, category: '新規' },
        { id: 3, amount: 150000, category: '既存' },
      ])
    }
    const service = new SalesReportService(mockRepo)

    // Act
    const result = await service.aggregate({ period: '2024-01' })

    // Assert: 手計算値との一致
    expect(result.total).toBe(450000)       // 100000 + 200000 + 150000
    expect(result.count).toBe(3)
    expect(result.average).toBe(150000)      // 450000 / 3
    expect(result.byCategory['新規']).toBe(300000)  // 100000 + 200000
    expect(result.byCategory['既存']).toBe(150000)
    // 内訳合計 = 総合計の検証
    expect(result.byCategory['新規'] + result.byCategory['既存']).toBe(result.total)
  })

  it('0件データで集計してもエラーにならない', async () => {
    const mockRepo = { findByPeriod: vi.fn().mockResolvedValue([]) }
    const service = new SalesReportService(mockRepo)
    const result = await service.aggregate({ period: '2024-12' })
    expect(result.total).toBe(0)
    expect(result.count).toBe(0)
    expect(result.average).toBe(0)  // 0除算にならない
  })
})
```

---

### A-8. OK例 -- 状態遷移テスト（カタログカテゴリ13: ワークフロー・状態遷移）

```markdown
## UT-DEAL-001 -- DealStatusService.transition 状態遷移

| 観点 | テスト名 |
|------|---------|
| 振る舞い | 正常遷移: 見込み→提案中 |
| 振る舞い | 正常遷移: 提案中→交渉中 |
| 振る舞い | 正常遷移: 交渉中→受注 |
| 振る舞い | 不正遷移: 見込み→交渉中（スキップ禁止） |
| 振る舞い | 不正遷移: 受注→失注（最終状態から変更禁止） |
| 振る舞い | 存在しないステータスへの遷移 |

**状態遷移表:**

| 現在状態 \ 次状態 | 見込み | 提案中 | 交渉中 | 受注 | 失注 |
|----------------|:-----:|:-----:|:-----:|:---:|:---:|
| 見込み | - | ✅ | ✗ | ✗ | ✅ |
| 提案中 | ✗ | - | ✅ | ✗ | ✅ |
| 交渉中 | ✗ | ✗ | - | ✅ | ✅ |
| 受注 | ✗ | ✗ | ✗ | - | ✗ |
| 失注 | ✗ | ✗ | ✗ | ✗ | - |

**テストコード設計:**

describe('DealStatusService.transition', () => {
  // ✅ 正常遷移テスト
  it.each([
    ['見込み', '提案中'],
    ['提案中', '交渉中'],
    ['交渉中', '受注'],
    ['見込み', '失注'],
    ['提案中', '失注'],
    ['交渉中', '失注'],
  ])('%s → %s: 正常遷移', async (from, to) => {
    const deal = { id: 1, status: from }
    const mockRepo = { findById: vi.fn().mockResolvedValue(deal), update: vi.fn() }
    const service = new DealStatusService(mockRepo)
    await service.transition(1, to)
    expect(mockRepo.update).toHaveBeenCalledWith(1, { status: to })
  })

  // ✗ 不正遷移テスト
  it.each([
    ['見込み', '交渉中', '見込みから交渉中への遷移は許可されていません'],
    ['見込み', '受注', '見込みから受注への遷移は許可されていません'],
    ['受注', '失注', '受注は最終状態のため変更できません'],
    ['失注', '見込み', '失注は最終状態のため変更できません'],
  ])('%s → %s: 不正遷移でエラー', async (from, to, expectedMsg) => {
    const deal = { id: 1, status: from }
    const mockRepo = { findById: vi.fn().mockResolvedValue(deal) }
    const service = new DealStatusService(mockRepo)
    await expect(service.transition(1, to)).rejects.toThrow(expectedMsg)
  })
})
```
