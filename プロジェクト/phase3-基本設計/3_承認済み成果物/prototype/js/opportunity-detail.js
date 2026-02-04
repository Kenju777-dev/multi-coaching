// ========================================
// 商談詳細画面 (SalesQuest Reference Design)
// CHG-008: 商談情報セクション リデザイン
// CHG-009: ヘッダ変更 + 明細全面リデザイン（RR導入）
// CHG-010: 取引先表示欄タブ化 + 取引先担当者選択
// CHG-011: 失注フロー
// CHG-012: 最終アクション日時
// ========================================

let currentOpportunity = null;
let currentAccount = null;
let currentEndUserAccount = null; // CHG-010: エンドユーザー取引先
let selectedPhaseId = null;
let isDealInfoEditing = false;
let isSummaryEditing = false;
let isLineItemsEditing = false;
let selectedLineItemIds = [];
let isNewMode = false;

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

// CHG-011: 失注フェーズ定義
const LOST_PHASES = [
    { id: 'lost_reason', name: '失注理由の記述' },
    { id: 'lost_closing', name: '失注のクロージング' }
];

// 初期化
document.addEventListener('DOMContentLoaded', function() {
    console.info('[INFO] 商談詳細画面 初期化');
    initPage();
});

// ページ初期化
function initPage() {
    loadPhaseOptions();
    initUtilizationMonthSelect();
    initRevenueMonthSelect();
    populateDealInfoSelects(); // CHG-008: 商談情報内の新セレクトを初期化
    initCustomerContactTagInput(); // CHG-015: 取引先担当者タグ入力初期化

    const urlParams = new URLSearchParams(window.location.search);
    const id = urlParams.get('id');

    populateSummarySelects();

    if (id) {
        loadOpportunity(id);
    } else {
        // 新規作成モード
        isNewMode = true;
        document.getElementById('opportunityName').value = '新規商談';
        document.getElementById('opportunityNameView').textContent = '新規商談';
        document.getElementById('opportunityNumber').textContent = '-';
        document.getElementById('phaseSection').classList.remove('panel-open');

        // サマリーバーを編集モードで開始
        isSummaryEditing = true;
        const views = document.querySelectorAll('.summary-view');
        const edits = document.querySelectorAll('.summary-edit');
        const nameView = document.getElementById('opportunityNameView');
        const nameInput = document.getElementById('opportunityName');
        views.forEach(el => el.style.display = 'none');
        edits.forEach(el => el.style.display = '');
        if (nameView) nameView.style.display = 'none';
        if (nameInput) nameInput.style.display = '';

        // サマリー編集ボタンを非表示
        document.getElementById('editSummaryBtn').style.display = 'none';

        // 商談情報以降を非活性
        document.getElementById('editDealInfoBtn').disabled = true;
        document.getElementById('editLineItemsBtn').disabled = true;
        // 矢羽根はクリック不可
        document.getElementById('phaseTrack').style.pointerEvents = 'none';

        // 「次へ」ボタンを表示
        document.getElementById('newModeNextBtn').style.display = '';
    }
}

// CHG-008: 商談情報セクション内のセレクトを初期化
function populateDealInfoSelects() {
    // Tierマスタ
    const tierSelect = document.getElementById('tierId');
    if (tierSelect) {
        const tiers = dataManager.getMaster('tier');
        tierSelect.innerHTML = '<option value="">選択してください</option>' +
            tiers.map(t => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join('');
    }

    // 商談タイプマスタ
    const dealTypeSelect = document.getElementById('dealTypeId');
    if (dealTypeSelect) {
        const dealTypes = dataManager.getMaster('dealType');
        dealTypeSelect.innerHTML = '<option value="">選択してください</option>' +
            dealTypes.map(dt => `<option value="${dt.id}">${escapeHtml(dt.name)}</option>`).join('');
    }

    // 契約形態マスタ
    const contractTypeSelect = document.getElementById('contractType');
    if (contractTypeSelect) {
        const contractTypes = dataManager.getMaster('contractType');
        contractTypeSelect.innerHTML = '<option value="">選択してください</option>' +
            contractTypes.map(ct => `<option value="${ct.id}">${escapeHtml(ct.name)}</option>`).join('');
    }

    // 提案チーム (タグ入力方式)
    initProposalTeamTagInput();

    // PM (MEMBER_MASTER から選択)
    const pmSelect = document.getElementById('pmId');
    if (pmSelect) {
        pmSelect.innerHTML = '<option value="">選択してください</option>' +
            MEMBER_MASTER.map(m => `<option value="${m.id}">${escapeHtml(m.name)} (${escapeHtml(m.department)})</option>`).join('');
    }

    // CHG-011: 失注理由マスタ
    const lostReasonSelect = document.getElementById('lostReasonId');
    if (lostReasonSelect) {
        const lostReasons = dataManager.getMaster('lostReason');
        lostReasonSelect.innerHTML = '<option value="">選択してください</option>' +
            lostReasons.map(lr => `<option value="${lr.id}">${escapeHtml(lr.name)}</option>`).join('');
    }
}

// フェーズオプション読み込み (CHG-011: 失注選択肢追加)
function loadPhaseOptions() {
    const settingsSelect = document.getElementById('settingsPhaseId');
    let options = OPPORTUNITY_PHASES.map(p => `<option value="${p.id}">${p.id}. ${escapeHtml(p.name)}</option>`).join('');
    // CHG-011: 失注選択肢
    options += '<option value="98">98. 失注</option>';
    settingsSelect.innerHTML = options;
}

// サマリーバーのセレクトを初期化
function populateSummarySelects() {
    // 取引先セレクト
    const accountSelect = document.getElementById('summaryAccount');
    const accounts = dataManager.getAccounts();
    accountSelect.innerHTML = '<option value="">選択してください</option>' +
        accounts.map(acc => `<option value="${acc.id}">${escapeHtml(acc.name)}</option>`).join('');

    // CHG-010: エンドユーザーセレクト（取引先DBから選択）
    const endUserSelect = document.getElementById('summaryEndUser');
    endUserSelect.innerHTML = '<option value="">選択してください</option>' +
        accounts.map(acc => `<option value="${acc.id}">${escapeHtml(acc.name)}</option>`).join('');

    // 担当者セレクト
    const ownerSelect = document.getElementById('summaryOwner');
    ownerSelect.innerHTML = '<option value="">選択してください</option>' +
        MEMBER_MASTER.map(m => `<option value="${m.id}">${escapeHtml(m.name)}</option>`).join('');

    // セクターセレクト
    const sectorSelect = document.getElementById('summarySector');
    if (sectorSelect) {
        const sectors = dataManager.getMaster('sector');
        sectorSelect.innerHTML = '<option value="">選択</option>' +
            sectors.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
    }
}

// 稼働率表示開始月のセレクト初期化
function initUtilizationMonthSelect() {
    const select = document.getElementById('utilizationStartMonth');
    if (!select) return;
    const now = new Date();
    select.innerHTML = '';
    for (let i = -3; i <= 6; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
        const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = `${d.getFullYear()}年${d.getMonth() + 1}月`;
        const selected = i === 0 ? 'selected' : '';
        select.innerHTML += `<option value="${value}" ${selected}>${label}</option>`;
    }
}

// CHG-010: サマリーの取引先変更時 → 取引先担当者リストを更新
function onSummaryAccountChange() {
    const accountId = document.getElementById('summaryAccount').value;
    populateCustomerContactSelect(accountId);
}

// CHG-010/CHG-015: 取引先担当者マスタキャッシュ + タグ入力方式
let customerContactMaster = [];
let customerContactSelectedIds = [];

function populateCustomerContactSelect(accountId) {
    customerContactMaster = [];
    customerContactSelectedIds = [];
    if (!accountId) {
        renderCustomerContactTags();
        return;
    }
    customerContactMaster = dataManager.getContactsByAccount(accountId);
    renderCustomerContactTags();
}

// 商談読み込み
function loadOpportunity(id) {
    currentOpportunity = dataManager.getOpportunity(id);
    if (!currentOpportunity) {
        showToast('商談が見つかりません', 'error');
        setTimeout(() => { location.href = 'index.html#opportunities'; }, 1500);
        return;
    }

    if (currentOpportunity.accountId) {
        currentAccount = dataManager.getAccount(currentOpportunity.accountId);
    }

    // CHG-010: エンドユーザー
    if (currentOpportunity.endUserId) {
        currentEndUserAccount = dataManager.getAccount(currentOpportunity.endUserId);
    }

    // 明細の初期化
    if (!currentOpportunity.lineItems) {
        currentOpportunity.lineItems = [];
    }
    if (!currentOpportunity.bantc) {
        currentOpportunity.bantc = {};
    }

    selectedPhaseId = currentOpportunity.phaseId || 1;

    // CHG-010: 取引先担当者セレクト初期化
    if (currentOpportunity.accountId) {
        populateCustomerContactSelect(currentOpportunity.accountId);
    }

    // 画面更新
    renderTitleBar();
    renderSummary();
    renderPhaseTrack();
    selectPhase(selectedPhaseId);
    renderDealInfo();
    renderCustomerPanel();
    renderEndUserPanel(); // CHG-010
    renderCustomerContactCards(); // CHG-010
    renderLineItems();
    renderUtilizationTable();
    renderRevenueTable();
    updateLostModeUI(); // CHG-011
}

// ========================================
// タイトルバー
// ========================================
function renderTitleBar() {
    document.getElementById('opportunityName').value = currentOpportunity.name;
    const nameView = document.getElementById('opportunityNameView');
    if (nameView) nameView.textContent = currentOpportunity.name;
    document.title = `${currentOpportunity.name} - 商談詳細 - SalesQuest`;
    const oppNumber = generateOpportunityNumber(currentOpportunity.id);
    document.getElementById('opportunityNumber').textContent = oppNumber;
}

function generateOpportunityNumber(id) {
    if (!id) return '-';
    const numPart = id.replace(/\D/g, '');
    const date = currentOpportunity.createdAt ? new Date(currentOpportunity.createdAt) : new Date();
    const yearMonth = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`;
    const seq = numPart.slice(-4).padStart(4, '0');
    return `OPP-${yearMonth}-${seq}`;
}

function goToList() {
    window.location.href = 'index.html#opportunities';
}

function openChangeHistory() {
    if (currentOpportunity && currentOpportunity.id) {
        window.open(`change-history.html?type=opportunity&id=${currentOpportunity.id}`, '_blank');
    }
}

// ========================================
// サマリーバー (CHG-009: 平均RR + 提案金額追加)
// ========================================
function renderSummary() {
    const opp = currentOpportunity;

    // Select values
    document.getElementById('summaryAccount').value = opp.accountId || '';
    document.getElementById('summaryOwner').value = opp.ownerId || '';
    document.getElementById('summaryEndUser').value = opp.endUserId || '';
    const sectorEl = document.getElementById('summarySector');
    if (sectorEl) sectorEl.value = opp.sectorId || '';

    // View text
    const accounts = dataManager.getAccounts();
    const acc = accounts.find(a => a.id === opp.accountId);
    document.getElementById('summaryAccountView').textContent = acc ? acc.name : '-';

    // CHG-010: エンドユーザー表示
    const endUserAcc = accounts.find(a => a.id === opp.endUserId);
    document.getElementById('summaryEndUserView').textContent = endUserAcc ? endUserAcc.name : '-';

    const ownerMember = MEMBER_MASTER.find(m => m.id === opp.ownerId);
    document.getElementById('summaryOwnerView').textContent = ownerMember ? ownerMember.name : '-';

    const sectors = dataManager.getMaster('sector');
    const sector = sectors.find(s => s.id === opp.sectorId);
    document.getElementById('summarySectorView').textContent = sector ? sector.name : '-';

    // Title
    const nameView = document.getElementById('opportunityNameView');
    if (nameView) nameView.textContent = opp.name || '新規商談';

    // Amount/probability
    document.getElementById('summaryAmount').textContent = formatCurrency(opp.amount);
    const expectedAmount = (opp.amount || 0) * ((opp.probability || 0) / 100);
    document.getElementById('summaryExpectedAmount').textContent = formatCurrency(expectedAmount);
    document.getElementById('summaryProbability').textContent = opp.probability ? `${opp.probability}%` : '-';
    document.getElementById('summaryCloseDate').textContent = opp.expectedOrderDate ? formatDate(opp.expectedOrderDate) : '-';

    // CHG-009: 提案金額
    const proposedTotal = calculateTotalProposedAmount();
    document.getElementById('summaryProposedAmount').textContent = formatCurrency(proposedTotal);

    // CHG-009: 平均RR
    const avgRR = calculateWeightedAvgRR();
    document.getElementById('summaryAvgRR').textContent = avgRR !== null ? avgRR.toFixed(2) : '-';
}

// ========================================
// サマリーバーの編集モード切替
// ========================================
function toggleSummaryEdit() {
    isSummaryEditing = !isSummaryEditing;
    const btn = document.getElementById('editSummaryBtn');
    const views = document.querySelectorAll('.summary-view');
    const edits = document.querySelectorAll('.summary-edit');
    const nameView = document.getElementById('opportunityNameView');
    const nameInput = document.getElementById('opportunityName');

    if (isSummaryEditing) {
        btn.classList.add('editing');
        btn.innerHTML = '<i class="fas fa-save"></i>';
        views.forEach(el => el.style.display = 'none');
        edits.forEach(el => el.style.display = '');
        if (nameView) nameView.style.display = 'none';
        if (nameInput) nameInput.style.display = '';
    } else {
        btn.classList.remove('editing');
        btn.innerHTML = '<i class="fas fa-pencil-alt"></i>';
        views.forEach(el => el.style.display = '');
        edits.forEach(el => el.style.display = 'none');
        if (nameView) nameView.style.display = '';
        if (nameInput) nameInput.style.display = 'none';
        // 保存処理（新規モードのフェーズ選択前はスキップ）
        if (currentOpportunity && currentOpportunity.id !== undefined) {
            saveOpportunity();
        }
    }
}

// ========================================
// フェーズトラック (CHG-011: 失注モード対応)
// ========================================
function renderPhaseTrack() {
    const container = document.getElementById('phaseTrack');
    const isLostMode = currentOpportunity && currentOpportunity.lostPhase;

    if (isLostMode) {
        // CHG-011: 失注モード - 2本の矢羽根
        const currentLostPhase = currentOpportunity.lostPhase;
        container.innerHTML = LOST_PHASES.map(phase => {
            let statusClass = '';
            if (phase.id === 'lost_reason' && currentLostPhase === 'lost_closing') {
                statusClass = 'completed';
            } else if (phase.id === currentLostPhase) {
                statusClass = 'current';
            } else {
                statusClass = 'pending';
            }
            return `
                <div class="phase-arrow ${statusClass}" data-phase-id="${phase.id}" style="background:#d32f2f;${statusClass === 'pending' ? 'background:#ef9a9a;' : ''}">
                    <div class="phase-content">
                        <span class="phase-text">${escapeHtml(phase.name)}</span>
                    </div>
                </div>
            `;
        }).join('');

        const btn = document.getElementById('phaseCompleteBtn');
        if (currentOpportunity.isClosed) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-ban"></i> 失注クローズ済み';
            btn.style.background = '#9e9e9e';
        } else if (currentLostPhase === 'lost_reason') {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-arrow-right"></i> 失注クロージングへ';
            btn.style.background = '#d32f2f';
        } else {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-lock"></i> 失注クローズ';
            btn.style.background = '#d32f2f';
        }
        return;
    }

    // 通常モード
    const currentPhaseId = currentOpportunity ? (currentOpportunity.phaseId || 1) : 1;

    container.innerHTML = OPPORTUNITY_PHASES.map(phase => {
        let statusClass = '';
        if (phase.id < currentPhaseId) {
            statusClass = 'completed';
        } else if (phase.id === currentPhaseId) {
            statusClass = 'current';
        } else {
            statusClass = 'pending';
        }
        const selectedClass = phase.id === selectedPhaseId ? 'selected' : '';
        return `
            <div class="phase-arrow ${statusClass} ${selectedClass}" data-phase-id="${phase.id}" onclick="selectPhase(${phase.id})">
                <div class="phase-content">
                    <span class="phase-num">${phase.id}</span>
                    <span class="phase-text">${escapeHtml(phase.name)}</span>
                </div>
            </div>
        `;
    }).join('');

    const btn = document.getElementById('phaseCompleteBtn');
    btn.style.background = '';
    if (currentPhaseId >= 8) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-check"></i> 完了済み';
    } else {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-check"></i> 現フェーズ完了';
    }
}

function selectPhase(phaseId) {
    selectedPhaseId = phaseId;
    document.querySelectorAll('.phase-arrow').forEach(el => {
        const elPhaseId = el.dataset.phaseId;
        el.classList.toggle('selected', elPhaseId == phaseId);
    });
    const section = document.getElementById('phaseSection');
    section.classList.add('panel-open');
    updatePanelArrowPosition(phaseId);
    renderActionLogs(phaseId);
    renderPhaseTasks(phaseId);
}

function updatePanelArrowPosition(phaseId) {
    const arrow = document.getElementById('phasePanelArrow');
    const phaseTrack = document.getElementById('phaseTrack');
    const selectedArrow = document.querySelector(`.phase-arrow[data-phase-id="${phaseId}"]`);
    if (!arrow || !phaseTrack || !selectedArrow) return;
    const trackRect = phaseTrack.getBoundingClientRect();
    const arrowRect = selectedArrow.getBoundingClientRect();
    const arrowCenterX = arrowRect.left - trackRect.left + (arrowRect.width / 2);
    arrow.style.left = `${arrowCenterX - 10}px`;
    const currentPhaseId = currentOpportunity ? (currentOpportunity.phaseId || 1) : 1;
    let bgColor = '#9e9e9e';
    if (currentOpportunity && currentOpportunity.lostPhase) {
        bgColor = '#d32f2f';
    } else if (phaseId < currentPhaseId) {
        bgColor = '#1976d2';
    } else if (phaseId === currentPhaseId) {
        bgColor = '#0d47a1';
    }
    arrow.style.backgroundColor = bgColor;
}

function togglePhasePanel() {
    const section = document.getElementById('phaseSection');
    section.classList.toggle('panel-open');
}

// CHG-011: completeCurrentPhase 拡張（失注モード対応）
function completeCurrentPhase() {
    if (!currentOpportunity) return;

    // 失注モードの場合
    if (currentOpportunity.lostPhase) {
        if (currentOpportunity.isClosed) return;

        if (currentOpportunity.lostPhase === 'lost_reason') {
            // 失注理由の検証
            const lostReason = document.getElementById('lostReasonId').value;
            const lostReasonDetail = document.getElementById('lostReasonDetail').value.trim();
            if (!lostReason || !lostReasonDetail) {
                showToast('失注理由と失注理由詳細を入力してください', 'error');
                return;
            }
            // 失注クロージングへ遷移
            currentOpportunity.lostReason = lostReason;
            currentOpportunity.lostReasonDetail = lostReasonDetail;
            currentOpportunity.lostPhase = 'lost_closing';
            dataManager.saveOpportunity(currentOpportunity);
            renderPhaseTrack();
            showToast('失注クロージングフェーズに遷移しました', 'info');
        } else if (currentOpportunity.lostPhase === 'lost_closing') {
            // 失注クローズ
            if (!confirm('失注をクローズしますか？全フィールドが編集不可になります。')) return;
            currentOpportunity.isClosed = true;
            currentOpportunity.closedAt = new Date().toISOString();
            dataManager.saveOpportunity(currentOpportunity);
            renderPhaseTrack();
            freezeAllInputs();
            showToast('失注をクローズしました', 'info');
        }
        return;
    }

    // 通常モード
    const currentPhaseId = currentOpportunity.phaseId || 1;
    if (currentPhaseId >= 8) return;
    const nextPhaseId = currentPhaseId + 1;
    const nextPhaseName = OPPORTUNITY_PHASES.find(p => p.id === nextPhaseId)?.name || '';
    if (confirm(`現フェーズを完了し、「${nextPhaseName}」に進みますか？`)) {
        currentOpportunity.phaseId = nextPhaseId;
        currentOpportunity.probability = getDefaultProbability(nextPhaseId);
        dataManager.saveOpportunity(currentOpportunity);
        selectedPhaseId = nextPhaseId;
        renderPhaseTrack();
        renderSummary();
        renderDealInfo();
        selectPhase(nextPhaseId);
        showToast(`フェーズを「${nextPhaseName}」に更新しました`, 'success');
    }
}

function getDefaultProbability(phaseId) {
    const probs = { 1: 10, 2: 20, 3: 30, 4: 40, 5: 55, 6: 70, 7: 85, 8: 100 };
    return probs[phaseId] || 50;
}

// CHG-011: 失注モード時に全フィールドを無効化
function freezeAllInputs() {
    document.querySelectorAll('#dealInfoBlock input, #dealInfoBlock select, #dealInfoBlock textarea').forEach(el => {
        el.disabled = true;
    });
    document.querySelectorAll('#lineItemsBlock input, #lineItemsBlock select').forEach(el => {
        el.disabled = true;
    });
    // 編集ボタンも非表示
    const editDealBtn = document.getElementById('editDealInfoBtn');
    if (editDealBtn) editDealBtn.style.display = 'none';
    const editLineBtn = document.getElementById('editLineItemsBtn');
    if (editLineBtn) editLineBtn.style.display = 'none';
    const editSummaryBtn = document.getElementById('editSummaryBtn');
    if (editSummaryBtn) editSummaryBtn.style.display = 'none';
    // CHG-014: タグ入力のfreeze
    const tagContainer = document.getElementById('proposalTeamContainer');
    if (tagContainer) tagContainer.dataset.disabled = 'true';
    renderProposalTeamTags(proposalTeamSelectedIds);
    // CHG-015: 取引先担当者タグのfreeze
    const ccContainer = document.getElementById('customerContactContainer');
    if (ccContainer) ccContainer.dataset.disabled = 'true';
    renderCustomerContactTags();
    // 月別売上タブのfreeze
    document.querySelectorAll('.revenue-disabled-btn').forEach(btn => btn.disabled = true);
    document.querySelectorAll('#revenueTable input').forEach(inp => inp.disabled = true);
}

// ========================================
// アクションログ
// ========================================
function renderActionLogs(phaseId) {
    const container = document.getElementById('panelActionLogList');
    if (!currentOpportunity) {
        container.innerHTML = '<div class="no-data"><i class="fas fa-clipboard-list"></i><p>アクションログはありません</p></div>';
        return;
    }
    const logs = dataManager.getActionLogsByOpportunity(currentOpportunity.id)
        .filter(log => !phaseId || log.phaseId === phaseId || !log.phaseId)
        .sort((a, b) => new Date(b.actionDate) - new Date(a.actionDate));

    if (logs.length === 0) {
        container.innerHTML = '<div class="no-data"><i class="fas fa-clipboard-list"></i><p>アクションログはありません</p></div>';
        return;
    }

    const typeLabels = {
        'call': '電話', 'email': 'メール', 'meeting': '打ち合わせ',
        'visit': '訪問', 'proposal': '提案', 'demo': 'デモ', 'other': 'その他'
    };

    container.innerHTML = logs.map(log => `
        <div class="panel-log-item" data-log-id="${log.id}">
            <div class="log-header">
                <span class="log-title">${escapeHtml(log.content ? log.content.substring(0, 30) : '')}</span>
                <span class="log-type-badge">${typeLabels[log.type] || log.type}</span>
            </div>
            <div class="log-meta">
                <span><i class="fas fa-clock"></i>${formatDateTime(log.actionDate)}</span>
            </div>
        </div>
    `).join('');
}

function renderPhaseTasks(phaseId) {
    const phase = OPPORTUNITY_PHASES.find(p => p.id === phaseId);
    const container = document.getElementById('phaseTasksContent');
    if (!phase) {
        container.innerHTML = '<p>フェーズ情報がありません</p>';
        return;
    }
    const tasks = phase.tasks || [];
    const description = phase.description || '';
    let html = '';
    if (description) {
        html += `<p style="margin-bottom:16px;color:#666;">${escapeHtml(description)}</p>`;
    }
    if (tasks.length > 0) {
        html += tasks.map(task => `
            <div class="phase-task-item">
                <span class="task-icon"><i class="fas fa-check"></i></span>
                <span class="task-text">${escapeHtml(task)}</span>
            </div>
        `).join('');
    } else {
        html += '<p style="color:#888;">タスクが設定されていません</p>';
    }
    container.innerHTML = html;
}

// ========================================
// 商談情報 (CHG-008: リデザイン)
// ========================================
function renderDealInfo() {
    if (!currentOpportunity) return;
    const opp = currentOpportunity;
    document.getElementById('opportunityId').value = opp.id || '';

    // CHG-008: 新フィールド
    document.getElementById('projectOverview').value = opp.projectOverview || '';
    document.getElementById('tierId').value = opp.tier || '';
    document.getElementById('dealTypeId').value = opp.dealTypeId || '';
    document.getElementById('contractType').value = opp.contractType || '';
    document.getElementById('expectedOrderDate').value = opp.expectedOrderDate || '';
    document.getElementById('contractStartDate').value = opp.contractStartDate || '';
    document.getElementById('contractEndDate').value = opp.contractEndDate || '';
    document.getElementById('sourceProjectNo').value = opp.sourceProjectNo || '';

    // 提案チーム (タグ入力)
    renderProposalTeamTags(opp.proposalTeam || []);

    // PM
    document.getElementById('pmId').value = opp.pm || '';

    // CHG-010/CHG-015: 取引先担当者 (タグ入力)
    const oppContacts = dataManager.getMaster('opportunityContact')
        .filter(oc => oc.opportunityId === opp.id)
        .map(oc => oc.contactId);
    customerContactSelectedIds = oppContacts;
    renderCustomerContactTags();

    // CHG-012: 最終アクション日時
    renderLastActionDisplay();

    // BANT
    const bantc = opp.bantc || {};
    document.getElementById('bantcB').value = bantc.b || '';
    document.getElementById('bantcA').value = bantc.a || '';
    document.getElementById('bantcN').value = bantc.n || '';
    document.getElementById('bantcT').value = bantc.t || '';
    document.getElementById('bantcC').value = bantc.c || '';
    document.getElementById('notes').value = opp.notes || '';

    // CHG-011: 失注理由タブのデータ
    if (opp.lostReason) {
        document.getElementById('lostReasonId').value = opp.lostReason || '';
    }
    if (opp.lostReasonDetail) {
        document.getElementById('lostReasonDetail').value = opp.lostReasonDetail || '';
    }
}

// CHG-012: 最終アクション日時の表示
function renderLastActionDisplay() {
    const el = document.getElementById('lastActionDisplay');
    if (!el || !currentOpportunity) return;
    const d = currentOpportunity.lastActionDate;
    const t = currentOpportunity.lastActionTime;
    if (d && t) {
        el.textContent = `${d} ${t}`;
    } else if (d) {
        el.textContent = d;
    } else {
        el.textContent = '-';
    }
}

function toggleDealInfoEdit() {
    isDealInfoEditing = !isDealInfoEditing;
    const btn = document.getElementById('editDealInfoBtn');
    const inputs = document.querySelectorAll('#dealInfoBlock .info-input, #dealInfoBlock .info-select');
    const textareas = document.querySelectorAll('#dealInfoBlock textarea');

    if (isDealInfoEditing) {
        btn.classList.add('editing');
        btn.innerHTML = '<i class="fas fa-save"></i>';
        inputs.forEach(input => input.disabled = false);
        textareas.forEach(ta => ta.disabled = false);
    } else {
        btn.classList.remove('editing');
        btn.innerHTML = '<i class="fas fa-pencil-alt"></i>';
        inputs.forEach(input => input.disabled = true);
        textareas.forEach(ta => ta.disabled = true);
        saveDealInfo();
    }

    // 月別売上タブの活性/非活性を連動
    document.querySelectorAll('.revenue-disabled-btn').forEach(btn => btn.disabled = !isDealInfoEditing);
    // テーブル内inputの制御（レンダリング済みの場合）
    document.querySelectorAll('#revenueTable input').forEach(inp => inp.disabled = !isDealInfoEditing);

    // CHG-014: タグ入力のdisabled状態に応じてタグ再描画（×ボタン表示制御）
    const tagContainer = document.getElementById('proposalTeamContainer');
    if (tagContainer) {
        tagContainer.dataset.disabled = isDealInfoEditing ? 'false' : 'true';
    }
    renderProposalTeamTags(proposalTeamSelectedIds);

    // CHG-015: 取引先担当者タグも再描画
    const ccContainer = document.getElementById('customerContactContainer');
    if (ccContainer) {
        ccContainer.dataset.disabled = isDealInfoEditing ? 'false' : 'true';
    }
    renderCustomerContactTags();

    // CHG-011: 失注クローズ済みなら再度無効化
    if (currentOpportunity && currentOpportunity.isClosed) {
        freezeAllInputs();
    }
}

function saveDealInfo() {
    if (!currentOpportunity) return;
    // CHG-008: 新フィールド
    currentOpportunity.projectOverview = document.getElementById('projectOverview').value;
    currentOpportunity.tier = document.getElementById('tierId').value || null;
    currentOpportunity.dealTypeId = document.getElementById('dealTypeId').value || null;
    currentOpportunity.contractType = document.getElementById('contractType').value || null;
    currentOpportunity.expectedOrderDate = document.getElementById('expectedOrderDate').value || null;
    currentOpportunity.contractStartDate = document.getElementById('contractStartDate').value || null;
    currentOpportunity.contractEndDate = document.getElementById('contractEndDate').value || null;
    currentOpportunity.sourceProjectNo = document.getElementById('sourceProjectNo').value.trim() || null;

    // 提案チーム（タグ入力から取得）
    currentOpportunity.proposalTeam = getProposalTeamSelectedIds();

    // PM
    currentOpportunity.pm = document.getElementById('pmId').value || null;

    // CHG-010: 取引先担当者 → 中間テーブル更新
    saveCustomerContacts();

    // CHG-011: 失注理由
    if (currentOpportunity.lostPhase) {
        currentOpportunity.lostReason = document.getElementById('lostReasonId').value || null;
        currentOpportunity.lostReasonDetail = document.getElementById('lostReasonDetail').value || null;
    }

    // BANT
    currentOpportunity.bantc = {
        b: document.getElementById('bantcB').value,
        a: document.getElementById('bantcA').value,
        n: document.getElementById('bantcN').value,
        t: document.getElementById('bantcT').value,
        c: document.getElementById('bantcC').value
    };
    currentOpportunity.notes = document.getElementById('notes').value;

    dataManager.saveOpportunity(currentOpportunity);

    // 取引先更新
    if (currentOpportunity.accountId) {
        currentAccount = dataManager.getAccount(currentOpportunity.accountId);
    } else {
        currentAccount = null;
    }

    renderTitleBar();
    renderSummary();
    renderPhaseTrack();
    renderCustomerPanel();
    renderEndUserPanel();
    renderCustomerContactCards();
    showToast('商談情報を保存しました', 'success');
}

// CHG-010: 取引先担当者の中間テーブル保存
function saveCustomerContacts() {
    if (!currentOpportunity || !currentOpportunity.id) return;
    const selectedContactIds = [...customerContactSelectedIds];

    // 既存の中間テーブルデータを取得
    const allOppContacts = dataManager.getMaster('opportunityContact');
    // この商談以外のデータを保持
    const otherContacts = allOppContacts.filter(oc => oc.opportunityId !== currentOpportunity.id);
    // 新しいデータを追加
    const newContacts = selectedContactIds.map(contactId => ({
        id: `oc_${Date.now()}_${contactId}`,
        opportunityId: currentOpportunity.id,
        contactId: contactId,
        createdAt: new Date().toISOString()
    }));
    const mergedContacts = [...otherContacts, ...newContacts];
    // localStorageに直接保存（getMaster経由では保存できないため）
    localStorage.setItem('sfa_opportunity_contacts', JSON.stringify(mergedContacts));
}

// ========================================
// 顧客パネル (CHG-010: タブ化)
// ========================================
function renderCustomerPanel() {
    if (currentAccount) {
        document.getElementById('customerName').textContent = currentAccount.name;
        document.getElementById('customerIndustry').textContent = currentAccount.industry || '-';
        document.getElementById('customerRank').textContent = currentAccount.rank || '-';
        document.getElementById('customerContact').textContent = currentAccount.contact || '-';
        document.getElementById('customerPhone').textContent = currentAccount.phone || '-';
        document.getElementById('customerAddress').textContent = currentAccount.address || '-';
        const websiteEl = document.getElementById('customerWebsite');
        if (currentAccount.website) {
            websiteEl.href = currentAccount.website;
            websiteEl.textContent = currentAccount.website;
        } else {
            websiteEl.href = '#';
            websiteEl.textContent = '-';
        }
        renderRelatedOpportunities();
    } else {
        document.getElementById('customerName').textContent = '未選択';
        document.getElementById('customerIndustry').textContent = '-';
        document.getElementById('customerRank').textContent = '-';
        document.getElementById('customerContact').textContent = '-';
        document.getElementById('customerPhone').textContent = '-';
        document.getElementById('customerAddress').textContent = '-';
        document.getElementById('customerWebsite').href = '#';
        document.getElementById('customerWebsite').textContent = '-';
        document.getElementById('relatedOpportunities').innerHTML = '<p class="no-data"><i class="fas fa-inbox"></i><p>取引先を選択してください</p></p>';
    }
}

// CHG-010: エンドユーザーパネル
function renderEndUserPanel() {
    const endUserAcc = currentEndUserAccount || (currentOpportunity && currentOpportunity.endUserId ? dataManager.getAccount(currentOpportunity.endUserId) : null);
    if (endUserAcc) {
        document.getElementById('endUserName').textContent = endUserAcc.name;
        document.getElementById('endUserIndustry').textContent = endUserAcc.industry || '-';
        document.getElementById('endUserRank').textContent = endUserAcc.rank || '-';
        document.getElementById('endUserContact').textContent = endUserAcc.contact || '-';
        document.getElementById('endUserPhone').textContent = endUserAcc.phone || '-';
        document.getElementById('endUserAddress').textContent = endUserAcc.address || '-';
        const websiteEl = document.getElementById('endUserWebsite');
        if (endUserAcc.website) {
            websiteEl.href = endUserAcc.website;
            websiteEl.textContent = endUserAcc.website;
        } else {
            websiteEl.href = '#';
            websiteEl.textContent = '-';
        }
    } else {
        document.getElementById('endUserName').textContent = '未選択';
        document.getElementById('endUserIndustry').textContent = '-';
        document.getElementById('endUserRank').textContent = '-';
        document.getElementById('endUserContact').textContent = '-';
        document.getElementById('endUserPhone').textContent = '-';
        document.getElementById('endUserAddress').textContent = '-';
        document.getElementById('endUserWebsite').href = '#';
        document.getElementById('endUserWebsite').textContent = '-';
    }
}

// CHG-010: 取引先担当者カード表示
function renderCustomerContactCards() {
    const section = document.getElementById('customerContactCardsSection');
    const container = document.getElementById('customerContactCards');
    if (!section || !container) return;

    if (!currentOpportunity || !currentOpportunity.id) {
        section.style.display = 'none';
        return;
    }

    const oppContacts = dataManager.getMaster('opportunityContact')
        .filter(oc => oc.opportunityId === currentOpportunity.id);

    if (oppContacts.length === 0) {
        section.style.display = 'none';
        return;
    }

    section.style.display = '';
    const allContacts = dataManager.getContacts();

    container.innerHTML = oppContacts.map(oc => {
        const contact = allContacts.find(c => c.id === oc.contactId);
        if (!contact) return '';
        return `
            <div style="padding:10px;background:#f5f7fa;border-radius:6px;margin-bottom:8px;border-left:3px solid #1976d2;">
                <div style="font-weight:600;font-size:13px;">${escapeHtml(contact.name)}</div>
                <div style="font-size:11px;color:#666;">${escapeHtml(contact.title || '')}</div>
                ${contact.email ? `<div style="font-size:11px;color:#1976d2;margin-top:2px;"><i class="fas fa-envelope" style="margin-right:4px;"></i>${escapeHtml(contact.email)}</div>` : ''}
                ${contact.phone ? `<div style="font-size:11px;color:#666;margin-top:2px;"><i class="fas fa-phone" style="margin-right:4px;"></i>${escapeHtml(contact.phone)}</div>` : ''}
            </div>
        `;
    }).join('');
}

// CHG-010: サイドバータブ切替
function switchSidebarTab(tabId) {
    document.querySelectorAll('.sidebar-tab').forEach(btn => {
        const isActive = btn.dataset.sidebarTab === tabId;
        btn.style.color = isActive ? '#1976d2' : '#666';
        btn.style.fontWeight = isActive ? '600' : '500';
        btn.style.borderBottomColor = isActive ? '#1976d2' : 'transparent';
        btn.classList.toggle('active', isActive);
    });
    document.querySelectorAll('.sidebar-tab-content').forEach(content => {
        const isActive = content.id === `sidebar-tab-${tabId}`;
        content.style.display = isActive ? '' : 'none';
        content.classList.toggle('active', isActive);
    });
}

function renderRelatedOpportunities() {
    if (!currentAccount) return;
    const opportunities = dataManager.getOpportunities()
        .filter(opp => opp.accountId === currentAccount.id && opp.id !== currentOpportunity.id);
    const container = document.getElementById('relatedOpportunities');

    if (opportunities.length === 0) {
        container.innerHTML = '<p class="no-data"><i class="fas fa-inbox"></i><p>関連商談はありません</p></p>';
        return;
    }

    container.innerHTML = opportunities.slice(0, 5).map(opp => {
        const phase = OPPORTUNITY_PHASES.find(p => p.id === opp.phaseId);
        return `
            <div class="related-item" onclick="window.open('opportunity-detail.html?id=${opp.id}', '_blank')" style="padding:10px;background:#f5f5f5;border-radius:6px;margin-bottom:8px;cursor:pointer;">
                <div style="font-weight:600;">${escapeHtml(opp.name)}</div>
                <div style="font-size:12px;color:#666;">${formatCurrency(opp.amount)} / ${phase ? escapeHtml(phase.name) : '-'}</div>
            </div>
        `;
    }).join('');
}

// ========================================
// 明細情報 (CHG-009: 全面リデザイン)
// ========================================

/**
 * CHG-009 明細データ構造:
 * {
 *   id: string,
 *   lineNo: number,             // 明細No (000010, 000020... 10刻み)
 *   classId: string,            // クラスID（セクターはヘッダーから取得）
 *   memberId: string,           // メンバーID
 *   memberName: string,         // メンバー名
 *   quantity: number,           // 数量
 *   targetPrice: number,        // 目標単価 (read-only, セクター×クラスから自動)
 *   rr: number,                 // RR (0.00~2.00)
 *   monthlyPrice: number,       // 月単価
 *   discount: number,           // 値引き
 *   proposedPrice: number,      // 提案単価 (read-only)
 *   proposedAmount: number,     // 提案金額 (read-only)
 *   calcFlag: boolean,          // RR計算対象フラグ
 *   defaultUtilization: number, // デフォルト稼働率（%）
 *   utilization: {},            // 月別稼働率
 *   startDate: string,
 *   endDate: string
 * }
 */

// CHG-009: 明細No生成（10刻み6桁）
function generateLineNo(index) {
    return String((index + 1) * 10).padStart(6, '0');
}

// CHG-009: セクター×クラスから目標単価を取得
function getTargetPrice(sectorId, classId) {
    if (!sectorId || !classId) return 0;
    const prices = dataManager.getMaster('sectorPrice');
    const found = prices.find(p => p.sectorId === sectorId && p.classId === classId);
    return found ? found.targetPrice : 0;
}

// CHG-009: 提案単価の計算 = (月単価 - 値引き) * 平均稼働率(%)
function calculateProposedPrice(item) {
    const monthlyPrice = item.monthlyPrice || 0;
    const discount = item.discount || 0;
    const avgUtil = calculateAvgUtilization(item) / 100;
    return Math.round((monthlyPrice - discount) * avgUtil);
}

// CHG-009: 提案金額の計算 = 提案単価 * 月数 * 数量
function calculateProposedAmount(item) {
    const proposedPrice = calculateProposedPrice(item);
    const quantity = item.quantity || 1;
    const months = getMonthsBetween(item.startDate, item.endDate);
    const monthCount = months.length > 0 ? months.length : 1;
    return Math.round(proposedPrice * monthCount * quantity);
}

// CHG-009: 提案金額合計
function calculateTotalProposedAmount() {
    if (!currentOpportunity || !currentOpportunity.lineItems) return 0;
    return currentOpportunity.lineItems.reduce((sum, item) => sum + calculateProposedAmount(item), 0);
}

// CHG-009: calcFlag=trueの明細のRR加重平均
function calculateWeightedAvgRR() {
    if (!currentOpportunity || !currentOpportunity.lineItems) return null;
    const calcItems = currentOpportunity.lineItems.filter(item => item.calcFlag !== false);
    if (calcItems.length === 0) return null;

    let totalWeight = 0;
    let weightedSum = 0;
    calcItems.forEach(item => {
        const weight = (item.targetPrice || 0) * (item.quantity || 1);
        weightedSum += (item.rr || 0) * weight;
        totalWeight += weight;
    });

    return totalWeight > 0 ? weightedSum / totalWeight : null;
}

// CHG-009: インライン明細追加
function addInlineLineItem() {
    if (!currentOpportunity) {
        showToast('先に商談を保存してください', 'error');
        return;
    }
    if (!currentOpportunity.lineItems) {
        currentOpportunity.lineItems = [];
    }

    const newIndex = currentOpportunity.lineItems.length;
    const newItem = {
        id: `li_${Date.now()}`,
        lineNo: (newIndex + 1) * 10,
        classId: '',
        memberId: null,
        memberName: null,
        quantity: 1,
        targetPrice: 0,
        rr: 1.00,
        monthlyPrice: 0,
        discount: 0,
        calcFlag: true,
        defaultUtilization: 100,
        utilization: {},
        startDate: currentOpportunity.contractStartDate || null,
        endDate: currentOpportunity.contractEndDate || null
    };

    currentOpportunity.lineItems.push(newItem);
    dataManager.saveOpportunity(currentOpportunity);
    renderLineItems();
    renderUtilizationTable();
    showToast('明細行を追加しました', 'info');
}

function renderLineItems() {
    const lineItems = currentOpportunity ? (currentOpportunity.lineItems || []) : [];
    const container = document.getElementById('lineItemsList');

    // サマリー更新
    document.getElementById('lineItemCount').textContent = lineItems.length;
    const totalProposed = calculateTotalProposedAmount();
    document.getElementById('lineItemTotalAmount').textContent = formatCurrency(totalProposed);

    // ボタン表示切替
    const addBtn = document.getElementById('addLineItemBtn');
    const deleteBtn = document.getElementById('deleteLineItemBtn');
    addBtn.style.display = isLineItemsEditing ? 'inline-flex' : 'none';
    deleteBtn.style.display = isLineItemsEditing ? 'inline-flex' : 'none';

    if (lineItems.length === 0) {
        container.innerHTML = '<tr><td colspan="14" class="no-data"><i class="fas fa-list-alt"></i><p>明細はありません</p></td></tr>';
        return;
    }

    const classes = dataManager.getMaster('class');
    const headerSectorId = currentOpportunity.sectorId || '';

    container.innerHTML = lineItems.map((item, index) => {
        const isSelected = selectedLineItemIds.includes(item.id);
        const utilAvg = calculateAvgUtilization(item);
        const member = MEMBER_MASTER.find(m => m.id === item.memberId);
        const classObj = classes.find(c => c.id === item.classId);
        const targetPrice = getTargetPrice(headerSectorId, item.classId);
        const proposedPrice = calculateProposedPrice(item);
        const proposedAmount = calculateProposedAmount(item);
        const lineNo = generateLineNo(index);

        if (isLineItemsEditing) {
            // CHG-009: SAP方式インライン編集
            return `
                <tr class="${isSelected ? 'selected' : ''}" data-line-id="${item.id}">
                    <td class="col-select"><input type="checkbox" ${isSelected ? 'checked' : ''} onchange="toggleLineItemSelection('${item.id}', this.checked)"></td>
                    <td class="col-lineno">${escapeHtml(lineNo)}</td>
                    <td class="col-class">
                        <select class="line-input" style="width:70px;" onchange="updateLineItemField('${item.id}', 'classId', this.value)">
                            <option value="">-</option>
                            ${classes.map(c => `<option value="${c.id}" ${c.id === item.classId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
                        </select>
                    </td>
                    <td class="col-member">
                        <select class="line-input" style="width:90px;" onchange="updateLineItemField('${item.id}', 'memberId', this.value)">
                            <option value="">未定</option>
                            ${MEMBER_MASTER.map(m => `<option value="${m.id}" ${m.id === item.memberId ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('')}
                        </select>
                    </td>
                    <td class="col-qty"><input type="text" inputmode="numeric" class="line-input num-fmt" value="${formatNumberWithCommas(item.quantity || 1)}" style="width:45px;" onchange="updateLineItemField('${item.id}', 'quantity', this.value)"></td>
                    <td class="col-target-price" style="text-align:right;font-family:monospace;">${formatNumberWithCommas(targetPrice)}</td>
                    <td class="col-rr"><input type="number" class="line-input" value="${(item.rr || 0).toFixed(2)}" step="0.01" min="0" max="2" style="width:55px;" onchange="updateRR('${item.id}', this.value)"></td>
                    <td class="col-price"><input type="text" inputmode="numeric" class="line-input num-fmt" value="${formatNumberWithCommas(item.monthlyPrice || 0)}" style="width:80px;" onchange="updateMonthlyPrice('${item.id}', this.value)"></td>
                    <td class="col-discount"><input type="text" inputmode="numeric" class="line-input num-fmt" value="${formatNumberWithCommas(item.discount || 0)}" style="width:65px;" onchange="updateLineItemField('${item.id}', 'discount', this.value)"></td>
                    <td class="col-proposed-price" style="text-align:right;font-family:monospace;">${formatNumberWithCommas(proposedPrice)}</td>
                    <td class="col-util">${utilAvg}%</td>
                    <td class="col-proposed-amount" style="text-align:right;font-family:monospace;font-weight:bold;">${formatNumberWithCommas(proposedAmount)}</td>
                    <td class="col-start"><input type="date" class="line-input" value="${item.startDate || ''}" style="width:110px;" onchange="updateLineItemField('${item.id}', 'startDate', this.value)"></td>
                    <td class="col-end"><input type="date" class="line-input" value="${item.endDate || ''}" style="width:110px;" onchange="updateLineItemField('${item.id}', 'endDate', this.value)"></td>
                </tr>
            `;
        } else {
            return `
                <tr class="${isSelected ? 'selected' : ''}" data-line-id="${item.id}">
                    <td class="col-select"></td>
                    <td class="col-lineno">${escapeHtml(lineNo)}</td>
                    <td class="col-class">${classObj ? escapeHtml(classObj.name) : '-'}</td>
                    <td class="col-member">${escapeHtml(member ? member.name : (item.memberName || '-'))}</td>
                    <td class="col-qty">${formatNumberWithCommas(item.quantity || 1)}</td>
                    <td class="col-target-price" style="text-align:right;font-family:monospace;">${formatNumberWithCommas(targetPrice)}</td>
                    <td class="col-rr">${(item.rr || 0).toFixed(2)}</td>
                    <td class="col-price" style="text-align:right;font-family:monospace;">${formatNumberWithCommas(item.monthlyPrice || 0)}</td>
                    <td class="col-discount" style="text-align:right;font-family:monospace;">${formatNumberWithCommas(item.discount || 0)}</td>
                    <td class="col-proposed-price" style="text-align:right;font-family:monospace;">${formatNumberWithCommas(proposedPrice)}</td>
                    <td class="col-util">${utilAvg}%</td>
                    <td class="col-proposed-amount" style="text-align:right;font-family:monospace;font-weight:bold;">${formatNumberWithCommas(proposedAmount)}</td>
                    <td class="col-start">${item.startDate ? formatDate(item.startDate) : '-'}</td>
                    <td class="col-end">${item.endDate ? formatDate(item.endDate) : '-'}</td>
                </tr>
            `;
        }
    }).join('');

    // サマリーバーも更新
    renderSummary();
}

// CHG-009: RR変更 → 月単価 = 目標単価 * RR
function updateRR(id, value) {
    if (!currentOpportunity || !currentOpportunity.lineItems) return;
    const item = currentOpportunity.lineItems.find(i => i.id === id);
    if (!item) return;

    const rr = parseFloat(value);
    if (isNaN(rr) || rr < 0 || rr > 2) return;

    item.rr = rr;
    const targetPrice = getTargetPrice(currentOpportunity.sectorId, item.classId);
    item.monthlyPrice = Math.round(targetPrice * rr);
    renderLineItems();
}

// CHG-009: 月単価変更 → RR = 月単価 / 目標単価
function updateMonthlyPrice(id, value) {
    if (!currentOpportunity || !currentOpportunity.lineItems) return;
    const item = currentOpportunity.lineItems.find(i => i.id === id);
    if (!item) return;

    const monthlyPrice = parseFormattedNumber(value);
    item.monthlyPrice = monthlyPrice;

    const targetPrice = getTargetPrice(currentOpportunity.sectorId, item.classId);
    if (targetPrice > 0) {
        item.rr = Math.round((monthlyPrice / targetPrice) * 100) / 100;
    }
    renderLineItems();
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
    renderRevenueTable();
}

function saveAllLineItems() {
    if (!currentOpportunity) return;
    // 金額合計を更新（提案金額合計を受注金額に反映）
    const lineItems = currentOpportunity.lineItems || [];
    const totalProposed = lineItems.reduce((sum, item) => sum + calculateProposedAmount(item), 0);
    currentOpportunity.amount = totalProposed;
    dataManager.saveOpportunity(currentOpportunity);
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
    const lineItems = currentOpportunity ? (currentOpportunity.lineItems || []) : [];
    if (checkbox.checked) {
        selectedLineItemIds = lineItems.map(item => item.id);
    } else {
        selectedLineItemIds = [];
    }
    renderLineItems();
}

function updateLineItemField(id, field, value) {
    if (!currentOpportunity || !currentOpportunity.lineItems) return;
    const item = currentOpportunity.lineItems.find(i => i.id === id);
    if (item) {
        if (field === 'quantity' || field === 'monthlyPrice' || field === 'discount') {
            item[field] = parseFormattedNumber(value);
        } else {
            item[field] = value;
        }

        // CHG-009: クラス変更時 → 目標単価を更新、月単価を再計算（セクターはヘッダーから取得）
        if (field === 'classId') {
            const targetPrice = getTargetPrice(currentOpportunity.sectorId, item.classId);
            item.targetPrice = targetPrice;
            if (targetPrice > 0 && item.rr) {
                item.monthlyPrice = Math.round(targetPrice * item.rr);
            }
        }

        // メンバー名を更新
        if (field === 'memberId') {
            const member = MEMBER_MASTER.find(m => m.id === value);
            item.memberName = member ? member.name : null;
        }

        renderLineItems();
    }
}

function deleteSelectedLineItems() {
    if (selectedLineItemIds.length === 0) {
        showToast('削除する明細を選択してください', 'error');
        return;
    }
    if (!confirm(`${selectedLineItemIds.length}件の明細を削除しますか？`)) return;

    currentOpportunity.lineItems = currentOpportunity.lineItems.filter(
        item => !selectedLineItemIds.includes(item.id)
    );
    selectedLineItemIds = [];
    dataManager.saveOpportunity(currentOpportunity);
    renderLineItems();
    renderUtilizationTable();
    renderRevenueTable();
    showToast('明細を削除しました', 'success');
}

// ========================================
// 商談情報タブ
// ========================================
function switchDealInfoTab(tabId) {
    document.querySelectorAll('.deal-info-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    document.querySelectorAll('.deal-info-tab-content').forEach(content => {
        content.classList.toggle('active', content.id === `deal-info-tab-${tabId}`);
    });
    if (tabId === 'revenue') {
        renderRevenueTable();
    }
}

// ========================================
// 稼働率タブ (CHG-009: 100%ボタン + 提案金額)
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
    }
}

function renderUtilizationTable() {
    const headerEl = document.getElementById('utilizationHeader');
    const bodyEl = document.getElementById('utilizationBody');
    const lineItems = currentOpportunity ? (currentOpportunity.lineItems || []) : [];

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
        displayMonths.push({ key: monthKey, label: label, shortLabel: `${d.getMonth() + 1}月` });
    }

    // CHG-009: ヘッダー生成（100%ボタン付き）
    let headerHtml = '<tr><th class="sticky-col">メンバー / アイテム</th>';
    displayMonths.forEach(m => {
        if (isLineItemsEditing) {
            headerHtml += `<th>${m.shortLabel}<br><button class="btn btn-xs" style="font-size:9px;padding:2px 4px;margin-top:2px;" onclick="setSelectedMonthUtil100('${m.key}')">100%</button></th>`;
        } else {
            headerHtml += `<th>${m.shortLabel}</th>`;
        }
    });
    headerHtml += '<th>平均</th><th>提案金額</th></tr>';
    headerEl.innerHTML = headerHtml;

    // ボディ生成
    let bodyHtml = '';
    lineItems.forEach(item => {
        const member = MEMBER_MASTER.find(m => m.id === item.memberId);
        const memberName = member ? member.name : (item.memberName || '-');
        const lineNo = generateLineNo(currentOpportunity.lineItems.indexOf(item));

        // 明細の期間内の月リスト
        const itemMonths = getMonthsBetween(item.startDate, item.endDate);

        bodyHtml += `<tr>`;
        bodyHtml += `<td class="sticky-col"><input type="checkbox" class="util-line-check" data-line-id="${item.id}" style="margin-right:6px;">${escapeHtml(lineNo)} ${escapeHtml(memberName)}</td>`;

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
                bodyHtml += `<td><input type="number" class="utilization-input" value="${util}" min="0" max="100"
                    onchange="updateUtilization('${item.id}', '${m.key}', this.value)"></td>`;
            } else if (isInPeriod) {
                bodyHtml += `<td>${util}%</td>`;
            } else {
                bodyHtml += `<td style="color:#ccc;background:#f5f5f5;">-</td>`;
            }
        });

        const avgUtil = validMonthCount > 0 ? Math.round(totalUtil / validMonthCount) : 0;
        const proposedAmount = calculateProposedAmount(item);
        bodyHtml += `<td><strong>${avgUtil}%</strong></td>`;
        bodyHtml += `<td style="text-align:right;font-family:monospace;"><strong>${formatNumberWithCommas(proposedAmount)}</strong></td>`;
        bodyHtml += '</tr>';
    });

    bodyEl.innerHTML = bodyHtml;
}

// CHG-009: チェックされた行の該当月稼働率を100%に一括設定
function setSelectedMonthUtil100(monthKey) {
    if (!currentOpportunity || !currentOpportunity.lineItems) return;
    const checkboxes = document.querySelectorAll('.util-line-check:checked');
    if (checkboxes.length === 0) {
        showToast('対象の明細行にチェックを入れてください', 'error');
        return;
    }
    checkboxes.forEach(cb => {
        const lineId = cb.dataset.lineId;
        const item = currentOpportunity.lineItems.find(i => i.id === lineId);
        if (item) {
            if (!item.utilization) item.utilization = {};
            item.utilization[monthKey] = 100;
        }
    });
    renderUtilizationTable();
    renderLineItems();
    showToast(`${checkboxes.length}件の稼働率を100%に設定しました`, 'success');
}

// 稼働率を更新
function updateUtilization(itemId, monthKey, value) {
    if (!currentOpportunity || !currentOpportunity.lineItems) return;

    const item = currentOpportunity.lineItems.find(i => i.id === itemId);
    if (item) {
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
// 商談保存
// ========================================
function saveOpportunity() {
    // ヘッダーの入力値をフォームに同期
    const headerName = document.getElementById('opportunityName').value.trim();
    const summaryAccountVal = document.getElementById('summaryAccount').value;
    const summaryOwnerVal = document.getElementById('summaryOwner').value;
    const summaryEndUserVal = document.getElementById('summaryEndUser').value;

    const name = headerName || '新規商談';
    if (!name || name === '') {
        showToast('商談名を入力してください', 'error');
        return;
    }

    const isNew = !currentOpportunity;

    if (isNew) {
        currentOpportunity = {
            id: null,
            createdAt: new Date().toISOString()
        };
    }

    currentOpportunity.name = name;
    currentOpportunity.accountId = summaryAccountVal || null;
    currentOpportunity.endUserId = summaryEndUserVal || null; // CHG-010
    currentOpportunity.ownerId = summaryOwnerVal || null;
    currentOpportunity.sectorId = document.getElementById('summarySector')?.value || null;

    // CHG-008: 新フィールド
    currentOpportunity.projectOverview = document.getElementById('projectOverview')?.value || null;
    currentOpportunity.tier = document.getElementById('tierId')?.value || null;
    currentOpportunity.dealTypeId = document.getElementById('dealTypeId')?.value || null;
    currentOpportunity.contractType = document.getElementById('contractType')?.value || null;
    currentOpportunity.contractStartDate = document.getElementById('contractStartDate')?.value || null;
    currentOpportunity.contractEndDate = document.getElementById('contractEndDate')?.value || null;
    currentOpportunity.expectedOrderDate = document.getElementById('expectedOrderDate')?.value || null;
    currentOpportunity.sourceProjectNo = document.getElementById('sourceProjectNo')?.value?.trim() || null;

    // 提案チーム・PM（タグ入力から取得）
    currentOpportunity.proposalTeam = getProposalTeamSelectedIds();
    currentOpportunity.pm = document.getElementById('pmId')?.value || null;

    // BANTC
    currentOpportunity.bantc = {
        b: document.getElementById('bantcB').value,
        a: document.getElementById('bantcA').value,
        n: document.getElementById('bantcN').value,
        t: document.getElementById('bantcT').value,
        c: document.getElementById('bantcC').value
    };
    currentOpportunity.notes = document.getElementById('notes').value;

    // 提案金額合計を受注金額に反映
    if (currentOpportunity.lineItems && currentOpportunity.lineItems.length > 0) {
        currentOpportunity.amount = calculateTotalProposedAmount();
    }

    const saved = dataManager.saveOpportunity(currentOpportunity);
    currentOpportunity = saved;

    if (currentOpportunity.accountId) {
        currentAccount = dataManager.getAccount(currentOpportunity.accountId);
    }
    if (currentOpportunity.endUserId) {
        currentEndUserAccount = dataManager.getAccount(currentOpportunity.endUserId);
    }

    // CHG-010: 取引先担当者保存
    saveCustomerContacts();

    if (isNew) {
        history.replaceState(null, '', `opportunity-detail.html?id=${saved.id}`);
        selectedPhaseId = currentOpportunity.phaseId || 1;
        populateCustomerContactSelect(currentOpportunity.accountId);
    }

    renderTitleBar();
    renderSummary();
    renderPhaseTrack();
    renderCustomerPanel();
    renderEndUserPanel();
    renderCustomerContactCards();
    if (selectedPhaseId) selectPhase(selectedPhaseId);

    showToast('商談を保存しました', 'success');
}

// ========================================
// フェーズ設定モーダル (CHG-011: 失注選択肢)
// ========================================
function openPhaseSettingsModal() {
    if (!currentOpportunity) return;

    // 失注モードの場合はモーダルを開かない
    if (currentOpportunity.lostPhase) {
        showToast('失注モードではフェーズ設定を変更できません', 'info');
        return;
    }

    document.getElementById('settingsPhaseId').value = currentOpportunity.phaseId || 1;
    document.getElementById('settingsProbability').value = currentOpportunity.probability || 0;
    openModal('phaseSettingsModal');
}

function savePhaseSettings(event) {
    event.preventDefault();
    if (!currentOpportunity) return;

    const formData = new FormData(event.target);
    const selectedPhaseValue = formData.get('phaseId');

    // CHG-011: 失注選択（98）
    if (selectedPhaseValue === '98') {
        closeModal('phaseSettingsModal');
        if (confirm('この商談を失注にしますか？失注フローに遷移します。')) {
            currentOpportunity.lostPhase = 'lost_reason';
            currentOpportunity.probability = 0;
            dataManager.saveOpportunity(currentOpportunity);
            renderPhaseTrack();
            renderSummary();
            updateLostModeUI();
            showToast('失注モードに遷移しました。失注理由を入力してください。', 'info');
        }
        return;
    }

    currentOpportunity.phaseId = parseInt(selectedPhaseValue);
    currentOpportunity.probability = parseInt(formData.get('probability')) || 0;

    dataManager.saveOpportunity(currentOpportunity);
    closeModal('phaseSettingsModal');

    selectedPhaseId = currentOpportunity.phaseId;
    renderPhaseTrack();
    renderSummary();
    renderDealInfo();
    selectPhase(selectedPhaseId);
    showToast('フェーズを更新しました', 'success');
}

// CHG-011: 失注モードUI更新
function updateLostModeUI() {
    if (!currentOpportunity) return;
    const isLostMode = !!currentOpportunity.lostPhase;

    // 失注理由タブの表示/非表示
    const tabs = document.getElementById('dealInfoTabs');
    // 既存の失注タブボタンを削除（再生成のため）
    const existingLostTab = tabs.querySelector('[data-tab="lost-reason"]');
    if (existingLostTab) existingLostTab.remove();

    if (isLostMode) {
        // 失注理由タブを追加
        const lostTabBtn = document.createElement('button');
        lostTabBtn.className = 'deal-info-tab';
        lostTabBtn.dataset.tab = 'lost-reason';
        lostTabBtn.textContent = '失注理由';
        lostTabBtn.onclick = () => switchDealInfoTab('lost-reason');
        lostTabBtn.style.color = '#d32f2f';
        tabs.appendChild(lostTabBtn);
    }

    // 失注クローズ済みなら全フィールド無効化
    if (currentOpportunity.isClosed) {
        freezeAllInputs();
    }
}

// ========================================
// アクションログモーダル (CHG-012: 最終アクション日時更新)
// ========================================
function openActionLogModal() {
    const now = new Date();
    const localDatetime = now.toISOString().slice(0, 16);
    document.getElementById('actionDate').value = localDatetime;
    document.getElementById('actionLogForm').reset();
    document.getElementById('actionDate').value = localDatetime;
    openModal('actionLogModal');
}

function saveActionLog(event) {
    event.preventDefault();
    if (!currentOpportunity) {
        showToast('先に商談を保存してください', 'error');
        return;
    }

    const form = event.target;
    const formData = new FormData(form);

    const log = {
        opportunityId: currentOpportunity.id,
        phaseId: selectedPhaseId,
        type: formData.get('type'),
        content: formData.get('content'),
        actionDate: formData.get('actionDate')
    };

    dataManager.saveActionLog(log);

    // CHG-012: 最終アクション日時を自動更新
    const actionDateStr = formData.get('actionDate');
    if (actionDateStr) {
        const actionDateObj = new Date(actionDateStr);
        currentOpportunity.lastActionDate = `${actionDateObj.getFullYear()}-${String(actionDateObj.getMonth() + 1).padStart(2, '0')}-${String(actionDateObj.getDate()).padStart(2, '0')}`;
        currentOpportunity.lastActionTime = `${String(actionDateObj.getHours()).padStart(2, '0')}:${String(actionDateObj.getMinutes()).padStart(2, '0')}`;
        dataManager.saveOpportunity(currentOpportunity);
        renderLastActionDisplay();
    }

    closeModal('actionLogModal');
    form.reset();
    renderActionLogs(selectedPhaseId);
    showToast('アクションログを追加しました', 'success');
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
// 取引先サイドバー折りたたみ
// ========================================
function toggleAccountSidebar() {
    const sidebar = document.getElementById('accountSidebar');
    const btn = document.getElementById('sidebarToggleBtn');
    if (!sidebar) return;
    sidebar.classList.toggle('collapsed');
    if (sidebar.classList.contains('collapsed')) {
        btn.classList.add('sidebar-closed');
    } else {
        btn.classList.remove('sidebar-closed');
    }
}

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
    return '\u00a5' + Number(amount).toLocaleString('ja-JP');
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

// ========================================
// 月別売上テーブル
// ========================================
function initRevenueMonthSelect() {
    const select = document.getElementById('revenueStartMonth');
    if (!select) return;
    const now = new Date();
    select.innerHTML = '';
    for (let i = -3; i <= 6; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
        const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = `${d.getFullYear()}年${d.getMonth() + 1}月`;
        const selected = i === 0 ? 'selected' : '';
        select.innerHTML += `<option value="${value}" ${selected}>${label}</option>`;
    }
}

function renderRevenueTable() {
    if (!currentOpportunity) return;

    // サマリー情報を更新
    const orderAmountEl = document.getElementById('revenueOrderAmount');
    const contractStartEl = document.getElementById('revenueContractStart');
    const contractEndEl = document.getElementById('revenueContractEnd');
    if (orderAmountEl) orderAmountEl.textContent = formatCurrency(currentOpportunity.amount || 0);
    if (contractStartEl) contractStartEl.textContent = currentOpportunity.contractStartDate ? formatDate(currentOpportunity.contractStartDate) : '-';
    if (contractEndEl) contractEndEl.textContent = currentOpportunity.contractEndDate ? formatDate(currentOpportunity.contractEndDate) : '-';

    const startMonth = document.getElementById('revenueStartMonth')?.value;
    const monthCount = parseInt(document.getElementById('revenueMonthCount')?.value || '6');
    if (!startMonth) return;

    const startDate = new Date(startMonth + '-01');
    const months = [];
    for (let i = 0; i < monthCount; i++) {
        const d = new Date(startDate.getFullYear(), startDate.getMonth() + i, 1);
        months.push({
            key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
            label: `${d.getMonth() + 1}月`,
            yearLabel: `${d.getFullYear()}`
        });
    }

    // ヘッダー生成（左側に合計列）
    const headerEl = document.getElementById('revenueHeader');
    let headerHtml = '<tr><th class="sticky-col">項目</th><th class="revenue-total-col">合計</th>';
    months.forEach(m => {
        headerHtml += `<th>${m.yearLabel}<br>${m.label}</th>`;
    });
    headerHtml += '</tr>';
    headerEl.innerHTML = headerHtml;

    // ボディ生成（編集モード連動）
    const bodyEl = document.getElementById('revenueBody');
    const monthlyRevenue = currentOpportunity.monthlyRevenue || {};
    const isDisabled = !isDealInfoEditing ? 'disabled' : '';

    let total = 0;
    months.forEach(m => { total += (monthlyRevenue[m.key] || 0); });

    let bodyHtml = `<tr><td class="sticky-col"><strong>売上金額</strong></td>`;
    bodyHtml += `<td class="revenue-total-col" id="revenueTotalCell" style="text-align:right;font-weight:bold;font-family:monospace;">\u00a5${Number(total).toLocaleString('ja-JP')}</td>`;
    months.forEach(m => {
        const val = monthlyRevenue[m.key] || 0;
        bodyHtml += `<td><input type="text" inputmode="numeric" class="utilization-input num-fmt" style="width:90px;" value="${formatNumberWithCommas(val)}" onchange="updateRevenueMonth('${m.key}', this.value)" ${isDisabled}></td>`;
    });
    bodyHtml += '</tr>';
    bodyEl.innerHTML = bodyHtml;
}

function updateRevenueMonth(monthKey, value) {
    if (!currentOpportunity) return;
    if (!currentOpportunity.monthlyRevenue) {
        currentOpportunity.monthlyRevenue = {};
    }
    currentOpportunity.monthlyRevenue[monthKey] = parseFormattedNumber(value);
    dataManager.saveOpportunity(currentOpportunity);
    updateRevenueTotalDisplay();
}

function updateRevenueTotalDisplay() {
    if (!currentOpportunity) return;
    const monthlyRevenue = currentOpportunity.monthlyRevenue || {};
    const total = Object.values(monthlyRevenue).reduce((sum, v) => sum + (v || 0), 0);
    const formatted = '\u00a5' + Number(total).toLocaleString('ja-JP');

    // 左側の合計セルを更新
    const totalCell = document.getElementById('revenueTotalCell');
    if (totalCell) totalCell.textContent = formatted;
}

// 受注金額を契約期間に均等分配
function distributeRevenueByContract() {
    if (!currentOpportunity) return;
    const amount = currentOpportunity.amount || 0;
    const startDate = currentOpportunity.contractStartDate;
    const endDate = currentOpportunity.contractEndDate;

    if (!startDate || !endDate) {
        showToast('契約開始日・終了日を設定してください', 'warning');
        return;
    }
    if (amount <= 0) {
        showToast('受注金額が0円です', 'warning');
        return;
    }

    const months = getMonthsBetween(startDate, endDate);
    if (months.length === 0) {
        showToast('契約期間が不正です', 'warning');
        return;
    }

    const perMonth = Math.floor(amount / months.length);
    const remainder = amount - (perMonth * months.length);

    currentOpportunity.monthlyRevenue = {};
    months.forEach((monthKey, idx) => {
        currentOpportunity.monthlyRevenue[monthKey] = perMonth + (idx === months.length - 1 ? remainder : 0);
    });

    dataManager.saveOpportunity(currentOpportunity);
    renderRevenueTable();
    showToast(`受注金額 \u00a5${Number(amount).toLocaleString('ja-JP')} を ${months.length}ヶ月に均等分配しました`, 'success');
}

function applyRevenueTotalToAmount() {
    if (!currentOpportunity) return;
    const monthlyRevenue = currentOpportunity.monthlyRevenue || {};
    const total = Object.values(monthlyRevenue).reduce((sum, v) => sum + (v || 0), 0);
    const currentAmount = currentOpportunity.amount || 0;

    if (total === currentAmount) {
        showToast('受注金額と月別売上合計は既に一致しています', 'info');
        return;
    }

    const confirmed = confirm(
        `受注金額を変更します。\n\n` +
        `現在の受注金額: \u00a5${Number(currentAmount).toLocaleString('ja-JP')}\n` +
        `月別売上合計:   \u00a5${Number(total).toLocaleString('ja-JP')}\n\n` +
        `受注金額を \u00a5${Number(total).toLocaleString('ja-JP')} に更新しますか？`
    );

    if (!confirmed) return;

    currentOpportunity.amount = total;
    dataManager.saveOpportunity(currentOpportunity);
    renderSummary();
    renderRevenueTable();
    showToast(`受注金額を \u00a5${Number(total).toLocaleString('ja-JP')} に更新しました`, 'success');
}

function pullLineItemMonthlyToRevenue() {
    if (!currentOpportunity) return;
    const lineItems = currentOpportunity.lineItems || [];

    if (lineItems.length === 0) {
        showToast('明細がありません', 'warning');
        return;
    }

    const monthlyTotals = {};
    lineItems.forEach(item => {
        const months = getMonthsBetween(item.startDate, item.endDate);
        const monthlyPrice = item.monthlyPrice || 0;
        const discount = item.discount || 0;
        const quantity = item.quantity || 1;

        months.forEach(monthKey => {
            const utilRate = getUtilizationForMonth(item, monthKey) / 100;
            const amount = Math.round((monthlyPrice - discount) * utilRate * quantity);
            monthlyTotals[monthKey] = (monthlyTotals[monthKey] || 0) + amount;
        });
    });

    if (Object.keys(monthlyTotals).length === 0) {
        showToast('明細に期間が設定されていません', 'warning');
        return;
    }

    currentOpportunity.monthlyRevenue = monthlyTotals;
    dataManager.saveOpportunity(currentOpportunity);
    renderRevenueTable();

    const total = Object.values(monthlyTotals).reduce((sum, v) => sum + v, 0);
    showToast(`明細の月別金額合計を売上に反映しました（合計: \u00a5${Number(total).toLocaleString('ja-JP')}）`, 'success');
}

// ========================================
// CHG-014: 提案チーム タグ入力コンポーネント
// ========================================
let proposalTeamSelectedIds = [];

function initProposalTeamTagInput() {
    const searchInput = document.getElementById('proposalTeamSearch');
    const dropdown = document.getElementById('proposalTeamDropdown');
    if (!searchInput || !dropdown) return;

    searchInput.addEventListener('input', function() {
        const query = this.value.trim().toLowerCase();
        if (query.length === 0) {
            dropdown.style.display = 'none';
            return;
        }
        const candidates = MEMBER_MASTER.filter(m =>
            !proposalTeamSelectedIds.includes(m.id) &&
            (m.name.toLowerCase().includes(query) || (m.department && m.department.toLowerCase().includes(query)))
        );
        if (candidates.length === 0) {
            dropdown.style.display = 'none';
            return;
        }
        dropdown.innerHTML = candidates.map(m =>
            `<div class="tag-dropdown-item" data-id="${m.id}"><span class="tag-dropdown-name">${escapeHtml(m.name)}</span><span class="tag-dropdown-dept">${escapeHtml(m.department || '')}</span></div>`
        ).join('');
        dropdown.style.display = 'block';

        dropdown.querySelectorAll('.tag-dropdown-item').forEach(item => {
            item.addEventListener('click', function() {
                const memberId = this.dataset.id;
                addProposalTeamTag(memberId);
                searchInput.value = '';
                dropdown.style.display = 'none';
                searchInput.focus();
            });
        });
    });

    searchInput.addEventListener('blur', function() {
        setTimeout(() => { dropdown.style.display = 'none'; }, 200);
    });

    searchInput.addEventListener('keydown', function(e) {
        const items = dropdown.querySelectorAll('.tag-dropdown-item');
        const activeItem = dropdown.querySelector('.tag-dropdown-item.active');

        if (e.key === 'ArrowDown' && dropdown.style.display !== 'none' && items.length > 0) {
            e.preventDefault();
            if (!activeItem) {
                items[0].classList.add('active');
            } else {
                activeItem.classList.remove('active');
                const next = activeItem.nextElementSibling || items[0];
                next.classList.add('active');
            }
        } else if (e.key === 'ArrowUp' && dropdown.style.display !== 'none' && items.length > 0) {
            e.preventDefault();
            if (!activeItem) {
                items[items.length - 1].classList.add('active');
            } else {
                activeItem.classList.remove('active');
                const prev = activeItem.previousElementSibling || items[items.length - 1];
                prev.classList.add('active');
            }
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (activeItem) {
                const memberId = activeItem.dataset.id;
                addProposalTeamTag(memberId);
                searchInput.value = '';
                dropdown.style.display = 'none';
            }
        } else if (e.key === 'Backspace' && this.value === '' && proposalTeamSelectedIds.length > 0) {
            removeProposalTeamTag(proposalTeamSelectedIds[proposalTeamSelectedIds.length - 1]);
        }
    });
}

function addProposalTeamTag(memberId) {
    if (proposalTeamSelectedIds.includes(memberId)) return;
    proposalTeamSelectedIds.push(memberId);
    renderProposalTeamTags(proposalTeamSelectedIds);
}

function removeProposalTeamTag(memberId) {
    proposalTeamSelectedIds = proposalTeamSelectedIds.filter(id => id !== memberId);
    renderProposalTeamTags(proposalTeamSelectedIds);
}

function renderProposalTeamTags(ids) {
    proposalTeamSelectedIds = ids || [];
    const tagsContainer = document.getElementById('proposalTeamTags');
    if (!tagsContainer) return;
    const isDisabled = document.getElementById('proposalTeamSearch')?.disabled;
    tagsContainer.innerHTML = proposalTeamSelectedIds.map(id => {
        const member = MEMBER_MASTER.find(m => m.id === id);
        const name = member ? member.name : id;
        const dept = member ? member.department : '';
        const removeBtn = isDisabled ? '' : `<span class="tag-remove" onclick="removeProposalTeamTag('${id}')">&times;</span>`;
        return `<span class="tag-chip"><span class="tag-chip-name">${escapeHtml(name)}</span>${removeBtn}</span>`;
    }).join('');
}

function getProposalTeamSelectedIds() {
    return [...proposalTeamSelectedIds];
}

// ========================================
// CHG-015: 取引先担当者 タグ入力コンポーネント
// ========================================
function initCustomerContactTagInput() {
    const searchInput = document.getElementById('customerContactSearch');
    const dropdown = document.getElementById('customerContactDropdown');
    if (!searchInput || !dropdown) return;

    searchInput.addEventListener('input', function() {
        const query = this.value.trim().toLowerCase();
        if (query.length === 0) {
            dropdown.style.display = 'none';
            return;
        }
        const candidates = customerContactMaster.filter(c =>
            !customerContactSelectedIds.includes(c.id) &&
            (c.name.toLowerCase().includes(query) || (c.title && c.title.toLowerCase().includes(query)))
        );
        if (candidates.length === 0) {
            dropdown.style.display = 'none';
            return;
        }
        dropdown.innerHTML = candidates.map(c =>
            `<div class="tag-dropdown-item" data-id="${c.id}"><span class="tag-dropdown-name">${escapeHtml(c.name)}</span><span class="tag-dropdown-dept">${escapeHtml(c.title || '')}</span></div>`
        ).join('');
        dropdown.style.display = 'block';

        dropdown.querySelectorAll('.tag-dropdown-item').forEach(item => {
            item.addEventListener('click', function() {
                const contactId = this.dataset.id;
                if (!customerContactSelectedIds.includes(contactId)) {
                    customerContactSelectedIds.push(contactId);
                    renderCustomerContactTags();
                }
                searchInput.value = '';
                dropdown.style.display = 'none';
                searchInput.focus();
            });
        });
    });

    searchInput.addEventListener('blur', function() {
        setTimeout(() => { dropdown.style.display = 'none'; }, 200);
    });

    searchInput.addEventListener('keydown', function(e) {
        const items = dropdown.querySelectorAll('.tag-dropdown-item');
        const activeItem = dropdown.querySelector('.tag-dropdown-item.active');

        if (e.key === 'ArrowDown' && dropdown.style.display !== 'none' && items.length > 0) {
            e.preventDefault();
            if (!activeItem) {
                items[0].classList.add('active');
            } else {
                activeItem.classList.remove('active');
                const next = activeItem.nextElementSibling || items[0];
                next.classList.add('active');
            }
        } else if (e.key === 'ArrowUp' && dropdown.style.display !== 'none' && items.length > 0) {
            e.preventDefault();
            if (!activeItem) {
                items[items.length - 1].classList.add('active');
            } else {
                activeItem.classList.remove('active');
                const prev = activeItem.previousElementSibling || items[items.length - 1];
                prev.classList.add('active');
            }
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (activeItem) {
                const contactId = activeItem.dataset.id;
                if (!customerContactSelectedIds.includes(contactId)) {
                    customerContactSelectedIds.push(contactId);
                    renderCustomerContactTags();
                }
                searchInput.value = '';
                dropdown.style.display = 'none';
            }
        } else if (e.key === 'Backspace' && this.value === '' && customerContactSelectedIds.length > 0) {
            customerContactSelectedIds.pop();
            renderCustomerContactTags();
        }
    });
}

function renderCustomerContactTags() {
    const tagsContainer = document.getElementById('customerContactTags');
    if (!tagsContainer) return;
    const isDisabled = document.getElementById('customerContactSearch')?.disabled;
    tagsContainer.innerHTML = customerContactSelectedIds.map(id => {
        const contact = customerContactMaster.find(c => c.id === id);
        const name = contact ? contact.name : id;
        const removeBtn = isDisabled ? '' : `<span class="tag-remove" onclick="removeCustomerContactTag('${id}')">&times;</span>`;
        return `<span class="tag-chip"><span class="tag-chip-name">${escapeHtml(name)}</span>${removeBtn}</span>`;
    }).join('');
}

function removeCustomerContactTag(contactId) {
    customerContactSelectedIds = customerContactSelectedIds.filter(id => id !== contactId);
    renderCustomerContactTags();
}

// ========================================
// 新規登録モード: フェーズ選択フロー
// ========================================
function onNewModeNext() {
    const name = document.getElementById('opportunityName').value.trim();
    const accountId = document.getElementById('summaryAccount').value;

    if (!name || name === '新規商談') {
        showToast('商談名を入力してください', 'warning');
        document.getElementById('opportunityName').focus();
        return;
    }
    if (!accountId) {
        showToast('取引先を選択してください', 'warning');
        return;
    }

    // フェーズ選択リストを生成
    const listEl = document.getElementById('phaseSelectList');
    // PHASE_OPTIONS はloadPhaseOptions()で読み込まれたフェーズ一覧を使用
    const phases = [];
    const phaseSelect = document.getElementById('settingsPhaseId');
    if (phaseSelect) {
        Array.from(phaseSelect.options).forEach(opt => {
            if (opt.value && opt.value !== '98') { // 失注は除外
                phases.push({ id: parseInt(opt.value), name: opt.textContent });
            }
        });
    }

    listEl.innerHTML = phases.map(p =>
        `<div class="phase-select-item" onclick="onNewModePhaseSelected(${p.id})">
            <span class="phase-num">${p.id}</span>
            <span class="phase-label">${escapeHtml(p.name)}</span>
        </div>`
    ).join('');

    openModal('newPhaseSelectModal');
}

function onNewModePhaseSelected(phaseId) {
    closeModal('newPhaseSelectModal');

    // currentOpportunityの初期化
    currentOpportunity = {
        id: null,
        name: document.getElementById('opportunityName').value.trim(),
        accountId: document.getElementById('summaryAccount').value,
        endUserId: document.getElementById('summaryEndUser').value || null,
        ownerId: document.getElementById('summaryOwner').value || null,
        sectorId: document.getElementById('summarySector').value || null,
        phaseId: phaseId,
        probability: 0,
        amount: 0,
        lineItems: [],
        bantc: {},
        proposalTeam: [],
        pm: null,
        tier: null,
        sourceProjectNo: null,
        customerContactIds: [],
        lostReason: null,
        lostReasonDetail: null,
        lostPhase: null,
        isClosed: false,
        closedAt: null,
        lastActionDate: null,
        lastActionTime: null,
        monthlyRevenue: {},
        notes: '',
        projectOverview: ''
    };

    selectedPhaseId = phaseId;
    currentPhaseId = phaseId;

    // 取引先情報を取得
    if (currentOpportunity.accountId) {
        currentAccount = dataManager.getAccount(currentOpportunity.accountId);
    }
    if (currentOpportunity.endUserId) {
        currentEndUserAccount = dataManager.getAccount(currentOpportunity.endUserId);
    }

    // 「次へ」ボタンを非表示
    document.getElementById('newModeNextBtn').style.display = 'none';

    // サマリーバーを照会モードに切替
    isSummaryEditing = true; // toggleで反転するのでtrueをセット
    toggleSummaryEdit(); // → falseになり照会モードへ（保存処理はスキップ）
    document.getElementById('editSummaryBtn').style.display = ''; // 編集ボタン表示

    // 矢羽根を描画・有効化
    renderPhaseTrack();
    document.getElementById('phaseTrack').style.pointerEvents = '';

    // 取引先担当者セレクト初期化
    if (currentOpportunity.accountId) {
        populateCustomerContactSelect(currentOpportunity.accountId);
    }

    // 商談情報以降を活性化
    document.getElementById('editDealInfoBtn').disabled = false;
    document.getElementById('editLineItemsBtn').disabled = false;

    // 商談情報を編集モードで開始
    toggleDealInfoEdit();

    // 画面更新
    renderSummary();
    renderCustomerPanel();
    renderEndUserPanel();

    isNewMode = false;
    showToast(`フェーズ${phaseId}で商談を作成します`, 'info');
}
