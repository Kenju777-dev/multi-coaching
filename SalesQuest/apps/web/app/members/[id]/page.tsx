'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';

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

interface ProjectAssignment {
  projectNo: string;
  lineNumber: number;
  memberName: string | null;
  standardRate: number | null;
  contractRate: number | null;
  startDate: string | null;
  endDate: string | null;
  project: {
    projectNo: string;
    name: string;
    status: string;
    startDate: string | null;
    endDate: string | null;
    account: {
      accountCode: string;
      name: string;
    };
  };
  sector: Sector | null;
  class: ClassInfo | null;
  monthlyItems: Array<{
    workingMonth: string;
    utilizationRate: number | null;
    revenue: number | null;
  }>;
}

interface OpportunityAssignment {
  opportunityNo: string;
  lineNumber: number;
  memberName: string | null;
  targetPrice: number | null;
  startDate: string | null;
  endDate: string | null;
  opportunity: {
    opportunityNo: string;
    name: string;
    phaseCode: number;
    expectedCloseDate: string | null;
    isClosed: boolean;
    account: {
      accountCode: string;
      name: string;
    };
  };
  sector: Sector | null;
  class: ClassInfo | null;
}

interface AssignmentsResponse {
  data: {
    memberId: string;
    memberCode: string;
    memberName: string;
    projects: ProjectAssignment[];
    opportunities: OpportunityAssignment[];
    summary: {
      totalProjects: number;
      totalOpportunities: number;
      activeProjects: number;
      openOpportunities: number;
    };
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

const projectStatusLabels: Record<string, string> = {
  in_progress: '進行中',
  completed: '完了',
  cancelled: '中止',
};

const getEmploymentStatusBadge = (status: string): string => {
  switch (status) {
    case 'active': return 'badge badge-success';
    case 'leave_of_absence': return 'badge badge-warning';
    case 'retired': return 'badge badge-danger';
    default: return 'badge badge-secondary';
  }
};

const getProjectStatusBadge = (status: string): string => {
  switch (status) {
    case 'in_progress': return 'badge badge-success';
    case 'completed': return 'badge badge-secondary';
    default: return 'badge badge-secondary';
  }
};

export default function MemberDetailPage() {
  const params = useParams();
  const router = useRouter();
  const memberId = params.id as string;

  const [member, setMember] = useState<Member | null>(null);
  const [assignments, setAssignments] = useState<AssignmentsResponse['data'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [activeTab, setActiveTab] = useState<'info' | 'projects' | 'opportunities'>('info');

  const fetchMember = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('accessToken');
      if (!token) {
        setError('ログインが必要です');
        setLoading(false);
        return;
      }

      const res = await fetch(`${API_URL}/api/v1/members/${memberId}`, {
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
          setError('メンバーが見つかりません');
          return;
        }
        throw new Error('メンバーの取得に失敗しました');
      }

      const data = await res.json();
      setMember(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'メンバーの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, [memberId]);

  const fetchAssignments = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      if (!token) return;

      const res = await fetch(`${API_URL}/api/v1/members/${memberId}/assignments`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.ok) {
        const data: AssignmentsResponse = await res.json();
        setAssignments(data.data);
      }
    } catch (err) {
      console.error('Fetch assignments error:', err);
    }
  }, [memberId]);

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
    fetchMember();
    fetchAssignments();
  }, [fetchMember, fetchAssignments]);

  useEffect(() => {
    fetchMasterData();
  }, [fetchMasterData]);

  const handleDelete = async () => {
    if (!confirm('このメンバーを削除しますか？')) return;

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/members/${memberId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error('削除に失敗しました');
      router.push('/members');
    } catch (err) {
      alert(err instanceof Error ? err.message : '削除に失敗しました');
    }
  };

  const formatCurrency = (value: number | null): string => {
    if (value === null) return '-';
    return new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' }).format(value);
  };

  const formatDate = (dateStr: string | null): string => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('ja-JP');
  };

  if (loading) {
    return <div>読み込み中...</div>;
  }

  if (error) {
    return (
      <div>
        <div className="alert alert-error">{error}</div>
        <Link href="/members" className="text-primary">
          メンバー一覧に戻る
        </Link>
      </div>
    );
  }

  if (!member) {
    return (
      <div>
        <p>メンバーが見つかりません</p>
        <Link href="/members" className="text-primary">
          メンバー一覧に戻る
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: '1rem' }}>
        <Link href="/members" className="text-primary">
          &larr; メンバー一覧に戻る
        </Link>
      </div>

      <div className="page-header">
        <h2>{member.name}</h2>
        <div className="page-actions">
          <button
            onClick={() => setShowEditModal(true)}
            className="btn btn-success"
          >
            編集
          </button>
          <button
            onClick={handleDelete}
            className="btn btn-danger"
          >
            削除
          </button>
        </div>
      </div>

      {/* タブ */}
      <div className="tabs">
        {[
          { key: 'info', label: '基本情報' },
          { key: 'projects', label: `案件 (${assignments?.summary.totalProjects ?? 0})` },
          { key: 'opportunities', label: `商談 (${assignments?.summary.totalOpportunities ?? 0})` },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`tab-item ${activeTab === tab.key ? 'active' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 基本情報タブ */}
      {activeTab === 'info' && (
        <div className="detail-grid">
          <div className="card">
            <h3 className="card-title">基本情報</h3>
            <div className="detail-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="detail-field" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="detail-field-label">メンバーコード</span>
                <span>{member.memberCode}</span>
              </div>
              <div className="detail-field" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="detail-field-label">名前</span>
                <span>{member.name}</span>
              </div>
              <div className="detail-field" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="detail-field-label">メールアドレス</span>
                <span>{member.email ?? '-'}</span>
              </div>
              <div className="detail-field" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="detail-field-label">紐付けユーザー</span>
                <span>{member.user?.displayName ?? '-'}</span>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="card-title">所属・クラス</h3>
            <div className="detail-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="detail-field" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="detail-field-label">セクター</span>
                <span>{member.sector?.name ?? '-'}</span>
              </div>
              <div className="detail-field" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="detail-field-label">クラス</span>
                <span>{member.class?.name ?? '-'}</span>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="card-title">雇用情報</h3>
            <div className="detail-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="detail-field" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="detail-field-label">雇用形態</span>
                <span>{employmentTypeLabels[member.employmentType] ?? member.employmentType}</span>
              </div>
              <div className="detail-field" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="detail-field-label">ステータス</span>
                <span className={getEmploymentStatusBadge(member.employmentStatus)}>
                  {employmentStatusLabels[member.employmentStatus] ?? member.employmentStatus}
                </span>
              </div>
              <div className="detail-field" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="detail-field-label">入社日</span>
                <span>{formatDate(member.joinDate)}</span>
              </div>
              <div className="detail-field" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="detail-field-label">退職日</span>
                <span>{formatDate(member.leaveDate)}</span>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="card-title">単価情報</h3>
            <div className="detail-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="detail-field" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="detail-field-label">標準単価</span>
                <span>{formatCurrency(member.standardRate)}</span>
              </div>
              <div className="detail-field" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="detail-field-label">BP単価</span>
                <span>{formatCurrency(member.bpCost)}</span>
              </div>
            </div>
          </div>

          {/* アサイン状況サマリー */}
          {assignments && (
            <div className="card" style={{ gridColumn: 'span 2' }}>
              <h3 className="card-title">アサイン状況サマリー</h3>
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-value text-primary">
                    {assignments.summary.activeProjects}
                  </div>
                  <div className="kpi-label">/ {assignments.summary.totalProjects} 件の案件</div>
                </div>
                <div className="kpi-card success">
                  <div className="kpi-value text-success">
                    {assignments.summary.openOpportunities}
                  </div>
                  <div className="kpi-label">/ {assignments.summary.totalOpportunities} 件の商談</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 案件タブ */}
      {activeTab === 'projects' && assignments && (
        <div>
          {assignments.projects.length === 0 ? (
            <p className="text-muted">案件アサインがありません</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>案件番号</th>
                  <th>案件名</th>
                  <th>取引先</th>
                  <th className="text-center">ステータス</th>
                  <th className="text-center">期間</th>
                  <th className="text-right">契約単価</th>
                </tr>
              </thead>
              <tbody>
                {assignments.projects.map((assignment) => (
                  <tr key={`${assignment.projectNo}-${assignment.lineNumber}`}>
                    <td>
                      <Link href={`/projects/${assignment.projectNo}`} className="text-primary">
                        {assignment.projectNo}
                      </Link>
                    </td>
                    <td>{assignment.project.name}</td>
                    <td>
                      <Link href={`/accounts/${assignment.project.account.accountCode}`} className="text-primary">
                        {assignment.project.account.name}
                      </Link>
                    </td>
                    <td className="text-center">
                      <span className={getProjectStatusBadge(assignment.project.status)}>
                        {projectStatusLabels[assignment.project.status] ?? assignment.project.status}
                      </span>
                    </td>
                    <td className="text-center">
                      {formatDate(assignment.startDate)} - {formatDate(assignment.endDate)}
                    </td>
                    <td className="text-right">
                      {formatCurrency(assignment.contractRate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* 商談タブ */}
      {activeTab === 'opportunities' && assignments && (
        <div>
          {assignments.opportunities.length === 0 ? (
            <p className="text-muted">商談アサインがありません</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>商談番号</th>
                  <th>商談名</th>
                  <th>取引先</th>
                  <th className="text-center">フェーズ</th>
                  <th className="text-center">クローズ予定</th>
                  <th className="text-center">ステータス</th>
                  <th className="text-right">想定単価</th>
                </tr>
              </thead>
              <tbody>
                {assignments.opportunities.map((assignment) => (
                  <tr key={`${assignment.opportunityNo}-${assignment.lineNumber}`}>
                    <td>
                      <Link href={`/opportunities/${assignment.opportunityNo}`} className="text-primary">
                        {assignment.opportunityNo}
                      </Link>
                    </td>
                    <td>{assignment.opportunity.name}</td>
                    <td>
                      <Link
                        href={`/accounts/${assignment.opportunity.account.accountCode}`}
                        className="text-primary"
                      >
                        {assignment.opportunity.account.name}
                      </Link>
                    </td>
                    <td className="text-center">
                      {assignment.opportunity.phaseCode}
                    </td>
                    <td className="text-center">
                      {formatDate(assignment.opportunity.expectedCloseDate)}
                    </td>
                    <td className="text-center">
                      <span className={assignment.opportunity.isClosed ? 'badge badge-secondary' : 'badge badge-success'}>
                        {assignment.opportunity.isClosed ? 'クローズ' : 'オープン'}
                      </span>
                    </td>
                    <td className="text-right">
                      {formatCurrency(assignment.targetPrice)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* 編集モーダル */}
      {showEditModal && (
        <EditMemberModal
          member={member}
          onClose={() => setShowEditModal(false)}
          onSuccess={() => {
            fetchMember();
            setShowEditModal(false);
          }}
          sectors={sectors}
          classes={classes}
        />
      )}
    </div>
  );
}

interface EditMemberModalProps {
  member: Member;
  onClose: () => void;
  onSuccess: () => void;
  sectors: Sector[];
  classes: ClassInfo[];
}

function EditMemberModal({ member, onClose, onSuccess, sectors, classes }: EditMemberModalProps) {
  const [name, setName] = useState(member.name);
  const [email, setEmail] = useState(member.email ?? '');
  const [sectorId, setSectorId] = useState(member.sectorId ?? '');
  const [classId, setClassId] = useState(member.classId ?? '');
  const [employmentType, setEmploymentType] = useState(member.employmentType);
  const [employmentStatus, setEmploymentStatus] = useState(member.employmentStatus);
  const [standardRate, setStandardRate] = useState(member.standardRate?.toString() ?? '');
  const [bpCost, setBpCost] = useState(member.bpCost?.toString() ?? '');
  const [joinDate, setJoinDate] = useState(member.joinDate ? member.joinDate.substring(0, 10) : '');
  const [leaveDate, setLeaveDate] = useState(member.leaveDate ? member.leaveDate.substring(0, 10) : '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('accessToken');
      const body: any = {
        name,
        employmentType,
        employmentStatus,
      };

      body.email = email || null;
      body.sectorId = sectorId || null;
      body.classId = classId || null;
      body.standardRate = standardRate ? Number(standardRate) : null;
      body.bpCost = bpCost ? Number(bpCost) : null;
      body.joinDate = joinDate || null;
      body.leaveDate = leaveDate || null;

      const res = await fetch(`${API_URL}/api/v1/members/${member.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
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
          <h2 className="modal-title">メンバー編集</h2>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">メンバーコード</label>
            <input
              type="text"
              value={member.memberCode}
              disabled
              className="form-input"
              style={{ backgroundColor: '#e9ecef' }}
            />
          </div>
          <div className="form-group">
            <label className="form-label">
              名前 <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={100}
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label className="form-label">メールアドレス</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={200}
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label className="form-label">
              雇用形態 <span className="text-danger">*</span>
            </label>
            <select
              value={employmentType}
              onChange={(e) => setEmploymentType(e.target.value)}
              required
              className="form-select"
            >
              <option value="employee">正社員</option>
              <option value="contract">契約社員</option>
              <option value="bp">BP</option>
              <option value="other">その他</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">
              ステータス <span className="text-danger">*</span>
            </label>
            <select
              value={employmentStatus}
              onChange={(e) => setEmploymentStatus(e.target.value)}
              required
              className="form-select"
            >
              <option value="active">在籍</option>
              <option value="leave_of_absence">休職</option>
              <option value="retired">退職</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">セクター</label>
            <select
              value={sectorId}
              onChange={(e) => setSectorId(e.target.value)}
              className="form-select"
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
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="form-select"
            >
              <option value="">選択してください</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">標準単価</label>
            <input
              type="number"
              value={standardRate}
              onChange={(e) => setStandardRate(e.target.value)}
              min={0}
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label className="form-label">BP単価</label>
            <input
              type="number"
              value={bpCost}
              onChange={(e) => setBpCost(e.target.value)}
              min={0}
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label className="form-label">入社日</label>
            <input
              type="date"
              value={joinDate}
              onChange={(e) => setJoinDate(e.target.value)}
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label className="form-label">退職日</label>
            <input
              type="date"
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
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
              className="btn btn-primary"
            >
              {loading ? '更新中...' : '更新'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
