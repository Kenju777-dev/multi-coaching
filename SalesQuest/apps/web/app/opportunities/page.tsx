'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import EnhancedTable, { ETColumn } from '../components/EnhancedTable';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

// ===========================================
// 型定義
// ===========================================

interface Opportunity {
  opportunityNo: string;
  name: string;
  accountCode: string;
  phaseCode: number;
  probability: number | null;
  expectedAmount: number | null;
  expectedCloseDate: string | null;
  isClosed: boolean;
  contractStartDate?: string | null;
  contractEndDate?: string | null;
  lastActionDate?: string | null;
  endUser?: string | null;
  account?: {
    accountCode: string;
    name: string;
  };
  sector?: {
    id: string;
    code: string;
    name: string;
  } | null;
  opportunityOwner?: {
    id: string;
    memberCode: string;
    name: string;
  } | null;
  phase?: {
    code: number;
    name: string;
    probability: number;
  };
}

interface Sector {
  id: string;
  code: string;
  name: string;
}

interface Member {
  id: string;
  memberCode: string;
  name: string;
}

interface Account {
  accountCode: string;
  name: string;
}

interface Variant {
  name: string;
  filters: Record<string, string>;
}

// ===========================================
// ユーティリティ
// ===========================================

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return '-';
  return `\u00a5${Number(amount).toLocaleString('ja-JP')}`;
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('ja-JP');
}

const VARIANT_STORAGE_KEY = 'sq_opp_variants';

function loadVariants(): Variant[] {
  try {
    const raw = localStorage.getItem(VARIANT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveVariants(variants: Variant[]) {
  localStorage.setItem(VARIANT_STORAGE_KEY, JSON.stringify(variants));
}

// ===========================================
// メインページ
// ===========================================

function OpportunitiesPageInner() {
  const searchParams = useSearchParams();
  const [allData, setAllData] = useState<Opportunity[]>([]);
  const [filteredData, setFilteredData] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchPanelOpen, setSearchPanelOpen] = useState(true);

  // マスタデータ
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);

  // 検索フィールド（11項目）
  const [keyword, setKeyword] = useState('');
  const [accountFilter, setAccountFilter] = useState('');
  const [phaseFilter, setPhaseFilter] = useState('');
  const [sectorFilter, setSectorFilter] = useState('');
  const [managerFilter, setManagerFilter] = useState('');
  const [orderDateFrom, setOrderDateFrom] = useState('');
  const [orderDateTo, setOrderDateTo] = useState('');
  const [contractStartFilter, setContractStartFilter] = useState('');
  const [contractEndFilter, setContractEndFilter] = useState('');
  const [lastActionFrom, setLastActionFrom] = useState('');
  const [lastActionTo, setLastActionTo] = useState('');
  const [lastActionMode, setLastActionMode] = useState('include');

  // URLパラメータからのフェーズフィルタ（複数対応）
  const [phaseCodesFilter, setPhaseCodesFilter] = useState<number[]>([]);

  // バリアント
  const [variants, setVariants] = useState<Variant[]>([]);
  const [selectedVariant, setSelectedVariant] = useState('');

  // URLパラメータから初期フィルタ適用
  useEffect(() => {
    const phaseCodes = searchParams.get('phaseCodes');
    const yearMonth = searchParams.get('yearMonth');
    const sectorId = searchParams.get('sectorId');
    const phaseCode = searchParams.get('phaseCode');

    if (phaseCodes) {
      const codes = phaseCodes.split(',').map(Number).filter(n => !isNaN(n));
      if (codes.length === 1) {
        setPhaseFilter(String(codes[0]));
      } else if (codes.length > 1) {
        setPhaseCodesFilter(codes);
      }
    } else if (phaseCode) {
      setPhaseFilter(phaseCode);
    }

    if (sectorId) {
      setSectorFilter(sectorId);
    }

    if (yearMonth) {
      const [year, month] = yearMonth.split('-').map(Number);
      const lastDay = new Date(year, month, 0).getDate();
      setOrderDateFrom(`${year}-${String(month).padStart(2, '0')}-01`);
      setOrderDateTo(`${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`);
    }
  }, [searchParams]);

  useEffect(() => {
    setVariants(loadVariants());
  }, []);

  // マスタ取得
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };

    Promise.allSettled([
      fetch(`${API_URL}/api/v1/masters/sectors`, { headers }).then((r) => r.json()),
      fetch(`${API_URL}/api/v1/members?pageSize=100`, { headers }).then((r) => r.json()),
      fetch(`${API_URL}/api/v1/accounts?pageSize=100`, { headers }).then((r) => r.json()),
    ]).then(([sectorsRes, membersRes, accountsRes]) => {
      if (sectorsRes.status === 'fulfilled') setSectors(sectorsRes.value.data ?? []);
      if (membersRes.status === 'fulfilled') setMembers(membersRes.value.data ?? []);
      if (accountsRes.status === 'fulfilled') setAccounts(accountsRes.value.data ?? []);
    });
  }, []);

  // 商談データ取得
  const fetchOpportunities = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('accessToken');
      if (!token) {
        setError('ログインが必要です');
        setLoading(false);
        return;
      }

      const params = new URLSearchParams();
      if (keyword) params.set('name', keyword);
      if (accountFilter) params.set('accountCode', accountFilter);
      if (phaseFilter) params.set('phaseCode', phaseFilter);
      if (sectorFilter) params.set('sectorId', sectorFilter);
      if (managerFilter) params.set('opportunityOwnerId', managerFilter);
      if (orderDateFrom) params.set('expectedCloseDateFrom', orderDateFrom);
      if (orderDateTo) params.set('expectedCloseDateTo', orderDateTo);
      params.set('pageSize', '100');

      const res = await fetch(`${API_URL}/api/v1/opportunities?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        if (res.status === 401) {
          setError('セッションが期限切れです。再度ログインしてください。');
          return;
        }
        throw new Error('商談の取得に失敗しました');
      }

      const data = await res.json();
      const opps: Opportunity[] = data.data ?? [];
      setAllData(opps);
    } catch (err) {
      setError(err instanceof Error ? err.message : '商談の取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, [keyword, accountFilter, phaseFilter, sectorFilter, managerFilter, orderDateFrom, orderDateTo]);

  useEffect(() => {
    fetchOpportunities();
  }, [fetchOpportunities]);

  // クライアント側フィルタ適用
  useEffect(() => {
    let result = [...allData];

    // URLパラメータからのフェーズフィルタ（複数）
    if (phaseCodesFilter.length > 0) {
      result = result.filter((opp) => phaseCodesFilter.includes(opp.phaseCode));
    }

    // 契約開始日
    if (contractStartFilter) {
      result = result.filter(
        (opp) => opp.contractStartDate && opp.contractStartDate >= contractStartFilter
      );
    }
    // 契約終了日
    if (contractEndFilter) {
      result = result.filter(
        (opp) => opp.contractEndDate && opp.contractEndDate <= contractEndFilter
      );
    }
    // 最終アクション日
    if (lastActionFrom || lastActionTo) {
      result = result.filter((opp) => {
        const lastAction = opp.lastActionDate ?? '';
        let inRange = true;
        if (lastActionFrom && lastActionTo) {
          inRange = lastAction >= lastActionFrom && lastAction <= lastActionTo;
        } else if (lastActionFrom) {
          inRange = lastAction >= lastActionFrom;
        } else if (lastActionTo) {
          inRange = lastAction <= lastActionTo;
        }
        if (lastActionMode === 'exclude') {
          return !inRange || !lastAction;
        }
        return inRange && !!lastAction;
      });
    }

    setFilteredData(result);
  }, [allData, phaseCodesFilter, contractStartFilter, contractEndFilter, lastActionFrom, lastActionTo, lastActionMode]);

  // 検索実行
  const handleSearch = () => {
    fetchOpportunities();
  };

  // 検索クリア
  const handleClear = () => {
    setKeyword('');
    setAccountFilter('');
    setPhaseFilter('');
    setSectorFilter('');
    setManagerFilter('');
    setOrderDateFrom('');
    setOrderDateTo('');
    setContractStartFilter('');
    setContractEndFilter('');
    setLastActionFrom('');
    setLastActionTo('');
    setLastActionMode('include');
    setPhaseCodesFilter([]);
  };

  // バリアント操作
  const handleSaveVariant = () => {
    const name = prompt('バリアント名を入力してください:');
    if (!name) return;
    const filters = {
      keyword, accountFilter, phaseFilter, sectorFilter, managerFilter,
      orderDateFrom, orderDateTo, contractStartFilter, contractEndFilter,
      lastActionFrom, lastActionTo, lastActionMode,
    };
    const newVariants = [...variants.filter((v) => v.name !== name), { name, filters }];
    setVariants(newVariants);
    saveVariants(newVariants);
    setSelectedVariant(name);
  };

  const handleLoadVariant = () => {
    const v = variants.find((v) => v.name === selectedVariant);
    if (!v) return;
    const f = v.filters;
    setKeyword(f.keyword ?? '');
    setAccountFilter(f.accountFilter ?? '');
    setPhaseFilter(f.phaseFilter ?? '');
    setSectorFilter(f.sectorFilter ?? '');
    setManagerFilter(f.managerFilter ?? '');
    setOrderDateFrom(f.orderDateFrom ?? '');
    setOrderDateTo(f.orderDateTo ?? '');
    setContractStartFilter(f.contractStartFilter ?? '');
    setContractEndFilter(f.contractEndFilter ?? '');
    setLastActionFrom(f.lastActionFrom ?? '');
    setLastActionTo(f.lastActionTo ?? '');
    setLastActionMode(f.lastActionMode ?? 'include');
  };

  const handleDeleteVariant = () => {
    if (!selectedVariant) return;
    if (!confirm(`バリアント「${selectedVariant}」を削除しますか？`)) return;
    const newVariants = variants.filter((v) => v.name !== selectedVariant);
    setVariants(newVariants);
    saveVariants(newVariants);
    setSelectedVariant('');
  };

  // EnhancedTable 列定義（12列）
  const columns: ETColumn[] = [
    {
      key: 'name',
      label: '商談名',
      width: 180,
      render: (value: string, row: Opportunity) => (
        <Link href={`/opportunities/${row.opportunityNo}`} className="table-link" target="_blank">
          {value}
        </Link>
      ),
    },
    {
      key: 'accountName',
      label: '取引先',
      width: 160,
      render: (_: any, row: Opportunity) => row.account?.name ?? '',
    },
    {
      key: 'endUser',
      label: 'エンドユーザー',
      width: 160,
    },
    {
      key: 'sectorName',
      label: 'セクター',
      width: 130,
      type: 'select',
      options: sectors.map((s) => ({ value: s.name, label: s.name })),
      render: (_: any, row: Opportunity) => row.sector?.name ?? '',
    },
    {
      key: 'ownerName',
      label: 'アカウント担当者',
      width: 140,
      render: (_: any, row: Opportunity) => row.opportunityOwner?.name ?? '',
    },
    {
      key: 'expectedAmount',
      label: '金額',
      width: 120,
      render: (value: number | null) => (
        <span style={{ display: 'block', textAlign: 'right' }}>{formatCurrency(value)}</span>
      ),
    },
    {
      key: 'phaseName',
      label: 'フェーズ',
      width: 140,
      type: 'select',
      options: [
        { value: 'リード創出', label: 'リード創出' },
        { value: 'サービス・会社紹介', label: 'サービス・会社紹介' },
        { value: 'ニーズ特定', label: 'ニーズ特定' },
        { value: '提案①', label: '提案①' },
        { value: '提案②', label: '提案②' },
        { value: '提案③', label: '提案③' },
        { value: '口頭内示', label: '口頭内示' },
        { value: '受注', label: '受注' },
      ],
      render: (_: any, row: Opportunity) => row.phase?.name ?? '',
    },
    {
      key: 'probability',
      label: '確度',
      width: 80,
      render: (value: number | null) => (
        <span style={{ display: 'block', textAlign: 'right' }}>
          {value != null ? `${value}%` : '-'}
        </span>
      ),
    },
    {
      key: 'expectedCloseDate',
      label: '受注予定日',
      width: 120,
      render: (value: string | null) => formatDate(value),
    },
    {
      key: 'contractStartDate',
      label: '契約開始',
      width: 110,
      render: (value: string | null) => formatDate(value),
    },
    {
      key: 'contractEndDate',
      label: '契約終了',
      width: 110,
      render: (value: string | null) => formatDate(value),
    },
    {
      key: 'lastActionDate',
      label: '最終アクション日',
      width: 130,
      render: (value: string | null) => formatDate(value),
    },
  ];

  // テーブルデータにフラットなキーを追加
  const tableData = filteredData.map((opp) => ({
    ...opp,
    accountName: opp.account?.name ?? '',
    sectorName: opp.sector?.name ?? '',
    ownerName: opp.opportunityOwner?.name ?? '',
    phaseName: opp.phase?.name ?? '',
  }));

  return (
    <div>
      {/* ページヘッダ */}
      <div className="page-header">
        <div />
        <div className="page-actions">
          <Link href="/opportunities/new" className="btn btn-primary" style={{ textDecoration: 'none' }}>
            <i className="fas fa-plus" /> 新規商談
          </Link>
        </div>
      </div>

      {/* 検索条件パネル */}
      <div className={`search-panel ${searchPanelOpen ? '' : 'collapsed'}`}>
        <div
          className="search-panel-header"
          onClick={() => setSearchPanelOpen((prev) => !prev)}
        >
          <h3>
            <i className="fas fa-search" /> 検索条件
          </h3>
          <i className="fas fa-chevron-up search-toggle-icon" />
        </div>
        <div className="search-panel-body">
          {/* バリアントバー */}
          <div className="variant-bar">
            <div className="variant-controls">
              <select
                value={selectedVariant}
                onChange={(e) => setSelectedVariant(e.target.value)}
              >
                <option value="">バリアントを選択...</option>
                {variants.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>
              <button className="btn btn-xs btn-primary" onClick={handleLoadVariant}>
                <i className="fas fa-download" /> 読込
              </button>
              <button className="btn btn-xs btn-secondary" onClick={handleSaveVariant}>
                <i className="fas fa-save" /> 保存
              </button>
              <button className="btn btn-xs btn-ghost" onClick={handleDeleteVariant}>
                <i className="fas fa-trash" /> 削除
              </button>
            </div>
          </div>

          {/* 検索フィールド（11項目） */}
          <div className="search-fields">
            <div className="search-field">
              <label>キーワード</label>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="商談名、取引先名で検索..."
              />
            </div>
            <div className="search-field">
              <label>取引先</label>
              <select value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)}>
                <option value="">すべて</option>
                {accounts.map((a) => (
                  <option key={a.accountCode} value={a.accountCode}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="search-field">
              <label>フェーズ</label>
              <select value={phaseFilter} onChange={(e) => setPhaseFilter(e.target.value)}>
                <option value="">すべて</option>
                <option value="1">リード創出</option>
                <option value="2">サービス・会社紹介</option>
                <option value="3">ニーズ特定</option>
                <option value="4">提案①</option>
                <option value="5">提案②</option>
                <option value="6">提案③</option>
                <option value="7">口頭内示</option>
                <option value="8">受注</option>
              </select>
            </div>
            <div className="search-field">
              <label>セクター</label>
              <select value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)}>
                <option value="">すべて</option>
                {sectors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="search-field">
              <label>アカウント担当者</label>
              <select value={managerFilter} onChange={(e) => setManagerFilter(e.target.value)}>
                <option value="">すべて</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="search-field">
              <label>受注予定日（開始）</label>
              <input
                type="date"
                value={orderDateFrom}
                onChange={(e) => setOrderDateFrom(e.target.value)}
              />
            </div>
            <div className="search-field">
              <label>受注予定日（終了）</label>
              <input
                type="date"
                value={orderDateTo}
                onChange={(e) => setOrderDateTo(e.target.value)}
              />
            </div>
            <div className="search-field">
              <label>契約開始</label>
              <input
                type="date"
                value={contractStartFilter}
                onChange={(e) => setContractStartFilter(e.target.value)}
              />
            </div>
            <div className="search-field">
              <label>契約終了</label>
              <input
                type="date"
                value={contractEndFilter}
                onChange={(e) => setContractEndFilter(e.target.value)}
              />
            </div>
            <div className="search-field">
              <label>最終アクション日（開始）</label>
              <input
                type="date"
                value={lastActionFrom}
                onChange={(e) => setLastActionFrom(e.target.value)}
              />
            </div>
            <div className="search-field">
              <label>最終アクション日（終了）</label>
              <input
                type="date"
                value={lastActionTo}
                onChange={(e) => setLastActionTo(e.target.value)}
              />
            </div>
            <div className="search-field">
              <label>最終アクション期間モード</label>
              <select value={lastActionMode} onChange={(e) => setLastActionMode(e.target.value)}>
                <option value="include">含む</option>
                <option value="exclude">含まない</option>
              </select>
            </div>
          </div>

          <div className="search-panel-actions">
            <button className="btn btn-secondary btn-sm" onClick={handleClear}>
              クリア
            </button>
            <button className="btn btn-primary btn-sm" onClick={handleSearch}>
              <i className="fas fa-search" /> 検索
            </button>
          </div>
        </div>
      </div>

      {/* 結果 */}
      {loading ? (
        <p>読み込み中...</p>
      ) : error ? (
        <div className="alert alert-error">{error}</div>
      ) : (
        <EnhancedTable
          columns={columns}
          data={tableData}
        />
      )}
    </div>
  );
}

export default function OpportunitiesPage() {
  return (
    <Suspense fallback={<p>読み込み中...</p>}>
      <OpportunitiesPageInner />
    </Suspense>
  );
}
