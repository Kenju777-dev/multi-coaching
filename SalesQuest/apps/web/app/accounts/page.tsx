'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

interface Account {
  accountCode: string;
  name: string;
  accountOwnerId: string | null;
  ndaStatus: boolean | null;
  contractStatus: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  accountOwner?: {
    id: string;
    memberCode: string;
    name: string;
  } | null;
}

interface AccountsResponse {
  data: Account[];
  meta: {
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [meta, setMeta] = useState<AccountsResponse['meta'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchName, setSearchName] = useState('');
  const [page, setPage] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const fetchAccounts = useCallback(async () => {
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
      if (searchName) params.set('name', searchName);
      params.set('page', String(page));
      params.set('pageSize', '20');

      const res = await fetch(`${API_URL}/api/v1/accounts?${params}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        if (res.status === 401) {
          setError('セッションが期限切れです。再度ログインしてください。');
          return;
        }
        throw new Error('取引先の取得に失敗しました');
      }

      const data: AccountsResponse = await res.json();
      setAccounts(data.data);
      setMeta(data.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : '取引先の取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, [searchName, page]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchAccounts();
  };

  const handleDelete = async (accountCode: string) => {
    if (!confirm('この取引先を削除しますか？')) return;

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/accounts/${accountCode}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error('削除に失敗しました');
      fetchAccounts();
    } catch (err) {
      alert(err instanceof Error ? err.message : '削除に失敗しました');
    }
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
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  placeholder="取引先名で検索"
                  className="form-input"
                />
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
                <th>取引先コード</th>
                <th>取引先名</th>
                <th>担当者</th>
                <th style={{ textAlign: 'center' }}>NDA</th>
                <th style={{ textAlign: 'center' }}>契約状況</th>
                <th style={{ textAlign: 'center' }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.accountCode}>
                  <td>
                    <Link href={`/accounts/${account.accountCode}`} className="text-primary">
                      {account.accountCode}
                    </Link>
                  </td>
                  <td>{account.name}</td>
                  <td>{account.accountOwner?.name ?? '-'}</td>
                  <td style={{ textAlign: 'center' }}>
                    <span className={account.ndaStatus ? 'badge badge-success' : 'badge badge-secondary'}>
                      {account.ndaStatus ? 'あり' : 'なし'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {account.contractStatus ?? '-'}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <Link href={`/accounts/${account.accountCode}`} className="btn btn-sm btn-primary" style={{ marginRight: '0.5rem', textDecoration: 'none' }}>
                      詳細
                    </Link>
                    <button onClick={() => handleDelete(account.accountCode)} className="btn btn-sm btn-danger">
                      削除
                    </button>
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
        <CreateAccountModal onClose={() => setShowCreateModal(false)} onSuccess={fetchAccounts} />
      )}
    </div>
  );
}

interface CreateAccountModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

function CreateAccountModal({ onClose, onSuccess }: CreateAccountModalProps) {
  const [accountCode, setAccountCode] = useState('');
  const [name, setName] = useState('');
  const [ndaStatus, setNdaStatus] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/accounts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          accountCode,
          name,
          ndaStatus,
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
          <h2 className="modal-title">取引先作成</h2>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">
              取引先コード <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              value={accountCode}
              onChange={(e) => setAccountCode(e.target.value)}
              required
              maxLength={20}
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label className="form-label">
              取引先名 <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={200}
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <input type="checkbox" checked={ndaStatus} onChange={(e) => setNdaStatus(e.target.checked)} />
              NDA締結済み
            </label>
          </div>
          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary">
              キャンセル
            </button>
            <button type="submit" disabled={loading} className="btn btn-primary">
              {loading ? '作成中...' : '作成'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
