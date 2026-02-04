'use client';

import { useEffect, useState, useCallback } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

// ---------------------------------------------------------------------------
// Master type configuration
// ---------------------------------------------------------------------------

interface MasterField {
  key: string;
  label: string;
  type: 'text' | 'number';
  required?: boolean;
}

interface MasterConfig {
  key: string;
  label: string;
  apiPath: string;
  icon: string;
  tableColumns: string[];
  fields: MasterField[];
}

const MASTER_CONFIGS: MasterConfig[] = [
  {
    key: 'sectors',
    label: 'セクター',
    apiPath: '/sectors',
    icon: 'fas fa-building',
    tableColumns: ['コード', '名前', '略称', '表示順'],
    fields: [
      { key: 'code', label: 'コード', type: 'text', required: true },
      { key: 'name', label: '名前', type: 'text', required: true },
      { key: 'shortName', label: '略称', type: 'text' },
      { key: 'displayOrder', label: '表示順', type: 'number' },
    ],
  },
  {
    key: 'classes',
    label: 'クラス',
    apiPath: '/classes',
    icon: 'fas fa-chart-bar',
    tableColumns: ['コード', '名前', 'レベル', '標準単価'],
    fields: [
      { key: 'code', label: 'コード', type: 'text', required: true },
      { key: 'name', label: '名前', type: 'text', required: true },
      { key: 'level', label: 'レベル', type: 'number' },
      { key: 'standardRate', label: '標準単価', type: 'number' },
    ],
  },
  {
    key: 'opportunity-phases',
    label: '商談フェーズ',
    apiPath: '/opportunity-phases',
    icon: 'fas fa-chart-line',
    tableColumns: ['コード', '名前', '確度(%)', '表示順'],
    fields: [
      { key: 'code', label: 'コード', type: 'number', required: true },
      { key: 'name', label: '名前', type: 'text', required: true },
      { key: 'probability', label: '確度(%)', type: 'number' },
      { key: 'displayOrder', label: '表示順', type: 'number' },
    ],
  },
  {
    key: 'tiers',
    label: 'Tier',
    apiPath: '/tiers',
    icon: 'fas fa-medal',
    tableColumns: ['名前', '表示順'],
    fields: [
      { key: 'name', label: '名前', type: 'text', required: true },
      { key: 'sortOrder', label: '表示順', type: 'number' },
    ],
  },
  {
    key: 'deal-types',
    label: '商談タイプ',
    apiPath: '/deal-types',
    icon: 'fas fa-tag',
    tableColumns: ['コード', '名前', '表示順'],
    fields: [
      { key: 'code', label: 'コード', type: 'text', required: true },
      { key: 'name', label: '名前', type: 'text', required: true },
      { key: 'sortOrder', label: '表示順', type: 'number' },
    ],
  },
  {
    key: 'contract-types',
    label: '契約形態',
    apiPath: '/contract-types',
    icon: 'fas fa-file-contract',
    tableColumns: ['コード', '名前', '表示順'],
    fields: [
      { key: 'code', label: 'コード', type: 'text', required: true },
      { key: 'name', label: '名前', type: 'text', required: true },
      { key: 'sortOrder', label: '表示順', type: 'number' },
    ],
  },
  {
    key: 'lost-reasons',
    label: '失注理由',
    apiPath: '/lost-reasons',
    icon: 'fas fa-times-circle',
    tableColumns: ['名前', '表示順'],
    fields: [
      { key: 'name', label: '名前', type: 'text', required: true },
      { key: 'sortOrder', label: '表示順', type: 'number' },
    ],
  },
];

// Map from master key to its config for quick lookup
const MASTER_CONFIG_MAP: Record<string, MasterConfig> = {};
for (const cfg of MASTER_CONFIGS) {
  MASTER_CONFIG_MAP[cfg.key] = cfg;
}

// ---------------------------------------------------------------------------
// Helper: get the field keys that appear as table columns
// ---------------------------------------------------------------------------
function getColumnFieldKeys(config: MasterConfig): string[] {
  return config.fields.map((f) => f.key);
}

// ---------------------------------------------------------------------------
// Helper: format a cell value for display
// ---------------------------------------------------------------------------
function formatCellValue(masterKey: string, fieldKey: string, value: unknown): string {
  if (value === null || value === undefined) return '-';
  if (masterKey === 'classes' && fieldKey === 'standardRate') {
    return `\u00a5${Number(value).toLocaleString('ja-JP')}`;
  }
  if (masterKey === 'opportunity-phases' && fieldKey === 'probability') {
    return `${value}%`;
  }
  return String(value);
}

// ---------------------------------------------------------------------------
// API helpers
// ---------------------------------------------------------------------------
function getToken(): string | null {
  return localStorage.getItem('accessToken');
}

function authHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

// ---------------------------------------------------------------------------
// Modal Component
// ---------------------------------------------------------------------------
interface MasterModalProps {
  config: MasterConfig;
  item: Record<string, unknown> | null; // null = create mode
  onClose: () => void;
  onSuccess: () => void;
}

function MasterModal({ config, item, onClose, onSuccess }: MasterModalProps) {
  const isEdit = item !== null;

  // Build initial form values from config fields
  const buildInitialValues = useCallback(() => {
    const values: Record<string, string> = {};
    for (const field of config.fields) {
      if (isEdit && item[field.key] !== null && item[field.key] !== undefined) {
        values[field.key] = String(item[field.key]);
      } else {
        values[field.key] = '';
      }
    }
    return values;
  }, [config.fields, isEdit, item]);

  const [formValues, setFormValues] = useState<Record<string, string>>(buildInitialValues);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (key: string, value: string) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const token = getToken();
      if (!token) {
        setError('ログインが必要です');
        setLoading(false);
        return;
      }

      // Build body, converting number fields
      const body: Record<string, unknown> = {};
      for (const field of config.fields) {
        const raw = formValues[field.key];
        if (field.type === 'number') {
          if (raw !== '' && raw !== undefined) {
            body[field.key] = Number(raw);
          }
        } else {
          if (raw !== '' && raw !== undefined) {
            body[field.key] = raw;
          }
        }
      }

      const url = isEdit
        ? `${API_URL}/api/v1/masters${config.apiPath}/${(item as Record<string, unknown>).id}`
        : `${API_URL}/api/v1/masters${config.apiPath}`;

      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: authHeaders(token),
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(
          (data && typeof data === 'object' && 'error' in data
            ? (data as { error?: { message?: string } }).error?.message
            : undefined) ?? (isEdit ? '更新に失敗しました' : '作成に失敗しました'),
        );
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : (isEdit ? '更新に失敗しました' : '作成に失敗しました'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h2 className="modal-title">
            {isEdit ? `${config.label}編集` : `${config.label}追加`}
          </h2>
          <button className="modal-close" onClick={onClose}>
            &times;
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {config.fields.map((field) => (
            <div className="form-group" key={field.key}>
              <label className="form-label">
                {field.label}
                {field.required && <span className="text-danger"> *</span>}
              </label>
              <input
                type={field.type === 'number' ? 'number' : 'text'}
                className="form-input"
                value={formValues[field.key] ?? ''}
                onChange={(e) => handleChange(field.key, e.target.value)}
                required={field.required}
              />
            </div>
          ))}

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              キャンセル
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading
                ? isEdit
                  ? '更新中...'
                  : '作成中...'
                : isEdit
                  ? '更新'
                  : '作成'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Page Component
// ---------------------------------------------------------------------------

export default function MastersPage() {
  const [selectedMaster, setSelectedMaster] = useState<string>('sectors');
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<Record<string, unknown> | null>(null);

  const currentConfig = MASTER_CONFIG_MAP[selectedMaster];

  // -----------------------------------------------------------------------
  // Fetch all master counts in parallel (initial load)
  // -----------------------------------------------------------------------
  const fetchAllCounts = useCallback(async () => {
    const token = getToken();
    if (!token) return;

    try {
      const results = await Promise.all(
        MASTER_CONFIGS.map(async (cfg) => {
          try {
            const res = await fetch(`${API_URL}/api/v1/masters${cfg.apiPath}`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
              const json = await res.json();
              return { key: cfg.key, count: Array.isArray(json.data) ? json.data.length : 0 };
            }
          } catch {
            // ignore individual failures
          }
          return { key: cfg.key, count: 0 };
        }),
      );

      const newCounts: Record<string, number> = {};
      for (const r of results) {
        newCounts[r.key] = r.count;
      }
      setCounts(newCounts);
    } catch {
      // ignore
    }
  }, []);

  // -----------------------------------------------------------------------
  // Fetch items for the selected master
  // -----------------------------------------------------------------------
  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const token = getToken();
      if (!token) {
        setError('ログインが必要です');
        setLoading(false);
        return;
      }

      const cfg = MASTER_CONFIG_MAP[selectedMaster];
      const res = await fetch(`${API_URL}/api/v1/masters${cfg.apiPath}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        if (res.status === 401) {
          setError('セッションが期限切れです。再度ログインしてください。');
          return;
        }
        throw new Error(`${cfg.label}の取得に失敗しました`);
      }

      const json = await res.json();
      const data: Record<string, unknown>[] = Array.isArray(json.data) ? json.data : [];
      setItems(data);

      // Update count for this master
      setCounts((prev) => ({ ...prev, [selectedMaster]: data.length }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'データの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, [selectedMaster]);

  // -----------------------------------------------------------------------
  // Effects
  // -----------------------------------------------------------------------
  useEffect(() => {
    fetchAllCounts();
  }, [fetchAllCounts]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  // -----------------------------------------------------------------------
  // Handlers
  // -----------------------------------------------------------------------
  const handleSelectMaster = (key: string) => {
    setSelectedMaster(key);
    setShowModal(false);
    setEditItem(null);
  };

  const handleAdd = () => {
    setEditItem(null);
    setShowModal(true);
  };

  const handleEdit = (item: Record<string, unknown>) => {
    setEditItem(item);
    setShowModal(true);
  };

  const handleDelete = async (item: Record<string, unknown>) => {
    if (!window.confirm(`この${currentConfig.label}を削除しますか？`)) return;

    try {
      const token = getToken();
      if (!token) return;

      const res = await fetch(
        `${API_URL}/api/v1/masters${currentConfig.apiPath}/${item.id}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (!res.ok && res.status !== 204) {
        throw new Error('削除に失敗しました');
      }

      fetchItems();
    } catch (err) {
      alert(err instanceof Error ? err.message : '削除に失敗しました');
    }
  };

  const handleModalSuccess = () => {
    fetchItems();
  };

  const handleModalClose = () => {
    setShowModal(false);
    setEditItem(null);
  };

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------
  const columnFieldKeys = getColumnFieldKeys(currentConfig);

  return (
    <div>
      {/* Master Selector Card Grid */}
      <div className="master-selector">
        {MASTER_CONFIGS.map((cfg) => (
          <div
            key={cfg.key}
            className={`master-selector-card${selectedMaster === cfg.key ? ' active' : ''}`}
            onClick={() => handleSelectMaster(cfg.key)}
          >
            <div className="master-icon">
              <i className={cfg.icon} />
            </div>
            <div className="master-name">{cfg.label}</div>
            <div className="master-count">
              {counts[cfg.key] !== undefined ? `${counts[cfg.key]}件` : '-'}
            </div>
          </div>
        ))}
      </div>

      {/* Operation Bar */}
      <div className="operation-bar">
        <div className="operation-title">
          <i className={currentConfig.icon} /> {currentConfig.label}
        </div>
        <div className="operation-actions">
          <button className="btn btn-primary" onClick={handleAdd}>
            <i className="fas fa-plus" /> 新規追加
          </button>
        </div>
      </div>

      {/* Data Table */}
      {loading ? (
        <p className="text-muted">読み込み中...</p>
      ) : error ? (
        <div className="alert alert-error">{error}</div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              {currentConfig.tableColumns.map((col) => (
                <th key={col}>{col}</th>
              ))}
              <th style={{ textAlign: 'center' }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={currentConfig.tableColumns.length + 1} className="text-center text-muted">
                  データがありません
                </td>
              </tr>
            ) : (
              items.map((item, idx) => (
                <tr key={(item.id as string) ?? idx}>
                  {columnFieldKeys.map((fk) => (
                    <td key={fk}>{formatCellValue(selectedMaster, fk, item[fk])}</td>
                  ))}
                  <td style={{ textAlign: 'center' }}>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => handleEdit(item)}
                      style={{ marginRight: '0.5rem' }}
                    >
                      <i className="fas fa-edit" /> 編集
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => handleDelete(item)}
                    >
                      <i className="fas fa-trash" /> 削除
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}

      {/* Create / Edit Modal */}
      {showModal && (
        <MasterModal
          config={currentConfig}
          item={editItem}
          onClose={handleModalClose}
          onSuccess={handleModalSuccess}
        />
      )}
    </div>
  );
}
