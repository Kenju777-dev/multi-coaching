'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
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
  sourceOpportunity?: {
    opportunityNo: string;
    name: string;
  } | null;
  previousProject?: {
    projectNo: string;
    name: string;
  } | null;
  lineItems?: LineItem[];
  createdByUser?: {
    id: string;
    displayName: string;
  } | null;
  updatedByUser?: {
    id: string;
    displayName: string;
  } | null;
}

interface LineItem {
  projectNo: string;
  lineNumber: number;
  memberId: string;
  memberName: string | null;
  sectorId: string | null;
  classId: string | null;
  supervisorId: string | null;
  standardRate: number | null;
  contractRate: number | null;
  defaultUtilization: number | null;
  startDate: string | null;
  endDate: string | null;
  remarks: string | null;
  member?: {
    id: string;
    memberCode: string;
    name: string;
  } | null;
  sector?: {
    id: string;
    code: string;
    name: string;
  } | null;
  class?: {
    id: string;
    code: string;
    name: string;
  } | null;
  supervisor?: {
    id: string;
    memberCode: string;
    name: string;
  } | null;
}

const statusLabels: Record<string, string> = {
  in_progress: '進行中',
  completed: '完了',
  on_hold: '保留',
  cancelled: '中止',
};

const statusBadgeClass: Record<string, string> = {
  in_progress: 'badge badge-success',
  completed: 'badge badge-secondary',
  on_hold: 'badge badge-warning',
  cancelled: 'badge badge-danger',
};

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectNo = params.projectNo as string;

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showAddLineItemModal, setShowAddLineItemModal] = useState(false);

  const fetchProject = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('accessToken');
      if (!token) {
        setError('ログインが必要です');
        setLoading(false);
        return;
      }

      const res = await fetch(`${API_URL}/api/v1/projects/${projectNo}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        if (res.status === 401) {
          setError('セッションが期限切れです。再度ログインしてください。');
          return;
        }
        if (res.status === 404) {
          setError('案件が見つかりません');
          return;
        }
        throw new Error('案件の取得に失敗しました');
      }

      const data = await res.json();
      setProject(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '案件の取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, [projectNo]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  const handleDelete = async () => {
    if (!confirm('この案件を削除しますか？')) return;

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/projects/${projectNo}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error('削除に失敗しました');
      router.push('/projects');
    } catch (err) {
      alert(err instanceof Error ? err.message : '削除に失敗しました');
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

  if (loading) {
    return <div>読み込み中...</div>;
  }

  if (error) {
    return (
      <div>
        <div className="alert alert-error">{error}</div>
        <Link href="/projects" className="text-primary">
          &larr; 案件一覧に戻る
        </Link>
      </div>
    );
  }

  if (!project) {
    return (
      <div>
        <p>案件が見つかりません</p>
        <Link href="/projects" className="text-primary">
          &larr; 案件一覧に戻る
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-2">
        <Link href="/projects" className="text-primary">
          &larr; 案件一覧に戻る
        </Link>
      </div>
      <div className="page-header">
        <div>
          <span className="text-muted">{project.projectNo}</span>
        </div>
        <div className="page-actions">
          <button onClick={() => setIsEditing(true)} className="btn btn-primary">
            編集
          </button>
          <button onClick={handleDelete} className="btn btn-danger">
            削除
          </button>
        </div>
      </div>

      {/* 案件情報 */}
      <div className="card">
        <h3 className="card-title">案件情報</h3>
        <div className="detail-grid">
          <div className="detail-field">
            <div className="detail-field-label">案件番号</div>
            <div className="detail-field-value">{project.projectNo}</div>
          </div>
          <div className="detail-field">
            <div className="detail-field-label">取引先</div>
            <div className="detail-field-value">
              {project.account ? (
                <Link href={`/accounts/${project.accountCode}`} className="text-primary">
                  {project.account.name}
                </Link>
              ) : (
                project.accountCode
              )}
            </div>
          </div>
          <div className="detail-field">
            <div className="detail-field-label">プロジェクトマネージャー</div>
            <div className="detail-field-value">{project.projectManager?.name ?? '-'}</div>
          </div>
          <div className="detail-field">
            <div className="detail-field-label">セクター</div>
            <div className="detail-field-value">{project.sector?.name ?? '-'}</div>
          </div>
          <div className="detail-field">
            <div className="detail-field-label">ステータス</div>
            <div className="detail-field-value">
              <span className={statusBadgeClass[project.status] ?? 'badge'}>
                {statusLabels[project.status] ?? project.status}
              </span>
            </div>
          </div>
          <div className="detail-field">
            <div className="detail-field-label">契約形態</div>
            <div className="detail-field-value">{project.contractType ?? '-'}</div>
          </div>
          <div className="detail-field">
            <div className="detail-field-label">期間</div>
            <div className="detail-field-value">
              {formatDate(project.startDate)} - {formatDate(project.endDate)}
            </div>
          </div>
          <div className="detail-field">
            <div className="detail-field-label">契約金額</div>
            <div className="detail-field-value">{formatAmount(project.contractAmount)}</div>
          </div>
          {project.sourceOpportunity && (
            <div className="detail-field">
              <div className="detail-field-label">元商談</div>
              <div className="detail-field-value">
                <Link href={`/opportunities/${project.sourceOpportunity.opportunityNo}`} className="text-primary">
                  {project.sourceOpportunity.name}
                </Link>
              </div>
            </div>
          )}
          {project.previousProject && (
            <div className="detail-field">
              <div className="detail-field-label">前案件</div>
              <div className="detail-field-value">
                <Link href={`/projects/${project.previousProject.projectNo}`} className="text-primary">
                  {project.previousProject.name}
                </Link>
              </div>
            </div>
          )}
        </div>
        {project.description && (
          <div className="detail-field detail-field-full mt-2">
            <div className="detail-field-label">説明</div>
            <div className="detail-field-value" style={{ whiteSpace: 'pre-wrap' }}>{project.description}</div>
          </div>
        )}
        <div className="detail-grid mt-2 text-muted" style={{ fontSize: '0.875rem' }}>
          <div>
            <span>作成: {formatDate(project.createdAt)} by {project.createdByUser?.displayName ?? '-'}</span>
          </div>
          <div>
            <span>更新: {formatDate(project.updatedAt)} by {project.updatedByUser?.displayName ?? '-'}</span>
          </div>
        </div>
      </div>

      {/* アサイン */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">アサイン</h3>
          <button
            onClick={() => setShowAddLineItemModal(true)}
            className="btn btn-success btn-sm"
          >
            アサイン追加
          </button>
        </div>
        {project.lineItems && project.lineItems.length > 0 ? (
          <table className="data-table">
            <thead>
              <tr>
                <th className="text-center">行</th>
                <th>メンバー</th>
                <th>クラス</th>
                <th className="text-right">標準単価</th>
                <th className="text-right">契約単価</th>
                <th className="text-center">稼働率</th>
                <th className="text-center">期間</th>
              </tr>
            </thead>
            <tbody>
              {project.lineItems.map((lineItem) => (
                <tr key={lineItem.lineNumber}>
                  <td className="text-center">
                    {lineItem.lineNumber}
                  </td>
                  <td>
                    {lineItem.memberName ?? lineItem.member?.name ?? '-'}
                  </td>
                  <td>
                    {lineItem.class?.name ?? '-'}
                  </td>
                  <td className="text-right">
                    {formatAmount(lineItem.standardRate)}
                  </td>
                  <td className="text-right">
                    {formatAmount(lineItem.contractRate)}
                  </td>
                  <td className="text-center">
                    {lineItem.defaultUtilization != null ? `${lineItem.defaultUtilization}%` : '-'}
                  </td>
                  <td className="text-center">
                    {formatDate(lineItem.startDate)} - {formatDate(lineItem.endDate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-muted">アサインがありません</p>
        )}
      </div>

      {isEditing && (
        <EditProjectModal
          project={project}
          onClose={() => setIsEditing(false)}
          onSuccess={() => {
            setIsEditing(false);
            fetchProject();
          }}
        />
      )}

      {showAddLineItemModal && (
        <AddLineItemModal
          projectNo={project.projectNo}
          existingLineNumbers={project.lineItems?.map(l => l.lineNumber) ?? []}
          onClose={() => setShowAddLineItemModal(false)}
          onSuccess={() => {
            setShowAddLineItemModal(false);
            fetchProject();
          }}
        />
      )}
    </div>
  );
}

interface EditProjectModalProps {
  project: Project;
  onClose: () => void;
  onSuccess: () => void;
}

function EditProjectModal({ project, onClose, onSuccess }: EditProjectModalProps) {
  const [name, setName] = useState(project.name);
  const [status, setStatus] = useState(project.status);
  const [startDate, setStartDate] = useState(project.startDate?.split('T')[0] ?? '');
  const [endDate, setEndDate] = useState(project.endDate?.split('T')[0] ?? '');
  const [contractAmount, setContractAmount] = useState(project.contractAmount?.toString() ?? '');
  const [description, setDescription] = useState(project.description ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/projects/${project.projectNo}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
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
        throw new Error(data.error?.message ?? '更新に失敗しました');
      }

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : '更新に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h2 className="modal-title">案件編集</h2>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">
              案件名 <span className="text-danger">*</span>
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
            <label className="form-label">ステータス</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="form-select"
            >
              <option value="in_progress">進行中</option>
              <option value="completed">完了</option>
              <option value="on_hold">保留</option>
              <option value="cancelled">中止</option>
            </select>
          </div>
          <div className="flex gap-2">
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">開始日</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="form-input"
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">終了日</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="form-input"
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">契約金額</label>
            <input
              type="number"
              value={contractAmount}
              onChange={(e) => setContractAmount(e.target.value)}
              min={0}
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label className="form-label">説明</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="form-textarea"
            />
          </div>
          <div className="modal-footer">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary"
            >
              {loading ? '保存中...' : '保存'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AddLineItemModalProps {
  projectNo: string;
  existingLineNumbers: number[];
  onClose: () => void;
  onSuccess: () => void;
}

function AddLineItemModal({ projectNo, existingLineNumbers, onClose, onSuccess }: AddLineItemModalProps) {
  const nextLineNumber = existingLineNumbers.length > 0 ? Math.max(...existingLineNumbers) + 1 : 1;

  const [lineNumber, setLineNumber] = useState(nextLineNumber.toString());
  const [memberId, setMemberId] = useState('');
  const [memberName, setMemberName] = useState('');
  const [standardRate, setStandardRate] = useState('');
  const [contractRate, setContractRate] = useState('');
  const [defaultUtilization, setDefaultUtilization] = useState('100');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/projects/${projectNo}/line-items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          lineNumber: Number(lineNumber),
          memberId,
          memberName: memberName || null,
          standardRate: standardRate ? Number(standardRate) : null,
          contractRate: contractRate ? Number(contractRate) : null,
          defaultUtilization: defaultUtilization ? Number(defaultUtilization) : null,
          startDate: startDate || null,
          endDate: endDate || null,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message ?? '追加に失敗しました');
      }

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : '追加に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h2 className="modal-title">アサイン追加</h2>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">
              行番号 <span className="text-danger">*</span>
            </label>
            <input
              type="number"
              value={lineNumber}
              onChange={(e) => setLineNumber(e.target.value)}
              required
              min={1}
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label className="form-label">
              メンバーID (UUID) <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              required
              placeholder="00000000-0000-0000-0000-000000000000"
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label className="form-label">メンバー名</label>
            <input
              type="text"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              maxLength={100}
              className="form-input"
            />
          </div>
          <div className="flex gap-2">
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">標準単価</label>
              <input
                type="number"
                value={standardRate}
                onChange={(e) => setStandardRate(e.target.value)}
                min={0}
                className="form-input"
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">契約単価</label>
              <input
                type="number"
                value={contractRate}
                onChange={(e) => setContractRate(e.target.value)}
                min={0}
                className="form-input"
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">稼働率 (%)</label>
            <input
              type="number"
              value={defaultUtilization}
              onChange={(e) => setDefaultUtilization(e.target.value)}
              min={0}
              max={100}
              className="form-input"
            />
          </div>
          <div className="flex gap-2">
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">開始日</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="form-input"
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">終了日</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="form-input"
              />
            </div>
          </div>
          <div className="modal-footer">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary"
            >
              {loading ? '追加中...' : '追加'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
