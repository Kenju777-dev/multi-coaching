'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

// ===========================================
// 型定義
// ===========================================

interface PhaseInfo {
  code: number;
  name: string;
  probability: number | null;
  isClosed: boolean;
  isWon: boolean | null;
  isLost: boolean;
}

interface Opportunity {
  opportunityNo: string;
  name: string;
  accountCode: string;
  phaseCode: number;
  probability: number | null;
  expectedAmount: number | null;
  expectedCloseDate: string | null;
  actualAmount: number | null;
  startDate: string | null;
  endDate: string | null;
  description: string | null;
  isClosed: boolean;
  closedAt: string | null;
  lostReasonDetail: string | null;
  lostPhase: number | null;
  sourceProjectNo: string | null;
  lastActionDate: string | null;
  lastActionTime: string | null;
  createdAt: string;
  updatedAt: string;
  account?: { accountCode: string; name: string };
  sector?: { id: string; code: string; name: string } | null;
  opportunityOwner?: { id: string; memberCode: string; name: string } | null;
  phase?: PhaseInfo;
  tier?: { id: string; name: string } | null;
  dealType?: { id: string; name: string } | null;
  contractType?: { id: string; name: string } | null;
  endUser?: { accountCode: string; name: string } | null;
  lostReason?: { id: string; name: string } | null;
  lineItems?: LineItem[];
  createdByUser?: { id: string; displayName: string };
  updatedByUser?: { id: string; displayName: string };
  sectorId?: string | null;
  opportunityOwnerId?: string | null;
  endUserAccountCode?: string | null;
  tierId?: string | null;
  dealTypeId?: string | null;
  contractTypeId?: string | null;
  pmId?: string | null;
  pm?: { id: string; memberCode: string; name: string } | null;
  bantcB?: string | null;
  bantcA?: string | null;
  bantcN?: string | null;
  bantcT?: string | null;
  bantcC?: string | null;
  notes?: string | null;
  teamMembers?: { id: string; memberId: string; member: { id: string; memberCode: string; name: string } }[];
  contacts?: { id: string; contactId: string; contact: { id: string; name: string; title: string | null; email: string | null } }[];
}

interface LineItem {
  opportunityNo: string;
  lineNumber: number;
  quantity: number;
  targetPrice: number | null;
  monthlyPrice: number | null;
  discount: number | null;
  startDate: string | null;
  endDate: string | null;
  remarks: string | null;
  rr?: number | null;
  classId?: string | null;
  memberId?: string | null;
  sectorId?: string | null;
  calcFlag?: boolean;
  defaultUtilization?: number | null;
  sector?: { code: string; name: string } | null;
  class?: { code: string; name: string; id?: string } | null;
  member?: { id: string; memberCode: string; name: string } | null;
}

interface Attachment {
  id: string;
  attachType: string;
  name: string;
  url: string | null;
  createdAt: string;
  createdByUser?: { id: string; displayName: string };
}

interface ActionLog {
  id: string;
  actionType: string;
  content: string;
  nextAction: string | null;
  actionDate: string;
  createdBy: { id: string; name: string };
  createdByUser?: { id: string; displayName: string };
  attachments?: Attachment[];
}

interface ContactInfo {
  id: string;
  name: string;
  title: string | null;
  email: string | null;
}

interface PhaseHistory {
  id: string;
  fromPhaseCode: number | null;
  toPhaseCode: number;
  reason: string | null;
  changedAt: string;
  fromPhase?: { code: number; name: string } | null;
  toPhase?: { code: number; name: string };
  changedByUser?: { id: string; displayName: string };
}

interface AccountDetail {
  accountCode: string;
  name: string;
  industry?: string | null;
  rank?: string | null;
  phone?: string | null;
  address?: string | null;
  website?: string | null;
}

interface MasterItem {
  id: string;
  name: string;
  code?: string;
  memberCode?: string;
  accountCode?: string;
}

interface SectorPrice {
  id: string;
  sectorId: string;
  classId: string;
  targetPrice: number;
  rr: number | null;
}

interface MonthlyRevenue {
  opportunityNo: string;
  yearMonth: string;
  amount: number;
}

// ===========================================
// フェーズ定義（プロトタイプ準拠）
// ===========================================
const OPPORTUNITY_PHASES = [
  { id: 1, name: 'リード創出' },
  { id: 2, name: 'サービス・会社紹介' },
  { id: 3, name: 'ニーズ特定' },
  { id: 4, name: '提案①' },
  { id: 5, name: '提案②' },
  { id: 6, name: '提案③' },
  { id: 7, name: '口頭内示' },
  { id: 8, name: '受注' },
];

// フェーズ別デフォルト確度
const DEFAULT_PROBABILITY: Record<number, number> = {
  1: 10, 2: 20, 3: 30, 4: 40, 5: 55, 6: 70, 7: 85, 8: 100,
};

// ===========================================
// ユーティリティ
// ===========================================

function getMonthsBetween(startDate: string | null, endDate: string | null): string[] {
  if (!startDate || !endDate) return [];
  const months: string[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);
  start.setDate(1);
  end.setDate(1);
  const current = new Date(start);
  while (current <= end) {
    const key = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`;
    months.push(key);
    current.setMonth(current.getMonth() + 1);
  }
  return months;
}

function getDisplayMonths(baseMonth: string, count: number = 6): string[] {
  const [year, month] = baseMonth.split('-').map(Number);
  const months: string[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(year, month - 1 + i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

function getTargetPriceFromMaster(sectorId: string | null | undefined, classId: string | null | undefined, sectorPrices: SectorPrice[]): number {
  if (!sectorId || !classId) return 0;
  const found = sectorPrices.find(p => p.sectorId === sectorId && p.classId === classId);
  return found ? Number(found.targetPrice) : 0;
}
function formatCurrency(amount: number | null | undefined): string {
  if (amount == null || amount === 0) return '-';
  return `¥${Number(amount).toLocaleString('ja-JP')}`;
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleDateString('ja-JP');
}

function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleString('ja-JP');
}

function toDateInputValue(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  return dateStr.substring(0, 10);
}

const ACTION_TYPE_LABELS: Record<string, string> = {
  call: '電話', email: 'メール', meeting: '打ち合わせ',
  visit: '訪問', proposal: '提案', demo: 'デモ',
  negotiation: '交渉', other: 'その他',
};

// ===========================================
// トーストコンポーネント
// ===========================================
function Toast({ message, type, onClose }: { message: string; type: string; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);
  return (
    <div className={`toast ${type}`}>
      <span>{message}</span>
      <button className="toast-close" onClick={onClose}>&times;</button>
    </div>
  );
}

// ===========================================
// アクションログ詳細パネル
// ===========================================
function LogDetailPanel({
  log, viewMode, editForm, canEdit, onCollapse, onToggleMode,
  onEditFormChange, onSave, onAddAttachment, onDeleteAttachment, actionTypeLabels,
}: {
  log: ActionLog;
  viewMode: 'view' | 'edit';
  editForm: { actionType: string; content: string; nextAction: string; actionDate: string };
  canEdit: boolean;
  onCollapse: () => void;
  onToggleMode: () => void;
  onEditFormChange: (f: any) => void;
  onSave: () => void;
  onAddAttachment: (name: string, url: string) => void;
  onDeleteAttachment: (attachmentId: string) => void;
  actionTypeLabels: Record<string, string>;
}) {
  const [attachName, setAttachName] = useState('');
  const [attachUrl, setAttachUrl] = useState('');
  const [showAttachForm, setShowAttachForm] = useState(false);

  if (!log) return null;

  const isEditing = viewMode === 'edit';
  const iconMap: Record<string, string> = {
    call: 'fa-phone', email: 'fa-envelope', meeting: 'fa-users',
    visit: 'fa-building', proposal: 'fa-file-alt', demo: 'fa-desktop',
    negotiation: 'fa-handshake', other: 'fa-ellipsis-h',
  };

  return (
    <div className="log-detail-panel">
      <div className="log-detail-panel-header">
        <div className="log-detail-panel-title">
          <i className={`fas ${iconMap[log.actionType] ?? 'fa-circle'}`} />
          <span>{actionTypeLabels[log.actionType] ?? log.actionType}</span>
          <span className="log-detail-date">{formatDateTime(log.actionDate)}</span>
        </div>
        <div className="log-detail-panel-actions">
          {canEdit && (
            <button
              className={`btn btn-sm ${isEditing ? 'btn-primary' : 'btn-outline'}`}
              onClick={isEditing ? onSave : onToggleMode}
              title={isEditing ? '保存' : '編集'}
            >
              <i className={`fas ${isEditing ? 'fa-save' : 'fa-pen'}`} />
              {isEditing ? ' 保存' : ' 編集'}
            </button>
          )}
          {isEditing && (
            <button className="btn btn-sm btn-secondary" onClick={onToggleMode}>
              キャンセル
            </button>
          )}
          <button className="btn btn-sm btn-icon" onClick={onCollapse} title="折りたたみ">
            <i className="fas fa-compress-alt" />
          </button>
        </div>
      </div>
      <div className="log-detail-panel-body">
        {/* 種別 + 日時 */}
        {isEditing && (
          <div className="log-edit-row">
            <div className="form-group">
              <label>日時</label>
              <input
                type="datetime-local"
                value={editForm.actionDate}
                onChange={(e) => onEditFormChange({ ...editForm, actionDate: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>種別</label>
              <select
                value={editForm.actionType}
                onChange={(e) => onEditFormChange({ ...editForm, actionType: e.target.value })}
              >
                {Object.entries(actionTypeLabels).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* 内容 */}
        <div className="log-detail-section">
          <div className="log-detail-label"><i className="fas fa-comment-dots" /> 内容</div>
          {isEditing ? (
            <textarea
              rows={4}
              value={editForm.content}
              onChange={(e) => onEditFormChange({ ...editForm, content: e.target.value })}
              className="log-detail-textarea"
            />
          ) : (
            <div className="log-detail-text">{log.content || '-'}</div>
          )}
        </div>

        {/* ネクストアクション */}
        <div className="log-detail-section">
          <div className="log-detail-label"><i className="fas fa-forward" /> ネクストアクション</div>
          {isEditing ? (
            <textarea
              rows={3}
              value={editForm.nextAction}
              onChange={(e) => onEditFormChange({ ...editForm, nextAction: e.target.value })}
              className="log-detail-textarea next-action"
            />
          ) : (
            <div className={`log-detail-text ${log.nextAction ? 'log-detail-next' : ''}`}>
              {log.nextAction || '未設定'}
            </div>
          )}
        </div>

        {/* 添付ファイル */}
        <div className="log-detail-section">
          <div className="log-detail-label">
            <i className="fas fa-paperclip" /> 添付ファイル
            {canEdit && (
              <button
                className="btn btn-xs btn-outline attach-add-btn"
                onClick={() => setShowAttachForm(!showAttachForm)}
              >
                <i className="fas fa-plus" />
              </button>
            )}
          </div>
          {showAttachForm && (
            <div className="attach-form">
              <input
                type="text"
                placeholder="名前（例: 提案書v2）"
                value={attachName}
                onChange={(e) => setAttachName(e.target.value)}
              />
              <input
                type="url"
                placeholder="URL（SharePoint, Google Drive等）"
                value={attachUrl}
                onChange={(e) => setAttachUrl(e.target.value)}
              />
              <div className="attach-form-actions">
                <button
                  className="btn btn-xs btn-primary"
                  onClick={() => {
                    if (attachName.trim() && attachUrl.trim()) {
                      onAddAttachment(attachName, attachUrl);
                      setAttachName(''); setAttachUrl(''); setShowAttachForm(false);
                    }
                  }}
                >
                  追加
                </button>
                <button className="btn btn-xs btn-secondary" onClick={() => setShowAttachForm(false)}>
                  閉じる
                </button>
              </div>
            </div>
          )}
          <div className="attach-list">
            {(log.attachments?.length ?? 0) === 0 ? (
              <div className="attach-empty">添付なし</div>
            ) : (
              log.attachments!.map((att) => (
                <div key={att.id} className="attach-item">
                  <i className={att.attachType === 'url' ? 'fas fa-link' : 'fas fa-file'} />
                  {att.url ? (
                    <a href={att.url} target="_blank" rel="noopener noreferrer">{att.name}</a>
                  ) : (
                    <span>{att.name}</span>
                  )}
                  {canEdit && (
                    <button
                      className="btn btn-xs btn-icon-danger"
                      onClick={(e) => { e.stopPropagation(); onDeleteAttachment(att.id); }}
                      title="削除"
                    >
                      <i className="fas fa-trash-alt" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ===========================================
// メインページ
// ===========================================
export default function OpportunityDetailPage() {
  const params = useParams();
  const router = useRouter();
  const opportunityNo = params.opportunityNo as string;

  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [actionLogs, setActionLogs] = useState<ActionLog[]>([]);
  const [phaseHistory, setPhaseHistory] = useState<PhaseHistory[]>([]);
  const [accountDetail, setAccountDetail] = useState<AccountDetail | null>(null);
  const [endUserDetail, setEndUserDetail] = useState<AccountDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // UI state
  const [selectedPhaseId, setSelectedPhaseId] = useState<number>(1);
  const [phasePanelOpen, setPhasePanelOpen] = useState(false);
  const [dealInfoTab, setDealInfoTab] = useState('deal-info');
  const [lineItemTab, setLineItemTab] = useState('overview');
  const [sidebarTab, setSidebarTab] = useState('account');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [dealInfoCollapsed, setDealInfoCollapsed] = useState(false);
  const [lineItemsCollapsed, setLineItemsCollapsed] = useState(false);

  // 編集モードフラグ（独立トグル）
  const [summaryEditing, setSummaryEditing] = useState(false);
  const [dealInfoEditing, setDealInfoEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // 明細編集
  const [lineItemEditing, setLineItemEditing] = useState(false);
  const [editingLineItems, setEditingLineItems] = useState<any[]>([]);
  const [selectedLineNumbers, setSelectedLineNumbers] = useState<number[]>([]);

  // 編集用フォーム値
  const [editForm, setEditForm] = useState<Record<string, any>>({});

  // マスタデータ（ドロップダウン用）
  const [masterSectors, setMasterSectors] = useState<MasterItem[]>([]);
  const [masterMembers, setMasterMembers] = useState<MasterItem[]>([]);
  const [masterTiers, setMasterTiers] = useState<MasterItem[]>([]);
  const [masterDealTypes, setMasterDealTypes] = useState<MasterItem[]>([]);
  const [masterContractTypes, setMasterContractTypes] = useState<MasterItem[]>([]);
  const [masterAccounts, setMasterAccounts] = useState<MasterItem[]>([]);
  const [masterClasses, setMasterClasses] = useState<MasterItem[]>([]);
  const [masterSectorPrices, setMasterSectorPrices] = useState<SectorPrice[]>([]);

  // 月別売上
  const [monthlyRevenues, setMonthlyRevenues] = useState<MonthlyRevenue[]>([]);
  const [revenueBaseMonth, setRevenueBaseMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [editingRevenues, setEditingRevenues] = useState<Record<string, number>>({});
  const [revenueMonthCount, setRevenueMonthCount] = useState<number>(6);

  // モーダル
  const [actionLogModalOpen, setActionLogModalOpen] = useState(false);
  const [phaseSettingsModalOpen, setPhaseSettingsModalOpen] = useState(false);

  // アクションログ詳細パネル
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [logDetailCollapsed, setLogDetailCollapsed] = useState(false);
  const [logViewMode, setLogViewMode] = useState<'view' | 'edit'>('view');
  const [editingLogForm, setEditingLogForm] = useState<{
    actionType: string; content: string; nextAction: string; actionDate: string;
  }>({ actionType: 'call', content: '', nextAction: '', actionDate: '' });

  // フェーズ設定フォーム
  const [settingsPhaseCode, setSettingsPhaseCode] = useState<number>(1);
  const [settingsProbability, setSettingsProbability] = useState<number>(0);

  // 提案チーム
  const [teamSearchQuery, setTeamSearchQuery] = useState('');
  const [teamDropdownOpen, setTeamDropdownOpen] = useState(false);

  // 取引先担当者
  const [accountContacts, setAccountContacts] = useState<ContactInfo[]>([]);
  const [contactSearchQuery, setContactSearchQuery] = useState('');
  const [contactDropdownOpen, setContactDropdownOpen] = useState(false);

  // アクションログフォーム
  const [actionLogForm, setActionLogForm] = useState({
    actionDate: '',
    actionType: 'call',
    content: '',
    nextAction: '',
  });

  // トースト
  const [toasts, setToasts] = useState<{ id: number; message: string; type: string }[]>([]);
  const toastIdRef = useRef(0);

  const phaseTrackRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((message: string, type: string = 'info') => {
    const id = ++toastIdRef.current;
    setToasts(prev => [...prev, { id, message, type }]);
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // マスタデータ取得
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) return;
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };

    Promise.allSettled([
      fetch(`${API_URL}/api/v1/masters/sectors`, { headers }).then(r => r.json()),
      fetch(`${API_URL}/api/v1/members?pageSize=100`, { headers }).then(r => r.json()),
      fetch(`${API_URL}/api/v1/masters/tiers`, { headers }).then(r => r.json()),
      fetch(`${API_URL}/api/v1/masters/deal-types`, { headers }).then(r => r.json()),
      fetch(`${API_URL}/api/v1/masters/contract-types`, { headers }).then(r => r.json()),
      fetch(`${API_URL}/api/v1/accounts?pageSize=100`, { headers }).then(r => r.json()),
      fetch(`${API_URL}/api/v1/masters/classes`, { headers }).then(r => r.json()),
      fetch(`${API_URL}/api/v1/masters/sector-prices`, { headers }).then(r => r.json()),
    ]).then(([sectorsRes, membersRes, tiersRes, dealTypesRes, contractTypesRes, accountsRes, classesRes, sectorPricesRes]) => {
      if (sectorsRes.status === 'fulfilled') setMasterSectors(sectorsRes.value.data ?? []);
      if (membersRes.status === 'fulfilled') setMasterMembers(membersRes.value.data ?? []);
      if (tiersRes.status === 'fulfilled') setMasterTiers(tiersRes.value.data ?? []);
      if (dealTypesRes.status === 'fulfilled') setMasterDealTypes(dealTypesRes.value.data ?? []);
      if (contractTypesRes.status === 'fulfilled') setMasterContractTypes(contractTypesRes.value.data ?? []);
      if (accountsRes.status === 'fulfilled') setMasterAccounts(accountsRes.value.data ?? []);
      if (classesRes.status === 'fulfilled') setMasterClasses(classesRes.value.data ?? []);
      if (sectorPricesRes.status === 'fulfilled') setMasterSectorPrices(sectorPricesRes.value.data ?? []);
    });
  }, []);

  // データ取得
  const fetchOpportunity = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      if (!token) { setError('ログインが必要です'); return; }

      const res = await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        if (res.status === 404) { setError('商談が見つかりません'); return; }
        throw new Error('商談の取得に失敗しました');
      }
      const data = await res.json();
      const opp: Opportunity = data.data;
      setOpportunity(opp);
      setSelectedPhaseId(opp.phaseCode);

      // 取引先詳細
      if (opp.accountCode) {
        fetch(`${API_URL}/api/v1/accounts/${opp.accountCode}`, {
          headers: { Authorization: `Bearer ${token}` },
        }).then(r => r.ok ? r.json() : null).then(d => {
          if (d?.data) setAccountDetail(d.data);
        }).catch(() => {});
      }
      // エンドユーザー詳細
      if (opp.endUser?.accountCode) {
        fetch(`${API_URL}/api/v1/accounts/${opp.endUser.accountCode}`, {
          headers: { Authorization: `Bearer ${token}` },
        }).then(r => r.ok ? r.json() : null).then(d => {
          if (d?.data) setEndUserDetail(d.data);
        }).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '商談の取得に失敗しました');
    }
  }, [opportunityNo]);

  const fetchActionLogs = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/action-logs?pageSize=50`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setActionLogs((data.data ?? []).map((a: any) => ({
          ...a,
          createdBy: a.createdByUser ? { id: a.createdByUser.id, name: a.createdByUser.displayName } : a.createdBy,
        })));
      }
    } catch { /* ignore */ }
  }, [opportunityNo]);

  const fetchPhaseHistory = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/phase-history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setPhaseHistory(data.data ?? []);
      }
    } catch { /* ignore */ }
  }, [opportunityNo]);

  // 取引先の連絡先一覧取得（タグ入力の候補用）
  const fetchAccountContacts = useCallback(async (accountCode: string) => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/accounts/${accountCode}/contacts`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setAccountContacts((data.data ?? []).map((c: any) => ({
          id: c.id, name: c.name, title: c.title ?? null, email: c.email ?? null,
        })));
      }
    } catch { /* ignore */ }
  }, []);

  // チームメンバー追加
  const addTeamMember = async (memberId: string) => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/team-members`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId }),
      });
      if (res.ok) {
        await fetchOpportunity();
        setTeamSearchQuery('');
        setTeamDropdownOpen(false);
      }
    } catch { /* ignore */ }
  };

  // チームメンバー削除
  const removeTeamMember = async (memberId: string) => {
    try {
      const token = localStorage.getItem('accessToken');
      await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/team-members/${memberId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      await fetchOpportunity();
    } catch { /* ignore */ }
  };

  // 商談担当者追加
  const addOppContact = async (contactId: string) => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/contacts`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactId }),
      });
      if (res.ok) {
        await fetchOpportunity();
        setContactSearchQuery('');
        setContactDropdownOpen(false);
      }
    } catch { /* ignore */ }
  };

  // 商談担当者削除
  const removeOppContact = async (contactId: string) => {
    try {
      const token = localStorage.getItem('accessToken');
      await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/contacts/${contactId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      await fetchOpportunity();
    } catch { /* ignore */ }
  };

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchOpportunity(), fetchActionLogs(), fetchPhaseHistory()]);
      setLoading(false);
    };
    loadData();
  }, [fetchOpportunity, fetchActionLogs, fetchPhaseHistory]);

  // 取引先連絡先の取得（商談データが取得できたら候補を読み込む）
  useEffect(() => {
    if (opportunity?.accountCode) {
      fetchAccountContacts(opportunity.accountCode);
    }
  }, [opportunity?.accountCode, fetchAccountContacts]);

  // 保存API呼び出し
  const saveOpportunity = async (fields: Record<string, any>) => {
    setSaving(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(fields),
      });
      if (res.ok) {
        const data = await res.json();
        return data.data;
      }
    } finally {
      setSaving(false);
    }
    return null;
  };

  // サマリー編集トグル（プロトタイプの toggleSummaryEdit() 準拠）
  const toggleSummaryEdit = async () => {
    if (summaryEditing) {
      // Save summary fields
      const fields: Record<string, any> = {};
      if (editForm.name !== undefined) fields.name = editForm.name;
      if (editForm.accountCode !== undefined) fields.accountCode = editForm.accountCode;
      if (editForm.endUserAccountCode !== undefined) fields.endUserAccountCode = editForm.endUserAccountCode || null;
      if (editForm.opportunityOwnerId !== undefined) fields.opportunityOwnerId = editForm.opportunityOwnerId || null;
      if (editForm.sectorId !== undefined) fields.sectorId = editForm.sectorId || null;
      if (editForm.expectedAmount !== undefined) fields.expectedAmount = editForm.expectedAmount;
      if (Object.keys(fields).length > 0) {
        await saveOpportunity(fields);
      }
      // 最新データを再取得して画面に反映
      await fetchOpportunity();
      showToast('ヘッダ情報を保存しました', 'success');
      setSummaryEditing(false);
      setEditForm({});
    } else {
      if (!opportunity) return;
      if (dealInfoEditing || lineItemEditing) {
        showToast('他のブロックを保存してから編集してください', 'warning');
        return;
      }
      setEditForm({
        name: opportunity.name,
        accountCode: opportunity.accountCode,
        endUserAccountCode: opportunity.endUser?.accountCode ?? '',
        opportunityOwnerId: opportunity.opportunityOwner?.id ?? '',
        sectorId: opportunity.sector?.id ?? '',
        expectedAmount: Number(opportunity.actualAmount ?? opportunity.expectedAmount ?? 0),
      });
      setSummaryEditing(true);
    }
  };

  // 商談情報編集トグル（プロトタイプの toggleDealInfoEdit() 準拠）
  const toggleDealInfoEdit = async () => {
    if (dealInfoEditing) {
      // 保存して照会モードに戻る
      const fields: Record<string, any> = {};
      if (editForm.description !== undefined) fields.description = editForm.description || null;
      if (editForm.tierId !== undefined) fields.tierId = editForm.tierId || null;
      if (editForm.dealTypeId !== undefined) fields.dealTypeId = editForm.dealTypeId || null;
      if (editForm.contractTypeId !== undefined) fields.contractTypeId = editForm.contractTypeId || null;
      if (editForm.expectedCloseDate !== undefined) fields.expectedCloseDate = editForm.expectedCloseDate || null;
      if (editForm.startDate !== undefined) fields.startDate = editForm.startDate || null;
      if (editForm.endDate !== undefined) fields.endDate = editForm.endDate || null;
      if (editForm.pmId !== undefined) fields.pmId = editForm.pmId || null;
      if (editForm.bantcB !== undefined) fields.bantcB = editForm.bantcB || null;
      if (editForm.bantcA !== undefined) fields.bantcA = editForm.bantcA || null;
      if (editForm.bantcN !== undefined) fields.bantcN = editForm.bantcN || null;
      if (editForm.bantcT !== undefined) fields.bantcT = editForm.bantcT || null;
      if (editForm.bantcC !== undefined) fields.bantcC = editForm.bantcC || null;
      if (editForm.notes !== undefined) fields.notes = editForm.notes || null;
      if (Object.keys(fields).length > 0) {
        await saveOpportunity(fields);
      }
      // 月別売上も保存
      const revenueEntries = Object.entries(editingRevenues);
      if (revenueEntries.length > 0) {
        try {
          const token = localStorage.getItem('accessToken');
          await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/monthly-revenues`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ revenues: revenueEntries.map(([yearMonth, amount]) => ({ yearMonth, amount })) }),
          });
        } catch (err) {
          console.error('Save monthly revenues error:', err);
        }
      }
      // 最新データを再取得して画面に反映
      await Promise.all([fetchOpportunity(), fetchMonthlyRevenues()]);
      showToast('商談情報を保存しました', 'success');
      setDealInfoEditing(false);
      setEditForm({});
    } else {
      if (!opportunity) return;
      if (summaryEditing || lineItemEditing) {
        showToast('他のブロックを保存してから編集してください', 'warning');
        return;
      }
      // 月別売上の編集用コピーを初期化
      const revMap: Record<string, number> = {};
      monthlyRevenues.forEach(r => { revMap[r.yearMonth] = Number(r.amount); });
      setEditingRevenues(revMap);
      setEditForm({
        description: opportunity.description ?? '',
        tierId: opportunity.tier?.id ?? '',
        dealTypeId: opportunity.dealType?.id ?? '',
        contractTypeId: opportunity.contractType?.id ?? '',
        expectedCloseDate: toDateInputValue(opportunity.expectedCloseDate),
        startDate: toDateInputValue(opportunity.startDate),
        endDate: toDateInputValue(opportunity.endDate),
        pmId: opportunity.pm?.id ?? '',
        bantcB: opportunity.bantcB ?? '',
        bantcA: opportunity.bantcA ?? '',
        bantcN: opportunity.bantcN ?? '',
        bantcT: opportunity.bantcT ?? '',
        bantcC: opportunity.bantcC ?? '',
        notes: opportunity.notes ?? '',
      });
      setDealInfoEditing(true);
    }
  };

  // フェーズ完了（プロトタイプの completeCurrentPhase() 準拠）
  const completeCurrentPhase = async () => {
    if (!opportunity) return;
    const currentPhase = opportunity.phaseCode;
    if (currentPhase >= 8 || opportunity.isClosed) return;

    const nextPhaseId = currentPhase + 1;
    const nextPhaseName = OPPORTUNITY_PHASES.find(p => p.id === nextPhaseId)?.name || '';

    if (!confirm(`現フェーズを完了し、「${nextPhaseName}」に進みますか？`)) return;

    const newProbability = DEFAULT_PROBABILITY[nextPhaseId] ?? 50;
    const result = await saveOpportunity({
      phaseCode: nextPhaseId,
      probability: newProbability,
    });
    if (result) {
      await fetchOpportunity();
      setSelectedPhaseId(nextPhaseId);
      showToast(`フェーズを「${nextPhaseName}」に更新しました`, 'success');
    }
  };

  // フェーズ設定モーダルを開く
  const openPhaseSettingsModal = () => {
    if (!opportunity) return;
    setSettingsPhaseCode(opportunity.phaseCode);
    setSettingsProbability(opportunity.probability ?? 0);
    setPhaseSettingsModalOpen(true);
  };

  // フェーズ設定保存（プロトタイプの savePhaseSettings() 準拠）
  const savePhaseSettings = async () => {
    if (!opportunity) return;
    const result = await saveOpportunity({
      phaseCode: settingsPhaseCode,
      probability: settingsProbability,
    });
    if (result) {
      await fetchOpportunity();
      setSelectedPhaseId(settingsPhaseCode);
      setPhaseSettingsModalOpen(false);
      showToast('フェーズを更新しました', 'success');
    }
  };

  // アクションログモーダルを開く
  const openActionLogModal = () => {
    const now = new Date();
    const localDatetime = now.toISOString().slice(0, 16);
    setActionLogForm({
      actionDate: localDatetime,
      actionType: 'call',
      content: '',
      nextAction: '',
    });
    setActionLogModalOpen(true);
  };

  // アクションログ保存
  const saveActionLog = async () => {
    if (!actionLogForm.content.trim()) {
      showToast('内容を入力してください', 'error');
      return;
    }
    try {
      const token = localStorage.getItem('accessToken');
      const body: any = {
        actionType: actionLogForm.actionType,
        content: actionLogForm.content,
        actionDate: actionLogForm.actionDate,
      };
      if (actionLogForm.nextAction.trim()) {
        body.nextAction = actionLogForm.nextAction;
      }
      const res = await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/action-logs`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setActionLogModalOpen(false);
        await Promise.all([fetchActionLogs(), fetchOpportunity()]);
        showToast('アクションログを追加しました', 'success');
      } else {
        const errData = await res.json().catch(() => null);
        const msg = errData?.details?.[0]?.message ?? 'アクションログの追加に失敗しました';
        showToast(msg, 'error');
      }
    } catch {
      showToast('アクションログの追加に失敗しました', 'error');
    }
  };

  // アクションログ選択（右パネルに表示）
  const selectActionLog = (logId: string) => {
    if (selectedLogId === logId) {
      setSelectedLogId(null);
      setLogViewMode('view');
    } else {
      setSelectedLogId(logId);
      setLogDetailCollapsed(false);
      setLogViewMode('view');
      // 編集フォーム初期化
      const log = actionLogs.find(l => l.id === logId);
      if (log) {
        setEditingLogForm({
          actionType: log.actionType,
          content: log.content,
          nextAction: log.nextAction ?? '',
          actionDate: log.actionDate ? log.actionDate.substring(0, 16) : '',
        });
      }
    }
  };

  // アクションログ編集モード切替
  const toggleLogViewMode = () => {
    if (logViewMode === 'view') {
      const log = actionLogs.find(l => l.id === selectedLogId);
      if (log) {
        setEditingLogForm({
          actionType: log.actionType,
          content: log.content,
          nextAction: log.nextAction ?? '',
          actionDate: log.actionDate ? log.actionDate.substring(0, 16) : '',
        });
      }
      setLogViewMode('edit');
    } else {
      setLogViewMode('view');
    }
  };

  // 添付URL追加
  const addAttachmentUrl = async (logId: string, name: string, url: string) => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/action-logs/${logId}/attachments`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ attachType: 'url', name, url }),
      });
      if (res.ok) {
        await fetchActionLogs();
        showToast('添付を追加しました', 'success');
      }
    } catch { showToast('添付の追加に失敗しました', 'error'); }
  };

  // 添付削除
  const deleteAttachment = async (logId: string, attachmentId: string) => {
    try {
      const token = localStorage.getItem('accessToken');
      await fetch(`${API_URL}/api/v1/action-logs/${logId}/attachments/${attachmentId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      await fetchActionLogs();
      showToast('添付を削除しました', 'success');
    } catch { showToast('削除に失敗しました', 'error'); }
  };

  // アクションログ更新保存
  const updateActionLog = async (logId: string) => {
    if (!editingLogForm.content.trim()) {
      showToast('内容を入力してください', 'error');
      return;
    }
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/action-logs/${logId}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          actionType: editingLogForm.actionType,
          content: editingLogForm.content,
          nextAction: editingLogForm.nextAction || null,
          actionDate: editingLogForm.actionDate,
        }),
      });
      if (res.ok) {
        setLogViewMode('view');
        await fetchActionLogs();
        showToast('アクションログを更新しました', 'success');
      } else {
        showToast('更新に失敗しました', 'error');
      }
    } catch {
      showToast('更新に失敗しました', 'error');
    }
  };

  // ---- 明細編集 ----
  const toggleLineItemEdit = async () => {
    if (lineItemEditing) {
      // 保存
      await saveAllLineItems();
      setLineItemEditing(false);
      setEditingLineItems([]);
      setSelectedLineNumbers([]);
    } else {
      if (!opportunity) return;
      if (summaryEditing || dealInfoEditing) {
        showToast('他のブロックを保存してから編集してください', 'warning');
        return;
      }
      setEditingLineItems((opportunity.lineItems ?? []).map(item => ({
        ...item,
        rr: item.rr ?? null,
        classId: item.class?.id ?? item.classId ?? null,
        memberId: item.member?.id ?? item.memberId ?? null,
        targetPrice: item.targetPrice ?? null,
        monthlyPrice: item.monthlyPrice ?? null,
        discount: item.discount ?? 0,
        quantity: item.quantity ?? 1,
        startDate: item.startDate ? toDateInputValue(item.startDate) : '',
        endDate: item.endDate ? toDateInputValue(item.endDate) : '',
      })));
      setLineItemEditing(true);
    }
  };

  const addLineItem = () => {
    const maxLineNo = editingLineItems.length > 0
      ? Math.max(...editingLineItems.map(i => i.lineNumber))
      : 0;
    const newItem = {
      lineNumber: maxLineNo + 10,
      classId: null,
      memberId: null,
      quantity: 1,
      targetPrice: null,
      rr: 1.00,
      monthlyPrice: null,
      discount: 0,
      startDate: opportunity?.startDate ? toDateInputValue(opportunity.startDate) : '',
      endDate: opportunity?.endDate ? toDateInputValue(opportunity.endDate) : '',
      _isNew: true,
    };
    setEditingLineItems([...editingLineItems, newItem]);
  };

  const deleteSelectedLineItems = async () => {
    if (selectedLineNumbers.length === 0) {
      showToast('削除する明細を選択してください', 'error');
      return;
    }
    if (!confirm(`${selectedLineNumbers.length}件の明細を削除しますか？`)) return;

    // 既存の明細をAPI削除
    const existingNos = selectedLineNumbers.filter(ln =>
      (opportunity?.lineItems ?? []).some(i => i.lineNumber === ln)
    );
    if (existingNos.length > 0) {
      try {
        const token = localStorage.getItem('accessToken');
        await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/line-items/batch-delete`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ lineNumbers: existingNos }),
        });
      } catch {
        showToast('削除に失敗しました', 'error');
        return;
      }
    }
    // ローカルからも除去
    setEditingLineItems(editingLineItems.filter(i => !selectedLineNumbers.includes(i.lineNumber)));
    setSelectedLineNumbers([]);
    if (existingNos.length > 0) {
      await fetchOpportunity();
    }
    showToast('明細を削除しました', 'success');
  };

  const updateEditingItem = (lineNumber: number, field: string, value: any) => {
    setEditingLineItems(prev => prev.map(item => {
      if (item.lineNumber !== lineNumber) return item;
      const updated = { ...item, [field]: value };

      const sectorId = opportunity?.sector?.id ?? opportunity?.sectorId;

      if (field === 'classId') {
        const tp = getTargetPriceFromMaster(sectorId, value, masterSectorPrices);
        updated.targetPrice = tp;
        if (updated.rr && tp > 0) {
          updated.monthlyPrice = Math.round(tp * Number(updated.rr));
        }
      }
      if (field === 'rr') {
        const tp = updated.targetPrice ?? getTargetPriceFromMaster(sectorId, updated.classId, masterSectorPrices);
        if (tp > 0) {
          updated.monthlyPrice = Math.round(tp * Number(value));
        }
      }
      if (field === 'monthlyPrice') {
        const tp = updated.targetPrice ?? getTargetPriceFromMaster(sectorId, updated.classId, masterSectorPrices);
        if (tp > 0) {
          updated.rr = Math.round((Number(value) / tp) * 100) / 100;
        }
      }
      return updated;
    }));
  };

  const saveAllLineItems = async () => {
    const token = localStorage.getItem('accessToken');
    const existingItems = opportunity?.lineItems ?? [];

    for (const item of editingLineItems) {
      const payload: Record<string, any> = {
        classId: item.classId || null,
        memberId: item.memberId || null,
        memberName: item.memberName || null,
        quantity: item.quantity ?? 1,
        targetPrice: item.targetPrice ? Number(item.targetPrice) : null,
        rr: item.rr ? Number(item.rr) : null,
        monthlyPrice: item.monthlyPrice ? Number(item.monthlyPrice) : null,
        discount: item.discount ? Number(item.discount) : 0,
        startDate: item.startDate || null,
        endDate: item.endDate || null,
      };

      const isExisting = existingItems.some(e => e.lineNumber === item.lineNumber);

      if (isExisting) {
        await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/line-items/${item.lineNumber}`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/line-items`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, lineNumber: item.lineNumber }),
        });
      }
    }

    await fetchOpportunity();
    showToast('明細を保存しました', 'success');
  };

  // ---- 月別売上 ----
  const fetchMonthlyRevenues = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/monthly-revenues`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMonthlyRevenues(data.data ?? []);
      }
    } catch { /* ignore */ }
  }, [opportunityNo]);

  useEffect(() => {
    fetchMonthlyRevenues();
  }, [fetchMonthlyRevenues]);

  // 均等分配（editingRevenuesに反映、保存はtoggleDealInfoEditで行う）
  const distributeRevenue = () => {
    const amount = Number(editForm.expectedAmount ?? opportunity?.actualAmount ?? opportunity?.expectedAmount ?? 0);
    if (amount <= 0) {
      showToast('受注金額が0円です', 'warning');
      return;
    }
    const displayMonths = getDisplayMonths(revenueBaseMonth, revenueMonthCount);
    const monthCount = displayMonths.length;
    const perMonth = Math.floor(amount / monthCount);
    const remainder = amount - perMonth * monthCount;
    const newRevs: Record<string, number> = { ...editingRevenues };
    displayMonths.forEach((m, idx) => {
      newRevs[m] = perMonth + (idx === monthCount - 1 ? remainder : 0);
    });
    setEditingRevenues(newRevs);
    showToast(`受注金額 ¥${Number(amount).toLocaleString('ja-JP')} を ${monthCount}ヶ月に均等分配しました`, 'success');
  };

  // 明細反映（editingRevenuesに反映、保存はtoggleDealInfoEditで行う）
  const pullFromLineItems = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/monthly-revenues/pull-from-line-items`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const pulled: any[] = data.data ?? [];
        const newRevs: Record<string, number> = { ...editingRevenues };
        pulled.forEach((r: any) => { newRevs[r.yearMonth] = Number(r.amount); });
        setEditingRevenues(newRevs);
        showToast('明細情報を月別売上に反映しました', 'success');
      } else {
        const errData = await res.json();
        showToast(errData?.error?.message ?? '反映に失敗しました', 'error');
      }
    } catch {
      showToast('反映に失敗しました', 'error');
    }
  };

  const saveMonthlyRevenues = async (revs: { yearMonth: string; amount: number }[]) => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/opportunities/${opportunityNo}/monthly-revenues`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ revenues: revs }),
      });
      if (res.ok) {
        const data = await res.json();
        setMonthlyRevenues(data.data ?? []);
      }
    } catch { /* ignore */ }
  };

  // フェーズ選択
  const handleSelectPhase = (phaseId: number) => {
    setSelectedPhaseId(phaseId);
    setPhasePanelOpen(true);
  };

  // 編集可能かどうか（クローズ済みは編集不可）
  const canEdit = opportunity ? !opportunity.isClosed : false;

  if (loading) return <p>読み込み中...</p>;
  if (error) return (
    <div>
      <div className="alert alert-error">{error}</div>
      <Link href="/opportunities" className="text-primary">一覧に戻る</Link>
    </div>
  );
  if (!opportunity) return null;

  const currentPhaseId = opportunity.phaseCode;

  // フェーズ別アクションログのフィルタ
  const filteredActionLogs = actionLogs;

  // 提案金額計算（プロトタイプ準拠）
  const lineItems = opportunity.lineItems ?? [];
  const sectorId = opportunity.sector?.id ?? opportunity.sectorId;

  const calcProposedAmount = (item: LineItem) => {
    const mp = Number(item.monthlyPrice ?? 0);
    const disc = Number(item.discount ?? 0);
    const qty = item.quantity ?? 1;
    const proposedPrice = mp - disc;
    const startD = item.startDate;
    const endD = item.endDate;
    const months = getMonthsBetween(startD, endD);
    const monthCount = months.length > 0 ? months.length : 1;
    return Math.round(proposedPrice * monthCount * qty);
  };

  const totalProposedAmount = lineItems.reduce((sum, item) => sum + calcProposedAmount(item), 0);

  // 加重平均RR
  const calcWeightedAvgRR = (): number | null => {
    const items = lineItems.filter(i => i.rr != null);
    if (items.length === 0) return null;
    let totalWeight = 0;
    let weightedSum = 0;
    items.forEach(item => {
      const tp = Number(item.targetPrice ?? 0);
      const qty = item.quantity ?? 1;
      const weight = tp * qty;
      weightedSum += Number(item.rr ?? 0) * weight;
      totalWeight += weight;
    });
    return totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) / 100 : null;
  };
  const avgRR = calcWeightedAvgRR();

  // 見込み金額
  const expectedAmount = opportunity.expectedAmount && opportunity.probability
    ? Number(opportunity.expectedAmount) * (opportunity.probability / 100)
    : null;

  return (
    <div className="detail-page">
      {/* ========== トースト通知 ========== */}
      <div className="toast-container">
        {toasts.map(t => (
          <Toast key={t.id} message={t.message} type={t.type} onClose={() => removeToast(t.id)} />
        ))}
      </div>

      {/* ========== タイトルバー ========== */}
      <header className="title-bar">
        <div className="title-bar-left">
          <span className="page-type-label">
            <i className="fas fa-handshake" /> 商談詳細
          </span>
        </div>
        <div className="title-bar-center">
          <span className="record-number">{opportunity.opportunityNo}</span>
          <h1>
            {summaryEditing ? (
              <input
                className="title-input"
                type="text"
                value={editForm.name ?? opportunity.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                placeholder="商談名を入力"
              />
            ) : (
              <span className="title-view">{opportunity.name}</span>
            )}
          </h1>
        </div>
        <div className="title-bar-right">
          {canEdit && (
            <button
              className={`btn btn-title-action edit-block-btn${summaryEditing ? ' editing' : ''}`}
              onClick={toggleSummaryEdit}
              title={summaryEditing ? '保存' : 'サマリー編集'}
              disabled={saving || (!summaryEditing && (dealInfoEditing || lineItemEditing))}
            >
              <i className={`fas ${summaryEditing ? 'fa-save' : 'fa-pencil-alt'}`} />
            </button>
          )}
          <Link href="/opportunities" className="btn btn-title-action" title="一覧に戻る">
            <i className="fas fa-arrow-left" />
          </Link>
        </div>
      </header>

      {/* ========== ページレイアウト ========== */}
      <div className="opp-layout">
        {/* メインエリア */}
        <div className="opp-main-area">

          {/* ========== サマリーバー ========== */}
          <div className="summary-bar">
            <div className="summary-grid">
              <div className="summary-row">
                <div className="summary-item large">
                  <span className="label">取引先</span>
                  {summaryEditing ? (
                    <select
                      className="summary-select summary-edit"
                      value={editForm.accountCode ?? opportunity.accountCode}
                      onChange={(e) => setEditForm({ ...editForm, accountCode: e.target.value })}
                    >
                      <option value="">選択してください</option>
                      {masterAccounts.map((a) => (
                        <option key={a.accountCode ?? a.id} value={a.accountCode ?? a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="value summary-view">{opportunity.account?.name ?? '-'}</span>
                  )}
                </div>
                <div className="summary-item large">
                  <span className="label">エンドユーザー</span>
                  {summaryEditing ? (
                    <select
                      className="summary-select summary-edit"
                      value={editForm.endUserAccountCode ?? ''}
                      onChange={(e) => setEditForm({ ...editForm, endUserAccountCode: e.target.value })}
                    >
                      <option value="">選択してください</option>
                      {masterAccounts.map((a) => (
                        <option key={a.accountCode ?? a.id} value={a.accountCode ?? a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="value summary-view">{opportunity.endUser?.name ?? '-'}</span>
                  )}
                </div>
                <div className="summary-item">
                  <span className="label">担当者</span>
                  {summaryEditing ? (
                    <select
                      className="summary-select summary-edit"
                      value={editForm.opportunityOwnerId ?? ''}
                      onChange={(e) => setEditForm({ ...editForm, opportunityOwnerId: e.target.value })}
                    >
                      <option value="">選択してください</option>
                      {masterMembers.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="value summary-view">{opportunity.opportunityOwner?.name ?? '-'}</span>
                  )}
                </div>
                <div className="summary-item">
                  <span className="label">セクター</span>
                  {summaryEditing ? (
                    <select
                      className="summary-select summary-select-sm summary-edit"
                      value={editForm.sectorId ?? ''}
                      onChange={(e) => setEditForm({ ...editForm, sectorId: e.target.value })}
                    >
                      <option value="">選択</option>
                      {masterSectors.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="value summary-view">{opportunity.sector?.name ?? '-'}</span>
                  )}
                </div>
              </div>
              <div className="summary-row">
                <div className="summary-item">
                  <span className="label">受注金額</span>
                  {summaryEditing ? (
                    <input
                      className="summary-input summary-edit"
                      type="number"
                      min={0}
                      value={editForm.expectedAmount ?? Number(opportunity.actualAmount ?? opportunity.expectedAmount ?? 0)}
                      onChange={(e) => setEditForm({ ...editForm, expectedAmount: Number(e.target.value) })}
                      style={{ width: '120px', textAlign: 'right' }}
                    />
                  ) : (
                    <span className="value money">{formatCurrency(Object.keys(editingRevenues).length > 0 ? Object.values(editingRevenues).reduce((s, v) => s + v, 0) : (opportunity.actualAmount ?? opportunity.expectedAmount))}</span>
                  )}
                </div>
                <div className="summary-item">
                  <span className="label">提案金額</span>
                  <span className="value money">{formatCurrency(totalProposedAmount || null)}</span>
                </div>
                <div className="summary-item">
                  <span className="label">見込み金額</span>
                  <span className="value money">{formatCurrency(expectedAmount)}</span>
                </div>
                <div className="summary-item">
                  <span className="label">確度</span>
                  <span className="value">
                    {opportunity.probability != null ? `${opportunity.probability}%` : '-'}
                  </span>
                </div>
                <div className="summary-item">
                  <span className="label">平均RR</span>
                  <span className="value">{avgRR != null ? avgRR.toFixed(2) : '-'}</span>
                </div>
                <div className="summary-item">
                  <span className="label">受注予定日</span>
                  <span className="value">{formatDate(opportunity.expectedCloseDate)}</span>
                </div>
              </div>
            </div>
          </div>


          {/* ========== フェーズセクション ========== */}
          <div className={`phase-section ${phasePanelOpen ? 'panel-open' : ''}`}>
            <div className="phase-header">
              <button
                className="phase-toggle-btn"
                onClick={() => setPhasePanelOpen(!phasePanelOpen)}
              >
                <i className="fas fa-chevron-right" />
              </button>
              <div className="phase-track" ref={phaseTrackRef}>
                {OPPORTUNITY_PHASES.map((phase) => {
                  let statusClass = '';
                  if (phase.id < currentPhaseId) statusClass = 'completed';
                  else if (phase.id === currentPhaseId) statusClass = 'current';
                  else statusClass = 'pending';
                  const isSelected = phase.id === selectedPhaseId;
                  return (
                    <div
                      key={phase.id}
                      className={`phase-arrow ${statusClass} ${isSelected ? 'selected' : ''}`}
                      onClick={() => handleSelectPhase(phase.id)}
                    >
                      <div className="phase-content">
                        <span className="phase-num">{phase.id}</span>
                        <span className="phase-text">{phase.name}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="phase-actions">
                <button
                  className="btn btn-phase-complete"
                  disabled={currentPhaseId >= 8 || opportunity.isClosed}
                  onClick={completeCurrentPhase}
                >
                  <i className="fas fa-check" />{' '}
                  {currentPhaseId >= 8 ? '完了済み' : '現フェーズ完了'}
                </button>
                <button
                  className="btn btn-phase-settings"
                  onClick={openPhaseSettingsModal}
                  title="フェーズ設定"
                >
                  <i className="fas fa-cog" />
                </button>
              </div>
            </div>

            {/* フェーズパネル */}
            <div className="phase-panel">
              <div className="phase-panel-wrapper">
                <div className="phase-panel-box">
                  <div className="phase-panel-content">
                    {/* 左: アクションログ一覧 */}
                    <div className="panel-left">
                      <div className="panel-section-header">
                        <h3>アクションログ一覧</h3>
                        {canEdit && (
                          <button className="btn btn-sm btn-primary" onClick={openActionLogModal}>
                            <i className="fas fa-plus" /> 追加
                          </button>
                        )}
                      </div>
                      <div className="panel-action-log-list">
                        {filteredActionLogs.length === 0 ? (
                          <div className="no-data">
                            <i className="fas fa-clipboard-list" />
                            <p>アクションログはありません</p>
                          </div>
                        ) : (
                          filteredActionLogs.map((log) => (
                            <div
                              key={log.id}
                              className={`panel-log-item${selectedLogId === log.id ? ' selected' : ''}`}
                              onClick={() => selectActionLog(log.id)}
                            >
                              <div className="log-summary">
                                <div className="log-header">
                                  <span className="log-type-badge">
                                    {ACTION_TYPE_LABELS[log.actionType] ?? log.actionType}
                                  </span>
                                  <span className="log-title">
                                    {log.content ? log.content.substring(0, 30) : '-'}
                                  </span>
                                  {(log.attachments?.length ?? 0) > 0 && (
                                    <i className="fas fa-paperclip log-attach-icon" title="添付あり" />
                                  )}
                                </div>
                                <div className="log-meta">
                                  <span><i className="fas fa-calendar-alt" />{formatDateTime(log.actionDate)}</span>
                                  <span><i className="fas fa-user" />{log.createdBy?.name ?? '-'}</span>
                                </div>
                                {log.nextAction && (
                                  <div className="log-next-action-preview">
                                    <i className="fas fa-arrow-right" />
                                    <span>{log.nextAction.substring(0, 40)}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                    {/* 右: 詳細パネル / フェーズタスク */}
                    <div className={`panel-right ${selectedLogId && !logDetailCollapsed ? 'log-detail-open' : ''}`}>
                      {selectedLogId && !logDetailCollapsed ? (
                        <LogDetailPanel
                          log={actionLogs.find(l => l.id === selectedLogId)!}
                          viewMode={logViewMode}
                          editForm={editingLogForm}
                          canEdit={canEdit}
                          onCollapse={() => setLogDetailCollapsed(true)}
                          onToggleMode={toggleLogViewMode}
                          onEditFormChange={setEditingLogForm}
                          onSave={() => updateActionLog(selectedLogId)}
                          onAddAttachment={(name, url) => addAttachmentUrl(selectedLogId, name, url)}
                          onDeleteAttachment={(attId) => deleteAttachment(selectedLogId, attId)}
                          actionTypeLabels={ACTION_TYPE_LABELS}
                        />
                      ) : (
                        <>
                          <div className="panel-section-header">
                            <h3>このフェーズでのアクション</h3>
                            {selectedLogId && logDetailCollapsed && (
                              <button
                                className="btn btn-sm btn-outline"
                                onClick={() => setLogDetailCollapsed(false)}
                                title="アクションログ詳細を展開"
                              >
                                <i className="fas fa-expand-alt" /> ログ詳細
                              </button>
                            )}
                          </div>
                          <div className="phase-tasks-view">
                            <div className="phase-tasks-content">
                              <PhaseTaskList phaseId={selectedPhaseId} />
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ========== メインコンテンツ ========== */}
          <div className="main-container">
            <div className="left-column">
              <div className="scroll-area">

                {/* ---- 商談情報ブロック ---- */}
                <section className={`block collapsible ${dealInfoCollapsed ? 'collapsed' : ''}`}>
                  <div
                    className="block-header"
                    onClick={() => setDealInfoCollapsed(!dealInfoCollapsed)}
                  >
                    <div className="block-title">
                      <button className="toggle-btn">
                        <i className="fas fa-chevron-down" />
                      </button>
                      <h2><i className="fas fa-briefcase" /> 商談情報</h2>
                    </div>
                    {canEdit && (
                      <button
                        className={`edit-block-btn${dealInfoEditing ? ' editing' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleDealInfoEdit();
                        }}
                        title={dealInfoEditing ? '保存' : '商談情報を編集'}
                        disabled={saving || (!dealInfoEditing && (summaryEditing || lineItemEditing))}
                      >
                        <i className={`fas ${dealInfoEditing ? 'fa-save' : 'fa-pencil-alt'}`} />
                      </button>
                    )}
                  </div>
                  <div className="block-content">
                    {/* タブ */}
                    <div className="deal-info-tabs">
                      <button
                        className={`deal-info-tab ${dealInfoTab === 'deal-info' ? 'active' : ''}`}
                        onClick={() => setDealInfoTab('deal-info')}
                      >商談情報</button>
                      <button
                        className={`deal-info-tab ${dealInfoTab === 'monthly-revenue' ? 'active' : ''}`}
                        onClick={() => setDealInfoTab('monthly-revenue')}
                      >月別売上</button>
                      <button
                        className={`deal-info-tab ${dealInfoTab === 'confirmation' ? 'active' : ''}`}
                        onClick={() => setDealInfoTab('confirmation')}
                      >確認</button>
                      {opportunity.lostReason && (
                        <button
                          className={`deal-info-tab ${dealInfoTab === 'lost-reason' ? 'active' : ''}`}
                          onClick={() => setDealInfoTab('lost-reason')}
                          style={{ color: '#d32f2f' }}
                        >失注理由</button>
                      )}
                    </div>

                    {/* 商談情報タブ */}
                    <div style={{ display: dealInfoTab === 'deal-info' ? 'block' : 'none' }}>
                        {/* プロジェクト概要 */}
                        <div className="field" style={{ marginBottom: 14 }}>
                          <label>プロジェクト概要</label>
                          <textarea
                            className="info-input"
                            rows={3}
                            value={dealInfoEditing ? (editForm.description ?? '') : (opportunity.description ?? '')}
                            disabled={!dealInfoEditing}
                            onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                            placeholder="プロジェクトの概要を入力"
                          />
                        </div>

                        {/* 基本情報グリッド */}
                        <div className="form-grid-3">
                          <div className="field">
                            <label>Tier</label>
                            {dealInfoEditing ? (
                              <select
                                className="info-select"
                                value={editForm.tierId ?? ''}
                                onChange={(e) => setEditForm({ ...editForm, tierId: e.target.value })}
                              >
                                <option value="">選択してください</option>
                                {masterTiers.map((t) => (
                                  <option key={t.id} value={t.id}>{t.name}</option>
                                ))}
                              </select>
                            ) : (
                              <span className="info-readonly-value">{opportunity.tier?.name ?? '-'}</span>
                            )}
                          </div>
                          <div className="field">
                            <label>商談タイプ</label>
                            {dealInfoEditing ? (
                              <select
                                className="info-select"
                                value={editForm.dealTypeId ?? ''}
                                onChange={(e) => setEditForm({ ...editForm, dealTypeId: e.target.value })}
                              >
                                <option value="">選択してください</option>
                                {masterDealTypes.map((d) => (
                                  <option key={d.id} value={d.id}>{d.name}</option>
                                ))}
                              </select>
                            ) : (
                              <span className="info-readonly-value">{opportunity.dealType?.name ?? '-'}</span>
                            )}
                          </div>
                          <div className="field">
                            <label>契約形態</label>
                            {dealInfoEditing ? (
                              <select
                                className="info-select"
                                value={editForm.contractTypeId ?? ''}
                                onChange={(e) => setEditForm({ ...editForm, contractTypeId: e.target.value })}
                              >
                                <option value="">選択してください</option>
                                {masterContractTypes.map((c) => (
                                  <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                              </select>
                            ) : (
                              <span className="info-readonly-value">{opportunity.contractType?.name ?? '-'}</span>
                            )}
                          </div>
                          <div className="field">
                            <label>受注予定日</label>
                            {dealInfoEditing ? (
                              <input
                                className="info-input"
                                type="date"
                                value={editForm.expectedCloseDate ?? ''}
                                onChange={(e) => setEditForm({ ...editForm, expectedCloseDate: e.target.value })}
                              />
                            ) : (
                              <span className="info-readonly-value">{formatDate(opportunity.expectedCloseDate)}</span>
                            )}
                          </div>
                          <div className="field">
                            <label>契約開始日</label>
                            {dealInfoEditing ? (
                              <input
                                className="info-input"
                                type="date"
                                value={editForm.startDate ?? ''}
                                onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })}
                              />
                            ) : (
                              <span className="info-readonly-value">{formatDate(opportunity.startDate)}</span>
                            )}
                          </div>
                          <div className="field">
                            <label>契約終了日</label>
                            {dealInfoEditing ? (
                              <input
                                className="info-input"
                                type="date"
                                value={editForm.endDate ?? ''}
                                onChange={(e) => setEditForm({ ...editForm, endDate: e.target.value })}
                              />
                            ) : (
                              <span className="info-readonly-value">{formatDate(opportunity.endDate)}</span>
                            )}
                          </div>
                        </div>

                        {/* 提案チーム・PM・取引先担当者 */}
                        <div className="form-grid-3" style={{ marginTop: 10 }}>
                          {/* 提案チーム */}
                          <div className="field">
                            <label>提案チーム</label>
                            <div className={`tag-input-container ${!dealInfoEditing ? 'disabled' : ''}`}>
                              <div className="tag-input-tags">
                                {(opportunity.teamMembers ?? []).map((tm) => (
                                  <span key={tm.memberId} className="tag-chip">
                                    <span className="tag-chip-name">{tm.member.name}</span>
                                    {dealInfoEditing && (
                                      <span className="tag-remove" onClick={() => removeTeamMember(tm.memberId)}>&times;</span>
                                    )}
                                  </span>
                                ))}
                              </div>
                              {dealInfoEditing && (
                                <div>
                                  <input
                                    type="text"
                                    className="tag-input-search"
                                    placeholder="名前で検索..."
                                    value={teamSearchQuery}
                                    onChange={(e) => { setTeamSearchQuery(e.target.value); setTeamDropdownOpen(e.target.value.length > 0); }}
                                    onFocus={() => { if (teamSearchQuery.length > 0) setTeamDropdownOpen(true); }}
                                    onBlur={() => setTimeout(() => setTeamDropdownOpen(false), 200)}
                                  />
                                  {teamDropdownOpen && (
                                    <div className="tag-input-dropdown">
                                      {masterMembers
                                        .filter(m => !(opportunity.teamMembers ?? []).some(tm => tm.memberId === m.id))
                                        .filter(m => m.name.toLowerCase().includes(teamSearchQuery.toLowerCase()))
                                        .slice(0, 10)
                                        .map(m => (
                                          <div key={m.id} className="tag-input-dropdown-item" onMouseDown={() => addTeamMember(m.id)}>
                                            {m.name}
                                          </div>
                                        ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* PM */}
                          <div className="field">
                            <label>PM</label>
                            {dealInfoEditing ? (
                              <select
                                className="info-select"
                                value={editForm.pmId ?? ''}
                                onChange={(e) => setEditForm({ ...editForm, pmId: e.target.value })}
                              >
                                <option value="">選択してください</option>
                                {masterMembers.map((m) => (
                                  <option key={m.id} value={m.id}>{m.name}</option>
                                ))}
                              </select>
                            ) : (
                              <span className="info-readonly-value">{opportunity.pm?.name ?? '-'}</span>
                            )}
                          </div>

                          {/* 取引先担当者 */}
                          <div className="field">
                            <label>取引先担当者</label>
                            <div className={`tag-input-container ${!dealInfoEditing ? 'disabled' : ''}`}>
                              <div className="tag-input-tags">
                                {(opportunity.contacts ?? []).map((oc) => (
                                  <span key={oc.contactId} className="tag-chip">
                                    <span className="tag-chip-name">{oc.contact.name}</span>
                                    {dealInfoEditing && (
                                      <span className="tag-remove" onClick={() => removeOppContact(oc.contactId)}>&times;</span>
                                    )}
                                  </span>
                                ))}
                              </div>
                              {dealInfoEditing && (
                                <div>
                                  <input
                                    type="text"
                                    className="tag-input-search"
                                    placeholder="担当者名で検索..."
                                    value={contactSearchQuery}
                                    onChange={(e) => { setContactSearchQuery(e.target.value); setContactDropdownOpen(e.target.value.length > 0); }}
                                    onFocus={() => { if (contactSearchQuery.length > 0) setContactDropdownOpen(true); }}
                                    onBlur={() => setTimeout(() => setContactDropdownOpen(false), 200)}
                                  />
                                  {contactDropdownOpen && (
                                    <div className="tag-input-dropdown">
                                      {accountContacts
                                        .filter(c => !(opportunity.contacts ?? []).some(oc => oc.contactId === c.id))
                                        .filter(c => c.name.toLowerCase().includes(contactSearchQuery.toLowerCase()))
                                        .slice(0, 10)
                                        .map(c => (
                                          <div key={c.id} className="tag-input-dropdown-item" onMouseDown={() => addOppContact(c.id)}>
                                            {c.name}{c.title ? ` (${c.title})` : ''}
                                          </div>
                                        ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* BANT評価セクション */}
                        <div className="bantc-section">
                          <div className="bantc-grid-4">
                            <BantcBox letter="B" title="Budget（予算）"
                              value={dealInfoEditing ? (editForm.bantcB ?? '') : (opportunity.bantcB ?? '-')}
                              disabled={!dealInfoEditing}
                              onChange={(val) => setEditForm({ ...editForm, bantcB: val })} />
                            <BantcBox letter="A" title="Authority（決裁者）"
                              value={dealInfoEditing ? (editForm.bantcA ?? '') : (opportunity.bantcA ?? '-')}
                              disabled={!dealInfoEditing}
                              onChange={(val) => setEditForm({ ...editForm, bantcA: val })} />
                            <BantcBox letter="N" title="Needs（ニーズ）"
                              value={dealInfoEditing ? (editForm.bantcN ?? '') : (opportunity.bantcN ?? '-')}
                              disabled={!dealInfoEditing}
                              onChange={(val) => setEditForm({ ...editForm, bantcN: val })} />
                            <BantcBox letter="T" title="Timeline（時期）"
                              value={dealInfoEditing ? (editForm.bantcT ?? '') : (opportunity.bantcT ?? '-')}
                              disabled={!dealInfoEditing}
                              onChange={(val) => setEditForm({ ...editForm, bantcT: val })} />
                          </div>
                          <div className="bantc-bottom-row">
                            <BantcBox letter="C" title="Competitor（競合）"
                              value={dealInfoEditing ? (editForm.bantcC ?? '') : (opportunity.bantcC ?? '-')}
                              letterClass="c" wide disabled={!dealInfoEditing}
                              onChange={(val) => setEditForm({ ...editForm, bantcC: val })} />
                            <BantcBox letter="備" title="備考"
                              value={dealInfoEditing ? (editForm.notes ?? '') : (opportunity.notes ?? '-')}
                              letterClass="note" wide disabled={!dealInfoEditing}
                              onChange={(val) => setEditForm({ ...editForm, notes: val })} />
                          </div>
                        </div>
                    </div>

                    {/* 月別売上タブ */}
                    <div style={{ display: dealInfoTab === 'monthly-revenue' ? 'block' : 'none' }}>
                      {/* 契約期間 */}
                      <div className="form-grid-3" style={{ marginBottom: 10 }}>
                        <div className="field">
                          <label>契約開始日</label>
                          {dealInfoEditing ? (
                            <input
                              className="info-input"
                              type="date"
                              value={editForm.startDate ?? ''}
                              onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })}
                            />
                          ) : (
                            <span className="info-readonly-value">{formatDate(opportunity.startDate)}</span>
                          )}
                        </div>
                        <div className="field">
                          <label>契約終了日</label>
                          {dealInfoEditing ? (
                            <input
                              className="info-input"
                              type="date"
                              value={editForm.endDate ?? ''}
                              onChange={(e) => setEditForm({ ...editForm, endDate: e.target.value })}
                            />
                          ) : (
                            <span className="info-readonly-value">{formatDate(opportunity.endDate)}</span>
                          )}
                        </div>
                        <div className="field">
                          <label>受注金額</label>
                          <span className="info-readonly-value">{formatCurrency(opportunity.expectedAmount)}</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <label style={{ fontSize: 11, color: '#666' }}>表示開始月:</label>
                          <select
                            value={revenueBaseMonth}
                            onChange={(e) => setRevenueBaseMonth(e.target.value)}
                            style={{ padding: '4px 8px', fontSize: 12, border: '1px solid #ddd', borderRadius: 4 }}
                          >
                            {(() => {
                              const now = new Date();
                              const options: { value: string; label: string }[] = [];
                              for (let i = -3; i <= 12; i++) {
                                const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
                                const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                                options.push({ value: val, label: `${d.getFullYear()}年${d.getMonth() + 1}月` });
                              }
                              return options.map(o => <option key={o.value} value={o.value}>{o.label}</option>);
                            })()}
                          </select>
                          <label style={{ fontSize: 11, color: '#666', marginLeft: 8 }}>表示月数:</label>
                          <select
                            value={revenueMonthCount}
                            onChange={(e) => setRevenueMonthCount(parseInt(e.target.value))}
                            style={{ padding: '4px 8px', fontSize: 12, border: '1px solid #ddd', borderRadius: 4 }}
                          >
                            {[3, 6, 9, 12].map(n => <option key={n} value={n}>{n}ヶ月</option>)}
                          </select>
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button className="btn btn-xs btn-primary" onClick={distributeRevenue} disabled={!dealInfoEditing}>
                            <i className="fas fa-arrow-down" /> 均等分配
                          </button>
                          <button className="btn btn-xs btn-ghost" onClick={pullFromLineItems} disabled={!dealInfoEditing}>
                            <i className="fas fa-arrow-up" /> 明細反映
                          </button>
                        </div>
                      </div>
                      {(() => {
                        const displayMonths = getDisplayMonths(revenueBaseMonth, revenueMonthCount);
                        const revMap = dealInfoEditing ? editingRevenues : (() => {
                          const m: Record<string, number> = {};
                          monthlyRevenues.forEach(r => { m[r.yearMonth] = Number(r.amount); });
                          return m;
                        })();
                        const total = Object.values(dealInfoEditing ? editingRevenues : (() => {
                          const m: Record<string, number> = {};
                          monthlyRevenues.forEach(r => { m[r.yearMonth] = Number(r.amount); });
                          return m;
                        })()).reduce((s, v) => s + v, 0);

                        return (
                          <div style={{ overflowX: 'auto' }}>
                            <table className="line-items-table" style={{ fontSize: 12, minWidth: 'auto' }}>
                              <thead>
                                <tr>
                                  <th style={{ position: 'sticky', left: 0, background: '#f5f5f5', zIndex: 1, minWidth: 70 }}>項目</th>
                                  <th style={{ minWidth: 110, textAlign: 'right', fontWeight: 'bold' }}>合計</th>
                                  {displayMonths.map(m => {
                                    const d = new Date(m + '-01');
                                    return <th key={m} style={{ minWidth: 100, textAlign: 'right' }}>{d.getFullYear()}年<br />{d.getMonth() + 1}月</th>;
                                  })}
                                </tr>
                              </thead>
                              <tbody>
                                <tr>
                                  <td style={{ position: 'sticky', left: 0, background: '#fff', zIndex: 1, fontWeight: 500 }}>売上金額</td>
                                  <td style={{ textAlign: 'right', fontFamily: 'monospace', fontWeight: 'bold', padding: '4px 6px' }}>
                                    {formatCurrency(total > 0 ? total : null)}
                                  </td>
                                  {displayMonths.map(m => (
                                    <td key={m} style={{ textAlign: 'right', padding: '4px 6px' }}>
                                      {dealInfoEditing ? (
                                        <input
                                          type="number"
                                          min={0}
                                          value={editingRevenues[m] ?? 0}
                                          onChange={(e) => {
                                            const val = parseInt(e.target.value) || 0;
                                            const newRevs = { ...editingRevenues, [m]: val };
                                            setEditingRevenues(newRevs);
                                          }}
                                          style={{ width: '100%', textAlign: 'right', fontSize: 12, padding: '4px', border: '1px solid #bbdefb', borderRadius: 3 }}
                                        />
                                      ) : (
                                        <span style={{ fontFamily: 'monospace' }}>{formatCurrency(revMap[m] || null)}</span>
                                      )}
                                    </td>
                                  ))}
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        );
                      })()}
                    </div>

                    {/* 確認タブ */}
                    <div style={{ display: dealInfoTab === 'confirmation' ? 'block' : 'none' }}>
                      <div className="form-grid-3" style={{ marginBottom: 0 }}>
                        <div className="field">
                          <label>参照元案件No</label>
                          <span className="info-readonly-value">{opportunity.sourceProjectNo ?? '-'}</span>
                        </div>
                        <div className="field">
                          <label>最終アクション日時</label>
                          <span className="info-readonly-value">
                            {opportunity.lastActionDate
                              ? `${opportunity.lastActionDate}${opportunity.lastActionTime ? ` ${opportunity.lastActionTime}` : ''}`
                              : '-'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 失注理由タブ */}
                    {opportunity.lostReason && (
                      <div style={{ display: dealInfoTab === 'lost-reason' ? 'block' : 'none' }}>
                        <div className="form-grid-3" style={{ marginBottom: 0 }}>
                          <div className="field" style={{ gridColumn: '1 / -1' }}>
                            <label>失注理由</label>
                            <span className="info-readonly-value">{opportunity.lostReason.name}</span>
                          </div>
                          <div className="field" style={{ gridColumn: '1 / -1' }}>
                            <label>失注理由詳細</label>
                            <span className="info-readonly-value">{opportunity.lostReasonDetail ?? '-'}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </section>

                {/* ---- 明細情報ブロック ---- */}
                <section className={`block collapsible ${lineItemsCollapsed ? 'collapsed' : ''}`}>
                  <div
                    className="block-header"
                    onClick={() => setLineItemsCollapsed(!lineItemsCollapsed)}
                  >
                    <div className="block-title">
                      <button className="toggle-btn">
                        <i className="fas fa-chevron-down" />
                      </button>
                      <h2><i className="fas fa-list-alt" /> 明細情報</h2>
                    </div>
                    {canEdit && (
                      <button
                        className={`edit-block-btn${lineItemEditing ? ' editing' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleLineItemEdit();
                        }}
                        title={lineItemEditing ? '保存' : '明細編集'}
                        disabled={saving || (!lineItemEditing && (summaryEditing || dealInfoEditing))}
                      >
                        <i className={`fas ${lineItemEditing ? 'fa-save' : 'fa-pencil-alt'}`} />
                      </button>
                    )}
                  </div>
                  <div className="block-content">
                    {/* アクションバー */}
                    <div className="line-items-action-bar">
                      <div className="line-items-actions-left">
                        {lineItemEditing && (
                          <>
                            <button className="btn btn-xs btn-primary" onClick={addLineItem}>
                              <i className="fas fa-plus" /> 追加
                            </button>
                            <button className="btn btn-xs btn-danger" onClick={deleteSelectedLineItems} disabled={selectedLineNumbers.length === 0}>
                              <i className="fas fa-trash" /> 削除
                            </button>
                          </>
                        )}
                      </div>
                      <div className="line-items-summary">
                        <span className="summary-stat">
                          明細: <strong>{lineItemEditing ? editingLineItems.length : lineItems.length}</strong>件
                        </span>
                        <span className="summary-stat">
                          提案金額合計: <strong className="money">{formatCurrency(totalProposedAmount || null)}</strong>
                        </span>
                      </div>
                    </div>

                    {/* タブ */}
                    <div className="line-item-tabs">
                      <button
                        className={`line-item-tab ${lineItemTab === 'overview' ? 'active' : ''}`}
                        onClick={() => setLineItemTab('overview')}
                      >明細概要</button>
                      <button
                        className={`line-item-tab ${lineItemTab === 'utilization' ? 'active' : ''}`}
                        onClick={() => setLineItemTab('utilization')}
                      >月別稼働率</button>
                    </div>

                    {/* 明細概要タブ */}
                    {lineItemTab === 'overview' && (
                      <div className="line-items-table-wrapper">
                        <table className="line-items-table">
                          <thead>
                            <tr>
                              {lineItemEditing && <th style={{ width: 30 }}><input type="checkbox" onChange={(e) => {
                                const items = lineItemEditing ? editingLineItems : lineItems;
                                setSelectedLineNumbers(e.target.checked ? items.map(i => i.lineNumber) : []);
                              }} /></th>}
                              <th className="col-lineno">明細No</th>
                              <th className="col-class">クラス</th>
                              <th className="col-member">メンバー</th>
                              <th className="col-qty">数量</th>
                              <th className="col-target-price">目標単価</th>
                              <th style={{ width: 60 }}>RR</th>
                              <th className="col-price">月単価</th>
                              <th className="col-discount">値引き</th>
                              <th style={{ width: 80 }}>提案単価</th>
                              <th className="col-proposed-amount">提案金額</th>
                              <th className="col-start">開始予定</th>
                              <th className="col-end">終了予定</th>
                            </tr>
                          </thead>
                          <tbody>
                            {lineItemEditing ? (
                              editingLineItems.length === 0 ? (
                                <tr><td colSpan={14} style={{ padding: '30px', textAlign: 'center', color: '#888' }}>明細データはありません</td></tr>
                              ) : (
                                editingLineItems.map((item) => {
                                  const mp = Number(item.monthlyPrice ?? 0);
                                  const disc = Number(item.discount ?? 0);
                                  const proposedPrice = mp - disc;
                                  const months = getMonthsBetween(item.startDate, item.endDate);
                                  const monthCount = months.length > 0 ? months.length : 1;
                                  const proposedAmount = Math.round(proposedPrice * monthCount * (item.quantity ?? 1));
                                  return (
                                    <tr key={item.lineNumber}>
                                      <td><input type="checkbox" checked={selectedLineNumbers.includes(item.lineNumber)} onChange={(e) => {
                                        setSelectedLineNumbers(e.target.checked ? [...selectedLineNumbers, item.lineNumber] : selectedLineNumbers.filter(n => n !== item.lineNumber));
                                      }} /></td>
                                      <td className="col-lineno">{item.lineNumber}</td>
                                      <td><select value={item.classId ?? ''} onChange={(e) => updateEditingItem(item.lineNumber, 'classId', e.target.value || null)} style={{ width: '100%', fontSize: 12 }}>
                                        <option value="">選択</option>
                                        {masterClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                      </select></td>
                                      <td><select value={item.memberId ?? ''} onChange={(e) => updateEditingItem(item.lineNumber, 'memberId', e.target.value || null)} style={{ width: '100%', fontSize: 12 }}>
                                        <option value="">未定</option>
                                        {masterMembers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                                      </select></td>
                                      <td><input type="number" min={1} value={item.quantity ?? 1} onChange={(e) => updateEditingItem(item.lineNumber, 'quantity', parseInt(e.target.value) || 1)} style={{ width: 50, textAlign: 'right', fontSize: 12 }} /></td>
                                      <td className="col-target-price">{formatCurrency(item.targetPrice)}</td>
                                      <td><input type="number" step="0.01" min={0} max={10} value={item.rr ?? ''} onChange={(e) => updateEditingItem(item.lineNumber, 'rr', parseFloat(e.target.value) || 0)} style={{ width: 55, textAlign: 'right', fontSize: 12 }} /></td>
                                      <td><input type="number" min={0} value={item.monthlyPrice ?? ''} onChange={(e) => updateEditingItem(item.lineNumber, 'monthlyPrice', parseInt(e.target.value) || 0)} style={{ width: 90, textAlign: 'right', fontSize: 12 }} /></td>
                                      <td><input type="number" min={0} value={item.discount ?? 0} onChange={(e) => updateEditingItem(item.lineNumber, 'discount', parseInt(e.target.value) || 0)} style={{ width: 70, textAlign: 'right', fontSize: 12 }} /></td>
                                      <td style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: 12 }}>{formatCurrency(proposedPrice > 0 ? proposedPrice : null)}</td>
                                      <td className="col-proposed-amount">{formatCurrency(proposedAmount > 0 ? proposedAmount : null)}</td>
                                      <td><input type="date" value={item.startDate ?? ''} onChange={(e) => updateEditingItem(item.lineNumber, 'startDate', e.target.value)} style={{ fontSize: 11 }} /></td>
                                      <td><input type="date" value={item.endDate ?? ''} onChange={(e) => updateEditingItem(item.lineNumber, 'endDate', e.target.value)} style={{ fontSize: 11 }} /></td>
                                    </tr>
                                  );
                                })
                              )
                            ) : (
                              lineItems.length === 0 ? (
                                <tr><td colSpan={13} style={{ padding: '30px', textAlign: 'center', color: '#888' }}>明細データはありません</td></tr>
                              ) : (
                                lineItems.map((item) => {
                                  const proposedAmount = calcProposedAmount(item);
                                  const mp = Number(item.monthlyPrice ?? 0);
                                  const disc = Number(item.discount ?? 0);
                                  const proposedPrice = mp - disc;
                                  return (
                                    <tr key={item.lineNumber}>
                                      <td className="col-lineno">{item.lineNumber}</td>
                                      <td className="col-class">{item.class?.name ?? '-'}</td>
                                      <td className="col-member">{item.member?.name ?? '-'}</td>
                                      <td className="col-qty">{item.quantity}</td>
                                      <td className="col-target-price">{formatCurrency(item.targetPrice)}</td>
                                      <td style={{ textAlign: 'right', fontFamily: 'monospace' }}>{item.rr != null ? Number(item.rr).toFixed(2) : '-'}</td>
                                      <td className="col-price">{formatCurrency(item.monthlyPrice)}</td>
                                      <td className="col-discount">{formatCurrency(item.discount)}</td>
                                      <td style={{ textAlign: 'right', fontFamily: 'monospace' }}>{formatCurrency(proposedPrice > 0 ? proposedPrice : null)}</td>
                                      <td className="col-proposed-amount">{formatCurrency(proposedAmount > 0 ? proposedAmount : null)}</td>
                                      <td className="col-start">{formatDate(item.startDate)}</td>
                                      <td className="col-end">{formatDate(item.endDate)}</td>
                                    </tr>
                                  );
                                })
                              )
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* 月別稼働率タブ */}
                    {lineItemTab === 'utilization' && (
                      <div className="no-data">
                        <i className="fas fa-calendar-alt" />
                        <p>月別稼働率データはまだありません</p>
                      </div>
                    )}
                  </div>
                </section>

                {/* ---- 添付ファイル一覧ブロック ---- */}
                <section className="block">
                  <div className="block-header">
                    <h3><i className="fas fa-paperclip" /> 添付ファイル一覧</h3>
                  </div>
                  <div className="block-body">
                    {(() => {
                      const allAttachments = actionLogs.flatMap(log =>
                        (log.attachments ?? []).map(att => ({
                          ...att,
                          actionType: log.actionType,
                          actionDate: log.actionDate,
                          logContent: log.content?.substring(0, 30) ?? '-',
                        }))
                      );
                      if (allAttachments.length === 0) {
                        return (
                          <div className="no-data" style={{ padding: 16 }}>
                            <p>添付ファイルはありません</p>
                          </div>
                        );
                      }
                      return (
                        <table className="data-table attachment-table">
                          <thead>
                            <tr>
                              <th style={{ width: 40 }}></th>
                              <th>名前</th>
                              <th style={{ width: 100 }}>種別</th>
                              <th style={{ width: 160 }}>アクション日</th>
                              <th>アクション内容</th>
                              <th style={{ width: 130 }}>登録日</th>
                            </tr>
                          </thead>
                          <tbody>
                            {allAttachments.map((att) => (
                              <tr key={att.id}>
                                <td style={{ textAlign: 'center' }}>
                                  <i className={att.attachType === 'url' ? 'fas fa-link' : 'fas fa-file'} style={{ color: '#1976d2' }} />
                                </td>
                                <td>
                                  {att.url ? (
                                    <a href={att.url} target="_blank" rel="noopener noreferrer" className="table-link">
                                      {att.name}
                                    </a>
                                  ) : att.name}
                                </td>
                                <td>
                                  <span className="log-type-badge">
                                    {ACTION_TYPE_LABELS[att.actionType] ?? att.actionType}
                                  </span>
                                </td>
                                <td>{formatDateTime(att.actionDate)}</td>
                                <td className="text-truncate">{att.logContent}</td>
                                <td>{formatDate(att.createdAt)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      );
                    })()}
                  </div>
                </section>

              </div>
            </div>
          </div>
        </div>

        {/* サイドバー開閉トグル */}
        <button
          className={`sidebar-toggle-btn ${sidebarCollapsed ? 'sidebar-closed' : ''}`}
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          title="取引先情報の表示/非表示"
        >
          <i className="fas fa-building" />
          <span className="sidebar-toggle-label">取引先</span>
        </button>

        {/* ========== 取引先サイドバー ========== */}
        <div className={`opp-account-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
          <div className="sidebar-content">
            <div className="customer-panel">
              {/* タブ */}
              <div className="sidebar-tabs">
                <button
                  className={`sidebar-tab ${sidebarTab === 'account' ? 'active' : ''}`}
                  onClick={() => setSidebarTab('account')}
                >取引先</button>
                <button
                  className={`sidebar-tab ${sidebarTab === 'enduser' ? 'active' : ''}`}
                  onClick={() => setSidebarTab('enduser')}
                >エンドユーザー</button>
              </div>

              {/* 取引先タブ */}
              {sidebarTab === 'account' && (
                <div className="sidebar-tab-content active">
                  <div className="customer-header-fixed">
                    <div className="customer-header-card">
                      <div className="customer-logo"><i className="fas fa-building" /></div>
                      <div className="customer-basic">
                        <h3>{opportunity.account?.name ?? '-'}</h3>
                        <div className="customer-tags">
                          <span className="tag industry">{accountDetail?.industry ?? '-'}</span>
                          <span className="tag rank">{accountDetail?.rank ?? '-'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="customer-scroll-area">
                    <div className="customer-section">
                      <h4><i className="fas fa-info-circle" /> 会社情報</h4>
                      <div className="info-list">
                        <div className="info-row">
                          <label>電話</label>
                          <span>{accountDetail?.phone ?? '-'}</span>
                        </div>
                        <div className="info-row">
                          <label>住所</label>
                          <span>{accountDetail?.address ?? '-'}</span>
                        </div>
                        <div className="info-row">
                          <label>Web</label>
                          {accountDetail?.website ? (
                            <a href={accountDetail.website} target="_blank" rel="noopener noreferrer">
                              {accountDetail.website}
                            </a>
                          ) : <span>-</span>}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* エンドユーザータブ */}
              {sidebarTab === 'enduser' && (
                <div className="sidebar-tab-content active">
                  <div className="customer-header-fixed">
                    <div className="customer-header-card">
                      <div className="customer-logo" style={{ background: 'linear-gradient(135deg, #4a148c, #7b1fa2)' }}>
                        <i className="fas fa-building" />
                      </div>
                      <div className="customer-basic">
                        <h3>{opportunity.endUser?.name ?? '-'}</h3>
                        <div className="customer-tags">
                          <span className="tag industry">{endUserDetail?.industry ?? '-'}</span>
                          <span className="tag rank">{endUserDetail?.rank ?? '-'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="customer-scroll-area">
                    <div className="customer-section">
                      <h4><i className="fas fa-info-circle" /> 会社情報</h4>
                      <div className="info-list">
                        <div className="info-row">
                          <label>電話</label>
                          <span>{endUserDetail?.phone ?? '-'}</span>
                        </div>
                        <div className="info-row">
                          <label>住所</label>
                          <span>{endUserDetail?.address ?? '-'}</span>
                        </div>
                        <div className="info-row">
                          <label>Web</label>
                          {endUserDetail?.website ? (
                            <a href={endUserDetail.website} target="_blank" rel="noopener noreferrer">
                              {endUserDetail.website}
                            </a>
                          ) : <span>-</span>}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ========== アクションログ追加モーダル ========== */}
      {actionLogModalOpen && (
        <div className="modal active" onClick={(e) => { if (e.target === e.currentTarget) setActionLogModalOpen(false); }}>
          <div className="modal-content action-log-modal">
            <div className="action-log-modal-header">
              <div className="action-log-modal-title">
                <i className="fas fa-clipboard-list" />
                <h2>アクションログ追加</h2>
              </div>
              <button className="modal-close" onClick={() => setActionLogModalOpen(false)}>
                <i className="fas fa-times" />
              </button>
            </div>
            <div className="action-log-modal-body">
              <div className="action-log-type-selector">
                {Object.entries(ACTION_TYPE_LABELS).map(([value, label]) => {
                  const iconMap: Record<string, string> = {
                    call: 'fa-phone', email: 'fa-envelope', meeting: 'fa-users',
                    visit: 'fa-building', proposal: 'fa-file-alt', demo: 'fa-desktop',
                    negotiation: 'fa-handshake', other: 'fa-ellipsis-h',
                  };
                  return (
                    <button
                      key={value}
                      className={`action-type-chip${actionLogForm.actionType === value ? ' active' : ''}`}
                      onClick={() => setActionLogForm({ ...actionLogForm, actionType: value })}
                      type="button"
                    >
                      <i className={`fas ${iconMap[value] ?? 'fa-circle'}`} />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="action-log-datetime">
                <i className="fas fa-calendar-alt" />
                <input
                  type="datetime-local"
                  value={actionLogForm.actionDate}
                  onChange={(e) => setActionLogForm({ ...actionLogForm, actionDate: e.target.value })}
                />
              </div>
              <div className="action-log-field">
                <label><i className="fas fa-comment-dots" /> 内容 <span className="required">*</span></label>
                <textarea
                  rows={4}
                  value={actionLogForm.content}
                  onChange={(e) => setActionLogForm({ ...actionLogForm, content: e.target.value })}
                  placeholder="アクションの内容を入力してください..."
                />
              </div>
              <div className="action-log-field next-action-field">
                <label><i className="fas fa-forward" /> ネクストアクション</label>
                <textarea
                  rows={3}
                  value={actionLogForm.nextAction}
                  onChange={(e) => setActionLogForm({ ...actionLogForm, nextAction: e.target.value })}
                  placeholder="次に行うべきアクションを入力（任意）"
                />
              </div>
            </div>
            <div className="action-log-modal-footer">
              <button className="btn btn-secondary" onClick={() => setActionLogModalOpen(false)}>
                キャンセル
              </button>
              <button className="btn btn-primary" onClick={saveActionLog}>
                <i className="fas fa-save" /> 保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========== フェーズ設定モーダル ========== */}
      {phaseSettingsModalOpen && (
        <div className="modal active" onClick={(e) => { if (e.target === e.currentTarget) setPhaseSettingsModalOpen(false); }}>
          <div className="modal-content">
            <div className="modal-header">
              <h2>フェーズ設定</h2>
              <button className="modal-close" onClick={() => setPhaseSettingsModalOpen(false)}>
                <i className="fas fa-times" />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>フェーズを変更</label>
                <select
                  value={settingsPhaseCode}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setSettingsPhaseCode(val);
                    setSettingsProbability(DEFAULT_PROBABILITY[val] ?? settingsProbability);
                  }}
                >
                  {OPPORTUNITY_PHASES.map(p => (
                    <option key={p.id} value={p.id}>{p.id}. {p.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>確度 (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={settingsProbability}
                  onChange={(e) => setSettingsProbability(parseInt(e.target.value) || 0)}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setPhaseSettingsModalOpen(false)}>
                キャンセル
              </button>
              <button className="btn btn-primary" onClick={savePhaseSettings}>
                更新
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ===========================================
// サブコンポーネント
// ===========================================

function BantcBox({ letter, title, value, letterClass, wide, disabled = true, onChange }: {
  letter: string;
  title: string;
  value: string;
  letterClass?: string;
  wide?: boolean;
  disabled?: boolean;
  onChange?: (val: string) => void;
}) {
  return (
    <div className={`bantc-box ${wide ? 'wide' : ''}`}>
      <div className="bantc-header">
        <span className={`bantc-letter ${letterClass ?? ''}`}>{letter}</span>
        <span className="bantc-title">{title}</span>
      </div>
      <textarea
        rows={3}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={disabled ? '' : `${title}を入力`}
      />
    </div>
  );
}

function PhaseTaskList({ phaseId }: { phaseId: number }) {
  const phaseTaskMap: Record<number, string[]> = {
    1: ['新規リード情報の入力', 'アカウント情報の確認', '初回アプローチの計画'],
    2: ['サービス紹介資料の準備', '会社概要の説明', '顧客ニーズのヒアリング'],
    3: ['顧客ニーズの深掘り', '要件の整理', '予算・スケジュールの確認'],
    4: ['提案書ドラフトの作成', '社内レビュー', '提案書の提出'],
    5: ['顧客フィードバックの反映', '修正提案書の作成', '価格交渉'],
    6: ['最終提案書の作成', '役員プレゼン', '最終価格の合意'],
    7: ['口頭内示の取得', '契約条件の調整', '契約書ドラフトの作成'],
    8: ['契約書の締結', 'プロジェクト計画の策定', 'キックオフの実施'],
  };

  const tasks = phaseTaskMap[phaseId] ?? [];

  if (tasks.length === 0) {
    return (
      <div className="no-data">
        <i className="fas fa-tasks" />
        <p>タスク情報はありません</p>
      </div>
    );
  }

  return (
    <>
      {tasks.map((task, idx) => (
        <div key={idx} className="phase-task-item">
          <div className="task-icon"><i className="fas fa-check" /></div>
          <div className="task-text">{task}</div>
        </div>
      ))}
    </>
  );
}
