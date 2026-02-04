'use client';

import { useState, useCallback, useRef, useEffect } from 'react';

export interface ETColumn {
  key: string;
  label: string;
  width?: number;
  type?: 'text' | 'select' | 'number' | 'date';
  options?: { value: string; label: string }[];
  render?: (value: any, row: any) => React.ReactNode;
  sortable?: boolean;
  filterable?: boolean;
}

interface EnhancedTableProps {
  columns: ETColumn[];
  data: any[];
  onRowClick?: (row: any) => void;
}

type SortDir = 'none' | 'asc' | 'desc';

function escapeText(val: any): string {
  if (val == null) return '';
  return String(val);
}

export default function EnhancedTable({ columns, data, onRowClick }: EnhancedTableProps) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('none');
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({});
  const [filterRowVisible, setFilterRowVisible] = useState(false);
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(() => {
    const w: Record<string, number> = {};
    columns.forEach((col) => {
      w[col.key] = col.width ?? 150;
    });
    return w;
  });

  const resizeRef = useRef<{
    key: string;
    startX: number;
    startWidth: number;
  } | null>(null);

  // Apply filter and sort
  const filteredData = (() => {
    let result = [...data];

    // Column filters
    Object.entries(columnFilters).forEach(([key, filterVal]) => {
      if (!filterVal) return;
      const col = columns.find((c) => c.key === key);
      if (col && col.type === 'select') {
        result = result.filter((row) => String(row[key]) === String(filterVal));
      } else {
        const lower = filterVal.toLowerCase();
        result = result.filter((row) => {
          const val = row[key];
          return val != null && String(val).toLowerCase().includes(lower);
        });
      }
    });

    // Sort
    if (sortKey && sortDir !== 'none') {
      const dir = sortDir === 'asc' ? 1 : -1;
      result.sort((a, b) => {
        let va = a[sortKey];
        let vb = b[sortKey];
        if (va == null) va = '';
        if (vb == null) vb = '';
        if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
        return String(va).localeCompare(String(vb), 'ja') * dir;
      });
    }

    return result;
  })();

  const cycleSort = useCallback(
    (key: string) => {
      if (sortKey === key) {
        if (sortDir === 'asc') {
          setSortDir('desc');
        } else if (sortDir === 'desc') {
          setSortDir('none');
          setSortKey(null);
        } else {
          setSortDir('asc');
        }
      } else {
        setSortKey(key);
        setSortDir('asc');
      }
    },
    [sortKey, sortDir]
  );

  const setColFilter = useCallback((key: string, value: string) => {
    setColumnFilters((prev) => {
      const next = { ...prev };
      if (value) {
        next[key] = value;
      } else {
        delete next[key];
      }
      return next;
    });
  }, []);

  const toggleFilter = useCallback(() => {
    setFilterRowVisible((prev) => {
      if (prev) {
        setColumnFilters({});
      }
      return !prev;
    });
  }, []);

  // Resize handlers
  const handleResizeMouseDown = useCallback(
    (e: React.MouseEvent, key: string) => {
      e.preventDefault();
      e.stopPropagation();
      const startWidth = columnWidths[key] ?? 150;
      resizeRef.current = { key, startX: e.clientX, startWidth };

      const onMove = (ev: MouseEvent) => {
        if (!resizeRef.current) return;
        const diff = ev.clientX - resizeRef.current.startX;
        const newWidth = Math.max(50, resizeRef.current.startWidth + diff);
        setColumnWidths((prev) => ({ ...prev, [resizeRef.current!.key]: newWidth }));
      };

      const onUp = () => {
        resizeRef.current = null;
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      };

      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    },
    [columnWidths]
  );

  // Update column widths when columns prop changes
  useEffect(() => {
    setColumnWidths((prev) => {
      const next: Record<string, number> = {};
      columns.forEach((col) => {
        next[col.key] = prev[col.key] ?? col.width ?? 150;
      });
      return next;
    });
  }, [columns]);

  const totalWidth = columns.reduce((sum, col) => sum + (columnWidths[col.key] ?? 150), 0);

  return (
    <div>
      {/* Toolbar */}
      <div className="et-toolbar">
        <button
          className={`et-filter-toggle ${filterRowVisible ? 'active' : ''}`}
          onClick={toggleFilter}
          title="列フィルタの表示/非表示"
        >
          <i className="fas fa-filter" /> 列フィルタ
        </button>
        <span className="et-count">
          {filteredData.length} / {data.length} 件
        </span>
      </div>

      {/* Table */}
      <div className="et-table-wrapper">
        <table className="et-table" style={{ width: totalWidth }}>
          <thead>
            <tr>
              {columns.map((col) => {
                const w = columnWidths[col.key] ?? 150;
                const sortable = col.sortable !== false;
                const sortClass =
                  sortKey === col.key
                    ? sortDir === 'asc'
                      ? 'sort-asc'
                      : sortDir === 'desc'
                        ? 'sort-desc'
                        : ''
                    : '';

                return (
                  <th
                    key={col.key}
                    className={`et-th ${sortClass}`}
                    style={{ width: w, minWidth: w }}
                    data-key={col.key}
                  >
                    <div className="et-th-content">
                      <span
                        className="et-th-label"
                        onClick={sortable ? () => cycleSort(col.key) : undefined}
                      >
                        {col.label}
                        {sortable && <span className="et-sort-icon" />}
                      </span>
                      <div
                        className="et-resize-handle"
                        onMouseDown={(e) => handleResizeMouseDown(e, col.key)}
                      />
                    </div>
                  </th>
                );
              })}
              <th className="et-spacer" />
            </tr>
            {filterRowVisible && (
              <tr className="et-filter-row">
                {columns.map((col) => {
                  const filterable = col.filterable !== false;
                  return (
                    <th key={col.key}>
                      {filterable &&
                        (col.type === 'select' ? (
                          <select
                            className="et-col-filter"
                            value={columnFilters[col.key] ?? ''}
                            onChange={(e) => setColFilter(col.key, e.target.value)}
                          >
                            <option value="">すべて</option>
                            {(col.options ?? []).map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            className="et-col-filter"
                            placeholder="絞込..."
                            value={columnFilters[col.key] ?? ''}
                            onChange={(e) => setColFilter(col.key, e.target.value)}
                          />
                        ))}
                    </th>
                  );
                })}
                <th className="et-spacer" />
              </tr>
            )}
          </thead>
          <tbody>
            {filteredData.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="et-no-data">
                  データがありません
                </td>
              </tr>
            ) : (
              filteredData.map((row, idx) => (
                <tr
                  key={idx}
                  className="et-row"
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  style={onRowClick ? { cursor: 'pointer' } : undefined}
                >
                  {columns.map((col) => {
                    const value = row[col.key];
                    let cellContent: React.ReactNode;

                    if (col.render) {
                      cellContent = col.render(value, row);
                    } else if (col.type === 'number') {
                      cellContent = (
                        <span style={{ display: 'block', textAlign: 'right' }}>
                          {value != null ? Number(value).toLocaleString() : ''}
                        </span>
                      );
                    } else if (col.type === 'select' && col.options) {
                      const opt = col.options.find((o) => String(o.value) === String(value));
                      cellContent = opt ? opt.label : escapeText(value);
                    } else {
                      cellContent = escapeText(value);
                    }

                    return <td key={col.key}>{cellContent}</td>;
                  })}
                  <td className="et-spacer" />
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
