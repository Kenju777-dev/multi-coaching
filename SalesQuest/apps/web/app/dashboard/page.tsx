'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

// ===========================================
// 型定義
// ===========================================

interface PhaseInfo {
  code: number;
  name: string;
  probability: number | null;
}

interface PipelineMonthlyResponse {
  months: string[];
  pipeline: Record<string, Record<string, { count: number; amount: number }>>;
  salesTargets: Record<string, number>;
  salesPlans: Record<string, number>;
  phases: PhaseInfo[];
}

interface Sector {
  id: string;
  code: string;
  name: string;
}

// ===========================================
// フェーズグループ定義（プロトタイプ準拠）
// ===========================================

const PHASE_GROUPS = [
  { id: 'won', name: '受注', phaseIds: [8], color: '#E65100' },
  { id: 'verbal', name: '口頭内示', phaseIds: [7], color: '#F57C00' },
  { id: 'proposal', name: '提案', phaseIds: [4, 5, 6], color: '#FF9800' },
  { id: 'lead', name: 'リード創出', phaseIds: [1, 2, 3], color: '#FFB74D' },
];

// ===========================================
// ユーティリティ
// ===========================================

/** FY = 10月始まり: FY2026 = 2025年10月〜2026年9月 */
function getCurrentFY(): number {
  const now = new Date();
  const month = now.getMonth() + 1;
  return month >= 10 ? now.getFullYear() + 1 : now.getFullYear();
}

function formatMonthLabel(ym: string): string {
  const d = new Date(ym + '-01');
  return `${d.getFullYear()}年${d.getMonth() + 1}月`;
}

function formatAmount(value: number): string {
  if (value === 0) return '0';
  return Number(value).toLocaleString('ja-JP');
}

// ===========================================
// メインページ
// ===========================================

declare const Chart: any;

export default function DashboardPage() {
  const router = useRouter();
  const [pipelineData, setPipelineData] = useState<PipelineMonthlyResponse | null>(null);
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [fiscalYear, setFiscalYear] = useState(getCurrentFY);
  const [selectedSectorId, setSelectedSectorId] = useState('');
  const [chartType, setChartType] = useState('phase');

  const chartRef = useRef<HTMLCanvasElement>(null);
  const chartInstanceRef = useRef<any>(null);

  // セクター取得
  const fetchSectors = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      if (!token) return;
      const res = await fetch(`${API_URL}/api/v1/masters/sectors`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setSectors(data.data ?? []);
      }
    } catch {
      // ignore
    }
  }, []);

  // パイプラインデータ取得
  const fetchPipeline = useCallback(async () => {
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
      params.set('fiscalYear', String(fiscalYear));
      if (selectedSectorId) params.set('sectorId', selectedSectorId);

      const res = await fetch(`${API_URL}/api/v1/dashboard/pipeline-monthly?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        if (res.status === 401) {
          setError('セッションが期限切れです。再度ログインしてください。');
          return;
        }
        if (res.status === 403) {
          setError('ダッシュボードを閲覧する権限がありません。');
          return;
        }
        throw new Error('データの取得に失敗しました');
      }

      const data = await res.json();
      setPipelineData(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'データの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, [fiscalYear, selectedSectorId]);

  useEffect(() => {
    fetchSectors();
  }, [fetchSectors]);

  useEffect(() => {
    fetchPipeline();
  }, [fetchPipeline]);

  // Chart.js 描画
  useEffect(() => {
    if (!pipelineData || !chartRef.current || typeof Chart === 'undefined') return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    const { months, pipeline, salesTargets, salesPlans } = pipelineData;
    const monthLabels = months.map(formatMonthLabel);

    // 積み上げ棒データ（グループ別）
    const barDatasets = PHASE_GROUPS.map((group) => ({
      type: 'bar' as const,
      label: group.name,
      data: months.map((m) => {
        let total = 0;
        group.phaseIds.forEach((pid) => {
          total += pipeline[m]?.[String(pid)]?.amount ?? 0;
        });
        return total;
      }),
      backgroundColor: group.color,
      borderWidth: 0,
      stack: 'pipeline',
      order: 2,
    }));

    // セクター目標（グレー線）
    const targetDataset = {
      type: 'line' as const,
      label: 'セクター目標',
      data: months.map((m) => salesTargets[m] ?? 0),
      borderColor: '#9e9e9e',
      backgroundColor: 'transparent',
      borderWidth: 2,
      pointRadius: 3,
      pointBackgroundColor: '#9e9e9e',
      tension: 0.2,
      order: 1,
    };

    // 全社計画（赤線）
    const planDataset = {
      type: 'line' as const,
      label: '全社計画',
      data: months.map((m) => salesPlans[m] ?? 0),
      borderColor: '#e53935',
      backgroundColor: 'transparent',
      borderWidth: 2,
      pointRadius: 3,
      pointBackgroundColor: '#e53935',
      tension: 0.2,
      order: 0,
    };

    chartInstanceRef.current = new Chart(chartRef.current, {
      type: 'bar',
      data: {
        labels: monthLabels,
        datasets: [...barDatasets, targetDataset, planDataset],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { font: { size: 11 } },
          },
          tooltip: {
            mode: 'point',
            callbacks: {
              label: function (context: any) {
                if (!context.raw || context.raw === 0) return null;
                return context.dataset.label + ': \u00a5' + Number(context.raw).toLocaleString('ja-JP');
              },
            },
          },
        },
        scales: {
          x: {
            stacked: true,
            ticks: { maxRotation: 45, minRotation: 45, font: { size: 11 } },
          },
          y: {
            stacked: true,
            ticks: {
              callback: function (value: any) {
                return '\u00a5' + Number(value).toLocaleString('ja-JP');
              },
              font: { size: 11 },
            },
          },
        },
      },
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [pipelineData, chartType]);

  if (loading) {
    return <p>読み込み中...</p>;
  }

  if (error) {
    return (
      <div>
        <div className="alert alert-error">{error}</div>
        <button onClick={fetchPipeline} className="btn btn-primary">
          再読み込み
        </button>
      </div>
    );
  }

  if (!pipelineData) {
    return <p>データがありません</p>;
  }

  const { months, pipeline, salesTargets, salesPlans } = pipelineData;

  return (
    <div>
      {/* フィルタバー */}
      <div className="pipeline-filter-bar">
        <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#1a237e' }}>
          売上パイプライン管理
        </h2>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginLeft: 'auto' }}>
          <label>年度</label>
          <select
            value={fiscalYear}
            onChange={(e) => setFiscalYear(Number(e.target.value))}
            style={{ padding: '6px 10px', border: '1px solid #ddd', borderRadius: '4px', fontSize: '13px' }}
          >
            {[fiscalYear - 1, fiscalYear, fiscalYear + 1].map((fy) => (
              <option key={fy} value={fy}>
                FY{fy}（{fy - 1}年10月〜{fy}年9月）
              </option>
            ))}
          </select>
          <label>セクター</label>
          <select
            value={selectedSectorId}
            onChange={(e) => setSelectedSectorId(e.target.value)}
            style={{ padding: '6px 10px', border: '1px solid #ddd', borderRadius: '4px', fontSize: '13px' }}
          >
            <option value="">ALL</option>
            {sectors.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <label>グラフ種類</label>
          <select
            value={chartType}
            onChange={(e) => setChartType(e.target.value)}
            style={{ padding: '6px 10px', border: '1px solid #ddd', borderRadius: '4px', fontSize: '13px' }}
          >
            <option value="phase">商談フェーズ</option>
            <option value="dealType">商談タイプ</option>
          </select>
        </div>
      </div>

      {/* Chart.js 積み上げ棒グラフ */}
      <div className="dashboard-charts" style={{ gridTemplateColumns: '1fr' }}>
        <div className="chart-card" style={{ width: '100%' }}>
          <div className="chart-container" style={{ height: '400px' }}>
            <canvas ref={chartRef} />
          </div>
        </div>
      </div>

      {/* パイプライングリッドテーブル */}
      <div className="pipeline-grid-wrapper">
        <table className="pipeline-grid">
          <thead>
            <tr>
              <th className="pipeline-grid-label">フェーズ</th>
              {months.map((m) => (
                <th key={m}>{formatMonthLabel(m)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PHASE_GROUPS.map((group) => (
              <tr key={group.id}>
                <td className="pipeline-grid-label">
                  <strong>{group.name}</strong>
                </td>
                {months.map((m) => {
                  let total = 0;
                  group.phaseIds.forEach((pid) => {
                    total += pipeline[m]?.[String(pid)]?.amount ?? 0;
                  });
                  return (
                    <td
                      key={m}
                      className="pipeline-grid-value pipeline-grid-cell-hover"
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        const params = new URLSearchParams();
                        params.set('phaseCodes', group.phaseIds.join(','));
                        params.set('yearMonth', m);
                        if (selectedSectorId) params.set('sectorId', selectedSectorId);
                        router.push(`/opportunities?${params}`);
                      }}
                    >
                      {formatAmount(total)}
                    </td>
                  );
                })}
              </tr>
            ))}
            {/* セクター目標行 */}
            <tr className="pipeline-grid-target-row">
              <td className="pipeline-grid-label">
                <strong>セクター目標</strong>
              </td>
              {months.map((m) => (
                <td key={m} className="pipeline-grid-value">
                  {formatAmount(salesTargets[m] ?? 0)}
                </td>
              ))}
            </tr>
            {/* 全社計画行 */}
            <tr className="pipeline-grid-plan-row">
              <td className="pipeline-grid-label">
                <strong>全社計画</strong>
              </td>
              {months.map((m) => (
                <td key={m} className="pipeline-grid-value">
                  {formatAmount(salesPlans[m] ?? 0)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
