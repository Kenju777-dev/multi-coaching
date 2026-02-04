// ========================================
// 伝票フロー画面
// ========================================

document.addEventListener('DOMContentLoaded', function() {
    const urlParams = new URLSearchParams(window.location.search);
    const projectId = urlParams.get('projectId');

    if (!projectId) {
        document.getElementById('emptyFlow').style.display = 'block';
        document.getElementById('flowChain').style.display = 'none';
        return;
    }

    loadDocumentFlow(projectId);
});

function loadDocumentFlow(projectId) {
    const project = dataManager.getProject(projectId);
    if (!project) {
        document.getElementById('emptyFlow').style.display = 'block';
        document.getElementById('flowChain').style.display = 'none';
        return;
    }

    // ヘッダー情報
    document.getElementById('flowInfo').textContent =
        (project.projectSeqNo || project.id) + ' - ' + (project.name || '');

    // フローチェーンを構築
    const flow = buildDocumentFlow(project);
    renderFlow(flow, projectId);
}

function buildDocumentFlow(currentProject) {
    const chain = [];

    // 現在の案件から遡る（previousProjectId チェーン）
    const projectChain = [];
    let p = currentProject;
    while (p) {
        projectChain.unshift(p);
        if (p.previousProjectId) {
            p = dataManager.getProject(p.previousProjectId);
        } else {
            break;
        }
    }

    // 各案件について、元商談を先頭に挿入
    projectChain.forEach(function(proj) {
        var oppId = proj.sourceOpportunityId || proj.opportunityId;
        if (oppId) {
            var opp = dataManager.getOpportunity(oppId);
            if (opp) {
                // 重複チェック
                if (!chain.find(function(n) { return n.type === 'opportunity' && n.data.id === opp.id; })) {
                    chain.push({ type: 'opportunity', data: opp });
                }
            }
        }
        chain.push({ type: 'project', data: proj });
    });

    return chain;
}

function renderFlow(flow, currentProjectId) {
    var container = document.getElementById('flowChain');

    if (flow.length === 0) {
        document.getElementById('emptyFlow').style.display = 'block';
        container.style.display = 'none';
        return;
    }

    container.innerHTML = flow.map(function(node, idx) {
        var arrow = idx > 0 ? '<div class="flow-arrow"><i class="fas fa-arrow-right"></i></div>' : '';
        var isCurrent = node.type === 'project' && node.data.id === currentProjectId;

        if (node.type === 'opportunity') {
            var opp = node.data;
            var phases = [
                'リード創出','サービス・会社紹介','ニーズ特定',
                '提案①','提案②','提案③','口頭内示','受注'
            ];
            var phaseName = phases[(opp.phaseId || 1) - 1] || '';
            return arrow +
                '<div class="flow-node opportunity" onclick="window.open(\'opportunity-detail.html?id=' + opp.id + '\',\'_blank\')">' +
                    '<div class="node-type">商談</div>' +
                    '<div class="node-id">' + escapeHtml(opp.id) + '</div>' +
                    '<div class="node-name">' + escapeHtml(opp.name || '') + '</div>' +
                    '<div class="node-amount">' + formatCurrency(opp.amount) + '</div>' +
                    '<span class="node-status" style="background:#fff3e0;color:#e65100;">' + escapeHtml(phaseName) + '</span>' +
                '</div>';
        } else {
            var proj = node.data;
            var statusMap = { '準備中':'#e3f2fd', '進行中':'#e8f5e9', '完了':'#f3e5f5', '保留':'#fff3e0', 'キャンセル':'#ffebee' };
            var statusColor = statusMap[proj.status] || '#f5f5f5';
            return arrow +
                '<div class="flow-node project ' + (isCurrent ? 'current' : '') + '" onclick="window.open(\'project-detail.html?id=' + proj.id + '\',\'_blank\')">' +
                    '<div class="node-type">案件</div>' +
                    '<div class="node-id">' + escapeHtml(proj.projectSeqNo || proj.id) + '</div>' +
                    '<div class="node-name">' + escapeHtml(proj.name || '') + '</div>' +
                    '<div class="node-amount">' + formatCurrency(proj.contractAmount || proj.amount) + '</div>' +
                    '<span class="node-status" style="background:' + statusColor + ';">' + escapeHtml(proj.status || '') + '</span>' +
                '</div>';
        }
    }).join('');
}

// ユーティリティ関数（data.jsにも定義があるが、フォールバック用）
function formatCurrency(amount) {
    if (amount == null || (amount === '' && amount !== 0)) return '-';
    return '\u00A5' + Number(amount).toLocaleString('ja-JP');
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/[&<>"']/g, function(s) {
        var map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
        return map[s];
    });
}
