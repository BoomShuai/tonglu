/* 同路 · 平台管理者端（Admin Portal）UI 渲染与交互控制
 * 七大核心工作区 + 六岗位 RBAC 视角切换 + 同源双屏实时联动 + Apple HIG 桌面质感。
 */
(function () {
  'use strict';

  const A = window.TongluAdmin;
  if (!A) return;

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));

  const fmtTime = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const fmtYuan = (n) => '¥' + Number(n || 0).toFixed(2).replace(/\.00$/, '');

  const BASE_TRAINING = [
    { title: '平台入驻与服务流程', desc: '了解资料完善、服务发布和交付流程。', steps: ['在服务者信息中填写真实教育背景、经历与服务能力，提交所需证明。', '在同路集市发布具体服务，写清服务范围、价格、名额和交付时间。', '接单前确认双方的目标与安排；交付完成后在订单管理更新状态。'] },
    { title: '沟通与咨询规范', desc: '明确诉求、服务边界与隐私保护。', steps: ['先了解学生的年级、申请方向与当前问题，再判断能否提供帮助。', '提前说明沟通次数、反馈方式和交付内容；有变更时重新确认。', '仅使用获授权的材料，不转发简历原件、联系方式或其他人的个人信息。'] },
    { title: '简历与申请材料反馈', desc: '围绕真实经历梳理结构与表达。', steps: ['先核对目标项目要求，再检查教育、科研、竞赛与实践经历的顺序。', '围绕问题、方法、个人贡献与结果给出具体修改建议，保留可核实依据。', '不编造经历、不代写成果；交付批注与修改清单，帮助学生自行完善。'] },
    { title: '面试与科研竞赛准备', desc: '明确目标，提供可执行的练习反馈。', steps: ['依据公开要求共同确定练习主题与时间安排，不承诺录取或获奖。', '模拟问答后说明表达、逻辑与知识准备中的改进点，给出复盘清单。', '科研和竞赛围绕已有真实经历做规划，不交易论文、名额或结果。'] }
  ];

  const UI = {
    route: 'overview',
    mobileNavOpen: false,
    roleMenuOpen: false,
    searchQuery: '',
    // Module filters & selections
    safetyStatus: 'active',
    safetyRisk: 'all',
    selectedClueId: '',
    inspectedClues: {},
    mentorFilter: 'all',
    mentorQuery: '',
    marketTab: 'skus',
    skuFilter: 'all',
    demandFilter: 'all',
    ordersTab: 'disputes',
    contentTab: 'notices',
    noticeQuery: '',
    noticeStatusFilter: 'all',
    noticePage: 1,
    schoolQuery: '',
    settingsTab: 'config',
    auditModule: 'all',
    auditQuery: '',
    // Overlay state
    drawer: null, // { type, id, extra }
    modal: null,  // { type, id, title, payload }
    // Async heavy datasets status
    datasetsLoading: false,
    datasetsReady: false,
    syncPulseAt: ''
  };

  const NAV_ITEMS = [
    { id: 'overview', label: '工作台总览', icon: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>' },
    { id: 'safety', label: '交易安全审核', icon: '<path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3Z"/><path d="M9.5 12.2l1.8 1.8 3.5-3.8"/>', badgeKey: 'pendingSafety', badgeTone: 'danger' },
    { id: 'mentors', label: '资质核验与供给', icon: '<circle cx="9.5" cy="8" r="3.2"/><path d="M3.5 19.5c.6-3.2 2.8-4.8 6-4.8 1.3 0 2.5.3 3.4.9"/><path d="M15.5 16.5l2 2 3.5-4"/>', badgeKey: 'pendingMentors', badgeTone: 'warn' },
    { id: 'market', label: '集市与需求治理', icon: '<path d="M4 9h16l-1.2 10.2a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8L4 9Z"/><path d="M8 9V6.5a4 4 0 0 1 8 0V9"/>', badgeKey: 'flaggedSkus', badgeTone: 'warn' },
    { id: 'orders', label: '订单与担保财务', icon: '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/>', badgeKey: 'openDisputes', badgeTone: 'danger' },
    { id: 'content', label: '院校资讯与内容', icon: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16.5H6.5A2.5 2.5 0 0 0 4 22V5.5Z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20"/>' },
    { id: 'settings', label: '配置 · 反馈 · 审计', icon: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z"/>', badgeKey: 'openFeedback', badgeTone: 'brand' }
  ];

  const iconSvg = (path) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

  /* 昼夜主题初始化与同步 */
  function initTheme() {
    let saved = 'light';
    try { saved = window.localStorage.getItem('tonglu-admin-theme') || 'light'; } catch (_) {}
    document.documentElement.setAttribute('data-theme', saved === 'dark' ? 'dark' : 'light');
  }

  function toggleTheme() {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { window.localStorage.setItem('tonglu-admin-theme', next); } catch (_) {}
    render();
  }

  let toastTimer = null;
  function showToast(msg, tone = 'default') {
    const el = document.getElementById('adminToast');
    if (!el) return;
    el.textContent = String(msg || '');
    el.dataset.tone = tone;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  /* 懒加载真实 9,689 条院校资讯与 331 所院校库，保持首屏极速渲染 */
  function loadDatasetsAsync() {
    if (UI.datasetsReady || UI.datasetsLoading) return;
    if (window.TL_SCHOOL_NEWS && window.TL_SCHOOL_CATALOGUE && window.TL_NEWS_ARTICLES) {
      UI.datasetsReady = true;
      return;
    }
    UI.datasetsLoading = true;
    const sources = [
      '../app/assets/school-news.js?v=20261115-shenyanpai-v11',
      '../app/assets/catalogue-data.js?v=20261115-shenyanpai-v11',
      '../app/assets/news-articles.js?v=20261116-full-body-v12-r2'
    ];
    let done = 0;
    const finishOne = () => {
      done++;
      if (done >= sources.length) {
        UI.datasetsLoading = false;
        UI.datasetsReady = true;
        render();
      }
    };
    sources.forEach(src => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = finishOne;
      s.onerror = finishOne;
      document.body.appendChild(s);
    });
  }

  function parseRoute() {
    const raw = location.hash.replace(/^#\/?/, '').split('/')[0] || 'overview';
    return NAV_ITEMS.some(n => n.id === raw) ? raw : 'overview';
  }

  function go(route) {
    UI.route = route;
    UI.mobileNavOpen = false;
    UI.roleMenuOpen = false;
    if (route === 'settings') {
      const allowed = A.currentRole().settingsTabs || [];
      if (allowed.length && !allowed.includes(UI.settingsTab)) UI.settingsTab = allowed[0];
    }
    if (route === 'orders' && A.currentRole().id === 'finance_officer' && UI.ordersTab === 'demands') {
      UI.ordersTab = 'finance';
    }
    const targetHash = '#/' + route;
    if (location.hash !== targetHash) history.replaceState(null, '', location.pathname + location.search + targetHash);
    render();
  }

  /* ================= 独立登录门槛（可体验切换账号/锁屏） ================= */
  function renderLoginGate() {
    return `<div class="adm-login-wrap">
      <section class="adm-login-card">
        <div class="adm-login-brand">
          <img src="../app/assets/tonglu-logo.svg" alt="同路" />
          <div><b>同路 · 平台管理者端</b><small>独立后台鉴权 · 最小权限与全链路留痕</small></div>
        </div>
        <h1>选择管理岗位进入</h1>
        <p class="adm-muted">后台采用岗位职责分离与最小权限鉴权机制，与学生端、服务者端完全隔离；请选择当前值守职位进入工作台。</p>
        <div class="adm-login-roles">
          ${A.ROLES.map(r => `<button type="button" class="adm-login-role-btn" onclick="admSignIn('${esc(r.id)}')">
            <div class="adm-lr-head"><span class="adm-role-mono is-${esc(r.id)}">${esc(r.monogram || r.name.slice(0, 1))}</span><b>${esc(r.name)}</b><em>${esc(r.badge)}</em></div>
            <small>${esc(r.summary || r.badge)} · ${esc(r.account)}</small>
            <p>${esc(r.desc)}</p>
          </button>`).join('')}
        </div>
        <div class="adm-login-foot">
          <span>${window.TongluPreview?.enabled ? '已连接同源实时数据（与 /app/ 双屏联动）' : '空白实测模式（?empty=1）'}</span>
          <a href="../app/" target="_blank" rel="noopener">打开学生 / 服务者端 ↗</a>
        </div>
      </section>
    </div>`;
  }

  /* ================= RBAC 权限拦截卡片（演示 AC37 硬边界） ================= */
  function renderAccessDenied(moduleId) {
    const role = A.currentRole();
    const mod = NAV_ITEMS.find(n => n.id === moduleId);
    const authorizedRoles = A.ROLES.filter(r => r.allowedModules.includes(moduleId));
    return `<section class="adm-denied-card">
      <div class="adm-denied-icon">${iconSvg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>')}</div>
      <h2>当前岗位无权访问「${esc(mod?.label || moduleId)}」</h2>
      <p>当前值守职位为 <strong>${esc(role.name)}</strong>。依据平台最小权限与职责分离规范，该岗位默认不可执行：${esc(role.forbidden.join('、'))}。</p>
      <div class="adm-denied-switch">
        <span>如需处理该模块事务，可切换至已授权岗位：</span>
        <div class="adm-chip-row">
          ${authorizedRoles.map(r => `<button type="button" class="adm-btn primary sm" onclick="admSwitchRole('${esc(r.id)}','${esc(moduleId)}')">切为 ${esc(r.name)}</button>`).join('')}
          <button type="button" class="adm-btn ghost sm" onclick="admGo('overview')">返回工作台总览</button>
        </div>
      </div>
    </section>`;
  }

  /* ================= 模块 1：工作台总览（驾驶舱） ================= */
  function renderOverview(stats) {
    const role = A.currentRole();
    const logs = A.getAuditLogs().slice(0, 7);
    const config = A.getConfig();
    const alerts = [];
    if (stats.highRiskSafety > 0) alerts.push(`存在 <b>${stats.highRiskSafety} 条高风险交易安全线索</b> 待人工审核（目标 30 分钟首响）`);
    if (stats.refundPending > 0) alerts.push(`有 <b>${stats.refundPending} 笔已仲裁退款单</b> 等待财务结算员复核打款`);
    if (stats.articleStats && (stats.articleStats['missing-url'] || stats.articleStats['source-removed'])) {
      alerts.push(`院校资讯快照含 <b>${stats.articleStats['missing-url'] || 0} 条缺失链接</b> 与 <b>${stats.articleStats['source-removed'] || 0} 条原站已删除</b> 待核对`);
    }

    const verifiedPct = stats.totalMentors ? Math.round((stats.verifiedMentors / stats.totalMentors) * 100) : 0;
    const fullNews = stats.articleStats?.full || 0;
    const fullPct = stats.newsTotal ? Math.round((fullNews / stats.newsTotal) * 100) : 0;

    return `<div class="adm-page">
      <div class="adm-page-head">
        <div>
          <span class="adm-kicker">运营与风控驾驶舱</span>
          <h1>工作台总览</h1>
          <p>当前值守：<strong>${esc(role.name)}</strong>（${esc(role.badge)}） · ${esc(config.dutySchedule)}</p>
        </div>
        <div class="adm-head-actions">
          <a class="adm-btn ghost" href="../app/" target="_blank" rel="noopener">双屏对照 · 打开 /app/ ↗</a>
          ${A.hasPermission('announcement.publish')
            ? `<button type="button" class="adm-btn primary" onclick="admGo('settings','announcements')">＋ 推送全站公告</button>`
            : `<button type="button" class="adm-btn soft" onclick="admOpenRoleHint()">查看当前权限边界</button>`}
        </div>
      </div>

      ${alerts.length ? `<div class="adm-alert-banner">
        <span class="adm-alert-dot"></span>
        <div class="adm-alert-list">${alerts.map(a => `<span>${a}</span>`).join('<i class="adm-sep">·</i>')}</div>
      </div>` : ''}

      <section class="adm-kpi-grid">
        <button type="button" class="adm-kpi-card ${stats.pendingSafety ? 'is-danger' : ''}" onclick="admGo('safety')">
          <div class="adm-kpi-top"><span>待审交易安全线索</span><em>${stats.highRiskSafety} 条高风险</em></div>
          <strong class="adm-num">${stats.pendingSafety}</strong>
          <small>含举报、规则命中与申诉复核（非普通客服）</small>
        </button>
        <button type="button" class="adm-kpi-card ${stats.pendingMentors ? 'is-warn' : ''}" onclick="admGo('mentors')">
          <div class="adm-kpi-top"><span>待核验服务者资料</span><em>核验率 ${verifiedPct}%</em></div>
          <strong class="adm-num">${stats.pendingMentors}</strong>
          <small>共 ${stats.totalMentors} 位入驻 · ${stats.verifiedMentors} 已核验 · ${stats.pausedMentors} 暂停接单</small>
        </button>
        <button type="button" class="adm-kpi-card ${stats.openDisputes ? 'is-danger' : ''}" onclick="admGo('orders')">
          <div class="adm-kpi-top"><span>订单异常与待结算</span><em>${stats.refundPending} 笔待退款</em></div>
          <strong class="adm-num">${stats.openDisputes}</strong>
          <small>担保托管 ${fmtYuan(stats.escrowAmount)} · 待结算 ${fmtYuan(stats.pendingSettlementAmount)}</small>
        </button>
        <button type="button" class="adm-kpi-card" onclick="admGo('settings','feedback')">
          <div class="adm-kpi-top"><span>待闭环反馈与隐私</span><em>${stats.openPrivacy} 隐私申请</em></div>
          <strong class="adm-num">${stats.openFeedback + stats.openPrivacy}</strong>
          <small>用户反馈 ${stats.openFeedback} 条 · 撤回授权/更正 ${stats.openPrivacy} 条</small>
        </button>
      </section>

      <div class="adm-two-col">
        <section class="adm-card">
          <div class="adm-card-head">
            <div><h2>平台运行脉搏</h2><small>实时读取同源双端业务数据（${window.TongluPreview?.enabled ? '样例联调环境' : '空白实测环境'}）</small></div>
            <span class="adm-pill brand">配置 ${esc(config.version)}</span>
          </div>
          <div class="adm-pulse-grid">
            <div class="adm-pulse-item">
              <small>同路集市在售 SKU</small>
              <strong class="adm-num">${stats.onShelfSkus} <span>/ ${stats.totalSkus}</span></strong>
              <p>${stats.flaggedSkus ? `${stats.flaggedSkus} 件触发合规预警` : '全部通过合规词初筛'}</p>
            </div>
            <div class="adm-pulse-item">
              <small>学生开放中需求</small>
              <strong class="adm-num">${stats.openDemands} <span>/ ${stats.totalDemands}</span></strong>
              <p>${stats.longOpenDemands ? `${stats.longOpenDemands} 条超过 48h 未承接` : '需求响应周期正常'}</p>
            </div>
            <div class="adm-pulse-item">
              <small>双轨活跃与历史订单</small>
              <strong class="adm-num">${stats.skuOrdersCount + stats.demandOrdersCount}</strong>
              <p>商品担保 ${stats.skuOrdersCount} 笔 · 需求承接 ${stats.demandOrdersCount} 笔</p>
            </div>
            <div class="adm-pulse-item">
              <small>AI 定位每日配额</small>
              <strong class="adm-num">${config.aiDailyQuota} <span>次/日</span></strong>
              <p>平台服务费率 ${config.platformFeeRate}% · 抽检 ${config.safetySampleRate}%</p>
            </div>
          </div>
          <div class="adm-divider"></div>
          <div class="adm-health-bar-wrap">
            <div class="adm-row-between">
              <b>院校资讯正文直读健康度（V12 快照）</b>
              <span class="adm-num adm-muted">${UI.datasetsReady ? `${fullNews.toLocaleString()} / ${stats.newsTotal.toLocaleString()} 正文完整（${fullPct}%） · ${stats.schoolsCount} 所院校` : '正在后台载入 9,689 条真实院校快照…'}</span>
            </div>
            <div class="adm-progress"><span style="width:${UI.datasetsReady ? fullPct : 35}%"></span></div>
          </div>
        </section>

        <section class="adm-card">
          <div class="adm-card-head">
            <div><h2>近期高敏审计动态</h2><small>仅记录对象编号与状态变更，不留存敏感原文</small></div>
            ${A.hasPermission('audit.view') ? `<button type="button" class="adm-link-btn" onclick="admGo('settings','audit')">完整日志 ›</button>` : `<span class="adm-pill">需系统管理员查看全量</span>`}
          </div>
          <div class="adm-audit-mini">
            ${logs.length ? logs.map(l => `<article class="adm-audit-row">
              <div class="adm-audit-dot"></div>
              <div class="adm-audit-copy">
                <div class="adm-row-between"><b>${esc(l.action)}</b><time>${esc(fmtTime(l.at))}</time></div>
                <small>${esc(l.roleName)} · 对象 <code>${esc(l.targetId)}</code></small>
                <p>${esc(l.beforeSummary)} → ${esc(l.afterSummary)}</p>
              </div>
            </article>`).join('') : '<p class="adm-empty-inline">暂无操作审计记录。</p>'}
          </div>
        </section>
      </div>

      <section class="adm-card">
        <div class="adm-card-head">
          <div><h2>岗位职责与最小权限矩阵</h2><small>点击任意岗位可切换当前值守视角，查看对应路由与操作权限边界</small></div>
        </div>
        <div class="adm-role-matrix">
          ${A.ROLES.map(r => `<article class="adm-rm-item ${r.id === role.id ? 'is-current' : ''}">
            <div class="adm-row-between"><b>${esc(r.name)}</b><span class="adm-pill ${r.id === role.id ? 'brand' : ''}">${r.id === role.id ? '当前值守' : esc(r.badge)}</span></div>
            <p>${esc(r.desc)}</p>
            <div class="adm-rm-forbid">禁止：${esc(r.forbidden.slice(0, 2).join(' · '))}</div>
            ${r.id !== role.id ? `<button type="button" class="adm-btn ghost xs" onclick="admSwitchRole('${esc(r.id)}')">切换至此岗位</button>` : ''}
          </article>`).join('')}
        </div>
      </section>
    </div>`;
  }

  /* ================= 模块 2：交易安全审核中心（三栏分屏） ================= */
  function renderSafety() {
    if (!A.canAccessModule('safety')) return renderAccessDenied('safety');
    const clues = A.listSafetyClues();
    const canReadContext = A.hasPermission('safety.view_context');
    const canDecide = A.hasPermission('safety.decide');
    const canEscalate = A.hasPermission('safety.escalate_action');

    const filtered = clues.filter(c => {
      if (UI.safetyStatus === 'active' && !['pending', 'reviewing', 'appealing'].includes(c.status)) return false;
      if (UI.safetyStatus === 'appealing' && c.status !== 'appealing') return false;
      if (UI.safetyStatus === 'resolved' && c.status !== 'resolved') return false;
      if (UI.safetyRisk !== 'all' && c.risk !== UI.safetyRisk) return false;
      return true;
    });

    if (!UI.selectedClueId || !clues.some(c => c.id === UI.selectedClueId)) {
      UI.selectedClueId = filtered[0]?.id || clues[0]?.id || '';
    }
    const active = clues.find(c => c.id === UI.selectedClueId) || null;
    const inspected = active ? UI.inspectedClues[active.id] : null;

    const riskBadge = (r) => r === 'high' ? '<span class="adm-pill danger">高风险</span>' : r === 'medium' ? '<span class="adm-pill warn">中风险</span>' : '<span class="adm-pill">低风险·防误报</span>';
    const statusLabel = (s) => ({ pending: '待审核', reviewing: '审核中', appealing: '申诉复核中', resolved: '已结案' }[s] || s);

    return `<div class="adm-page">
      <div class="adm-page-head">
        <div>
          <span class="adm-kicker">交易安全风控</span>
          <h1>交易安全审核中心</h1>
          <p>专职处理外部联系方式、二维码与疑似私下交易线索；<strong>不承担普通咨询客服职责，无权直接执行退款</strong>。</p>
        </div>
        <div class="adm-seg">
          <button type="button" class="${UI.safetyStatus === 'active' ? 'active' : ''}" onclick="admSetFilter('safetyStatus','active')">待办队列 (${clues.filter(c => c.status !== 'resolved').length})</button>
          <button type="button" class="${UI.safetyStatus === 'appealing' ? 'active' : ''}" onclick="admSetFilter('safetyStatus','appealing')">申诉复核 (${clues.filter(c => c.status === 'appealing').length})</button>
          <button type="button" class="${UI.safetyStatus === 'resolved' ? 'active' : ''}" onclick="admSetFilter('safetyStatus','resolved')">已结案 (${clues.filter(c => c.status === 'resolved').length})</button>
          <button type="button" class="${UI.safetyStatus === 'all' ? 'active' : ''}" onclick="admSetFilter('safetyStatus','all')">全部</button>
        </div>
      </div>

      ${!canReadContext ? `<div class="adm-notice warn">
        <b>最小权限隔离提示</b>：当前岗位为「${esc(A.currentRole().name)}」，仅可查看线索摘要与处理升级限制申请，<strong>不可直接查阅私人聊天上下文原文</strong>。如需审看上下文，请切换至「交易安全审核员」。
        <button type="button" class="adm-btn ghost xs" onclick="admSwitchRole('safety_reviewer','safety')">切为交易安全审核员</button>
      </div>` : ''}

      <div class="adm-safety-board">
        <aside class="adm-card adm-safety-list">
          <div class="adm-filter-mini">
            ${[['all', '全部风险'], ['high', '高风险'], ['medium', '中风险'], ['low', '低风险']].map(([k, l]) =>
              `<button type="button" class="${UI.safetyRisk === k ? 'active' : ''}" onclick="admSetFilter('safetyRisk','${k}')">${l}</button>`
            ).join('')}
          </div>
          <div class="adm-clue-scroll">
            ${filtered.length ? filtered.map(c => `<button type="button" class="adm-clue-item ${active?.id === c.id ? 'active' : ''}" onclick="admSelectClue('${esc(c.id)}')">
              <div class="adm-row-between"><code>${esc(c.id)}</code>${riskBadge(c.risk)}</div>
              <b>${esc(c.type)}</b>
              <p>${esc(c.studentName)} ↔ ${esc(c.providerName)} · ${esc(c.sourceLabel)}</p>
              <div class="adm-row-between"><span class="adm-status-dot is-${esc(c.status)}">${statusLabel(c.status)}</span><time>${esc(fmtTime(c.createdAt))}</time></div>
            </button>`).join('') : '<div class="adm-empty-box">当前筛选条件下没有安全线索。</div>'}
          </div>
        </aside>

        <section class="adm-card adm-safety-context">
          ${active ? `
            <div class="adm-card-head">
              <div>
                <div class="adm-inline-tags"><code>${esc(active.id)}</code>${riskBadge(active.risk)}<span class="adm-pill">${esc(active.sourceLabel)}</span><span class="adm-pill brand">${statusLabel(active.status)}</span></div>
                <h2 style="margin-top:8px">${esc(active.type)}</h2>
              </div>
              <span class="adm-muted adm-num">SLA ${active.slaMinutes || 60} 分钟</span>
            </div>
            <div class="adm-summary-strip">
              <div><span>涉及双方</span><b>${esc(active.studentName)}（学生） ↔ ${esc(active.providerName)}（服务者）</b></div>
              <div><span>线索摘要</span><b>${esc(active.hitSummary)}</b></div>
            </div>
            ${active.officialHint ? `<div class="adm-notice ok"><b>防误报辅助提示：</b>${esc(active.officialHint)}</div>` : ''}

            ${canReadContext ? (inspected ? `
              <div class="adm-watermark-bar"><span>🛡 查阅已记入审计日志 · 仅展示线索前后限定上下文（非全库）</span><span>当前职位：${esc(A.currentRole().name)}</span></div>
              <div class="adm-chat-replay">
                ${inspected.context.map(m => `<article class="adm-replay-msg ${m.flagged ? 'is-flagged' : ''} ${m.hiddenByAdmin ? 'is-hidden' : ''}">
                  <div class="adm-row-between"><b>${esc(m.sender)}</b><time>${esc(fmtTime(m.at))}</time></div>
                  <p>${esc(m.text)}</p>
                  ${m.flagged ? '<small class="adm-flag-tag">▲ 触发交易安全线索</small>' : ''}
                  ${m.hiddenByAdmin ? '<small class="adm-hidden-tag">已对用户隐藏展示</small>' : ''}
                </article>`).join('')}
              </div>
              ${active.attachment ? `<div class="adm-attach-preview">
                <div class="adm-attach-thumb"><span>二维码特征区</span><small>水印：${esc(A.currentRole().name)} · 仅审核查阅</small></div>
                <div><b>${esc(active.attachment.name)}</b><p>${esc(active.attachment.detected)}</p><small>${esc(active.attachment.type)} · ${esc(active.attachment.size)} · 禁止下载外传</small></div>
              </div>` : ''}
            ` : `
              <div class="adm-context-gate">
                <b>限定会话上下文未展开</b>
                <p>依据隐私保护规范，查看会话上下文与图片附件前须显式确认，本次查阅将自动写入审计日志（仅记线索编号，不转储原文）。</p>
                <button type="button" class="adm-btn primary" onclick="admInspectClue('${esc(active.id)}')">查阅线索上下文（留痕审计）</button>
              </div>
            `) : `
              <div class="adm-context-gate">
                <b>上下文已按岗位权限隔离</b>
                <p>当前「${esc(A.currentRole().name)}」不可阅读私人聊天原文，仅可复核已升级的高权限限制请求。</p>
              </div>
            `}
          ` : '<div class="adm-empty-box">请在左侧选择一条交易安全线索开始审核。</div>'}
        </section>

        <aside class="adm-card adm-safety-decision">
          ${active ? renderSafetyDecisionPanel(active, canDecide, canEscalate) : '<div class="adm-empty-box">选择线索后在此提交审核决定。</div>'}
        </aside>
      </div>
    </div>`;
  }

  function renderSafetyDecisionPanel(active, canDecide, canEscalate) {
    if (active.status === 'appealing' && active.appeal) {
      return `<h2>申诉复核裁决</h2>
        <div class="adm-kv-box">
          <div><span>原处置结论</span><b>${esc(active.decision?.label || '—')}</b></div>
          <div><span>原审核员</span><b>${esc(active.decision?.by || '—')}</b></div>
          <div><span>原依据</span><b>${esc(active.decision?.reason || '—')}</b></div>
        </div>
        <div class="adm-notice warn" style="margin-top:12px">
          <b>当事人申诉（${esc(active.appeal.by)}）</b>
          <p style="margin-top:4px">${esc(active.appeal.text)}</p>
        </div>
        ${A.hasPermission('safety.appeal_review') ? `
          <form class="adm-form" onsubmit="admSubmitAppeal(event,'${esc(active.id)}')">
            <label><span>复核结论</span>
              <select name="overturn">
                <option value="true">纠正误判 · 恢复消息显示并撤回记录</option>
                <option value="false">维持原判 · 确认违规并关闭申诉</option>
              </select>
            </label>
            <label><span>复核依据（必填，将同步告知当事人）</span>
              <textarea name="reason" rows="4" minlength="4" required placeholder="例如：已核对目标高校官网研招办公示邮箱，确属官方公开联系渠道，判定误报并恢复。"></textarea>
            </label>
            <button type="submit" class="adm-btn primary block">提交申诉复核结果</button>
          </form>
        ` : `<p class="adm-muted" style="margin-top:12px">请切换至「交易安全审核员」执行申诉复核。</p>`}`;
    }

    if (active.status === 'resolved' && active.decision) {
      return `<h2>已结案处置记录</h2>
        <div class="adm-kv-box">
          <div><span>最终结论</span><b>${esc(active.decision.label)}</b></div>
          <div><span>对应条款</span><b>${esc(active.decision.clause)}</b></div>
          <div><span>审核人</span><b>${esc(active.decision.by)}</b></div>
          <div><span>处置时间</span><b>${esc(fmtTime(active.decision.at))}</b></div>
          <div><span>处置说明</span><b>${esc(active.decision.reason)}</b></div>
        </div>
        ${active.appeal ? `<div class="adm-notice ok" style="margin-top:12px"><b>申诉复核：</b>${active.appeal.status === 'overturned' ? '已纠正误判并恢复' : '维持原判'} · ${esc(active.appeal.reviewNote)}</div>` : ''}
        <p class="adm-footnote">审核记录不可删除，相关通知与申诉入口已同步发送至双方消息中心。</p>`;
    }

    if (active.escalated && canEscalate && !canDecide) {
      return `<h2>高权限升级处置</h2>
        <p class="adm-muted">审核员已将该线索转交系统管理员，请决定是否暂停涉事服务者接单权限（不影响已承诺订单）。</p>
        <form class="adm-form" onsubmit="admSubmitSafetyDecision(event,'${esc(active.id)}')">
          <input type="hidden" name="action" value="escalate_suspend" />
          <input type="hidden" name="clause" value="平台交易安全高权限限制条款 §4.1" />
          <label><span>高权限处置说明（必填）</span>
            <textarea name="reason" rows="4" minlength="4" required placeholder="写明限制依据与恢复条件…"></textarea>
          </label>
          <button type="submit" class="adm-btn danger block">确认限制接单并隐藏违规消息</button>
        </form>`;
    }

    if (!canDecide) {
      return `<h2>处置决策台</h2><p class="adm-muted">当前岗位无权提交交易安全处置。请切换为「交易安全审核员」。</p>`;
    }

    return `<h2>审核处置决策</h2>
      <p class="adm-muted">所有处罚必须对应具体事实；若为高校招办电话等公开信息，请直接判为正常放行。</p>
      <form class="adm-form" onsubmit="admSubmitSafetyDecision(event,'${esc(active.id)}')">
        <label><span>处置动作</span>
          <select name="action">
            <option value="normal_release">判为正常（误报放行）</option>
            <option value="send_warning">发送站内合规提醒</option>
            <option value="request_explain">要求当事人 24h 内补充说明</option>
            <option value="hide_message">隐藏问题消息 / 附件（同步双端）</option>
            <option value="escalate_review">转交系统管理员高权限限制</option>
          </select>
        </label>
        <label><span>适用规范条款</span>
          <select name="clause">
            <option value="高校公开信息 / 正常交流（非违规）">高校公开信息 / 正常交流（误报）</option>
            <option value="交易安全规范 §3.1 禁止站外联系方式导流">§3.1 禁止站外联系方式导流</option>
            <option value="交易安全规范 §3.2 禁止诱导私下转账付款">§3.2 禁止诱导私下转账付款</option>
            <option value="交易安全规范 §3.3 禁止发送个人社交/收款二维码">§3.3 禁止发送个人社交/收款二维码</option>
          </select>
        </label>
        <label><span>具体事实与处置理由（必填）</span>
          <textarea name="reason" rows="4" minlength="4" required placeholder="请描述具体核查依据；非误报处置将同步通知当事人并附申诉入口…"></textarea>
        </label>
        <button type="submit" class="adm-btn primary block">提交审核结论并留痕</button>
      </form>
      <p class="adm-footnote">红线提醒：审核员不可在此直接退款；若涉及资金争议请转交订单售后处理员。</p>`;
  }

  /* ================= 模块 3：服务者资质核验与供给管理 ================= */
  function renderMentors() {
    if (!A.canAccessModule('mentors')) return renderAccessDenied('mentors');
    const mentors = A.listMentors();
    const q = UI.mentorQuery.trim().toLowerCase();
    const filtered = mentors.filter(m => {
      if (UI.mentorFilter === 'pending' && m.verification.status !== 'pending') return false;
      if (UI.mentorFilter === 'verified' && m.verification.status !== 'verified') return false;
      if (UI.mentorFilter === 'rejected' && m.verification.status !== 'rejected') return false;
      if (UI.mentorFilter === 'paused' && m.accepting) return false;
      if (q && ![m.name, m.school, m.major, m.discipline, m.destination, m.specialty].join(' ').toLowerCase().includes(q)) return false;
      return true;
    });

    const badge = (v) => {
      if (v.status === 'verified') return `<span class="adm-pill ok">平台已核验 · ${(v.scopes || []).join('·') || '学历'}</span>`;
      if (v.status === 'rejected') return `<span class="adm-pill danger">待补件（已驳回）</span>`;
      return `<span class="adm-pill warn">本人申报 · 待核验</span>`;
    };

    return `<div class="adm-page">
      <div class="adm-page-head">
        <div>
          <span class="adm-kicker">供给与资质核验</span>
          <h1>服务者资质核验与供给管理</h1>
          <p>公开履历与学历原件隔离管理；核验通过后同步更新学生端可信范围（仍明示不构成录取保证）。</p>
        </div>
        <div class="adm-seg">
          <button type="button" class="${UI.mentorFilter === 'all' ? 'active' : ''}" onclick="admSetFilter('mentorFilter','all')">全部 (${mentors.length})</button>
          <button type="button" class="${UI.mentorFilter === 'pending' ? 'active' : ''}" onclick="admSetFilter('mentorFilter','pending')">待核验 (${mentors.filter(m => m.verification.status === 'pending').length})</button>
          <button type="button" class="${UI.mentorFilter === 'verified' ? 'active' : ''}" onclick="admSetFilter('mentorFilter','verified')">已核验 (${mentors.filter(m => m.verification.status === 'verified').length})</button>
          <button type="button" class="${UI.mentorFilter === 'rejected' ? 'active' : ''}" onclick="admSetFilter('mentorFilter','rejected')">待补件 (${mentors.filter(m => m.verification.status === 'rejected').length})</button>
          <button type="button" class="${UI.mentorFilter === 'paused' ? 'active' : ''}" onclick="admSetFilter('mentorFilter','paused')">已暂停 (${mentors.filter(m => !m.accepting).length})</button>
        </div>
      </div>

      <div class="adm-toolbar">
        <input class="adm-input" type="search" placeholder="搜索服务者姓名、本科院校、专业或升学去向…" value="${esc(UI.mentorQuery)}" oninput="admSetInput('mentorQuery',this.value)" />
        <span class="adm-muted">共 ${filtered.length} 位服务者 · 与服务者端实时同步</span>
      </div>

      <section class="adm-card adm-table-card">
        <table class="adm-table">
          <thead>
            <tr>
              <th>服务者与教育背景</th>
              <th>学科与核心能力</th>
              <th>核验材料与状态</th>
              <th>当前负荷 / SKU</th>
              <th>接单状态</th>
              <th class="adm-ta-right">操作</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.length ? filtered.map(m => `<tr>
              <td>
                <div class="adm-person-cell">
                  <span class="adm-avatar">${esc(m.name.slice(0, 1))}</span>
                  <div>
                    <b>${esc(m.name)}</b>
                    <small>${esc([m.school, m.major].filter(Boolean).join(' · ') || '院校待补充')}</small>
                    <small class="adm-subline">去向：${esc(m.destination || '未填写')}</small>
                  </div>
                </div>
              </td>
              <td>
                <span class="adm-pill">${esc(m.discipline)}</span>
                <div class="adm-tag-wrap">${(m.capabilities || []).slice(0, 3).map(c => `<span class="adm-mini-tag">${esc(c)}</span>`).join('')}</div>
              </td>
              <td>
                ${badge(m.verification)}
                <small class="adm-subline">${m.educationProof?.name ? `📎 ${esc(m.educationProof.name)}` : '未上传学历证明'}${m.certFiles.length ? ` · +${m.certFiles.length} 份证书` : ''}</small>
              </td>
              <td class="adm-num">
                <b>${m.activeLoad} / ${m.slotsLimit} 人</b>
                <small class="adm-subline">在售 ${m.onShelfSkuCount}/${m.skuCount} 件 · 完成 ${m.completedCount} 单</small>
              </td>
              <td class="adm-nowrap">
                <span class="adm-pill ${m.accepting ? 'ok' : 'danger'}">${m.accepting ? '正常接单' : m.adminSuspended ? '平台限制接单' : '自主暂停接单'}</span>
              </td>
              <td class="adm-ta-right adm-nowrap">
                <button type="button" class="adm-btn ${m.verification.status === 'pending' ? 'primary' : 'ghost'} xs" onclick="admOpenDrawer('mentor','${esc(m.mentorId)}')">${m.verification.status === 'pending' ? '核验资料' : '详情治理'}</button>
              </td>
            </tr>`).join('') : `<tr><td colspan="6" class="adm-empty-cell">没有匹配的服务者记录。</td></tr>`}
          </tbody>
        </table>
      </section>
    </div>`;
  }

  /* ================= 模块 4：同路集市与学生需求治理 ================= */
  function renderMarket() {
    if (!A.canAccessModule('market')) return renderAccessDenied('market');
    const skus = A.listSkusWithCompliance();
    const demands = A.listDemandsWithCheck();

    return `<div class="adm-page">
      <div class="adm-page-head">
        <div>
          <span class="adm-kicker">集市与需求治理</span>
          <h1>集市与需求治理</h1>
          <p>实时治理双端共享 SKU 与匿名需求池；强制下架与二次脱敏立即同步至学生端与服务者端。</p>
        </div>
        <div class="adm-seg">
          <button type="button" class="${UI.marketTab === 'skus' ? 'active' : ''}" onclick="admSetFilter('marketTab','skus')">同路集市商品 (${skus.length})</button>
          <button type="button" class="${UI.marketTab === 'demands' ? 'active' : ''}" onclick="admSetFilter('marketTab','demands')">学生匿名需求 (${demands.length})</button>
        </div>
      </div>

      ${UI.marketTab === 'skus' ? renderMarketSkus(skus) : renderMarketDemands(demands)}
    </div>`;
  }

  function renderMarketSkus(skus) {
    const filtered = skus.filter(s => {
      if (UI.skuFilter === 'on_shelf') return s.status === 'on_shelf';
      if (UI.skuFilter === 'off_shelf') return s.status !== 'on_shelf';
      if (UI.skuFilter === 'flagged') return !!s.complianceAlert || !!s.adminOffShelfReason;
      return true;
    });
    return `<div class="adm-toolbar">
      <div class="adm-chip-row">
        ${[['all', `全部 (${skus.length})`], ['on_shelf', `在售 (${skus.filter(s => s.status === 'on_shelf').length})`], ['off_shelf', `已下架 (${skus.filter(s => s.status !== 'on_shelf').length})`], ['flagged', `合规预警/强下 (${skus.filter(s => s.complianceAlert || s.adminOffShelfReason).length})`]].map(([k, l]) =>
          `<button type="button" class="adm-chip ${UI.skuFilter === k ? 'active' : ''}" onclick="admSetFilter('skuFilter','${k}')">${l}</button>`
        ).join('')}
      </div>
      <span class="adm-muted">合规红线：严禁代写、保录、包过、买卖论文或承诺录取结果</span>
    </div>
    <section class="adm-card adm-table-card">
      <table class="adm-table">
        <thead>
          <tr>
            <th>服务商品信息</th>
            <th>发布服务者</th>
            <th>分类与学科</th>
            <th>价格 / 名额</th>
            <th>状态与合规检查</th>
            <th class="adm-ta-right">治理操作</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.length ? filtered.map(s => `<tr>
            <td>
              <b>${esc(s.title)}${s.featured ? ' <span class="adm-pill brand">平台精选</span>' : ''}</b>
              <small class="adm-subline">${esc(s.subtitle.slice(0, 68))}${s.subtitle.length > 68 ? '…' : ''}</small>
              <small class="adm-subline">${esc(s.deliveryCycle)} · ${esc(s.serviceMode)}</small>
            </td>
            <td class="adm-nowrap">
              <b>${esc(s.providerName)}</b>
              <small class="adm-subline">${s.mentorVerified === 'verified' ? '✓ 已核验' : '待核验'} · ${s.mentorAccepting ? '接单中' : '已暂停'}</small>
            </td>
            <td class="adm-nowrap"><span class="adm-pill">${esc(s.categoryLabel)}</span> <span class="adm-mini-tag">${esc(s.discipline)}</span></td>
            <td class="adm-num"><b>${fmtYuan(s.price)}</b><small class="adm-subline">余 ${s.capacityLeft} 名额 · 已售 ${s.salesCount || 0}</small></td>
            <td class="adm-nowrap">
              <span class="adm-pill ${s.adminOffShelfReason ? 'danger' : s.status === 'on_shelf' ? 'ok' : ''}">${s.adminOffShelfReason ? '平台强制下架' : s.status === 'on_shelf' ? '在售中' : '已下架'}</span>
              ${s.complianceAlert ? `<small class="adm-subline adm-text-danger">⚠ ${esc(s.complianceAlert)}</small>` : ''}
              ${s.adminOffShelfReason ? `<small class="adm-subline adm-text-danger">原因：${esc(s.adminOffShelfReason)}</small>` : ''}
            </td>
            <td class="adm-ta-right adm-nowrap">
              <div class="adm-btn-group">
                ${s.status === 'on_shelf'
                  ? `<button type="button" class="adm-btn ghost xs" onclick="admModerateSkuQuick('${esc(s.id)}','toggle_feature')">${s.featured ? '取消精选' : '设为精选'}</button>
                     <button type="button" class="adm-btn danger-soft xs" onclick="admOpenModal('force_off_sku','${esc(s.id)}','强制下架服务商品')">强制下架</button>`
                  : `<button type="button" class="adm-btn soft xs" onclick="admModerateSkuQuick('${esc(s.id)}','restore')">恢复上架</button>`}
              </div>
            </td>
          </tr>`).join('') : `<tr><td colspan="6" class="adm-empty-cell">当前筛选条件下没有商品记录。</td></tr>`}
        </tbody>
      </table>
    </section>`;
  }

  function renderMarketDemands(demands) {
    const filtered = demands.filter(d => {
      if (UI.demandFilter === 'open') return d.status === 'published' && d.acceptStatus === 'open';
      if (UI.demandFilter === 'long_open') return d.longOpen;
      if (UI.demandFilter === 'risk') return d.hasContactLeak || d.hasComplianceRisk;
      return true;
    });
    const statusPill = (d) => {
      if (d.status === 'withdrawn') return '<span class="adm-pill danger">已下架/撤回</span>';
      if (d.acceptStatus === 'completed') return '<span class="adm-pill ok">已完成</span>';
      if (d.acceptStatus === 'accepted') return '<span class="adm-pill brand">已被承接</span>';
      return '<span class="adm-pill warn">待承接</span>';
    };
    return `<div class="adm-toolbar">
      <div class="adm-chip-row">
        ${[['all', `全部 (${demands.length})`], ['open', `待承接 (${demands.filter(d => d.status === 'published' && d.acceptStatus === 'open').length})`], ['long_open', `超 48h 未承接 (${demands.filter(d => d.longOpen).length})`], ['risk', `隐私/合规预警 (${demands.filter(d => d.hasContactLeak || d.hasComplianceRisk).length})`]].map(([k, l]) =>
          `<button type="button" class="adm-chip ${UI.demandFilter === k ? 'active' : ''}" onclick="admSetFilter('demandFilter','${k}')">${l}</button>`
        ).join('')}
      </div>
      <span class="adm-muted">匿名展示保护学生隐私；超 48h 未承接需求可定向推送服务者提醒</span>
    </div>
    <section class="adm-card adm-table-card">
      <table class="adm-table">
        <thead>
          <tr>
            <th>匿名需求内容</th>
            <th>背景与学科</th>
            <th>状态与承接方</th>
            <th>巡检标记</th>
            <th class="adm-ta-right">治理操作</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.length ? filtered.map(d => `<tr>
            <td>
              <b>${esc((d.categories || []).join(' · ') || '保研需求')}</b>
              <p class="adm-desc-clamp">${esc(d.description)}</p>
              <small class="adm-subline">发布于 ${esc(fmtTime(d.createdAt))} · 期望 ${esc(d.expectedTime || '待定')}</small>
            </td>
            <td>
              <span class="adm-pill">${esc(d.discipline || '通用学科')}</span>
              <small class="adm-subline">${esc([d.grade, d.major].filter(Boolean).join(' · ') || '未填专业')}</small>
            </td>
            <td>
              ${statusPill(d)}
              <small class="adm-subline">${d.acceptedBy?.mentorName ? `承接人：${esc(d.acceptedBy.mentorName)}` : '暂无承接服务者'}</small>
            </td>
            <td>
              ${d.hasContactLeak ? '<span class="adm-pill danger">疑似联系方式泄露</span>' : ''}
              ${d.hasComplianceRisk ? '<span class="adm-pill danger">违规诉求词</span>' : ''}
              ${d.longOpen ? '<span class="adm-pill warn">等待 &gt; 48h</span>' : ''}
              ${!d.hasContactLeak && !d.hasComplianceRisk && !d.longOpen ? '<span class="adm-muted">巡检正常</span>' : ''}
              ${d.adminNote ? `<small class="adm-subline">${esc(d.adminNote)}</small>` : ''}
            </td>
            <td class="adm-ta-right">
              <div class="adm-btn-group">
                ${d.hasContactLeak ? `<button type="button" class="adm-btn soft xs" onclick="admModerateDemandQuick('${esc(d.id)}','mask_privacy')">二次脱敏</button>` : ''}
                ${d.status === 'published' && d.acceptStatus === 'open' ? `<button type="button" class="adm-btn ghost xs" onclick="admModerateDemandQuick('${esc(d.id)}','boost_match')">定向撮合</button>` : ''}
                ${d.status === 'published' ? `<button type="button" class="adm-btn danger-soft xs" onclick="admOpenModal('withdraw_demand','${esc(d.id)}','下架违规学生需求')">下架</button>` : ''}
              </div>
            </td>
          </tr>`).join('') : `<tr><td colspan="5" class="adm-empty-cell">当前筛选条件下没有学生需求。</td></tr>`}
        </tbody>
      </table>
    </section>`;
  }

  /* ================= 模块 5：双轨订单、担保托管与财务结算 ================= */
  function renderOrders(stats) {
    if (!A.canAccessModule('orders')) return renderAccessDenied('orders');
    const { skuOrders, demandOrders, disputes } = A.listAllOrders();
    const isFinance = A.hasPermission('finance.view_ledger');
    const canArbitrate = A.hasPermission('order.dispute_handle');

    return `<div class="adm-page">
      <div class="adm-page-head">
        <div>
          <span class="adm-kicker">担保订单与资金隔离</span>
          <h1>订单与担保财务管理</h1>
          <p>订单仲裁与财务打款实行<strong>双岗分离</strong>：售后专员核实履约并提交审批，财务结算员独立复核执行放款与退款。</p>
        </div>
        <div class="adm-seg">
          <button type="button" class="${UI.ordersTab === 'disputes' ? 'active' : ''}" onclick="admSetFilter('ordersTab','disputes')">异常与争议 (${disputes.length})</button>
          <button type="button" class="${UI.ordersTab === 'sku' ? 'active' : ''}" onclick="admSetFilter('ordersTab','sku')">商品担保单 (${skuOrders.length})</button>
          <button type="button" class="${UI.ordersTab === 'demands' ? 'active' : ''}" onclick="admSetFilter('ordersTab','demands')">需求承接单 (${demandOrders.length})</button>
          <button type="button" class="${UI.ordersTab === 'finance' ? 'active' : ''}" onclick="admSetFilter('ordersTab','finance')">${isFinance ? '财务对账结算' : '🔒 财务结算'}</button>
        </div>
      </div>

      ${UI.ordersTab === 'disputes' ? renderDisputesTab(disputes, canArbitrate, isFinance)
        : UI.ordersTab === 'sku' ? renderSkuOrdersTab(skuOrders, isFinance)
        : UI.ordersTab === 'demands' ? renderDemandOrdersTab(demandOrders)
        : renderFinanceTab(skuOrders, disputes, stats, isFinance)}
    </div>`;
  }

  function renderDisputesTab(disputes, canArbitrate, isFinance) {
    const badge = (s) => ({ open: '<span class="adm-pill danger">待售后仲裁</span>', refund_pending: '<span class="adm-pill warn">待财务打款退款</span>', refunded: '<span class="adm-pill ok">已完成退款</span>', resolved: '<span class="adm-pill ok">已闭环</span>' }[s] || `<span class="adm-pill">${esc(s)}</span>`);
    return `<div class="adm-dispute-grid">
      ${disputes.length ? disputes.map(d => `<article class="adm-card adm-dispute-card">
        <div class="adm-row-between">
          <div class="adm-inline-tags"><code>${esc(d.id)}</code><span class="adm-pill brand">${esc(d.kindLabel)}</span>${badge(d.status)}</div>
          <strong class="adm-num adm-price">${fmtYuan(d.amount)}</strong>
        </div>
        <h3 style="margin-top:10px">关联单号：${esc(d.orderNo)} · ${esc(d.studentName)} ↔ ${esc(d.providerName)}</h3>
        <p class="adm-muted" style="margin-top:6px">${esc(d.summary)}</p>
        <div class="adm-snapshot-box">
          <div><span>下单方案快照（不可篡改）</span><b>${esc(d.proposalSnapshot)}</b></div>
          <div><span>交付文件历史版本</span><b>${d.deliveryVersions.length ? esc(d.deliveryVersions.join(' / ')) : '尚未上传交付文件'}</b></div>
        </div>
        ${d.resolution ? `<div class="adm-notice ${d.status === 'refunded' ? 'ok' : 'warn'}" style="margin-top:10px"><b>仲裁记录：</b>${esc(d.resolution.label)} — ${esc(d.resolution.note)}（${esc(d.resolution.by)} · ${esc(fmtTime(d.resolution.at))}）</div>` : ''}
        ${d.refundedAt ? `<div class="adm-notice ok" style="margin-top:8px"><b>财务退款回执：</b>${esc(d.refundNote)}（${esc(d.refundedBy)} · ${esc(fmtTime(d.refundedAt))}）</div>` : ''}
        <div class="adm-card-foot">
          <time class="adm-muted">发起于 ${esc(fmtTime(d.createdAt))}</time>
          <div class="adm-btn-group">
            ${d.status === 'open' && canArbitrate ? `<button type="button" class="adm-btn primary xs" onclick="admOpenModal('arbitrate_dispute','${esc(d.id)}','提交争议仲裁结论')">仲裁处理</button>` : ''}
            ${d.status === 'open' && !canArbitrate ? `<span class="adm-muted">需「订单与售后处理员」仲裁</span>` : ''}
            ${d.status === 'refund_pending' && isFinance ? `<button type="button" class="adm-btn danger xs" onclick="admOpenModal('execute_refund','${esc(d.id)}','财务复核并执行退款')">财务确认退款</button>` : ''}
            ${d.status === 'refund_pending' && !isFinance ? `<button type="button" class="adm-btn ghost xs" onclick="admSwitchRole('finance_officer','orders')">切为财务结算员打款</button>` : ''}
          </div>
        </div>
      </article>`).join('') : '<div class="adm-card adm-empty-box">当前没有订单异常或争议工单。</div>'}
    </div>`;
  }

  function renderSkuOrdersTab(skuOrders, isFinance) {
    const stPill = (o) => {
      if (o.status === 'refunded') return '<span class="adm-pill danger">已退款</span>';
      if (o.settlementStatus === 'settled') return '<span class="adm-pill ok">已验收 · 已结算</span>';
      if (o.status === 'completed') return '<span class="adm-pill brand">已验收 · 待结算</span>';
      return '<span class="adm-pill warn">已拍下 · 担保托管中</span>';
    };
    return `<section class="adm-card adm-table-card">
      <table class="adm-table">
        <thead>
          <tr><th>订单编号与渠道</th><th>服务商品</th><th>学生 / 服务者</th><th>实付金额</th><th>担保与结算状态</th><th class="adm-ta-right">操作</th></tr>
        </thead>
        <tbody>
          ${skuOrders.length ? skuOrders.map(o => `<tr>
            <td class="adm-num"><b>${esc(o.orderNo)}</b><small class="adm-subline">${esc(o.channelLabel)}${o.demoPayment ? ' · 流程体验单' : ''}</small></td>
            <td><b>${esc(o.title)}</b><small class="adm-subline">${esc(o.categoryLabel)} · ${esc(o.deliveryCycle)}</small></td>
            <td>${esc(o.studentName)} → <b>${esc(o.providerName)}</b></td>
            <td class="adm-num"><b>${fmtYuan(o.price)}</b></td>
            <td>${stPill(o)}<small class="adm-subline">${esc(o.escrowNote || '')}</small></td>
            <td class="adm-ta-right">
              <div class="adm-btn-group">
                <button type="button" class="adm-btn ghost xs" onclick="admOpenDrawer('sku_order','${esc(o.id)}')">快照详情</button>
                ${isFinance && o.status === 'completed' && o.settlementStatus !== 'settled' ? `<button type="button" class="adm-btn primary xs" onclick="admFinanceSettle('${esc(o.id)}')">确认结算</button>` : ''}
              </div>
            </td>
          </tr>`).join('') : `<tr><td colspan="6" class="adm-empty-cell">暂无商品担保订单；在 /app/ 下单购买任意服务将实时同步至此。</td></tr>`}
        </tbody>
      </table>
    </section>`;
  }

  function renderDemandOrdersTab(demandOrders) {
    return `<section class="adm-card adm-table-card">
      <table class="adm-table">
        <thead>
          <tr><th>承接编号</th><th>需求与服务类别</th><th>学生 / 学科</th><th>费用与结算</th><th>交付状态</th></tr>
        </thead>
        <tbody>
          ${demandOrders.length ? demandOrders.map(o => `<tr>
            <td class="adm-num"><b>${esc(o.orderNo)}</b><small class="adm-subline">${esc(fmtTime(o.createdAt))}</small></td>
            <td><b>${esc((o.title || '').slice(0, 56))}</b><small class="adm-subline">${esc(o.categoryLabel)}</small></td>
            <td>${esc(o.studentLabel || '匿名学生')}<small class="adm-subline">${esc(o.discipline || '通用学科')}</small></td>
            <td class="adm-num"><b>${o.price == null ? '费用待确认' : fmtYuan(o.price)}</b><small class="adm-subline">${o.paymentStatus === 'settled' ? '已结算' : o.paymentStatus === 'refunded' ? '已退款' : '未付款'}</small></td>
            <td><span class="adm-pill ${o.status === 'completed' ? 'ok' : o.status === 'refunded' ? 'danger' : 'warn'}">${o.status === 'completed' ? '已完成' : o.status === 'refunded' ? '已退款' : '服务中'}</span></td>
          </tr>`).join('') : `<tr><td colspan="5" class="adm-empty-cell">暂无需求承接订单。</td></tr>`}
        </tbody>
      </table>
    </section>`;
  }

  function renderFinanceTab(skuOrders, disputes, stats, isFinance) {
    if (!isFinance) {
      return `<section class="adm-denied-card">
        <h2>财务对账与资金放款仅对「财务结算员」开放</h2>
        <p>依据职责分离原则，订单处理员与运营人员不可直接执行资金结算或打款退款，防止单人闭环资金操作。</p>
        <button type="button" class="adm-btn primary sm" onclick="admSwitchRole('finance_officer','orders')">切换为财务结算员</button>
      </section>`;
    }
    const pendingSettle = skuOrders.filter(o => o.status === 'completed' && o.settlementStatus !== 'settled');
    const pendingRefunds = disputes.filter(d => d.status === 'refund_pending');
    return `<div class="adm-notice warn"><b>环境边界声明：</b>当前为 H5 原型体验期，以下担保台账与结算动作均为本地模拟流程，未接入真实企业商户资金账户。</div>
      <section class="adm-kpi-grid" style="margin-top:14px">
        <article class="adm-kpi-card"><div class="adm-kpi-top"><span>担保托管中</span><em>待学生验收</em></div><strong class="adm-num">${fmtYuan(stats.escrowAmount)}</strong><small>验收前不可放款给服务者</small></article>
        <article class="adm-kpi-card is-warn"><div class="adm-kpi-top"><span>已验收待放款</span><em>${pendingSettle.length} 笔</em></div><strong class="adm-num">${fmtYuan(stats.pendingSettlementAmount)}</strong><small>核对渠道流水后可一键结算</small></article>
        <article class="adm-kpi-card is-ok"><div class="adm-kpi-top"><span>累计已结算</span><em>双轨口径</em></div><strong class="adm-num">${fmtYuan(stats.settledAmount)}</strong><small>仅统计已验收且已结算订单</small></article>
        <article class="adm-kpi-card is-danger"><div class="adm-kpi-top"><span>待执行退款</span><em>${pendingRefunds.length} 笔</em></div><strong class="adm-num">${pendingRefunds.length}</strong><small>已由售后仲裁审批通过</small></article>
      </section>

      <div class="adm-two-col" style="margin-top:16px">
        <section class="adm-card">
          <div class="adm-card-head">
            <div><h2>待放款结算队列</h2><small>仅包含学生已确认验收的担保订单</small></div>
            <button type="button" class="adm-btn ghost xs" onclick="admExportFinanceCsv()">导出对账单 CSV</button>
          </div>
          ${pendingSettle.length ? pendingSettle.map(o => `<div class="adm-fin-row">
            <div><b>${esc(o.orderNo)} · ${esc(o.providerName)}</b><small>${esc(o.title)} · ${esc(o.channelLabel)} (${esc(o.tradeNo || 'DEMO')})</small></div>
            <div class="adm-fin-act"><strong class="adm-num">${fmtYuan(o.price)}</strong><button type="button" class="adm-btn primary xs" onclick="admFinanceSettle('${esc(o.id)}')">确认结算放款</button></div>
          </div>`).join('') : '<p class="adm-empty-inline">当前没有等待放款的已验收订单。</p>'}
        </section>

        <section class="adm-card">
          <div class="adm-card-head"><div><h2>待执行退款打款</h2><small>售后仲裁通过后在此复核打款</small></div></div>
          ${pendingRefunds.length ? pendingRefunds.map(d => `<div class="adm-fin-row">
            <div><b>${esc(d.orderNo)} · ${esc(d.kindLabel)}</b><small>仲裁人：${esc(d.resolution?.by || '—')} · ${esc(d.studentName)}</small></div>
            <div class="adm-fin-act"><strong class="adm-num adm-text-danger">${fmtYuan(d.amount)}</strong><button type="button" class="adm-btn danger xs" onclick="admOpenModal('execute_refund','${esc(d.id)}','财务复核并执行退款')">执行打款退款</button></div>
          </div>`).join('') : '<p class="adm-empty-inline">当前没有待执行的退款单。</p>'}
        </section>
      </div>`;
  }

  /* ================= 模块 6：院校资讯、院校库与内容库 ================= */
  function renderContent() {
    if (!A.canAccessModule('content')) return renderAccessDenied('content');
    loadDatasetsAsync();

    return `<div class="adm-page">
      <div class="adm-page-head">
        <div>
          <span class="adm-kicker">院校资讯与内容库</span>
          <h1>院校资讯与内容库维护</h1>
          <p>时间精度严格按官网原文呈现（<strong>严禁补齐 23:59</strong>），改期自动递增版本并重排已收藏学生提醒。</p>
        </div>
        <div class="adm-seg">
          <button type="button" class="${UI.contentTab === 'notices' ? 'active' : ''}" onclick="admSetFilter('contentTab','notices')">招生通知 (${(window.TL_SCHOOL_NEWS?.items?.length || 9689).toLocaleString()})</button>
          <button type="button" class="${UI.contentTab === 'catalogue' ? 'active' : ''}" onclick="admSetFilter('contentTab','catalogue')">院校库 (${window.TL_SCHOOL_CATALOGUE?.schools?.length || 331})</button>
          <button type="button" class="${UI.contentTab === 'guides' ? 'active' : ''}" onclick="admSetFilter('contentTab','guides')">保研经验库</button>
          <button type="button" class="${UI.contentTab === 'community' ? 'active' : ''}" onclick="admSetFilter('contentTab','community')">经验社区审核</button>
          <button type="button" class="${UI.contentTab === 'training' ? 'active' : ''}" onclick="admSetFilter('contentTab','training')">服务者培训</button>
        </div>
      </div>

      ${UI.contentTab === 'notices' ? renderNoticesTab()
        : UI.contentTab === 'catalogue' ? renderCatalogueTab()
        : UI.contentTab === 'guides' ? renderGuidesTab()
        : UI.contentTab === 'community' ? renderCommunityAuditTab()
        : renderTrainingTab()}
    </div>`;
  }

  function renderNoticesTab() {
    if (!window.TL_SCHOOL_NEWS) {
      return `<div class="adm-card adm-empty-box"><b>正在载入 9,689 条真实公开院校通知快照…</b><p>首次载入需解析 11 MB 离线快照文件，请稍候。</p></div>`;
    }
    const items = window.TL_SCHOOL_NEWS.items || [];
    const artMap = window.TL_NEWS_ARTICLES?.items || {};
    const stats = window.TL_NEWS_ARTICLES?.stats || {};
    const patches = A.getContentStore().noticePatches || {};
    const q = UI.noticeQuery.trim().toLowerCase();

    const filtered = items.filter(n => {
      const artStatus = artMap[n.id]?.status || (n.url ? 'unknown' : 'missing-url');
      if (UI.noticeStatusFilter === 'patched' && !patches[n.id]) return false;
      if (!['all', 'patched'].includes(UI.noticeStatusFilter) && artStatus !== UI.noticeStatusFilter) return false;
      if (q && ![n.title, n.school, n.college, n.category, n.id].join(' ').toLowerCase().includes(q)) return false;
      return true;
    });

    const pageSize = 24;
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const page = Math.min(Math.max(1, UI.noticePage), totalPages);
    const slice = filtered.slice((page - 1) * pageSize, page * pageSize);

    const statusBadge = (st) => ({
      full: '<span class="adm-pill ok">正文完整</span>',
      unavailable: '<span class="adm-pill warn">源站不可达</span>',
      'body-not-found': '<span class="adm-pill warn">未识别正文</span>',
      'access-restricted': '<span class="adm-pill warn">访问受限</span>',
      'source-removed': '<span class="adm-pill danger">原站 404</span>',
      'login-required': '<span class="adm-pill">需登录</span>',
      'missing-url': '<span class="adm-pill danger">缺原文链接</span>'
    }[st] || `<span class="adm-pill">${esc(st)}</span>`);

    const precLabel = (p) => ({ minute: '时刻级', date: '日期级', month: '月份级', historical: '历史年份', unknown: '待公布' }[p] || p || '未标注');

    return `<section class="adm-card adm-sync-strip">
      ${[
        ['all', '全部收录', items.length],
        ['full', '正文直读完整', stats.full || 0],
        ['unavailable', '源站不可达', stats.unavailable || 0],
        ['body-not-found', '未识别正文', stats['body-not-found'] || 0],
        ['source-removed', '原站已删 404', stats['source-removed'] || 0],
        ['missing-url', '链接待补充', stats['missing-url'] || 0],
        ['patched', '后台已校准版本', Object.keys(patches).length]
      ].map(([k, l, num]) => `<button type="button" class="adm-sync-chip ${UI.noticeStatusFilter === k ? 'active' : ''}" onclick="admSetNoticeStatus('${k}')"><small>${l}</small><strong class="adm-num">${Number(num).toLocaleString()}</strong></button>`).join('')}
    </section>

    <div class="adm-toolbar">
      <input class="adm-input" type="search" placeholder="搜索高校名称、学院、公告标题或通知 ID（覆盖 9,689 条）…" value="${esc(UI.noticeQuery)}" oninput="admSetNoticeQuery(this.value)" />
      <span class="adm-muted adm-num">命中 ${filtered.length.toLocaleString()} 条 · 第 ${page}/${totalPages} 页</span>
    </div>

    <section class="adm-card adm-table-card">
      <table class="adm-table">
        <thead>
          <tr><th>院校与公告标题</th><th>类别 / 来源</th><th>截止时间与精度</th><th>正文抓取态</th><th class="adm-ta-right">版本维护</th></tr>
        </thead>
        <tbody>
          ${slice.map(n => {
            const patch = patches[n.id];
            const artStatus = artMap[n.id]?.status || (n.url ? 'unknown' : 'missing-url');
            const prec = patch?.deadlinePrecision || n.deadlinePrecision || 'unknown';
            const dl = patch ? (patch.deadline || '时间待公布') : (n.deadline || '时间待公布');
            return `<tr>
              <td>
                <b>${esc(n.title)}</b>
                <small class="adm-subline">${esc(n.school)} · ${esc(n.college || '研究生院')}${patch ? ` · <span class="adm-pill brand">${esc(patch.version)} 已校准</span>` : ''}</small>
              </td>
              <td><span class="adm-pill">${esc(n.category || '通知')}</span><small class="adm-subline">${esc(n.source || '高校官网 / 开源收录')}</small></td>
              <td class="adm-num"><b>${esc(dl)}</b><small class="adm-subline">精度：${esc(precLabel(prec))}</small></td>
              <td>${statusBadge(artStatus)}</td>
              <td class="adm-ta-right">
                <button type="button" class="adm-btn ghost xs" onclick="admOpenDrawer('notice','${esc(n.id)}')">校准版本</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
      <div class="adm-pager">
        <button type="button" class="adm-btn ghost xs" ${page <= 1 ? 'disabled' : ''} onclick="admNoticePage(${page - 1})">上一页</button>
        <span class="adm-num">第 ${page} / ${totalPages} 页</span>
        <button type="button" class="adm-btn ghost xs" ${page >= totalPages ? 'disabled' : ''} onclick="admNoticePage(${page + 1})">下一页</button>
      </div>
    </section>`;
  }

  function renderCatalogueTab() {
    if (!window.TL_SCHOOL_CATALOGUE) {
      return `<div class="adm-card adm-empty-box">正在载入 331 所院校库数据…</div>`;
    }
    const schools = window.TL_SCHOOL_CATALOGUE.schools || [];
    const admissions = window.TL_SCHOOL_CATALOGUE.admissions || {};
    const q = UI.schoolQuery.trim().toLowerCase();
    const filtered = schools.filter(s => !q || [s.name, s.city, s.type, ...(s.colleges || []).map(c => c.name)].join(' ').toLowerCase().includes(q)).slice(0, 40);

    return `<div class="adm-toolbar">
      <input class="adm-input" type="search" placeholder="搜索 331 所院校名称、城市、层次（985/211/双一流）…" value="${esc(UI.schoolQuery)}" oninput="admSetInput('schoolQuery',this.value)" />
      <span class="adm-muted">展示前 40 所匹配院校 · 拟录取名单严格脱敏且不无授权绑定服务者</span>
    </div>
    <div class="adm-school-grid">
      ${filtered.map(s => {
        const colleges = s.colleges || [];
        const progCount = colleges.reduce((sum, c) => sum + (c.programs?.length || 0), 0);
        const hasRoster = colleges.some(c => (c.programs || []).some(p => (admissions[p.id] || []).length > 0));
        return `<article class="adm-card adm-school-card">
          <div class="adm-row-between"><b>${esc(s.name)}</b><span class="adm-pill ${s.type === '985' ? 'brand' : ''}">${esc(s.type || '待补充')}</span></div>
          <small class="adm-muted">${esc(s.city || '城市待补充')} · ${colleges.length} 个已收录学院 · ${progCount} 个专业</small>
          <div class="adm-inline-tags" style="margin-top:8px">
            ${hasRoster ? '<span class="adm-pill ok">含官方脱敏拟录取名单</span>' : '<span class="adm-pill">名单待官方公示补齐</span>'}
          </div>
        </article>`;
      }).join('')}
    </div>`;
  }

  function renderGuidesTab() {
    const baseGuides = window.TL_PUBLIC_GUIDES || [];
    const customGuides = A.getContentStore().customGuides || [];
    const canEdit = A.hasPermission('content.guide_edit');

    return `<div class="adm-two-col">
      <section class="adm-card">
        <div class="adm-card-head"><div><h2>已上线官方指南与经验条目</h2><small>内置 ${baseGuides.length} 篇官方核对 + 后台新增 ${customGuides.length} 篇（实时同步至学生端经验库）</small></div></div>
        <div class="adm-stack">
          ${customGuides.map(g => `<article class="adm-guide-row">
            <div class="adm-row-between"><span class="adm-pill brand">后台新增 · ${esc(g.year)}</span><button type="button" class="adm-btn danger-soft xs" ${canEdit ? '' : 'disabled'} onclick="admRemoveGuide('${esc(g.id)}')">下线</button></div>
            <h3>${esc(g.title)}</h3>
            <p>${esc(g.a)}</p>
            <small class="adm-muted">来源：${esc(g.source)}${g.sourceUrl ? ` · <a href="${esc(g.sourceUrl)}" target="_blank" rel="noopener">官网链接 ↗</a>` : ''}</small>
          </article>`).join('')}
          ${baseGuides.map(g => `<article class="adm-guide-row">
            <div class="adm-row-between"><span class="adm-pill ok">官方核对 · ${esc(g.year)}</span><small class="adm-muted">核对日 ${esc(g.checkedAt)}</small></div>
            <h3>${esc(g.title)}</h3>
            <p>${esc(g.a)}</p>
            <small class="adm-muted">来源：${esc(g.source)} · <a href="${esc(g.sourceUrl)}" target="_blank" rel="noopener">查看原文 ↗</a></small>
          </article>`).join('')}
        </div>
      </section>

      <section class="adm-card">
        <div class="adm-card-head"><div><h2>新增只读官方材料指南</h2><small>严禁编造录取经历或给出录取概率；须注明来源与适用批次</small></div></div>
        ${canEdit ? `<form class="adm-form" onsubmit="admAddGuide(event)">
          <label><span>指南标题</span><input name="title" required minlength="4" maxlength="80" placeholder="例如：计算机学院夏令营材料合并与签字核对" /></label>
          <div class="adm-form-2">
            <label><span>适用方向</span><input name="direction" value="计算机" maxlength="30" /></label>
            <label><span>适用批次/年份</span><input name="year" value="2027 批次参考" maxlength="24" /></label>
          </div>
          <label><span>核心问题</span><input name="q" required placeholder="例如：成绩单、排名证明与科研附件应如何归档" /></label>
          <label><span>正文摘要（只读建议，不含录取概率）</span><textarea name="a" rows="4" required minlength="12" placeholder="基于高校官网公开要求整理可核查的材料与流程要点…"></textarea></label>
          <label><span>官方来源说明</span><input name="source" required placeholder="例如：某大学计算机学院官网 · 历史批次仅作参考" /></label>
          <label><span>官网原文链接（https://，选填）</span><input name="sourceUrl" type="url" placeholder="https://..." /></label>
          <button type="submit" class="adm-btn primary block">发布至学生端保研经验库</button>
        </form>` : '<p class="adm-muted">当前岗位无权编辑经验库，请切换为「资讯管理员」。</p>'}
      </section>
    </div>`;
  }

  function renderCommunityAuditTab() {
    const posts = A.listCommunityPosts();
    const canMod = A.hasPermission('content.guide_edit');
    return `<section class="adm-card">
      <div class="adm-card-head"><div><h2>经验社区帖子审核（${posts.length} 条）</h2><small>匿名帖子向审核员保留发布主体留痕；下架/恢复实时同步至 /app/ 院校资讯 · 经验社区</small></div></div>
      ${posts.length ? `<div class="adm-stack">${posts.map(p => `<article class="adm-guide-row" data-adm-post="${esc(p.id)}">
        <div class="adm-row-between">
          <div><b>${esc(p.title)}</b> <span class="adm-pill brand">${esc(p.category)}</span> ${p.anonymous ? '<span class="adm-pill">前台匿名 · 真实主体：' + esc(p.realAuthorName || p.authorId) + '</span>' : '<span class="adm-pill">' + esc(p.authorName) + '</span>'}</div>
          <span class="adm-pill ${p.status === 'published' ? 'ok' : 'danger'}">${p.status === 'published' ? '展示中' : '已下架'}</span>
        </div>
        <p style="margin-top:6px">${esc((p.body || '').slice(0, 180))}</p>
        <small class="adm-muted">举报 ${p.reports?.length || 0} 次 · 赞 ${p.likes?.length || 0} · 评论 ${p.comments?.length || 0}${p.moderationNote ? ' · 审核备注：' + esc(p.moderationNote) : ''}</small>
        ${canMod ? `<div class="adm-actions-inline" style="margin-top:8px">
          ${p.status === 'published'
            ? `<button type="button" class="adm-btn danger-soft xs" onclick="admModCommunityPost('${esc(p.id)}','hide')">下架隐藏</button>`
            : `<button type="button" class="adm-btn soft xs" onclick="admModCommunityPost('${esc(p.id)}','restore')">恢复上架</button>`}
        </div>` : ''}
      </article>`).join('')}</div>` : '<p class="adm-muted">暂无经验社区帖子。</p>'}
    </section>`;
  }

  function renderTrainingTab() {
    const patches = A.getContentStore().trainingPatches || {};
    const canEdit = A.hasPermission('content.training_edit');
    return `<div class="adm-dispute-grid">
      ${BASE_TRAINING.map((base, idx) => {
        const cur = patches[String(idx)] || base;
        return `<article class="adm-card">
          <div class="adm-row-between"><span class="adm-pill brand">培训专题 0${idx + 1}</span>${patches[String(idx)] ? `<small class="adm-muted">已更新 · ${esc(fmtTime(patches[String(idx)].updatedAt))}</small>` : '<small class="adm-muted">初始版本</small>'}</div>
          <h3 style="margin-top:8px">${esc(cur.title)}</h3>
          <p class="adm-muted">${esc(cur.desc)}</p>
          <ol class="adm-ol">${cur.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
          ${canEdit ? `<button type="button" class="adm-btn ghost xs" style="margin-top:10px" onclick="admOpenModal('edit_training','${idx}','编辑服务者培训专题 0${idx + 1}')">编辑条款（实时同步至服务者培训）</button>` : ''}
        </article>`;
      }).join('')}
    </div>`;
  }

  /* ================= 模块 7：系统配置、公告、反馈、隐私与审计 ================= */
  function renderSettings() {
    if (!A.canAccessModule('settings')) return renderAccessDenied('settings');
    const allowedTabs = A.currentRole().settingsTabs || [];
    if (allowedTabs.length && !allowedTabs.includes(UI.settingsTab)) UI.settingsTab = allowedTabs[0];

    const allTabs = [
      ['config', '业务参数配置'],
      ['rights', '权益与额度配置'],
      ['announcements', '系统公告推送'],
      ['feedback', '用户反馈工单'],
      ['privacy', '隐私与授权请求'],
      ['audit', '全链路审计日志'],
      ['staff', '后台角色与账号']
    ].filter(([id]) => allowedTabs.includes(id));

    return `<div class="adm-page">
      <div class="adm-page-head">
        <div>
          <span class="adm-kicker">系统治理与全链路审计</span>
          <h1>配置、反馈与全链路审计</h1>
          <p>所有配置修改自动生成版本号并保留前后对比；不回溯改写历史订单与服务方案快照。</p>
        </div>
        <div class="adm-seg">
          ${allTabs.map(([id, label]) => `<button type="button" class="${UI.settingsTab === id ? 'active' : ''}" onclick="admSetFilter('settingsTab','${id}')">${label}</button>`).join('')}
        </div>
      </div>

      ${UI.settingsTab === 'config' ? renderConfigSubtab()
        : UI.settingsTab === 'rights' ? renderRightsSubtab()
        : UI.settingsTab === 'announcements' ? renderAnnouncementsSubtab()
        : UI.settingsTab === 'feedback' ? renderFeedbackSubtab()
        : UI.settingsTab === 'privacy' ? renderPrivacySubtab()
        : UI.settingsTab === 'audit' ? renderAuditSubtab()
        : renderStaffSubtab()}
    </div>`;
  }

  function renderConfigSubtab() {
    const c = A.getConfig();
    return `<div class="adm-two-col">
      <section class="adm-card">
        <div class="adm-card-head"><div><h2>当前生效业务参数</h2><small>当前版本 ${esc(c.version)} · 生效于 ${esc(fmtTime(c.effectiveAt))} · ${esc(c.updatedBy)}</small></div></div>
        <form class="adm-form" onsubmit="admSaveConfig(event)">
          <div class="adm-form-2">
            <label><span>学生每日 AI 定位额度（次/日）</span><input name="aiDailyQuota" type="number" min="1" max="50" value="${c.aiDailyQuota}" required /></label>
            <label><span>额度自动恢复时刻</span><input name="quotaResetTime" value="${esc(c.quotaResetTime)}" required /></label>
            <label><span>服务者默认可接单上限（人）</span><input name="mentorDefaultCapacity" type="number" min="1" max="20" value="${c.mentorDefaultCapacity}" required /></label>
            <label><span>平台硬性最高容量上限（人）</span><input name="mentorMaxCapacity" type="number" min="1" max="30" value="${c.mentorMaxCapacity}" required /></label>
            <label><span>担保订单默认自动验收（天）</span><input name="autoConfirmDays" type="number" min="1" max="30" value="${c.autoConfirmDays}" required /></label>
            <label><span>平台担保服务费率（%）</span><input name="platformFeeRate" type="number" min="0" max="30" step="0.5" value="${c.platformFeeRate}" required /></label>
            <label><span>聊天人工抽检比例（%）</span><input name="safetySampleRate" type="number" min="0" max="100" value="${c.safetySampleRate}" required /></label>
            <label class="adm-check-field"><input name="allowChatImages" type="checkbox" ${c.allowChatImages ? 'checked' : ''} /><span>允许站内聊天发送图片附件（纳入二维码审核）</span></label>
          </div>
          <label><span>额度耗尽提示文案</span><input name="quotaExhaustedNotice" value="${esc(c.quotaExhaustedNotice)}" maxlength="200" /></label>
          <label><span>人工审核值守安排公示</span><input name="dutySchedule" value="${esc(c.dutySchedule)}" maxlength="120" /></label>
          <label><span>本次变更原因（必填 · 记入版本历史与审计）</span><textarea name="reason" rows="2" minlength="4" required placeholder="例如：根据本周 AI 成本测试结果，调整每日定位次数上限…"></textarea></label>
          <button type="submit" class="adm-btn primary">发布新版本配置（不改写历史订单）</button>
        </form>
      </section>

      <section class="adm-card">
        <div class="adm-card-head"><div><h2>配置变更版本历史</h2><small>完整记录前后值与修改人</small></div></div>
        <div class="adm-stack">
          ${(c.history || []).map(h => `<article class="adm-guide-row">
            <div class="adm-row-between"><span class="adm-pill brand">${esc(h.version)}</span><time class="adm-muted">${esc(fmtTime(h.at))} · ${esc(h.by)}</time></div>
            <p style="margin-top:6px"><b>变更项：</b>${esc(h.diff)}</p>
            <small class="adm-muted">原因：${esc(h.reason)}</small>
          </article>`).join('')}
        </div>
      </section>
    </div>`;
  }

  function renderRightsSubtab() {
    const rc = A.getRightsConfig();
    const ledger = A.getRightsLedger();
    return `<div class="adm-two-col">
      <section class="adm-card">
        <div class="adm-card-head"><div><h2>权益、AI 额度与邀请优惠配置（v${rc.version}）</h2><small>保存后实时同步生效至 /app/ 权益与邀请中心；历史流水可追溯</small></div></div>
        <form class="adm-form" onsubmit="admSaveRightsConfig(event)">
          <div class="adm-form-2">
            <label><span>普通 AI 问答每日额度</span><input name="chatDailyLimit" type="number" min="0" max="500" value="${rc.aiChatQuota.dailyLimit}" required /></label>
            <label><span>深度定位基础额度</span><input name="positionTotalLimit" type="number" min="0" max="200" value="${rc.aiPositionQuota.totalLimit}" required /></label>
            <label><span>邀请人奖励定位次数</span><input name="inviterAiBonus" type="number" min="0" max="50" value="${rc.inviteReward.inviterAiBonus}" required /></label>
            <label><span>被邀请人奖励定位次数</span><input name="inviteeAiBonus" type="number" min="0" max="50" value="${rc.inviteReward.inviteeAiBonus}" required /></label>
            <label><span>邀请优惠券面额（元）</span><input name="couponAmount" type="number" min="0" max="500" value="${rc.inviteReward.couponAmount}" required /></label>
            <label><span>优惠券使用门槛（元）</span><input name="couponThreshold" type="number" min="0" max="5000" value="${rc.inviteReward.couponThreshold}" required /></label>
            <label><span>优惠券有效天数</span><input name="validDays" type="number" min="1" max="365" value="${rc.inviteReward.validDays}" required /></label>
            <label class="adm-check-field"><input name="refundOnFail" type="checkbox" ${rc.aiPositionQuota.refundOnFail ? 'checked' : ''} /><span>深度定位失败自动返还预占额度</span></label>
          </div>
          <label><span>变更原因（必填）</span><textarea name="reason" rows="2" minlength="4" required placeholder="例如：根据运营活动调整深度定位额度与优惠券面额…"></textarea></label>
          <button type="submit" class="adm-btn primary">保存权益配置并实时生效</button>
        </form>
        <hr style="margin:16px 0;border:0;border-top:1px solid var(--adm-line)" />
        <h3 style="margin:0 0 8px;font-size:14px">发放活动额度奖励</h3>
        <form class="adm-form" onsubmit="admGrantRightsReward(event)">
          <div class="adm-form-2">
            <label><span>奖励类型</span><select name="kind"><option value="position">深度定位额度</option><option value="chat">普通 AI 问答额度</option></select></label>
            <label><span>发放次数</span><input name="amount" type="number" min="1" max="50" value="3" required /></label>
          </div>
          <label><span>活动备注（必填）</span><input name="reason" minlength="4" required placeholder="例如：开学季保研规划活动额外奖励" /></label>
          <button type="submit" class="adm-btn soft">确认发放并记入流水</button>
        </form>
      </section>
      <section class="adm-card">
        <div class="adm-card-head"><div><h2>权益变动与配置流水（${ledger.length} 条）</h2><small>不可覆盖，完整可追溯</small></div></div>
        <div class="adm-stack">
          ${ledger.slice(0, 20).map(row => `<article class="adm-guide-row">
            <div class="adm-row-between"><b>${esc(row.label)}</b><span class="adm-pill ${row.delta > 0 ? 'ok' : row.delta < 0 ? 'warn' : 'brand'}">${row.delta > 0 ? '+' + row.delta : row.delta < 0 ? row.delta : '规则'}</span></div>
            <p style="margin-top:4px">${esc(row.note || '')}</p>
            <small class="adm-muted">${esc(fmtTime(row.at))}${row.operator ? ' · ' + esc(row.operator) : ''}</small>
          </article>`).join('') || '<p class="adm-muted">暂无权益流水记录。</p>'}
        </div>
      </section>
    </div>`;
  }

  function renderAnnouncementsSubtab() {
    const list = A.listAnnouncements();
    return `<div class="adm-two-col">
      <section class="adm-card">
        <div class="adm-card-head"><div><h2>推送系统公告至用户端</h2><small>提交后将实时出现在 /app/ 消息中心顶部「系统消息」中</small></div></div>
        <form class="adm-form" onsubmit="admPublishAnnouncement(event)">
          <label><span>定向推送范围</span>
            <select name="target">
              <option value="all">全部用户（学生 + 服务者）</option>
              <option value="student">仅学生端</option>
              <option value="mentor">仅服务者端</option>
            </select>
          </label>
          <label><span>公告标题</span><input name="title" required minlength="2" maxlength="80" placeholder="例如：寒假期间人工交易安全审核值守时间通知" /></label>
          <label><span>公告正文</span><textarea name="body" rows="5" required minlength="6" maxlength="600" placeholder="写明清晰的时间安排、规则说明或操作指引…"></textarea></label>
          <button type="submit" class="adm-btn primary block">立即推送至双端系统消息</button>
        </form>
      </section>

      <section class="adm-card">
        <div class="adm-card-head"><div><h2>已发系统通知记录（${list.length}）</h2><small>含人工广播及核验/安全/财务自动触达消息</small></div></div>
        <div class="adm-stack">
          ${list.length ? list.map(a => `<article class="adm-guide-row">
            <div class="adm-row-between"><span class="adm-pill brand">${a.target === 'student' ? '仅学生' : a.target === 'mentor' ? '仅服务者' : '全站'}</span><time class="adm-muted">${esc(fmtTime(a.at))} · ${esc(a.author)}</time></div>
            <h3 style="margin-top:6px">${esc(a.title)}</h3>
            <p>${esc(a.body)}</p>
          </article>`).join('') : '<p class="adm-empty-inline">尚未发布过系统公告；发布后可在 /app/ 消息中心实时看到未读提醒。</p>'}
        </div>
      </section>
    </div>`;
  }

  function renderFeedbackSubtab() {
    const list = A.listFeedback();
    return `<section class="adm-card adm-table-card">
      <table class="adm-table">
        <thead><tr><th>类型与来源页面</th><th>问题描述与复现步骤</th><th>提交时间</th><th>处理状态</th><th class="adm-ta-right">操作</th></tr></thead>
        <tbody>
          ${list.length ? list.map(f => `<tr>
            <td><span class="adm-pill ${f.type === '故障' ? 'danger' : 'brand'}">${esc(f.type || '反馈')}</span><small class="adm-subline">页面：${esc(f.page || '—')}</small></td>
            <td><b>${esc(f.description)}</b>${f.steps ? `<small class="adm-subline">步骤：${esc(f.steps)}</small>` : ''}${f.adminReply ? `<small class="adm-subline adm-text-ok">已答复：${esc(f.adminReply)}（${esc(f.handledBy)}）</small>` : ''}</td>
            <td class="adm-num">${esc(fmtTime(f.createdAt))}</td>
            <td><span class="adm-pill ${f.adminStatus === 'resolved' ? 'ok' : 'warn'}">${f.adminStatus === 'resolved' ? '已闭环' : '待处理'}</span></td>
            <td class="adm-ta-right">
              ${f.adminStatus !== 'resolved' ? `<button type="button" class="adm-btn primary xs" onclick="admOpenModal('resolve_feedback','${esc(f.id)}','处理并回复用户反馈')">处理闭环</button>` : '<span class="adm-muted">已处理</span>'}
            </td>
          </tr>`).join('') : `<tr><td colspan="5" class="adm-empty-cell">暂无用户提交的反馈；在 /app/#/feedback 提交反馈后将实时同步至此。</td></tr>`}
        </tbody>
      </table>
    </section>`;
  }

  function renderPrivacySubtab() {
    const list = A.listPrivacyRequests();
    return `<section class="adm-card adm-table-card">
      <div class="adm-notice" style="margin:14px 16px 6px"><b>合规留存说明：</b>用户发起的资料更正、授权撤回与删除请求须留痕处理；涉及真实交易的订单凭证按合规保留期执行，不承诺立即物理抹除交易凭证。</div>
      <table class="adm-table">
        <thead><tr><th>申请编号</th><th>请求类型与用户</th><th>目标对象与说明</th><th>状态</th><th class="adm-ta-right">操作</th></tr></thead>
        <tbody>
          ${list.map(r => `<tr>
            <td><code>${esc(r.id)}</code><small class="adm-subline">${esc(fmtTime(r.createdAt))}</small></td>
            <td><span class="adm-pill brand">${esc(r.typeLabel)}</span><small class="adm-subline">${esc(r.userRole)} · ${esc(r.userName)}</small></td>
            <td><b>${esc(r.target)}</b><small class="adm-subline">${esc(r.note)}</small>${r.handleNote ? `<small class="adm-subline adm-text-ok">执行记录：${esc(r.handleNote)}（${esc(r.handledBy)}）</small>` : ''}</td>
            <td><span class="adm-pill ${r.status === 'completed' ? 'ok' : 'warn'}">${r.status === 'completed' ? '已完成' : '待执行'}</span></td>
            <td class="adm-ta-right">${r.status !== 'completed' ? `<button type="button" class="adm-btn primary xs" onclick="admOpenModal('handle_privacy','${esc(r.id)}','执行隐私与授权请求')">确认执行</button>` : '<span class="adm-muted">已留痕</span>'}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </section>`;
  }

  function renderAuditSubtab() {
    const logs = A.getAuditLogs();
    const q = UI.auditQuery.trim().toLowerCase();
    const filtered = logs.filter(l => {
      if (UI.auditModule !== 'all' && l.module !== UI.auditModule) return false;
      if (q && ![l.id, l.actor, l.roleName, l.action, l.targetId, l.reason, l.afterSummary].join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
    return `<div class="adm-toolbar">
      <div class="adm-chip-row">
        ${[['all', '全部模块'], ['safety', '交易安全'], ['mentors', '资质核验'], ['market', '集市需求'], ['orders', '订单争议'], ['finance', '财务资金'], ['content', '院校资讯'], ['config', '参数配置']].map(([k, l]) =>
          `<button type="button" class="adm-chip ${UI.auditModule === k ? 'active' : ''}" onclick="admSetFilter('auditModule','${k}')">${l}</button>`
        ).join('')}
      </div>
      <div class="adm-btn-group">
        <input class="adm-input sm" type="search" placeholder="检索单号 / 操作人 / 动作…" value="${esc(UI.auditQuery)}" oninput="admSetInput('auditQuery',this.value)" />
        <button type="button" class="adm-btn ghost xs" onclick="admExportAuditJson()">导出日志 JSON</button>
      </div>
    </div>
    <section class="adm-card adm-table-card">
      <table class="adm-table">
        <thead><tr><th>时间与编号</th><th>操作人与岗位</th><th>动作与对象编号</th><th>变更前后（Diff）</th><th>原因说明（脱敏）</th></tr></thead>
        <tbody>
          ${filtered.map(l => `<tr>
            <td class="adm-num"><b>${esc(fmtTime(l.at))}</b><small class="adm-subline"><code>${esc(l.id)}</code></small></td>
            <td><b>${esc(l.actor)}</b><small class="adm-subline">${esc(l.roleName)}</small></td>
            <td><b>${esc(l.action)}</b><small class="adm-subline"><code>${esc(l.targetType)}:${esc(l.targetId)}</code></small></td>
            <td><span class="adm-diff">${esc(l.beforeSummary)} → <b>${esc(l.afterSummary)}</b></span></td>
            <td>${esc(l.reason)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </section>`;
  }

  function renderStaffSubtab() {
    const staff = A.listStaff();
    return `<div class="adm-two-col">
      <section class="adm-card adm-table-card">
        <div class="adm-card-head" style="padding:16px 18px 8px"><div><h2>内部成员与岗位授权（${staff.length}）</h2><small>按原子角色授权，支持离职或临时账号一键停用</small></div></div>
        <table class="adm-table">
          <thead><tr><th>成员与邮箱</th><th>授权岗位</th><th>状态</th><th class="adm-ta-right">操作</th></tr></thead>
          <tbody>
            ${staff.map(s => `<tr>
              <td><b>${esc(s.name)}</b><small class="adm-subline">${esc(s.account)}</small></td>
              <td><span class="adm-pill brand">${esc(s.roleName)}</span></td>
              <td><span class="adm-pill ${s.status === 'active' ? 'ok' : 'danger'}">${s.status === 'active' ? '启用中' : '已停用'}</span></td>
              <td class="adm-ta-right"><button type="button" class="adm-btn ghost xs" onclick="admToggleStaff('${esc(s.id)}')">${s.status === 'active' ? '停用' : '恢复'}</button></td>
            </tr>`).join('')}
          </tbody>
        </table>
      </section>

      <section class="adm-card">
        <div class="adm-card-head"><div><h2>新增后台授权成员</h2><small>新账号仅授予对应单一岗位权限</small></div></div>
        <form class="adm-form" onsubmit="admAddStaff(event)">
          <label><span>席位名称 / 成员称呼</span><input name="name" required minlength="2" maxlength="24" placeholder="例如：运营审核席 02" /></label>
          <label><span>内部工作邮箱</span><input name="account" type="email" required placeholder="name@tonglu.internal" /></label>
          <label><span>分配岗位角色</span>
            <select name="roleId">${A.ROLES.map(r => `<option value="${esc(r.id)}">${esc(r.name)}（${esc(r.badge)}）</option>`).join('')}</select>
          </label>
          <button type="submit" class="adm-btn primary block">创建并记录审计日志</button>
        </form>
      </section>
    </div>`;
  }

  /* ================= 右侧滑出详情抽屉 ================= */
  function renderDrawer() {
    if (!UI.drawer) return '';
    let title = '详情', body = '';
    if (UI.drawer.type === 'mentor') {
      const m = A.listMentors().find(x => x.mentorId === UI.drawer.id);
      if (!m) { UI.drawer = null; return ''; }
      title = `服务者档案与资质核验 · ${m.name}`;
      const canVerify = A.hasPermission('mentor.verify');
      const canProof = A.hasPermission('mentor.view_proof');
      const canToggle = A.hasPermission('mentor.toggle_accepting');
      const proofOpen = !!UI.drawer.extra?.proofOpen;

      body = `
        <div class="adm-drawer-sec">
          <div class="adm-person-cell">
            <span class="adm-avatar lg">${esc(m.name.slice(0, 1))}</span>
            <div>
              <h3>${esc(m.name)}</h3>
              <p class="adm-muted">${esc([m.school, m.major, m.destination].filter(Boolean).join(' · '))}</p>
            </div>
          </div>
          <div class="adm-kv-box" style="margin-top:14px">
            <div><span>核验状态</span><b>${m.verification.status === 'verified' ? `平台已核验（${(m.verification.scopes || []).join('·')}）` : m.verification.status === 'rejected' ? '核验驳回·待补件' : '本人申报·待核验'}</b></div>
            <div><span>辅导年限</span><b>${esc(m.teachingYears || '未填')}</b></div>
            <div><span>服务能力</span><b>${esc((m.capabilities || []).join('、') || m.specialty || '—')}</b></div>
            <div><span>当前负荷</span><b>${m.activeLoad} / ${m.slotsLimit} 人 · 排班 ${m.scheduleCount} 个时段</b></div>
          </div>
          ${m.verification.note ? `<div class="adm-notice ${m.verification.status === 'rejected' ? 'warn' : 'ok'}" style="margin-top:10px"><b>上次审核备注：</b>${esc(m.verification.note)}</div>` : ''}
        </div>

        <div class="adm-drawer-sec">
          <h4>隔离存储核验材料（严禁对外公开原件）</h4>
          <div class="adm-proof-box">
            <div><b>📎 ${esc(m.educationProof?.name || '未上传学历证明')}</b><small>${m.educationProof?.size ? `${Math.round(m.educationProof.size / 1024)} KB · 仅供内部核验` : '缺件'}</small></div>
            ${canProof ? `<button type="button" class="adm-btn soft xs" onclick="admPreviewProof('${esc(m.mentorId)}')">${proofOpen ? '已展开水印预览' : '水印查阅原件'}</button>` : '<span class="adm-pill">当前岗位无权查阅原件</span>'}
          </div>
          ${proofOpen && canProof ? `<div class="adm-proof-viewer">
            <div class="adm-proof-wm">同路内部核验专用 · ${esc(A.currentRole().name)} · 禁止外传</div>
            <b>${esc(m.educationProof?.name || '学历证明原件')}</b>
            <p>申报院校：${esc(m.school)} · 专业：${esc(m.major)} · 升学去向：${esc(m.destination || '待确认')}</p>
            ${m.certFiles.length ? `<small>附带荣誉/能力证书：${esc(m.certFiles.map(f => f.name).join('、'))}</small>` : ''}
            <small class="adm-muted">本次查阅已自动写入审计日志（不转储原件图像）。</small>
          </div>` : ''}
        </div>

        ${canVerify ? `<div class="adm-drawer-sec">
          <h4>人工核验审批</h4>
          <form class="adm-form" onsubmit="admSubmitMentorVerify(event,'${esc(m.mentorId)}')">
            <label><span>核验结论</span>
              <select name="decision">
                <option value="verified" ${m.verification.status !== 'rejected' ? 'selected' : ''}>通过核验（更新为平台已核验）</option>
                <option value="rejected">驳回并要求补充清晰材料</option>
              </select>
            </label>
            <div class="adm-check-grid">
              <span>精确分项核验范围（通过时勾选，保研与竞赛互不自动覆盖）：</span>
              ${['身份核验', '本科学历', '升学去向', '本人竞赛获奖', '指导案例'].map(sc => `<label class="adm-check-chip"><input type="checkbox" name="scopes" value="${sc}" ${(m.verification.scopes?.length ? m.verification.scopes : ['身份核验', '本科学历', '升学去向']).includes(sc) ? 'checked' : ''} /><span>${sc}</span></label>`).join('')}
            </div>
            <label><span>核验说明 / 驳回修改意见（同步发送至服务者系统消息）</span>
              <textarea name="reason" rows="3" placeholder="通过可简写核对要点；驳回请明确指出缺漏或模糊处…">${esc(m.verification.status === 'rejected' ? m.verification.note : '')}</textarea>
            </label>
            <button type="submit" class="adm-btn primary block">提交核验结果并同步双端</button>
          </form>
        </div>` : ''}

        ${canToggle ? `<div class="adm-drawer-sec">
          <h4>接单状态治理</h4>
          <p class="adm-muted">暂停新单接收后学生端即时生效，但不影响该服务者已经承诺的进行中订单。</p>
          <div style="margin-top:10px">
            ${m.accepting
              ? `<button type="button" class="adm-btn danger-soft block" onclick="admOpenModal('suspend_mentor','${esc(m.mentorId)}','平台强制暂停服务者接单')">暂停该服务者新单接收</button>`
              : `<button type="button" class="adm-btn soft block" onclick="admResumeMentor('${esc(m.mentorId)}')">恢复该服务者接单权限</button>`}
          </div>
        </div>` : ''}`;
    } else if (UI.drawer.type === 'sku_order') {
      const o = A.listAllOrders().skuOrders.find(x => x.id === UI.drawer.id);
      if (!o) { UI.drawer = null; return ''; }
      title = `担保订单快照 · ${o.orderNo}`;
      body = `<div class="adm-drawer-sec">
        <div class="adm-kv-box">
          <div><span>订单编号</span><b>${esc(o.orderNo)}</b></div>
          <div><span>服务名称</span><b>${esc(o.title)}</b></div>
          <div><span>分类与学科</span><b>${esc(o.categoryLabel)} · ${esc(o.discipline)}</b></div>
          <div><span>买家 / 服务者</span><b>${esc(o.studentName)} → ${esc(o.providerName)}</b></div>
          <div><span>实付金额</span><b>${fmtYuan(o.price)}（${esc(o.channelLabel)}${o.demoPayment ? ' · 体验单' : ''}）</b></div>
          <div><span>交易流水号</span><b>${esc(o.tradeNo || '—')}</b></div>
          <div><span>交付承诺快照</span><b>${esc(o.deliveryCycle)} · ${esc(o.serviceMode)}</b></div>
          <div><span>下单时间</span><b>${esc(fmtTime(o.createdAt))}</b></div>
          <div><span>买家留言</span><b>${esc(o.buyerNote || '无')}</b></div>
          <div><span>当前状态</span><b>${esc(o.escrowNote)}</b></div>
        </div>
        ${Array.isArray(o.milestones) && o.milestones.length ? `<div style="margin-top:12px"><h4>分阶段结算节点（${o.milestones.length} 阶段）</h4><div class="adm-stack">${o.milestones.map((ms, idx) => `<article class="adm-guide-row">
          <div class="adm-row-between"><b>第 ${idx + 1} 阶段 · ${esc(ms.title)}（${ms.ratio}% · ${fmtYuan(ms.amount)}）</b><span class="adm-pill ${ms.status === 'confirmed' ? 'ok' : ms.status === 'disputed' ? 'danger' : ''}">${esc(ms.status)}</span></div>
          ${ms.deliveryNote ? `<small>交付记录：${esc(ms.deliveryNote)}</small>` : ''}
          ${ms.disputeReason ? `<p style="color:#b91c1c;margin-top:4px">异议原因：${esc(ms.disputeReason)}</p>` : ''}
          ${ms.status === 'disputed' && A.hasPermission('order.dispute_handle') ? `<div class="adm-actions-inline" style="margin-top:6px"><button type="button" class="adm-btn soft xs" onclick="admResolveMilestone('${esc(o.id)}',${idx},'release')">裁决放款</button><button type="button" class="adm-btn danger-soft xs" onclick="admResolveMilestone('${esc(o.id)}',${idx},'refund')">裁决退款</button></div>` : ''}
        </article>`).join('')}</div></div>` : ''}
        <p class="adm-footnote">历史订单快照受不可回溯规则保护，修改全局配置或商品价格不会改写本记录。</p>
      </div>`;
    } else if (UI.drawer.type === 'notice') {
      const n = (window.TL_SCHOOL_NEWS?.items || []).find(x => x.id === UI.drawer.id);
      if (!n) { UI.drawer = null; return ''; }
      const patch = A.getContentStore().noticePatches[n.id];
      const curPrec = patch?.deadlinePrecision || n.deadlinePrecision || 'date';
      const curDeadline = patch ? (patch.deadline || '') : (n.deadline || '');
      const curUrl = patch?.url || n.url || '';
      title = `校准院校通知版本 · ${patch ? patch.version : 'v1'}`;
      body = `<div class="adm-drawer-sec">
        <h3>${esc(n.title)}</h3>
        <p class="adm-muted" style="margin-top:4px">${esc(n.school)} · ${esc(n.college || '研究生院')} · ${esc(n.category)}</p>
        ${A.hasPermission('content.notice_edit') ? `
          <form class="adm-form" style="margin-top:14px" onsubmit="admSubmitNoticePatch(event,'${esc(n.id)}')">
            <label><span>时间精度（严格遵循官网原文）</span>
              <select name="deadlinePrecision" onchange="admPrecisionHint(this.value)">
                <option value="minute" ${curPrec === 'minute' ? 'selected' : ''}>时刻级（官网明确到分钟，如 2026-11-05 17:00）</option>
                <option value="date" ${curPrec === 'date' ? 'selected' : ''}>日期级（仅到日 YYYY-MM-DD，严禁补 23:59）</option>
                <option value="month" ${curPrec === 'month' ? 'selected' : ''}>月份级（仅到月 YYYY-MM 或留空显示待公布）</option>
                <option value="historical" ${curPrec === 'historical' ? 'selected' : ''}>历史年份（不作本年度时间参考）</option>
                <option value="unknown" ${curPrec === 'unknown' ? 'selected' : ''}>时间待公布</option>
              </select>
            </label>
            <label><span>截止时间原文值</span><input name="deadline" value="${esc(curDeadline)}" placeholder="日期级填 2026-11-05；时刻级填 2026-11-05 17:00" /></label>
            <label><span>官方原文链接</span><input name="url" value="${esc(curUrl)}" placeholder="https://..." /></label>
            <label class="adm-check-field"><input name="rescheduleReminders" type="checkbox" checked /><span>日期变更时取消旧提醒，并向已收藏学生推送版本变更通知</span></label>
            <label><span>本次版本变更说明（必填）</span><textarea name="changeNote" rows="3" required minlength="4" placeholder="例如：核对学院官网补充通知，报名截止时间延长至 11 月 12 日"></textarea></label>
            <button type="submit" class="adm-btn primary block">保存为新版本并记录日志</button>
          </form>
        ` : '<p class="adm-muted" style="margin-top:12px">当前岗位无权编辑资讯，请切换为「资讯管理员」。</p>'}
        ${patch?.changes?.length ? `<div class="adm-divider"></div><h4>版本变更记录</h4><div class="adm-stack" style="margin-top:8px">${patch.changes.map(ch => `<div class="adm-guide-row"><div class="adm-row-between"><span class="adm-pill brand">${esc(ch.v)}</span><time class="adm-muted">${esc(fmtTime(ch.at))} · ${esc(ch.by)}</time></div><p style="margin-top:4px">${esc(ch.note)}</p></div>`).join('')}</div>` : ''}
      </div>`;
    }

    return `<div class="adm-backdrop" onclick="admCloseDrawer()"></div>
      <aside class="adm-drawer" role="dialog" aria-label="${esc(title)}">
        <header class="adm-drawer-head">
          <h2>${esc(title)}</h2>
          <button type="button" class="adm-icon-btn" onclick="admCloseDrawer()" aria-label="关闭">✕</button>
        </header>
        <div class="adm-drawer-body">${body}</div>
      </aside>`;
  }

  /* ================= 居中操作模态框 ================= */
  function renderModal() {
    if (!UI.modal) return '';
    const m = UI.modal;
    let formHtml = '';
    if (m.type === 'force_off_sku') {
      formHtml = `<form class="adm-form" onsubmit="admSubmitModal(event)">
        <p class="adm-muted">强制下架后学生端立即不可见，服务者端消息中心将收到具体整改通知。</p>
        <label><span>违规或下架原因（必填）</span><textarea name="reason" rows="3" required minlength="4" placeholder="例如：服务描述含承诺录取/保过措辞，不符合平台合规边界。"></textarea></label>
        <div class="adm-modal-actions"><button type="button" class="adm-btn ghost" onclick="admCloseModal()">取消</button><button type="submit" class="adm-btn danger">确认强制下架</button></div>
      </form>`;
    } else if (m.type === 'withdraw_demand') {
      formHtml = `<form class="adm-form" onsubmit="admSubmitModal(event)">
        <p class="adm-muted">下架后服务者广场不再展示该需求，同时通知发布学生合规整改。</p>
        <label><span>下架原因（必填）</span><textarea name="reason" rows="3" required minlength="4" placeholder="例如：需求正文含站外联系方式或违规代写诉求。"></textarea></label>
        <div class="adm-modal-actions"><button type="button" class="adm-btn ghost" onclick="admCloseModal()">取消</button><button type="submit" class="adm-btn danger">确认下架需求</button></div>
      </form>`;
    } else if (m.type === 'suspend_mentor') {
      formHtml = `<form class="adm-form" onsubmit="admSubmitModal(event)">
        <p class="adm-muted">暂停后学生不可发起新咨询或下单；已承诺的进行中订单不受影响。</p>
        <label><span>暂停接单原因（必填）</span><textarea name="reason" rows="3" required minlength="4" placeholder="例如：存在多次逾期未响应或待核实交易安全线索。"></textarea></label>
        <div class="adm-modal-actions"><button type="button" class="adm-btn ghost" onclick="admCloseModal()">取消</button><button type="submit" class="adm-btn danger">确认暂停接单</button></div>
      </form>`;
    } else if (m.type === 'arbitrate_dispute') {
      formHtml = `<form class="adm-form" onsubmit="admSubmitModal(event)">
        <label><span>仲裁结论</span>
          <select name="decision">
            <option value="continue_delivery">维持履约 · 要求服务者限期补齐缺项交付</option>
            <option value="approve_refund">核实异常 / 违约 · 审批同意退款（转财务打款）</option>
            <option value="reject_claim">核实已按方案快照完成交付 · 驳回争议</option>
          </select>
        </label>
        <label><span>仲裁依据与处理说明（必填）</span><textarea name="reason" rows="4" required minlength="4" placeholder="对照下单时的服务方案快照与交付文件版本写明依据…"></textarea></label>
        <div class="adm-modal-actions"><button type="button" class="adm-btn ghost" onclick="admCloseModal()">取消</button><button type="submit" class="adm-btn primary">提交仲裁结论</button></div>
      </form>`;
    } else if (m.type === 'execute_refund') {
      formHtml = `<form class="adm-form" onsubmit="admSubmitModal(event)">
        <p class="adm-muted">请核对售后仲裁结论与原支付渠道流水号后执行退款（原型期为模拟退款流）。</p>
        <label><span>财务对账与打款备注（必填）</span><textarea name="reason" rows="3" required minlength="4" placeholder="例如：已核对原微信/支付宝流水号，确认执行原路全额退回。"></textarea></label>
        <div class="adm-modal-actions"><button type="button" class="adm-btn ghost" onclick="admCloseModal()">取消</button><button type="submit" class="adm-btn danger">确认执行退款</button></div>
      </form>`;
    } else if (m.type === 'resolve_feedback') {
      formHtml = `<form class="adm-form" onsubmit="admSubmitModal(event)">
        <label><span>处理结果与答复说明（同步写入系统消息）</span><textarea name="reason" rows="4" required minlength="4" placeholder="例如：已核对中南大学官网最新通知地址并更新链接，感谢反馈。"></textarea></label>
        <div class="adm-modal-actions"><button type="button" class="adm-btn ghost" onclick="admCloseModal()">取消</button><button type="submit" class="adm-btn primary">标记已闭环</button></div>
      </form>`;
    } else if (m.type === 'handle_privacy') {
      formHtml = `<form class="adm-form" onsubmit="admSubmitModal(event)">
        <label><span>执行记录与留痕说明</span><textarea name="reason" rows="4" required minlength="4" placeholder="例如：已使该会话中的材料短期访问凭据立即失效，交易订单凭证按合规保留期留存。"></textarea></label>
        <div class="adm-modal-actions"><button type="button" class="adm-btn ghost" onclick="admCloseModal()">取消</button><button type="submit" class="adm-btn primary">确认完成并记入审计</button></div>
      </form>`;
    } else if (m.type === 'edit_training') {
      const idx = Number(m.id);
      const cur = A.getContentStore().trainingPatches[String(idx)] || BASE_TRAINING[idx];
      formHtml = `<form class="adm-form" onsubmit="admSubmitModal(event)">
        <label><span>专题标题</span><input name="title" required value="${esc(cur.title)}" maxlength="60" /></label>
        <label><span>专题简介</span><input name="desc" required value="${esc(cur.desc)}" maxlength="120" /></label>
        <label><span>指引条款（每行一条）</span><textarea name="steps" rows="5" required>${esc(cur.steps.join('\n'))}</textarea></label>
        <label><span>更新原因</span><input name="reason" required minlength="3" placeholder="例如：补充隐私脱敏与交付留痕说明" /></label>
        <div class="adm-modal-actions"><button type="button" class="adm-btn ghost" onclick="admCloseModal()">取消</button><button type="submit" class="adm-btn primary">保存并同步至服务者培训</button></div>
      </form>`;
    }

    return `<div class="adm-backdrop is-modal" onclick="admCloseModal()"></div>
      <div class="adm-modal" role="dialog" aria-modal="true" aria-label="${esc(m.title)}">
        <header class="adm-modal-head"><h3>${esc(m.title)}</h3><button type="button" class="adm-icon-btn" onclick="admCloseModal()">✕</button></header>
        <div class="adm-modal-body">${formHtml}</div>
      </div>`;
  }

  /* ================= 全局快捷检索结果 ================= */
  function renderGlobalSearchResults() {
    const q = UI.searchQuery.trim().toLowerCase();
    if (q.length < 1) return '';
    const hits = [];
    A.listMentors().filter(m => [m.name, m.school, m.major].join(' ').toLowerCase().includes(q)).slice(0, 3)
      .forEach(m => hits.push({ cat: '服务者', title: m.name, sub: `${m.school} · ${m.major}`, action: `admJumpSearch('mentors','mentor','${esc(m.mentorId)}')` }));
    A.listSafetyClues().filter(c => [c.id, c.type, c.providerName, c.studentName].join(' ').toLowerCase().includes(q)).slice(0, 3)
      .forEach(c => hits.push({ cat: '安全线索', title: `${c.id} · ${c.type}`, sub: `${c.studentName} ↔ ${c.providerName}`, action: `admJumpClue('${esc(c.id)}')` }));
    A.listAllOrders().skuOrders.filter(o => [o.orderNo, o.title, o.providerName].join(' ').toLowerCase().includes(q)).slice(0, 3)
      .forEach(o => hits.push({ cat: '担保订单', title: `${o.orderNo} · ${o.title}`, sub: `${fmtYuan(o.price)} · ${o.providerName}`, action: `admJumpSearch('orders','sku_order','${esc(o.id)}')` }));
    A.listSkusWithCompliance().filter(s => [s.title, s.providerName, s.discipline].join(' ').toLowerCase().includes(q)).slice(0, 3)
      .forEach(s => hits.push({ cat: '集市商品', title: s.title, sub: `${s.providerName} · ${fmtYuan(s.price)}`, action: `admGo('market')` }));

    return `<div class="adm-search-pop">
      ${hits.length ? hits.map(h => `<button type="button" onclick="${h.action}"><span class="adm-pill">${h.cat}</span><div><b>${esc(h.title)}</b><small>${esc(h.sub)}</small></div></button>`).join('')
        : `<div class="adm-search-empty">未在当前后台记录中检索到「${esc(UI.searchQuery)}」</div>`}
    </div>`;
  }

  /* ================= 整体框架渲染 ================= */
  function render() {
    const root = document.getElementById('adminApp');
    if (!root) return;
    const session = A.getSession();
    if (!session.signedIn) {
      root.innerHTML = renderLoginGate();
      return;
    }

    const role = A.currentRole();
    const stats = A.summaryStats();
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    let mainHtml = '';
    if (UI.route === 'overview') mainHtml = renderOverview(stats);
    else if (UI.route === 'safety') mainHtml = renderSafety();
    else if (UI.route === 'mentors') mainHtml = renderMentors();
    else if (UI.route === 'market') mainHtml = renderMarket();
    else if (UI.route === 'orders') mainHtml = renderOrders(stats);
    else if (UI.route === 'content') mainHtml = renderContent();
    else if (UI.route === 'settings') mainHtml = renderSettings();

    root.innerHTML = `
      <div class="adm-shell ${UI.mobileNavOpen ? 'nav-open' : ''}">
        <aside class="adm-sidebar" aria-label="后台模块导航">
          <div class="adm-brand">
            <img src="../app/assets/tonglu-logo.svg" alt="同路" />
            <div><b>同路 Admin</b><small>平台治理与风控台</small></div>
          </div>

          <div class="adm-sync-pill" title="与同源 /app/ 实时同步本地业务数据">
            <span class="adm-live-dot"></span>
            <span>${UI.syncPulseAt ? `双端已同步 · ${esc(UI.syncPulseAt)}` : '同源双端实时同步'}</span>
          </div>

          <nav class="adm-nav">
            ${NAV_ITEMS.map(item => {
              const allowed = A.canAccessModule(item.id);
              const count = item.badgeKey ? Number(stats[item.badgeKey] || 0) : 0;
              return `<button type="button" class="adm-nav-item ${UI.route === item.id ? 'active' : ''} ${allowed ? '' : 'is-locked'}" aria-current="${UI.route === item.id ? 'page' : 'false'}" onclick="admGo('${item.id}')">
                <span class="adm-nav-ic">${iconSvg(item.icon)}</span>
                <span class="adm-nav-lbl">${item.label}</span>
                ${!allowed ? '<span class="adm-lock" title="当前岗位无权访问">🔒</span>' : count > 0 ? `<span class="adm-nav-badge is-${item.badgeTone || 'brand'}">${count > 99 ? '99+' : count}</span>` : ''}
              </button>`;
            }).join('')}
          </nav>

          <div class="adm-side-foot">
            <div class="adm-boundary-box">
              <div class="adm-row-between"><b>${esc(role.name)}</b><span>${esc(role.badge)}</span></div>
              <small>禁止越权：${esc(role.forbidden[0])}</small>
            </div>
            <a class="adm-side-link" href="../app/" target="_blank" rel="noopener">↗ 打开学生 / 服务者端 (/app/)</a>
          </div>
        </aside>

        ${UI.mobileNavOpen ? '<div class="adm-nav-mask" onclick="admToggleMobileNav()"></div>' : ''}

        <div class="adm-main-wrap">
          <header class="adm-topbar">
            <div class="adm-top-left">
              <button type="button" class="adm-icon-btn adm-mobile-only" onclick="admToggleMobileNav()" aria-label="展开导航">☰</button>
              <div class="adm-search-box">
                <span class="adm-search-ic">${iconSvg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>')}</span>
                <input type="search" placeholder="全局检索：订单号 / 线索号 / 服务者 / 商品…" value="${esc(UI.searchQuery)}" oninput="admGlobalSearch(this.value)" />
                ${renderGlobalSearchResults()}
              </div>
            </div>

            <div class="adm-top-right">
              <div class="adm-role-switch-wrap">
                <button type="button" class="adm-role-trigger ${UI.roleMenuOpen ? 'is-open' : ''}" onclick="admToggleRoleMenu()" aria-expanded="${UI.roleMenuOpen}">
                  <span class="adm-role-mono is-${esc(role.id)}">${esc(role.monogram || role.name.slice(0, 1))}</span>
                  <span class="adm-rt-copy"><b>${esc(role.name)}</b><small>${esc(role.badge)}</small></span>
                  <span class="adm-caret">▾</span>
                </button>
                ${UI.roleMenuOpen ? `<div class="adm-role-menu" role="menu">
                  <div class="adm-role-menu-head"><b>切换当前值守岗位</b><small>按岗位授予最小权限，操作全程留痕可追溯</small></div>
                  ${A.ROLES.map(r => `<button type="button" class="adm-role-opt ${r.id === role.id ? 'active' : ''}" onclick="admSwitchRole('${esc(r.id)}')">
                    <span class="adm-role-mono is-${esc(r.id)}">${esc(r.monogram || r.name.slice(0, 1))}</span>
                    <div class="adm-role-opt-copy"><b>${esc(r.name)}</b><small>${esc(r.summary || r.badge)}</small></div>
                    ${r.id === role.id ? '<span class="adm-pill brand">当前</span>' : ''}
                  </button>`).join('')}
                  <div class="adm-role-menu-foot">
                    <button type="button" onclick="admSignOut()">锁定 / 切换登录页</button>
                  </div>
                </div>` : ''}
              </div>
              <button type="button" class="adm-icon-btn" onclick="admToggleTheme()" aria-label="切换昼夜紫主题" title="切换白天紫 / 黑夜紫">${isDark ? '☀' : '☾'}</button>
            </div>
          </header>

          <main class="adm-main" id="adminMain">${mainHtml}</main>
        </div>

        ${renderDrawer()}
        ${renderModal()}
      </div>
    `;
  }

  /* ================= 全局事件处理器（供内联绑定调用） ================= */
  window.admGo = function (route, subTab) {
    if (route === 'settings' && subTab) UI.settingsTab = subTab;
    UI.searchQuery = '';
    go(route);
  };
  window.admToggleMobileNav = function () { UI.mobileNavOpen = !UI.mobileNavOpen; render(); };
  window.admToggleRoleMenu = function () { UI.roleMenuOpen = !UI.roleMenuOpen; render(); };
  window.admToggleTheme = toggleTheme;
  window.admOpenRoleHint = function () {
    const r = A.currentRole();
    showToast(`${r.name} 严禁越权：${r.forbidden.join('；')}`);
  };
  window.admSwitchRole = function (roleId, targetRoute) {
    try {
      A.switchRole(roleId);
      UI.roleMenuOpen = false;
      UI.drawer = null;
      UI.modal = null;
      UI.inspectedClues = {};
      if (targetRoute) go(targetRoute);
      else render();
      showToast(`已切换值守岗位：${A.currentRole().name}`);
    } catch (e) { showToast(e.message, 'danger'); }
  };
  window.admSignOut = function () { A.signOutAdmin(); UI.roleMenuOpen = false; UI.drawer = null; UI.modal = null; render(); };
  window.admSignIn = function (roleId) { A.signInAdmin(roleId); go('overview'); showToast(`当前值守岗位：${A.currentRole().name}`); };
  window.admSetFilter = function (key, value) { UI[key] = value; render(); };
  window.admSetInput = function (key, value) { UI[key] = value; render(); };
  window.admGlobalSearch = function (value) { UI.searchQuery = value; render(); };
  window.admJumpSearch = function (route, drawerType, id) { UI.searchQuery = ''; UI.drawer = { type: drawerType, id }; go(route); };
  window.admJumpClue = function (clueId) { UI.searchQuery = ''; UI.selectedClueId = clueId; UI.safetyStatus = 'all'; go('safety'); };

  window.admSelectClue = function (clueId) { UI.selectedClueId = clueId; render(); };
  window.admInspectClue = function (clueId) {
    try {
      UI.inspectedClues[clueId] = A.inspectSafetyContext(clueId);
      render();
      showToast('已展开限定上下文，本次查阅已写入审计日志');
    } catch (e) { showToast(e.message, 'danger'); }
  };
  window.admSubmitSafetyDecision = function (event, clueId) {
    event.preventDefault();
    const f = new FormData(event.target);
    try {
      A.decideSafetyClue(clueId, { action: f.get('action'), clause: f.get('clause'), reason: f.get('reason') });
      delete UI.inspectedClues[clueId];
      render();
      showToast('审核处置已落库并同步通知双方');
    } catch (e) { showToast(e.message, 'danger'); }
  };
  window.admSubmitAppeal = function (event, clueId) {
    event.preventDefault();
    const f = new FormData(event.target);
    try {
      A.reviewSafetyAppeal(clueId, { overturn: f.get('overturn') === 'true', reason: f.get('reason') });
      delete UI.inspectedClues[clueId];
      render();
      showToast('申诉复核结论已生效并同步通知');
    } catch (e) { showToast(e.message, 'danger'); }
  };

  window.admOpenDrawer = function (type, id) { UI.drawer = { type, id, extra: {} }; render(); };
  window.admCloseDrawer = function () { UI.drawer = null; render(); };
  window.admPreviewProof = function (mentorId) {
    try {
      A.logProofView(mentorId);
      if (UI.drawer) UI.drawer.extra = { ...(UI.drawer.extra || {}), proofOpen: true };
      render();
      showToast('已加载水印预览并写入查阅审计');
    } catch (e) { showToast(e.message, 'danger'); }
  };
  window.admSubmitMentorVerify = function (event, mentorId) {
    event.preventDefault();
    const f = new FormData(event.target);
    try {
      A.verifyMentor(mentorId, {
        decision: f.get('decision'),
        scopes: f.getAll('scopes'),
        reason: f.get('reason')
      });
      UI.drawer = null;
      render();
      showToast('服务者资质核验状态已同步至双端');
    } catch (e) { showToast(e.message, 'danger'); }
  };
  window.admResumeMentor = function (mentorId) {
    try {
      A.setMentorAcceptingByAdmin(mentorId, true, '运营复核通过，恢复新单接收');
      UI.drawer = null;
      render();
      showToast('已恢复该服务者接单状态');
    } catch (e) { showToast(e.message, 'danger'); }
  };

  window.admModerateSkuQuick = function (skuId, action) {
    try {
      A.moderateSku(skuId, { action, reason: action === 'restore' ? '整改合规后恢复上架' : '调整精选推荐状态' });
      render();
      showToast('商品状态已实时同步至同路集市');
    } catch (e) { showToast(e.message, 'danger'); }
  };
  window.admModerateDemandQuick = function (demandId, action) {
    try {
      A.moderateDemand(demandId, { action, reason: '' });
      render();
      showToast(action === 'mask_privacy' ? '已完成二次隐私脱敏并同步' : '已向对应学科服务者发送定向提醒');
    } catch (e) { showToast(e.message, 'danger'); }
  };

  window.admFinanceSettle = function (orderId) {
    try {
      A.financeSettleSkuOrder(orderId, '学生已确认验收，核对金额一致放款');
      render();
      showToast('已完成财务结算并通知服务者');
    } catch (e) { showToast(e.message, 'danger'); }
  };

  window.admSetNoticeStatus = function (st) { UI.noticeStatusFilter = st; UI.noticePage = 1; render(); };
  window.admSetNoticeQuery = function (q) { UI.noticeQuery = q; UI.noticePage = 1; render(); };
  window.admNoticePage = function (p) { UI.noticePage = p; render(); };
  window.admPrecisionHint = function (val) {
    if (val === 'date') showToast('日期级精度：请仅填 YYYY-MM-DD，严禁补充 23:59');
    if (val === 'month') showToast('月份级精度：仅填 YYYY-MM 或留空显示待公布');
  };
  window.admSubmitNoticePatch = function (event, noticeId) {
    event.preventDefault();
    const f = new FormData(event.target);
    try {
      A.updateNoticePatch(noticeId, {
        deadlinePrecision: f.get('deadlinePrecision'),
        deadline: f.get('deadline'),
        url: f.get('url'),
        rescheduleReminders: f.get('rescheduleReminders') === 'on',
        changeNote: f.get('changeNote')
      });
      UI.drawer = null;
      render();
      showToast('通知版本已更新并记录审计日志');
    } catch (e) { showToast(e.message, 'danger'); }
  };
  window.admAddGuide = function (event) {
    event.preventDefault();
    const f = Object.fromEntries(new FormData(event.target));
    try {
      A.addCustomGuide(f);
      event.target.reset();
      render();
      showToast('新指南已上线并同步至学生保研经验库');
    } catch (e) { showToast(e.message, 'danger'); }
  };
  window.admRemoveGuide = function (guideId) {
    try { A.removeCustomGuide(guideId); render(); showToast('已从保研经验库下线'); }
    catch (e) { showToast(e.message, 'danger'); }
  };
  window.admModCommunityPost = function (postId, action) {
    try {
      const reason = action === 'hide' ? '经内容审核存在不合规引导或广告，暂作下架处理' : '复核通过，恢复社区展示';
      A.moderateCommunityPost(postId, { action, reason });
      render();
      showToast(action === 'hide' ? '已下架该帖子并同步 /app/' : '已恢复帖子展示并同步 /app/');
    } catch (e) { showToast(e.message, 'danger'); }
  };
  window.admSaveRightsConfig = function (event) {
    event.preventDefault();
    const form = event.target, f = new FormData(form);
    try {
      const next = A.saveRightsConfig({
        chatDailyLimit: f.get('chatDailyLimit'),
        positionTotalLimit: f.get('positionTotalLimit'),
        inviterAiBonus: f.get('inviterAiBonus'),
        inviteeAiBonus: f.get('inviteeAiBonus'),
        couponAmount: f.get('couponAmount'),
        couponThreshold: f.get('couponThreshold'),
        validDays: f.get('validDays'),
        refundOnFail: form.elements.refundOnFail.checked
      }, f.get('reason'));
      render();
      showToast(`权益配置 v${next.version} 已发布并实时生效`);
    } catch (e) { showToast(e.message, 'danger'); }
  };
  window.admGrantRightsReward = function (event) {
    event.preventDefault();
    const f = new FormData(event.target);
    try {
      A.grantRightsReward({ kind: f.get('kind'), amount: f.get('amount'), reason: f.get('reason') });
      event.target.reset();
      render();
      showToast('已发放活动额度并记入流水');
    } catch (e) { showToast(e.message, 'danger'); }
  };
  window.admResolveMilestone = function (orderId, idx, decision) {
    try {
      A.resolveMilestoneDispute(orderId, idx, decision, decision === 'release' ? '核查交付记录完整有效，支持释放该阶段款项' : '核查该阶段未按约交付，支持阶段退款');
      render();
      showToast(decision === 'release' ? '已裁决释放该阶段款项' : '已裁决退款并更新订单状态');
    } catch (e) { showToast(e.message, 'danger'); }
  };

  window.admSaveConfig = function (event) {
    event.preventDefault();
    const form = event.target;
    const f = new FormData(form);
    try {
      const next = A.saveConfig({
        aiDailyQuota: f.get('aiDailyQuota'),
        quotaResetTime: f.get('quotaResetTime'),
        quotaExhaustedNotice: f.get('quotaExhaustedNotice'),
        mentorDefaultCapacity: f.get('mentorDefaultCapacity'),
        mentorMaxCapacity: f.get('mentorMaxCapacity'),
        autoConfirmDays: f.get('autoConfirmDays'),
        platformFeeRate: f.get('platformFeeRate'),
        safetySampleRate: f.get('safetySampleRate'),
        allowChatImages: form.elements.allowChatImages.checked,
        dutySchedule: f.get('dutySchedule')
      }, f.get('reason'));
      render();
      showToast(`配置 ${next.version} 已发布生效（历史订单不受影响）`);
    } catch (e) { showToast(e.message, 'danger'); }
  };

  window.admPublishAnnouncement = function (event) {
    event.preventDefault();
    const f = new FormData(event.target);
    try {
      A.publishAnnouncement({ title: f.get('title'), body: f.get('body'), target: f.get('target') });
      event.target.reset();
      render();
      showToast('系统公告已实时推送至 /app/ 消息中心顶部');
    } catch (e) { showToast(e.message, 'danger'); }
  };

  window.admAddStaff = function (event) {
    event.preventDefault();
    const f = new FormData(event.target);
    try {
      A.saveStaffMember({ name: f.get('name'), account: f.get('account'), roleId: f.get('roleId') });
      event.target.reset();
      render();
      showToast('已新增后台成员并记录审计日志');
    } catch (e) { showToast(e.message, 'danger'); }
  };
  window.admToggleStaff = function (staffId) {
    try { A.toggleStaffStatus(staffId); render(); showToast('后台账号状态已更新'); }
    catch (e) { showToast(e.message, 'danger'); }
  };

  window.admOpenModal = function (type, id, title) { UI.modal = { type, id, title }; render(); };
  window.admCloseModal = function () { UI.modal = null; render(); };
  window.admSubmitModal = function (event) {
    event.preventDefault();
    const m = UI.modal;
    if (!m) return;
    const f = new FormData(event.target);
    try {
      if (m.type === 'force_off_sku') A.moderateSku(m.id, { action: 'force_off', reason: f.get('reason') });
      else if (m.type === 'withdraw_demand') A.moderateDemand(m.id, { action: 'withdraw', reason: f.get('reason') });
      else if (m.type === 'suspend_mentor') { A.setMentorAcceptingByAdmin(m.id, false, f.get('reason')); UI.drawer = null; }
      else if (m.type === 'arbitrate_dispute') A.handleDispute(m.id, { decision: f.get('decision'), reason: f.get('reason') });
      else if (m.type === 'execute_refund') A.financeExecuteRefund(m.id, f.get('reason'));
      else if (m.type === 'resolve_feedback') A.resolveFeedback(m.id, f.get('reason'));
      else if (m.type === 'handle_privacy') A.handlePrivacyRequest(m.id, f.get('reason'));
      else if (m.type === 'edit_training') A.updateTrainingGuide(m.id, { title: f.get('title'), desc: f.get('desc'), steps: f.get('steps'), reason: f.get('reason') });
      UI.modal = null;
      render();
      showToast('操作已生效并同步记录审计日志');
    } catch (e) { showToast(e.message, 'danger'); }
  };

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  window.admExportAuditJson = function () {
    try {
      A.assertPermission('audit.export', '导出审计日志');
      downloadFile(`tonglu-audit-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ exportedAt: new Date().toISOString(), count: A.getAuditLogs().length, logs: A.getAuditLogs() }, null, 2), 'application/json;charset=utf-8');
      showToast('审计日志 JSON 已导出');
    } catch (e) { showToast(e.message, 'danger'); }
  };

  window.admExportFinanceCsv = function () {
    try {
      A.assertPermission('finance.export', '导出财务对账单');
      const rows = A.listAllOrders().skuOrders;
      const head = ['订单编号', '服务商品', '学生', '服务者', '金额', '支付渠道', '流水号', '订单状态', '结算状态', '是否体验单', '创建时间'];
      const lines = [head.join(','), ...rows.map(o => [o.orderNo, o.title, o.studentName, o.providerName, o.price, o.channelLabel, o.tradeNo || '', o.status, o.settlementStatus, o.demoPayment ? '体验单' : '实付单', o.createdAt].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))];
      downloadFile(`tonglu-finance-ledger-${new Date().toISOString().slice(0, 10)}.csv`, '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8');
      showToast('财务对账单 CSV 已导出');
    } catch (e) { showToast(e.message, 'danger'); }
  };

  /* 跨标签页实时同步监听：当 /app/ 下单、发需求、举报聊天或提交反馈时，后台自动刷新 */
  window.addEventListener('storage', () => {
    const d = new Date();
    UI.syncPulseAt = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    render();
  });

  window.addEventListener('hashchange', () => {
    UI.route = parseRoute();
    render();
  });

  document.addEventListener('click', (e) => {
    let changed = false;
    if (UI.roleMenuOpen && !e.target.closest('.adm-role-switch-wrap')) { UI.roleMenuOpen = false; changed = true; }
    if (UI.searchQuery && !e.target.closest('.adm-search-box')) { UI.searchQuery = ''; changed = true; }
    if (changed) render();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (UI.modal) { UI.modal = null; render(); }
      else if (UI.drawer) { UI.drawer = null; render(); }
      else if (UI.roleMenuOpen) { UI.roleMenuOpen = false; render(); }
    }
  });

  initTheme();
  UI.route = parseRoute();
  render();
  // 首屏完成后在空闲时段后台预热 9,689 条真实院校快照
  setTimeout(loadDatasetsAsync, 180);
})();
