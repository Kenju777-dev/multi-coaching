// ========================================
// SalesQuest データ管理（プロトタイプ）
// CHG-001対応: アクションログのリード紐づけ
// ========================================

// ローカルストレージのキー
const STORAGE_KEYS = {
    LEADS: 'sfa_leads',
    OPPORTUNITIES: 'sfa_opportunities',
    ACCOUNTS: 'sfa_accounts',
    ACTIVITIES: 'sfa_activities',
    ACTION_LOGS: 'sfa_action_logs',
    PROJECTS: 'sfa_projects',       // CHG-002追加
    ASSIGNMENTS: 'sfa_assignments', // CHG-002追加
    USERS: 'sfa_users',             // CHG-002追加
    // CHG-003追加: マスタ管理・権限管理
    MEMBERS: 'sfa_members',
    CLASSES: 'sfa_classes',
    SECTORS: 'sfa_sectors',
    PROBABILITIES: 'sfa_probabilities',
    SECTOR_PRICES: 'sfa_sector_prices', // CHG-009: PRICES → SECTOR_PRICES にリネーム
    ITEMS: 'sfa_items',
    CONTRACT_TYPES: 'sfa_contract_types',
    DEAL_TYPES: 'sfa_deal_types',
    ROLES: 'sfa_roles',
    PERMISSIONS: 'sfa_permissions',
    SALES_TARGETS: 'sfa_sales_targets',
    SALES_PLANS: 'sfa_sales_plans',
    // CHG-006追加: 契約・組織・連絡先
    CONTRACTS: 'sfa_contracts',
    ORGANIZATIONS: 'sfa_organizations',
    CONTACTS: 'sfa_contacts',
    // CHG-005追加: 精算方法・支払いサイト・請求書書式マスタ
    PAYMENT_METHODS: 'sfa_payment_methods',
    PAYMENT_TERMS: 'sfa_payment_terms',
    INVOICE_FORMATS: 'sfa_invoice_formats',
    // CHG-008追加: Tierマスタ
    TIERS: 'sfa_tiers',
    // CHG-010追加: 商談連絡先中間テーブル
    OPPORTUNITY_CONTACTS: 'sfa_opportunity_contacts',
    // CHG-011追加: 失注理由マスタ
    LOST_REASONS: 'sfa_lost_reasons',
    // CHG-013追加: 検索バリアント
    SEARCH_VARIANTS: 'sfa_search_variants'
};

// 商談フェーズマスタ
const OPPORTUNITY_PHASES = [
    { id: 1, key: 'lead_generation', name: 'リード創出' },
    { id: 2, key: 'introduction', name: 'サービス・会社紹介' },
    { id: 3, key: 'needs_identification', name: 'ニーズ特定' },
    { id: 4, key: 'proposal_1', name: '提案①' },
    { id: 5, key: 'proposal_2', name: '提案②' },
    { id: 6, key: 'proposal_3', name: '提案③' },
    { id: 7, key: 'verbal_agreement', name: '口頭内示' },
    { id: 8, key: 'won', name: '受注' }
];

// アクション種別マスタ
const ACTION_TYPES = [
    { id: 'call', name: '電話', icon: 'fa-phone' },
    { id: 'email', name: 'メール', icon: 'fa-envelope' },
    { id: 'meeting', name: '打ち合わせ', icon: 'fa-users' },
    { id: 'visit', name: '訪問', icon: 'fa-building' },
    { id: 'proposal', name: '提案', icon: 'fa-file-alt' },
    { id: 'demo', name: 'デモ', icon: 'fa-desktop' },
    { id: 'other', name: 'その他', icon: 'fa-clipboard' }
];

// リードステータス定義
const LEAD_STATUSES = [
    { id: 'new', name: '新規', color: '#2196f3' },
    { id: 'contacted', name: '連絡済み', color: '#ff9800' },
    { id: 'qualified', name: '適格', color: '#4caf50' },
    { id: 'unqualified', name: '不適格', color: '#9e9e9e' }
];

// リード評価（Rating）定義
const LEAD_RATINGS = [
    { id: 'hot', name: 'Hot', icon: 'fa-fire', color: '#f44336' },
    { id: 'warm', name: 'Warm', icon: 'fa-thermometer-half', color: '#ff9800' },
    { id: 'cold', name: 'Cold', icon: 'fa-snowflake', color: '#2196f3' }
];

// サンプルデータ
const sampleLeads = [
    {
        id: 'lead_001',
        firstName: '健一',
        lastName: '田中',
        company: '株式会社テックソリューション',
        title: '情報システム部 部長',
        email: 'tanaka@techsolution.co.jp',
        phone: '03-1234-5678',
        mobile: '090-1234-5678',
        website: 'https://techsolution.co.jp',
        industry: 'it',
        employees: '100-500',
        annualRevenue: 5000000000,
        rating: 'hot',
        status: 'new',
        source: 'web',
        address: {
            postalCode: '100-0001',
            prefecture: '東京都',
            city: '千代田区',
            street: '丸の内1-1-1'
        },
        description: 'Webサイトからの問い合わせ。CRMシステムに興味あり。',
        notes: '予算は来期から確保予定。決裁権あり。',
        ownerId: 'user_001',
        createdAt: '2026-01-15T10:30:00',
        isDeleted: false,
        deletedAt: null
    },
    {
        id: 'lead_002',
        firstName: '美咲',
        lastName: '佐藤',
        company: '有限会社グローバルトレード',
        title: '営業部 課長',
        email: 'sato@globaltrade.jp',
        phone: '06-9876-5432',
        mobile: '080-9876-5432',
        website: 'https://globaltrade.jp',
        industry: 'retail',
        employees: '50-100',
        annualRevenue: 1000000000,
        rating: 'warm',
        status: 'contacted',
        source: 'referral',
        address: {
            postalCode: '530-0001',
            prefecture: '大阪府',
            city: '大阪市北区',
            street: '梅田2-2-2'
        },
        description: '営業部長からの紹介。来週訪問予定。',
        notes: '競合製品を現在使用中。乗り換え検討。',
        ownerId: 'user_001',
        createdAt: '2026-01-14T14:00:00',
        isDeleted: false,
        deletedAt: null
    },
    {
        id: 'lead_003',
        firstName: '大輔',
        lastName: '鈴木',
        company: 'イノベーション株式会社',
        title: '代表取締役',
        email: 'suzuki@innovation.co.jp',
        phone: '045-1111-2222',
        mobile: '070-1111-2222',
        website: 'https://innovation.co.jp',
        industry: 'manufacturing',
        employees: '500-1000',
        annualRevenue: 10000000000,
        rating: 'hot',
        status: 'qualified',
        source: 'event',
        address: {
            postalCode: '220-0012',
            prefecture: '神奈川県',
            city: '横浜市西区',
            street: 'みなとみらい3-3-3'
        },
        description: '展示会で名刺交換。予算確保済み。',
        notes: '来月中に発注したいとのこと。優先対応必要。',
        ownerId: 'user_002',
        createdAt: '2026-01-12T09:15:00',
        isDeleted: false,
        deletedAt: null
    },
    {
        id: 'lead_004',
        firstName: '由美',
        lastName: '山本',
        company: '株式会社デジタルマーケティング',
        title: 'マーケティング部 マネージャー',
        email: 'yamamoto@digimk.co.jp',
        phone: '03-5555-6666',
        mobile: '',
        website: 'https://digimk.co.jp',
        industry: 'service',
        employees: '10-50',
        annualRevenue: 300000000,
        rating: 'warm',
        status: 'new',
        source: 'campaign',
        address: {
            postalCode: '150-0001',
            prefecture: '東京都',
            city: '渋谷区',
            street: '神宮前4-4-4'
        },
        description: 'メールキャンペーンからの問い合わせ。MA導入検討中。',
        notes: '現在は手動でメール配信。効率化が課題。',
        ownerId: 'user_001',
        createdAt: '2026-01-20T11:00:00',
        isDeleted: false,
        deletedAt: null
    },
    {
        id: 'lead_005',
        firstName: '隆',
        lastName: '高橋',
        company: 'フューチャーシステムズ株式会社',
        title: 'CTO',
        email: 'takahashi@futuresys.jp',
        phone: '06-3333-4444',
        mobile: '090-3333-4444',
        website: 'https://futuresys.jp',
        industry: 'it',
        employees: '100-500',
        annualRevenue: 8000000000,
        rating: 'cold',
        status: 'contacted',
        source: 'web',
        address: {
            postalCode: '541-0041',
            prefecture: '大阪府',
            city: '大阪市中央区',
            street: '北浜5-5-5'
        },
        description: '基幹システム刷新を検討中。予算規模大きい。',
        notes: '来年度のプロジェクト。長期的なフォロー必要。',
        ownerId: 'user_002',
        createdAt: '2026-01-18T14:30:00',
        isDeleted: false,
        deletedAt: null
    }
];

const sampleAccounts = [
    {
        id: 'acc_001',
        accountCode: 'ACC-0001',
        name: '株式会社テックソリューション',
        industry: 'it',
        contact: '田中 健一',
        phone: '03-1234-5678',
        rank: 'A',
        accountOwnerId: 'user_001',
        paymentMethod: '銀行振込',
        paymentTerms: '月末締め翌月末払い',
        invoiceFormat: '標準',
        invoiceDestination: '〒100-0001 東京都千代田区丸の内1-1-1 株式会社テックソリューション 経理部宛',
        createdAt: '2026-01-10T10:00:00'
    },
    {
        id: 'acc_002',
        accountCode: 'ACC-0002',
        name: '有限会社グローバルトレード',
        industry: 'retail',
        contact: '佐藤 美咲',
        phone: '06-9876-5432',
        rank: 'B',
        accountOwnerId: 'user_001',
        paymentMethod: '銀行振込',
        paymentTerms: '月末締め翌々月末払い',
        invoiceFormat: '明細付き',
        invoiceDestination: '〒530-0001 大阪府大阪市北区梅田2-2-2 有限会社グローバルトレード 経理課宛',
        createdAt: '2026-01-08T14:30:00'
    },
    {
        id: 'acc_003',
        accountCode: 'ACC-0003',
        name: 'フューチャーバンク株式会社',
        industry: 'finance',
        contact: '伊藤 誠',
        phone: '03-2222-3333',
        rank: 'A',
        accountOwnerId: 'user_002',
        paymentMethod: '口座振替',
        paymentTerms: '月末締め翌月末払い',
        invoiceFormat: '標準',
        invoiceDestination: '〒103-0028 東京都中央区八重洲3-3-3 フューチャーバンク株式会社 総務部宛',
        createdAt: '2026-01-05T09:00:00'
    },
    {
        id: 'acc_004',
        accountCode: 'ACC-0004',
        name: '東京精密工業株式会社',
        industry: 'manufacturing',
        contact: '渡辺 修',
        phone: '045-7777-8888',
        rank: 'B',
        accountOwnerId: 'user_002',
        paymentMethod: '手形',
        paymentTerms: '20日締め翌月末払い',
        invoiceFormat: '合算',
        invoiceDestination: '〒220-0012 神奈川県横浜市西区みなとみらい4-4-4 東京精密工業株式会社 経理部宛',
        createdAt: '2026-01-03T15:00:00'
    },
    {
        id: 'acc_005',
        accountCode: 'ACC-0005',
        name: '株式会社サービスプラス',
        industry: 'service',
        contact: '中村 恵子',
        phone: '06-1111-2222',
        rank: 'C',
        accountOwnerId: 'user_003',
        paymentMethod: '銀行振込',
        paymentTerms: '都度請求',
        invoiceFormat: '標準',
        invoiceDestination: '〒541-0041 大阪府大阪市中央区北浜5-5-5 株式会社サービスプラス 管理部宛',
        createdAt: '2025-12-20T11:00:00'
    }
];

const sampleOpportunities = [
    {
        id: 'opp_001',
        name: 'CRMシステム導入プロジェクト',
        accountId: 'acc_001',
        sectorId: 'sec_001',
        accountManagerId: 'mem_001',
        amount: 50000000,
        probability: 70,
        phaseId: 5,
        expectedOrderDate: '2026-02-28',
        contractStartDate: '2026-03-15',
        contractEndDate: '2026-09-30',
        monthlyRevenue: {
            '2026-03': 8000000,
            '2026-04': 8000000,
            '2026-05': 8000000,
            '2026-06': 8000000,
            '2026-07': 8000000,
            '2026-08': 5000000,
            '2026-09': 5000000
        },
        // CHG-008追加
        tier: 'tier_00001',
        proposalTeam: ['mem_001', 'mem_002', 'mem_005'],
        pm: 'mem_001',
        sourceProjectNo: null,
        // CHG-010追加
        endUserId: 'acc_002',
        // CHG-011追加
        lostReason: null,
        lostReasonDetail: null,
        lostPhase: null,
        isClosed: false,
        closedAt: null,
        // CHG-012追加
        lastActionDate: '2026-01-25',
        lastActionTime: '14:30',
        createdAt: '2026-01-10T10:00:00',
        // CHG-017追加: サンプル明細
        lineItems: [
            { id: 'li_s001', lineNo: 10, sectorId: 'sec_001', classId: 'cls_005', memberId: 'mem_001', memberName: '山田 太郎', quantity: 1, targetPrice: 1200000, rr: 1.00, monthlyPrice: 1200000, discount: 0, calcFlag: true, defaultUtilization: 50, utilization: {}, startDate: '2026-03-15', endDate: '2026-09-30' },
            { id: 'li_s002', lineNo: 20, sectorId: 'sec_002', classId: 'cls_003', memberId: 'mem_002', memberName: '佐藤 花子', quantity: 1, targetPrice: 900000, rr: 1.00, monthlyPrice: 900000, discount: 0, calcFlag: true, defaultUtilization: 100, utilization: {}, startDate: '2026-03-15', endDate: '2026-09-30' },
            { id: 'li_s003', lineNo: 30, sectorId: 'sec_001', classId: 'cls_001', memberId: 'mem_005', memberName: '伊藤 健太', quantity: 1, targetPrice: 600000, rr: 1.00, monthlyPrice: 600000, discount: 0, calcFlag: true, defaultUtilization: 80, utilization: {}, startDate: '2026-03-15', endDate: '2026-09-30' }
        ]
    },
    {
        id: 'opp_002',
        name: '在庫管理システム更新',
        accountId: 'acc_002',
        sectorId: 'sec_002',
        accountManagerId: 'mem_003',
        amount: 25000000,
        probability: 40,
        phaseId: 3,
        expectedOrderDate: '2026-03-15',
        contractStartDate: '2026-04-01',
        contractEndDate: '2026-07-31',
        monthlyRevenue: {
            '2026-04': 6000000,
            '2026-05': 6000000,
            '2026-06': 6000000,
            '2026-07': 7000000
        },
        // CHG-008追加
        tier: 'tier_00002',
        proposalTeam: ['mem_003', 'mem_006'],
        pm: 'mem_003',
        sourceProjectNo: null,
        // CHG-010追加
        endUserId: 'acc_004',
        // CHG-011追加
        lostReason: null,
        lostReasonDetail: null,
        lostPhase: null,
        isClosed: false,
        closedAt: null,
        // CHG-012追加
        lastActionDate: '2026-01-22',
        lastActionTime: '10:00',
        createdAt: '2026-01-12T14:00:00',
        // CHG-017追加: サンプル明細
        lineItems: [
            { id: 'li_s004', lineNo: 10, sectorId: 'sec_003', classId: 'cls_004', memberId: 'mem_003', memberName: '鈴木 一郎', quantity: 1, targetPrice: 1000000, rr: 1.00, monthlyPrice: 1000000, discount: 0, calcFlag: true, defaultUtilization: 60, utilization: {}, startDate: '2026-04-01', endDate: '2026-07-31' },
            { id: 'li_s005', lineNo: 20, sectorId: 'sec_002', classId: 'cls_003', memberId: 'mem_006', memberName: '渡辺 恵子', quantity: 1, targetPrice: 900000, rr: 1.00, monthlyPrice: 900000, discount: 0, calcFlag: true, defaultUtilization: 40, utilization: {}, startDate: '2026-04-01', endDate: '2026-07-31' }
        ]
    },
    {
        id: 'opp_003',
        name: 'オンラインバンキング基盤刷新',
        accountId: 'acc_003',
        sectorId: 'sec_003',
        accountManagerId: 'mem_006',
        amount: 150000000,
        probability: 50,
        phaseId: 4,
        expectedOrderDate: '2026-06-30',
        contractStartDate: '2026-08-01',
        contractEndDate: '2027-03-31',
        monthlyRevenue: {
            '2026-02': 15000000,
            '2026-03': 15000000,
            '2026-04': 15000000,
            '2026-05': 20000000,
            '2026-06': 25000000,
            '2026-07': 30000000
        },
        // CHG-008追加
        tier: 'tier_00001',
        proposalTeam: ['mem_006', 'mem_003', 'mem_007'],
        pm: 'mem_006',
        sourceProjectNo: null,
        // CHG-010追加
        endUserId: null,
        // CHG-011追加
        lostReason: null,
        lostReasonDetail: null,
        lostPhase: null,
        isClosed: false,
        closedAt: null,
        // CHG-012追加
        lastActionDate: '2026-01-20',
        lastActionTime: '16:00',
        createdAt: '2026-01-05T10:00:00'
    },
    {
        id: 'opp_004',
        name: '生産管理システム導入',
        accountId: 'acc_004',
        sectorId: 'sec_004',
        accountManagerId: 'mem_002',
        amount: 35000000,
        probability: 30,
        phaseId: 2,
        expectedOrderDate: '2026-04-30',
        contractStartDate: null,
        contractEndDate: null,
        monthlyRevenue: {
            '2026-04': 12000000,
            '2026-05': 12000000,
            '2026-06': 11000000
        },
        // CHG-008追加
        tier: 'tier_00002',
        proposalTeam: ['mem_002', 'mem_004'],
        pm: 'mem_002',
        sourceProjectNo: null,
        // CHG-010追加
        endUserId: null,
        // CHG-011追加
        lostReason: null,
        lostReasonDetail: null,
        lostPhase: null,
        isClosed: false,
        closedAt: null,
        // CHG-012追加
        lastActionDate: '2026-01-18',
        lastActionTime: '11:30',
        createdAt: '2026-01-15T11:00:00'
    },
    {
        id: 'opp_005',
        name: '顧客対応システム改善',
        accountId: 'acc_005',
        sectorId: 'sec_001',
        accountManagerId: 'mem_004',
        amount: 8000000,
        probability: 60,
        phaseId: 6,
        expectedOrderDate: '2026-02-15',
        contractStartDate: '2026-03-01',
        contractEndDate: '2026-05-31',
        monthlyRevenue: {
            '2026-03': 3000000,
            '2026-04': 3000000,
            '2026-05': 2000000
        },
        // CHG-008追加
        tier: 'tier_00003',
        proposalTeam: ['mem_004', 'mem_005'],
        pm: 'mem_004',
        sourceProjectNo: 'PJ-0001',
        // CHG-010追加
        endUserId: null,
        // CHG-011追加
        lostReason: null,
        lostReasonDetail: null,
        lostPhase: null,
        isClosed: false,
        closedAt: null,
        // CHG-012追加
        lastActionDate: '2026-01-28',
        lastActionTime: '09:15',
        createdAt: '2025-12-25T09:00:00',
        // CHG-017追加: サンプル明細
        lineItems: [
            { id: 'li_s006', lineNo: 10, sectorId: 'sec_004', classId: 'cls_002', memberId: 'mem_004', memberName: '高橋 美咲', quantity: 1, targetPrice: 800000, rr: 1.00, monthlyPrice: 800000, discount: 0, calcFlag: true, defaultUtilization: 60, utilization: {}, startDate: '2026-03-01', endDate: '2026-05-31' },
            { id: 'li_s007', lineNo: 20, sectorId: 'sec_001', classId: 'cls_001', memberId: 'mem_005', memberName: '伊藤 健太', quantity: 1, targetPrice: 600000, rr: 1.00, monthlyPrice: 600000, discount: 0, calcFlag: true, defaultUtilization: 40, utilization: {}, startDate: '2026-03-01', endDate: '2026-05-31' }
        ]
    },
    // CHG-017追加: 受注フェーズのサンプル商談（積み上げバーデモ用）
    {
        id: 'opp_006',
        name: 'ECサイトリニューアル',
        accountId: 'acc_001',
        sectorId: 'sec_001',
        accountManagerId: 'mem_001',
        amount: 30000000,
        probability: 100,
        phaseId: 8,
        expectedOrderDate: '2026-01-10',
        contractStartDate: '2026-01-15',
        contractEndDate: '2026-06-30',
        monthlyRevenue: {
            '2026-01': 5000000,
            '2026-02': 5000000,
            '2026-03': 5000000,
            '2026-04': 5000000,
            '2026-05': 5000000,
            '2026-06': 5000000
        },
        tier: 'tier_00001',
        proposalTeam: ['mem_001', 'mem_003'],
        pm: 'mem_001',
        sourceProjectNo: null,
        endUserId: null,
        lostReason: null,
        lostReasonDetail: null,
        lostPhase: null,
        isClosed: false,
        closedAt: null,
        lastActionDate: '2026-01-25',
        lastActionTime: '16:00',
        createdAt: '2026-01-05T08:00:00',
        // CHG-017追加: サンプル明細（受注）
        lineItems: [
            { id: 'li_s008', lineNo: 10, sectorId: 'sec_001', classId: 'cls_005', memberId: 'mem_001', memberName: '山田 太郎', quantity: 1, targetPrice: 1200000, rr: 1.00, monthlyPrice: 1200000, discount: 0, calcFlag: true, defaultUtilization: 30, utilization: {}, startDate: '2026-01-15', endDate: '2026-06-30' },
            { id: 'li_s009', lineNo: 20, sectorId: 'sec_003', classId: 'cls_004', memberId: 'mem_003', memberName: '鈴木 一郎', quantity: 1, targetPrice: 1000000, rr: 1.00, monthlyPrice: 1000000, discount: 0, calcFlag: true, defaultUtilization: 40, utilization: {}, startDate: '2026-02-01', endDate: '2026-05-31' }
        ]
    }
];

const sampleActivities = [
    {
        id: 'act_001',
        type: 'call',
        subject: '初回ヒアリングコール',
        accountId: 'acc_001',
        datetime: '2026-01-20T10:00:00',
        description: 'CRMシステム導入に関する要件ヒアリング。',
        createdAt: '2026-01-20T10:30:00'
    },
    {
        id: 'act_002',
        type: 'email',
        subject: '提案資料送付',
        accountId: 'acc_002',
        datetime: '2026-01-19T15:00:00',
        description: '在庫管理システムの提案資料をメールにて送付。',
        createdAt: '2026-01-19T15:05:00'
    }
];

// CHG-001: アクションログサンプルデータ（CHG-002拡張: accountId, projectId追加）
const sampleActionLogs = [
    {
        id: 'alog_001',
        leadId: 'lead_001',
        opportunityId: null,
        accountId: null,
        projectId: null,
        type: 'call',
        content: '初回コンタクト。CRMに興味あり、来週詳細説明の予定。',
        actionDate: '2026-01-20T10:30:00',
        createdAt: '2026-01-20T10:35:00'
    },
    {
        id: 'alog_002',
        leadId: 'lead_002',
        opportunityId: null,
        accountId: null,
        projectId: null,
        type: 'email',
        content: '紹介元への御礼メール送付。',
        actionDate: '2026-01-18T14:00:00',
        createdAt: '2026-01-18T14:05:00'
    },
    {
        id: 'alog_003',
        leadId: null,
        opportunityId: null,
        accountId: 'acc_001',
        projectId: 'proj_001',
        type: 'meeting',
        content: 'キックオフミーティング実施。プロジェクト体制・スケジュールを確認。',
        actionDate: '2026-01-22T14:00:00',
        createdAt: '2026-01-22T15:00:00'
    }
];

// CHG-002: 案件サンプルデータ（CHG-006拡張: projectSeqNo, sourceOpportunityId, previousProjectId追加）
const sampleProjects = [
    {
        id: 'proj_001',
        projectSeqNo: 'PJ-0001',
        name: 'CRMシステム導入プロジェクト',
        accountId: 'acc_001',
        opportunityId: 'opp_001',
        sourceOpportunityId: 'opp_001',
        previousProjectId: null,
        contractAmount: 5000000,
        status: 'in_progress',
        startDate: '2026-01-15',
        endDate: '2026-06-30',
        contractType: 'new',
        notes: '初期導入プロジェクト。フェーズ1として基本機能を実装。',
        createdAt: '2026-01-15T10:00:00',
        isDeleted: false,
        deletedAt: null
    },
    // CHG-017追加: 受注案件プロジェクト（積み上げバーデモ用）
    {
        id: 'proj_002',
        projectSeqNo: 'PJ-0002',
        name: 'ECサイトリニューアル',
        accountId: 'acc_001',
        opportunityId: 'opp_006',
        sourceOpportunityId: 'opp_006',
        previousProjectId: null,
        contractAmount: 30000000,
        status: 'in_progress',
        startDate: '2026-01-15',
        endDate: '2026-06-30',
        contractType: 'new',
        notes: 'ECサイトリニューアルプロジェクト。',
        createdAt: '2026-01-10T10:00:00',
        isDeleted: false,
        deletedAt: null
    }
];

// CHG-002: アサインサンプルデータ（メンバーIDで紐付け）
const sampleAssignments = [
    {
        id: 'assign_001',
        projectId: 'proj_001',
        userId: 'mem_001',
        role: 'pm',
        startDate: '2026-01-15',
        endDate: '2026-06-30',
        allocationRate: 50,
        createdAt: '2026-01-15T10:00:00'
    },
    {
        id: 'assign_002',
        projectId: 'proj_001',
        userId: 'mem_002',
        role: 'member',
        startDate: '2026-02-01',
        endDate: '2026-06-30',
        allocationRate: 100,
        createdAt: '2026-01-20T10:00:00'
    },
    {
        id: 'assign_003',
        projectId: 'proj_001',
        userId: 'mem_003',
        role: 'member',
        startDate: '2026-01-20',
        endDate: '2026-04-30',
        allocationRate: 80,
        createdAt: '2026-01-20T10:00:00'
    },
    {
        id: 'assign_004',
        projectId: 'proj_001',
        userId: 'mem_006',
        role: 'member',
        startDate: '2026-03-01',
        endDate: '2026-06-30',
        allocationRate: 100,
        createdAt: '2026-01-25T10:00:00'
    },
    {
        id: 'assign_005',
        projectId: 'proj_001',
        userId: 'mem_004',
        role: 'member',
        startDate: '2026-02-15',
        endDate: '2026-05-31',
        allocationRate: 60,
        createdAt: '2026-01-25T10:00:00'
    },
    // CHG-017追加: 受注案件アサイン（積み上げバーデモ用）
    {
        id: 'assign_006',
        projectId: 'proj_002',
        userId: 'mem_001',
        role: 'pm',
        startDate: '2026-01-15',
        endDate: '2026-06-30',
        allocationRate: 30,
        createdAt: '2026-01-10T10:00:00'
    },
    {
        id: 'assign_007',
        projectId: 'proj_002',
        userId: 'mem_003',
        role: 'member',
        startDate: '2026-02-01',
        endDate: '2026-05-31',
        allocationRate: 40,
        createdAt: '2026-01-10T10:00:00'
    }
];

// CHG-002: ユーザーサンプルデータ
const sampleUsers = [
    {
        id: 'user_001',
        name: '山田 太郎',
        email: 'yamada@example.com',
        role: 'admin',
        roleId: 'role_001',
        createdAt: '2026-01-01T00:00:00',
        isActive: true
    },
    {
        id: 'user_002',
        name: '佐藤 花子',
        email: 'sato@example.com',
        role: 'member',
        roleId: 'role_003',
        createdAt: '2026-01-05T00:00:00',
        isActive: true
    },
    {
        id: 'user_003',
        name: '鈴木 一郎',
        email: 'suzuki@example.com',
        role: 'manager',
        roleId: 'role_002',
        createdAt: '2026-01-10T00:00:00',
        isActive: true
    },
    {
        id: 'user_004',
        name: '高橋 美咲',
        email: 'takahashi@example.com',
        role: 'member',
        roleId: 'role_003',
        createdAt: '2026-01-12T00:00:00',
        isActive: true
    },
    {
        id: 'user_005',
        name: '伊藤 健太',
        email: 'ito@example.com',
        role: 'readonly',
        roleId: 'role_004',
        createdAt: '2026-01-15T00:00:00',
        isActive: false
    }
];

// CHG-003追加: メンバーマスタサンプルデータ
const sampleMembers = [
    { id: 'mem_001', name: '山田 太郎', email: 'yamada@example.com', sectorId: 'sec_001', classId: 'cls_005', isBp: false },
    { id: 'mem_002', name: '佐藤 花子', email: 'sato@example.com', sectorId: 'sec_002', classId: 'cls_003', isBp: false },
    { id: 'mem_003', name: '鈴木 一郎', email: 'suzuki@example.com', sectorId: 'sec_003', classId: 'cls_004', isBp: false },
    { id: 'mem_004', name: '高橋 美咲', email: 'takahashi@example.com', sectorId: 'sec_004', classId: 'cls_002', isBp: false },
    { id: 'mem_005', name: '伊藤 健太', email: 'ito@example.com', sectorId: 'sec_001', classId: 'cls_001', isBp: true },
    { id: 'mem_006', name: '渡辺 恵子', email: 'watanabe@example.com', sectorId: 'sec_002', classId: 'cls_003', isBp: false },
    { id: 'mem_007', name: '中村 大輔', email: 'nakamura@example.com', sectorId: 'sec_003', classId: 'cls_002', isBp: true }
];

// CHG-003追加: クラスマスタサンプルデータ
const sampleClasses = [
    { id: 'cls_001', name: 'A（アナリスト）', code: 'A', order: 1, group: 'ac' },
    { id: 'cls_002', name: 'C（コンサルタント）', code: 'C', order: 2, group: 'ac' },
    { id: 'cls_003', name: 'SC（シニアコンサルタント）', code: 'SC', order: 3, group: 'amsc' },
    { id: 'cls_004', name: 'AM（アシスタントマネージャー）', code: 'AM', order: 4, group: 'amsc' },
    { id: 'cls_005', name: 'M（マネージャー）', code: 'M', order: 5, group: 'm_plus' }
];

// CHG-003追加: セクターマスタサンプルデータ
const sampleSectors = [
    { id: 'sec_001', name: 'SE', code: 'SE' },
    { id: 'sec_002', name: 'FHRS', code: 'FHRS' },
    { id: 'sec_003', name: 'PSX', code: 'PSX' },
    { id: 'sec_004', name: 'TI', code: 'TI' }
];

// CHG-003追加: 受注確度マスタサンプルデータ
const sampleProbabilities = [
    { id: 'prob_001', name: 'ほぼ確実', percentage: 90 },
    { id: 'prob_002', name: '高い', percentage: 70 },
    { id: 'prob_003', name: '中程度', percentage: 50 },
    { id: 'prob_004', name: '低い', percentage: 30 },
    { id: 'prob_005', name: '見込み薄', percentage: 10 }
];

// CHG-009: セクター×クラス別価格マスタ（MASTER_PRICES → MASTER_SECTOR_PRICES にリネーム）
const MASTER_SECTOR_PRICES = [
    // SE セクター
    { id: 'prc_00001', sectorId: 'sec_001', classId: 'cls_001', targetPrice: 800000, rr: 1.0, effectiveFrom: null, effectiveTo: null, createdAt: '2026-01-01T00:00:00' },
    { id: 'prc_00002', sectorId: 'sec_001', classId: 'cls_002', targetPrice: 1000000, rr: 0.95, effectiveFrom: null, effectiveTo: null, createdAt: '2026-01-01T00:00:00' },
    { id: 'prc_00003', sectorId: 'sec_001', classId: 'cls_003', targetPrice: 1200000, rr: 0.90, effectiveFrom: null, effectiveTo: null, createdAt: '2026-01-01T00:00:00' },
    { id: 'prc_00004', sectorId: 'sec_001', classId: 'cls_004', targetPrice: 1400000, rr: 0.85, effectiveFrom: null, effectiveTo: null, createdAt: '2026-01-01T00:00:00' },
    // FHRS セクター
    { id: 'prc_00005', sectorId: 'sec_002', classId: 'cls_001', targetPrice: 850000, rr: 1.0, effectiveFrom: null, effectiveTo: null, createdAt: '2026-01-01T00:00:00' },
    { id: 'prc_00006', sectorId: 'sec_002', classId: 'cls_002', targetPrice: 1050000, rr: 0.95, effectiveFrom: null, effectiveTo: null, createdAt: '2026-01-01T00:00:00' },
    { id: 'prc_00007', sectorId: 'sec_002', classId: 'cls_003', targetPrice: 1250000, rr: 0.90, effectiveFrom: null, effectiveTo: null, createdAt: '2026-01-01T00:00:00' },
    { id: 'prc_00008', sectorId: 'sec_002', classId: 'cls_004', targetPrice: 1500000, rr: 0.85, effectiveFrom: null, effectiveTo: null, createdAt: '2026-01-01T00:00:00' },
    // PSX セクター
    { id: 'prc_00009', sectorId: 'sec_003', classId: 'cls_001', targetPrice: 900000, rr: 1.0, effectiveFrom: null, effectiveTo: null, createdAt: '2026-01-01T00:00:00' },
    { id: 'prc_00010', sectorId: 'sec_003', classId: 'cls_002', targetPrice: 1100000, rr: 0.95, effectiveFrom: null, effectiveTo: null, createdAt: '2026-01-01T00:00:00' },
    { id: 'prc_00011', sectorId: 'sec_003', classId: 'cls_003', targetPrice: 1300000, rr: 0.90, effectiveFrom: null, effectiveTo: null, createdAt: '2026-01-01T00:00:00' },
    { id: 'prc_00012', sectorId: 'sec_003', classId: 'cls_004', targetPrice: 1500000, rr: 0.85, effectiveFrom: null, effectiveTo: null, createdAt: '2026-01-01T00:00:00' }
];

// CHG-003追加: アイテムマスタサンプルデータ
const sampleItems = [
    { id: 'item_001', name: 'システム開発', category: 'service', price: 800000, unit: 'M' },
    { id: 'item_002', name: 'コンサルティング', category: 'service', price: 1000000, unit: 'M' },
    { id: 'item_003', name: '保守・運用', category: 'service', price: 300000, unit: 'M' },
    { id: 'item_004', name: 'インフラ構築', category: 'service', price: 500000, unit: 'EA' },
    { id: 'item_005', name: 'ライセンス販売', category: 'product', price: 50000, unit: 'EA' },
    { id: 'item_006', name: 'SE作業', category: 'service', price: 700000, unit: 'M' },
    { id: 'item_007', name: 'PG作業', category: 'service', price: 600000, unit: 'M' },
    { id: 'item_008', name: 'PM作業', category: 'service', price: 1200000, unit: 'M' },
    { id: 'item_009', name: 'テスト', category: 'service', price: 400000, unit: 'M' },
    { id: 'item_010', name: '導入支援', category: 'service', price: 200000, unit: 'D' }
];

// CHG-003追加: 契約形態マスタサンプルデータ
const sampleContractTypes = [
    { id: 'ct_001', name: '準委任契約', code: 'QUASI' },
    { id: 'ct_002', name: '請負契約', code: 'CONTRACT' },
    { id: 'ct_003', name: '派遣契約', code: 'DISPATCH' },
    { id: 'ct_004', name: 'SES契約', code: 'SES' }
];

// CHG-003追加: 商談タイプマスタサンプルデータ
const sampleDealTypes = [
    { id: 'dt_001', name: '新規', code: 'NEW' },
    { id: 'dt_002', name: '既存追加', code: 'ADD' },
    { id: 'dt_003', name: 'リプレース', code: 'REPLACE' }
];

// CHG-005追加: 精算方法マスタサンプルデータ
const samplePaymentMethods = [
    { id: 'pm_001', name: '銀行振込', sortOrder: 1, createdAt: '2026-01-01T00:00:00' },
    { id: 'pm_002', name: '口座振替', sortOrder: 2, createdAt: '2026-01-01T00:00:00' },
    { id: 'pm_003', name: '手形', sortOrder: 3, createdAt: '2026-01-01T00:00:00' }
];

// CHG-005追加: 支払いサイトマスタサンプルデータ
const samplePaymentTerms = [
    { id: 'pt_001', name: '月末締め翌月末払い', sortOrder: 1, createdAt: '2026-01-01T00:00:00' },
    { id: 'pt_002', name: '月末締め翌々月末払い', sortOrder: 2, createdAt: '2026-01-01T00:00:00' },
    { id: 'pt_003', name: '20日締め翌月末払い', sortOrder: 3, createdAt: '2026-01-01T00:00:00' },
    { id: 'pt_004', name: '都度請求', sortOrder: 4, createdAt: '2026-01-01T00:00:00' }
];

// CHG-005追加: 請求書書式マスタサンプルデータ
const sampleInvoiceFormats = [
    { id: 'if_001', name: '標準', sortOrder: 1, createdAt: '2026-01-01T00:00:00' },
    { id: 'if_002', name: '明細付き', sortOrder: 2, createdAt: '2026-01-01T00:00:00' },
    { id: 'if_003', name: '合算', sortOrder: 3, createdAt: '2026-01-01T00:00:00' }
];

// CHG-008追加: Tierマスタデータ
const MASTER_TIERS = [
    { id: 'tier_00001', name: 'Tier 1', sortOrder: 1, createdAt: '2026-01-01T00:00:00' },
    { id: 'tier_00002', name: 'Tier 2', sortOrder: 2, createdAt: '2026-01-01T00:00:00' },
    { id: 'tier_00003', name: 'Tier 3', sortOrder: 3, createdAt: '2026-01-01T00:00:00' }
];

// CHG-010追加: 商談連絡先中間テーブルデータ
const SAMPLE_OPPORTUNITY_CONTACTS = [
    { id: 'oc_00001', opportunityId: 'opp_001', contactId: 'ctc_001', createdAt: '2026-01-10T10:00:00' },
    { id: 'oc_00002', opportunityId: 'opp_001', contactId: 'ctc_002', createdAt: '2026-01-10T10:00:00' },
    { id: 'oc_00003', opportunityId: 'opp_002', contactId: 'ctc_004', createdAt: '2026-01-12T14:00:00' },
    { id: 'oc_00004', opportunityId: 'opp_003', contactId: 'ctc_001', createdAt: '2026-01-05T10:00:00' },
    { id: 'oc_00005', opportunityId: 'opp_005', contactId: 'ctc_003', createdAt: '2025-12-25T09:00:00' }
];

// CHG-011追加: 失注理由マスタデータ
const MASTER_LOST_REASONS = [
    { id: 'lr_00001', name: '価格', sortOrder: 1, createdAt: '2026-01-01T00:00:00' },
    { id: 'lr_00002', name: '機能不足', sortOrder: 2, createdAt: '2026-01-01T00:00:00' },
    { id: 'lr_00003', name: '競合選定', sortOrder: 3, createdAt: '2026-01-01T00:00:00' },
    { id: 'lr_00004', name: '予算凍結', sortOrder: 4, createdAt: '2026-01-01T00:00:00' },
    { id: 'lr_00005', name: 'タイミング', sortOrder: 5, createdAt: '2026-01-01T00:00:00' },
    { id: 'lr_00006', name: 'その他', sortOrder: 6, createdAt: '2026-01-01T00:00:00' }
];

// CHG-013追加: 検索バリアントデータ
const SAMPLE_SEARCH_VARIANTS = [
    {
        id: 'sv_00001', userId: 'usr_00001', screenId: 'SCR-0004', variantName: '今月の商談',
        conditions: { expectedOrderDateFrom: '2026-01-01', expectedOrderDateTo: '2026-01-31' },
        isDefault: true, createdAt: '2026-01-15T10:00:00', updatedAt: null
    },
    {
        id: 'sv_00002', userId: 'usr_00001', screenId: 'SCR-0004', variantName: 'Tier1案件',
        conditions: { tier: 'tier_00001' },
        isDefault: false, createdAt: '2026-01-16T09:00:00', updatedAt: null
    },
    {
        id: 'sv_00003', userId: 'usr_00001', screenId: 'SCR-0004', variantName: '高確度案件',
        conditions: { probabilityMin: 70 },
        isDefault: false, createdAt: '2026-01-17T11:00:00', updatedAt: null
    },
    {
        id: 'sv_00004', userId: 'usr_00002', screenId: 'SCR-0004', variantName: 'SEセクター商談',
        conditions: { sectorId: 'sec_001' },
        isDefault: true, createdAt: '2026-01-18T08:00:00', updatedAt: null
    }
];

// CHG-006追加: 契約サンプルデータ
const sampleContracts = [
    {
        id: 'con_001', accountId: 'acc_001', contractName: '2026年度 基本契約',
        contractType: '準委任', startDate: '2026-04-01', endDate: '2027-03-31',
        amount: 50000000, status: 'active', notes: '',
        createdAt: '2026-01-20T10:00:00', updatedAt: '2026-01-20T10:00:00'
    },
    {
        id: 'con_002', accountId: 'acc_001', contractName: 'DX推進支援',
        contractType: '請負', startDate: '2026-01-01', endDate: '2026-06-30',
        amount: 15000000, status: 'active', notes: '',
        createdAt: '2026-01-15T10:00:00', updatedAt: '2026-01-15T10:00:00'
    },
    {
        id: 'con_003', accountId: 'acc_002', contractName: '基幹システム保守',
        contractType: '準委任', startDate: '2025-10-01', endDate: '2026-09-30',
        amount: 30000000, status: 'active', notes: '',
        createdAt: '2025-10-01T10:00:00', updatedAt: '2025-10-01T10:00:00'
    }
];

// CHG-006追加: 組織サンプルデータ
const sampleOrganizations = [
    { id: 'org_001', accountId: 'acc_001', name: '情報システム部', parentOrgId: null, sortOrder: 1, createdAt: '2026-01-01T00:00:00' },
    { id: 'org_002', accountId: 'acc_001', name: '開発課', parentOrgId: 'org_001', sortOrder: 1, createdAt: '2026-01-01T00:00:00' },
    { id: 'org_003', accountId: 'acc_001', name: '経理部', parentOrgId: null, sortOrder: 2, createdAt: '2026-01-01T00:00:00' },
    { id: 'org_004', accountId: 'acc_002', name: '営業部', parentOrgId: null, sortOrder: 1, createdAt: '2026-01-01T00:00:00' }
];

// CHG-006追加: 取引先連絡先サンプルデータ
const sampleContacts = [
    {
        id: 'ctc_001', accountId: 'acc_001', organizationId: 'org_001',
        name: '田中健一', title: '部長', phone: '03-1234-5678',
        mobile: '090-1234-5678', email: 'tanaka@techsolution.co.jp',
        businessCardImage: null, notes: '', createdAt: '2026-01-01T00:00:00', updatedAt: '2026-01-01T00:00:00'
    },
    {
        id: 'ctc_002', accountId: 'acc_001', organizationId: 'org_002',
        name: '鈴木花子', title: '課長', phone: '03-1234-5679',
        mobile: '090-2345-6789', email: 'suzuki@techsolution.co.jp',
        businessCardImage: null, notes: '', createdAt: '2026-01-01T00:00:00', updatedAt: '2026-01-01T00:00:00'
    },
    {
        id: 'ctc_003', accountId: 'acc_001', organizationId: 'org_003',
        name: '佐藤一郎', title: '主任', phone: '03-1234-5680',
        mobile: '', email: 'sato@techsolution.co.jp',
        businessCardImage: null, notes: '', createdAt: '2026-01-01T00:00:00', updatedAt: '2026-01-01T00:00:00'
    },
    {
        id: 'ctc_004', accountId: 'acc_002', organizationId: 'org_004',
        name: '山本太郎', title: '課長', phone: '06-9876-5432',
        mobile: '080-9876-5432', email: 'yamamoto@globaltrade.jp',
        businessCardImage: null, notes: '', createdAt: '2026-01-01T00:00:00', updatedAt: '2026-01-01T00:00:00'
    }
];

// CHG-003追加: ロールサンプルデータ
const sampleRoles = [
    {
        id: 'role_001',
        name: '管理者',
        description: 'システム全権限。権限管理も可能',
        isDefault: false,
        permissions: [
            { screen: 'dashboard', actions: ['read'] },
            { screen: 'leads', actions: ['read', 'create', 'update', 'delete'] },
            { screen: 'opportunities', actions: ['read', 'create', 'update', 'delete'] },
            { screen: 'projects', actions: ['read', 'create', 'update', 'delete'] },
            { screen: 'masters', actions: ['read', 'update'] },
            { screen: 'permissions', actions: ['read', 'update'] }
        ]
    },
    {
        id: 'role_002',
        name: 'マネージャー',
        description: 'マスタ管理を除く全権限',
        isDefault: false,
        permissions: [
            { screen: 'dashboard', actions: ['read'] },
            { screen: 'leads', actions: ['read', 'create', 'update', 'delete'] },
            { screen: 'opportunities', actions: ['read', 'create', 'update', 'delete'] },
            { screen: 'projects', actions: ['read', 'create', 'update', 'delete'] },
            { screen: 'masters', actions: ['read', 'update'] }
        ]
    },
    {
        id: 'role_003',
        name: '一般',
        description: '基本機能の参照・編集（削除不可）',
        isDefault: true,
        permissions: [
            { screen: 'dashboard', actions: ['read'] },
            { screen: 'leads', actions: ['read', 'create', 'update'] },
            { screen: 'opportunities', actions: ['read', 'create', 'update'] },
            { screen: 'projects', actions: ['read', 'create', 'update'] }
        ]
    },
    {
        id: 'role_004',
        name: '閲覧のみ',
        description: '全機能参照のみ',
        isDefault: false,
        permissions: [
            { screen: 'dashboard', actions: ['read'] },
            { screen: 'leads', actions: ['read'] },
            { screen: 'opportunities', actions: ['read'] },
            { screen: 'projects', actions: ['read'] }
        ]
    }
];

// データ管理クラス
class DataManager {
    constructor() {
        this.initializeData();
    }

    initializeData() {
        if (!localStorage.getItem(STORAGE_KEYS.LEADS)) {
            localStorage.setItem(STORAGE_KEYS.LEADS, JSON.stringify(sampleLeads));
        }
        if (!localStorage.getItem(STORAGE_KEYS.ACCOUNTS)) {
            localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(sampleAccounts));
        }
        if (!localStorage.getItem(STORAGE_KEYS.OPPORTUNITIES)) {
            localStorage.setItem(STORAGE_KEYS.OPPORTUNITIES, JSON.stringify(sampleOpportunities));
        }
        if (!localStorage.getItem(STORAGE_KEYS.ACTIVITIES)) {
            localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify(sampleActivities));
        }
        if (!localStorage.getItem(STORAGE_KEYS.ACTION_LOGS)) {
            localStorage.setItem(STORAGE_KEYS.ACTION_LOGS, JSON.stringify(sampleActionLogs));
        }
        // CHG-002追加
        if (!localStorage.getItem(STORAGE_KEYS.PROJECTS)) {
            localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(sampleProjects));
        }
        if (!localStorage.getItem(STORAGE_KEYS.ASSIGNMENTS)) {
            localStorage.setItem(STORAGE_KEYS.ASSIGNMENTS, JSON.stringify(sampleAssignments));
        }
        if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
            localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(sampleUsers));
        }
        // CHG-003追加: マスタ・ロールデータ
        if (!localStorage.getItem(STORAGE_KEYS.MEMBERS)) {
            localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(sampleMembers));
        }
        if (!localStorage.getItem(STORAGE_KEYS.CLASSES)) {
            localStorage.setItem(STORAGE_KEYS.CLASSES, JSON.stringify(sampleClasses));
        }
        if (!localStorage.getItem(STORAGE_KEYS.SECTORS)) {
            localStorage.setItem(STORAGE_KEYS.SECTORS, JSON.stringify(sampleSectors));
        }
        if (!localStorage.getItem(STORAGE_KEYS.PROBABILITIES)) {
            localStorage.setItem(STORAGE_KEYS.PROBABILITIES, JSON.stringify(sampleProbabilities));
        }
        if (!localStorage.getItem(STORAGE_KEYS.SECTOR_PRICES)) {
            localStorage.setItem(STORAGE_KEYS.SECTOR_PRICES, JSON.stringify(MASTER_SECTOR_PRICES));
        }
        if (!localStorage.getItem(STORAGE_KEYS.ITEMS)) {
            localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(sampleItems));
        }
        if (!localStorage.getItem(STORAGE_KEYS.CONTRACT_TYPES)) {
            localStorage.setItem(STORAGE_KEYS.CONTRACT_TYPES, JSON.stringify(sampleContractTypes));
        }
        if (!localStorage.getItem(STORAGE_KEYS.DEAL_TYPES)) {
            localStorage.setItem(STORAGE_KEYS.DEAL_TYPES, JSON.stringify(sampleDealTypes));
        }
        if (!localStorage.getItem(STORAGE_KEYS.ROLES)) {
            localStorage.setItem(STORAGE_KEYS.ROLES, JSON.stringify(sampleRoles));
        }
        // CHG-005追加: 精算方法・支払いサイト・請求書書式マスタ
        if (!localStorage.getItem(STORAGE_KEYS.PAYMENT_METHODS)) {
            localStorage.setItem(STORAGE_KEYS.PAYMENT_METHODS, JSON.stringify(samplePaymentMethods));
        }
        if (!localStorage.getItem(STORAGE_KEYS.PAYMENT_TERMS)) {
            localStorage.setItem(STORAGE_KEYS.PAYMENT_TERMS, JSON.stringify(samplePaymentTerms));
        }
        if (!localStorage.getItem(STORAGE_KEYS.INVOICE_FORMATS)) {
            localStorage.setItem(STORAGE_KEYS.INVOICE_FORMATS, JSON.stringify(sampleInvoiceFormats));
        }
        // CHG-006追加: 契約・組織・連絡先
        if (!localStorage.getItem(STORAGE_KEYS.CONTRACTS)) {
            localStorage.setItem(STORAGE_KEYS.CONTRACTS, JSON.stringify(sampleContracts));
        }
        if (!localStorage.getItem(STORAGE_KEYS.ORGANIZATIONS)) {
            localStorage.setItem(STORAGE_KEYS.ORGANIZATIONS, JSON.stringify(sampleOrganizations));
        }
        if (!localStorage.getItem(STORAGE_KEYS.CONTACTS)) {
            localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(sampleContacts));
        }
        // CHG-008追加: Tierマスタ
        if (!localStorage.getItem(STORAGE_KEYS.TIERS)) {
            localStorage.setItem(STORAGE_KEYS.TIERS, JSON.stringify(MASTER_TIERS));
        }
        // CHG-009追加: セクター別価格マスタ（旧sfa_pricesを置換）
        // Note: SECTOR_PRICES は上記で初期化済み
        // CHG-010追加: 商談連絡先中間テーブル
        if (!localStorage.getItem(STORAGE_KEYS.OPPORTUNITY_CONTACTS)) {
            localStorage.setItem(STORAGE_KEYS.OPPORTUNITY_CONTACTS, JSON.stringify(SAMPLE_OPPORTUNITY_CONTACTS));
        }
        // CHG-011追加: 失注理由マスタ
        if (!localStorage.getItem(STORAGE_KEYS.LOST_REASONS)) {
            localStorage.setItem(STORAGE_KEYS.LOST_REASONS, JSON.stringify(MASTER_LOST_REASONS));
        }
        // CHG-013追加: 検索バリアント
        if (!localStorage.getItem(STORAGE_KEYS.SEARCH_VARIANTS)) {
            localStorage.setItem(STORAGE_KEYS.SEARCH_VARIANTS, JSON.stringify(SAMPLE_SEARCH_VARIANTS));
        }
        console.info('[INFO] SalesQuest データ初期化完了');
    }

    resetData() {
        localStorage.setItem(STORAGE_KEYS.LEADS, JSON.stringify(sampleLeads));
        localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(sampleAccounts));
        localStorage.setItem(STORAGE_KEYS.OPPORTUNITIES, JSON.stringify(sampleOpportunities));
        localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify(sampleActivities));
        localStorage.setItem(STORAGE_KEYS.ACTION_LOGS, JSON.stringify(sampleActionLogs));
        // CHG-002追加
        localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(sampleProjects));
        localStorage.setItem(STORAGE_KEYS.ASSIGNMENTS, JSON.stringify(sampleAssignments));
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(sampleUsers));
        // CHG-003追加: マスタ・ロールデータ
        localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(sampleMembers));
        localStorage.setItem(STORAGE_KEYS.CLASSES, JSON.stringify(sampleClasses));
        localStorage.setItem(STORAGE_KEYS.SECTORS, JSON.stringify(sampleSectors));
        localStorage.setItem(STORAGE_KEYS.PROBABILITIES, JSON.stringify(sampleProbabilities));
        localStorage.setItem(STORAGE_KEYS.SECTOR_PRICES, JSON.stringify(MASTER_SECTOR_PRICES));
        localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(sampleItems));
        localStorage.setItem(STORAGE_KEYS.CONTRACT_TYPES, JSON.stringify(sampleContractTypes));
        localStorage.setItem(STORAGE_KEYS.DEAL_TYPES, JSON.stringify(sampleDealTypes));
        localStorage.setItem(STORAGE_KEYS.ROLES, JSON.stringify(sampleRoles));
        // CHG-005追加: 精算方法・支払いサイト・請求書書式マスタ
        localStorage.setItem(STORAGE_KEYS.PAYMENT_METHODS, JSON.stringify(samplePaymentMethods));
        localStorage.setItem(STORAGE_KEYS.PAYMENT_TERMS, JSON.stringify(samplePaymentTerms));
        localStorage.setItem(STORAGE_KEYS.INVOICE_FORMATS, JSON.stringify(sampleInvoiceFormats));
        // CHG-006追加: 契約・組織・連絡先
        localStorage.setItem(STORAGE_KEYS.CONTRACTS, JSON.stringify(sampleContracts));
        localStorage.setItem(STORAGE_KEYS.ORGANIZATIONS, JSON.stringify(sampleOrganizations));
        localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(sampleContacts));
        // CHG-008追加: Tierマスタ
        localStorage.setItem(STORAGE_KEYS.TIERS, JSON.stringify(MASTER_TIERS));
        // CHG-010追加: 商談連絡先中間テーブル
        localStorage.setItem(STORAGE_KEYS.OPPORTUNITY_CONTACTS, JSON.stringify(SAMPLE_OPPORTUNITY_CONTACTS));
        // CHG-011追加: 失注理由マスタ
        localStorage.setItem(STORAGE_KEYS.LOST_REASONS, JSON.stringify(MASTER_LOST_REASONS));
        // CHG-013追加: 検索バリアント
        localStorage.setItem(STORAGE_KEYS.SEARCH_VARIANTS, JSON.stringify(SAMPLE_SEARCH_VARIANTS));
    }

    // --- リード ---
    getLeads() {
        const leads = JSON.parse(localStorage.getItem(STORAGE_KEYS.LEADS) || '[]');
        // CHG-001: 論理削除されていないものを返す
        return leads.filter(lead => !lead.isDeleted);
    }

    getLead(id) {
        const leads = JSON.parse(localStorage.getItem(STORAGE_KEYS.LEADS) || '[]');
        return leads.find(lead => lead.id === id);
    }

    saveLead(lead) {
        const leads = JSON.parse(localStorage.getItem(STORAGE_KEYS.LEADS) || '[]');
        if (lead.id) {
            const index = leads.findIndex(l => l.id === lead.id);
            if (index >= 0) {
                leads[index] = { ...leads[index], ...lead };
            } else {
                leads.push(lead);
            }
        } else {
            lead.id = 'lead_' + Date.now();
            lead.createdAt = new Date().toISOString();
            lead.isDeleted = false;
            lead.deletedAt = null;
            leads.push(lead);
        }
        localStorage.setItem(STORAGE_KEYS.LEADS, JSON.stringify(leads));
        console.log('[DEBUG] リード保存:', lead.id);
        return lead;
    }

    // CHG-001: 論理削除
    deleteLead(id) {
        const leads = JSON.parse(localStorage.getItem(STORAGE_KEYS.LEADS) || '[]');
        const index = leads.findIndex(l => l.id === id);
        if (index >= 0) {
            leads[index].isDeleted = true;
            leads[index].deletedAt = new Date().toISOString();
        }
        localStorage.setItem(STORAGE_KEYS.LEADS, JSON.stringify(leads));
        console.log('[DEBUG] リード論理削除:', id);
    }

    // --- 取引先 ---
    getAccounts() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.ACCOUNTS) || '[]');
    }

    getAccount(id) {
        const accounts = this.getAccounts();
        return accounts.find(account => account.id === id);
    }

    saveAccount(account) {
        const accounts = this.getAccounts();
        if (account.id) {
            const index = accounts.findIndex(a => a.id === account.id);
            if (index >= 0) {
                accounts[index] = { ...accounts[index], ...account };
            } else {
                accounts.push(account);
            }
        } else {
            account.id = 'acc_' + Date.now();
            account.createdAt = new Date().toISOString();
            accounts.push(account);
        }
        localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
        return account;
    }

    // --- 商談 ---
    getOpportunities() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.OPPORTUNITIES) || '[]');
    }

    getOpportunity(id) {
        const opportunities = this.getOpportunities();
        return opportunities.find(opp => opp.id === id);
    }

    saveOpportunity(opportunity) {
        const opportunities = this.getOpportunities();
        if (opportunity.id) {
            const index = opportunities.findIndex(o => o.id === opportunity.id);
            if (index >= 0) {
                opportunities[index] = { ...opportunities[index], ...opportunity };
            } else {
                opportunities.push(opportunity);
            }
        } else {
            opportunity.id = 'opp_' + Date.now();
            opportunity.createdAt = new Date().toISOString();
            opportunities.push(opportunity);
        }
        localStorage.setItem(STORAGE_KEYS.OPPORTUNITIES, JSON.stringify(opportunities));
        return opportunity;
    }

    // --- 活動 ---
    getActivities() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.ACTIVITIES) || '[]');
    }

    saveActivity(activity) {
        const activities = this.getActivities();
        if (activity.id) {
            const index = activities.findIndex(a => a.id === activity.id);
            if (index >= 0) {
                activities[index] = { ...activities[index], ...activity };
            }
        } else {
            activity.id = 'act_' + Date.now();
            activity.createdAt = new Date().toISOString();
            activities.push(activity);
        }
        localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify(activities));
        return activity;
    }

    // --- アクションログ（CHG-001追加、CHG-002拡張） ---
    getActionLogs() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.ACTION_LOGS) || '[]');
    }

    getActionLogsByLead(leadId) {
        const logs = this.getActionLogs();
        return logs.filter(log => log.leadId === leadId)
                   .sort((a, b) => new Date(b.actionDate) - new Date(a.actionDate));
    }

    getActionLogsByOpportunity(opportunityId) {
        const logs = this.getActionLogs();
        return logs.filter(log => log.opportunityId === opportunityId)
                   .sort((a, b) => new Date(b.actionDate) - new Date(a.actionDate));
    }

    // CHG-002追加
    getActionLogsByAccount(accountId) {
        const logs = this.getActionLogs();
        return logs.filter(log => log.accountId === accountId)
                   .sort((a, b) => new Date(b.actionDate) - new Date(a.actionDate));
    }

    // CHG-002追加
    getActionLogsByProject(projectId) {
        const logs = this.getActionLogs();
        return logs.filter(log => log.projectId === projectId)
                   .sort((a, b) => new Date(b.actionDate) - new Date(a.actionDate));
    }

    saveActionLog(log) {
        // CHG-002: accountId, projectId も許容
        if (!log.opportunityId && !log.leadId && !log.accountId && !log.projectId) {
            throw new Error('opportunityId, leadId, accountId, projectId のいずれかが必須です');
        }

        const logs = this.getActionLogs();
        if (log.id) {
            const index = logs.findIndex(l => l.id === log.id);
            if (index >= 0) {
                logs[index] = { ...logs[index], ...log };
            }
        } else {
            log.id = 'alog_' + Date.now();
            log.createdAt = new Date().toISOString();
            logs.push(log);
        }
        localStorage.setItem(STORAGE_KEYS.ACTION_LOGS, JSON.stringify(logs));
        console.log('[DEBUG] アクションログ保存:', log.id);
        return log;
    }

    // --- 案件（CHG-002追加） ---
    getProjects() {
        const projects = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROJECTS) || '[]');
        return projects.filter(p => !p.isDeleted);
    }

    getProject(id) {
        const projects = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROJECTS) || '[]');
        return projects.find(p => p.id === id);
    }

    getProjectsByAccount(accountId) {
        return this.getProjects().filter(p => p.accountId === accountId);
    }

    saveProject(project) {
        const projects = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROJECTS) || '[]');
        if (project.id) {
            const index = projects.findIndex(p => p.id === project.id);
            if (index >= 0) {
                projects[index] = { ...projects[index], ...project };
            } else {
                projects.push(project);
            }
        } else {
            project.id = 'proj_' + Date.now();
            project.createdAt = new Date().toISOString();
            project.isDeleted = false;
            project.deletedAt = null;
            projects.push(project);
        }
        localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
        console.log('[DEBUG] 案件保存:', project.id);
        return project;
    }

    deleteProject(id) {
        const projects = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROJECTS) || '[]');
        const index = projects.findIndex(p => p.id === id);
        if (index >= 0) {
            projects[index].isDeleted = true;
            projects[index].deletedAt = new Date().toISOString();
        }
        localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
        console.log('[DEBUG] 案件論理削除:', id);
    }

    // --- アサイン（CHG-002追加） ---
    getAssignments() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.ASSIGNMENTS) || '[]');
    }

    getAssignmentsByProject(projectId) {
        return this.getAssignments().filter(a => a.projectId === projectId);
    }

    getAssignmentsByUser(userId) {
        return this.getAssignments().filter(a => a.userId === userId);
    }

    saveAssignment(assignment) {
        const assignments = this.getAssignments();
        if (assignment.id) {
            const index = assignments.findIndex(a => a.id === assignment.id);
            if (index >= 0) {
                assignments[index] = { ...assignments[index], ...assignment };
            } else {
                assignments.push(assignment);
            }
        } else {
            assignment.id = 'assign_' + Date.now();
            assignment.createdAt = new Date().toISOString();
            assignments.push(assignment);
        }
        localStorage.setItem(STORAGE_KEYS.ASSIGNMENTS, JSON.stringify(assignments));
        console.log('[DEBUG] アサイン保存:', assignment.id);
        return assignment;
    }

    deleteAssignment(id) {
        const assignments = this.getAssignments().filter(a => a.id !== id);
        localStorage.setItem(STORAGE_KEYS.ASSIGNMENTS, JSON.stringify(assignments));
        console.log('[DEBUG] アサイン削除:', id);
    }

    // --- ユーザー（CHG-002追加） ---
    getUsers() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]')
                   .filter(u => u.isActive);
    }

    getUser(id) {
        const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
        return users.find(u => u.id === id);
    }

    saveUser(user) {
        const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
        if (user.id) {
            const index = users.findIndex(u => u.id === user.id);
            if (index >= 0) {
                users[index] = { ...users[index], ...user };
            } else {
                users.push(user);
            }
        } else {
            user.id = 'user_' + Date.now();
            user.createdAt = new Date().toISOString();
            user.isActive = true;
            users.push(user);
        }
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
        console.log('[DEBUG] ユーザー保存:', user.id);
        return user;
    }

    deleteUser(id) {
        const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
        const index = users.findIndex(u => u.id === id);
        if (index >= 0) {
            users[index].isActive = false;
        }
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
        console.log('[DEBUG] ユーザー無効化:', id);
    }

    // ユーザー有効化（CHG-003追加）
    activateUser(id) {
        const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
        const index = users.findIndex(u => u.id === id);
        if (index >= 0) {
            users[index].isActive = true;
        }
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
        console.log('[DEBUG] ユーザー有効化:', id);
    }

    // --- アイテムマスタ（案件明細用） ---
    getItems() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.ITEMS) || '[]');
    }

    getItem(id) {
        const items = this.getItems();
        return items.find(i => i.id === id);
    }

    // --- マスタ管理（CHG-003追加） ---

    // 汎用マスタ取得
    getMaster(type) {
        const keyMap = {
            'member': STORAGE_KEYS.MEMBERS,
            'class': STORAGE_KEYS.CLASSES,
            'sector': STORAGE_KEYS.SECTORS,
            'phase': STORAGE_KEYS.OPPORTUNITIES, // 既存フェーズ
            'probability': STORAGE_KEYS.PROBABILITIES,
            'sectorPrice': STORAGE_KEYS.SECTOR_PRICES, // CHG-009: price → sectorPrice
            'price': STORAGE_KEYS.SECTOR_PRICES,        // 後方互換
            'item': STORAGE_KEYS.ITEMS,
            'contractType': STORAGE_KEYS.CONTRACT_TYPES,
            'dealType': STORAGE_KEYS.DEAL_TYPES,
            'tier': STORAGE_KEYS.TIERS,                 // CHG-008追加
            'lostReason': STORAGE_KEYS.LOST_REASONS,     // CHG-011追加
            'opportunityContact': STORAGE_KEYS.OPPORTUNITY_CONTACTS, // CHG-010追加
            'searchVariant': STORAGE_KEYS.SEARCH_VARIANTS // CHG-013追加
        };
        const key = keyMap[type];
        if (!key) return [];
        return JSON.parse(localStorage.getItem(key) || '[]');
    }

    // 汎用マスタ保存
    saveMaster(type, item) {
        const keyMap = {
            'member': STORAGE_KEYS.MEMBERS,
            'class': STORAGE_KEYS.CLASSES,
            'sector': STORAGE_KEYS.SECTORS,
            'probability': STORAGE_KEYS.PROBABILITIES,
            'sectorPrice': STORAGE_KEYS.SECTOR_PRICES, // CHG-009: price → sectorPrice
            'price': STORAGE_KEYS.SECTOR_PRICES,        // 後方互換
            'item': STORAGE_KEYS.ITEMS,
            'contractType': STORAGE_KEYS.CONTRACT_TYPES,
            'dealType': STORAGE_KEYS.DEAL_TYPES,
            'tier': STORAGE_KEYS.TIERS,                 // CHG-008追加
            'lostReason': STORAGE_KEYS.LOST_REASONS,     // CHG-011追加
            'opportunityContact': STORAGE_KEYS.OPPORTUNITY_CONTACTS, // CHG-010追加
            'searchVariant': STORAGE_KEYS.SEARCH_VARIANTS // CHG-013追加
        };
        const key = keyMap[type];
        if (!key) return null;

        const items = JSON.parse(localStorage.getItem(key) || '[]');
        if (item.id) {
            const index = items.findIndex(i => i.id === item.id);
            if (index >= 0) {
                items[index] = { ...items[index], ...item };
            } else {
                items.push(item);
            }
        } else {
            item.id = type + '_' + Date.now();
            items.push(item);
        }
        localStorage.setItem(key, JSON.stringify(items));
        console.log('[DEBUG] マスタ保存:', type, item.id);
        return item;
    }

    // 汎用マスタ削除
    deleteMaster(type, id) {
        const keyMap = {
            'member': STORAGE_KEYS.MEMBERS,
            'class': STORAGE_KEYS.CLASSES,
            'sector': STORAGE_KEYS.SECTORS,
            'probability': STORAGE_KEYS.PROBABILITIES,
            'sectorPrice': STORAGE_KEYS.SECTOR_PRICES, // CHG-009: price → sectorPrice
            'price': STORAGE_KEYS.SECTOR_PRICES,        // 後方互換
            'item': STORAGE_KEYS.ITEMS,
            'contractType': STORAGE_KEYS.CONTRACT_TYPES,
            'dealType': STORAGE_KEYS.DEAL_TYPES,
            'tier': STORAGE_KEYS.TIERS,                 // CHG-008追加
            'lostReason': STORAGE_KEYS.LOST_REASONS,     // CHG-011追加
            'opportunityContact': STORAGE_KEYS.OPPORTUNITY_CONTACTS, // CHG-010追加
            'searchVariant': STORAGE_KEYS.SEARCH_VARIANTS // CHG-013追加
        };
        const key = keyMap[type];
        if (!key) return;

        let items = JSON.parse(localStorage.getItem(key) || '[]');
        items = items.filter(i => i.id !== id);
        localStorage.setItem(key, JSON.stringify(items));
        console.log('[DEBUG] マスタ削除:', type, id);
    }

    // CHG-018追加: マスタ使用チェック
    isMasterInUse(type, id) {
        const opportunities = this.getOpportunities();
        const projects = this.getProjects();
        const members = this.getMaster('member');
        const references = [];

        switch (type) {
            case 'member':
                opportunities.forEach(opp => {
                    if (opp.accountManagerId === id) references.push({ entity: '商談', id: opp.id, name: opp.name, field: '担当者' });
                    if (opp.pm === id) references.push({ entity: '商談', id: opp.id, name: opp.name, field: 'PM' });
                    if (opp.proposalTeam && opp.proposalTeam.includes(id)) references.push({ entity: '商談', id: opp.id, name: opp.name, field: '提案チーム' });
                    if (opp.lineItems) {
                        opp.lineItems.forEach(li => {
                            if (li.memberId === id) references.push({ entity: '商談明細', id: opp.id, name: opp.name, field: '明細メンバー' });
                        });
                    }
                });
                break;
            case 'sector':
                opportunities.forEach(opp => {
                    if (opp.sectorId === id) references.push({ entity: '商談', id: opp.id, name: opp.name, field: 'セクター' });
                });
                members.forEach(m => {
                    if (m.sectorId === id) references.push({ entity: 'メンバー', id: m.id, name: m.name, field: 'セクター' });
                });
                break;
            case 'class':
                members.forEach(m => {
                    if (m.classId === id) references.push({ entity: 'メンバー', id: m.id, name: m.name, field: 'クラス' });
                });
                opportunities.forEach(opp => {
                    if (opp.lineItems) {
                        opp.lineItems.forEach(li => {
                            if (li.classId === id) references.push({ entity: '商談明細', id: opp.id, name: opp.name, field: '明細クラス' });
                        });
                    }
                });
                break;
            case 'tier':
                opportunities.forEach(opp => {
                    if (opp.tier === id) references.push({ entity: '商談', id: opp.id, name: opp.name, field: 'Tier' });
                });
                break;
            case 'lostReason':
                opportunities.forEach(opp => {
                    if (opp.lostReason === id) references.push({ entity: '商談', id: opp.id, name: opp.name, field: '失注理由' });
                });
                break;
            case 'contractType':
                projects.forEach(proj => {
                    if (proj.contractType === id) references.push({ entity: '案件', id: proj.id, name: proj.name, field: '契約形態' });
                });
                break;
            case 'dealType':
                opportunities.forEach(opp => {
                    if (opp.dealType === id) references.push({ entity: '商談', id: opp.id, name: opp.name, field: '商談タイプ' });
                });
                break;
            // probability, price, item は直接参照なし → 削除可
            default:
                break;
        }

        return { inUse: references.length > 0, references };
    }

    // CHG-018追加: マスタ使用状況マップ（バッチ版）
    getMasterUsageMap(type) {
        const items = this.getMaster(type);
        const usageMap = {};
        items.forEach(item => {
            const result = this.isMasterInUse(type, item.id);
            usageMap[item.id] = result;
        });
        return usageMap;
    }

    // メンバー一覧取得（クラス・セクター情報付き）
    getMembersWithDetails() {
        const members = this.getMaster('member');
        const classes = this.getMaster('class');
        const sectors = this.getMaster('sector');
        return members.map(m => ({
            ...m,
            className: classes.find(c => c.id === m.classId)?.name || '',
            sectorName: sectors.find(s => s.id === m.sectorId)?.name || ''
        }));
    }

    // --- ロール管理（CHG-003追加） ---

    getRoles() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.ROLES) || '[]');
    }

    getRole(id) {
        const roles = this.getRoles();
        return roles.find(r => r.id === id);
    }

    saveRole(role) {
        const roles = this.getRoles();
        if (role.id) {
            const index = roles.findIndex(r => r.id === role.id);
            if (index >= 0) {
                roles[index] = { ...roles[index], ...role };
            } else {
                roles.push(role);
            }
        } else {
            role.id = 'role_' + Date.now();
            roles.push(role);
        }
        localStorage.setItem(STORAGE_KEYS.ROLES, JSON.stringify(roles));
        console.log('[DEBUG] ロール保存:', role.id);
        return role;
    }

    deleteRole(id) {
        let roles = this.getRoles();
        const role = roles.find(r => r.id === id);
        if (role && role.isDefault) {
            throw new Error('デフォルトロールは削除できません');
        }
        // 使用中チェック
        const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
        if (users.some(u => u.roleId === id)) {
            throw new Error('使用中のロールは削除できません');
        }
        roles = roles.filter(r => r.id !== id);
        localStorage.setItem(STORAGE_KEYS.ROLES, JSON.stringify(roles));
        console.log('[DEBUG] ロール削除:', id);
    }

    setDefaultRole(id) {
        const roles = this.getRoles();
        roles.forEach(r => {
            r.isDefault = (r.id === id);
        });
        localStorage.setItem(STORAGE_KEYS.ROLES, JSON.stringify(roles));
        console.log('[DEBUG] デフォルトロール設定:', id);
    }

    // --- 契約（CHG-006追加） ---
    getContracts() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.CONTRACTS) || '[]');
    }

    getContract(id) {
        const contracts = this.getContracts();
        return contracts.find(c => c.id === id);
    }

    getContractsByAccount(accountId) {
        return this.getContracts().filter(c => c.accountId === accountId);
    }

    saveContract(contract) {
        const contracts = this.getContracts();
        if (contract.id) {
            const index = contracts.findIndex(c => c.id === contract.id);
            if (index >= 0) {
                contracts[index] = { ...contracts[index], ...contract, updatedAt: new Date().toISOString() };
            } else {
                contracts.push(contract);
            }
        } else {
            contract.id = 'con_' + Date.now();
            contract.createdAt = new Date().toISOString();
            contract.updatedAt = new Date().toISOString();
            contracts.push(contract);
        }
        localStorage.setItem(STORAGE_KEYS.CONTRACTS, JSON.stringify(contracts));
        console.log('[DEBUG] 契約保存:', contract.id);
        return contract;
    }

    deleteContract(id) {
        let contracts = this.getContracts();
        contracts = contracts.filter(c => c.id !== id);
        localStorage.setItem(STORAGE_KEYS.CONTRACTS, JSON.stringify(contracts));
        console.log('[DEBUG] 契約削除:', id);
    }

    // --- 組織（CHG-006追加） ---
    getOrganizations() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.ORGANIZATIONS) || '[]');
    }

    getOrganization(id) {
        const orgs = this.getOrganizations();
        return orgs.find(o => o.id === id);
    }

    getOrganizationsByAccount(accountId) {
        return this.getOrganizations().filter(o => o.accountId === accountId);
    }

    saveOrganization(org) {
        const orgs = this.getOrganizations();
        if (org.id) {
            const index = orgs.findIndex(o => o.id === org.id);
            if (index >= 0) {
                orgs[index] = { ...orgs[index], ...org };
            } else {
                orgs.push(org);
            }
        } else {
            org.id = 'org_' + Date.now();
            org.createdAt = new Date().toISOString();
            orgs.push(org);
        }
        localStorage.setItem(STORAGE_KEYS.ORGANIZATIONS, JSON.stringify(orgs));
        console.log('[DEBUG] 組織保存:', org.id);
        return org;
    }

    deleteOrganization(id) {
        let orgs = this.getOrganizations();
        orgs = orgs.filter(o => o.id !== id);
        localStorage.setItem(STORAGE_KEYS.ORGANIZATIONS, JSON.stringify(orgs));
        console.log('[DEBUG] 組織削除:', id);
    }

    // --- 取引先連絡先（CHG-006追加） ---
    getContacts() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.CONTACTS) || '[]');
    }

    getContact(id) {
        const contacts = this.getContacts();
        return contacts.find(c => c.id === id);
    }

    getContactsByAccount(accountId) {
        return this.getContacts().filter(c => c.accountId === accountId);
    }

    getContactsByOrganization(orgId) {
        return this.getContacts().filter(c => c.organizationId === orgId);
    }

    saveContact(contact) {
        const contacts = this.getContacts();
        if (contact.id) {
            const index = contacts.findIndex(c => c.id === contact.id);
            if (index >= 0) {
                contacts[index] = { ...contacts[index], ...contact, updatedAt: new Date().toISOString() };
            } else {
                contacts.push(contact);
            }
        } else {
            contact.id = 'ctc_' + Date.now();
            contact.createdAt = new Date().toISOString();
            contact.updatedAt = new Date().toISOString();
            contacts.push(contact);
        }
        localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(contacts));
        console.log('[DEBUG] 連絡先保存:', contact.id);
        return contact;
    }

    deleteContact(id) {
        let contacts = this.getContacts();
        contacts = contacts.filter(c => c.id !== id);
        localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(contacts));
        console.log('[DEBUG] 連絡先削除:', id);
    }

    // --- マスタ取得（CHG-005追加） ---
    getPaymentMethods() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.PAYMENT_METHODS) || '[]');
    }

    getPaymentTerms() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.PAYMENT_TERMS) || '[]');
    }

    getInvoiceFormats() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.INVOICE_FORMATS) || '[]');
    }

    // --- 伝票フロー（CHG-006追加） ---
    getDocumentFlow(projectId) {
        const project = this.getProject(projectId);
        if (!project) return [];

        const chain = [];
        let currentProject = project;

        // 後方チェーン: previousProjectId を辿る
        while (currentProject) {
            if (currentProject.sourceOpportunityId || currentProject.opportunityId) {
                const opp = this.getOpportunity(currentProject.sourceOpportunityId || currentProject.opportunityId);
                if (opp) chain.unshift({ type: 'opportunity', data: opp });
            }
            chain.push({ type: 'project', data: currentProject });

            if (currentProject.previousProjectId) {
                currentProject = this.getProject(currentProject.previousProjectId);
            } else {
                break;
            }
        }

        return chain.length > 0 ? chain : [{ type: 'project', data: project }];
    }

    // --- 案件通し番号の自動採番（CHG-006追加） ---
    getNextProjectSeqNo() {
        const projects = this.getProjects();
        const maxSeq = projects.reduce((max, p) => {
            if (p.projectSeqNo) {
                const num = parseInt(p.projectSeqNo.replace('PJ-', ''), 10);
                return num > max ? num : max;
            }
            return max;
        }, 0);
        return 'PJ-' + String(maxSeq + 1).padStart(4, '0');
    }

    // --- アサインマトリックス（CHG-003追加） ---

    getAssignmentMatrix(startMonth, endMonth, filters = {}) {
        const members = this.getMembersWithDetails();
        const opportunities = this.getOpportunities();

        // フィルタ適用
        let filteredMembers = members;
        if (filters.sector) {
            filteredMembers = filteredMembers.filter(m => m.sectorId === filters.sector);
        }
        if (filters.classId) {
            filteredMembers = filteredMembers.filter(m => m.classId === filters.classId);
        }
        if (filters.memberName) {
            filteredMembers = filteredMembers.filter(m =>
                m.name.toLowerCase().includes(filters.memberName.toLowerCase())
            );
        }
        if (filters.bpFlag !== undefined) {
            filteredMembers = filteredMembers.filter(m => m.isBp === filters.bpFlag);
        }

        // 月リスト生成
        const months = this._generateMonthRange(startMonth, endMonth);

        // クローズされていない商談のみ対象
        const activeOpps = opportunities.filter(o => !o.isClosed);

        // メンバー別アサイン情報構築（商談明細ベース）
        const memberAssignments = filteredMembers.map(member => {
            const monthlyAssignments = months.map(month => {
                const monthStart = new Date(month + '-01');
                const monthEnd = new Date(monthStart);
                monthEnd.setMonth(monthEnd.getMonth() + 1);
                monthEnd.setDate(0);

                // 全商談の明細からこのメンバーの稼働を集計
                let totalRate = 0;
                const details = [];
                activeOpps.forEach(opp => {
                    const lineItems = opp.lineItems || [];
                    lineItems.forEach(li => {
                        if (li.memberId !== member.id) return;
                        const liStart = li.startDate ? new Date(li.startDate) : null;
                        const liEnd = li.endDate ? new Date(li.endDate) : null;
                        if (!liStart || !liEnd) return;
                        if (liStart > monthEnd || liEnd < monthStart) return;

                        // 月別稼働率を取得
                        const utilObj = li.utilization || {};
                        const defaultUtil = li.defaultUtilization !== undefined ? li.defaultUtilization : 100;
                        const rate = utilObj[month] !== undefined ? utilObj[month] : defaultUtil;
                        if (rate <= 0) return;

                        totalRate += rate;
                        const phase = OPPORTUNITY_PHASES.find(p => p.id === opp.phaseId);
                        details.push({
                            projectId: null,
                            opportunityId: opp.id,
                            projectName: opp.name,
                            allocationRate: rate,
                            phaseId: opp.phaseId,
                            phaseName: phase ? phase.name : null
                        });
                    });
                });

                let status = 'available';
                if (totalRate >= 100) status = 'full';
                else if (totalRate > 0) status = 'partial';

                const firstDetail = details.length > 0 ? details[0] : null;
                return {
                    month: month,
                    allocationRate: Math.min(totalRate, 100),
                    rawTotalRate: totalRate,
                    projectId: firstDetail ? firstDetail.projectId : null,
                    projectName: firstDetail ? firstDetail.projectName : null,
                    details: details,
                    status: status
                };
            });

            return {
                memberId: member.id,
                memberName: member.name,
                sector: member.sectorName,
                class: member.className,
                isBp: member.isBp,
                assignments: monthlyAssignments
            };
        });

        return {
            months: months,
            members: memberAssignments
        };
    }

    getAssignmentSummary(month) {
        const now = new Date();
        const targetMonth = month || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const matrix = this.getAssignmentMatrix(targetMonth, targetMonth);

        let available = 0, partial = 0, full = 0;
        matrix.members.forEach(m => {
            const monthData = m.assignments[0];
            if (monthData) {
                if (monthData.status === 'available') available++;
                else if (monthData.status === 'partial') partial++;
                else if (monthData.status === 'full') full++;
            }
        });

        return {
            totalMembers: matrix.members.length,
            available: available,
            partial: partial,
            full: full
        };
    }

    _generateMonthRange(startMonth, endMonth) {
        const months = [];
        const start = new Date(startMonth + '-01');
        const end = new Date(endMonth + '-01');
        while (start <= end) {
            const yyyy = start.getFullYear();
            const mm = String(start.getMonth() + 1).padStart(2, '0');
            months.push(`${yyyy}-${mm}`);
            start.setMonth(start.getMonth() + 1);
        }
        return months;
    }

    // --- 統計 ---
    getStats() {
        const leads = this.getLeads();
        const opportunities = this.getOpportunities();

        const now = new Date();
        const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

        const thisMonthLeads = leads.filter(l => new Date(l.createdAt) >= thisMonth);
        const activeOpps = opportunities.filter(o => o.phaseId < 8);
        const wonOpps = opportunities.filter(o => o.phaseId === 8);

        const totalRevenue = wonOpps.reduce((sum, o) => sum + (o.amount || 0), 0);
        const totalOpps = opportunities.length;
        const conversionRate = totalOpps > 0 ? Math.round((wonOpps.length / totalOpps) * 100) : 0;

        return {
            newLeads: thisMonthLeads.length,
            activeOpportunities: activeOpps.length,
            monthlyRevenue: totalRevenue,
            conversionRate: conversionRate
        };
    }

    getSalesData() {
        const months = ['8月', '9月', '10月', '11月', '12月', '1月'];
        const data = [8.5, 9.2, 7.8, 11.0, 10.5, 12.5];
        return { labels: months, data: data };
    }

    // パイプライン月次データ（セクター別・年度ベース）
    getPipelineByMonth(sectorId, fy) {
        const opportunities = this.getOpportunities();

        // 指定年度の12ヶ月（10月〜翌9月）
        const months = getFYMonthKeys(fy || getCurrentFY());

        // フェーズ×月のマトリックスを初期化（金額 + 件数）
        const data = {};
        const counts = {};
        months.forEach(m => {
            data[m] = {};
            counts[m] = {};
            OPPORTUNITY_PHASES.forEach(p => {
                data[m][p.id] = 0;
                counts[m][p.id] = 0;
            });
        });

        // 商談データを集計（月別売上データを使用）
        opportunities.forEach(opp => {
            // セクターフィルタ
            if (sectorId && opp.sectorId !== sectorId) return;
            if (!opp.phaseId) return;

            const monthlyRevenue = opp.monthlyRevenue;
            if (monthlyRevenue && Object.keys(monthlyRevenue).length > 0) {
                // 月別売上データがある場合：各月に分配
                Object.entries(monthlyRevenue).forEach(([monthKey, amount]) => {
                    if (data[monthKey] && amount > 0) {
                        data[monthKey][opp.phaseId] += amount;
                        counts[monthKey][opp.phaseId] += 1;
                    }
                });
            } else {
                // 月別売上データがない場合：受注予定日の月に全額計上
                if (!opp.expectedOrderDate) return;
                const oppMonth = opp.expectedOrderDate.substring(0, 7);
                if (data[oppMonth]) {
                    data[oppMonth][opp.phaseId] += (opp.amount || 0);
                    counts[oppMonth][opp.phaseId] += 1;
                }
            }
        });

        return { months, data, counts };
    }

    // --- 売上目標・計画 ---
    getSalesTargets() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.SALES_TARGETS) || '{}');
    }

    saveSalesTargets(data) {
        localStorage.setItem(STORAGE_KEYS.SALES_TARGETS, JSON.stringify(data));
    }

    getSalesPlans() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.SALES_PLANS) || '{}');
    }

    saveSalesPlans(data) {
        localStorage.setItem(STORAGE_KEYS.SALES_PLANS, JSON.stringify(data));
    }

    // 指定セクターまたは全体の月別目標を取得（年度ベース）
    getSalesTargetByMonth(sectorId, fy) {
        const targets = this.getSalesTargets();
        const sectors = this.getMaster('sector');
        const months = getFYMonthKeys(fy || getCurrentFY());

        const result = {};
        months.forEach(m => {
            if (sectorId) {
                result[m] = (targets[sectorId] && targets[sectorId][m]) ? targets[sectorId][m] : 0;
            } else {
                let total = 0;
                sectors.forEach(s => {
                    total += (targets[s.id] && targets[s.id][m]) ? targets[s.id][m] : 0;
                });
                result[m] = total;
            }
        });
        return result;
    }

    // 指定セクターまたは全体の月別計画を取得（年度ベース）
    getSalesPlanByMonth(sectorId, fy) {
        const plans = this.getSalesPlans();
        const sectors = this.getMaster('sector');
        const months = getFYMonthKeys(fy || getCurrentFY());

        const result = {};
        months.forEach(m => {
            if (sectorId) {
                result[m] = (plans[sectorId] && plans[sectorId][m]) ? plans[sectorId][m] : 0;
            } else {
                let total = 0;
                sectors.forEach(s => {
                    total += (plans[s.id] && plans[s.id][m]) ? plans[s.id][m] : 0;
                });
                result[m] = total;
            }
        });
        return result;
    }

    getPipelineData() {
        const opportunities = this.getOpportunities();
        const phaseAmounts = {};

        OPPORTUNITY_PHASES.forEach(phase => {
            phaseAmounts[phase.id] = 0;
        });

        opportunities.forEach(opp => {
            if (phaseAmounts[opp.phaseId] !== undefined) {
                phaseAmounts[opp.phaseId] += (opp.amount || 0);
            }
        });

        return {
            labels: OPPORTUNITY_PHASES.map(p => p.name),
            data: Object.values(phaseAmounts)
        };
    }
}

// グローバルインスタンス
const dataManager = new DataManager();

// ユーティリティ関数
function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('ja-JP');
}

function formatDateTime(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleString('ja-JP');
}

function formatCurrency(amount) {
    if (amount == null || amount === '') return '¥0';
    return '¥' + Number(amount).toLocaleString('ja-JP');
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ========================================
// 数値カンマフォーマット ユーティリティ
// ========================================

// 数値をカンマ区切り文字列に変換
function formatNumberWithCommas(value) {
    if (value == null || value === '') return '';
    const num = typeof value === 'string' ? parseInt(value.replace(/,/g, '')) : value;
    if (isNaN(num)) return '';
    return num.toLocaleString('ja-JP');
}

// カンマ区切り文字列から数値を取得
function parseFormattedNumber(str) {
    if (str == null || str === '') return 0;
    return parseInt(String(str).replace(/[,¥\s]/g, '')) || 0;
}

// input要素の値を数値として取得（カンマ対応）
function getInputNumber(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return 0;
    return parseFormattedNumber(el.value);
}

// input要素にカンマフォーマット済み数値をセット
function setInputFormatted(elementId, value) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.value = formatNumberWithCommas(value);
}

// .num-fmt クラスのinputにカンマフォーマットを適用（グローバルイベント委任）
document.addEventListener('DOMContentLoaded', function() {
    document.addEventListener('focus', function(e) {
        if (e.target.classList && e.target.classList.contains('num-fmt')) {
            // フォーカス時: カンマを除去して編集しやすくする
            const raw = parseFormattedNumber(e.target.value);
            e.target.value = raw > 0 ? raw : '';
        }
    }, true);

    document.addEventListener('blur', function(e) {
        if (e.target.classList && e.target.classList.contains('num-fmt')) {
            // ブラー時: カンマ付きフォーマットに戻す
            const raw = parseFormattedNumber(e.target.value);
            e.target.value = raw > 0 ? formatNumberWithCommas(raw) : '';
            // onchangeイベントをトリガー（動的に付与されたハンドラ用）
            e.target.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }, true);

    document.addEventListener('input', function(e) {
        if (e.target.classList && e.target.classList.contains('num-fmt')) {
            // 入力時: 数字以外を除去
            e.target.value = e.target.value.replace(/[^\d]/g, '');
        }
    }, true);
});

// ========================================
// 年度ユーティリティ（10月始まり）
// ========================================

// 現在の年度を取得（10月始まり: FY26 = 2025年10月〜2026年9月）
function getCurrentFY() {
    const now = new Date();
    return now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear();
}

// 年度の12ヶ月キーを取得（10月〜翌9月）
function getFYMonthKeys(fy) {
    const months = [];
    for (let i = 0; i < 12; i++) {
        const d = new Date(fy - 1, 9 + i, 1); // FY開始 = 前年10月
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        months.push(`${yyyy}-${mm}`);
    }
    return months;
}
