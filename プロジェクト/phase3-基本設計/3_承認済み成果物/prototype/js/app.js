// ========================================
// SalesQuest メインアプリケーション
// ========================================

// ページ初期化
document.addEventListener('DOMContentLoaded', function() {
    console.info('[INFO] SalesQuest 起動');
    initNavigation();
    loadDashboard();
    checkUrlHash();
});

// ナビゲーション初期化
function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', function() {
            const page = this.dataset.page;
            showPage(page);
        });
    });
}

// URL ハッシュ確認
function checkUrlHash() {
    const hash = window.location.hash.replace('#', '');
    if (hash) {
        showPage(hash);
    }
}

// ページタイトル定義
const PAGE_TITLES = {
    'dashboard':      { title: 'ダッシュボード',    icon: 'fa-home' },
    'leads':          { title: 'リード一覧',        icon: 'fa-user-plus' },
    'opportunities':  { title: '商談一覧',          icon: 'fa-handshake' },
    'accounts':       { title: '取引先一覧',        icon: 'fa-building' },
    'projects':       { title: '案件一覧',          icon: 'fa-folder-open' },
    'assignments':    { title: 'アサイン状況',      icon: 'fa-users-cog' },
    'masters':        { title: 'マスタ管理',        icon: 'fa-database' },
    'sales-targets':  { title: '売上目標・計画',    icon: 'fa-bullseye' },
    'permissions':    { title: '権限管理',          icon: 'fa-user-shield' }
};

// EnhancedTable インスタンス
let leadsTable = null;
let opportunitiesTable = null;
let accountsTable = null;
let projectsTable = null;

// 検索パネル開閉
function toggleSearchPanel(headerEl) {
    const panel = headerEl.closest('.search-panel');
    panel.classList.toggle('collapsed');
}

// ページ表示切替
function showPage(pageName) {
    // すべてのページを非表示
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });

    // ナビアイテムのアクティブ解除
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });

    // 指定ページを表示
    const targetPage = document.getElementById(pageName + '-page');
    if (targetPage) {
        targetPage.classList.add('active');
    }

    // ナビアイテムをアクティブに
    const targetNav = document.querySelector(`.nav-item[data-page="${pageName}"]`);
    if (targetNav) {
        targetNav.classList.add('active');
    }

    // グローバルタイトルバーを更新
    const pageInfo = PAGE_TITLES[pageName];
    if (pageInfo) {
        const titleEl = document.getElementById('globalPageTitle');
        const iconEl = document.getElementById('globalTitleIcon');
        if (titleEl) titleEl.textContent = pageInfo.title;
        if (iconEl) iconEl.className = 'fas ' + pageInfo.icon;
    }

    // ページごとのデータ読み込み
    switch(pageName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'leads':
            loadLeads();
            break;
        case 'opportunities':
            loadOpportunities();
            break;
        case 'accounts':
            loadAccounts();
            break;
        case 'projects':
            loadProjects();
            break;
        case 'assignments':
            loadAssignments();
            break;
        case 'masters':
            loadMasters();
            break;
        case 'sales-targets':
            loadSalesTargetsPage();
            break;
        case 'permissions':
            loadUsers();
            break;
    }

    window.location.hash = pageName;
}

// ダッシュボード読み込み
function loadDashboard() {
    // 年度フィルタを動的に生成
    const fyFilter = document.getElementById('dashboardFYFilter');
    if (fyFilter && fyFilter.options.length === 0) {
        const currentFY = getCurrentFY();
        // 前年度〜翌年度の3つを選択肢に
        for (let fy = currentFY - 1; fy <= currentFY + 1; fy++) {
            const opt = document.createElement('option');
            opt.value = fy;
            opt.textContent = `FY${fy}（${fy - 1}年10月〜${fy}年9月）`;
            if (fy === currentFY) opt.selected = true;
            fyFilter.appendChild(opt);
        }
    }

    // セクターフィルタを動的に生成
    const sectorFilter = document.getElementById('dashboardSectorFilter');
    if (sectorFilter && sectorFilter.options.length <= 1) {
        const sectors = dataManager.getMaster('sector');
        sectors.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.id;
            opt.textContent = s.name;
            sectorFilter.appendChild(opt);
        });
    }

    renderPipelineGrid();
    loadPipelineChart();
}

// 最近の活動読み込み
function loadRecentActivity() {
    const container = document.getElementById('recentActivityList');
    if (!container) return;

    const logs = dataManager.getActionLogs()
        .sort((a, b) => new Date(b.actionDate) - new Date(a.actionDate))
        .slice(0, 5);

    const typeIcons = {
        'call': 'fa-phone',
        'email': 'fa-envelope',
        'meeting': 'fa-users',
        'visit': 'fa-building',
        'proposal': 'fa-file-alt',
        'demo': 'fa-desktop',
        'other': 'fa-clipboard'
    };

    if (logs.length === 0) {
        container.innerHTML = '<div class="empty-state">最近の活動はありません</div>';
        return;
    }

    container.innerHTML = logs.map(log => {
        let targetName = '';
        if (log.leadId) {
            const lead = dataManager.getLead(log.leadId);
            targetName = lead ? lead.company : '';
        } else if (log.accountId) {
            const account = dataManager.getAccount(log.accountId);
            targetName = account ? account.name : '';
        } else if (log.opportunityId) {
            const opp = dataManager.getOpportunity(log.opportunityId);
            targetName = opp ? opp.name : '';
        } else if (log.projectId) {
            const proj = dataManager.getProject(log.projectId);
            targetName = proj ? proj.name : '';
        }

        return `
            <div class="activity-item">
                <div class="activity-icon">
                    <i class="fas ${typeIcons[log.type] || 'fa-circle'}"></i>
                </div>
                <div class="activity-info">
                    <div class="activity-title">${escapeHtml(targetName)} - ${escapeHtml(log.content.substring(0, 30))}${log.content.length > 30 ? '...' : ''}</div>
                    <div class="activity-meta">${formatDateTime(log.actionDate)}</div>
                </div>
            </div>
        `;
    }).join('');
}

// 本日のタスク読み込み
function loadTodayTasks() {
    const container = document.getElementById('todayTaskList');
    if (!container) return;

    // サンプルタスク（実際はAPI/データから取得）
    const tasks = [
        { id: 1, title: 'A社 提案書送付', due: '14:00', completed: false },
        { id: 2, title: 'B社 訪問準備', due: '16:00', completed: false },
        { id: 3, title: 'C社 契約書確認', due: '10:00', completed: true },
        { id: 4, title: '週次レポート作成', due: '18:00', completed: false }
    ];

    if (tasks.length === 0) {
        container.innerHTML = '<div class="empty-state">本日のタスクはありません</div>';
        return;
    }

    container.innerHTML = tasks.map(task => `
        <div class="task-item ${task.completed ? 'completed' : ''}" onclick="toggleTask(${task.id})">
            <div class="task-checkbox ${task.completed ? 'checked' : ''}">
                ${task.completed ? '<i class="fas fa-check"></i>' : ''}
            </div>
            <div class="task-info">
                <div class="task-title">${escapeHtml(task.title)}</div>
                <div class="task-due">${task.due}</div>
            </div>
        </div>
    `).join('');
}

// タスク完了切り替え（デモ用）
function toggleTask(taskId) {
    showToast('タスクの状態を更新しました', 'success');
    loadTodayTasks();
}

// ========================================
// パイプライン フェーズグループ定義
// ========================================
const PHASE_GROUPS = [
    { id: 'won',      name: '受注',       phaseIds: [8] },
    { id: 'verbal',   name: '口頭内示',   phaseIds: [7] },
    { id: 'proposal', name: '提案',       phaseIds: [4, 5, 6] },
    { id: 'lead',     name: 'リード創出', phaseIds: [1, 2, 3] }
];

// ========================================
// パイプライン グリッドテーブル
// ========================================
function renderPipelineGrid() {
    const headerEl = document.getElementById('pipelineGridHeader');
    const bodyEl = document.getElementById('pipelineGridBody');
    if (!headerEl || !bodyEl) return;

    const selectedSector = document.getElementById('dashboardSectorFilter')?.value || '';
    const selectedFY = parseInt(document.getElementById('dashboardFYFilter')?.value) || getCurrentFY();
    const pipelineData = dataManager.getPipelineByMonth(selectedSector, selectedFY);
    const targetByMonth = dataManager.getSalesTargetByMonth(selectedSector || null, selectedFY);
    const planByMonth = dataManager.getSalesPlanByMonth(null, selectedFY);

    // ヘッダー
    let headerHtml = '<tr><th class="pipeline-grid-label">フェーズ</th>';
    pipelineData.months.forEach(m => {
        const d = new Date(m + '-01');
        headerHtml += `<th>${d.getFullYear()}年${d.getMonth() + 1}月</th>`;
    });
    headerHtml += '</tr>';
    headerEl.innerHTML = headerHtml;

    // ボディ: グループ行（受注→リード創出の順）
    let bodyHtml = '';
    PHASE_GROUPS.forEach(group => {
        bodyHtml += `<tr><td class="pipeline-grid-label"><strong>${group.name}</strong></td>`;
        pipelineData.months.forEach(m => {
            // グループ合計
            let groupTotal = 0;
            group.phaseIds.forEach(pid => { groupTotal += pipelineData.data[m]?.[pid] || 0; });

            // 内訳ツールチップ
            let tooltipLines = [];
            group.phaseIds.forEach(pid => {
                const phase = OPPORTUNITY_PHASES.find(p => p.id === pid);
                const amt = pipelineData.data[m]?.[pid] || 0;
                const cnt = pipelineData.counts[m]?.[pid] || 0;
                if (phase) {
                    tooltipLines.push(`${phase.name}：${cnt}件 / ¥${Number(amt).toLocaleString('ja-JP')}`);
                }
            });
            const tooltipText = tooltipLines.join('\n');

            bodyHtml += `<td class="pipeline-grid-value pipeline-grid-cell-hover" title="${escapeHtml(tooltipText)}">${groupTotal > 0 ? Number(groupTotal).toLocaleString('ja-JP') : '0'}</td>`;
        });
        bodyHtml += '</tr>';
    });

    // セクター目標行
    bodyHtml += '<tr class="pipeline-grid-target-row"><td class="pipeline-grid-label"><strong>セクター目標</strong></td>';
    pipelineData.months.forEach(m => {
        const val = targetByMonth[m] || 0;
        bodyHtml += `<td class="pipeline-grid-value">${val > 0 ? Number(val).toLocaleString('ja-JP') : '0'}</td>`;
    });
    bodyHtml += '</tr>';

    // 全社計画行
    bodyHtml += '<tr class="pipeline-grid-plan-row"><td class="pipeline-grid-label"><strong>全社計画</strong></td>';
    pipelineData.months.forEach(m => {
        const val = planByMonth[m] || 0;
        bodyHtml += `<td class="pipeline-grid-value">${val > 0 ? Number(val).toLocaleString('ja-JP') : '0'}</td>`;
    });
    bodyHtml += '</tr>';

    bodyEl.innerHTML = bodyHtml;
}

// ========================================
// パイプライン 積み上げ棒 + 折れ線チャート
// ========================================
let pipelineChartInstance = null;

function loadPipelineChart() {
    const ctx = document.getElementById('pipelineStackedChart');
    if (!ctx || typeof Chart === 'undefined') return;

    const selectedSector = document.getElementById('dashboardSectorFilter')?.value || '';
    const selectedFY = parseInt(document.getElementById('dashboardFYFilter')?.value) || getCurrentFY();
    const pipelineData = dataManager.getPipelineByMonth(selectedSector, selectedFY);
    const targetByMonth = dataManager.getSalesTargetByMonth(selectedSector || null, selectedFY);
    const planByMonth = dataManager.getSalesPlanByMonth(null, selectedFY);

    if (pipelineChartInstance) {
        pipelineChartInstance.destroy();
    }

    // グループ別の色定義（リード創出→受注）
    const groupColors = {
        'lead':     '#FFB74D', // リード創出
        'proposal': '#FF9800', // 提案
        'verbal':   '#F57C00', // 口頭内示
        'won':      '#E65100'  // 受注
    };

    // グループ別の内訳データを保持（ツールチップ用）
    const groupBreakdowns = {};
    PHASE_GROUPS.forEach(group => {
        groupBreakdowns[group.id] = pipelineData.months.map(m => {
            return group.phaseIds.map(pid => {
                const phase = OPPORTUNITY_PHASES.find(p => p.id === pid);
                return {
                    name: phase ? phase.name : '',
                    phaseId: pid,
                    amount: pipelineData.data[m]?.[pid] || 0,
                    count: pipelineData.counts[m]?.[pid] || 0
                };
            });
        });
    });

    // グラフ種類の判定
    const chartType = document.getElementById('dashboardChartType')?.value || 'phase';

    let barDatasets;

    if (chartType === 'dealType') {
        // 商談タイプ別の積み上げ棒データセット
        const dealTypes = dataManager.getMaster('dealType');
        const dealTypeColors = ['#1a237e','#283593','#3949ab','#5c6bc0','#7986cb','#9fa8da'];
        const allOpportunities = dataManager.getOpportunities();
        const selectedSectorLocal = document.getElementById('dashboardSectorFilter')?.value || '';

        barDatasets = dealTypes.map((dt, i) => ({
            type: 'bar',
            label: dt.name,
            data: pipelineData.months.map(mk => {
                // 当月に売上があるセクターフィルタ済みの商談で、dealTypeが一致するものを集計
                return allOpportunities
                    .filter(o => {
                        if (selectedSectorLocal && o.sectorId !== selectedSectorLocal) return false;
                        if (o.dealType !== dt.name && o.dealTypeId !== dt.id) return false;
                        // 月別売上データがある場合
                        if (o.monthlyRevenue && Object.keys(o.monthlyRevenue).length > 0) {
                            return (o.monthlyRevenue[mk] || 0) > 0;
                        }
                        // 月別売上データがない場合：受注予定日の月
                        if (!o.expectedOrderDate) return false;
                        return o.expectedOrderDate.substring(0, 7) === mk;
                    })
                    .reduce((sum, o) => {
                        if (o.monthlyRevenue && Object.keys(o.monthlyRevenue).length > 0) {
                            return sum + (o.monthlyRevenue[mk] || 0);
                        }
                        return sum + (o.amount || 0);
                    }, 0);
            }),
            backgroundColor: dealTypeColors[i % dealTypeColors.length],
            borderWidth: 0,
            stack: 'pipeline',
            order: 2,
            _groupId: null
        }));
    } else {
        // 商談フェーズ別の積み上げ棒データセット（既存ロジック）
        barDatasets = PHASE_GROUPS.map(group => ({
            type: 'bar',
            label: group.name,
            data: pipelineData.months.map(m => {
                let total = 0;
                group.phaseIds.forEach(pid => { total += pipelineData.data[m]?.[pid] || 0; });
                return total;
            }),
            backgroundColor: groupColors[group.id],
            borderWidth: 0,
            stack: 'pipeline',
            order: 2,
            _groupId: group.id
        }));
    }

    // セクター目標（グレー折れ線）
    const targetDataset = {
        type: 'line',
        label: 'セクター目標',
        data: pipelineData.months.map(m => targetByMonth[m] || 0),
        borderColor: '#9e9e9e',
        backgroundColor: 'transparent',
        borderWidth: 2,
        borderDash: [],
        pointRadius: 3,
        pointBackgroundColor: '#9e9e9e',
        tension: 0.2,
        order: 1,
        yAxisID: 'y'
    };

    // 全社計画（赤折れ線）
    const planDataset = {
        type: 'line',
        label: '全社計画',
        data: pipelineData.months.map(m => planByMonth[m] || 0),
        borderColor: '#e53935',
        backgroundColor: 'transparent',
        borderWidth: 2,
        borderDash: [],
        pointRadius: 3,
        pointBackgroundColor: '#e53935',
        tension: 0.2,
        order: 0,
        yAxisID: 'y'
    };

    const datasets = [...barDatasets, targetDataset, planDataset];

    const monthLabels = pipelineData.months.map(m => {
        const d = new Date(m + '-01');
        return d.getFullYear() + '年' + (d.getMonth() + 1) + '月';
    });

    pipelineChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: monthLabels,
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            onHover: function(event, elements) {
                event.native.target.style.cursor = elements.length > 0 ? 'pointer' : 'default';
            },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { font: { size: 11 } }
                },
                tooltip: {
                    mode: 'point',
                    callbacks: {
                        title: function(contexts) {
                            if (!contexts.length) return '';
                            const monthLabel = contexts[0].label;
                            const monthIndex = contexts[0].dataIndex;
                            let total = 0;
                            contexts[0].chart.data.datasets.forEach(ds => {
                                if (ds.type !== 'line') {
                                    total += ds.data[monthIndex] || 0;
                                }
                            });
                            return monthLabel + '  パイプライン合計: ¥' + Number(total).toLocaleString('ja-JP');
                        },
                        label: function(context) {
                            if (!context.raw || context.raw === 0) return null;
                            const ds = context.dataset;
                            const groupId = ds._groupId;
                            if (!groupId) {
                                // 折れ線（目標・計画）
                                return ds.label + ': ¥' + Number(context.raw).toLocaleString('ja-JP');
                            }
                            // グループの合計行
                            const lines = [ds.label + ' 合計: ¥' + Number(context.raw).toLocaleString('ja-JP')];
                            // 内訳表示
                            const breakdown = groupBreakdowns[groupId]?.[context.dataIndex];
                            if (breakdown) {
                                breakdown.forEach(item => {
                                    lines.push('  ' + item.name + '：' + item.count + '件 / ¥' + Number(item.amount).toLocaleString('ja-JP'));
                                });
                            }
                            return lines;
                        }
                    }
                }
            },
            scales: {
                x: {
                    stacked: true,
                    ticks: { maxRotation: 45, minRotation: 45, font: { size: 11 } }
                },
                y: {
                    stacked: true,
                    ticks: {
                        callback: function(value) {
                            return '¥' + Number(value).toLocaleString('ja-JP');
                        },
                        font: { size: 11 }
                    }
                }
            },
            onClick: function(event, elements) {
                if (elements.length > 0) {
                    const element = elements[0];
                    const dsIndex = element.datasetIndex;
                    const ds = pipelineChartInstance.data.datasets[dsIndex];
                    if (ds.type === 'line') return; // 折れ線クリックは無視
                    const groupId = ds._groupId;
                    const group = PHASE_GROUPS.find(g => g.id === groupId);

                    showPage('opportunities');
                    setTimeout(() => {
                        const phaseFilter = document.getElementById('opportunityPhaseFilter');
                        // グループの最初のフェーズIDをセット（フィルタ用）
                        if (phaseFilter && group) phaseFilter.value = group.phaseIds[0];
                        const sFilter = document.getElementById('opportunitySectorFilter');
                        const dashSectorVal = document.getElementById('dashboardSectorFilter')?.value;
                        if (sFilter && dashSectorVal) sFilter.value = dashSectorVal;
                        if (typeof loadOpportunities === 'function') loadOpportunities();
                    }, 100);
                }
            }
        }
    });
}

// リード一覧読み込み
function loadLeads() {
    if (!leadsTable) {
        leadsTable = createEnhancedTable('leadsTableContainer', {
            columns: [
                {
                    key: 'displayName', label: 'リード名', width: 160,
                    render: (value, row) => `<a href="lead-detail.html?id=${row.id}" target="_blank" class="table-link">${escapeHtml(value)}</a>`
                },
                { key: 'company', label: '会社名', width: 160 },
                { key: 'title', label: '役職', width: 120 },
                {
                    key: 'rating', label: '評価', width: 100,
                    type: 'select',
                    options: [
                        { value: 'hot', label: 'Hot' },
                        { value: 'warm', label: 'Warm' },
                        { value: 'cold', label: 'Cold' }
                    ],
                    render: (value) => {
                        const ratings = {
                            hot: '<span class="rating-badge hot"><i class="fas fa-fire"></i> Hot</span>',
                            warm: '<span class="rating-badge warm"><i class="fas fa-thermometer-half"></i> Warm</span>',
                            cold: '<span class="rating-badge cold"><i class="fas fa-snowflake"></i> Cold</span>'
                        };
                        return ratings[value] || '-';
                    }
                },
                {
                    key: 'status', label: 'ステータス', width: 110,
                    type: 'badge',
                    options: [
                        { value: 'new', label: '新規' },
                        { value: 'contacted', label: '連絡済み' },
                        { value: 'qualified', label: '適格' },
                        { value: 'unqualified', label: '不適格' }
                    ]
                },
                {
                    key: 'source', label: 'ソース', width: 120,
                    type: 'select',
                    options: [
                        { value: 'web', label: 'Webサイト' },
                        { value: 'referral', label: '紹介' },
                        { value: 'campaign', label: 'キャンペーン' },
                        { value: 'event', label: 'イベント' },
                        { value: 'advertisement', label: '広告' },
                        { value: 'partner', label: 'パートナー' },
                        { value: 'other', label: 'その他' }
                    ]
                },
                {
                    key: 'createdAt', label: '登録日', width: 110,
                    render: (value) => formatDate(value)
                }
            ]
        });
    }
    searchLeads();
}

// リード検索実行
function searchLeads() {
    const searchText = (document.getElementById('leadSearchText')?.value || '').toLowerCase();
    const statusFilter = document.getElementById('leadStatusFilter')?.value || '';
    const ratingFilter = document.getElementById('leadRatingFilter')?.value || '';
    const sourceFilter = document.getElementById('leadSourceFilter')?.value || '';

    let leads = dataManager.getLeads();

    if (searchText) {
        leads = leads.filter(lead =>
            lead.company.toLowerCase().includes(searchText) ||
            (lead.lastName + lead.firstName).toLowerCase().includes(searchText) ||
            (lead.title || '').toLowerCase().includes(searchText) ||
            (lead.email || '').toLowerCase().includes(searchText)
        );
    }
    if (statusFilter) leads = leads.filter(lead => lead.status === statusFilter);
    if (ratingFilter) leads = leads.filter(lead => lead.rating === ratingFilter);
    if (sourceFilter) leads = leads.filter(lead => lead.source === sourceFilter);

    leads = leads.map(lead => ({
        ...lead,
        displayName: `${lead.lastName} ${lead.firstName}`
    }));

    leadsTable.setData(leads);
}

// リード検索クリア
function clearLeadSearch() {
    const fields = ['leadSearchText', 'leadStatusFilter', 'leadRatingFilter', 'leadSourceFilter'];
    fields.forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    searchLeads();
}

// 旧関数互換
function filterLeads() { searchLeads(); }

// 商談一覧読み込み
function loadOpportunities() {
    // CHG-013: バリアントセレクト初期化
    initVariantSelect('opportunityVariantSelect', 'SCR-0004');

    // 取引先フィルタを動的生成
    const accountFilter = document.getElementById('opportunityAccountFilter');
    if (accountFilter && accountFilter.options.length <= 1) {
        const accounts = dataManager.getAccounts();
        accountFilter.innerHTML = '<option value="">すべて</option>' +
            accounts.map(a => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
    }

    // セクターフィルタを動的生成
    const sectorFilter = document.getElementById('opportunitySectorFilter');
    if (sectorFilter && sectorFilter.options.length <= 1) {
        const sectors = dataManager.getMaster('sector');
        sectorFilter.innerHTML = '<option value="">すべて</option>' +
            sectors.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
    }

    // アカウント担当者フィルタを動的生成
    const managerFilter = document.getElementById('opportunityManagerFilter');
    if (managerFilter && managerFilter.options.length <= 1) {
        const members = dataManager.getMaster('member');
        managerFilter.innerHTML = '<option value="">すべて</option>' +
            members.map(m => `<option value="${m.id}">${escapeHtml(m.name)}</option>`).join('');
    }

    if (!opportunitiesTable) {
        // フェーズ選択肢を生成
        const phaseOptions = (typeof OPPORTUNITY_PHASES !== 'undefined' ? OPPORTUNITY_PHASES : []).map(p => ({
            value: String(p.id), label: p.name
        }));

        // セクター選択肢を生成
        const sectorOptions = dataManager.getMaster('sector').map(s => ({
            value: s.id, label: s.name
        }));

        // アカウント担当者選択肢を生成
        const managerOptions = dataManager.getMaster('member').map(m => ({
            value: m.id, label: m.name
        }));

        opportunitiesTable = createEnhancedTable('opportunitiesTableContainer', {
            columns: [
                {
                    key: 'name', label: '商談名', width: 180,
                    render: (value, row) => `<a href="opportunity-detail.html?id=${row.id}" target="_blank" class="table-link">${escapeHtml(value)}</a>`
                },
                {
                    key: 'accountName', label: '取引先', width: 160,
                    render: (value, row) => row.accountId ? `<a href="account-detail.html?id=${row.accountId}" target="_blank" class="table-link table-link-sub">${escapeHtml(value)}</a>` : escapeHtml(value || '')
                },
                { key: 'endUser', label: 'エンドユーザー', width: 160 },
                {
                    key: 'sectorId', label: 'セクター', width: 130,
                    type: 'select',
                    options: sectorOptions,
                    render: (value) => {
                        const sector = dataManager.getMaster('sector').find(s => s.id === value);
                        return escapeHtml(sector ? sector.name : '');
                    }
                },
                {
                    key: 'accountManagerId', label: 'アカウント担当者', width: 140,
                    type: 'select',
                    options: managerOptions,
                    render: (value) => {
                        const member = dataManager.getMaster('member').find(m => m.id === value);
                        return escapeHtml(member ? member.name : '');
                    }
                },
                {
                    key: 'amount', label: '金額', width: 120,
                    render: (value) => `<span style="display:block;text-align:right;">${formatCurrency(value)}</span>`
                },
                {
                    key: 'phaseId', label: 'フェーズ', width: 140,
                    type: 'select',
                    options: phaseOptions,
                    render: (value) => {
                        const phase = (typeof OPPORTUNITY_PHASES !== 'undefined' ? OPPORTUNITY_PHASES : []).find(p => p.id === value);
                        return escapeHtml(phase ? phase.name : '');
                    }
                },
                {
                    key: 'probability', label: '確度', width: 80,
                    render: (value) => `<span style="display:block;text-align:right;">${value || 0}%</span>`
                },
                {
                    key: 'expectedOrderDate', label: '受注予定日', width: 120,
                    render: (value) => formatDate(value)
                },
                {
                    key: 'contractStartDate', label: '契約開始', width: 110,
                    render: (value) => formatDate(value)
                },
                {
                    key: 'contractEndDate', label: '契約終了', width: 110,
                    render: (value) => formatDate(value)
                },
                // CHG-012: 最終アクション日列追加
                {
                    key: 'lastActionDate', label: '最終アクション日', width: 130,
                    render: (value) => formatDate(value)
                }
            ]
        });
    }
    searchOpportunities();
}

// 商談検索実行
function searchOpportunities() {
    const searchText = (document.getElementById('opportunitySearchText')?.value || '').toLowerCase();
    const accountFilter = document.getElementById('opportunityAccountFilter')?.value || '';
    const phaseFilter = document.getElementById('opportunityPhaseFilter')?.value || '';
    const sectorFilter = document.getElementById('opportunitySectorFilter')?.value || '';
    const managerFilter = document.getElementById('opportunityManagerFilter')?.value || '';
    const orderDateFrom = document.getElementById('opportunityOrderDateFrom')?.value || '';
    const orderDateTo = document.getElementById('opportunityOrderDateTo')?.value || '';
    const contractStartFilter = document.getElementById('opportunityContractStartFilter')?.value || '';
    const contractEndFilter = document.getElementById('opportunityContractEndFilter')?.value || '';
    // CHG-012: 最終アクション日フィルタ
    const lastActionDateFrom = document.getElementById('opportunityLastActionDateFrom')?.value || '';
    const lastActionDateTo = document.getElementById('opportunityLastActionDateTo')?.value || '';
    const lastActionMode = document.getElementById('opportunityLastActionMode')?.value || 'include';

    let opportunities = dataManager.getOpportunities();

    if (searchText) {
        opportunities = opportunities.filter(opp => {
            const account = dataManager.getAccount(opp.accountId);
            return opp.name.toLowerCase().includes(searchText) ||
                   (account && account.name.toLowerCase().includes(searchText)) ||
                   (opp.endUser && opp.endUser.toLowerCase().includes(searchText));
        });
    }
    if (accountFilter) opportunities = opportunities.filter(opp => opp.accountId === accountFilter);
    if (phaseFilter) opportunities = opportunities.filter(opp => opp.phaseId === parseInt(phaseFilter));
    if (sectorFilter) opportunities = opportunities.filter(opp => opp.sectorId === sectorFilter);
    if (managerFilter) opportunities = opportunities.filter(opp => opp.accountManagerId === managerFilter);
    if (orderDateFrom) opportunities = opportunities.filter(opp => opp.expectedOrderDate && opp.expectedOrderDate >= orderDateFrom);
    if (orderDateTo) opportunities = opportunities.filter(opp => opp.expectedOrderDate && opp.expectedOrderDate <= orderDateTo);
    if (contractStartFilter) opportunities = opportunities.filter(opp => opp.contractStartDate && opp.contractStartDate >= contractStartFilter);
    if (contractEndFilter) opportunities = opportunities.filter(opp => opp.contractEndDate && opp.contractEndDate <= contractEndFilter);

    // CHG-012: 最終アクション日フィルタ
    if (lastActionDateFrom || lastActionDateTo) {
        opportunities = opportunities.filter(opp => {
            const lastAction = opp.lastActionDate || '';
            let inRange = true;
            if (lastActionDateFrom && lastActionDateTo) {
                inRange = lastAction >= lastActionDateFrom && lastAction <= lastActionDateTo;
            } else if (lastActionDateFrom) {
                inRange = lastAction >= lastActionDateFrom;
            } else if (lastActionDateTo) {
                inRange = lastAction <= lastActionDateTo;
            }
            // "含む"モード: 期間内にアクションがあるものを表示
            // "含まない"モード: 期間内にアクションがないものを表示
            if (lastActionMode === 'exclude') {
                return !inRange || !lastAction;
            }
            return inRange && !!lastAction;
        });
    }

    // 表示用フィールドを追加
    opportunities = opportunities.map(opp => {
        const account = dataManager.getAccount(opp.accountId);
        const phase = (typeof OPPORTUNITY_PHASES !== 'undefined' ? OPPORTUNITY_PHASES : []).find(p => p.id === opp.phaseId);
        return {
            ...opp,
            accountName: account ? account.name : '',
            phaseName: phase ? phase.name : ''
        };
    });

    opportunitiesTable.setData(opportunities);
}

// 商談検索クリア
function clearOpportunitySearch() {
    const fields = [
        'opportunitySearchText', 'opportunityAccountFilter', 'opportunityPhaseFilter',
        'opportunitySectorFilter', 'opportunityManagerFilter',
        'opportunityOrderDateFrom', 'opportunityOrderDateTo',
        'opportunityContractStartFilter', 'opportunityContractEndFilter',
        // CHG-012: 最終アクション日フィールド
        'opportunityLastActionDateFrom', 'opportunityLastActionDateTo'
    ];
    fields.forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    // CHG-012: 最終アクション期間モードをデフォルトに戻す
    const modeEl = document.getElementById('opportunityLastActionMode');
    if (modeEl) modeEl.value = 'include';
    searchOpportunities();
}

// 旧関数互換
function filterOpportunities() { searchOpportunities(); }

// 取引先一覧読み込み
function loadAccounts() {
    if (!accountsTable) {
        accountsTable = createEnhancedTable('accountsTableContainer', {
            columns: [
                {
                    key: 'accountCode', label: '取引先ID', width: 120,
                    render: (value) => escapeHtml(value || '')
                },
                {
                    key: 'name', label: '会社名', width: 180,
                    render: (value, row) => `<a href="account-detail.html?id=${row.id}" target="_blank" class="table-link">${escapeHtml(value)}</a>`
                },
                {
                    key: 'industry', label: '業種', width: 130,
                    type: 'select',
                    options: [
                        { value: 'it', label: 'IT・通信' },
                        { value: 'finance', label: '金融・保険' },
                        { value: 'manufacturing', label: '製造業' },
                        { value: 'retail', label: '小売・流通' },
                        { value: 'service', label: 'サービス業' },
                        { value: 'other', label: 'その他' }
                    ]
                },
                {
                    key: 'accountOwnerId', label: 'アカウントオーナー', width: 150,
                    render: (value) => {
                        if (!value) return '-';
                        const user = dataManager.getUser(value);
                        return escapeHtml(user ? user.name : value);
                    }
                },
                { key: 'phone', label: '電話番号', width: 140 },
                {
                    key: 'rank', label: 'ランク', width: 90,
                    type: 'select',
                    options: [
                        { value: 'A', label: 'Aランク' },
                        { value: 'B', label: 'Bランク' },
                        { value: 'C', label: 'Cランク' }
                    ]
                },
                {
                    key: 'paymentMethod', label: '精算方法', width: 120,
                    render: (value) => escapeHtml(value || '-')
                },
                {
                    key: 'paymentTerms', label: '支払いサイト', width: 160,
                    render: (value) => escapeHtml(value || '-')
                }
            ]
        });
    }
    searchAccounts();
}

// 取引先検索実行
function searchAccounts() {
    const accountCodeSearch = (document.getElementById('accountCodeSearch')?.value || '').toLowerCase();
    const searchText = (document.getElementById('accountSearchText')?.value || '').toLowerCase();
    const industryFilter = document.getElementById('accountIndustryFilter')?.value || '';
    const rankFilter = document.getElementById('accountRankFilter')?.value || '';

    let accounts = dataManager.getAccounts();

    if (accountCodeSearch) {
        accounts = accounts.filter(acc =>
            (acc.accountCode || '').toLowerCase().includes(accountCodeSearch)
        );
    }
    if (searchText) {
        accounts = accounts.filter(acc =>
            acc.name.toLowerCase().includes(searchText)
        );
    }
    if (industryFilter) accounts = accounts.filter(acc => acc.industry === industryFilter);
    if (rankFilter) accounts = accounts.filter(acc => acc.rank === rankFilter);

    accountsTable.setData(accounts);
}

// 取引先検索クリア
function clearAccountSearch() {
    const fields = ['accountCodeSearch', 'accountSearchText', 'accountIndustryFilter', 'accountRankFilter'];
    fields.forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    searchAccounts();
}

// 旧関数互換
function filterAccounts() { searchAccounts(); }

// 活動一覧読み込み
function loadActivities() {
    const activities = dataManager.getActivities()
        .sort((a, b) => new Date(b.datetime) - new Date(a.datetime));
    const timeline = document.getElementById('activityTimeline');
    if (!timeline) return;

    const typeIcons = {
        'call': 'fa-phone',
        'email': 'fa-envelope',
        'meeting': 'fa-users',
        'task': 'fa-tasks'
    };

    const typeLabels = {
        'call': '電話',
        'email': 'メール',
        'meeting': '訪問・会議',
        'task': 'タスク'
    };

    timeline.innerHTML = activities.map(act => `
        <div class="timeline-item">
            <div class="timeline-icon">
                <i class="fas ${typeIcons[act.type] || 'fa-circle'}"></i>
            </div>
            <div class="timeline-content">
                <div class="timeline-title">${escapeHtml(act.subject)}</div>
                <div class="timeline-meta">
                    <span>${typeLabels[act.type] || act.type}</span> ・
                    <span>${formatDateTime(act.datetime)}</span>
                </div>
                ${act.description ? `<p>${escapeHtml(act.description)}</p>` : ''}
            </div>
        </div>
    `).join('');
}

// === CHG-002追加: 案件管理 ===

// 案件一覧読み込み
function loadProjects() {
    // CHG-013: バリアントセレクト初期化
    initVariantSelect('projectVariantSelect', 'SCR-0008');

    // 取引先フィルタを動的生成
    const accountFilter = document.getElementById('projectAccountFilter');
    if (accountFilter && accountFilter.options.length <= 1) {
        const accounts = dataManager.getAccounts();
        accountFilter.innerHTML = '<option value="">すべて</option>' +
            accounts.map(a => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
    }

    if (!projectsTable) {
        projectsTable = createEnhancedTable('projectsTableContainer', {
            columns: [
                {
                    key: 'name', label: '案件名', width: 180,
                    render: (value, row) => `<a href="project-detail.html?id=${row.id}" target="_blank" class="table-link">${escapeHtml(value)}</a>`
                },
                {
                    key: 'accountName', label: '取引先', width: 160,
                    render: (value, row) => row.accountId ? `<a href="account-detail.html?id=${row.accountId}" target="_blank" class="table-link table-link-sub">${escapeHtml(value)}</a>` : escapeHtml(value || '')
                },
                { key: 'endUser', label: 'エンドユーザー', width: 160 },
                {
                    key: 'contractAmount', label: '契約金額', width: 130,
                    render: (value) => `<span style="display:block;text-align:right;">${formatCurrency(value)}</span>`
                },
                {
                    key: 'status', label: 'ステータス', width: 110,
                    type: 'badge',
                    options: [
                        { value: 'planning', label: '計画中' },
                        { value: 'in_progress', label: '進行中' },
                        { value: 'completed', label: '完了' },
                        { value: 'on_hold', label: '保留' }
                    ]
                },
                {
                    key: 'startDate', label: '開始日', width: 110,
                    render: (value) => formatDate(value)
                },
                {
                    key: 'endDate', label: '終了予定日', width: 120,
                    render: (value) => formatDate(value)
                }
            ]
        });
    }
    searchProjects();
}

// 案件検索実行
function searchProjects() {
    const searchText = (document.getElementById('projectSearchText')?.value || '').toLowerCase();
    const accountFilterVal = document.getElementById('projectAccountFilter')?.value || '';
    const statusFilter = document.getElementById('projectStatusFilter')?.value || '';

    let projects = dataManager.getProjects();

    if (searchText) {
        projects = projects.filter(proj => {
            const account = dataManager.getAccount(proj.accountId);
            return proj.name.toLowerCase().includes(searchText) ||
                   (account && account.name.toLowerCase().includes(searchText)) ||
                   (proj.endUser && proj.endUser.toLowerCase().includes(searchText));
        });
    }
    if (accountFilterVal) projects = projects.filter(proj => proj.accountId === accountFilterVal);
    if (statusFilter) projects = projects.filter(proj => proj.status === statusFilter);

    // 表示用フィールドを追加
    projects = projects.map(proj => {
        const account = dataManager.getAccount(proj.accountId);
        return {
            ...proj,
            accountName: account ? account.name : ''
        };
    });

    projectsTable.setData(projects);
}

// 案件検索クリア
function clearProjectSearch() {
    const fields = ['projectSearchText', 'projectAccountFilter', 'projectStatusFilter'];
    fields.forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    searchProjects();
}

// 旧関数互換
function filterProjects() { searchProjects(); }

// === CHG-002追加, CHG-003強化: アサイン状況 ===

// ダッシュボードカード折りたたみ
function toggleAssignDashboard() {
    const section = document.querySelector('.assign-dashboard-section');
    if (section) section.classList.toggle('collapsed');
}

let assignMatrixTable = null;

// アサイン一覧読み込み（CHG-003: マトリックス表示）
function loadAssignments() {
    initAssignmentFilters();
    searchAssignments();
}

// アサインフィルタ初期化
function initAssignmentFilters() {
    // 期間フィルタ初期化（6カ月表示）
    const now = new Date();
    const startMonth = document.getElementById('assignStartMonth');
    const endMonth = document.getElementById('assignEndMonth');

    if (startMonth && !startMonth.value) {
        startMonth.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }
    if (endMonth && !endMonth.value) {
        const end = new Date(now);
        end.setMonth(end.getMonth() + 5);
        endMonth.value = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}`;
    }

    // セクター・クラスフィルタ
    const sectorFilter = document.getElementById('assignSectorFilter');
    const classFilter = document.getElementById('assignClassFilter');

    if (sectorFilter && sectorFilter.options.length <= 1) {
        const sectors = dataManager.getMaster('sector');
        sectorFilter.innerHTML = '<option value="">すべて</option>' +
            sectors.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
    }

    if (classFilter && classFilter.options.length <= 1) {
        const classes = dataManager.getMaster('class');
        classFilter.innerHTML = '<option value="">すべて</option>' +
            classes.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    }
}

// アサイン検索フィルタ取得
function getAssignmentFilters() {
    return {
        sector: document.getElementById('assignSectorFilter')?.value || null,
        classId: document.getElementById('assignClassFilter')?.value || null,
        memberName: document.getElementById('assignMemberSearch')?.value || null,
        bpFlag: (() => {
            const val = document.getElementById('assignBpFilter')?.value;
            if (val === 'true') return true;
            if (val === 'false') return false;
            return undefined;
        })()
    };
}

// クラスグループ取得
function getClassGroup(classId) {
    const classes = dataManager.getMaster('class');
    const cls = classes.find(c => c.id === classId);
    return cls ? (cls.group || null) : null;
}

// アサイン検索実行（ダッシュボード+マトリックス両方更新）
function searchAssignments() {
    // 期間変更で月列が変わるため、テーブルを再構築
    assignMatrixTable = null;
    const container = document.getElementById('assignmentMatrixContainer');
    if (container) container.innerHTML = '';
    renderAssignDashboard();
    renderAssignMatrix();
}

// アサイン検索クリア
function clearAssignmentSearch() {
    ['assignSectorFilter', 'assignClassFilter', 'assignMemberSearch', 'assignBpFilter'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    searchAssignments();
}

// 直近3カ月ダッシュボード描画
function renderAssignDashboard() {
    const container = document.getElementById('assignDashboard');
    if (!container) return;

    const now = new Date();
    const dashMonths = [];
    for (let i = 0; i < 3; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
        dashMonths.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }

    const filters = getAssignmentFilters();
    const allMembers = dataManager.getMembersWithDetails();
    const classes = dataManager.getMaster('class');

    container.innerHTML = dashMonths.map(month => {
        const matrix = dataManager.getAssignmentMatrix(month, month, filters);
        const totalCount = matrix.members.length;

        // クラスグループ別にメンバーを分類し、稼働率を集計
        const groups = { m_plus: [], amsc: [], ac: [] };
        matrix.members.forEach(m => {
            // メンバーマスタからclassIdを取得
            const memberData = allMembers.find(mem => mem.id === m.memberId);
            const classId = memberData ? memberData.classId : null;
            const group = getClassGroup(classId);
            if (group && groups[group]) {
                const rate = m.assignments[0] ? m.assignments[0].allocationRate : 0;
                groups[group].push(rate);
            }
        });

        // 平均稼働率計算
        function calcAvg(rates) {
            if (rates.length === 0) return '-';
            const avg = Math.round(rates.reduce((s, r) => s + r, 0) / rates.length);
            return avg + '%';
        }

        const d = new Date(month + '-01');
        const monthLabel = `${d.getFullYear()}年${d.getMonth() + 1}月`;

        return `
            <div class="assign-month-card">
                <div class="month-card-header">${monthLabel}</div>
                <div class="month-card-metrics">
                    <div class="month-metric">
                        <div class="metric-label">メンバー数</div>
                        <div class="metric-value">${totalCount}<span class="metric-unit">名</span></div>
                    </div>
                    <div class="month-metric">
                        <div class="metric-label">M以上稼働率</div>
                        <div class="metric-value">${calcAvg(groups.m_plus)}</div>
                    </div>
                    <div class="month-metric">
                        <div class="metric-label">AM/SC稼働率</div>
                        <div class="metric-value">${calcAvg(groups.amsc)}</div>
                    </div>
                    <div class="month-metric">
                        <div class="metric-label">A/C稼働率</div>
                        <div class="metric-value">${calcAvg(groups.ac)}</div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// 稼働状況マトリックス描画（EnhancedTable版）
function renderAssignMatrix() {
    const startMonth = document.getElementById('assignStartMonth')?.value;
    const endMonth = document.getElementById('assignEndMonth')?.value;
    if (!startMonth || !endMonth) return;

    const filters = getAssignmentFilters();
    const matrix = dataManager.getAssignmentMatrix(startMonth, endMonth, filters);
    const classes = dataManager.getMaster('class');
    const allMembers = dataManager.getMembersWithDetails();

    // セクター・クラスの選択肢を構築
    const sectorSet = new Set();
    const classSet = new Set();
    const classLabelMap = {};
    matrix.members.forEach(m => {
        if (m.sector) sectorSet.add(m.sector);
        const memberData = allMembers.find(mem => mem.id === m.memberId);
        const cls = classes.find(c => c.id === (memberData ? memberData.classId : ''));
        if (cls) {
            const label = cls.code || cls.name;
            classSet.add(label);
            classLabelMap[memberData.classId] = label;
        }
    });

    const sectorOptions = Array.from(sectorSet).sort().map(s => ({ value: s, label: s }));
    const classOptions = Array.from(classSet).sort().map(c => ({ value: c, label: c }));

    // クラスのカスタムソート順（降順: SM > ASM > M > AM > SC > C > A）
    const CLASS_SORT_ORDER = { 'SM': 7, 'ASM': 6, 'M': 5, 'AM': 4, 'SC': 3, 'C': 2, 'A': 1 };
    const classComparator = (a, b) => {
        const orderA = CLASS_SORT_ORDER[a] || 0;
        const orderB = CLASS_SORT_ORDER[b] || 0;
        return orderA - orderB;
    };

    // 列定義：固定列 + 動的月列
    const columns = [
        {
            key: 'memberName', label: 'メンバー', width: 140,
            render: (value) => `<strong>${escapeHtml(value)}</strong>`
        },
        {
            key: 'classLabel', label: 'クラス', width: 100,
            type: 'select',
            options: classOptions,
            sortComparator: classComparator
        },
        {
            key: 'sector', label: 'セクター', width: 120,
            type: 'select',
            options: sectorOptions
        },
        {
            key: 'bpLabel', label: '区分', width: 80,
            type: 'select',
            options: [
                { value: '社員', label: '社員' },
                { value: 'BP', label: 'BP' }
            ]
        }
    ];

    // 月列を動的に追加
    matrix.months.forEach((monthKey, idx) => {
        const d = new Date(monthKey + '-01');
        const label = `${d.getFullYear()}/${d.getMonth() + 1}月`;
        columns.push({
            key: `month_${idx}`,
            label: label,
            width: 100,
            sortable: true,
            filterable: false,
            render: (value, row) => {
                const a = row._assignments[idx];
                if (!a) return '-';
                const rawTotal = a.rawTotalRate !== undefined ? a.rawTotalRate : a.allocationRate;

                // 0%
                if (rawTotal === 0) {
                    return '<span class="matrix-rate rate-zero">0%</span>';
                }

                // 受注(phaseId=8)/提案(それ以外)に分類
                let wonRate = 0;
                let proposalRate = 0;
                const phaseGroups = {};
                (a.details || []).forEach(d => {
                    const key = d.phaseName || '不明';
                    if (!phaseGroups[key]) {
                        phaseGroups[key] = { projects: [], phaseId: d.phaseId };
                    }
                    phaseGroups[key].projects.push(d);
                    if (d.phaseId === 8) {
                        wonRate += d.allocationRate;
                    } else {
                        proposalRate += d.allocationRate;
                    }
                });

                // ツールチップ（フェーズ別内訳 = 商談一覧）
                const tooltipLines = [];
                Object.keys(phaseGroups).sort((ka, kb) => {
                    return (phaseGroups[kb].phaseId || 0) - (phaseGroups[ka].phaseId || 0);
                }).forEach(phaseName => {
                    phaseGroups[phaseName].projects.forEach(p => {
                        tooltipLines.push(phaseName + '：' + (p.projectName || '-') + '（' + p.allocationRate + '%）');
                    });
                });
                const tip = escapeHtml(tooltipLines.join('\n'));

                // CHG-017: 100%超は現行テキスト表示（ツールチップ付き）
                if (rawTotal > 100) {
                    return '<span class="matrix-rate rate-full" title="' + tip + '">' + rawTotal + '%</span>';
                }

                // 表示パーセンテージ（受注の%）
                const displayPct = wonRate + '%';

                return '<div class="rate-stacked-bar" title="' + tip + '">' +
                    (wonRate > 0 ? '<div class="rate-segment rate-won" style="width:' + wonRate + '%"></div>' : '') +
                    (proposalRate > 0 ? '<div class="rate-segment rate-proposal" style="width:' + proposalRate + '%"></div>' : '') +
                    '<span class="rate-stacked-label">' + displayPct + '</span>' +
                '</div>';
            }
        });
    });

    // データ行構築
    const tableData = matrix.members.map(m => {
        const memberData = allMembers.find(mem => mem.id === m.memberId);
        const cls = classes.find(c => c.id === (memberData ? memberData.classId : ''));
        const classLabel = cls ? (cls.code || cls.name) : '-';

        const row = {
            memberId: m.memberId,
            memberName: m.memberName,
            classLabel: classLabel,
            sector: m.sector || '',
            bpLabel: m.isBp ? 'BP' : '社員',
            _assignments: m.assignments
        };

        // 月別データ（ソート用に数値を格納）
        m.assignments.forEach((a, idx) => {
            row[`month_${idx}`] = a.rawTotalRate !== undefined ? a.rawTotalRate : a.allocationRate;
        });

        return row;
    });

    // EnhancedTable を作成 or 更新
    if (!assignMatrixTable) {
        assignMatrixTable = createEnhancedTable('assignmentMatrixContainer', {
            columns: columns,
            onRowClick: null
        });
    } else {
        // 列定義を更新（期間変更時に月列が変わる）
        assignMatrixTable.columns = columns;
        assignMatrixTable.columnWidths = {};
        columns.forEach(col => {
            if (col.width) assignMatrixTable.columnWidths[col.key] = col.width;
        });
    }

    assignMatrixTable.setData(tableData);
}

// 互換用
function loadAssignmentMatrix() { renderAssignMatrix(); }
function toggleMatrixBlock(block) { block.classList.toggle('collapsed'); }

// === CHG-002追加, CHG-003強化: 権限管理 ===

// 権限管理読み込み
function loadUsers() {
    loadUserRoleSelect();
    filterUsers();
    loadRoles();
    loadPermissionMatrix();
}

// ユーザーロールセレクト更新
function loadUserRoleSelect() {
    const select = document.getElementById('userRoleSelect');
    if (!select) return;

    const roles = dataManager.getRoles();
    select.innerHTML = roles.map(r =>
        `<option value="${r.id}" ${r.isDefault ? 'selected' : ''}>${escapeHtml(r.name)}</option>`
    ).join('');
}

// ユーザー一覧フィルタ
function filterUsers() {
    const statusFilter = document.getElementById('userStatusFilter')?.value || 'all';
    const searchText = document.getElementById('userSearch')?.value?.toLowerCase() || '';

    let users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');

    // ステータスフィルタ
    if (statusFilter === 'active') {
        users = users.filter(u => u.isActive);
    } else if (statusFilter === 'inactive') {
        users = users.filter(u => !u.isActive);
    }

    // 検索フィルタ
    if (searchText) {
        users = users.filter(u =>
            u.name.toLowerCase().includes(searchText) ||
            u.email.toLowerCase().includes(searchText)
        );
    }

    renderUsersTable(users);
}

// ユーザーテーブル描画
function renderUsersTable(users) {
    const tbody = document.getElementById('usersTableBody');
    if (!tbody) return;

    const roles = dataManager.getRoles();

    tbody.innerHTML = users.map(user => {
        const role = roles.find(r => r.id === user.roleId) || { name: user.role || '-' };
        const statusClass = user.isActive ? 'active' : 'inactive';
        const statusText = user.isActive ? '有効' : '無効';
        const toggleBtn = user.isActive
            ? `<button class="btn btn-sm btn-link" onclick="deactivateUser('${user.id}')" title="無効化"><i class="fas fa-ban"></i></button>`
            : `<button class="btn btn-sm btn-link" onclick="activateUser('${user.id}')" title="有効化" style="color:var(--success-color);"><i class="fas fa-check"></i></button>`;

        return `
            <tr>
                <td>${escapeHtml(user.id)}</td>
                <td>${escapeHtml(user.name)}</td>
                <td>${escapeHtml(user.email)}</td>
                <td>${escapeHtml(role.name)}</td>
                <td><span class="user-status ${statusClass}">${statusText}</span></td>
                <td>
                    <button class="btn btn-sm btn-link" onclick="editUser('${user.id}')"><i class="fas fa-edit"></i></button>
                    ${toggleBtn}
                </td>
            </tr>
        `;
    }).join('');
}

// ユーザー保存
function saveUser(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);

    const userId = formData.get('id');
    const user = {
        name: formData.get('name'),
        email: formData.get('email'),
        roleId: formData.get('roleId')
    };

    if (userId) {
        user.id = userId;
    }

    // ロール名も設定（互換性維持）
    const roles = dataManager.getRoles();
    const role = roles.find(r => r.id === user.roleId);
    if (role) user.role = role.name.toLowerCase().replace(/[^a-z]/g, '');

    dataManager.saveUser(user);
    closeModal('userModal');
    form.reset();
    document.getElementById('userFormId').value = '';
    filterUsers();
    showToast(userId ? 'ユーザーを更新しました' : 'ユーザーを追加しました', 'success');
}

// ユーザー編集
function editUser(userId) {
    const user = dataManager.getUser(userId);
    if (!user) return;

    document.getElementById('userModalTitle').textContent = 'ユーザー編集';
    const form = document.getElementById('userForm');
    document.getElementById('userFormId').value = user.id;
    form.elements['name'].value = user.name;
    form.elements['email'].value = user.email;
    if (form.elements['roleId']) {
        form.elements['roleId'].value = user.roleId || '';
    }

    openModal('userModal');
}

// ユーザー無効化
function deactivateUser(userId) {
    if (confirm('このユーザーを無効化しますか？')) {
        dataManager.deleteUser(userId);
        filterUsers();
        showToast('ユーザーを無効化しました', 'success');
    }
}

// ユーザー有効化
function activateUser(userId) {
    dataManager.activateUser(userId);
    filterUsers();
    showToast('ユーザーを有効化しました', 'success');
}

// ロール一覧読み込み
function loadRoles() {
    const roles = dataManager.getRoles();
    const tbody = document.getElementById('rolesTableBody');
    if (!tbody) return;

    tbody.innerHTML = roles.map(role => {
        const deleteBtn = role.name === '管理者'
            ? ''
            : `<button class="btn btn-sm btn-link" onclick="deleteRole('${role.id}')" style="color:var(--danger-color);"><i class="fas fa-trash"></i></button>`;

        return `
            <tr>
                <td>${escapeHtml(role.id)}</td>
                <td>${escapeHtml(role.name)}</td>
                <td>${escapeHtml(role.description || '')}</td>
                <td>${role.isDefault ? '☆' : ''}</td>
                <td>
                    <button class="btn btn-sm btn-link" onclick="editRole('${role.id}')"><i class="fas fa-edit"></i></button>
                    ${deleteBtn}
                </td>
            </tr>
        `;
    }).join('');
}

// ロールモーダルを開く
function openRoleModal(roleId = null) {
    const form = document.getElementById('roleForm');
    form.reset();
    document.getElementById('roleFormId').value = '';

    if (roleId) {
        const role = dataManager.getRole(roleId);
        if (role) {
            document.getElementById('roleModalTitle').textContent = 'ロール編集';
            document.getElementById('roleFormId').value = role.id;
            form.elements['name'].value = role.name;
            form.elements['description'].value = role.description || '';
            form.elements['isDefault'].checked = role.isDefault;
        }
    } else {
        document.getElementById('roleModalTitle').textContent = 'ロール追加';
    }

    openModal('roleModal');
}

// ロール編集
function editRole(roleId) {
    openRoleModal(roleId);
}

// ロール保存
function saveRole(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);

    const roleId = formData.get('id');
    const role = {
        name: formData.get('name'),
        description: formData.get('description'),
        isDefault: formData.get('isDefault') === 'on'
    };

    if (roleId) {
        role.id = roleId;
    }

    dataManager.saveRole(role);

    if (role.isDefault) {
        dataManager.setDefaultRole(role.id);
    }

    closeModal('roleModal');
    form.reset();
    loadRoles();
    loadUserRoleSelect();
    showToast(roleId ? 'ロールを更新しました' : 'ロールを追加しました', 'success');
}

// ロール削除
function deleteRole(roleId) {
    if (confirm('このロールを削除しますか？')) {
        try {
            dataManager.deleteRole(roleId);
            loadRoles();
            showToast('ロールを削除しました', 'success');
        } catch (e) {
            showToast(e.message, 'error');
        }
    }
}

// 権限マトリックス読み込み
function loadPermissionMatrix() {
    const tbody = document.getElementById('permissionMatrixBody');
    if (!tbody) return;

    const screens = [
        { id: 'dashboard', name: 'ダッシュボード', actions: ['read'] },
        { id: 'leads', name: 'リード管理', actions: ['read', 'create', 'update', 'delete'] },
        { id: 'opportunities', name: '商談管理', actions: ['read', 'create', 'update', 'delete'] },
        { id: 'projects', name: '案件管理', actions: ['read', 'create', 'update', 'delete'] },
        { id: 'masters', name: 'マスタ管理', actions: ['read', 'update'] },
        { id: 'permissions', name: '権限管理', actions: ['read', 'update'] }
    ];

    const actionLabels = { read: '参照', create: '作成', update: '編集', delete: '削除' };
    const roles = dataManager.getRoles();

    let html = '';
    screens.forEach((screen, idx) => {
        // 画面ヘッダー行
        html += `<tr class="screen-header"><td colspan="5">${screen.name}</td></tr>`;

        // 各操作行
        screen.actions.forEach(action => {
            html += `<tr class="screen-row"><td style="padding-left:32px;">- ${actionLabels[action]}</td>`;
            roles.forEach(role => {
                const perms = role.permissions?.find(p => p.screen === screen.id);
                const allowed = perms?.actions?.includes(action);
                const icon = allowed
                    ? '<i class="fas fa-circle permission-icon allowed"></i>'
                    : '<i class="fas fa-times permission-icon denied"></i>';
                html += `<td>${icon}</td>`;
            });
            html += '</tr>';
        });
    });

    tbody.innerHTML = html;
}

// 権限タブ切替
function showPermissionTab(tabId) {
    // タブボタン更新
    document.querySelectorAll('.tab-button').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    // タブコンテンツ更新
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.toggle('active', content.id === `tab-${tabId}`);
    });

    // データ再読み込み
    if (tabId === 'users') filterUsers();
    else if (tabId === 'roles') loadRoles();
    else if (tabId === 'matrix') loadPermissionMatrix();
}

// === CHG-003追加: マスタ管理 ===

let currentMaster = 'member';
let masterEditMode = false;

// マスタ管理読み込み
function loadMasters() {
    updateMasterCounts();
    selectMaster('member');
}

// マスタカウント更新
function updateMasterCounts() {
    const masterTypes = ['member', 'class', 'sector', 'probability', 'price', 'item', 'contractType', 'dealType', 'tier', 'lostReason'];
    masterTypes.forEach(type => {
        const count = dataManager.getMaster(type).length;
        const el = document.getElementById(`master-count-${type}`);
        if (el) el.textContent = `${count}件`;
    });
    // フェーズは別データ
    const phaseEl = document.getElementById('master-count-phase');
    if (phaseEl) phaseEl.textContent = `${OPPORTUNITY_PHASES.length}件`;
}

// マスタ選択
function selectMaster(type) {
    currentMaster = type;

    // セレクターカードのアクティブ切替
    document.querySelectorAll('.master-selector-card').forEach(card => {
        card.classList.remove('active');
        if (card.dataset.master === type) card.classList.add('active');
    });

    // 選択中マスタ名更新
    const masterNames = {
        'member': 'メンバー', 'class': 'クラス', 'sector': 'セクター',
        'phase': '商談フェーズ', 'probability': '受注確度', 'price': '価格',
        'item': 'アイテム', 'contractType': '契約形態', 'dealType': '商談タイプ',
        'tier': 'Tier', 'lostReason': '失注理由'
    };
    document.getElementById('selectedMasterName').textContent = masterNames[type] || type;

    // テーブル描画
    renderMasterTable(type);
}

// マスタテーブル描画
function renderMasterTable(type) {
    const thead = document.getElementById('masterTableHead');
    const tbody = document.getElementById('masterTableBody');

    // ヘッダー定義
    const headers = {
        'member': ['ID', '名前', 'メール', 'セクター', 'クラス', 'BP', '操作'],
        'class': ['ID', '名前', 'コード', '順番', '操作'],
        'sector': ['ID', '名前', 'コード', '操作'],
        'phase': ['ID', '名前', '順番', '確度(%)', '操作'],
        'probability': ['ID', '名前', '割合(%)', '操作'],
        'price': ['ID', 'セクター', 'クラス', '目標単価', 'RR', '操作'],
        'item': ['ID', '名前', 'カテゴリ', '価格', '単位', '操作'],
        'contractType': ['ID', '名前', 'コード', '操作'],
        'dealType': ['ID', '名前', 'コード', '操作'],
        'tier': ['ID', '名前', '順番', '操作'],
        'lostReason': ['ID', '名前', '順番', '操作']
    };

    thead.innerHTML = `<tr>${(headers[type] || []).map(h => `<th>${h}</th>`).join('')}</tr>`;

    // データ取得
    let data = [];
    if (type === 'phase') {
        data = OPPORTUNITY_PHASES.map(p => ({ id: p.id, name: p.name, order: p.id, probability: (p.id * 10) }));
    } else if (type === 'member') {
        data = dataManager.getMembersWithDetails();
    } else {
        data = dataManager.getMaster(type);
    }

    // CHG-018: 編集モード時に使用状況マップを取得
    let usageMap = {};
    if (masterEditMode && type !== 'phase') {
        usageMap = dataManager.getMasterUsageMap(type);
    }

    // セクター・クラス名のルックアップ（price表示用）
    const sectors = dataManager.getMaster('sector');
    const classes = dataManager.getMaster('class');
    const sectorNameMap = {};
    sectors.forEach(s => { sectorNameMap[s.id] = s.name; });
    const classNameMap = {};
    classes.forEach(c => { classNameMap[c.id] = c.name; });

    tbody.innerHTML = data.map(item => {
        let cells = '';
        // CHG-018: 行ごとに削除ボタンの有効/無効を切り替え
        const itemUsage = usageMap[item.id];
        const isInUse = itemUsage && itemUsage.inUse;
        const deleteBtn = isInUse
            ? `<button class="btn btn-sm btn-link" disabled style="color:#ccc;cursor:not-allowed;" title="使用中のため削除不可"><i class="fas fa-trash"></i></button>`
            : `<button class="btn btn-sm btn-link" onclick="deleteMasterRow(this)" style="color:var(--danger-color);"><i class="fas fa-trash"></i></button>`;
        const actionButtons = masterEditMode && type !== 'phase'
            ? `<button class="btn btn-sm btn-link" onclick="editMasterRow(this)"><i class="fas fa-edit"></i></button>${deleteBtn}`
            : '';

        switch (type) {
            case 'member':
                cells = `<td>${escapeHtml(String(item.id))}</td>
                         <td>${escapeHtml(item.name)}</td>
                         <td>${escapeHtml(item.email || '')}</td>
                         <td>${escapeHtml(item.sectorName || '')}</td>
                         <td>${escapeHtml(item.className || '')}</td>
                         <td>${item.isBp ? '○' : '-'}</td>`;
                break;
            case 'class':
                cells = `<td>${escapeHtml(String(item.id))}</td>
                         <td>${escapeHtml(item.name)}</td>
                         <td>${escapeHtml(item.code || '')}</td>
                         <td>${item.order || ''}</td>`;
                break;
            case 'sector':
            case 'contractType':
            case 'dealType':
                cells = `<td>${escapeHtml(String(item.id))}</td>
                         <td>${escapeHtml(item.name)}</td>
                         <td>${escapeHtml(item.code || '')}</td>`;
                break;
            case 'phase':
                cells = `<td>${item.id}</td>
                         <td>${escapeHtml(item.name)}</td>
                         <td>${item.order || ''}</td>
                         <td>${item.probability || ''}%</td>`;
                break;
            case 'probability':
                cells = `<td>${escapeHtml(String(item.id))}</td>
                         <td>${escapeHtml(item.name)}</td>
                         <td>${item.percentage || ''}%</td>`;
                break;
            case 'price':
                cells = `<td>${escapeHtml(String(item.id))}</td>
                         <td>${escapeHtml(sectorNameMap[item.sectorId] || item.sectorId || '')}</td>
                         <td>${escapeHtml(classNameMap[item.classId] || item.classId || '')}</td>
                         <td>${formatCurrency(item.targetPrice)}</td>
                         <td>${item.rr != null ? item.rr : ''}</td>`;
                break;
            case 'item':
                cells = `<td>${escapeHtml(String(item.id))}</td>
                         <td>${escapeHtml(item.name)}</td>
                         <td>${escapeHtml(item.category || '')}</td>
                         <td>${formatCurrency(item.price)}</td>
                         <td>${escapeHtml(item.unit || '')}</td>`;
                break;
            case 'tier':
                cells = `<td>${escapeHtml(String(item.id))}</td>
                         <td>${escapeHtml(item.name)}</td>
                         <td>${item.sortOrder || ''}</td>`;
                break;
            case 'lostReason':
                cells = `<td>${escapeHtml(String(item.id))}</td>
                         <td>${escapeHtml(item.name)}</td>
                         <td>${item.sortOrder || ''}</td>`;
                break;
        }
        return `<tr data-id="${item.id}">${cells}<td>${actionButtons}</td></tr>`;
    }).join('');
}

// マスタモード切替
function setMasterMode(mode) {
    masterEditMode = (mode === 'edit');

    document.getElementById('viewModeBtn').classList.toggle('active', !masterEditMode);
    document.getElementById('editModeBtn').classList.toggle('active', masterEditMode);
    document.getElementById('importBtn').style.display = masterEditMode ? 'inline-flex' : 'none';
    document.getElementById('addMasterBtn').style.display = masterEditMode ? 'inline-flex' : 'none';

    renderMasterTable(currentMaster);
}

// CHG-018: マスタフォームフィールド定義
const MASTER_FIELD_DEFINITIONS = {
    member: [
        { key: 'name', label: '名前', type: 'text', required: true },
        { key: 'email', label: 'メール', type: 'email', required: true },
        { key: 'sectorId', label: 'セクター', type: 'select', master: 'sector' },
        { key: 'classId', label: 'クラス', type: 'select', master: 'class' },
        { key: 'isBp', label: 'BP', type: 'checkbox' }
    ],
    class: [
        { key: 'name', label: '名前', type: 'text', required: true },
        { key: 'code', label: 'コード', type: 'text' },
        { key: 'order', label: '順番', type: 'number' }
    ],
    sector: [
        { key: 'name', label: '名前', type: 'text', required: true },
        { key: 'code', label: 'コード', type: 'text' }
    ],
    probability: [
        { key: 'name', label: '名前', type: 'text', required: true },
        { key: 'percentage', label: '割合(%)', type: 'number' }
    ],
    price: [
        { key: 'sectorId', label: 'セクター', type: 'select', master: 'sector', required: true },
        { key: 'classId', label: 'クラス', type: 'select', master: 'class', required: true },
        { key: 'targetPrice', label: '目標単価', type: 'number', required: true },
        { key: 'rr', label: 'RR', type: 'number', step: '0.01' }
    ],
    item: [
        { key: 'name', label: '名前', type: 'text', required: true },
        { key: 'category', label: 'カテゴリ', type: 'select', options: [{v:'service',l:'サービス'},{v:'product',l:'プロダクト'}] },
        { key: 'price', label: '価格', type: 'number' },
        { key: 'unit', label: '単位', type: 'text' }
    ],
    contractType: [
        { key: 'name', label: '名前', type: 'text', required: true },
        { key: 'code', label: 'コード', type: 'text' }
    ],
    dealType: [
        { key: 'name', label: '名前', type: 'text', required: true },
        { key: 'code', label: 'コード', type: 'text' }
    ],
    tier: [
        { key: 'name', label: '名前', type: 'text', required: true },
        { key: 'sortOrder', label: '順番', type: 'number' }
    ],
    lostReason: [
        { key: 'name', label: '名前', type: 'text', required: true },
        { key: 'sortOrder', label: '順番', type: 'number' }
    ]
};

// CHG-018: マスタフォームフィールド生成
function buildMasterFormFields(type, item) {
    const fields = MASTER_FIELD_DEFINITIONS[type];
    if (!fields) return '';

    const container = document.getElementById('masterFormFields');
    container.innerHTML = fields.map(field => {
        const value = item ? (item[field.key] != null ? item[field.key] : '') : '';
        const requiredMark = field.required ? '<span class="required">*</span>' : '';
        const requiredAttr = field.required ? 'required' : '';

        if (field.type === 'select' && field.master) {
            // マスタ参照セレクト
            const masterData = dataManager.getMaster(field.master);
            const options = masterData.map(m =>
                `<option value="${escapeHtml(m.id)}" ${m.id === value ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
            ).join('');
            return `<div class="form-group">
                <label>${field.label} ${requiredMark}</label>
                <select name="${field.key}" ${requiredAttr}>
                    <option value="">選択してください</option>
                    ${options}
                </select>
            </div>`;
        } else if (field.type === 'select' && field.options) {
            // 固定選択肢セレクト
            const options = field.options.map(o =>
                `<option value="${o.v}" ${o.v === value ? 'selected' : ''}>${o.l}</option>`
            ).join('');
            return `<div class="form-group">
                <label>${field.label} ${requiredMark}</label>
                <select name="${field.key}" ${requiredAttr}>
                    <option value="">選択してください</option>
                    ${options}
                </select>
            </div>`;
        } else if (field.type === 'checkbox') {
            return `<div class="form-group">
                <label>
                    <input type="checkbox" name="${field.key}" ${value ? 'checked' : ''}> ${field.label}
                </label>
            </div>`;
        } else {
            const stepAttr = field.step ? `step="${field.step}"` : '';
            return `<div class="form-group">
                <label>${field.label} ${requiredMark}</label>
                <input type="${field.type}" name="${field.key}" value="${escapeHtml(String(value))}" ${requiredAttr} ${stepAttr}>
            </div>`;
        }
    }).join('');
}

// CHG-018: マスタ名称マップ（モーダルタイトル等に使用）
const MASTER_DISPLAY_NAMES = {
    'member': 'メンバー', 'class': 'クラス', 'sector': 'セクター',
    'probability': '受注確度', 'price': '価格', 'item': 'アイテム',
    'contractType': '契約形態', 'dealType': '商談タイプ',
    'tier': 'Tier', 'lostReason': '失注理由'
};

// マスタ行追加（CHG-018: モーダル実装）
function addMasterRow() {
    if (currentMaster === 'phase') {
        showToast('フェーズマスタは読み取り専用です', 'error');
        return;
    }
    document.getElementById('masterFormId').value = '';
    document.getElementById('masterFormType').value = currentMaster;
    document.getElementById('masterModalTitle').textContent = `${MASTER_DISPLAY_NAMES[currentMaster] || currentMaster} 追加`;
    buildMasterFormFields(currentMaster, null);
    openModal('masterModal');
}

// マスタ行編集（CHG-018: モーダル実装）
function editMasterRow(btn) {
    const row = btn.closest('tr');
    const id = row.dataset.id;

    if (currentMaster === 'phase') {
        showToast('フェーズマスタは読み取り専用です', 'error');
        return;
    }

    // データ取得
    const items = dataManager.getMaster(currentMaster);
    const item = items.find(i => String(i.id) === String(id));
    if (!item) {
        showToast('データが見つかりません', 'error');
        return;
    }

    document.getElementById('masterFormId').value = item.id;
    document.getElementById('masterFormType').value = currentMaster;
    document.getElementById('masterModalTitle').textContent = `${MASTER_DISPLAY_NAMES[currentMaster] || currentMaster} 編集`;
    buildMasterFormFields(currentMaster, item);
    openModal('masterModal');
}

// CHG-018: マスタアイテム保存
function saveMasterItem(event) {
    event.preventDefault();
    const form = document.getElementById('masterForm');
    const formData = new FormData(form);
    const type = formData.get('masterType');
    const id = formData.get('id');

    const fields = MASTER_FIELD_DEFINITIONS[type];
    if (!fields) return;

    const item = {};
    if (id) item.id = id;

    fields.forEach(field => {
        if (field.type === 'checkbox') {
            item[field.key] = form.querySelector(`[name="${field.key}"]`).checked;
        } else if (field.type === 'number') {
            const val = formData.get(field.key);
            item[field.key] = val !== '' ? Number(val) : null;
        } else {
            item[field.key] = formData.get(field.key) || '';
        }
    });

    dataManager.saveMaster(type, item);
    closeModal('masterModal');
    updateMasterCounts();
    renderMasterTable(currentMaster);
    showToast(id ? '更新しました' : '追加しました', 'success');
}

// マスタ行削除（CHG-018: 使用チェック付き）
function deleteMasterRow(btn) {
    const row = btn.closest('tr');
    const id = row.dataset.id;

    if (currentMaster === 'phase') {
        showToast('フェーズマスタは削除できません', 'error');
        return;
    }

    // 使用チェック
    const usage = dataManager.isMasterInUse(currentMaster, id);
    if (usage.inUse) {
        const refCount = usage.references.length;
        const refSummary = usage.references.slice(0, 3).map(r => `${r.entity}:${r.name}`).join('、');
        const more = refCount > 3 ? `（他${refCount - 3}件）` : '';
        showToast(`このマスタは${refCount}件で使用中のため削除できません: ${refSummary}${more}`, 'error');
        return;
    }

    if (confirm('このデータを削除しますか？')) {
        dataManager.deleteMaster(currentMaster, id);
        showToast('削除しました', 'success');
        updateMasterCounts();
        renderMasterTable(currentMaster);
    }
}

// CSVエクスポート
function exportMasterCsv() {
    showToast('CSVエクスポート機能は今後実装予定です', 'info');
}

// インポートダイアログ表示
function showImportDialog() {
    showToast('CSVインポート機能は今後実装予定です', 'info');
}

// 旧関数の互換性維持
function openMasterModal(masterType) {
    selectMaster(masterType);
}

// モーダル操作
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');

        // 取引先セレクトボックス更新
        if (modalId === 'opportunityModal') {
            updateAccountSelect('opportunityAccount');
        }

        // ユーザーモーダル初期化
        if (modalId === 'userModal') {
            const titleEl = document.getElementById('userModalTitle');
            if (titleEl && !document.getElementById('userFormId')?.value) {
                titleEl.textContent = 'ユーザー追加';
            }
            loadUserRoleSelect();
        }
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
    }
}

function updateAccountSelect(selectId) {
    const select = document.getElementById(selectId);
    if (!select) return;

    const accounts = dataManager.getAccounts();
    select.innerHTML = '<option value="">選択してください</option>' +
        accounts.map(acc => `<option value="${acc.id}">${escapeHtml(acc.name)}</option>`).join('');
}

// 保存処理
function saveOpportunity(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);

    const opportunity = {
        name: formData.get('name'),
        accountId: formData.get('accountId') || null,
        amount: parseInt(formData.get('amount')) || 0,
        probability: parseInt(formData.get('probability')) || 0,
        phaseId: parseInt(formData.get('phaseId')) || 1,
        expectedOrderDate: formData.get('expectedOrderDate') || null
    };

    dataManager.saveOpportunity(opportunity);
    closeModal('opportunityModal');
    form.reset();
    loadOpportunities();
    showToast('商談を保存しました', 'success');
}

function saveAccount(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);

    const account = {
        name: formData.get('name'),
        industry: formData.get('industry'),
        rank: formData.get('rank'),
        contact: formData.get('contact'),
        phone: formData.get('phone')
    };

    dataManager.saveAccount(account);
    closeModal('accountModal');
    form.reset();
    loadAccounts();
    showToast('取引先を保存しました', 'success');
}

function saveActivity(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);

    const activity = {
        type: formData.get('type'),
        subject: formData.get('subject'),
        description: formData.get('description'),
        datetime: new Date().toISOString()
    };

    dataManager.saveActivity(activity);
    closeModal('activityModal');
    form.reset();
    loadActivities();
    showToast('活動を記録しました', 'success');
}

// トースト通知
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span>${escapeHtml(message)}</span>
        <button class="toast-close" onclick="this.parentElement.remove()">&times;</button>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// モーダル外クリックで閉じる
document.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal')) {
        e.target.classList.remove('active');
    }
});

// ========================================
// 売上目標・計画ページ
// ========================================
function loadSalesTargetsPage() {
    const fySelect = document.getElementById('salesTargetFY');
    if (!fySelect) return;

    // 年度選択肢を生成（初回のみ）
    if (fySelect.options.length === 0) {
        const cfy = getCurrentFY();
        for (let y = cfy - 1; y <= cfy + 2; y++) {
            const opt = document.createElement('option');
            opt.value = y;
            opt.textContent = `FY${String(y).slice(2)}（${y - 1}年10月〜${y}年9月）`;
            if (y === cfy) opt.selected = true;
            fySelect.appendChild(opt);
        }
    }

    renderSalesTargetsTable();
    renderSalesPlansTable();
}

function getFYMonthsWithLabels(fy) {
    const keys = getFYMonthKeys(parseInt(fy));
    return keys.map(k => {
        const d = new Date(k + '-01');
        return {
            key: k,
            label: `${d.getFullYear()}年${d.getMonth() + 1}月`
        };
    });
}

function renderSalesTargetsTable() {
    const fy = document.getElementById('salesTargetFY')?.value || getCurrentFY();
    const months = getFYMonthsWithLabels(fy);
    const sectors = dataManager.getMaster('sector');
    const targets = dataManager.getSalesTargets();

    const headerEl = document.getElementById('salesTargetsHeader');
    const bodyEl = document.getElementById('salesTargetsBody');

    let headerHtml = '<tr><th class="st-label-col">セクター</th>';
    months.forEach(m => { headerHtml += `<th>${m.label}</th>`; });
    headerHtml += '<th>FY合計</th></tr>';
    headerEl.innerHTML = headerHtml;

    let bodyHtml = '';
    let monthTotals = {};
    months.forEach(m => { monthTotals[m.key] = 0; });
    let grandTotal = 0;

    sectors.forEach(sector => {
        const sectorData = targets[sector.id] || {};
        let rowTotal = 0;
        bodyHtml += `<tr><td class="st-label-col"><strong>${escapeHtml(sector.name)}</strong></td>`;
        months.forEach(m => {
            const val = sectorData[m.key] || 0;
            rowTotal += val;
            monthTotals[m.key] += val;
            bodyHtml += `<td><input type="text" inputmode="numeric" class="st-input num-fmt" data-type="target" data-sector="${sector.id}" data-month="${m.key}" value="${formatNumberWithCommas(val)}"></td>`;
        });
        grandTotal += rowTotal;
        bodyHtml += `<td class="st-total-col">${formatCurrency(rowTotal)}</td></tr>`;
    });

    bodyHtml += '<tr class="st-total-row"><td class="st-label-col"><strong>全社</strong></td>';
    months.forEach(m => {
        bodyHtml += `<td class="st-total-col">${formatCurrency(monthTotals[m.key])}</td>`;
    });
    bodyHtml += `<td class="st-total-col"><strong>${formatCurrency(grandTotal)}</strong></td></tr>`;
    bodyEl.innerHTML = bodyHtml;
}

function renderSalesPlansTable() {
    const fy = document.getElementById('salesTargetFY')?.value || getCurrentFY();
    const months = getFYMonthsWithLabels(fy);
    const sectors = dataManager.getMaster('sector');
    const plans = dataManager.getSalesPlans();

    const headerEl = document.getElementById('salesPlansHeader');
    const bodyEl = document.getElementById('salesPlansBody');

    let headerHtml = '<tr><th class="st-label-col">セクター</th>';
    months.forEach(m => { headerHtml += `<th>${m.label}</th>`; });
    headerHtml += '<th>FY合計</th></tr>';
    headerEl.innerHTML = headerHtml;

    let bodyHtml = '';
    let monthTotals = {};
    months.forEach(m => { monthTotals[m.key] = 0; });
    let grandTotal = 0;

    sectors.forEach(sector => {
        const sectorData = plans[sector.id] || {};
        let rowTotal = 0;
        bodyHtml += `<tr><td class="st-label-col"><strong>${escapeHtml(sector.name)}</strong></td>`;
        months.forEach(m => {
            const val = sectorData[m.key] || 0;
            rowTotal += val;
            monthTotals[m.key] += val;
            bodyHtml += `<td><input type="text" inputmode="numeric" class="st-input num-fmt" data-type="plan" data-sector="${sector.id}" data-month="${m.key}" value="${formatNumberWithCommas(val)}"></td>`;
        });
        grandTotal += rowTotal;
        bodyHtml += `<td class="st-total-col">${formatCurrency(rowTotal)}</td></tr>`;
    });

    bodyHtml += '<tr class="st-total-row"><td class="st-label-col"><strong>全社</strong></td>';
    months.forEach(m => {
        bodyHtml += `<td class="st-total-col">${formatCurrency(monthTotals[m.key])}</td>`;
    });
    bodyHtml += `<td class="st-total-col"><strong>${formatCurrency(grandTotal)}</strong></td></tr>`;
    bodyEl.innerHTML = bodyHtml;
}

function saveSalesTargetsPage() {
    const targetInputs = document.querySelectorAll('.st-input[data-type="target"]');
    const targets = {};
    targetInputs.forEach(input => {
        const sector = input.dataset.sector;
        const month = input.dataset.month;
        const val = parseFormattedNumber(input.value);
        if (!targets[sector]) targets[sector] = {};
        targets[sector][month] = val;
    });

    const planInputs = document.querySelectorAll('.st-input[data-type="plan"]');
    const plans = {};
    planInputs.forEach(input => {
        const sector = input.dataset.sector;
        const month = input.dataset.month;
        const val = parseFormattedNumber(input.value);
        if (!plans[sector]) plans[sector] = {};
        plans[sector][month] = val;
    });

    dataManager.saveSalesTargets(targets);
    dataManager.saveSalesPlans(plans);

    // テーブルの合計行を更新
    renderSalesTargetsTable();
    renderSalesPlansTable();

    showToast('売上目標・計画を保存しました', 'success');
}

// ========================================
// CHG-013: 検索バリアント機能
// ========================================

// バリアントセレクト初期化（共通）
function initVariantSelect(selectId, screenId) {
    const select = document.getElementById(selectId);
    if (!select) return;

    const userId = 'usr_00001'; // プロトタイプ用ハードコード
    const variants = dataManager.getMaster('searchVariant')
        .filter(v => v.screenId === screenId && v.userId === userId);

    // 現在の選択値を保持
    const currentVal = select.value;
    select.innerHTML = '<option value="">バリアントを選択...</option>' +
        variants.map(v => `<option value="${v.id}">${escapeHtml(v.variantName)}</option>`).join('');

    // 選択値を復元
    if (currentVal) select.value = currentVal;
}

// 商談バリアントの検索条件フィールドID一覧
const OPPORTUNITY_SEARCH_FIELDS = [
    'opportunitySearchText', 'opportunityAccountFilter', 'opportunityPhaseFilter',
    'opportunitySectorFilter', 'opportunityManagerFilter',
    'opportunityOrderDateFrom', 'opportunityOrderDateTo',
    'opportunityContractStartFilter', 'opportunityContractEndFilter',
    'opportunityLastActionDateFrom', 'opportunityLastActionDateTo', 'opportunityLastActionMode'
];

// 案件バリアントの検索条件フィールドID一覧
const PROJECT_SEARCH_FIELDS = [
    'projectSearchText', 'projectAccountFilter', 'projectStatusFilter'
];

// 検索条件を収集（共通）
function collectSearchConditions(fieldIds) {
    const conditions = {};
    fieldIds.forEach(id => {
        const el = document.getElementById(id);
        if (el && el.value) {
            conditions[id] = el.value;
        }
    });
    return conditions;
}

// 検索条件を復元（共通）
function restoreSearchConditions(fieldIds, conditions) {
    // まずすべてクリア
    fieldIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    // 保存された条件を復元
    Object.keys(conditions).forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = conditions[id];
    });
}

// --- 商談バリアント ---

function saveOpportunityVariant() {
    const variantName = prompt('バリアント名を入力してください');
    if (!variantName || !variantName.trim()) return;

    const conditions = collectSearchConditions(OPPORTUNITY_SEARCH_FIELDS);
    const userId = 'usr_00001';
    const variants = dataManager.getMaster('searchVariant');

    const newVariant = {
        id: 'sv_' + String(Date.now()).slice(-5) + String(Math.floor(Math.random() * 1000)).padStart(3, '0'),
        userId: userId,
        screenId: 'SCR-0004',
        variantName: variantName.trim(),
        conditions: conditions,
        isDefault: false,
        createdAt: new Date().toISOString(),
        updatedAt: null
    };

    variants.push(newVariant);
    localStorage.setItem(STORAGE_KEYS.SEARCH_VARIANTS, JSON.stringify(variants));

    initVariantSelect('opportunityVariantSelect', 'SCR-0004');
    // 保存したバリアントを選択状態にする
    const select = document.getElementById('opportunityVariantSelect');
    if (select) select.value = newVariant.id;

    showToast('バリアントを保存しました: ' + escapeHtml(variantName.trim()), 'success');
}

function loadOpportunityVariant() {
    const select = document.getElementById('opportunityVariantSelect');
    if (!select || !select.value) {
        showToast('バリアントを選択してください', 'warning');
        return;
    }

    const variants = dataManager.getMaster('searchVariant');
    const variant = variants.find(v => v.id === select.value);
    if (!variant) {
        showToast('バリアントが見つかりません', 'error');
        return;
    }

    restoreSearchConditions(OPPORTUNITY_SEARCH_FIELDS, variant.conditions);
    searchOpportunities();
    showToast('バリアントを読み込みました: ' + escapeHtml(variant.variantName), 'success');
}

function deleteOpportunityVariant() {
    const select = document.getElementById('opportunityVariantSelect');
    if (!select || !select.value) {
        showToast('バリアントを選択してください', 'warning');
        return;
    }

    const variants = dataManager.getMaster('searchVariant');
    const variant = variants.find(v => v.id === select.value);
    if (!variant) {
        showToast('バリアントが見つかりません', 'error');
        return;
    }

    if (!confirm('バリアント「' + variant.variantName + '」を削除しますか？')) return;

    const updated = variants.filter(v => v.id !== select.value);
    localStorage.setItem(STORAGE_KEYS.SEARCH_VARIANTS, JSON.stringify(updated));

    initVariantSelect('opportunityVariantSelect', 'SCR-0004');
    showToast('バリアントを削除しました', 'success');
}

// --- 案件バリアント ---

function saveProjectVariant() {
    const variantName = prompt('バリアント名を入力してください');
    if (!variantName || !variantName.trim()) return;

    const conditions = collectSearchConditions(PROJECT_SEARCH_FIELDS);
    const userId = 'usr_00001';
    const variants = dataManager.getMaster('searchVariant');

    const newVariant = {
        id: 'sv_' + String(Date.now()).slice(-5) + String(Math.floor(Math.random() * 1000)).padStart(3, '0'),
        userId: userId,
        screenId: 'SCR-0008',
        variantName: variantName.trim(),
        conditions: conditions,
        isDefault: false,
        createdAt: new Date().toISOString(),
        updatedAt: null
    };

    variants.push(newVariant);
    localStorage.setItem(STORAGE_KEYS.SEARCH_VARIANTS, JSON.stringify(variants));

    initVariantSelect('projectVariantSelect', 'SCR-0008');
    const select = document.getElementById('projectVariantSelect');
    if (select) select.value = newVariant.id;

    showToast('バリアントを保存しました: ' + escapeHtml(variantName.trim()), 'success');
}

function loadProjectVariant() {
    const select = document.getElementById('projectVariantSelect');
    if (!select || !select.value) {
        showToast('バリアントを選択してください', 'warning');
        return;
    }

    const variants = dataManager.getMaster('searchVariant');
    const variant = variants.find(v => v.id === select.value);
    if (!variant) {
        showToast('バリアントが見つかりません', 'error');
        return;
    }

    restoreSearchConditions(PROJECT_SEARCH_FIELDS, variant.conditions);
    searchProjects();
    showToast('バリアントを読み込みました: ' + escapeHtml(variant.variantName), 'success');
}

function deleteProjectVariant() {
    const select = document.getElementById('projectVariantSelect');
    if (!select || !select.value) {
        showToast('バリアントを選択してください', 'warning');
        return;
    }

    const variants = dataManager.getMaster('searchVariant');
    const variant = variants.find(v => v.id === select.value);
    if (!variant) {
        showToast('バリアントが見つかりません', 'error');
        return;
    }

    if (!confirm('バリアント「' + variant.variantName + '」を削除しますか？')) return;

    const updated = variants.filter(v => v.id !== select.value);
    localStorage.setItem(STORAGE_KEYS.SEARCH_VARIANTS, JSON.stringify(updated));

    initVariantSelect('projectVariantSelect', 'SCR-0008');
    showToast('バリアントを削除しました', 'success');
}

// ========================================
// CHG-013: SE16n風 詳細検索ポップアップ
// ========================================

// 現在表示中のポップアップ要素（グローバル管理）
let currentAdvancedSearchPopup = null;

function showAdvancedSearch(buttonEl, fieldId) {
    // 既存のポップアップを閉じる
    closeAdvancedSearch();

    const fieldEl = document.getElementById(fieldId);
    if (!fieldEl) return;

    const currentValue = fieldEl.value || '';
    const isDateField = fieldEl.type === 'date';
    const inputType = isDateField ? 'date' : 'text';

    const popup = document.createElement('div');
    popup.className = 'advanced-search-popup';
    popup.innerHTML = `
        <h4><i class="fas fa-sliders-h"></i> 詳細検索: ${fieldEl.closest('.search-field')?.querySelector('label')?.textContent || fieldId}</h4>
        <div class="as-row">
            <label>単一値</label>
            <input type="${inputType}" class="as-single" value="${escapeHtml(currentValue)}" placeholder="値を入力...">
        </div>
        <div class="as-row">
            <label>範囲FROM</label>
            <input type="${inputType}" class="as-from" placeholder="FROM">
        </div>
        <div class="as-row">
            <label>範囲TO</label>
            <input type="${inputType}" class="as-to" placeholder="TO">
        </div>
        <div class="as-row">
            <label>除外NOT</label>
            <input type="${inputType}" class="as-not" placeholder="除外する値">
        </div>
        <div class="as-row">
            <label>複数IN</label>
            <input type="text" class="as-in" placeholder="カンマ区切りで複数値">
        </div>
        <div class="as-actions">
            <button class="btn btn-xs btn-secondary" onclick="closeAdvancedSearch()">キャンセル</button>
            <button class="btn btn-xs btn-primary" onclick="applyAdvancedSearch('${fieldId}')">適用</button>
        </div>
    `;

    // ボタンの位置を基準にポップアップを表示
    const rect = buttonEl.getBoundingClientRect();
    popup.style.position = 'fixed';
    popup.style.top = (rect.bottom + 4) + 'px';
    popup.style.left = Math.max(rect.left - 200, 10) + 'px';

    document.body.appendChild(popup);
    currentAdvancedSearchPopup = popup;

    // 外側クリックで閉じる
    setTimeout(() => {
        document.addEventListener('click', handleAdvancedSearchOutsideClick);
    }, 0);
}

function handleAdvancedSearchOutsideClick(e) {
    if (currentAdvancedSearchPopup && !currentAdvancedSearchPopup.contains(e.target) && !e.target.classList.contains('btn-advanced-search')) {
        closeAdvancedSearch();
    }
}

function closeAdvancedSearch() {
    if (currentAdvancedSearchPopup) {
        currentAdvancedSearchPopup.remove();
        currentAdvancedSearchPopup = null;
    }
    document.removeEventListener('click', handleAdvancedSearchOutsideClick);
}

function applyAdvancedSearch(fieldId) {
    if (!currentAdvancedSearchPopup) return;

    const popup = currentAdvancedSearchPopup;
    const singleVal = popup.querySelector('.as-single')?.value || '';
    const fromVal = popup.querySelector('.as-from')?.value || '';
    const toVal = popup.querySelector('.as-to')?.value || '';
    const notVal = popup.querySelector('.as-not')?.value || '';
    const inVal = popup.querySelector('.as-in')?.value || '';

    const fieldEl = document.getElementById(fieldId);
    if (!fieldEl) { closeAdvancedSearch(); return; }

    // プロトタイプ: 簡易的に単一値のみ反映。他はトーストで通知
    if (singleVal) {
        fieldEl.value = singleVal;
    }

    // 範囲・除外・複数値が入力されていた場合は通知のみ
    const extraConditions = [];
    if (fromVal) extraConditions.push('FROM: ' + fromVal);
    if (toVal) extraConditions.push('TO: ' + toVal);
    if (notVal) extraConditions.push('NOT: ' + notVal);
    if (inVal) extraConditions.push('IN: ' + inVal);

    if (extraConditions.length > 0) {
        showToast('詳細条件を設定しました: ' + extraConditions.join(', '), 'info');
    }

    closeAdvancedSearch();
}
