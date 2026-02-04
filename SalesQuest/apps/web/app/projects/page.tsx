'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

interface Project {
  projectNo: string;
  accountCode: string;
  name: string;
  sectorId: string | null;
  projectManagerId: string | null;
  status: string;
  startDate: string | null;
  endDate: string | null;
  contractType: string | null;
  contractAmount: number | null;
  description: string | null;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  account?: {
    accountCode: string;
    name: string;
  } | null;
  sector?: {
    id: string;
    code: string;
    name: string;
  } | null;
  projectManager?: {
    id: string;
    memberCode: string;
    name: string;
  } | null;
}

interface ProjectsResponse {
  data: Project[];
  meta: {
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

const statusLabels: Record<string, string> = {
  in_progress: '進行中',
  completed: '完了',
  on_hold: '保留',
  cancelled: 'キャンセル',
};

const statusBadgeClass: Record<string, string> = {
  in_progress: 'badge badge-success',
  completed: 'badge badge-secondary',
  on_hold: 'badge badge-warning',
  cancelled: 'badge badge-danger',
};

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [meta, setMeta] = useState<ProjectsResponse['meta'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchName, setSearchName] = useState('');
  const [searchStatus, setSearchStatus] = useState('');
  const [page, setPage] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('accessToken');
      if (!token) {
        setError('ログインしてください。');
        setLoading(false);
        return;
      }

      const params = new URLSearchParams();
      if (searchName) params.set('name', searchName);
      if (searchStatus) params.set('status', searchStatus);
      params.set('page', String(page));
      params.set('pageSize', '20');

      const res = await fetch(`${API_URL}/api/v1/projects?${params}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        if (res.status === 401) {
          setError('セッションが切れました。再度ログインしてください。');
          return;
        }
        throw new Error('案件の取得に失敗しました。');
      }

      const data: ProjectsResponse = await res.json();
      setProjects(data.data);
      setMeta(data.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : '案件の取得に失敗しました。');
    } finally {
      setLoading(false);
    }
  }, [searchName, searchStatus, page]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchProjects();
  };

  const handleDelete = async (projectNo: string) => {
    if (!confirm('この案件を削除してもよろしいですか？')) return;

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/projects/${projectNo}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error('案件の削除に失敗しました。');
      fetchProjects();
    } catch (err) {
      alert(err instanceof Error ? err.message : '案件の削除に失敗しました。');
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('ja-JP');
  };

  const formatAmount = (amount: number | null) => {
    if (amount === null) return '-';
    return amount.toLocaleString('ja-JP');
  };

  return (
    <div>
      <div className="page-header">
        <h2>案件一覧</h2>
        <div className="page-actions">
          <button
            className="btn btn-primary"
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
                <label className="form-label">案件名</label>
                <input
                  type="text"
                  className="form-input"
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  placeholder="案件名で検索"
                />
              </div>
              <div className="form-group">
                <label className="form-label">ステータス</label>
                <select
                  className="form-select"
                  value={searchStatus}
                  onChange={(e) => setSearchStatus(e.target.value)}
                >
                  <option value="">すべて</option>
                  <option value="in_progress">進行中</option>
                  <option value="completed">完了</option>
                  <option value="on_hold">保留</option>
                  <option value="cancelled">キャンセル</option>
                </select>
              </div>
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
      ) : (
        <>
          <table className="data-table">
            <thead>
              <tr>
                <th>案件No</th>
                <th>案件名</th>
                <th>取引先</th>
                <th>担当者</th>
                <th className="text-center">ステータス</th>
                <th className="text-center">期間</th>
                <th className="text-right">契約金額</th>
                <th className="text-center">操作</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((project) => (
                <tr key={project.projectNo}>
                  <td>
                    <Link href={`/projects/${project.projectNo}`} className="text-primary">
                      {project.projectNo}
                    </Link>
                  </td>
                  <td>{project.name}</td>
                  <td>{project.account?.name ?? '-'}</td>
                  <td>{project.projectManager?.name ?? '-'}</td>
                  <td className="text-center">
                    <span className={statusBadgeClass[project.status] ?? 'badge badge-secondary'}>
                      {statusLabels[project.status] ?? project.status}
                    </span>
                  </td>
                  <td className="text-center">
                    {formatDate(project.startDate)} - {formatDate(project.endDate)}
                  </td>
                  <td className="text-right">
                    {formatAmount(project.contractAmount)}
                  </td>
                  <td className="text-center">
                    <Link
                      href={`/projects/${project.projectNo}`}
                      className="btn btn-sm btn-primary"
                    >
                      詳細
                    </Link>{' '}
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => handleDelete(project.projectNo)}
                    >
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
              <span className="text-muted">
                {(meta.page - 1) * meta.pageSize + 1}-
                {Math.min(meta.page * meta.pageSize, meta.totalCount)} / {meta.totalCount}件
              </span>
              <span className="current-page">
                {meta.page} / {meta.totalPages}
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
      )}

      {showCreateModal && (
        <CreateProjectModal onClose={() => setShowCreateModal(false)} onSuccess={fetchProjects} />
      )}
    </div>
  );
}

interface CreateProjectModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

function CreateProjectModal({ onClose, onSuccess }: CreateProjectModalProps) {
  const [projectNo, setProjectNo] = useState('');
  const [accountCode, setAccountCode] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState('in_progress');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [contractAmount, setContractAmount] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/projects`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          projectNo,
          accountCode,
          name,
          status,
          startDate: startDate || null,
          endDate: endDate || null,
          contractAmount: contractAmount ? Number(contractAmount) : null,
          description: description || null,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message ?? '案件の作成に失敗しました。');
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '案件の作成に失敗しました。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h2 className="modal-title">案件作成</h2>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">
              案件No <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              className="form-input"
              value={projectNo}
              onChange={(e) => setProjectNo(e.target.value)}
              required
              maxLength={20}
            />
          </div>
          <div className="form-group">
            <label className="form-label">
              取引先コード <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              className="form-input"
              value={accountCode}
              onChange={(e) => setAccountCode(e.target.value)}
              required
              maxLength={20}
            />
          </div>
          <div className="form-group">
            <label className="form-label">
              案件名 <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={200}
            />
          </div>
          <div className="form-group">
            <label className="form-label">ステータス</label>
            <select
              className="form-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="in_progress">進行中</option>
              <option value="completed">完了</option>
              <option value="on_hold">保留</option>
              <option value="cancelled">キャンセル</option>
            </select>
          </div>
          <div className="flex gap-2">
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">開始日</label>
              <input
                type="date"
                className="form-input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">終了日</label>
              <input
                type="date"
                className="form-input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">契約金額</label>
            <input
              type="number"
              className="form-input"
              value={contractAmount}
              onChange={(e) => setContractAmount(e.target.value)}
              min={0}
            />
          </div>
          <div className="form-group">
            <label className="form-label">備考</label>
            <textarea
              className="form-textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              キャンセル
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? '作成中...' : '作成'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
