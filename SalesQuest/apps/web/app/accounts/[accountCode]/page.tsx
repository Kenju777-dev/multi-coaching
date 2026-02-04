'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

interface Account {
  accountCode: string;
  name: string;
  accountOwnerId: string | null;
  ndaStatus: boolean | null;
  contractStatus: string | null;
  paymentMethod: string | null;
  paymentTerms: string | null;
  invoiceFormat: string | null;
  invoiceDestination: string | null;
  remarks: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  accountOwner?: {
    id: string;
    memberCode: string;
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

interface Organization {
  accountCode: string;
  hierarchyCode: string;
  name: string;
  parentHierarchyCode: string | null;
  sortOrder: number;
  isActive: boolean;
}

interface Contact {
  id: string;
  accountCode: string;
  hierarchyCode: string | null;
  name: string;
  title: string | null;
  phone: string | null;
  mobile: string | null;
  email: string | null;
  isActive: boolean;
}

interface Contract {
  id: string;
  accountCode: string;
  contractName: string;
  contractType: string | null;
  startDate: string | null;
  endDate: string | null;
  amount: number | null;
  status: string;
}

export default function AccountDetailPage() {
  const params = useParams();
  const router = useRouter();
  const accountCode = params.accountCode as string;

  const [account, setAccount] = useState<Account | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState<Partial<Account>>({});
  const [activeTab, setActiveTab] = useState<'info' | 'organizations' | 'contacts' | 'contracts'>('info');

  const fetchAccount = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      if (!token) {
        setError('ログインが必要です');
        return;
      }

      const res = await fetch(`${API_URL}/api/v1/accounts/${accountCode}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        if (res.status === 404) {
          setError('取引先が見つかりません');
          return;
        }
        throw new Error('取引先の取得に失敗しました');
      }

      const data = await res.json();
      setAccount(data.data);
      setEditData(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '取引先の取得に失敗しました');
    }
  }, [accountCode]);

  const fetchOrganizations = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/accounts/${accountCode}/organizations`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setOrganizations(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch organizations:', err);
    }
  }, [accountCode]);

  const fetchContacts = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/accounts/${accountCode}/contacts`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setContacts(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch contacts:', err);
    }
  }, [accountCode]);

  const fetchContracts = useCallback(async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/accounts/${accountCode}/contracts`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setContracts(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch contracts:', err);
    }
  }, [accountCode]);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchAccount(), fetchOrganizations(), fetchContacts(), fetchContracts()]);
      setLoading(false);
    };
    loadData();
  }, [fetchAccount, fetchOrganizations, fetchContacts, fetchContracts]);

  const handleSave = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/accounts/${accountCode}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: editData.name,
          ndaStatus: editData.ndaStatus,
          contractStatus: editData.contractStatus,
          paymentMethod: editData.paymentMethod,
          paymentTerms: editData.paymentTerms,
          invoiceFormat: editData.invoiceFormat,
          invoiceDestination: editData.invoiceDestination,
          remarks: editData.remarks,
        }),
      });

      if (!res.ok) throw new Error('更新に失敗しました');

      await fetchAccount();
      setIsEditing(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : '更新に失敗しました');
    }
  };

  const handleDelete = async () => {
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
      router.push('/accounts');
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
        <Link href="/accounts" className="text-primary">取引先一覧に戻る</Link>
      </div>
    );
  }

  if (!account) return null;

  return (
    <div>
      <div className="mb-2">
        <Link href="/accounts" className="text-primary">
          &larr; 取引先一覧に戻る
        </Link>
      </div>

      <div className="detail-header flex-between">
        <h2 className="detail-title">{account.name}</h2>
        <div className="page-actions">
          {!isEditing && (
            <button
              onClick={() => setIsEditing(true)}
              className="btn btn-primary"
            >
              編集
            </button>
          )}
          <button
            onClick={handleDelete}
            className="btn btn-danger"
          >
            削除
          </button>
        </div>
      </div>

      <div className="tabs">
        <button
          className={`tab-item${activeTab === 'info' ? ' active' : ''}`}
          onClick={() => setActiveTab('info')}
        >
          基本情報
        </button>
        <button
          className={`tab-item${activeTab === 'organizations' ? ' active' : ''}`}
          onClick={() => setActiveTab('organizations')}
        >
          組織 ({organizations.length})
        </button>
        <button
          className={`tab-item${activeTab === 'contacts' ? ' active' : ''}`}
          onClick={() => setActiveTab('contacts')}
        >
          連絡先 ({contacts.length})
        </button>
        <button
          className={`tab-item${activeTab === 'contracts' ? ' active' : ''}`}
          onClick={() => setActiveTab('contracts')}
        >
          契約 ({contracts.length})
        </button>
      </div>

      {activeTab === 'info' && (
        <div className="card">
          {isEditing ? (
            <EditForm
              editData={editData}
              setEditData={setEditData}
              onSave={handleSave}
              onCancel={() => {
                setIsEditing(false);
                setEditData(account);
              }}
            />
          ) : (
            <AccountInfo account={account} />
          )}
        </div>
      )}

      {activeTab === 'organizations' && (
        <div className="card">
          <OrganizationList organizations={organizations} accountCode={accountCode} onRefresh={fetchOrganizations} />
        </div>
      )}

      {activeTab === 'contacts' && (
        <div className="card">
          <ContactList contacts={contacts} accountCode={accountCode} onRefresh={fetchContacts} />
        </div>
      )}

      {activeTab === 'contracts' && (
        <div className="card">
          <ContractList contracts={contracts} />
        </div>
      )}
    </div>
  );
}

function AccountInfo({ account }: { account: Account }) {
  return (
    <div className="detail-grid">
      <div className="detail-field">
        <div className="detail-field-label">取引先コード</div>
        <div className="detail-field-value">{account.accountCode}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">取引先名</div>
        <div className="detail-field-value">{account.name}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">担当者</div>
        <div className="detail-field-value">{account.accountOwner?.name ?? '-'}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">NDA締結</div>
        <div className="detail-field-value">{account.ndaStatus ? 'あり' : 'なし'}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">契約状況</div>
        <div className="detail-field-value">{account.contractStatus ?? '-'}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">支払方法</div>
        <div className="detail-field-value">{account.paymentMethod ?? '-'}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">支払条件</div>
        <div className="detail-field-value">{account.paymentTerms ?? '-'}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">請求書書式</div>
        <div className="detail-field-value">{account.invoiceFormat ?? '-'}</div>
      </div>
      <div className="detail-field" style={{ gridColumn: '1 / -1' }}>
        <div className="detail-field-label">請求書送付先</div>
        <div className="detail-field-value">{account.invoiceDestination ?? '-'}</div>
      </div>
      <div className="detail-field" style={{ gridColumn: '1 / -1' }}>
        <div className="detail-field-label">備考</div>
        <div className="detail-field-value">{account.remarks ?? '-'}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">作成日時</div>
        <div className="detail-field-value">{new Date(account.createdAt).toLocaleString('ja-JP')}</div>
      </div>
      <div className="detail-field">
        <div className="detail-field-label">更新日時</div>
        <div className="detail-field-value">{new Date(account.updatedAt).toLocaleString('ja-JP')}</div>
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
  editData: Partial<Account>;
  setEditData: (data: Partial<Account>) => void;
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
          <label className="form-label">取引先名</label>
          <input
            type="text"
            value={editData.name ?? ''}
            onChange={(e) => setEditData({ ...editData, name: e.target.value })}
            className="form-input"
            required
          />
        </div>
        <div className="form-group">
          <label className="flex gap-1" style={{ alignItems: 'center', height: '100%' }}>
            <input
              type="checkbox"
              checked={editData.ndaStatus ?? false}
              onChange={(e) => setEditData({ ...editData, ndaStatus: e.target.checked })}
            />
            NDA締結済み
          </label>
        </div>
        <div className="form-group">
          <label className="form-label">契約状況</label>
          <input
            type="text"
            value={editData.contractStatus ?? ''}
            onChange={(e) => setEditData({ ...editData, contractStatus: e.target.value })}
            className="form-input"
          />
        </div>
        <div className="form-group">
          <label className="form-label">支払方法</label>
          <input
            type="text"
            value={editData.paymentMethod ?? ''}
            onChange={(e) => setEditData({ ...editData, paymentMethod: e.target.value })}
            className="form-input"
          />
        </div>
        <div className="form-group">
          <label className="form-label">支払条件</label>
          <input
            type="text"
            value={editData.paymentTerms ?? ''}
            onChange={(e) => setEditData({ ...editData, paymentTerms: e.target.value })}
            className="form-input"
          />
        </div>
        <div className="form-group">
          <label className="form-label">請求書書式</label>
          <input
            type="text"
            value={editData.invoiceFormat ?? ''}
            onChange={(e) => setEditData({ ...editData, invoiceFormat: e.target.value })}
            className="form-input"
          />
        </div>
        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
          <label className="form-label">請求書送付先</label>
          <textarea
            value={editData.invoiceDestination ?? ''}
            onChange={(e) => setEditData({ ...editData, invoiceDestination: e.target.value })}
            className="form-textarea"
          />
        </div>
        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
          <label className="form-label">備考</label>
          <textarea
            value={editData.remarks ?? ''}
            onChange={(e) => setEditData({ ...editData, remarks: e.target.value })}
            className="form-textarea"
          />
        </div>
      </div>
      <div className="mt-2 flex gap-1" style={{ justifyContent: 'flex-end' }}>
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

function OrganizationList({
  organizations,
  accountCode,
  onRefresh,
}: {
  organizations: Organization[];
  accountCode: string;
  onRefresh: () => void;
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newOrg, setNewOrg] = useState({ hierarchyCode: '', name: '', parentHierarchyCode: '', sortOrder: 0 });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/accounts/${accountCode}/organizations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newOrg),
      });

      if (!res.ok) throw new Error('追加に失敗しました');
      setShowAddForm(false);
      setNewOrg({ hierarchyCode: '', name: '', parentHierarchyCode: '', sortOrder: 0 });
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : '追加に失敗しました');
    }
  };

  return (
    <div>
      <div className="flex-between mb-2">
        <h3>組織</h3>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="btn btn-success"
        >
          追加
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="search-panel-body mb-2"
        >
          <div className="search-fields">
            <input
              type="text"
              placeholder="階層コード"
              value={newOrg.hierarchyCode}
              onChange={(e) => setNewOrg({ ...newOrg, hierarchyCode: e.target.value })}
              required
              className="form-input"
            />
            <input
              type="text"
              placeholder="組織名"
              value={newOrg.name}
              onChange={(e) => setNewOrg({ ...newOrg, name: e.target.value })}
              required
              className="form-input"
            />
            <input
              type="text"
              placeholder="親階層コード"
              value={newOrg.parentHierarchyCode}
              onChange={(e) => setNewOrg({ ...newOrg, parentHierarchyCode: e.target.value })}
              className="form-input"
            />
            <input
              type="number"
              placeholder="表示順"
              value={newOrg.sortOrder}
              onChange={(e) => setNewOrg({ ...newOrg, sortOrder: parseInt(e.target.value) || 0 })}
              className="form-input"
            />
          </div>
          <div className="mt-2 flex gap-1">
            <button
              type="submit"
              className="btn btn-primary"
            >
              保存
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="btn btn-secondary"
            >
              キャンセル
            </button>
          </div>
        </form>
      )}

      {organizations.length === 0 ? (
        <p className="text-muted">組織が登録されていません</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>階層コード</th>
              <th>組織名</th>
              <th>親階層</th>
              <th className="text-center">表示順</th>
            </tr>
          </thead>
          <tbody>
            {organizations.map((org) => (
              <tr key={org.hierarchyCode}>
                <td>{org.hierarchyCode}</td>
                <td>{org.name}</td>
                <td>{org.parentHierarchyCode ?? '-'}</td>
                <td className="text-center">{org.sortOrder}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function ContactList({
  contacts,
  accountCode,
  onRefresh,
}: {
  contacts: Contact[];
  accountCode: string;
  onRefresh: () => void;
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newContact, setNewContact] = useState({ name: '', title: '', phone: '', email: '' });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/api/v1/accounts/${accountCode}/contacts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newContact),
      });

      if (!res.ok) throw new Error('追加に失敗しました');
      setShowAddForm(false);
      setNewContact({ name: '', title: '', phone: '', email: '' });
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : '追加に失敗しました');
    }
  };

  return (
    <div>
      <div className="flex-between mb-2">
        <h3>連絡先</h3>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="btn btn-success"
        >
          追加
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="search-panel-body mb-2"
        >
          <div className="search-fields">
            <input
              type="text"
              placeholder="名前 *"
              value={newContact.name}
              onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
              required
              className="form-input"
            />
            <input
              type="text"
              placeholder="役職"
              value={newContact.title}
              onChange={(e) => setNewContact({ ...newContact, title: e.target.value })}
              className="form-input"
            />
            <input
              type="tel"
              placeholder="電話番号"
              value={newContact.phone}
              onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
              className="form-input"
            />
            <input
              type="email"
              placeholder="メールアドレス"
              value={newContact.email}
              onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
              className="form-input"
            />
          </div>
          <div className="mt-2 flex gap-1">
            <button
              type="submit"
              className="btn btn-primary"
            >
              保存
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="btn btn-secondary"
            >
              キャンセル
            </button>
          </div>
        </form>
      )}

      {contacts.length === 0 ? (
        <p className="text-muted">連絡先が登録されていません</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>名前</th>
              <th>役職</th>
              <th>電話番号</th>
              <th>メール</th>
            </tr>
          </thead>
          <tbody>
            {contacts.map((contact) => (
              <tr key={contact.id}>
                <td>{contact.name}</td>
                <td>{contact.title ?? '-'}</td>
                <td>{contact.phone ?? '-'}</td>
                <td>
                  {contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function ContractList({ contracts }: { contracts: Contract[] }) {
  return (
    <div>
      <h3 className="mb-2">契約</h3>

      {contracts.length === 0 ? (
        <p className="text-muted">契約が登録されていません</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>契約名</th>
              <th>種別</th>
              <th>開始日</th>
              <th>終了日</th>
              <th className="text-right">金額</th>
              <th className="text-center">ステータス</th>
            </tr>
          </thead>
          <tbody>
            {contracts.map((contract) => (
              <tr key={contract.id}>
                <td>{contract.contractName}</td>
                <td>{contract.contractType ?? '-'}</td>
                <td>
                  {contract.startDate ? new Date(contract.startDate).toLocaleDateString('ja-JP') : '-'}
                </td>
                <td>
                  {contract.endDate ? new Date(contract.endDate).toLocaleDateString('ja-JP') : '-'}
                </td>
                <td className="text-right">
                  {contract.amount != null ? `${contract.amount.toLocaleString()}円` : '-'}
                </td>
                <td className="text-center">
                  {contract.status}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
