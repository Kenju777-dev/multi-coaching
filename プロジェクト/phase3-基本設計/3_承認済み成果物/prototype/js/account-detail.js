// ========================================
// 取引先詳細画面 (CHG-006 全面リデザイン)
// ========================================

let currentAccountId = null;
let isAccountEditing = false;
let confirmCallback = null;

// 業種ラベルマッピング
const INDUSTRY_LABELS = {
    'it': 'IT・通信',
    'finance': '金融・保険',
    'manufacturing': '製造業',
    'retail': '小売・流通',
    'service': 'サービス業',
    'other': 'その他'
};

// アクション種別ラベル・アイコン
const ACTION_TYPE_LABELS = {
    'call': '電話',
    'email': 'メール',
    'meeting': '打ち合わせ',
    'visit': '訪問',
    'proposal': '提案',
    'demo': 'デモ',
    'other': 'その他'
};

const ACTION_TYPE_ICONS = {
    'call': 'fa-phone',
    'email': 'fa-envelope',
    'meeting': 'fa-users',
    'visit': 'fa-building',
    'proposal': 'fa-file-alt',
    'demo': 'fa-desktop',
    'other': 'fa-clipboard'
};

// 契約ステータスラベル
const CONTRACT_STATUS_LABELS = {
    'active': '有効',
    'draft': '下書き',
    'expired': '満了',
    'terminated': '解除'
};

// ========================================
// ページ初期化
// ========================================
document.addEventListener('DOMContentLoaded', function() {
    console.info('[INFO] 取引先詳細画面 初期化 (CHG-006)');
    initPage();
});

function initPage() {
    const urlParams = new URLSearchParams(window.location.search);
    currentAccountId = urlParams.get('id');

    // マスタデータをセレクトボックスに読み込み
    populateSelectOptions();

    if (currentAccountId) {
        // 照会モード
        loadAccount(currentAccountId);
        document.getElementById('deleteBtn').style.display = 'inline-flex';
        document.getElementById('addLogBtn').style.display = 'inline-flex';
        setAccountFieldsDisabled(true);
        setEditModeUI(false);
    } else {
        // 新規登録モード（編集状態で開始）
        document.getElementById('pageTitle').textContent = '新規取引先';
        document.getElementById('deleteBtn').style.display = 'none';
        document.getElementById('addLogBtn').style.display = 'none';
        isAccountEditing = true;
        setAccountFieldsDisabled(false);
        updateEditSaveBtn();
        // 新規時は追加ボタンを非表示（保存後に表示）
        setEditModeUI(false);
    }
}

// ========================================
// セレクトボックスのオプション設定
// ========================================
function populateSelectOptions() {
    // アカウントオーナー（ユーザー一覧）
    const users = dataManager.getUsers();
    const ownerSelect = document.getElementById('accountOwnerId');
    if (ownerSelect) {
        // 既存optionを保持（"選択してください"）
        users.forEach(u => {
            const opt = document.createElement('option');
            opt.value = u.id;
            opt.textContent = u.name;
            ownerSelect.appendChild(opt);
        });
    }

    // 精算方法
    const paymentMethods = dataManager.getPaymentMethods();
    const pmSelect = document.getElementById('paymentMethod');
    if (pmSelect) {
        paymentMethods.forEach(pm => {
            const opt = document.createElement('option');
            opt.value = pm.name;
            opt.textContent = pm.name;
            pmSelect.appendChild(opt);
        });
    }

    // 支払いサイト
    const paymentTerms = dataManager.getPaymentTerms();
    const ptSelect = document.getElementById('paymentTerms');
    if (ptSelect) {
        paymentTerms.forEach(pt => {
            const opt = document.createElement('option');
            opt.value = pt.name;
            opt.textContent = pt.name;
            ptSelect.appendChild(opt);
        });
    }

    // 請求書書式
    const invoiceFormats = dataManager.getInvoiceFormats();
    const ifSelect = document.getElementById('invoiceFormat');
    if (ifSelect) {
        invoiceFormats.forEach(f => {
            const opt = document.createElement('option');
            opt.value = f.name;
            opt.textContent = f.name;
            ifSelect.appendChild(opt);
        });
    }
}

// ========================================
// フィールド有効/無効切替
// ========================================
function setAccountFieldsDisabled(disabled) {
    const form = document.getElementById('accountForm');
    if (!form) return;
    form.querySelectorAll('input:not([type="hidden"]), select, textarea').forEach(el => {
        el.disabled = disabled;
    });
}

// ========================================
// 編集モードUI切替（追加/削除ボタン表示制御）
// ========================================
function setEditModeUI(editing) {
    const editOnlyElements = [
        'addContractBtn', 'addOrgBtn', 'addContactBtn'
    ];

    editOnlyElements.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.style.display = editing && currentAccountId ? 'inline-flex' : 'none';
        }
    });

    // 契約テーブルの操作列
    const actionCols = document.querySelectorAll('.col-actions');
    actionCols.forEach(col => {
        col.style.display = editing ? '' : 'none';
    });

    // 担当者カードの編集/削除ボタン
    const contactActions = document.querySelectorAll('.contact-actions');
    contactActions.forEach(el => {
        el.style.display = editing ? 'flex' : 'none';
    });

    // 組織ヘッダーの編集アクション
    const orgActions = document.querySelectorAll('.org-header-actions');
    orgActions.forEach(el => {
        el.style.display = editing ? 'flex' : 'none';
    });
}

// ========================================
// 編集ボタン表示更新
// ========================================
function updateEditSaveBtn() {
    const btn = document.getElementById('editSaveBtn');
    if (!btn) return;
    if (isAccountEditing) {
        btn.innerHTML = '<i class="fas fa-save"></i> 保存';
    } else {
        btn.innerHTML = '<i class="fas fa-pencil-alt"></i> 編集';
    }
}

// ========================================
// 編集/保存トグル
// ========================================
function toggleAccountEdit() {
    if (isAccountEditing) {
        const success = saveAccountData();
        if (success === false) return;
        isAccountEditing = false;
        setAccountFieldsDisabled(true);
        setEditModeUI(false);
    } else {
        isAccountEditing = true;
        setAccountFieldsDisabled(false);
        setEditModeUI(true);
        // 契約テーブル・組織ツリーを再描画して操作ボタンを表示
        if (currentAccountId) {
            loadContracts(currentAccountId);
            renderOrgTree(currentAccountId);
        }
    }
    updateEditSaveBtn();
}

// ========================================
// 取引先読み込み
// ========================================
function loadAccount(id) {
    const account = dataManager.getAccount(id);
    if (!account) {
        showToast('取引先が見つかりません', 'error');
        setTimeout(() => {
            location.href = 'index.html#accounts';
        }, 1500);
        return;
    }

    // フォームに値を設定
    document.getElementById('accountId').value = account.id;
    document.getElementById('name').value = account.name || '';
    document.getElementById('industry').value = account.industry || '';
    document.getElementById('rank').value = account.rank || 'B';
    document.getElementById('accountOwnerId').value = account.accountOwnerId || '';
    document.getElementById('address').value = account.address || '';
    document.getElementById('website').value = account.website || '';
    document.getElementById('paymentMethod').value = account.paymentMethod || '';
    document.getElementById('paymentTerms').value = account.paymentTerms || '';
    document.getElementById('invoiceFormat').value = account.invoiceFormat || '';
    document.getElementById('invoiceDestination').value = account.invoiceDestination || '';
    document.getElementById('notes').value = account.notes || '';

    // タイトルバーに会社名を表示
    document.getElementById('pageTitle').textContent = account.name || '取引先詳細';

    // レコード番号表示
    const accNumEl = document.getElementById('accountNumber');
    if (accNumEl) {
        accNumEl.textContent = account.accountCode || ('ACC-' + account.id.replace(/[^0-9]/g, '').padStart(4, '0'));
    }

    // サマリーバー更新
    updateSummaryBar(account);

    // 契約情報読み込み
    loadContracts(id);

    // 組織・担当者ツリー読み込み
    renderOrgTree(id);

    // アクションログ読み込み
    loadActionLogs(id);
}

// ========================================
// サマリーバー更新
// ========================================
function updateSummaryBar(account) {
    document.getElementById('summaryAccountCode').textContent =
        account.accountCode || ('ACC-' + account.id.replace(/[^0-9]/g, '').padStart(4, '0'));
    document.getElementById('summaryName').textContent = account.name || '-';

    // アカウントオーナー名を取得
    const owner = account.accountOwnerId ? dataManager.getUser(account.accountOwnerId) : null;
    document.getElementById('summaryOwner').textContent = owner ? owner.name : '-';

    document.getElementById('summaryRank').textContent = account.rank ? account.rank + 'ランク' : '-';
    document.getElementById('summaryIndustry').textContent = INDUSTRY_LABELS[account.industry] || '-';
}

// ========================================
// タブ切替
// ========================================
function switchAccountTab(tabName) {
    // タブボタンの切替
    document.querySelectorAll('.account-tab').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });

    // タブコンテンツの切替
    document.querySelectorAll('.account-tab-content').forEach(content => {
        content.classList.toggle('active', content.id === 'account-tab-' + tabName);
    });
}

// ========================================
// 契約情報
// ========================================
function loadContracts(accountId) {
    const contracts = dataManager.getContractsByAccount(accountId);
    const tbody = document.getElementById('contractsTableBody');
    const emptyMsg = document.getElementById('emptyContractMessage');

    if (contracts.length === 0) {
        tbody.innerHTML = '';
        emptyMsg.style.display = 'block';
        document.getElementById('contractsTable').style.display = 'none';
        return;
    }

    emptyMsg.style.display = 'none';
    document.getElementById('contractsTable').style.display = '';

    tbody.innerHTML = contracts.map(c => `
        <tr>
            <td>${escapeHtml(c.contractName)}</td>
            <td>${escapeHtml(c.contractType || '')}</td>
            <td>${formatDate(c.startDate)}</td>
            <td>${formatDate(c.endDate)}</td>
            <td style="text-align:right;">${formatCurrency(c.amount)}</td>
            <td><span class="contract-status ${c.status || 'active'}">${CONTRACT_STATUS_LABELS[c.status] || '有効'}</span></td>
            <td class="col-actions" style="${isAccountEditing ? '' : 'display:none;'}">
                <button class="btn btn-xs btn-ghost" onclick="editContract('${c.id}')" title="編集"><i class="fas fa-edit"></i></button>
                <button class="btn btn-xs btn-ghost" onclick="deleteContractItem('${c.id}')" title="削除"><i class="fas fa-trash"></i></button>
            </td>
        </tr>
    `).join('');
}

// 契約モーダル
function openContractModal(contractId) {
    const form = document.getElementById('contractForm');
    form.reset();
    document.getElementById('contractId').value = '';

    if (contractId) {
        // 編集モード
        const contract = dataManager.getContract(contractId);
        if (contract) {
            document.getElementById('contractModalTitle').textContent = '契約編集';
            document.getElementById('contractId').value = contract.id;
            document.getElementById('contractName').value = contract.contractName || '';
            document.getElementById('contractType').value = contract.contractType || '';
            document.getElementById('contractStatus').value = contract.status || 'active';
            document.getElementById('contractStartDate').value = contract.startDate || '';
            document.getElementById('contractEndDate').value = contract.endDate || '';
            document.getElementById('contractAmount').value = contract.amount ? formatNumberWithCommas(contract.amount) : '';
            document.getElementById('contractNotes').value = contract.notes || '';
        }
    } else {
        document.getElementById('contractModalTitle').textContent = '契約追加';
    }

    openModal('contractModal');
}

function editContract(contractId) {
    openContractModal(contractId);
}

function saveContract(event) {
    event.preventDefault();

    if (!currentAccountId) {
        showToast('先に取引先を保存してください', 'error');
        return;
    }

    const contract = {
        id: document.getElementById('contractId').value || null,
        accountId: currentAccountId,
        contractName: document.getElementById('contractName').value.trim(),
        contractType: document.getElementById('contractType').value,
        status: document.getElementById('contractStatus').value,
        startDate: document.getElementById('contractStartDate').value,
        endDate: document.getElementById('contractEndDate').value,
        amount: parseFormattedNumber(document.getElementById('contractAmount').value),
        notes: document.getElementById('contractNotes').value.trim()
    };

    dataManager.saveContract(contract);
    closeModal('contractModal');
    loadContracts(currentAccountId);
    showToast('契約を保存しました', 'success');
}

function deleteContractItem(contractId) {
    showConfirm('この契約を削除しますか？', function() {
        dataManager.deleteContract(contractId);
        loadContracts(currentAccountId);
        showToast('契約を削除しました', 'success');
    });
}

// ========================================
// 組織ドリルダウンツリー
// ========================================
function renderOrgTree(accountId) {
    const orgs = dataManager.getOrganizationsByAccount(accountId);
    const contacts = dataManager.getContactsByAccount(accountId);
    const container = document.getElementById('orgTree');
    const emptyMsg = document.getElementById('emptyOrgMessage');

    // トップレベル組織
    const topOrgs = orgs.filter(o => !o.parentOrgId).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

    // 組織に属さない担当者
    const unassignedContacts = contacts.filter(c => !c.organizationId);

    if (topOrgs.length === 0 && contacts.length === 0) {
        container.innerHTML = '';
        emptyMsg.style.display = 'block';
        return;
    }

    emptyMsg.style.display = 'none';
    let html = topOrgs.map(org => renderOrgNode(org, orgs, contacts)).join('');

    // 組織に属さない担当者がいる場合
    if (unassignedContacts.length > 0) {
        html += `
            <div class="org-node">
                <div class="org-header" onclick="toggleOrg('unassigned')">
                    <i class="fas fa-chevron-right org-toggle" id="toggle-unassigned"></i>
                    <i class="fas fa-user-friends" style="color:#888;"></i>
                    <span class="org-name" style="color:#888;">未所属</span>
                    <span class="org-count">(${unassignedContacts.length}名)</span>
                </div>
                <div class="org-children" id="children-unassigned" style="display:none;">
                    ${unassignedContacts.map(c => renderContactCard(c)).join('')}
                </div>
            </div>
        `;
    }

    container.innerHTML = html;
}

function renderOrgNode(org, allOrgs, allContacts) {
    const childOrgs = allOrgs.filter(o => o.parentOrgId === org.id)
        .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    const orgContacts = allContacts.filter(c => c.organizationId === org.id);

    return `
        <div class="org-node">
            <div class="org-header" onclick="toggleOrg('${org.id}')">
                <i class="fas fa-chevron-right org-toggle" id="toggle-${org.id}"></i>
                <i class="fas fa-building"></i>
                <span class="org-name">${escapeHtml(org.name)}</span>
                <span class="org-count">(${orgContacts.length}名)</span>
                <div class="org-header-actions" style="${isAccountEditing ? 'display:flex;' : 'display:none;'}" onclick="event.stopPropagation();">
                    <button class="btn btn-xs btn-ghost" onclick="editOrg('${org.id}')" title="編集"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-xs btn-ghost" onclick="deleteOrgItem('${org.id}')" title="削除"><i class="fas fa-trash"></i></button>
                </div>
            </div>
            <div class="org-children" id="children-${org.id}" style="display:none;">
                ${orgContacts.map(c => renderContactCard(c)).join('')}
                ${childOrgs.map(co => renderOrgNode(co, allOrgs, allContacts)).join('')}
            </div>
        </div>
    `;
}

function renderContactCard(contact) {
    const initial = contact.name ? contact.name.charAt(0) : '?';
    return `
        <div class="contact-card">
            <div class="contact-avatar">${escapeHtml(initial)}</div>
            <div class="contact-info">
                <div class="contact-main">
                    <span class="contact-name">${escapeHtml(contact.name)}</span>
                    ${contact.title ? `<span class="contact-title">${escapeHtml(contact.title)}</span>` : ''}
                </div>
                <div class="contact-details">
                    ${contact.phone ? `<span><i class="fas fa-phone"></i> ${escapeHtml(contact.phone)}</span>` : ''}
                    ${contact.mobile ? `<span><i class="fas fa-mobile-alt"></i> ${escapeHtml(contact.mobile)}</span>` : ''}
                    ${contact.email ? `<span><i class="fas fa-envelope"></i> ${escapeHtml(contact.email)}</span>` : ''}
                </div>
            </div>
            <div class="contact-actions" style="${isAccountEditing ? 'display:flex;' : 'display:none;'}">
                <button class="btn btn-xs btn-ghost" onclick="editContactPerson('${contact.id}')" title="編集"><i class="fas fa-edit"></i></button>
                <button class="btn btn-xs btn-ghost" onclick="deleteContactPerson('${contact.id}')" title="削除"><i class="fas fa-trash"></i></button>
            </div>
        </div>
    `;
}

function toggleOrg(orgId) {
    const children = document.getElementById('children-' + orgId);
    const toggle = document.getElementById('toggle-' + orgId);
    if (children && toggle) {
        const isVisible = children.style.display !== 'none';
        children.style.display = isVisible ? 'none' : 'block';
        toggle.classList.toggle('expanded', !isVisible);
    }
}

// ========================================
// 組織 CRUD
// ========================================
function openOrgModal(orgId) {
    const form = document.getElementById('orgForm');
    form.reset();
    document.getElementById('orgId').value = '';

    // 親組織セレクトボックスを更新
    const parentSelect = document.getElementById('parentOrgId');
    const orgs = currentAccountId ? dataManager.getOrganizationsByAccount(currentAccountId) : [];
    parentSelect.innerHTML = '<option value="">なし（トップレベル）</option>';
    orgs.forEach(o => {
        if (orgId && o.id === orgId) return; // 自身を親にはできない
        const opt = document.createElement('option');
        opt.value = o.id;
        opt.textContent = o.name;
        parentSelect.appendChild(opt);
    });

    if (orgId) {
        // 編集モード
        const org = dataManager.getOrganization(orgId);
        if (org) {
            document.getElementById('orgModalTitle').textContent = '組織編集';
            document.getElementById('orgId').value = org.id;
            document.getElementById('orgName').value = org.name || '';
            document.getElementById('parentOrgId').value = org.parentOrgId || '';
            document.getElementById('orgSortOrder').value = org.sortOrder || 1;
        }
    } else {
        document.getElementById('orgModalTitle').textContent = '組織追加';
    }

    openModal('orgModal');
}

function editOrg(orgId) {
    openOrgModal(orgId);
}

function saveOrg(event) {
    event.preventDefault();

    if (!currentAccountId) {
        showToast('先に取引先を保存してください', 'error');
        return;
    }

    const org = {
        id: document.getElementById('orgId').value || null,
        accountId: currentAccountId,
        name: document.getElementById('orgName').value.trim(),
        parentOrgId: document.getElementById('parentOrgId').value || null,
        sortOrder: parseInt(document.getElementById('orgSortOrder').value) || 1
    };

    dataManager.saveOrganization(org);
    closeModal('orgModal');
    renderOrgTree(currentAccountId);
    showToast('組織を保存しました', 'success');
}

function deleteOrgItem(orgId) {
    showConfirm('この組織を削除しますか？所属する担当者は未所属になります。', function() {
        // 所属する担当者の組織IDをクリア
        const contacts = dataManager.getContactsByOrganization(orgId);
        contacts.forEach(c => {
            dataManager.saveContact({ ...c, organizationId: null });
        });

        // 子組織の親IDをクリア
        const orgs = dataManager.getOrganizationsByAccount(currentAccountId);
        const childOrgs = orgs.filter(o => o.parentOrgId === orgId);
        childOrgs.forEach(co => {
            dataManager.saveOrganization({ ...co, parentOrgId: null });
        });

        dataManager.deleteOrganization(orgId);
        renderOrgTree(currentAccountId);
        showToast('組織を削除しました', 'success');
    });
}

// ========================================
// 担当者（連絡先） CRUD
// ========================================
function openContactModal(contactId) {
    const form = document.getElementById('contactForm');
    form.reset();
    document.getElementById('contactPersonId').value = '';

    // 所属組織セレクトボックスを更新
    const orgSelect = document.getElementById('contactOrgId');
    const orgs = currentAccountId ? dataManager.getOrganizationsByAccount(currentAccountId) : [];
    orgSelect.innerHTML = '<option value="">なし</option>';
    orgs.forEach(o => {
        const opt = document.createElement('option');
        opt.value = o.id;
        opt.textContent = o.name;
        orgSelect.appendChild(opt);
    });

    if (contactId) {
        // 編集モード
        const contact = dataManager.getContact(contactId);
        if (contact) {
            document.getElementById('contactModalTitle').textContent = '担当者編集';
            document.getElementById('contactPersonId').value = contact.id;
            document.getElementById('contactPersonName').value = contact.name || '';
            document.getElementById('contactPersonTitle').value = contact.title || '';
            document.getElementById('contactOrgId').value = contact.organizationId || '';
            document.getElementById('contactPhone').value = contact.phone || '';
            document.getElementById('contactMobile').value = contact.mobile || '';
            document.getElementById('contactEmail').value = contact.email || '';
            document.getElementById('contactPersonNotes').value = contact.notes || '';
        }
    } else {
        document.getElementById('contactModalTitle').textContent = '担当者追加';
    }

    openModal('contactModal');
}

function editContactPerson(contactId) {
    openContactModal(contactId);
}

function saveContactPerson(event) {
    event.preventDefault();

    if (!currentAccountId) {
        showToast('先に取引先を保存してください', 'error');
        return;
    }

    const contact = {
        id: document.getElementById('contactPersonId').value || null,
        accountId: currentAccountId,
        name: document.getElementById('contactPersonName').value.trim(),
        title: document.getElementById('contactPersonTitle').value.trim(),
        organizationId: document.getElementById('contactOrgId').value || null,
        phone: document.getElementById('contactPhone').value.trim(),
        mobile: document.getElementById('contactMobile').value.trim(),
        email: document.getElementById('contactEmail').value.trim(),
        businessCardImage: null,
        notes: document.getElementById('contactPersonNotes').value.trim()
    };

    dataManager.saveContact(contact);
    closeModal('contactModal');
    renderOrgTree(currentAccountId);
    showToast('担当者を保存しました', 'success');
}

function deleteContactPerson(contactId) {
    showConfirm('この担当者を削除しますか？', function() {
        dataManager.deleteContact(contactId);
        renderOrgTree(currentAccountId);
        showToast('担当者を削除しました', 'success');
    });
}

// ========================================
// アクションログ
// ========================================
function loadActionLogs(accountId) {
    const logs = dataManager.getActionLogsByAccount(accountId);
    const tbody = document.getElementById('actionLogTableBody');
    const emptyMsg = document.getElementById('emptyLogMessage');
    const table = document.getElementById('actionLogTable');

    if (logs.length === 0) {
        tbody.innerHTML = '';
        emptyMsg.style.display = 'block';
        table.style.display = 'none';
        return;
    }

    emptyMsg.style.display = 'none';
    table.style.display = '';

    // 日付降順ソート
    logs.sort((a, b) => new Date(b.actionDate) - new Date(a.actionDate));

    tbody.innerHTML = logs.map(log => `
        <tr>
            <td style="white-space:nowrap;">${formatDateTime(log.actionDate)}</td>
            <td><span class="action-type-badge ${log.type}"><i class="fas ${ACTION_TYPE_ICONS[log.type] || 'fa-clipboard'}"></i> ${ACTION_TYPE_LABELS[log.type] || log.type}</span></td>
            <td>${escapeHtml(log.content)}</td>
        </tr>
    `).join('');
}

function openActionLogModal() {
    const now = new Date();
    const localDatetime = now.toISOString().slice(0, 16);
    document.getElementById('actionDate').value = localDatetime;
    document.getElementById('actionLogForm').reset();
    document.getElementById('actionDate').value = localDatetime;
    document.getElementById('actionLogModalTitle').textContent = 'アクションログ登録';
    openModal('actionLogModal');
}

function saveActionLog(event) {
    event.preventDefault();

    if (!currentAccountId) {
        showToast('先に取引先を保存してください', 'error');
        return;
    }

    const form = event.target;
    const formData = new FormData(form);

    const log = {
        leadId: null,
        opportunityId: null,
        accountId: currentAccountId,
        projectId: null,
        type: formData.get('type'),
        content: formData.get('content'),
        actionDate: formData.get('actionDate')
    };

    dataManager.saveActionLog(log);
    closeModal('actionLogModal');
    form.reset();
    loadActionLogs(currentAccountId);
    showToast('アクションログを登録しました', 'success');
}

// ========================================
// 取引先保存
// ========================================
function saveAccountData() {
    // バリデーション
    const name = document.getElementById('name').value.trim();

    let isValid = true;

    if (!name) {
        showError('nameError', '会社名を入力してください');
        isValid = false;
    } else {
        hideError('nameError');
    }

    if (!isValid) {
        return false;
    }

    // データ収集
    const account = {
        id: document.getElementById('accountId').value || null,
        name: name,
        industry: document.getElementById('industry').value,
        rank: document.getElementById('rank').value,
        accountOwnerId: document.getElementById('accountOwnerId').value,
        address: document.getElementById('address').value.trim(),
        website: document.getElementById('website').value.trim(),
        paymentMethod: document.getElementById('paymentMethod').value,
        paymentTerms: document.getElementById('paymentTerms').value,
        invoiceFormat: document.getElementById('invoiceFormat').value,
        invoiceDestination: document.getElementById('invoiceDestination').value.trim(),
        notes: document.getElementById('notes').value.trim()
    };

    // 保存
    const savedAccount = dataManager.saveAccount(account);
    showToast('取引先を保存しました', 'success');

    // タイトルバーに会社名を反映
    document.getElementById('pageTitle').textContent = savedAccount.name || '取引先詳細';

    // サマリーバー更新
    updateSummaryBar(savedAccount);

    // 新規の場合
    if (!currentAccountId) {
        currentAccountId = savedAccount.id;
        history.replaceState(null, '', 'account-detail.html?id=' + savedAccount.id);
        document.getElementById('accountId').value = savedAccount.id;
        document.getElementById('deleteBtn').style.display = 'inline-flex';
        document.getElementById('addLogBtn').style.display = 'inline-flex';

        // レコード番号表示
        const accNumEl = document.getElementById('accountNumber');
        if (accNumEl) {
            accNumEl.textContent = savedAccount.accountCode || ('ACC-' + savedAccount.id.replace(/[^0-9]/g, '').padStart(4, '0'));
        }
    }
}

// ========================================
// 取引先削除
// ========================================
function deleteAccount() {
    showConfirm('この取引先を削除しますか？関連する契約・組織・担当者も削除されます。', function() {
        if (currentAccountId) {
            showToast('取引先を削除しました', 'success');
            setTimeout(() => {
                location.href = 'index.html#accounts';
            }, 1500);
        }
    });
}

// ========================================
// 確認ダイアログ
// ========================================
function showConfirm(message, callback) {
    document.getElementById('confirmMessage').textContent = message;
    confirmCallback = callback;
    openModal('confirmModal');
}

function confirmDelete() {
    closeModal('confirmModal');
    if (typeof confirmCallback === 'function') {
        confirmCallback();
        confirmCallback = null;
    }
}

// ========================================
// 変更履歴（プレースホルダ）
// ========================================
function openChangeHistory() {
    showToast('変更履歴機能は今後実装予定です', 'info');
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

// ========================================
// バリデーションヘルパー
// ========================================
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

// ========================================
// トースト通知
// ========================================
function showToast(message, type) {
    if (typeof type === 'undefined') type = 'info';
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.innerHTML =
        '<span>' + escapeHtml(message) + '</span>' +
        '<button class="toast-close" onclick="this.parentElement.remove()">&times;</button>';

    container.appendChild(toast);

    setTimeout(function() {
        toast.remove();
    }, 3000);
}

// ========================================
// モーダル外クリックで閉じる
// ========================================
document.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal')) {
        e.target.classList.remove('active');
    }
});
