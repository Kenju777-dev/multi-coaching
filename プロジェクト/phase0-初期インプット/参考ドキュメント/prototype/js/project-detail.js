// ========================================
// 案件詳細画面 (商談入力画面と同じUIスタイル)
// ========================================

let currentProject = null;
let currentAccount = null;
let isProjectInfoEditing = false;
let isLineItemsEditing = false;
let selectedLineItemIds = [];

// メンバーマスタ
const MEMBER_MASTER = [
    { id: 'mem_001', name: '山田 太郎', department: '営業部' },
    { id: 'mem_002', name: '佐藤 花子', department: 'プリセールス部' },
    { id: 'mem_003', name: '鈴木 一郎', department: '技術部' },
    { id: 'mem_004', name: '高橋 誠', department: '営業部' },
    { id: 'mem_005', name: '伊藤 健太', department: 'ソリューション部' },
    { id: 'mem_006', name: '中村 真理子', department: '営業部' },
    { id: 'mem_007', name: '加藤 優子', department: 'データ分析部' }
];

// 初期化
document.addEventListener('DOMContentLoaded', function() {
    console.info('[INFO] 案件詳細画面 初期化');
    initPage();
});

// ページ初期化
function initPage() {
    loadAccountOptions();
    loadOpportunityOptions();
    loadOwnerOptions();
    loadMemberOptions();
    loadSourceOpportunityOptions();
    loadPreviousProjectOptions();
    initUtilizationMonthSelect();

    populateSummarySelects();

    const urlParams = new URLSearchParams(window.location.search);
    const id = urlParams.get('id');

    if (id) {
        loadProject(id);
    } else {
        // 新規作成モード
        document.getElementById('projectName').value = '新規案件';
        document.getElementById('projectNumber').textContent = '-';
        toggleProjectInfoEdit(); // 編集モードで開始
    }
}

// 取引先オプション読み込み
function loadAccountOptions() {
    const select = document.getElementById('accountId');
    const accounts = dataManager.getAccounts();
    select.innerHTML = '<option value="">選択してください</option>' +
        accounts.map(acc => `<option value="${acc.id}">${escapeHtml(acc.name)}</option>`).join('');
}

// 商談オプション読み込み
function loadOpportunityOptions() {
    const select = document.getElementById('opportunityId');
    const opportunities = dataManager.getOpportunities();
    select.innerHTML = '<option value="">選択してください</option>' +
        opportunities.map(opp => `<option value="${opp.id}">${escapeHtml(opp.name)}</option>`).join('');
}

// 担当者オプション読み込み
function loadOwnerOptions() {
    const select = document.getElementById('ownerId');
    const users = dataManager.getUsers();
    select.innerHTML = '<option value="">選択してください</option>' +
        users.map(user => `<option value="${user.id}">${escapeHtml(user.name)}</option>`).join('');
}

// メンバーオプション読み込み
function loadMemberOptions() {
    const select = document.getElementById('lineItemMember');
    select.innerHTML = '<option value="">選択（未定）</option>' +
        MEMBER_MASTER.map(m => `<option value="${m.id}">${escapeHtml(m.name)} (${m.department})</option>`).join('');
}

// 参照元商談オプション読み込み
function loadSourceOpportunityOptions() {
    const select = document.getElementById('sourceOpportunityId');
    if (!select) return;
    const opportunities = dataManager.getOpportunities();
    select.innerHTML = '<option value="">選択してください</option>' +
        opportunities.map(opp => `<option value="${opp.id}">${escapeHtml(opp.name)}</option>`).join('');
}

// 前案件オプション読み込み
function loadPreviousProjectOptions() {
    const select = document.getElementById('previousProjectId');
    if (!select) return;
    const projects = dataManager.getProjects();
    select.innerHTML = '<option value="">選択してください（継続案件の場合）</option>' +
        projects.map(p => `<option value="${p.id}">${escapeHtml(p.projectSeqNo || p.id)} - ${escapeHtml(p.name)}</option>`).join('');
}

// サマリーバーのセレクトを初期化
function populateSummarySelects() {
    // 取引先セレクト
    const accountSelect = document.getElementById('summaryAccount');
    const accounts = dataManager.getAccounts();
    accountSelect.innerHTML = '<option value="">選択してください</option>' +
        accounts.map(acc => `<option value="${acc.id}">${escapeHtml(acc.name)}</option>`).join('');

    // 担当者セレクト
    const ownerSelect = document.getElementById('summaryOwner');
    const users = dataManager.getUsers();
    ownerSelect.innerHTML = '<option value="">選択してください</option>' +
        users.map(user => `<option value="${user.id}">${escapeHtml(user.name)}</option>`).join('');
}

// 稼働率・請求表示開始月のセレクト初期化
function initUtilizationMonthSelect() {
    const utilSelect = document.getElementById('utilizationStartMonth');
    const billingSelect = document.getElementById('billingStartMonth');
    const now = new Date();

    let optionsHtml = '';
    for (let i = -3; i <= 6; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
        const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = `${d.getFullYear()}年${d.getMonth() + 1}月`;
        const selected = i === 0 ? 'selected' : '';
        optionsHtml += `<option value="${value}" ${selected}>${label}</option>`;
    }

    if (utilSelect) utilSelect.innerHTML = optionsHtml;
    if (billingSelect) billingSelect.innerHTML = optionsHtml;
}

// 案件読み込み
function loadProject(id) {
    currentProject = dataManager.getProject(id);
    if (!currentProject) {
        showToast('案件が見つかりません', 'error');
        setTimeout(() => { location.href = 'index.html#projects'; }, 1500);
        return;
    }

    if (currentProject.accountId) {
        currentAccount = dataManager.getAccount(currentProject.accountId);
    }

    // 明細の初期化
    if (!currentProject.lineItems) {
        currentProject.lineItems = [];
    }

    // 画面更新
    renderTitleBar();
    renderSummary();
    renderProjectInfo();
    renderLineItems();
    renderUtilizationTable();
    renderBillingTable();
}

// ========================================
// タイトルバー
// ========================================
function renderTitleBar() {
    document.getElementById('projectName').value = currentProject.name;
    document.title = `${currentProject.name} - 案件詳細 - SalesQuest`;
    const projectNumber = generateProjectNumber(currentProject.id);
    document.getElementById('projectNumber').textContent = projectNumber;
}

function generateProjectNumber(id) {
    if (!id) return '-';
    const numPart = id.replace(/\D/g, '');
    const date = currentProject.createdAt ? new Date(currentProject.createdAt) : new Date();
    const yearMonth = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`;
    const seq = numPart.slice(-4).padStart(4, '0');
    return `PRJ-${yearMonth}-${seq}`;
}

function goToList() {
    window.location.href = 'index.html#projects';
}

function openChangeHistory() {
    if (currentProject && currentProject.id) {
        window.open(`change-history.html?type=project&id=${currentProject.id}`, '_blank');
    }
}

function openDocumentFlow() {
    const projectId = document.getElementById('projectId').value;
    if (projectId) {
        window.open('document-flow.html?projectId=' + projectId, '_blank');
    } else {
        showToast('先に案件を保存してください', 'error');
    }
}

// ========================================
// サマリーバー
// ========================================
function renderSummary() {
    const proj = currentProject;
    document.getElementById('summaryAccount').value = proj.accountId || '';
    document.getElementById('summaryEndUser').value = proj.endUser || '';
    document.getElementById('summaryOwner').value = proj.ownerId || '';
    document.getElementById('summaryStatus').textContent = proj.status || '-';
    document.getElementById('summaryAmount').textContent = formatCurrency(proj.contractAmount || proj.amount);
    document.getElementById('summaryContractType').textContent = proj.contractType || '-';
    document.getElementById('summaryStartDate').textContent = proj.startDate ? formatDate(proj.startDate) : '-';
    document.getElementById('summaryEndDate').textContent = proj.endDate ? formatDate(proj.endDate) : '-';

    // 伝票フロー関連のサマリー
    document.getElementById('summarySeqNo').textContent = proj.projectSeqNo || '-';

    // 参照元商談の表示
    const sourceOppId = proj.sourceOpportunityId;
    if (sourceOppId) {
        const opp = dataManager.getOpportunity(sourceOppId);
        document.getElementById('summarySourceOpp').textContent = opp ? opp.name : sourceOppId;
    } else {
        document.getElementById('summarySourceOpp').textContent = '-';
    }

    // 前案件の表示
    const prevProjId = proj.previousProjectId;
    if (prevProjId) {
        const prevProj = dataManager.getProject(prevProjId);
        document.getElementById('summaryPrevProject').textContent = prevProj ? (prevProj.projectSeqNo || prevProj.name) : prevProjId;
    } else {
        document.getElementById('summaryPrevProject').textContent = '-';
    }
}

// ========================================
// 案件情報
// ========================================
function renderProjectInfo() {
    if (!currentProject) return;
    const proj = currentProject;
    document.getElementById('projectId').value = proj.id || '';
    document.getElementById('name').value = proj.name || '';
    document.getElementById('accountId').value = proj.accountId || '';
    document.getElementById('endUser').value = proj.endUser || '';
    document.getElementById('status').value = proj.status || '準備中';
    document.getElementById('contractType').value = proj.contractType || '';
    document.getElementById('startDate').value = proj.startDate || '';
    document.getElementById('endDate').value = proj.endDate || '';
    document.getElementById('amount').value = formatNumberWithCommas(proj.contractAmount || proj.amount || '');
    document.getElementById('opportunityId').value = proj.opportunityId || '';
    document.getElementById('ownerId').value = proj.ownerId || '';
    document.getElementById('notes').value = proj.notes || '';

    // 伝票フロー関連フィールド
    document.getElementById('projectSeqNo').value = proj.projectSeqNo || '';
    document.getElementById('sourceOpportunityId').value = proj.sourceOpportunityId || '';
    document.getElementById('previousProjectId').value = proj.previousProjectId || '';
}

function toggleProjectInfoEdit() {
    isProjectInfoEditing = !isProjectInfoEditing;
    const btn = document.getElementById('editProjectInfoBtn');
    const inputs = document.querySelectorAll('#projectInfoBlock .info-input, #projectInfoBlock .info-select');
    const textareas = document.querySelectorAll('#projectInfoBlock textarea');

    if (isProjectInfoEditing) {
        btn.classList.add('editing');
        btn.innerHTML = '<i class="fas fa-save"></i>';
        inputs.forEach(input => input.disabled = false);
        textareas.forEach(ta => ta.disabled = false);
    } else {
        btn.classList.remove('editing');
        btn.innerHTML = '<i class="fas fa-pencil-alt"></i>';
        inputs.forEach(input => input.disabled = true);
        textareas.forEach(ta => ta.disabled = true);
        saveProjectInfo();
    }
}

function saveProjectInfo() {
    if (!currentProject) return;
    currentProject.name = document.getElementById('name').value;
    currentProject.accountId = document.getElementById('accountId').value || null;
    currentProject.endUser = document.getElementById('endUser').value.trim() || null;
    currentProject.status = document.getElementById('status').value;
    currentProject.contractType = document.getElementById('contractType').value || null;
    currentProject.startDate = document.getElementById('startDate').value || null;
    currentProject.endDate = document.getElementById('endDate').value || null;
    currentProject.contractAmount = parseFormattedNumber(document.getElementById('amount').value);
    currentProject.amount = currentProject.contractAmount;
    currentProject.opportunityId = document.getElementById('opportunityId').value || null;
    currentProject.ownerId = document.getElementById('ownerId').value || null;
    currentProject.notes = document.getElementById('notes').value;

    // 伝票フロー関連フィールド
    currentProject.sourceOpportunityId = document.getElementById('sourceOpportunityId').value || null;
    currentProject.previousProjectId = document.getElementById('previousProjectId').value || null;

    dataManager.saveProject(currentProject);

    // 取引先更新
    if (currentProject.accountId) {
        currentAccount = dataManager.getAccount(currentProject.accountId);
    } else {
        currentAccount = null;
    }

    renderTitleBar();
    renderSummary();
    showToast('案件情報を保存しました', 'success');
}

// ========================================
// 明細情報
// ========================================

/**
 * 明細データ構造:
 * {
 *   id: string,
 *   itemType: string,           // アイテム種別（シニアエンジニア等）
 *   memberId: string,           // メンバーID
 *   memberName: string,         // メンバー名
 *   quantity: number,           // 数量
 *   quantityUnit: string,       // 単位（名、式、個）
 *   monthlyPrice: number,       // 月単価（円）
 *   defaultUtilization: number, // デフォルト稼働率（%）
 *   utilization: {              // 月別稼働率
 *     "YYYY-MM": number,        // 例: "2026-01": 100
 *     ...
 *   },
 *   billing: {                  // 月別請求情報
 *     "YYYY-MM": {
 *       amount: number,         // 請求金額（円）
 *       status: string          // ステータス: "planned", "billed", "paid"
 *     },
 *     ...
 *   },
 *   startDate: string,          // 開始予定日（YYYY-MM-DD）
 *   endDate: string             // 終了予定日（YYYY-MM-DD）
 * }
 */

// 請求ステータス
const BILLING_STATUS = {
    planned: { label: '予定', color: '#666' },
    billed: { label: '請求済', color: '#2e7d32' },
    paid: { label: '入金済', color: '#1976d2' }
};

function renderLineItems() {
    const lineItems = currentProject ? (currentProject.lineItems || []) : [];
    const container = document.getElementById('lineItemsList');

    // サマリー更新
    document.getElementById('lineItemCount').textContent = lineItems.length;
    const totalAmount = lineItems.reduce((sum, item) => sum + calculatePeriodTotal(item), 0);
    document.getElementById('lineItemTotalAmount').textContent = '¥' + Number(totalAmount).toLocaleString('ja-JP');

    // ボタン表示切替
    const addBtn = document.getElementById('addLineItemBtn');
    const deleteBtn = document.getElementById('deleteLineItemBtn');
    addBtn.style.display = isLineItemsEditing ? 'inline-flex' : 'none';
    deleteBtn.style.display = isLineItemsEditing ? 'inline-flex' : 'none';

    if (lineItems.length === 0) {
        container.innerHTML = '<tr><td colspan="11" class="no-data"><i class="fas fa-list-alt"></i><p>明細はありません</p></td></tr>';
        return;
    }

    container.innerHTML = lineItems.map((item, index) => {
        const isSelected = selectedLineItemIds.includes(item.id);
        const periodTotal = calculatePeriodTotal(item);
        const utilAvg = calculateAvgUtilization(item);
        const member = MEMBER_MASTER.find(m => m.id === item.memberId);

        if (isLineItemsEditing) {
            return `
                <tr class="${isSelected ? 'selected' : ''}" data-line-id="${item.id}">
                    <td class="col-select"><input type="checkbox" ${isSelected ? 'checked' : ''} onchange="toggleLineItemSelection('${item.id}', this.checked)"></td>
                    <td class="col-no">${index + 1}</td>
                    <td class="col-item"><a href="#" onclick="editLineItem('${item.id}'); return false;">${escapeHtml(item.itemType)}</a></td>
                    <td class="col-member">${escapeHtml(member ? member.name : (item.memberName || '-'))}</td>
                    <td class="col-qty"><input type="text" inputmode="numeric" class="line-input num-fmt" value="${formatNumberWithCommas(item.quantity || 1)}" style="width:50px;" onchange="updateLineItemField('${item.id}', 'quantity', this.value)"></td>
                    <td class="col-unit">${item.quantityUnit || '名'}</td>
                    <td class="col-price"><input type="text" inputmode="numeric" class="line-input num-fmt" value="${formatNumberWithCommas(item.monthlyPrice || 0)}" style="width:80px;" onchange="updateLineItemField('${item.id}', 'monthlyPrice', this.value)"></td>
                    <td class="col-total">${formatNumberWithCommas(periodTotal)}</td>
                    <td class="col-util">${utilAvg}%</td>
                    <td class="col-start">${item.startDate ? formatDate(item.startDate) : '-'}</td>
                    <td class="col-end">${item.endDate ? formatDate(item.endDate) : '-'}</td>
                </tr>
            `;
        } else {
            return `
                <tr class="${isSelected ? 'selected' : ''}" data-line-id="${item.id}">
                    <td class="col-select"></td>
                    <td class="col-no">${index + 1}</td>
                    <td class="col-item">${escapeHtml(item.itemType)}</td>
                    <td class="col-member">${escapeHtml(member ? member.name : (item.memberName || '-'))}</td>
                    <td class="col-qty">${formatNumberWithCommas(item.quantity || 1)}</td>
                    <td class="col-unit">${item.quantityUnit || '名'}</td>
                    <td class="col-price">${formatNumberWithCommas(item.monthlyPrice || 0)}</td>
                    <td class="col-total">${formatNumberWithCommas(periodTotal)}</td>
                    <td class="col-util">${utilAvg}%</td>
                    <td class="col-start">${item.startDate ? formatDate(item.startDate) : '-'}</td>
                    <td class="col-end">${item.endDate ? formatDate(item.endDate) : '-'}</td>
                </tr>
            `;
        }
    }).join('');
}

// 開始日〜終了日間の月リストを取得（YYYY-MM形式）
function getMonthsBetween(startDate, endDate) {
    if (!startDate || !endDate) return [];

    const months = [];
    const start = new Date(startDate);
    const end = new Date(endDate);

    // 日を1日に設定して月の比較を正確に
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

// 月の稼働率を取得（未設定ならデフォルト値を返す）
function getUtilizationForMonth(item, monthKey) {
    const utilization = item.utilization || {};
    const defaultUtil = item.defaultUtilization !== undefined ? item.defaultUtilization : 100;
    return utilization[monthKey] !== undefined ? utilization[monthKey] : defaultUtil;
}

// 稼働率の合計を計算（開始〜終了期間）
function calculateTotalUtilization(item) {
    const months = getMonthsBetween(item.startDate, item.endDate);
    if (months.length === 0) {
        return item.defaultUtilization !== undefined ? item.defaultUtilization : 100;
    }

    let total = 0;
    months.forEach(monthKey => {
        total += getUtilizationForMonth(item, monthKey);
    });

    return total;
}

// 稼働率の平均を計算（開始〜終了期間）
function calculateAvgUtilization(item) {
    const months = getMonthsBetween(item.startDate, item.endDate);
    if (months.length === 0) {
        return item.defaultUtilization !== undefined ? item.defaultUtilization : 100;
    }

    let total = 0;
    months.forEach(monthKey => {
        total += getUtilizationForMonth(item, monthKey);
    });

    return Math.round(total / months.length);
}

// 期間合計金額を計算（月単価 × 稼働率% × 数量 の月別合計）
function calculatePeriodTotal(item) {
    const monthlyPrice = item.monthlyPrice || 0;
    const quantity = item.quantity || 1;

    if (!item.startDate || !item.endDate || monthlyPrice === 0) {
        return monthlyPrice * quantity;
    }

    const months = getMonthsBetween(item.startDate, item.endDate);
    if (months.length === 0) {
        return monthlyPrice * quantity;
    }

    let total = 0;
    months.forEach(monthKey => {
        const utilRate = getUtilizationForMonth(item, monthKey) / 100;
        total += monthlyPrice * utilRate * quantity;
    });

    return Math.round(total);
}

function toggleLineItemsEdit() {
    isLineItemsEditing = !isLineItemsEditing;
    const btn = document.getElementById('editLineItemsBtn');
    if (isLineItemsEditing) {
        btn.classList.add('editing');
        btn.innerHTML = '<i class="fas fa-save"></i>';
    } else {
        btn.classList.remove('editing');
        btn.innerHTML = '<i class="fas fa-pencil-alt"></i>';
        saveAllLineItems();
    }
    renderLineItems();
    renderUtilizationTable();
    renderBillingTable();
}

function saveAllLineItems() {
    if (!currentProject) return;
    // 金額合計を更新
    const lineItems = currentProject.lineItems || [];
    const totalAmount = lineItems.reduce((sum, item) => sum + calculatePeriodTotal(item), 0);
    currentProject.contractAmount = totalAmount;
    currentProject.amount = totalAmount;
    dataManager.saveProject(currentProject);
    renderSummary();
    showToast('明細を保存しました', 'success');
}

function toggleLineItemSelection(id, checked) {
    if (checked) {
        if (!selectedLineItemIds.includes(id)) {
            selectedLineItemIds.push(id);
        }
    } else {
        selectedLineItemIds = selectedLineItemIds.filter(i => i !== id);
    }
    renderLineItems();
}

function toggleAllLineItemSelection(checkbox) {
    const lineItems = currentProject ? (currentProject.lineItems || []) : [];
    if (checkbox.checked) {
        selectedLineItemIds = lineItems.map(item => item.id);
    } else {
        selectedLineItemIds = [];
    }
    renderLineItems();
}

function updateLineItemField(id, field, value) {
    if (!currentProject || !currentProject.lineItems) return;
    const item = currentProject.lineItems.find(i => i.id === id);
    if (item) {
        if (field === 'quantity' || field === 'monthlyPrice' || field === 'utilization') {
            item[field] = parseFormattedNumber(value);
        } else {
            item[field] = value;
        }
        renderLineItems();
    }
}

function openLineItemModal(editId = null) {
    const form = document.getElementById('lineItemForm');
    form.reset();
    document.getElementById('lineItemId').value = '';
    document.getElementById('lineItemModalTitle').textContent = 'メンバー追加';
    // デフォルト値設定
    document.getElementById('lineItemUtilization').value = 100;

    if (editId && currentProject && currentProject.lineItems) {
        const item = currentProject.lineItems.find(i => i.id === editId);
        if (item) {
            document.getElementById('lineItemId').value = item.id;
            document.getElementById('lineItemType').value = item.itemType || '';
            document.getElementById('lineItemMember').value = item.memberId || '';
            document.getElementById('lineItemQuantity').value = formatNumberWithCommas(item.quantity || 1);
            document.getElementById('lineItemQuantityUnit').value = item.quantityUnit || '名';
            document.getElementById('lineItemMonthlyPrice').value = formatNumberWithCommas(item.monthlyPrice || '');
            // デフォルト稼働率を表示
            document.getElementById('lineItemUtilization').value = item.defaultUtilization !== undefined ? item.defaultUtilization : 100;
            document.getElementById('lineItemStartDate').value = item.startDate || '';
            document.getElementById('lineItemEndDate').value = item.endDate || '';
            document.getElementById('lineItemModalTitle').textContent = 'メンバー編集';
        }
    }
    openModal('lineItemModal');
}

function editLineItem(id) {
    openLineItemModal(id);
}

function saveLineItem(event) {
    event.preventDefault();
    if (!currentProject) {
        showToast('先に案件を保存してください', 'error');
        return;
    }

    if (!currentProject.lineItems) {
        currentProject.lineItems = [];
    }

    const form = event.target;
    const formData = new FormData(form);
    const id = formData.get('lineItemId');
    const member = MEMBER_MASTER.find(m => m.id === formData.get('memberId'));
    const defaultUtil = parseInt(formData.get('utilization')) || 100;

    // 既存アイテムを取得（稼働率データを保持するため）
    const existingItem = id ? currentProject.lineItems.find(i => i.id === id) : null;

    const itemData = {
        id: id || `li_${Date.now()}`,
        itemType: formData.get('itemType'),
        memberId: formData.get('memberId') || null,
        memberName: member ? member.name : null,
        quantity: parseFormattedNumber(formData.get('quantity')) || 1,
        quantityUnit: formData.get('quantityUnit'),
        monthlyPrice: parseFormattedNumber(formData.get('monthlyPrice')),
        defaultUtilization: defaultUtil,
        utilization: existingItem ? existingItem.utilization : {}, // 既存の月別稼働率を保持
        billing: existingItem ? existingItem.billing : {}, // 既存の月別請求情報を保持
        startDate: formData.get('startDate') || null,
        endDate: formData.get('endDate') || null
    };

    if (id) {
        const index = currentProject.lineItems.findIndex(i => i.id === id);
        if (index >= 0) {
            currentProject.lineItems[index] = itemData;
        }
    } else {
        currentProject.lineItems.push(itemData);
    }

    dataManager.saveProject(currentProject);
    closeModal('lineItemModal');
    renderLineItems();
    renderUtilizationTable();
    renderBillingTable();
    showToast('メンバーを保存しました', 'success');
}

function deleteSelectedLineItems() {
    if (selectedLineItemIds.length === 0) {
        showToast('削除するメンバーを選択してください', 'error');
        return;
    }
    if (!confirm(`${selectedLineItemIds.length}件のメンバーを削除しますか？`)) return;

    currentProject.lineItems = currentProject.lineItems.filter(
        item => !selectedLineItemIds.includes(item.id)
    );
    selectedLineItemIds = [];
    dataManager.saveProject(currentProject);
    renderLineItems();
    renderUtilizationTable();
    renderBillingTable();
    showToast('メンバーを削除しました', 'success');
}

// ========================================
// タブ切り替え
// ========================================
function switchLineItemTab(tabId) {
    document.querySelectorAll('.line-item-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    document.querySelectorAll('.line-item-tab-content').forEach(content => {
        content.classList.toggle('active', content.id === `line-item-tab-${tabId}`);
    });
    if (tabId === 'utilization') {
        renderUtilizationTable();
    } else if (tabId === 'billing') {
        renderBillingTable();
    }
}

// ========================================
// 稼働率タブ
// ========================================

function renderUtilizationTable() {
    const headerEl = document.getElementById('utilizationHeader');
    const bodyEl = document.getElementById('utilizationBody');
    const lineItems = currentProject ? (currentProject.lineItems || []) : [];

    if (lineItems.length === 0) {
        headerEl.innerHTML = '<tr><th class="sticky-col">メンバー</th></tr>';
        bodyEl.innerHTML = '<tr><td colspan="8" class="no-data"><i class="fas fa-list-alt"></i><p>明細がありません</p></td></tr>';
        return;
    }

    const startMonthValue = document.getElementById('utilizationStartMonth').value;
    const monthCount = parseInt(document.getElementById('utilizationMonthCount').value) || 6;
    const [startYear, startMonth] = startMonthValue.split('-').map(Number);

    // 表示対象の月リスト生成
    const displayMonths = [];
    for (let i = 0; i < monthCount; i++) {
        const d = new Date(startYear, startMonth - 1 + i, 1);
        const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = `${d.getFullYear()}/${d.getMonth() + 1}`;
        const shortLabel = `${d.getMonth() + 1}月`;
        displayMonths.push({ key: monthKey, label: label, shortLabel: shortLabel });
    }

    // ヘッダー生成
    let headerHtml = '<tr><th class="sticky-col">メンバー / アイテム</th>';
    displayMonths.forEach(m => {
        headerHtml += `<th>${m.shortLabel}</th>`;
    });
    headerHtml += '<th>合計</th><th>平均</th></tr>';
    headerEl.innerHTML = headerHtml;

    // ボディ生成
    let bodyHtml = '';
    lineItems.forEach(item => {
        const member = MEMBER_MASTER.find(m => m.id === item.memberId);
        const memberName = member ? member.name : (item.memberName || item.itemType);

        // 明細の期間内の月リスト
        const itemMonths = getMonthsBetween(item.startDate, item.endDate);

        bodyHtml += `<tr>`;
        bodyHtml += `<td class="sticky-col">${escapeHtml(memberName)}</td>`;

        let totalUtil = 0;
        let validMonthCount = 0;

        displayMonths.forEach(m => {
            const isInPeriod = itemMonths.includes(m.key);
            const util = getUtilizationForMonth(item, m.key);

            if (isInPeriod) {
                totalUtil += util;
                validMonthCount++;
            }

            if (isLineItemsEditing && isInPeriod) {
                // 編集モード：期間内のみ入力可能
                bodyHtml += `<td><input type="number" class="utilization-input" value="${util}" min="0" max="100"
                    onchange="updateUtilization('${item.id}', '${m.key}', this.value)"></td>`;
            } else if (isInPeriod) {
                // 閲覧モード：期間内
                bodyHtml += `<td>${util}%</td>`;
            } else {
                // 期間外：グレーアウト表示
                bodyHtml += `<td style="color:#ccc;background:#f5f5f5;">-</td>`;
            }
        });

        // 合計・平均
        const avgUtil = validMonthCount > 0 ? Math.round(totalUtil / validMonthCount) : 0;
        bodyHtml += `<td><strong>${totalUtil}%</strong></td>`;
        bodyHtml += `<td><strong>${avgUtil}%</strong></td>`;
        bodyHtml += '</tr>';
    });

    bodyEl.innerHTML = bodyHtml;
}

// 稼働率を更新
function updateUtilization(itemId, monthKey, value) {
    if (!currentProject || !currentProject.lineItems) return;

    const item = currentProject.lineItems.find(i => i.id === itemId);
    if (item) {
        // utilization オブジェクトを初期化
        if (!item.utilization) {
            item.utilization = {};
        }

        const newValue = parseInt(value);
        if (!isNaN(newValue) && newValue >= 0 && newValue <= 100) {
            item.utilization[monthKey] = newValue;
        }

        // 明細一覧の稼働率表示も更新
        renderLineItems();
    }
}

// ========================================
// 請求タブ
// ========================================

/**
 * 請求データ構造:
 *
 * 明細レベル（item.billing）:
 * {
 *   "YYYY-MM": number  // 請求金額（円）
 * }
 *
 * 案件レベル（currentProject.monthlyBilling）:
 * {
 *   "YYYY-MM": {
 *     confirmed: boolean,    // 請求内容確認（マネージャー確認済み）
 *     invoiceFile: string    // 請求書ファイル名（空文字 = 未添付）
 *   }
 * }
 */

// 明細の月別請求金額を取得（未設定なら稼働率ベースで計算）
function getBillingAmountForMonth(item, monthKey) {
    const billing = item.billing || {};
    if (billing[monthKey] !== undefined) {
        return billing[monthKey];
    }
    // 未設定の場合は稼働率ベースで計算
    const utilRate = getUtilizationForMonth(item, monthKey) / 100;
    return Math.round((item.monthlyPrice || 0) * utilRate * (item.quantity || 1));
}

// 月の請求情報を取得
function getMonthlyBilling(monthKey) {
    if (!currentProject) return { confirmed: false, invoiceFile: '' };
    if (!currentProject.monthlyBilling) currentProject.monthlyBilling = {};
    return currentProject.monthlyBilling[monthKey] || { confirmed: false, invoiceFile: '' };
}

// 旧データ互換: monthlyInvoices → monthlyBilling に移行
function migrateMonthlyInvoices() {
    if (!currentProject) return;
    if (currentProject.monthlyInvoices && !currentProject.monthlyBilling) {
        currentProject.monthlyBilling = {};
        Object.keys(currentProject.monthlyInvoices).forEach(monthKey => {
            const old = currentProject.monthlyInvoices[monthKey];
            currentProject.monthlyBilling[monthKey] = {
                confirmed: old.status === 'billed' || old.status === 'paid',
                invoiceFile: old.invoiceFile || ''
            };
        });
    }
    if (!currentProject.monthlyBilling) currentProject.monthlyBilling = {};
}

function renderBillingTable() {
    const headerEl = document.getElementById('billingHeader');
    const bodyEl = document.getElementById('billingBody');
    const lineItems = currentProject ? (currentProject.lineItems || []) : [];

    // 旧データ移行
    migrateMonthlyInvoices();

    if (lineItems.length === 0) {
        headerEl.innerHTML = '<tr><th class="sticky-col">メンバー / アイテム</th></tr>';
        bodyEl.innerHTML = '<tr><td colspan="8" class="no-data"><i class="fas fa-file-invoice-dollar"></i><p>明細がありません</p></td></tr>';
        return;
    }

    const startMonthValue = document.getElementById('billingStartMonth').value;
    const monthCount = parseInt(document.getElementById('billingMonthCount').value) || 6;
    const [startYear, startMonth] = startMonthValue.split('-').map(Number);

    // 表示対象の月リスト生成
    const displayMonths = [];
    for (let i = 0; i < monthCount; i++) {
        const d = new Date(startYear, startMonth - 1 + i, 1);
        const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const shortLabel = `${d.getMonth() + 1}月`;
        displayMonths.push({ key: monthKey, shortLabel: shortLabel });
    }

    // ヘッダー生成（稼働率タブと同じ形式）
    let headerHtml = '<tr><th class="sticky-col">メンバー / アイテム</th>';
    displayMonths.forEach(m => {
        headerHtml += `<th>${m.shortLabel}</th>`;
    });
    headerHtml += '<th>合計</th></tr>';
    headerEl.innerHTML = headerHtml;

    // ボディ生成
    let bodyHtml = '';
    let monthTotals = {};
    displayMonths.forEach(m => { monthTotals[m.key] = 0; });

    lineItems.forEach(item => {
        const member = MEMBER_MASTER.find(m => m.id === item.memberId);
        const memberName = member ? member.name : (item.memberName || item.itemType);

        // 明細の期間内の月リスト
        const itemMonths = getMonthsBetween(item.startDate, item.endDate);

        bodyHtml += '<tr>';
        bodyHtml += `<td class="sticky-col">${escapeHtml(memberName)}</td>`;

        let rowTotal = 0;

        displayMonths.forEach(m => {
            const isInPeriod = itemMonths.includes(m.key);
            const amount = getBillingAmountForMonth(item, m.key);

            if (isInPeriod) {
                rowTotal += amount;
                monthTotals[m.key] += amount;
            }

            if (isLineItemsEditing && isInPeriod) {
                bodyHtml += `<td><input type="text" inputmode="numeric" class="utilization-input num-fmt" value="${formatNumberWithCommas(amount)}"
                    style="width:80px;" onchange="updateBillingAmount('${item.id}', '${m.key}', this.value)"></td>`;
            } else if (isInPeriod) {
                bodyHtml += `<td>¥${Number(amount).toLocaleString('ja-JP')}</td>`;
            } else {
                bodyHtml += `<td style="color:#ccc;background:#f5f5f5;">-</td>`;
            }
        });

        bodyHtml += `<td><strong>¥${Number(rowTotal).toLocaleString('ja-JP')}</strong></td>`;
        bodyHtml += '</tr>';
    });

    // --- 月合計行 ---
    bodyHtml += '<tr class="billing-summary-row">';
    bodyHtml += '<td class="sticky-col"><strong>月合計</strong></td>';
    let grandTotal = 0;
    displayMonths.forEach(m => {
        bodyHtml += `<td><strong>¥${Number(monthTotals[m.key]).toLocaleString('ja-JP')}</strong></td>`;
        grandTotal += monthTotals[m.key];
    });
    bodyHtml += `<td><strong>¥${Number(grandTotal).toLocaleString('ja-JP')}</strong></td>`;
    bodyHtml += '</tr>';

    // --- 請求内容確認行 ---
    bodyHtml += '<tr class="billing-action-row">';
    bodyHtml += '<td class="sticky-col">請求内容確認</td>';
    displayMonths.forEach(m => {
        const billing = getMonthlyBilling(m.key);
        const hasAmount = monthTotals[m.key] > 0;

        if (hasAmount) {
            if (isLineItemsEditing) {
                bodyHtml += `<td><input type="checkbox" class="billing-confirm-check" ${billing.confirmed ? 'checked' : ''}
                    onchange="toggleBillingConfirm('${m.key}', this.checked)" title="請求内容確認"></td>`;
            } else {
                if (billing.confirmed) {
                    bodyHtml += `<td><span class="billing-confirmed">&#10003;</span></td>`;
                } else {
                    bodyHtml += `<td><span class="billing-unconfirmed">&#9744;</span></td>`;
                }
            }
        } else {
            bodyHtml += `<td style="color:#ccc;background:#f5f5f5;">-</td>`;
        }
    });
    bodyHtml += '<td></td>';
    bodyHtml += '</tr>';

    // --- 請求書添付行 ---
    bodyHtml += '<tr class="billing-action-row">';
    bodyHtml += '<td class="sticky-col">請求書添付</td>';
    displayMonths.forEach(m => {
        const billing = getMonthlyBilling(m.key);
        const hasAmount = monthTotals[m.key] > 0;

        if (hasAmount) {
            if (billing.invoiceFile) {
                bodyHtml += `<td>
                    <a href="#" class="billing-invoice-link" onclick="previewInvoice('${m.key}'); return false;" title="${escapeHtml(billing.invoiceFile)}">実施済</a>
                    ${isLineItemsEditing ? `<button class="billing-invoice-remove" onclick="removeInvoiceFile('${m.key}')" title="削除">&times;</button>` : ''}
                </td>`;
            } else if (isLineItemsEditing) {
                bodyHtml += `<td>
                    <label class="billing-invoice-upload">未実施<input type="file" accept=".pdf,.jpg,.jpeg,.png" style="display:none;"
                        onchange="handleInvoiceUpload('${m.key}', this)"></label>
                </td>`;
            } else {
                bodyHtml += `<td><span class="billing-invoice-pending">未実施</span></td>`;
            }
        } else {
            bodyHtml += `<td style="color:#ccc;background:#f5f5f5;">-</td>`;
        }
    });
    bodyHtml += '<td></td>';
    bodyHtml += '</tr>';

    bodyEl.innerHTML = bodyHtml;
}

// 請求内容確認の切り替え
function toggleBillingConfirm(monthKey, confirmed) {
    if (!currentProject) return;
    if (!currentProject.monthlyBilling) currentProject.monthlyBilling = {};
    if (!currentProject.monthlyBilling[monthKey]) {
        currentProject.monthlyBilling[monthKey] = { confirmed: false, invoiceFile: '' };
    }
    currentProject.monthlyBilling[monthKey].confirmed = confirmed;
    renderBillingTable();
}

// 明細の請求金額を更新
function updateBillingAmount(itemId, monthKey, value) {
    if (!currentProject || !currentProject.lineItems) return;

    const item = currentProject.lineItems.find(i => i.id === itemId);
    if (item) {
        if (!item.billing) item.billing = {};
        item.billing[monthKey] = parseFormattedNumber(value);
        renderBillingTable();
    }
}

// 月別請求書情報を更新
function updateMonthlyInvoiceField(monthKey, field, value) {
    if (!currentProject) return;
    if (!currentProject.monthlyBilling) currentProject.monthlyBilling = {};
    if (!currentProject.monthlyBilling[monthKey]) {
        currentProject.monthlyBilling[monthKey] = { confirmed: false, invoiceFile: '' };
    }
    currentProject.monthlyBilling[monthKey][field] = value;
    renderBillingTable();
}

// 請求書ファイルアップロード（プロトタイプ用シミュレーション）
function handleInvoiceUpload(monthKey, input) {
    if (!input.files || !input.files[0]) return;

    const file = input.files[0];
    const fileName = file.name;

    updateMonthlyInvoiceField(monthKey, 'invoiceFile', fileName);
    showToast(`請求書「${fileName}」をアップロードしました`, 'success');
}

// 請求書ファイル削除
function removeInvoiceFile(monthKey) {
    if (confirm('請求書ファイルを削除しますか？')) {
        updateMonthlyInvoiceField(monthKey, 'invoiceFile', '');
        showToast('請求書ファイルを削除しました', 'info');
    }
}

// 請求書プレビュー（プロトタイプ用）
function previewInvoice(monthKey) {
    const billing = getMonthlyBilling(monthKey);
    if (billing.invoiceFile) {
        showToast(`プレビュー: ${billing.invoiceFile}（実装時はファイルを表示）`, 'info');
    }
}

// ========================================
// 案件保存
// ========================================
function saveProject() {
    // ヘッダーの入力値をフォームに同期
    const headerName = document.getElementById('projectName').value.trim();
    const summaryAccountVal = document.getElementById('summaryAccount').value;
    const summaryOwnerVal = document.getElementById('summaryOwner').value;

    // ヘッダーの値をフォームフィールドに反映
    if (headerName) {
        document.getElementById('name').value = headerName;
    }
    if (summaryAccountVal) {
        document.getElementById('accountId').value = summaryAccountVal;
    }
    if (summaryOwnerVal) {
        document.getElementById('ownerId').value = summaryOwnerVal;
    }

    const name = document.getElementById('name').value.trim();
    if (!name) {
        showToast('案件名を入力してください', 'error');
        return;
    }

    const isNew = !currentProject;

    if (isNew) {
        currentProject = {
            id: null,
            createdAt: new Date().toISOString()
        };
    }

    currentProject.name = name;
    currentProject.accountId = document.getElementById('accountId').value || null;
    currentProject.endUser = document.getElementById('summaryEndUser')?.value?.trim() || document.getElementById('endUser')?.value?.trim() || null;
    currentProject.status = document.getElementById('status').value || '準備中';
    currentProject.contractType = document.getElementById('contractType').value || null;
    currentProject.startDate = document.getElementById('startDate').value || null;
    currentProject.endDate = document.getElementById('endDate').value || null;
    currentProject.contractAmount = parseFormattedNumber(document.getElementById('amount').value);
    currentProject.amount = currentProject.contractAmount;
    currentProject.opportunityId = document.getElementById('opportunityId').value || null;
    currentProject.ownerId = document.getElementById('ownerId').value || null;
    currentProject.notes = document.getElementById('notes').value;

    // 伝票フロー関連フィールド
    currentProject.sourceOpportunityId = document.getElementById('sourceOpportunityId').value || null;
    currentProject.previousProjectId = document.getElementById('previousProjectId').value || null;

    const saved = dataManager.saveProject(currentProject);
    currentProject = saved;

    if (currentProject.accountId) {
        currentAccount = dataManager.getAccount(currentProject.accountId);
    }

    if (isNew) {
        history.replaceState(null, '', `project-detail.html?id=${saved.id}`);
    }

    renderTitleBar();
    renderSummary();

    showToast('案件を保存しました', 'success');
}

// ========================================
// ブロック折りたたみ
// ========================================
function toggleBlock(blockId) {
    const block = document.getElementById(blockId);
    if (block) {
        block.classList.toggle('collapsed');
    }
}

// ========================================
// モーダル操作
// ========================================
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
    }
}

// モーダル外クリックで閉じる
document.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal')) {
        e.target.classList.remove('active');
    }
});

// ========================================
// トースト
// ========================================
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${escapeHtml(message)}</span><button class="toast-close" onclick="this.parentElement.remove()">&times;</button>`;
    container.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 3000);
}

// ========================================
// ユーティリティ
// ========================================
function formatCurrency(amount) {
    if (amount == null || (amount === '' && amount !== 0)) return '-';
    return '¥' + Number(amount).toLocaleString('ja-JP');
}

function formatDate(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}

function formatDateTime(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/[&<>"']/g, s => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[s]));
}
