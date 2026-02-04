// ========================================
// リード詳細画面
// Salesforce風デザイン対応
// ========================================

let currentLeadId = null;
let isLeadEditing = false;

// ステータス定義
const STATUS_STEPS = [
    { id: 'new', name: '新規', icon: 'fa-star' },
    { id: 'contacted', name: '連絡済み', icon: 'fa-phone' },
    { id: 'qualified', name: '適格', icon: 'fa-check' },
    { id: 'unqualified', name: '不適格', icon: 'fa-times' }
];

// ソースラベル
const SOURCE_LABELS = {
    'web': 'Webサイト',
    'referral': '紹介',
    'campaign': 'キャンペーン',
    'event': 'イベント',
    'advertisement': '広告',
    'partner': 'パートナー',
    'other': 'その他'
};

// 業種ラベル
const INDUSTRY_LABELS = {
    'it': 'IT・通信',
    'finance': '金融・保険',
    'manufacturing': '製造業',
    'retail': '小売・流通',
    'service': 'サービス業',
    'construction': '建設・不動産',
    'healthcare': '医療・福祉',
    'education': '教育',
    'government': '官公庁',
    'other': 'その他'
};

// ページ初期化
document.addEventListener('DOMContentLoaded', function() {
    console.info('[INFO] リード詳細画面 初期化');
    initPage();
});

// ページ初期化
function initPage() {
    const urlParams = new URLSearchParams(window.location.search);
    currentLeadId = urlParams.get('id');

    // ステータストラック初期化
    renderStatusTrack();

    // 担当者セレクト初期化
    initOwnerSelect();

    if (currentLeadId) {
        // 照会モード
        loadLead(currentLeadId);
        document.getElementById('deleteBtn').style.display = 'inline-flex';
        document.getElementById('addLogBtn').style.display = 'inline-flex';
        document.getElementById('convertBtn').style.display = 'inline-flex';
        document.getElementById('infoPanel').style.display = 'block';
        setLeadFieldsDisabled(true);
    } else {
        // 新規登録モード（編集状態で開始）
        document.getElementById('leadFullName').textContent = '新規リード';
        document.getElementById('deleteBtn').style.display = 'none';
        document.getElementById('addLogBtn').style.display = 'none';
        document.getElementById('convertBtn').style.display = 'none';
        document.getElementById('infoPanel').style.display = 'none';
        isLeadEditing = true;
        updateLeadEditBtn();
    }
}

// 担当者セレクト初期化
function initOwnerSelect() {
    const select = document.getElementById('ownerId');
    const users = dataManager.getUsers ? dataManager.getUsers() : [];

    users.forEach(user => {
        if (user.isActive !== false) {
            const option = document.createElement('option');
            option.value = user.id;
            option.textContent = user.name;
            select.appendChild(option);
        }
    });
}

// ステータストラック描画
function renderStatusTrack() {
    const container = document.getElementById('statusTrack');
    const currentStatus = document.getElementById('status')?.value || 'new';
    const currentIndex = STATUS_STEPS.findIndex(s => s.id === currentStatus);

    container.innerHTML = STATUS_STEPS.map((step, index) => {
        const isCompleted = index < currentIndex;
        const isCurrent = index === currentIndex;
        const isLast = index === STATUS_STEPS.length - 1;

        return `
            <div class="status-step">
                <div class="status-step-indicator">
                    ${index > 0 ? `<div class="status-step-line ${isCompleted || isCurrent ? 'completed' : ''}"></div>` : ''}
                    <div class="status-step-circle ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''}">
                        ${isCompleted ? '<i class="fas fa-check"></i>' : (index + 1)}
                    </div>
                    ${!isLast ? `<div class="status-step-line ${isCompleted ? 'completed' : ''}"></div>` : ''}
                </div>
                <span class="status-step-label ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''}">${step.name}</span>
            </div>
        `;
    }).join('');
}

// リード読み込み
function loadLead(id) {
    const lead = dataManager.getLead(id);
    if (!lead) {
        showToast('リードが見つかりません', 'error');
        setTimeout(() => {
            location.href = 'index.html#leads';
        }, 1500);
        return;
    }

    // タイトル更新
    const fullName = `${lead.lastName || ''} ${lead.firstName || ''}`.trim();
    document.getElementById('leadFullName').textContent = fullName || '(名前なし)';

    // レコード番号表示
    const leadNumEl = document.getElementById('leadNumber');
    if (leadNumEl) {
        const numPart = lead.id.replace(/[^0-9]/g, '').padStart(4, '0');
        leadNumEl.textContent = 'LD-' + numPart;
    }

    // フォームに値を設定
    document.getElementById('leadId').value = lead.id;
    document.getElementById('lastName').value = lead.lastName || '';
    document.getElementById('firstName').value = lead.firstName || '';
    document.getElementById('title').value = lead.title || '';
    document.getElementById('email').value = lead.email || '';
    document.getElementById('phone').value = lead.phone || '';
    document.getElementById('mobile').value = lead.mobile || '';
    document.getElementById('company').value = lead.company || '';
    document.getElementById('industry').value = lead.industry || '';
    document.getElementById('employees').value = lead.employees || '';
    document.getElementById('annualRevenue').value = formatNumberWithCommas(lead.annualRevenue || '');
    document.getElementById('website').value = lead.website || '';
    document.getElementById('status').value = lead.status || 'new';
    document.getElementById('rating').value = lead.rating || '';
    document.getElementById('source').value = lead.source || '';
    document.getElementById('ownerId').value = lead.ownerId || '';
    document.getElementById('description').value = lead.description || '';
    document.getElementById('notes').value = lead.notes || '';

    // 住所
    if (lead.address) {
        document.getElementById('postalCode').value = lead.address.postalCode || '';
        document.getElementById('prefecture').value = lead.address.prefecture || '';
        document.getElementById('city').value = lead.address.city || '';
        document.getElementById('street').value = lead.address.street || '';
    }

    // サマリー更新
    updateSummary(lead);

    // ステータストラック更新
    renderStatusTrack();

    // 関連情報更新
    updateInfoPanel(lead);

    // アクションログ読み込み
    loadActionLogs(id);
}

// サマリー更新
function updateSummary(lead) {
    // ステータス
    const statusBadge = document.getElementById('summaryStatus');
    const statusLabel = STATUS_STEPS.find(s => s.id === lead.status)?.name || '新規';
    statusBadge.textContent = statusLabel;
    statusBadge.className = `value status-badge ${lead.status || 'new'}`;

    // 評価
    updateSummaryRating();

    // ソース
    updateSummarySource();

    // 登録日
    if (lead.createdAt) {
        document.getElementById('summaryCreatedAt').textContent = formatDate(lead.createdAt);
    }

    // 担当者
    const owner = dataManager.getUsers?.()?.find(u => u.id === lead.ownerId);
    document.getElementById('summaryOwner').textContent = owner?.name || '-';
}

// ステータストラック更新
function updateStatusTrack() {
    renderStatusTrack();

    // サマリーのステータスも更新
    const status = document.getElementById('status').value;
    const statusBadge = document.getElementById('summaryStatus');
    const statusLabel = STATUS_STEPS.find(s => s.id === status)?.name || '新規';
    statusBadge.textContent = statusLabel;
    statusBadge.className = `value status-badge ${status}`;
}

// 評価サマリー更新
function updateSummaryRating() {
    const rating = document.getElementById('rating').value;
    const badge = document.getElementById('summaryRating');

    if (rating) {
        const ratingLabels = { 'hot': 'Hot', 'warm': 'Warm', 'cold': 'Cold' };
        const ratingIcons = { 'hot': 'fa-fire', 'warm': 'fa-thermometer-half', 'cold': 'fa-snowflake' };
        badge.innerHTML = `<i class="fas ${ratingIcons[rating]}"></i> ${ratingLabels[rating]}`;
        badge.className = `value rating-badge ${rating}`;
    } else {
        badge.textContent = '-';
        badge.className = 'value rating-badge';
    }
}

// ソースサマリー更新
function updateSummarySource() {
    const source = document.getElementById('source').value;
    document.getElementById('summarySource').textContent = SOURCE_LABELS[source] || '-';
}

// 関連情報パネル更新
function updateInfoPanel(lead) {
    // 最終活動日
    const logs = dataManager.getActionLogsByLead(lead.id);
    if (logs.length > 0) {
        const lastLog = logs[0];
        document.getElementById('lastActivityDate').textContent = formatDate(lastLog.actionDate);
    }

    // 活動回数
    document.getElementById('activityCount').textContent = `${logs.length}回`;

    // 経過日数
    if (lead.createdAt) {
        const created = new Date(lead.createdAt);
        const now = new Date();
        const days = Math.floor((now - created) / (1000 * 60 * 60 * 24));
        document.getElementById('daysSinceCreated').textContent = `${days}日`;
    }
}

// アクションログ読み込み
function loadActionLogs(leadId) {
    const logs = dataManager.getActionLogsByLead(leadId);
    const listElement = document.getElementById('actionLogList');
    const emptyMessage = document.getElementById('emptyLogMessage');

    if (logs.length === 0) {
        listElement.innerHTML = '';
        listElement.appendChild(emptyMessage);
        emptyMessage.style.display = 'block';
        return;
    }

    emptyMessage.style.display = 'none';

    const typeLabels = {
        'call': '電話',
        'email': 'メール',
        'meeting': '打ち合わせ',
        'visit': '訪問',
        'proposal': '提案',
        'demo': 'デモ',
        'other': 'その他'
    };

    const typeIcons = {
        'call': 'fa-phone',
        'email': 'fa-envelope',
        'meeting': 'fa-users',
        'visit': 'fa-building',
        'proposal': 'fa-file-alt',
        'demo': 'fa-desktop',
        'other': 'fa-clipboard'
    };

    listElement.innerHTML = logs.map(log => `
        <div class="action-log-item">
            <div class="action-log-icon ${log.type}">
                <i class="fas ${typeIcons[log.type] || 'fa-clipboard'}"></i>
            </div>
            <div class="action-log-content">
                <div class="action-log-header">
                    <span class="action-log-type">${typeLabels[log.type] || log.type}</span>
                    <span class="action-log-date">${formatDateTime(log.actionDate)}</span>
                </div>
                <div class="action-log-text">${escapeHtml(log.content)}</div>
            </div>
        </div>
    `).join('');
}

// フィールド有効/無効切替
function setLeadFieldsDisabled(disabled) {
    const form = document.getElementById('leadForm');
    if (!form) return;
    form.querySelectorAll('input:not([type="hidden"]), select, textarea').forEach(el => {
        el.disabled = disabled;
    });
}

// 編集ボタン表示更新
function updateLeadEditBtn() {
    const btn = document.getElementById('editSaveBtn');
    if (!btn) return;
    if (isLeadEditing) {
        btn.innerHTML = '<i class="fas fa-save"></i> 保存';
    } else {
        btn.innerHTML = '<i class="fas fa-pencil-alt"></i> 編集';
    }
}

// 編集/保存トグル
function toggleLeadEdit() {
    if (isLeadEditing) {
        // 保存実行
        const success = saveLead();
        if (success === false) return; // バリデーション失敗
        isLeadEditing = false;
        setLeadFieldsDisabled(true);
    } else {
        isLeadEditing = true;
        setLeadFieldsDisabled(false);
    }
    updateLeadEditBtn();
}

// リード保存
function saveLead() {
    // バリデーション
    const company = document.getElementById('company').value.trim();
    const lastName = document.getElementById('lastName').value.trim();
    const firstName = document.getElementById('firstName').value.trim();
    const email = document.getElementById('email').value.trim();

    let isValid = true;

    if (!company) {
        showError('companyError', '会社名を入力してください');
        isValid = false;
    } else {
        hideError('companyError');
    }

    if (!lastName) {
        showError('lastNameError', '姓を入力してください');
        isValid = false;
    } else {
        hideError('lastNameError');
    }

    if (!firstName) {
        showError('firstNameError', '名を入力してください');
        isValid = false;
    } else {
        hideError('firstNameError');
    }

    if (email && !isValidEmail(email)) {
        showError('emailError', '正しいメールアドレス形式で入力してください');
        isValid = false;
    } else {
        hideError('emailError');
    }

    if (!isValid) {
        return false;
    }

    // データ収集
    const lead = {
        id: document.getElementById('leadId').value || null,
        lastName: lastName,
        firstName: firstName,
        title: document.getElementById('title').value.trim(),
        company: company,
        email: email,
        phone: document.getElementById('phone').value.trim(),
        mobile: document.getElementById('mobile').value.trim(),
        website: document.getElementById('website').value.trim(),
        industry: document.getElementById('industry').value,
        employees: document.getElementById('employees').value,
        annualRevenue: parseFormattedNumber(document.getElementById('annualRevenue').value) || null,
        rating: document.getElementById('rating').value,
        status: document.getElementById('status').value,
        source: document.getElementById('source').value,
        ownerId: document.getElementById('ownerId').value,
        address: {
            postalCode: document.getElementById('postalCode').value.trim(),
            prefecture: document.getElementById('prefecture').value.trim(),
            city: document.getElementById('city').value.trim(),
            street: document.getElementById('street').value.trim()
        },
        description: document.getElementById('description').value.trim(),
        notes: document.getElementById('notes').value.trim()
    };

    // 保存
    const savedLead = dataManager.saveLead(lead);
    showToast('リードを保存しました', 'success');

    // タイトル更新
    const fullName = `${savedLead.lastName} ${savedLead.firstName}`.trim();
    document.getElementById('leadFullName').textContent = fullName;

    // 新規の場合は編集モードに切り替え
    if (!currentLeadId) {
        currentLeadId = savedLead.id;
        history.replaceState(null, '', `lead-detail.html?id=${savedLead.id}`);
        document.getElementById('leadId').value = savedLead.id;
        document.getElementById('deleteBtn').style.display = 'inline-flex';
        document.getElementById('addLogBtn').style.display = 'inline-flex';
        document.getElementById('convertBtn').style.display = 'inline-flex';
        document.getElementById('infoPanel').style.display = 'block';
        updateInfoPanel(savedLead);

        // レコード番号表示
        const leadNumEl = document.getElementById('leadNumber');
        if (leadNumEl) {
            const numPart = savedLead.id.replace(/[^0-9]/g, '').padStart(4, '0');
            leadNumEl.textContent = 'LD-' + numPart;
        }
    }

    // サマリー更新
    updateSummary(savedLead);
}

// リード削除（論理削除）
function deleteLead() {
    openModal('confirmModal');
}

function confirmDelete() {
    if (currentLeadId) {
        dataManager.deleteLead(currentLeadId);
        closeModal('confirmModal');
        showToast('リードを削除しました', 'success');
        setTimeout(() => {
            location.href = 'index.html#leads';
        }, 1500);
    }
}

// 取引先変換モーダル
function openConvertModal() {
    const company = document.getElementById('company').value.trim();
    const lastName = document.getElementById('lastName').value.trim();
    const firstName = document.getElementById('firstName').value.trim();

    document.getElementById('convertAccountName').textContent = company || '(会社名未設定)';
    document.getElementById('convertOpportunityName').textContent = `${company} - 新規商談`;

    // チェックボックスの変更イベント
    document.getElementById('createOpportunity').onchange = function() {
        document.getElementById('convertOpportunityItem').style.display = this.checked ? 'flex' : 'none';
    };

    openModal('convertModal');
}

// 取引先変換実行
function confirmConvert() {
    const lead = dataManager.getLead(currentLeadId);
    if (!lead) return;

    // 取引先作成
    const account = {
        name: lead.company,
        industry: lead.industry,
        contact: `${lead.lastName} ${lead.firstName}`,
        phone: lead.phone,
        website: lead.website,
        address: lead.address ?
            `${lead.address.prefecture || ''}${lead.address.city || ''}${lead.address.street || ''}` : '',
        rank: lead.rating === 'hot' ? 'A' : (lead.rating === 'warm' ? 'B' : 'C'),
        notes: lead.notes
    };

    const savedAccount = dataManager.saveAccount(account);

    // 商談作成（オプション）
    if (document.getElementById('createOpportunity').checked) {
        const opportunity = {
            name: `${lead.company} - 新規商談`,
            accountId: savedAccount.id,
            amount: 0,
            phaseId: 1,
            probability: 10,
            expectedCloseDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            notes: lead.description
        };
        dataManager.saveOpportunity(opportunity);
    }

    // リードを不適格に変更（変換済みとして）
    lead.status = 'qualified';
    lead.convertedAccountId = savedAccount.id;
    lead.convertedAt = new Date().toISOString();
    dataManager.saveLead(lead);

    closeModal('convertModal');
    showToast('取引先に変換しました', 'success');

    setTimeout(() => {
        window.open(`account-detail.html?id=${savedAccount.id}`, '_blank');
    }, 1000);
}

// ブロック開閉
function toggleBlock(blockId) {
    const content = document.getElementById(`${blockId}-content`);
    const toggle = document.getElementById(`${blockId}-toggle`);

    if (content && toggle) {
        content.classList.toggle('collapsed');
        toggle.classList.toggle('collapsed');
    }
}

// アクションログモーダル
function openActionLogModal() {
    const now = new Date();
    const localDatetime = now.toISOString().slice(0, 16);
    document.getElementById('actionDate').value = localDatetime;
    document.getElementById('actionContent').value = '';
    document.getElementById('actionType').value = 'call';

    openModal('actionLogModal');
}

// アクションログ保存
function saveActionLog(event) {
    event.preventDefault();

    if (!currentLeadId) {
        showToast('先にリードを保存してください', 'error');
        return;
    }

    const form = event.target;
    const formData = new FormData(form);

    const log = {
        leadId: currentLeadId,
        opportunityId: null,
        accountId: null,
        projectId: null,
        type: formData.get('type'),
        content: formData.get('content'),
        actionDate: formData.get('actionDate')
    };

    dataManager.saveActionLog(log);
    closeModal('actionLogModal');
    form.reset();
    loadActionLogs(currentLeadId);

    // 関連情報パネル更新
    const lead = dataManager.getLead(currentLeadId);
    if (lead) {
        updateInfoPanel(lead);
    }

    showToast('アクションログを登録しました', 'success');
}

// モーダル操作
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

// バリデーションヘルパー
function isValidEmail(email) {
    const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return pattern.test(email);
}

function showError(elementId, message) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = message;
        element.classList.add('show');
    }
}

function hideError(elementId) {
    const element = document.getElementById(elementId);
    if (element) {
        element.classList.remove('show');
    }
}

// 日付フォーマット
function formatDate(dateStr) {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`;
}

function formatDateTime(dateStr) {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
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

// HTMLエスケープ
function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// モーダル外クリックで閉じる
document.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal')) {
        e.target.classList.remove('active');
    }
});
