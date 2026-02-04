'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

interface Lead {
  id: string;
  leadCode: string;
  accountCode: string;
  title: string;
  leadSource: string | null;
  leadOwnerId: string | null;
  status: string;
  expectedAmount: number | null;
  expectedStartDate: string | null;
  description: string | null;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  account?: {
    accountCode: string;
    name: string;
  };
  leadOwner?: {
    id: string;
    memberCode: string;
    name: string;
  } | null;
}

interface LeadsResponse {
  data: Lead[];
  meta: {
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
  new: { label: '新規', className: 'badge badge-info' },
  contacted: { label: 'コンタクト済', className: 'badge badge-primary' },
  qualified: { label: '有望', className: 'badge badge-success' },
  converted: { label: '転換済', className: 'badge badge-secondary' },
  lost: { label: '失注', className: 'badge badge-danger' },
};

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [meta, setMeta] = useState<LeadsResponse['meta'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTitle, setSearchTitle] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [page, setPage] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const fetchLeads = useCallback(async () => {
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
      if (searchTitle) params.set('title', searchTitle);
      if (filterStatus) params.set('status', filterStatus);
      params.set('page', String(page));
      params.set('pageSize', '20');

      const res = await fetch(`${API_URL}/api/v1/leads?${params}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        if (res.status === 401) {
          setError('セッションが期限切れです。再度ログインしてください。');
          return;
        }
        throw new Error('リードの取得に失敗しました');
      }

      const data: LeadsResponse = await res.json();
      setLeads(data.data);
      setMeta(data.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'リードの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, [searchTitle, filterStatus, page]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchLeads();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('このリードを削除しますか？')) return;

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/leads/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message ?? '削除に失敗しました');
      }
      fetchLeads();
    } catch (err) {
      alert(err instanceof Error ? err.message : '削除に失敗しました');
    }
  };

  const formatAmount = (amount: number | null) => {
    if (amount === null) return '-';
    return `${amount.toLocaleString()}円`;
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('ja-JP');
  };

  return (
    <div>
      <div className="page-header">
        <div />
        <div className="page-actions">
          <button onClick={() => setShowCreateModal(true)} className="btn btn-primary">
            <i className="fas fa-plus" /> 新規作成
          </button>
        </div>
      </div>

      <div className="search-panel">
        <form onSubmit={handleSearch}>
          <div className="search-panel-body">
            <div className="search-fields">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <input
                  type="text"
                  value={searchTitle}
                  onChange={(e) => setSearchTitle(e.target.value)}
                  placeholder="タイトルで検索"
                  className="form-input"
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="form-select"
                >
                  <option value="">全てのステータス</option>
                  <option value="new">新規</option>
                  <option value="contacted">コンタクト済</option>
                  <option value="qualified">有望</option>
                  <option value="converted">転換済</option>
                  <option value="lost">失注</option>
                </select>
              </div>
            </div>
            <div className="search-panel-actions">
              <button type="submit" className="btn btn-primary">
                <i className="fas fa-search" /> 検索
              </button>
            </div>
          </div>
        </form>
      </div>

      {loading ? (
        <p>読み込み中...</p>
      ) : error ? (
        <div className="alert alert-error">{error}</div>
      ) : (
        <>
          <table className="data-table">
            <thead>
              <tr>
                <th>リードコード</th>
                <th>タイトル</th>
                <th>取引先</th>
                <th>担当者</th>
                <th style={{ textAlign: 'center' }}>ステータス</th>
                <th style={{ textAlign: 'right' }}>予想金額</th>
                <th style={{ textAlign: 'center' }}>開始予定日</th>
                <th style={{ textAlign: 'center' }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr key={lead.id}>
                  <td>
                    <Link href={`/leads/${lead.id}`} className="text-primary">
                      {lead.leadCode}
                    </Link>
                  </td>
                  <td>{lead.title}</td>
                  <td>
                    {lead.account ? (
                      <Link href={`/accounts/${lead.account.accountCode}`} className="text-primary">
                        {lead.account.name}
                      </Link>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td>{lead.leadOwner?.name ?? '-'}</td>
                  <td style={{ textAlign: 'center' }}>
                    <span className={STATUS_BADGES[lead.status]?.className ?? 'badge badge-secondary'}>
                      {STATUS_BADGES[lead.status]?.label ?? lead.status}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {formatAmount(lead.expectedAmount)}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {formatDate(lead.expectedStartDate)}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <Link href={`/leads/${lead.id}`} className="btn btn-sm btn-primary" style={{ marginRight: '0.5rem', textDecoration: 'none' }}>
                      詳細
                    </Link>
                    {lead.status !== 'converted' && (
                      <button onClick={() => handleDelete(lead.id)} className="btn btn-sm btn-danger">
                        削除
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {meta && (
            <div className="pagination">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                前へ
              </button>
              <span className="current-page">
                {meta.page} / {meta.totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                disabled={page >= meta.totalPages}
              >
                次へ
              </button>
              <span className="text-muted" style={{ marginLeft: '1rem', fontSize: '0.85rem' }}>
                全{meta.totalCount}件
              </span>
            </div>
          )}
        </>
      )}

      {showCreateModal && (
        <CreateLeadModal onClose={() => setShowCreateModal(false)} onSuccess={fetchLeads} />
      )}
    </div>
  );
}

interface CreateLeadModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

function CreateLeadModal({ onClose, onSuccess }: CreateLeadModalProps) {
  const [leadCode, setLeadCode] = useState('');
  const [accountCode, setAccountCode] = useState('');
  const [title, setTitle] = useState('');
  const [leadSource, setLeadSource] = useState('');
  const [expectedAmount, setExpectedAmount] = useState('');
  const [expectedStartDate, setExpectedStartDate] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/leads`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          leadCode,
          accountCode,
          title,
          leadSource: leadSource || null,
          expectedAmount: expectedAmount ? Number(expectedAmount) : null,
          expectedStartDate: expectedStartDate || null,
          description: description || null,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message ?? '作成に失敗しました');
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '作成に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h2 className="modal-title">リード作成</h2>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">リードコード <span className="text-danger">*</span></label>
            <input type="text" value={leadCode} onChange={(e) => setLeadCode(e.target.value)} required maxLength={20} className="form-input" />
          </div>
          <div className="form-group">
            <label className="form-label">取引先コード <span className="text-danger">*</span></label>
            <input type="text" value={accountCode} onChange={(e) => setAccountCode(e.target.value)} required maxLength={20} className="form-input" />
          </div>
          <div className="form-group">
            <label className="form-label">タイトル <span className="text-danger">*</span></label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} className="form-input" />
          </div>
          <div className="form-group">
            <label className="form-label">リードソース</label>
            <input type="text" value={leadSource} onChange={(e) => setLeadSource(e.target.value)} maxLength={50} placeholder="例: Web, 展示会, 紹介" className="form-input" />
          </div>
          <div className="form-group">
            <label className="form-label">予想金額</label>
            <input type="number" value={expectedAmount} onChange={(e) => setExpectedAmount(e.target.value)} min={0} className="form-input" />
          </div>
          <div className="form-group">
            <label className="form-label">開始予定日</label>
            <input type="date" value={expectedStartDate} onChange={(e) => setExpectedStartDate(e.target.value)} className="form-input" />
          </div>
          <div className="form-group">
            <label className="form-label">説明</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="form-textarea" />
          </div>
          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary">キャンセル</button>
            <button type="submit" disabled={loading} className="btn btn-primary">
              {loading ? '作成中...' : '作成'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
