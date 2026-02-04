'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

interface Sector {
  id: string;
  code: string;
  name: string;
  shortName: string | null;
}

interface ClassInfo {
  id: string;
  code: string;
  name: string;
  level: number;
}

interface Member {
  id: string;
  memberCode: string;
  name: string;
  email: string | null;
  sectorId: string | null;
  classId: string | null;
  employmentType: string;
  employmentStatus: string;
  standardRate: number | null;
  bpCost: number | null;
  joinDate: string | null;
  leaveDate: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  sector?: Sector | null;
  class?: ClassInfo | null;
  user?: {
    id: string;
    displayName: string;
    email: string;
  } | null;
}

interface MembersResponse {
  data: Member[];
  meta: {
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

const employmentTypeLabels: Record<string, string> = {
  employee: '正社員',
  contract: '契約社員',
  bp: 'BP',
  other: 'その他',
};

const employmentStatusLabels: Record<string, string> = {
  active: '在籍',
  leave_of_absence: '休職',
  retired: '退職',
};

export default function MembersPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [meta, setMeta] = useState<MembersResponse['meta'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchName, setSearchName] = useState('');
  const [searchEmploymentType, setSearchEmploymentType] = useState('');
  const [page, setPage] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [classes, setClasses] = useState<ClassInfo[]>([]);

  const fetchMembers = useCallback(async () => {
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
      if (searchEmploymentType) params.set('employmentType', searchEmploymentType);
      params.set('page', String(page));
      params.set('pageSize', '20');

      const res = await fetch(`${API_URL}/api/v1/members?${params}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        if (res.status === 401) {
          setError('セッションが期限切れです。再度ログインしてください。');
          return;
        }
        throw new Error('メンバーの取得に失敗しました');
      }

      const data: MembersResponse = await res.json();
      setMembers(data.data);
      setMeta(data.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'メンバーの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, [searchName, searchEmploymentType, page]);

  const fetchMasterData = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      if (!token) return;

      const [sectorsRes, classesRes] = await Promise.all([
        fetch(`${API_URL}/api/v1/masters/sectors`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_URL}/api/v1/masters/classes`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (sectorsRes.ok) {
        const data = await sectorsRes.json();
        setSectors(data.data || []);
      }
      if (classesRes.ok) {
        const data = await classesRes.json();
        setClasses(data.data || []);
      }
    } catch (err) {
      console.error('Master data fetch error:', err);
    }
  }, []);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  useEffect(() => {
    fetchMasterData();
  }, [fetchMasterData]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchMembers();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('このメンバーを削除しますか？')) return;

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/members/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error('削除に失敗しました');
      fetchMembers();
    } catch (err) {
      alert(err instanceof Error ? err.message : '削除に失敗しました');
    }
  };

  const formatCurrency = (value: number | null): string => {
    if (value === null) return '-';
    return new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' }).format(value);
  };

  return (
    <div>
      <div className="page-header">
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
                <input
                  type="text"
                  className="form-input"
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  placeholder="名前で検索"
                />
              </div>
              <div className="form-group">
                <select
                  className="form-select"
                  value={searchEmploymentType}
                  onChange={(e) => setSearchEmploymentType(e.target.value)}
                >
                  <option value="">雇用形態（全て）</option>
                  <option value="employee">正社員</option>
                  <option value="contract">契約社員</option>
                  <option value="bp">BP</option>
                  <option value="other">その他</option>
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
        <p className="text-muted">読み込み中...</p>
      ) : error ? (
        <div className="alert alert-error">{error}</div>
      ) : (
        <>
          <table className="data-table">
            <thead>
              <tr>
                <th>メンバーコード</th>
                <th>名前</th>
                <th>セクター</th>
                <th>クラス</th>
                <th className="text-center">雇用形態</th>
                <th className="text-center">ステータス</th>
                <th className="text-right">標準単価</th>
                <th className="text-center">操作</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id}>
                  <td>
                    <Link href={`/members/${member.id}`} className="text-primary">
                      {member.memberCode}
                    </Link>
                  </td>
                  <td>{member.name}</td>
                  <td>
                    {member.sector?.shortName ?? member.sector?.name ?? '-'}
                  </td>
                  <td>{member.class?.name ?? '-'}</td>
                  <td className="text-center">
                    {employmentTypeLabels[member.employmentType] ?? member.employmentType}
                  </td>
                  <td className="text-center">
                    <span
                      className={`badge ${member.employmentStatus === 'active' ? 'badge-success' : 'badge-danger'}`}
                    >
                      {employmentStatusLabels[member.employmentStatus] ?? member.employmentStatus}
                    </span>
                  </td>
                  <td className="text-right">
                    {member.employmentType === 'bp' ? formatCurrency(member.bpCost) : formatCurrency(member.standardRate)}
                  </td>
                  <td className="text-center">
                    <Link
                      href={`/members/${member.id}`}
                      className="text-primary"
                    >
                      詳細
                    </Link>
                    {' '}
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => handleDelete(member.id)}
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
              <span className="text-muted">
                全{meta.totalCount}件中 {(meta.page - 1) * meta.pageSize + 1}-
                {Math.min(meta.page * meta.pageSize, meta.totalCount)}件を表示
              </span>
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
            </div>
          )}
        </>
      )}

      {showCreateModal && (
        <CreateMemberModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={fetchMembers}
          sectors={sectors}
          classes={classes}
        />
      )}
    </div>
  );
}

interface CreateMemberModalProps {
  onClose: () => void;
  onSuccess: () => void;
  sectors: Sector[];
  classes: ClassInfo[];
}

function CreateMemberModal({ onClose, onSuccess, sectors, classes }: CreateMemberModalProps) {
  const [memberCode, setMemberCode] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [sectorId, setSectorId] = useState('');
  const [classId, setClassId] = useState('');
  const [employmentType, setEmploymentType] = useState('employee');
  const [standardRate, setStandardRate] = useState('');
  const [bpCost, setBpCost] = useState('');
  const [joinDate, setJoinDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('accessToken');
      const body: any = {
        memberCode,
        name,
        employmentType,
      };

      if (email) body.email = email;
      if (sectorId) body.sectorId = sectorId;
      if (classId) body.classId = classId;
      if (standardRate) body.standardRate = Number(standardRate);
      if (bpCost) body.bpCost = Number(bpCost);
      if (joinDate) body.joinDate = joinDate;

      const res = await fetch(`${API_URL}/api/v1/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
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
          <h2 className="modal-title">メンバー作成</h2>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">
              メンバーコード <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              className="form-input"
              value={memberCode}
              onChange={(e) => setMemberCode(e.target.value)}
              required
              maxLength={20}
            />
          </div>
          <div className="form-group">
            <label className="form-label">
              名前 <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={100}
            />
          </div>
          <div className="form-group">
            <label className="form-label">メールアドレス</label>
            <input
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={200}
            />
          </div>
          <div className="form-group">
            <label className="form-label">
              雇用形態 <span className="text-danger">*</span>
            </label>
            <select
              className="form-select"
              value={employmentType}
              onChange={(e) => setEmploymentType(e.target.value)}
              required
            >
              <option value="employee">正社員</option>
              <option value="contract">契約社員</option>
              <option value="bp">BP</option>
              <option value="other">その他</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">セクター</label>
            <select
              className="form-select"
              value={sectorId}
              onChange={(e) => setSectorId(e.target.value)}
            >
              <option value="">選択してください</option>
              {sectors.map((sector) => (
                <option key={sector.id} value={sector.id}>
                  {sector.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">クラス</label>
            <select
              className="form-select"
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
            >
              <option value="">選択してください</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>
          {employmentType !== 'bp' ? (
            <div className="form-group">
              <label className="form-label">標準単価</label>
              <input
                type="number"
                className="form-input"
                value={standardRate}
                onChange={(e) => setStandardRate(e.target.value)}
                min={0}
              />
            </div>
          ) : (
            <div className="form-group">
              <label className="form-label">BP単価</label>
              <input
                type="number"
                className="form-input"
                value={bpCost}
                onChange={(e) => setBpCost(e.target.value)}
                min={0}
              />
            </div>
          )}
          <div className="form-group">
            <label className="form-label">入社日</label>
            <input
              type="date"
              className="form-input"
              value={joinDate}
              onChange={(e) => setJoinDate(e.target.value)}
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
              {loading ? '作成中...' : '作成'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
