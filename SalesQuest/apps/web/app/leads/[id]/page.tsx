'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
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
  lostReason: string | null;
  convertedOpportunityNo: string | null;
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
  convertedOpportunity?: {
    opportunityNo: string;
    name: string;
  } | null;
  createdByUser?: {
    id: string;
    displayName: string;
  };
  updatedByUser?: {
    id: string;
    displayName: string;
  };
}

const STATUS_BADGE_CLASS: Record<string, { label: string; className: string }> = {
  new: { label: '新規', className: 'badge badge-info' },
  contacted: { label: 'コンタクト済', className: 'badge badge-primary' },
  qualified: { label: '有望', className: 'badge badge-success' },
  converted: { label: '転換済', className: 'badge badge-secondary' },
  lost: { label: '失注', className: 'badge badge-danger' },
};

export default function LeadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState<Partial<Lead>>({});
  const [showConvertModal, setShowConvertModal] = useState(false);

  const fetchLead = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      if (!token) {
        setError('ログインが必要です');
        return;
      }

      const res = await fetch(`${API_URL}/api/v1/leads/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        if (res.status === 404) {
          setError('リードが見つかりません');
          return;
        }
        throw new Error('リードの取得に失敗しました');
      }

      const data = await res.json();
      setLead(data.data);
      setEditData(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'リードの取得に失敗しました');
    }
  }, [id]);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await fetchLead();
      setLoading(false);
    };
    loadData();
  }, [fetchLead]);

  const handleSave = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/leads/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: editData.title,
          leadSource: editData.leadSource,
          status: editData.status,
          expectedAmount: editData.expectedAmount,
          expectedStartDate: editData.expectedStartDate,
          description: editData.description,
          lostReason: editData.lostReason,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message ?? '更新に失敗しました');
      }

      await fetchLead();
      setIsEditing(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : '更新に失敗しました');
    }
  };

  const handleDelete = async () => {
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
      router.push('/leads');
    } catch (err) {
      alert(err instanceof Error ? err.message : '削除に失敗しました');
    }
  };

  if (loading) {
    return (
      <div>
        <p>読み込み中...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <div className="alert alert-error">{error}</div>
        <Link href="/leads" className="text-primary">リード一覧に戻る</Link>
      </div>
    );
  }

  if (!lead) return null;

  const isConverted = lead.status === 'converted';
  const statusInfo = STATUS_BADGE_CLASS[lead.status];

  return (
    <div>
      <div className="mb-2">
        <Link href="/leads" className="text-primary">
          &larr; リード一覧に戻る
        </Link>
      </div>

      <div className="detail-header flex-between">
        <div>
          <h1 className="detail-title">{lead.title}</h1>
          <span className={statusInfo?.className ?? 'badge badge-secondary'}>
            {statusInfo?.label ?? lead.status}
          </span>
        </div>
        <div className="page-actions">
          {!isConverted && !isEditing && (
            <>
              <button
                onClick={() => setShowConvertModal(true)}
                className="btn btn-success"
              >
                商談に転換
              </button>
              <button
                onClick={() => setIsEditing(true)}
                className="btn btn-primary"
              >
                編集
              </button>
              <button
                onClick={handleDelete}
                className="btn btn-danger"
              >
                削除
              </button>
            </>
          )}
        </div>
      </div>

      {isConverted && lead.convertedOpportunity && (
        <div className="alert alert-success">
          <strong>転換済み:</strong>{' '}
          <Link href={`/opportunities/${lead.convertedOpportunity.opportunityNo}`} className="text-primary">
            {lead.convertedOpportunity.name} ({lead.convertedOpportunity.opportunityNo})
          </Link>
        </div>
      )}

      <div className="card">
        {isEditing ? (
          <EditForm
            editData={editData}
            setEditData={setEditData}
            onSave={handleSave}
            onCancel={() => {
              setIsEditing(false);
              setEditData(lead);
            }}
          />
        ) : (
          <LeadInfo lead={lead} />
        )}
      </div>

      {showConvertModal && (
        <ConvertLeadModal
          lead={lead}
          onClose={() => setShowConvertModal(false)}
          onSuccess={() => {
            setShowConvertModal(false);
            fetchLead();
          }}
        />
      )}
    </div>
  );
}

function LeadInfo({ lead }: { lead: Lead }) {
  const formatAmount = (amount: number | null) => {
    if (amount === null) return '-';
    return `${amount.toLocaleString()}円`;
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('ja-JP');
  };

  return (
    <div className="detail-grid">
      <div className="detail-field">
        <div className="detail-field-label">リードコード</div>
        <div className="detail-field-value">{lead.leadCode}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">タイトル</div>
        <div className="detail-field-value">{lead.title}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">取引先</div>
        <div className="detail-field-value">
          {lead.account ? (
            <Link href={`/accounts/${lead.account.accountCode}`} className="text-primary">
              {lead.account.name}
            </Link>
          ) : (
            '-'
          )}
        </div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">担当者</div>
        <div className="detail-field-value">{lead.leadOwner?.name ?? '-'}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">リードソース</div>
        <div className="detail-field-value">{lead.leadSource ?? '-'}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">予想金額</div>
        <div className="detail-field-value">{formatAmount(lead.expectedAmount)}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">開始予定日</div>
        <div className="detail-field-value">{formatDate(lead.expectedStartDate)}</div>
      </div>
      {lead.status === 'lost' && (
        <div className="detail-field">
          <div className="detail-field-label">失注理由</div>
          <div className="detail-field-value">{lead.lostReason ?? '-'}</div>
        </div>
      )}
      <div className="detail-field" style={{ gridColumn: '1 / -1' }}>
        <div className="detail-field-label">説明</div>
        <div className="detail-field-value" style={{ whiteSpace: 'pre-wrap' }}>{lead.description ?? '-'}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">作成日時</div>
        <div className="detail-field-value">{new Date(lead.createdAt).toLocaleString('ja-JP')}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">更新日時</div>
        <div className="detail-field-value">{new Date(lead.updatedAt).toLocaleString('ja-JP')}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">作成者</div>
        <div className="detail-field-value">{lead.createdByUser?.displayName ?? '-'}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">更新者</div>
        <div className="detail-field-value">{lead.updatedByUser?.displayName ?? '-'}</div>
      </div>
    </div>
  );
}

function EditForm({
  editData,
  setEditData,
  onSave,
  onCancel,
}: {
  editData: Partial<Lead>;
  setEditData: (data: Partial<Lead>) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
    >
      <div className="detail-grid">
        <div className="form-group">
          <label className="form-label">タイトル</label>
          <input
            type="text"
            value={editData.title ?? ''}
            onChange={(e) => setEditData({ ...editData, title: e.target.value })}
            className="form-input"
            required
            maxLength={200}
          />
        </div>
        <div className="form-group">
          <label className="form-label">ステータス</label>
          <select
            value={editData.status ?? 'new'}
            onChange={(e) => setEditData({ ...editData, status: e.target.value })}
            className="form-select"
          >
            <option value="new">新規</option>
            <option value="contacted">コンタクト済</option>
            <option value="qualified">有望</option>
            <option value="lost">失注</option>
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">リードソース</label>
          <input
            type="text"
            value={editData.leadSource ?? ''}
            onChange={(e) => setEditData({ ...editData, leadSource: e.target.value })}
            className="form-input"
            maxLength={50}
          />
        </div>
        <div className="form-group">
          <label className="form-label">予想金額</label>
          <input
            type="number"
            value={editData.expectedAmount ?? ''}
            onChange={(e) => setEditData({ ...editData, expectedAmount: e.target.value ? Number(e.target.value) : null })}
            className="form-input"
            min={0}
          />
        </div>
        <div className="form-group">
          <label className="form-label">開始予定日</label>
          <input
            type="date"
            value={editData.expectedStartDate?.split('T')[0] ?? ''}
            onChange={(e) => setEditData({ ...editData, expectedStartDate: e.target.value || null })}
            className="form-input"
          />
        </div>
        {editData.status === 'lost' && (
          <div className="form-group">
            <label className="form-label">失注理由</label>
            <input
              type="text"
              value={editData.lostReason ?? ''}
              onChange={(e) => setEditData({ ...editData, lostReason: e.target.value })}
              className="form-input"
              maxLength={200}
            />
          </div>
        )}
        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
          <label className="form-label">説明</label>
          <textarea
            value={editData.description ?? ''}
            onChange={(e) => setEditData({ ...editData, description: e.target.value })}
            className="form-textarea"
          />
        </div>
      </div>
      <div className="modal-footer">
        <button
          type="button"
          onClick={onCancel}
          className="btn btn-secondary"
        >
          キャンセル
        </button>
        <button
          type="submit"
          className="btn btn-primary"
        >
          保存
        </button>
      </div>
    </form>
  );
}

interface ConvertLeadModalProps {
  lead: Lead;
  onClose: () => void;
  onSuccess: () => void;
}

function ConvertLeadModal({ lead, onClose, onSuccess }: ConvertLeadModalProps) {
  const [opportunityNo, setOpportunityNo] = useState('');
  const [opportunityName, setOpportunityName] = useState(lead.title);
  const [expectedAmount, setExpectedAmount] = useState(lead.expectedAmount?.toString() ?? '');
  const [expectedCloseDate, setExpectedCloseDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/leads/${lead.id}/convert`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          opportunityNo,
          opportunityName,
          phaseCode: 1,
          expectedAmount: expectedAmount ? Number(expectedAmount) : null,
          expectedCloseDate: expectedCloseDate || null,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message ?? '転換に失敗しました');
      }

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : '転換に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h2 className="modal-title">商談に転換</h2>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">
              商談番号 <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              value={opportunityNo}
              onChange={(e) => setOpportunityNo(e.target.value)}
              required
              maxLength={20}
              placeholder="例: OPP-001"
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label className="form-label">
              商談名 <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              value={opportunityName}
              onChange={(e) => setOpportunityName(e.target.value)}
              required
              maxLength={200}
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label className="form-label">予想金額</label>
            <input
              type="number"
              value={expectedAmount}
              onChange={(e) => setExpectedAmount(e.target.value)}
              min={0}
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label className="form-label">クローズ予定日</label>
            <input
              type="date"
              value={expectedCloseDate}
              onChange={(e) => setExpectedCloseDate(e.target.value)}
              className="form-input"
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
              className="btn btn-success"
            >
              {loading ? '転換中...' : '商談に転換'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
