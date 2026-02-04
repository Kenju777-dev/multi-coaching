'use client';

import { useEffect, useState, useCallback } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

interface Sector {
  id: string;
  code: string;
  name: string;
}

interface SalesTarget {
  id: string;
  fiscalYear: number;
  sectorId: string;
  yearMonth: string;
  targetAmount: number;
  planAmount: number;
  createdAt: string;
  updatedAt: string;
  sector?: Sector;
  createdByUser?: {
    id: string;
    displayName: string;
  };
  updatedByUser?: {
    id: string;
    displayName: string;
  };
}

interface SalesTargetsResponse {
  data: SalesTarget[];
  meta: {
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

interface SummaryData {
  fiscalYear: number;
  totalTargetAmount: number;
  totalPlanAmount: number;
  sectors: Array<{
    sectorId: string;
    sectorCode: string;
    sectorName: string;
    targetAmount: number;
    planAmount: number;
  }>;
}

export default function SalesTargetsPage() {
  const [salesTargets, setSalesTargets] = useState<SalesTarget[]>([]);
  const [meta, setMeta] = useState<SalesTargetsResponse['meta'] | null>(null);
  const [summary, setSummary] = useState<SummaryData[]>([]);
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fiscalYear, setFiscalYear] = useState<string>('');
  const [sectorId, setSectorId] = useState<string>('');
  const [page, setPage] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editTarget, setEditTarget] = useState<SalesTarget | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'summary'>('list');

  const fetchSectors = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/masters/sectors`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setSectors(data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch sectors:', err);
    }
  }, []);

  const fetchSalesTargets = useCallback(async () => {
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
      if (fiscalYear) params.set('fiscalYear', fiscalYear);
      if (sectorId) params.set('sectorId', sectorId);
      params.set('page', String(page));
      params.set('pageSize', '20');

      const res = await fetch(`${API_URL}/api/v1/sales-targets?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        if (res.status === 401) {
          setError('セッションが期限切れです。再度ログインしてください。');
          return;
        }
        throw new Error('売上目標の取得に失敗しました');
      }

      const data: SalesTargetsResponse = await res.json();
      setSalesTargets(data.data);
      setMeta(data.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : '売上目標の取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, [fiscalYear, sectorId, page]);

  const fetchSummary = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      if (!token) return;

      const params = new URLSearchParams();
      if (fiscalYear) params.set('fiscalYear', fiscalYear);

      const res = await fetch(`${API_URL}/api/v1/sales-targets/summary?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = await res.json();
        setSummary(data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch summary:', err);
    }
  }, [fiscalYear]);

  useEffect(() => {
    fetchSectors();
  }, [fetchSectors]);

  useEffect(() => {
    if (viewMode === 'list') {
      fetchSalesTargets();
    } else {
      fetchSummary();
    }
  }, [viewMode, fetchSalesTargets, fetchSummary]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    if (viewMode === 'list') {
      fetchSalesTargets();
    } else {
      fetchSummary();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('この売上目標を削除しますか？')) return;

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/sales-targets/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error('削除に失敗しました');
      fetchSalesTargets();
    } catch (err) {
      alert(err instanceof Error ? err.message : '削除に失敗しました');
    }
  };

  const formatAmount = (amount: number) => {
    return new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' }).format(amount);
  };

  const currentYear = new Date().getFullYear();
  const fiscalYearOptions = Array.from({ length: 10 }, (_, i) => currentYear - 3 + i);

  return (
    <div>
      <div className="page-header">
        <div className="tabs">
          <button
            className={`tab-item ${viewMode === 'list' ? 'active' : ''}`}
            onClick={() => setViewMode('list')}
          >
            一覧
          </button>
          <button
            className={`tab-item ${viewMode === 'summary' ? 'active' : ''}`}
            onClick={() => setViewMode('summary')}
          >
            サマリー
          </button>
        </div>
        <div className="page-actions">
          <button
            className="btn btn-success"
            onClick={() => setShowCreateModal(true)}
          >
            新規作成
          </button>
        </div>
      </div>

      <div className="search-panel">
        <div className="search-panel-body">
          <form onSubmit={handleSearch}>
            <div className="search-fields">
              <div className="form-group">
                <select
                  className="form-select"
                  value={fiscalYear}
                  onChange={(e) => setFiscalYear(e.target.value)}
                >
                  <option value="">年度を選択</option>
                  {fiscalYearOptions.map((year) => (
                    <option key={year} value={year}>{year}年度</option>
                  ))}
                </select>
              </div>
              {viewMode === 'list' && (
                <div className="form-group">
                  <select
                    className="form-select"
                    value={sectorId}
                    onChange={(e) => setSectorId(e.target.value)}
                  >
                    <option value="">セクターを選択</option>
                    {sectors.map((sector) => (
                      <option key={sector.id} value={sector.id}>{sector.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="search-panel-actions">
              <button type="submit" className="btn btn-primary">
                検索
              </button>
            </div>
          </form>
        </div>
      </div>

      {loading ? (
        <p>読み込み中...</p>
      ) : error ? (
        <div className="alert alert-error">{error}</div>
      ) : viewMode === 'list' ? (
        <>
          <table className="data-table">
            <thead>
              <tr>
                <th>年度</th>
                <th>セクター</th>
                <th>年月</th>
                <th className="text-right">目標金額</th>
                <th className="text-right">計画金額</th>
                <th className="text-center">操作</th>
              </tr>
            </thead>
            <tbody>
              {salesTargets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center">
                    データがありません
                  </td>
                </tr>
              ) : (
                salesTargets.map((target) => (
                  <tr key={target.id}>
                    <td>{target.fiscalYear}年度</td>
                    <td>{target.sector?.name ?? '-'}</td>
                    <td>{target.yearMonth}</td>
                    <td className="text-right">
                      {formatAmount(target.targetAmount)}
                    </td>
                    <td className="text-right">
                      {formatAmount(target.planAmount)}
                    </td>
                    <td className="text-center">
                      <button
                        className="btn btn-sm btn-warning"
                        onClick={() => setEditTarget(target)}
                      >
                        編集
                      </button>
                      {' '}
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={() => handleDelete(target.id)}
                      >
                        削除
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {meta && (
            <div className="pagination">
              <span className="text-muted">
                全{meta.totalCount}件中 {meta.totalCount > 0 ? (meta.page - 1) * meta.pageSize + 1 : 0}-
                {Math.min(meta.page * meta.pageSize, meta.totalCount)}件を表示
              </span>
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                前へ
              </button>
              <span className="current-page">
                {meta.page} / {meta.totalPages || 1}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                disabled={page >= meta.totalPages}
              >
                次へ
              </button>
            </div>
          )}
        </>
      ) : (
        <div>
          {summary.length === 0 ? (
            <p className="text-muted">サマリーデータがありません</p>
          ) : (
            summary.map((yearData) => (
              <div key={yearData.fiscalYear} className="card">
                <h2>{yearData.fiscalYear}年度</h2>
                <div className="flex gap-2 mb-2">
                  <div>
                    <strong>目標金額合計:</strong> {formatAmount(yearData.totalTargetAmount)}
                  </div>
                  <div>
                    <strong>計画金額合計:</strong> {formatAmount(yearData.totalPlanAmount)}
                  </div>
                  <div>
                    <strong>達成率:</strong>{' '}
                    {yearData.totalTargetAmount > 0
                      ? ((yearData.totalPlanAmount / yearData.totalTargetAmount) * 100).toFixed(1)
                      : 0}%
                  </div>
                </div>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>セクター</th>
                      <th className="text-right">目標金額</th>
                      <th className="text-right">計画金額</th>
                      <th className="text-right">達成率</th>
                    </tr>
                  </thead>
                  <tbody>
                    {yearData.sectors.map((sector) => (
                      <tr key={sector.sectorId}>
                        <td>{sector.sectorName}</td>
                        <td className="text-right">
                          {formatAmount(sector.targetAmount)}
                        </td>
                        <td className="text-right">
                          {formatAmount(sector.planAmount)}
                        </td>
                        <td className="text-right">
                          {sector.targetAmount > 0
                            ? ((sector.planAmount / sector.targetAmount) * 100).toFixed(1)
                            : 0}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))
          )}
        </div>
      )}

      {showCreateModal && (
        <SalesTargetModal
          sectors={sectors}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            fetchSalesTargets();
            fetchSummary();
          }}
        />
      )}

      {editTarget && (
        <SalesTargetModal
          sectors={sectors}
          editTarget={editTarget}
          onClose={() => setEditTarget(null)}
          onSuccess={() => {
            fetchSalesTargets();
            fetchSummary();
          }}
        />
      )}
    </div>
  );
}

interface SalesTargetModalProps {
  sectors: Sector[];
  editTarget?: SalesTarget;
  onClose: () => void;
  onSuccess: () => void;
}

function SalesTargetModal({ sectors, editTarget, onClose, onSuccess }: SalesTargetModalProps) {
  const [fiscalYear, setFiscalYear] = useState(editTarget?.fiscalYear.toString() ?? '');
  const [sectorId, setSectorId] = useState(editTarget?.sectorId ?? '');
  const [yearMonth, setYearMonth] = useState(editTarget?.yearMonth ?? '');
  const [targetAmount, setTargetAmount] = useState(editTarget?.targetAmount.toString() ?? '0');
  const [planAmount, setPlanAmount] = useState(editTarget?.planAmount.toString() ?? '0');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentYear = new Date().getFullYear();
  const fiscalYearOptions = Array.from({ length: 10 }, (_, i) => currentYear - 3 + i);

  const generateYearMonthOptions = () => {
    const options: string[] = [];
    const selectedYear = parseInt(fiscalYear, 10);
    if (isNaN(selectedYear)) return options;

    // 日本の会計年度は4月〜3月
    for (let month = 4; month <= 12; month++) {
      options.push(`${selectedYear}-${month.toString().padStart(2, '0')}`);
    }
    for (let month = 1; month <= 3; month++) {
      options.push(`${selectedYear + 1}-${month.toString().padStart(2, '0')}`);
    }
    return options;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('accessToken');
      const url = editTarget
        ? `${API_URL}/api/v1/sales-targets/${editTarget.id}`
        : `${API_URL}/api/v1/sales-targets`;
      const method = editTarget ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fiscalYear: parseInt(fiscalYear, 10),
          sectorId,
          yearMonth,
          targetAmount: parseFloat(targetAmount) || 0,
          planAmount: parseFloat(planAmount) || 0,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message ?? (editTarget ? '更新に失敗しました' : '作成に失敗しました'));
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : (editTarget ? '更新に失敗しました' : '作成に失敗しました'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h2 className="modal-title">{editTarget ? '売上目標編集' : '売上目標作成'}</h2>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">
              年度 <span className="text-danger">*</span>
            </label>
            <select
              className="form-select"
              value={fiscalYear}
              onChange={(e) => {
                setFiscalYear(e.target.value);
                setYearMonth('');
              }}
              required
            >
              <option value="">選択してください</option>
              {fiscalYearOptions.map((year) => (
                <option key={year} value={year}>{year}年度</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">
              セクター <span className="text-danger">*</span>
            </label>
            <select
              className="form-select"
              value={sectorId}
              onChange={(e) => setSectorId(e.target.value)}
              required
            >
              <option value="">選択してください</option>
              {sectors.map((sector) => (
                <option key={sector.id} value={sector.id}>{sector.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">
              年月 <span className="text-danger">*</span>
            </label>
            <select
              className="form-select"
              value={yearMonth}
              onChange={(e) => setYearMonth(e.target.value)}
              required
              disabled={!fiscalYear}
            >
              <option value="">選択してください</option>
              {generateYearMonthOptions().map((ym) => (
                <option key={ym} value={ym}>{ym}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">
              目標金額
            </label>
            <input
              className="form-input"
              type="number"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              min={0}
              step={1}
            />
          </div>
          <div className="form-group">
            <label className="form-label">
              計画金額
            </label>
            <input
              className="form-input"
              type="number"
              value={planAmount}
              onChange={(e) => setPlanAmount(e.target.value)}
              min={0}
              step={1}
            />
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? '処理中...' : (editTarget ? '更新' : '作成')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
