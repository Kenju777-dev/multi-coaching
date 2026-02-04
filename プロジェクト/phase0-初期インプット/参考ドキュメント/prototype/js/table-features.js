// ========================================
// EnhancedTable - テーブル拡張機能
// ソート・フィルタ・列リサイズ
// ========================================

class EnhancedTable {
    /**
     * @param {string} containerId - テーブルを描画するコンテナのID
     * @param {object} options
     * @param {Array} options.columns - 列定義 [{ key, label, width, type, options, render, sortable, filterable }]
     *   type: 'text' | 'select' | 'badge' | 'number' | 'date' | 'custom'
     *   options: select型の場合の選択肢 [{ value, label }]
     *   render: カスタム描画関数 (value, row) => htmlString
     *   sortable: ソート可能か (default: true)
     *   filterable: フィルタ可能か (default: true)
     * @param {Function} options.onRowClick - 行クリック時のコールバック (row) => void
     */
    constructor(containerId, options) {
        this.container = document.getElementById(containerId);
        this.columns = options.columns || [];
        this.onRowClick = options.onRowClick || null;
        this.allData = [];
        this.filteredData = [];
        this.sortKey = null;
        this.sortDir = 'none'; // 'none' | 'asc' | 'desc'
        this.columnFilters = {};
        this.filterRowVisible = false;
        this.columnWidths = {};
        this.resizing = null;

        // 列幅初期値
        this.columns.forEach(col => {
            if (col.width) this.columnWidths[col.key] = col.width;
        });

        this._boundMouseMove = this._onResizeMouseMove.bind(this);
        this._boundMouseUp = this._onResizeMouseUp.bind(this);
    }

    setData(data) {
        this.allData = data || [];
        this._applyFilterAndSort();
        this.render();
    }

    render() {
        if (!this.container) return;

        let html = '';

        // ツールバー（フィルタ表示切替）
        html += `<div class="et-toolbar">
            <button class="et-filter-toggle ${this.filterRowVisible ? 'active' : ''}" onclick="window._etInstances['${this.container.id}'].toggleFilter()" title="列フィルタの表示/非表示">
                <i class="fas fa-filter"></i> 列フィルタ
            </button>
            <span class="et-count">${this.filteredData.length} / ${this.allData.length} 件</span>
        </div>`;

        // テーブル - 列幅合計を算出（全列にデフォルト幅を保証）
        let totalColWidth = 0;
        this.columns.forEach(col => {
            if (!this.columnWidths[col.key]) this.columnWidths[col.key] = col.width || 150;
            totalColWidth += this.columnWidths[col.key];
        });
        html += `<div class="et-table-wrapper"><table class="et-table" style="width:${totalColWidth}px;">`;

        // ヘッダー
        html += '<thead><tr>';
        this.columns.forEach(col => {
            const w = this.columnWidths[col.key];
            const style = w ? `style="width:${w}px;min-width:${w}px;"` : '';
            const sortable = col.sortable !== false;
            const sortClass = this.sortKey === col.key ? (this.sortDir === 'asc' ? 'sort-asc' : 'sort-desc') : '';

            html += `<th ${style} class="et-th ${sortClass}" data-key="${col.key}">`;
            html += '<div class="et-th-content">';
            html += `<span class="et-th-label" ${sortable ? `onclick="window._etInstances['${this.container.id}'].cycleSort('${col.key}')"` : ''}>${col.label}`;
            if (sortable) {
                html += '<span class="et-sort-icon"></span>';
            }
            html += '</span>';
            html += `<div class="et-resize-handle" onmousedown="window._etInstances['${this.container.id}']._onResizeMouseDown(event, '${col.key}')"></div>`;
            html += '</div></th>';
        });
        html += '<th class="et-spacer"></th>';
        html += '</tr>';

        // フィルタ行
        if (this.filterRowVisible) {
            html += '<tr class="et-filter-row">';
            this.columns.forEach(col => {
                const filterable = col.filterable !== false;
                html += '<th>';
                if (filterable) {
                    const currentVal = this.columnFilters[col.key] || '';
                    if (col.type === 'select' || col.type === 'badge') {
                        html += `<select class="et-col-filter" onchange="window._etInstances['${this.container.id}'].setColumnFilter('${col.key}', this.value)">`;
                        html += '<option value="">すべて</option>';
                        (col.options || []).forEach(opt => {
                            const sel = currentVal === String(opt.value) ? 'selected' : '';
                            html += `<option value="${opt.value}" ${sel}>${escapeHtml(opt.label)}</option>`;
                        });
                        html += '</select>';
                    } else {
                        html += `<input type="text" class="et-col-filter" placeholder="絞込..." value="${escapeHtml(currentVal)}"
                            oninput="window._etInstances['${this.container.id}'].setColumnFilter('${col.key}', this.value)">`;
                    }
                }
                html += '</th>';
            });
            html += '<th class="et-spacer"></th>';
            html += '</tr>';
        }

        html += '</thead>';

        // ボディ
        html += '<tbody>';
        if (this.filteredData.length === 0) {
            html += `<tr><td colspan="${this.columns.length + 1}" class="et-no-data">データがありません</td></tr>`;
        } else {
            this.filteredData.forEach((row, idx) => {
                const clickAttr = this.onRowClick ? `onclick="window._etInstances['${this.container.id}']._handleRowClick(${idx})"` : '';
                html += `<tr class="et-row" ${clickAttr}>`;
                this.columns.forEach(col => {
                    const value = row[col.key];
                    let cellHtml = '';

                    if (col.render) {
                        cellHtml = col.render(value, row);
                    } else if (col.type === 'number') {
                        cellHtml = `<span style="display:block;text-align:right;">${value != null ? Number(value).toLocaleString() : ''}</span>`;
                    } else if (col.type === 'badge' && col.options) {
                        const opt = col.options.find(o => o.value === value);
                        if (opt) {
                            cellHtml = `<span class="status-badge ${opt.badgeClass || value}">${escapeHtml(opt.label)}</span>`;
                        } else {
                            cellHtml = escapeHtml(value || '');
                        }
                    } else if (col.type === 'select' && col.options) {
                        const opt = col.options.find(o => String(o.value) === String(value));
                        cellHtml = escapeHtml(opt ? opt.label : (value != null ? String(value) : ''));
                    } else {
                        cellHtml = escapeHtml(value != null ? String(value) : '');
                    }

                    html += `<td>${cellHtml}</td>`;
                });
                html += '<td class="et-spacer"></td>';
                html += '</tr>';
            });
        }
        html += '</tbody></table></div>';

        this.container.innerHTML = html;
    }

    // ソートサイクル: none → asc → desc → none
    cycleSort(key) {
        if (this.sortKey === key) {
            if (this.sortDir === 'asc') this.sortDir = 'desc';
            else if (this.sortDir === 'desc') { this.sortDir = 'none'; this.sortKey = null; }
            else { this.sortDir = 'asc'; }
        } else {
            this.sortKey = key;
            this.sortDir = 'asc';
        }
        this._applyFilterAndSort();
        this.render();
    }

    setColumnFilter(key, value) {
        if (value) {
            this.columnFilters[key] = value;
        } else {
            delete this.columnFilters[key];
        }
        this._applyFilterAndSort();
        this.render();
    }

    toggleFilter() {
        this.filterRowVisible = !this.filterRowVisible;
        if (!this.filterRowVisible) {
            this.columnFilters = {};
            this._applyFilterAndSort();
        }
        this.render();
    }

    _applyFilterAndSort() {
        let data = [...this.allData];

        // 列フィルタ適用
        Object.keys(this.columnFilters).forEach(key => {
            const filterVal = this.columnFilters[key];
            if (!filterVal) return;

            const col = this.columns.find(c => c.key === key);
            if (col && (col.type === 'select' || col.type === 'badge')) {
                data = data.filter(row => String(row[key]) === String(filterVal));
            } else {
                const lowerFilter = filterVal.toLowerCase();
                data = data.filter(row => {
                    const val = row[key];
                    return val != null && String(val).toLowerCase().includes(lowerFilter);
                });
            }
        });

        // ソート適用
        if (this.sortKey && this.sortDir !== 'none') {
            const key = this.sortKey;
            const dir = this.sortDir === 'asc' ? 1 : -1;
            const col = this.columns.find(c => c.key === key);
            const customSort = col && col.sortComparator;
            data.sort((a, b) => {
                if (customSort) return customSort(a[key], b[key]) * dir;
                let va = a[key], vb = b[key];
                if (va == null) va = '';
                if (vb == null) vb = '';
                if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
                return String(va).localeCompare(String(vb), 'ja') * dir;
            });
        }

        this.filteredData = data;
    }

    _handleRowClick(idx) {
        if (this.onRowClick && this.filteredData[idx]) {
            this.onRowClick(this.filteredData[idx]);
        }
    }

    // --- 列リサイズ（ガイドライン方式） ---
    _onResizeMouseDown(e, key) {
        e.preventDefault();
        e.stopPropagation();

        const th = e.target.closest('th');
        const wrapper = this.container.querySelector('.et-table-wrapper');
        const wrapperRect = wrapper.getBoundingClientRect();

        this.resizing = {
            key: key,
            startX: e.clientX,
            startWidth: th.offsetWidth,
            wrapper: wrapper
        };

        // ガイドライン作成
        const guide = document.createElement('div');
        guide.className = 'et-resize-guide';
        guide.style.left = (e.clientX - wrapperRect.left + wrapper.scrollLeft) + 'px';
        guide.style.height = wrapper.scrollHeight + 'px';
        wrapper.appendChild(guide);
        this.resizing.guide = guide;

        document.addEventListener('mousemove', this._boundMouseMove);
        document.addEventListener('mouseup', this._boundMouseUp);
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
    }

    _onResizeMouseMove(e) {
        if (!this.resizing) return;

        const diff = e.clientX - this.resizing.startX;
        const newWidth = Math.max(50, this.resizing.startWidth + diff);
        const clampedDiff = newWidth - this.resizing.startWidth;

        // ガイドラインの位置のみ更新（列幅は変えない）
        const wrapper = this.resizing.wrapper;
        const wrapperRect = wrapper.getBoundingClientRect();
        this.resizing.guide.style.left = (this.resizing.startX + clampedDiff - wrapperRect.left + wrapper.scrollLeft) + 'px';
        this.resizing.newWidth = newWidth;
    }

    _onResizeMouseUp() {
        if (this.resizing) {
            // 確定: 幅を適用
            if (this.resizing.newWidth) {
                this.columnWidths[this.resizing.key] = this.resizing.newWidth;
            }
            // ガイドライン除去
            if (this.resizing.guide) {
                this.resizing.guide.remove();
            }
            // 新しい幅でテーブル再描画
            this.render();
        }
        this.resizing = null;
        document.removeEventListener('mousemove', this._boundMouseMove);
        document.removeEventListener('mouseup', this._boundMouseUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
    }
}

// グローバルインスタンス管理
window._etInstances = window._etInstances || {};

function createEnhancedTable(containerId, options) {
    const table = new EnhancedTable(containerId, options);
    window._etInstances[containerId] = table;
    return table;
}
