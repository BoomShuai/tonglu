/* 同路 · 学生主动发布需求与服务者需求沟通模块 V1.2
 * - 服务者端「发布 → 学生需求」：匿名需求筛选、查看完整需求、先「聊一聊」进入聊天咨询，沟通后再「确认接单」
 * - 学生端「我的发布需求」：四类真实状态统计、状态筛选、咨询会话直达、订单关联入口与撤回二次校验
 * - 完整保留 V1.2 AI 定位草稿、保研/竞赛双业务线、84 项赛事关联与个人档案逐项授权隐私边界（T06 / T07）
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'tonglu-student-demands-v1';
  const CATEGORIES = [
    { name: '简历润色', desc: '优化简历结构、科研竞赛经历与个人陈述', items: ['简历结构优化', '科研经历表达', '竞赛经历表达', '个人陈述修改'] },
    { name: '面试模拟', desc: '针对目标项目进行模拟问答与复盘', items: ['综合面试', '专业课面试', '英语面试', '面试复盘'] },
    { name: '保研辅导', desc: '围绕院校定位、夏令营与预推免提供经验指导', items: ['院校定位', '夏令营申请', '预推免申请', '申请材料准备', '保研经验分享'] },
    { name: '科研辅导', desc: '围绕科研入门、课题研究、论文阅读与学术能力提升提供指导', items: ['科研入门', '课题研究', '论文阅读与写作', '研究方法'] }
  ];

  let editingId = '';
  let providerFilter = '全部';
  let studentDemandFilter = 'all';
  const originalHome = PAGES.home;
  const originalMe = PAGES.me;
  const market = window.TongluMarket;
  let disciplineFilter = '全部', sortMode = 'recommended', rankKey = '', rankCache = [], rankError = '', rankLoading = false, rankSerial = 0;
  const originalRender = render;
  const originalActionbar = actionbar;

  const escapeHtml = (value) => {
    const h = window.__TL && window.__TL.H;
    if (typeof h === 'function') return h(String(value == null ? '' : value));
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  };

  const lineNames = {postgrad: '保研辅导', competition: '竞赛辅导', research: '科研辅导'};
  const lineName = key => lineNames[key] || '保研辅导';
  function priceLabel({minPrice: min, maxPrice: max}) {
    if (Number.isFinite(min) && Number.isFinite(max)) return '¥' + min + ' — ¥' + max;
    if (Number.isFinite(min)) return '¥' + min + ' 起';
    return Number.isFinite(max) ? '最高 ¥' + max : '';
  }

  function readDemands() {
    return market.demands().map(item => ({
      ...item,
      categories: (item.categories || []).map(name => name === '竞赛科研辅导' ? '科研竞赛规划（保研延伸）' : name === '保研规划辅导' ? '保研辅导' : name)
    }));
  }

  function writeDemands(items) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      return true;
    } catch (_) {
      if (typeof toast === 'function') toast('未能保存，请检查设备存储空间或浏览器设置后重试');
      return false;
    }
  }

  function currentBg() {
    return window.__TL && window.__TL.bg ? window.__TL.bg : {};
  }

  function formatDate(value) {
    if (!value) return '时间待定';
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value);
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function compName(id) {
    return window.TL_COMPETITIONS?.byId(id)?.name || '';
  }

  function demandState(item) {
    if (item.status === 'withdrawn') return 'withdrawn';
    if (item.acceptStatus === 'completed') return 'completed';
    if (item.acceptStatus === 'accepted') return 'accepted';
    return 'open';
  }

  function demandStateLabel(state) {
    return ({ open: '招募中', accepted: '已承接', completed: '已完成', withdrawn: '已撤回' })[state] || '状态待确认';
  }

  function demandChatsFor(demandId, mentorId) {
    try {
      const list = window.__TL?.consults?.() || [];
      return list.filter(c => c && c.demandId === demandId && (!mentorId || c.providerId === mentorId));
    } catch (_) {
      return [];
    }
  }

  function categoryOptions(selected) {
    const options = CATEGORIES.slice();
    if (selected.includes('科研竞赛规划（保研延伸）')) options.push({name:'科研竞赛规划（保研延伸）'});
    return options.map(category => {
      const checked = selected.includes(category.name) ? 'checked' : '';
      return `<label class="tl-demand-chip ${checked ? 'is-selected' : ''}">
        <input type="checkbox" name="categories" value="${escapeHtml(category.name)}" ${checked}>
        <span>${escapeHtml(category.name)}</span>
      </label>`;
    }).join('');
  }

  PAGES.home = function () { return originalHome(); };
  PAGES.me = function () { return originalMe(); };

  /* ==================== 1. 学生发布 / 编辑需求表单（完整保留 V1.2 隐私逐项授权与赛事关联） ==================== */
  function studentDemandForm() {
    const bg = currentBg();
    const existing = editingId ? readDemands().find(item => item.id === editingId) : null;
    if (existing && existing.acceptStatus !== 'open') return '<div class="page v9-page tl-market-page"><p class="v9-market-lead">需求已被承接，无法修改。</p><button type="button" class="v9-primary" onclick="go(\'#/studentDemandList\')">返回我的需求</button></div>';
    const aiDraft = !existing ? (window.TongluV12?.getAiDemandDraft?.() || null) : null;
    const businessLine = existing?.businessLine || aiDraft?.businessLine || 'postgrad';
    const competitionId = existing?.competitionId || aiDraft?.competitionId || '';
    const selected = (existing?.categories || aiDraft?.categories || []).map(name => name === '保研规划辅导' ? '保研辅导' : name);
    const discipline = existing?.discipline || aiDraft?.discipline || '通用学科';
    const majorVal = existing ? (existing.major || '') : '';
    const expectedTime = existing?.expectedTime || aiDraft?.expectedTime || '';
    const description = existing?.description || aiDraft?.description || '';
    const comps = window.TL_COMPETITIONS?.ITEMS || [];
    const authSet = new Set(Array.isArray(existing?.authorizedFields) ? existing.authorizedFields : []);
    const noticePreview = aiDraft?.noticeTitle ? `${aiDraft.noticeTitle}${aiDraft.noticeSummary ? '：' + aiDraft.noticeSummary : ''}` : (existing?.noticeSummary || '');

    return `<div class="page v9-page tl-market-page tl-demand-page tl-demand-simple">
      <h1>${existing ? '修改我的需求' : aiDraft ? '发布我的需求（AI 草稿）' : '发布我的需求'}</h1>
      <p class="v9-market-lead">简明写清服务类型、专业/赛事方向与具体诉求；个人档案默认不公开，由你主动勾选授权后才展示。</p>
      ${aiDraft ? `<div class="tl-ai-draft-banner" data-ai-draft-banner>
        <div><b>已根据 AI 对话生成可编辑草稿</b><small>你可以自由修改分类、说明与时间；草稿不会自动发布，也绝不会自动附带你的个人档案或定位摘要。</small></div>
        <button type="button" class="v9-fav-btn" onclick="tlClearAiDemandDraft()">清空草稿</button>
      </div>` : ''}
      <form class="tl-demand-form" onsubmit="saveStudentDemand(event)">
        <input type="hidden" name="fromAiDraft" value="${aiDraft ? '1' : ''}">
        <div class="tl-demand-cat-wrap">
          <span class="tl-demand-field-label">服务分类（可多选）</span>
          <div class="tl-demand-category-grid tl-demand-chip-grid">${categoryOptions(selected)}</div>
          <small class="tl-demand-error" id="tl-demand-category-error" aria-live="polite"></small>
        </div>
        <div class="tl-demand-field-grid tl-demand-publish-grid">
          <label><span>业务线</span><select name="businessLine" onchange="document.getElementById('tl-demand-comp-row').style.display=this.value==='competition'?'block':'none'"><option value="postgrad" ${businessLine === 'postgrad' ? 'selected' : ''}>保研辅导</option><option value="competition" ${businessLine === 'competition' ? 'selected' : ''}>竞赛辅导</option><option value="research" ${businessLine === 'research' ? 'selected' : ''}>科研辅导</option></select></label>
          <label><span>学科分类</span><select name="discipline">${market.disciplines.map(x => `<option ${x === discipline ? 'selected' : ''}>${escapeHtml(x)}</option>`).join('')}</select></label>
          <label id="tl-demand-comp-row" class="tl-demand-span-full" style="display:${businessLine === 'competition' ? 'block' : 'none'}"><span>关联竞赛赛事（选填）</span>
            <select name="competitionId">
              <option value="">暂不指定具体赛事</option>
              ${comps.map(c => `<option value="${escapeHtml(c.id)}" ${c.id === competitionId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
          </label>
          <label><span>本科专业（选填）</span><input name="major" maxlength="80" value="${escapeHtml(majorVal)}" placeholder="例如：计算机科学"></label>
          <label><span>期望开始时间（选填）</span><input type="date" name="expectedTime" value="${escapeHtml(expectedTime)}"></label>
        </div>
        <div class="tl-demand-price-wrap">
          <span class="tl-demand-field-label">理想价格区间（选填）</span>
          <div class="tl-demand-price-grid">
            <label class="tl-demand-price-input"><span aria-hidden="true">¥</span><input type="number" name="minPrice" min="0" step="0.01" inputmode="decimal" value="${escapeHtml(existing?.minPrice ?? '')}" placeholder="最低价格（元）" aria-label="最低价格（元）"></label>
            <span class="tl-demand-price-separator">—</span>
            <label class="tl-demand-price-input"><span aria-hidden="true">¥</span><input type="number" name="maxPrice" min="0" step="0.01" inputmode="decimal" value="${escapeHtml(existing?.maxPrice ?? '')}" placeholder="最高价格（元）" aria-label="最高价格（元）"></label>
          </div>
          <small class="tl-demand-error" id="tl-demand-price-error" aria-live="polite"></small>
        </div>
        <label class="tl-demand-textarea-wrap"><span>具体需求说明（可编辑）</span><textarea name="description" rows="5" maxlength="800" minlength="10" required placeholder="例如：希望梳理两段课程项目并优化简历结构，或制定数学建模备赛计划，10—800 字。">${escapeHtml(description)}</textarea></label>

        <section class="tl-privacy-auth-box" data-privacy-auth-panel>
          <label class="tl-demand-opt"><span>个人档案与定位摘要授权</span><input type="checkbox" name="profileConsent" role="switch" aria-controls="tl-demand-sharing" ${authSet.size?'checked':''} onchange="const fields=this.form.elements.sharing;fields.disabled=fields.hidden=!this.checked"></label>
          <p>默认全部不公开。开启后仅展示下方勾选的字段，简历原件与证明材料不会随需求发送。</p>
          <fieldset id="tl-demand-sharing" name="sharing" ${authSet.size?'':'hidden disabled'}>
          <label class="tl-privacy-check"><input type="checkbox" name="shareSchool" value="1" ${authSet.has('school') ? 'checked' : ''}><span><b>授权公开本科院校</b><small>预览：${escapeHtml(bg.school || '档案未填写')}</small></span></label>
          <label class="tl-privacy-check"><input type="checkbox" name="shareGrade" value="1" ${authSet.has('grade') ? 'checked' : ''}><span><b>授权公开当前年级</b><small>预览：${escapeHtml(bg.grade || '档案未填写')}</small></span></label>
          <label class="tl-privacy-check"><input type="checkbox" name="shareRank" value="1" ${authSet.has('rank') ? 'checked' : ''}><span><b>授权公开成绩排名</b><small>预览：${escapeHtml(bg.rank || '档案未填写')}</small></span></label>
          <label class="tl-privacy-check"><input type="checkbox" name="shareTarget" value="1" ${authSet.has('target') ? 'checked' : ''}><span><b>授权公开意向院校与目标专业</b><small>预览：${escapeHtml([bg.targetSchool, bg.targetMajor].filter(Boolean).join(' · ') || '档案未填写')}</small></span></label>
          ${noticePreview ? `<label class="tl-privacy-check"><input type="checkbox" name="shareNotice" value="1" ${authSet.has('noticeSummary') ? 'checked' : ''}><span><b>授权附带本次 AI 定位摘要 / 引用通知</b><small>预览：${escapeHtml(noticePreview)}</small></span></label><input type="hidden" name="noticePreview" value="${escapeHtml(noticePreview)}">` : ''}
          </fieldset>
        </section>

        <p class="v9-market-footnote">公开需求会自动隐藏手机号、证件号与邮箱，请勿在描述中填写姓名或其他隐私信息。</p>
        <button type="submit" class="v9-primary tl-market-wide">${existing ? '保存修改' : '确认发布需求'} →</button>
        <button type="button" class="tl-demand-sublink" onclick="go('#/studentDemandList')">查看我已发布的需求 ›</button>
      </form>
    </div>`;
  }

  /* ==================== 2. 学生端「我的发布需求」管理页（改版 UI + 咨询会话直达） ==================== */
  function studentDemandOrderMap() {
    try {
      const orders = typeof market.studentOrders === 'function' ? market.studentOrders() : [];
      return new Map(orders.filter(order => order.sourceType === 'demand').map(order => [order.sourceId, order]));
    } catch (_) {
      return new Map();
    }
  }

  function studentDemandManagementCard(item, order) {
    const state = demandState(item);
    const categories = (item.categories || []).map(name => `<span class="tl-demand-tag">${escapeHtml(name)}</span>`).join('');
    const lineTag = item.businessLine === 'competition'
      ? `<span class="tl-badge-line is-comp">竞赛辅导${item.competitionId ? ' · ' + escapeHtml(compName(item.competitionId)) : ''}</span>`
      : `<span class="tl-badge-line">${lineName(item.businessLine)}</span>`;
    const background = [item.school, item.major, item.grade].filter(Boolean).join(' · ');
    const target = [item.targetSchool, item.targetMajor].filter(Boolean).join(' · ');
    const providerName = item.acceptedBy?.mentorName || order?.providerName || '服务者';
    const orderStatus = order?.status === 'completed' || state === 'completed' ? '服务已完成' : '服务进行中';
    const chats = demandChatsFor(item.id);
    const primaryChat = chats[0] || null;

    let statusPanel = '';
    if (state === 'open') {
      statusPanel = chats.length
        ? `<div class="tl-demand-owner-status is-consulting"><span class="tl-demand-owner-status-icon">💬</span><span><b>已有 ${chats.length} 位服务者发起咨询</b><small>点击下方「进入聊天」沟通服务范围与安排。</small></span></div>`
        : `<div class="tl-demand-owner-status is-open"><span class="tl-demand-owner-status-icon">⌛</span><span><b>当前承接状态：等待服务者咨询与承接</b><small>需求仍在招募中，服务者可向你发起咨询。</small></span></div>`;
    } else if (state === 'accepted' || state === 'completed') {
      statusPanel = `<div class="tl-demand-owner-status ${state === 'completed' ? 'is-completed' : 'is-accepted'}"><span class="tl-demand-owner-status-icon">♧</span><span><b>承接服务者：${escapeHtml(providerName)}</b><small>${escapeHtml(order ? orderStatus : '已承接，订单记录待同步')}</small></span></div>`;
    } else {
      statusPanel = `<div class="tl-demand-owner-status is-withdrawn"><span class="tl-demand-owner-status-icon">－</span><span><b>需求已撤回</b><small>服务者已无法继续咨询或承接这条需求。</small></span></div>`;
    }

    let actions = '';
    if (state === 'open') {
      actions = `<div class="tl-demand-owner-actions">${primaryChat ? `<button class="tl-demand-secondary" type="button" onclick="openTongluConversation('${escapeHtml(primaryChat.id)}')">进入聊天</button>` : ''}<button class="tl-demand-link" type="button" onclick="editStudentDemand('${escapeHtml(item.id)}')">修改需求</button><button class="tl-demand-danger" type="button" onclick="withdrawStudentDemand('${escapeHtml(item.id)}')">撤回需求</button></div>`;
    } else if (state === 'accepted' || state === 'completed') {
      const chatAction = primaryChat ? `openTongluConversation('${escapeHtml(primaryChat.id)}')` : "go('#/messages')";
      actions = `<div class="tl-demand-owner-actions">${order ? `<button class="tl-demand-secondary" type="button" onclick="go('#/studentOrders')">查看订单</button>` : `<span class="tl-demand-owner-note">订单记录同步中</span>`}<button class="tl-demand-link" type="button" onclick="${chatAction}">联系服务者</button></div>`;
    } else {
      actions = `<div class="tl-demand-owner-actions"><span class="tl-demand-owner-note">仅保留记录，不可再次承接</span></div>`;
    }

    return `<article class="tl-demand-card tl-demand-owner-card" data-demand-state="${state}">
      <div class="tl-demand-owner-card-head">
        <div class="tl-demand-owner-title">
          <span class="tl-demand-owner-category-icon">${item.businessLine === 'competition' ? '🏆' : state === 'accepted' ? '✦' : '◇'}</span>
          <div>
            <h3>${escapeHtml((item.categories || []).join(' · ') || '辅导服务需求')}</h3>
            <div class="tl-demand-tags">${lineTag}${categories}</div>
          </div>
        </div>
        <span class="tl-demand-status is-${state}">${demandStateLabel(state)}</span>
      </div>
      <p class="tl-demand-owner-description">${escapeHtml(item.description || '暂无需求描述')}</p>
      ${priceLabel(item) ? `<p class="tl-demand-owner-meta">理想价格　${priceLabel(item)}</p>` : ''}
      ${background ? `<p class="tl-demand-owner-meta"><span>⌂</span>${escapeHtml(background)}</p>` : ''}
      ${target ? `<p class="tl-demand-owner-meta"><span>◎</span>${escapeHtml(target)}</p>` : ''}
      ${statusPanel}
      <div class="tl-demand-owner-card-foot"><time>◷ 发布于 ${escapeHtml(formatDate(item.createdAt))}</time>${actions}</div>
    </article>`;
  }

  function studentDemandList() {
    let items;
    try {
      items = readDemands().slice().sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
    } catch (error) {
      return `<div class="page tl-demand-page tl-demand-list-redesign"><div class="tl-demand-list-error"><b>暂时无法读取需求记录</b><p>${escapeHtml(error.message || '请刷新页面后重试。')}</p></div></div>`;
    }
    const counts = {
      all: items.length,
      open: items.filter(item => demandState(item) === 'open').length,
      accepted: items.filter(item => demandState(item) === 'accepted').length,
      completed: items.filter(item => demandState(item) === 'completed').length,
      withdrawn: items.filter(item => demandState(item) === 'withdrawn').length
    };
    const filters = [
      ['all', '全部', counts.all], ['open', '招募中', counts.open], ['accepted', '已承接', counts.accepted],
      ['completed', '已完成', counts.completed], ['withdrawn', '已撤回', counts.withdrawn]
    ];
    const filtered = studentDemandFilter === 'all' ? items : items.filter(item => demandState(item) === studentDemandFilter);
    const orderMap = studentDemandOrderMap();
    return `<div class="page tl-demand-page tl-demand-list-redesign">
      ${typeof window.tlStudentMessageTabs === 'function' ? window.tlStudentMessageTabs('demands') : ''}
      <div class="tl-demand-owner-heading"><div><span class="tl-demand-eyebrow">MY REQUESTS</span><h1>我的发布需求</h1><p>查看、管理和跟踪你发布的保研与竞赛辅导需求。</p></div></div>
      <div class="tl-demand-owner-stats" aria-label="需求状态统计">
        <button type="button" class="tl-demand-owner-stat is-open ${studentDemandFilter === 'open' ? 'is-selected' : ''}" onclick="setMyStudentDemandFilter('${studentDemandFilter === 'open' ? 'all' : 'open'}')"><span class="tl-demand-owner-stat-icon">▤</span><b>${counts.open}</b><small>招募中</small></button>
        <button type="button" class="tl-demand-owner-stat is-accepted ${studentDemandFilter === 'accepted' ? 'is-selected' : ''}" onclick="setMyStudentDemandFilter('${studentDemandFilter === 'accepted' ? 'all' : 'accepted'}')"><span class="tl-demand-owner-stat-icon">♧</span><b>${counts.accepted}</b><small>已承接</small></button>
        <button type="button" class="tl-demand-owner-stat is-completed ${studentDemandFilter === 'completed' ? 'is-selected' : ''}" onclick="setMyStudentDemandFilter('${studentDemandFilter === 'completed' ? 'all' : 'completed'}')"><span class="tl-demand-owner-stat-icon">✓</span><b>${counts.completed}</b><small>已完成</small></button>
        <button type="button" class="tl-demand-owner-stat is-withdrawn ${studentDemandFilter === 'withdrawn' ? 'is-selected' : ''}" onclick="setMyStudentDemandFilter('${studentDemandFilter === 'withdrawn' ? 'all' : 'withdrawn'}')"><span class="tl-demand-owner-stat-icon">－</span><b>${counts.withdrawn}</b><small>已撤回</small></button>
      </div>
      <div class="tl-demand-owner-toolbar"><p><span>ⓘ</span>支持匿名发布 · 请勿填写个人敏感信息</p><button class="tl-demand-primary" type="button" onclick="openStudentDemand()">＋ 发布新需求</button></div>
      <div class="tl-demand-owner-filters" role="group" aria-label="按需求状态筛选">${filters.map(([key, label, count]) => `<button type="button" class="${studentDemandFilter === key ? 'is-active' : ''}" aria-pressed="${studentDemandFilter === key}" onclick="setMyStudentDemandFilter('${key}')">${label} <span>${count}</span></button>`).join('')}</div>
      ${filtered.length ? `<div class="tl-demand-owner-list">${filtered.map(item => studentDemandManagementCard(item, orderMap.get(item.id))).join('')}</div>` : `<div class="tl-demand-empty tl-demand-owner-empty"><span>✦</span><h2>${items.length ? '当前状态下暂无需求' : '还没有发布需求'}</h2><p>${items.length ? '可以切换上方状态，查看其他需求记录。' : '描述你需要的帮助，让合适的辅导者主动发现你。'}</p>${!items.length ? `<button class="tl-demand-primary" type="button" onclick="openStudentDemand()">发布第一条需求</button>` : ''}</div>`}
    </div>`;
  }

  PAGES.studentDemand = studentDemandForm;
  PAGES.studentDemandList = studentDemandList;
  NAV.studentDemand = { title: '发布我的需求' };
  NAV.studentDemandList = { title: '我的发布需求' };

  window.setMyStudentDemandFilter = function (value) {
    studentDemandFilter = ['all', 'open', 'accepted', 'completed', 'withdrawn'].includes(value) ? value : 'all';
    render();
  };

  document.addEventListener('change', function (event) {
    if (event.target && event.target.matches('input[name="categories"]')) {
      const label = event.target.closest('.tl-demand-chip, .tl-demand-category-option');
      if (label) label.classList.toggle('is-selected', event.target.checked);
    }
  });

  window.tlClearAiDemandDraft = function () {
    window.TongluV12?.clearAiDemandDraft?.();
    toast('已清空 AI 需求草稿');
    render();
  };
  window.openStudentDemand = function () {
    editingId = '';
    go('#/studentDemand');
  };
  window.editStudentDemand = function (id) {
    if (window.__TL?.role !== 'student') { toast('请切换到学生身份管理自己的需求'); return; }
    const item = readDemands().find(x => x.id === id);
    if (!item || item.acceptStatus !== 'open') { toast('需求已被承接或不存在，无法修改'); return; }
    editingId = id;
    go('#/studentDemand');
  };
  window.saveStudentDemand = function (event) {
    event.preventDefault();
    if (window.__TL?.role !== 'student') { toast('请使用学生身份发布需求'); return; }
    const form = event.currentTarget;
    const selected = Array.from(form.querySelectorAll('input[name="categories"]:checked')).map(input => input.value);
    const error = document.getElementById('tl-demand-category-error');
    if (!selected.length) {
      if (error) error.textContent = '请至少选择一类需要的服务。';
      form.querySelector('.tl-demand-category-grid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (error) error.textContent = '';
    const data = new FormData(form);
    const parsePrice = key => data.get(key) === '' ? null : Number(data.get(key));
    const minPrice = parsePrice('minPrice'), maxPrice = parsePrice('maxPrice');
    const priceError = form.querySelector('#tl-demand-price-error');
    priceError.textContent = '';
    if ([minPrice,maxPrice].some(v => v !== null && (!Number.isFinite(v) || v < 0))) {
      priceError.textContent = '请填写非负价格。';
      return;
    }
    if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
      priceError.textContent = '最高价格不能低于最低价格。';
      form.elements.maxPrice.focus();
      return;
    }
    const description = String(data.get('description') || '').trim();
    if (description.length < 10) { toast('请至少用 10 个字描述你的需求'); return; }
    const items = readDemands();
    const now = new Date().toISOString();
    const current = editingId ? items.find(item => item.id === editingId) : null;
    if (editingId && (!current || current.acceptStatus !== 'open')) { toast('需求已被承接或不存在，无法修改'); return; }
    const bg = currentBg();
    const authorizedFields = [];
    const shareSchool = !!data.get('shareSchool');
    const shareGrade = !!data.get('shareGrade');
    const shareRank = !!data.get('shareRank');
    const shareTarget = !!data.get('shareTarget');
    const shareNotice = !!data.get('shareNotice');
    if (shareSchool) authorizedFields.push('school');
    if (shareGrade) authorizedFields.push('grade');
    if (shareRank) authorizedFields.push('rank');
    if (shareTarget) authorizedFields.push('target');
    if (shareNotice) authorizedFields.push('noticeSummary');

    const record = {
      id: current ? current.id : `sd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      businessLine: ['research','competition'].includes(data.get('businessLine')) ? data.get('businessLine') : 'postgrad',
      minPrice, maxPrice, profileConsent: authorizedFields.length > 0,
      competitionId: data.get('businessLine') === 'competition' ? String(data.get('competitionId') || '').trim() : '',
      source: data.get('fromAiDraft') === '1' ? 'ai_draft' : (current?.source || 'manual'),
      authorizedFields,
      // 隐私红线（T07）：严格按学生主动勾选授权项写入公开需求，默认不自动携带个人档案！
      school: shareSchool ? String(bg.school || current?.school || '').trim().slice(0, 80) : '',
      major: String(data.get('major') || '').trim().slice(0, 80),
      discipline: market.disciplines.includes(data.get('discipline')) ? data.get('discipline') : '通用学科',
      acceptStatus: current?.acceptStatus || 'open',
      acceptedBy: current?.acceptedBy || null,
      grade: shareGrade ? String(bg.grade || current?.grade || '').trim() : '',
      rank: shareRank ? String(bg.rank || current?.rank || '').trim().slice(0, 40) : '',
      targetSchool: shareTarget ? String(bg.targetSchool || current?.targetSchool || '').trim().slice(0, 100) : '',
      targetMajor: shareTarget ? String(bg.targetMajor || current?.targetMajor || '').trim().slice(0, 100) : '',
      noticeSummary: shareNotice ? String(data.get('noticePreview') || current?.noticeSummary || '').trim().slice(0, 300) : '',
      categories: selected,
      description: description.slice(0, 800),
      expectedTime: String(data.get('expectedTime') || ''),
      status: 'published',
      createdAt: current?.createdAt || now,
      updatedAt: now
    };
    if (current) items[items.findIndex(item => item.id === current.id)] = record;
    else items.unshift(record);
    if (!writeDemands(items)) return;
    window.TongluV12?.clearAiDemandDraft?.();
    editingId = '';
    toast(current ? '需求已更新' : '需求已发布');
    go('#/studentDemandList');
  };

  window.withdrawStudentDemand = function (id) {
    if (window.__TL?.role !== 'student') { toast('请使用学生身份管理需求'); return; }
    const findLatest = () => market.demands().find(entry => entry.id === id);
    let item;
    try { item = findLatest(); } catch (error) { toast(error.message || '暂时无法读取需求状态'); return; }
    if (!item) { toast('这条需求不存在或已被移除'); return; }
    if (item.status !== 'published' || item.acceptStatus !== 'open') { toast('这条需求已发生状态变化，当前不可撤回'); render(); return; }
    if (!window.confirm('确定撤回这条需求吗？撤回后服务者将无法继续咨询或承接。')) return;
    // 二次读取需求与订单，避免确认弹窗打开期间另一标签页已经完成承接。
    try {
      const latest = findLatest();
      const orders = JSON.parse(localStorage.getItem(market.KEYS.orders) || '[]');
      const hasOrder = Array.isArray(orders) && orders.some(order => order.sourceType === 'demand' && order.sourceId === id);
      if (!latest || latest.status !== 'published' || latest.acceptStatus !== 'open' || hasOrder) {
        toast('需求状态已更新，可能已被承接，请刷新后查看'); render(); return;
      }
      const items = market.demands();
      const current = items.find(entry => entry.id === id);
      if (!current || current.status !== 'published' || current.acceptStatus !== 'open') {
        toast('需求状态已更新，当前不可撤回'); render(); return;
      }
      current.status = 'withdrawn';
      current.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      toast('需求已撤回');
      render();
    } catch (error) {
      toast(error.message || '撤回失败，请刷新后重试');
    }
  };

  /* ==================== 3. 服务者端「发布 → 学生需求」浏览与「聊一聊」咨询流程 ==================== */
  const publicText = value => String(value || '')
    .replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, '[手机号已隐藏]')
    .replace(/(?<!\d)\d{17}[\dXx](?!\d)/g, '[证件号已隐藏]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[邮箱已隐藏]');

  function dynamicProviderDemandSection() {
    const current = readDemands().filter(item => item.status === 'published');
    const key = JSON.stringify([current, market.profile(), sortMode]);
    if (key !== rankKey) {
      rankKey = key; rankError = ''; rankLoading = true; const serial = ++rankSerial;
      const publicItems = current.map(item => ({
        ...item,
        description: publicText(item.description),
        school: publicText(item.school),
        major: publicText(item.major),
        targetSchool: publicText(item.targetSchool),
        targetMajor: publicText(item.targetMajor)
      }));
      const profile = market.profile(), safeProfile = { major: profile.major, specialty: profile.specialty, services: profile.services, capabilities: profile.capabilities };
      Promise.resolve().then(() => window.TongluAdapters.matching.rankDemands(publicItems, safeProfile, { sortMode })).then(result => {
        if (serial !== rankSerial) return;
        const map = new Map(current.map(item => [item.id, item])), seen = new Set();
        rankCache = (Array.isArray(result) ? result : []).filter(item => map.has(item.id) && !seen.has(item.id) && seen.add(item.id)).map(item => ({ ...map.get(item.id), matchMeta: item.matchMeta }));
        rankCache.push(...current.filter(item => !seen.has(item.id)));
        rankLoading = false;
        if (location.hash === '#/mentorDemands') render();
      }).catch(() => {
        if (serial !== rankSerial) return;
        rankCache = current.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        rankError = '推荐排序暂不可用，已切换为最新发布。'; rankLoading = false;
        if (location.hash === '#/mentorDemands') render();
      });
    }
    const ranked = rankLoading ? current : rankCache;
    const items = ranked
      .filter(item => providerFilter === '全部' || (item.categories || []).includes(providerFilter))
      .filter(item => disciplineFilter === '全部' || item.discipline === disciplineFilter);
    const filters = ['全部', ...CATEGORIES.map(item => item.name), ...(current.some(item => item.categories.includes('科研竞赛规划（保研延伸）')) ? ['科研竞赛规划（保研延伸）'] : [])];
    let accepting = false, myMentorId = '';
    try {
      accepting = !!market.workbench().accepting;
      myMentorId = market.auth()?.mentorId || '';
    } catch (_) { accepting = false; }

    const card = item => {
      const state = demandState(item);
      const existingChat = myMentorId ? demandChatsFor(item.id, myMentorId)[0] : null;
      const acceptedByMe = state === 'accepted' && myMentorId && item.acceptedBy?.mentorId === myMentorId;
      const canChat = (state === 'open' && accepting) || acceptedByMe;
      const status = state === 'open'
        ? (accepting ? (existingChat ? '咨询中' : '可承接') : '已暂停接单')
        : state === 'completed' ? '已完成' : '已被承接';
      const background = publicText([item.competitionId ? compName(item.competitionId) : '', item.major, item.grade].filter(Boolean).join(' · ')) || item.discipline || '学科信息待补充';
      const lineTag = item.businessLine === 'competition' ? '<span class="tl-badge-line is-comp">竞赛辅导</span>' : '';
      const categoryTags = (item.categories || []).map(name => `<span class="tl-demand-tag">${escapeHtml(name)}</span>`).join('');
      const primaryLabel = acceptedByMe ? '进入聊天' : existingChat ? '继续聊一聊' : '聊一聊';
      return `<article class="tl-demand-provider-card tl-demand-provider-card-v2" data-demand-id="${escapeHtml(item.id)}">
        <div class="tl-demand-provider-card-top">
          <span class="tl-demand-anonymous"><span class="tl-demand-anonymous-icon">🎓</span>匿名学生 · ${lineName(item.businessLine)} · ${escapeHtml(item.discipline || '通用学科')}</span>
          <time>${escapeHtml(formatDate(item.createdAt))}</time>
        </div>
        <div class="tl-demand-provider-card-main">
          <div class="tl-demand-provider-avatar" aria-hidden="true">学</div>
          <div class="tl-demand-provider-copy">
            <h3>${escapeHtml(background)}</h3>
            <div class="tl-demand-tags">${lineTag}${categoryTags}</div>
          </div>
          <span class="tl-demand-provider-state ${state === 'open' && accepting ? (existingChat ? 'is-chatting' : 'is-ready') : state === 'completed' ? 'is-done' : 'is-muted'}">${status}</span>
        </div>
        <p class="tl-demand-provider-description">${escapeHtml(publicText(item.description).trim())}</p>
        ${priceLabel(item) ? `<small class="tl-demand-budget">理想价格　${priceLabel(item)}</small>` : ''}
        ${item.matchMeta?.reasons?.length ? `<small class="tl-demand-match-reasons">${escapeHtml(item.matchMeta.reasons.join(' · '))}</small>` : ''}
        <div class="tl-demand-provider-actions${state === 'open' ? ' tl-demand-card-actions' : ''}">
          <button type="button" class="tl-demand-secondary" onclick="viewStudentDemand('${escapeHtml(item.id)}')">查看完整需求</button>
          ${state === 'open' ? `
            <button type="button" class="tl-demand-chat" ${accepting?'':'disabled'} onclick="tlChatWithDemand('${escapeHtml(item.id)}')"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5h16v11H9l-5 3v-14Z"/><path d="M8 9h8M8 13h5"/></svg><span>${primaryLabel}</span></button>
            <button type="button" class="tl-demand-primary" ${accepting?'':'disabled'} onclick="acceptStudentDemand('${escapeHtml(item.id)}')">接单</button>`
            : canChat ? `<button type="button" class="tl-demand-primary" onclick="tlChatWithDemand('${escapeHtml(item.id)}')">${primaryLabel}</button>`
            : `<button type="button" class="tl-demand-primary" disabled>${status}</button>`}
        </div>
      </article>`;
    };

    return `<section class="tl-demand-provider-section tl-demand-provider-redesign">
      <div class="tl-demand-provider-intro"><span class="tl-demand-provider-intro-icon">◎</span><p>浏览匿名需求，先点击「聊一聊」与学生咨询沟通，确认方案后再接单。</p></div>
      <div class="tl-demand-provider-heading"><h2>学生需求 <span>（共 ${current.length} 条）</span></h2></div>
      <div class="tl-demand-provider-filters" role="group" aria-label="按服务方向筛选">${filters.map(name => `<button type="button" class="${providerFilter === name ? 'is-active' : ''}" aria-pressed="${providerFilter === name}" onclick="setStudentDemandFilter('${escapeHtml(name)}')">${escapeHtml(name)}</button>`).join('')}</div>
      <div class="tl-demand-provider-controls">
        <label class="tl-demand-sort"><span>学科</span><select aria-label="需求学科筛选" onchange="setDemandDiscipline(this.value)">${['全部', ...market.disciplines].map(value => `<option value="${escapeHtml(value)}" ${value === disciplineFilter ? 'selected' : ''}>${escapeHtml(value)}</option>`).join('')}</select></label>
        <label class="tl-demand-sort"><span>排序</span><select aria-label="需求排序" onchange="setDemandSort(this.value)"><option value="recommended" ${sortMode === 'recommended' ? 'selected' : ''}>推荐排序</option><option value="latest" ${sortMode === 'latest' ? 'selected' : ''}>最新发布</option></select></label>
      </div>
      <p class="tl-demand-provider-feedback" role="status">${rankLoading ? '正在整理需求…' : rankError || '先沟通了解诉求，确认服务范围与周期后再接单。'}</p>
      ${items.length ? `<div class="tl-demand-provider-list">${items.map(card).join('')}</div>` : `<div class="tl-demand-empty"><h3>暂时没有匹配的需求</h3><p>试试切换服务方向或学科筛选，也可以稍后再来查看。</p></div>`}
      <p class="tl-demand-provider-privacy">需求列表仅展示匿名公开信息；沟通中请勿交换站外联系方式或私下交易。</p>
    </section>`;
  }

  window.setDemandDiscipline = function (value) { disciplineFilter = value; render(); };
  window.setDemandSort = function (value) { sortMode = value === 'latest' ? 'latest' : 'recommended'; render(); };
  window.setStudentDemandFilter = function (name) { providerFilter = name; render(); };

  window.tlChatWithDemand = function (id) {
    if (window.__TL?.role !== 'mentor') { toast('请先登录服务者身份'); return; }
    try { market.requireMentor(true); } catch (error) { toast(error.message); return; }
    const item = readDemands().find(entry => entry.id === id && entry.status === 'published');
    if (!item) { toast('这条需求可能已撤回或不存在'); render(); return; }
    const myMentorId = market.auth()?.mentorId || '';
    const acceptedByMe = item.acceptStatus === 'accepted' && item.acceptedBy?.mentorId === myMentorId;
    if (item.acceptStatus !== 'open' && !acceptedByMe) { toast('该需求已被其他服务者承接或已完成'); render(); return; }
    if (item.acceptStatus === 'open' && !market.workbench().accepting) { toast('当前已暂停接单，请先在工作台恢复接单'); return; }
    window.closeStudentDemandDetail();
    if (typeof window.startTongluDemandChat === 'function') {
      window.startTongluDemandChat(item);
    } else {
      toast('聊天模块暂未就绪，请刷新后重试');
    }
  };

  window.acceptStudentDemand = function (id) {
    if (window.__TL?.role !== 'mentor') { toast('请先登录服务者身份'); return; }
    try {
      market.acceptDemand(id);
      window.tlAppendDemandSystemNote?.(id, '服务者已确认接单，正式建立服务订单；后续交付安排可继续在此聊天确认。');
      window.closeStudentDemandDetail();
      render();
      toast('已确认接单，可在订单管理查看');
    } catch (error) {
      toast(error.message);
    }
  };

  window.viewStudentDemand = function (id) {
    const item = readDemands().find(entry => entry.id === id && entry.status === 'published');
    if (!item) { toast('这条需求可能已撤回或不存在'); return; }
    if (window.__TL?.role === 'mentor') { try { market.requireMentor(true); } catch (error) { toast(error.message); return; } }
    document.getElementById('tl-demand-detail-modal')?.remove();
    const isMentor = window.__TL?.role === 'mentor';
    const accepting = isMentor ? !!market.workbench().accepting : false;
    const modal = document.createElement('div');
    modal.id = 'tl-demand-detail-modal';
    modal.className = 'tl-demand-modal-backdrop';
    modal.innerHTML = `<section class="tl-demand-modal" role="dialog" aria-modal="true" aria-labelledby="tl-demand-modal-title">
      <button type="button" class="tl-demand-modal-close" aria-label="关闭" onclick="closeStudentDemandDetail()">×</button>
      <span class="tl-demand-eyebrow">ANONYMOUS STUDENT REQUEST</span><h2 id="tl-demand-modal-title">学生需求详情</h2>
      <div class="tl-demand-tags"><span class="tl-badge-line ${item.businessLine === 'competition' ? 'is-comp' : ''}">${lineName(item.businessLine)}</span>${(item.categories || []).map(name => `<span class="tl-demand-tag">${escapeHtml(name)}</span>`).join('')}</div>
      <dl class="tl-demand-detail-grid">
        ${priceLabel(item) ? `<div><dt>理想价格</dt><dd>${priceLabel(item)}</dd></div>` : ''}
        ${item.competitionId ? `<div><dt>目标赛事</dt><dd>${escapeHtml(compName(item.competitionId))}</dd></div>` : ''}
        <div><dt>本科院校</dt><dd>${escapeHtml(publicText(item.school) || '未授权公开')}</dd></div>
        <div><dt>专业 / 年级</dt><dd>${escapeHtml(publicText([item.major, item.grade].filter(Boolean).join(' · ')) || '未授权公开')}</dd></div>
        <div><dt>成绩排名</dt><dd>${escapeHtml(publicText(item.rank) || '未授权公开')}</dd></div>
        <div><dt>目标院校</dt><dd>${escapeHtml(publicText(item.targetSchool) || '未授权公开')}</dd></div>
        <div><dt>目标专业</dt><dd>${escapeHtml(publicText(item.targetMajor) || '未授权公开')}</dd></div>
        <div><dt>期望开始时间</dt><dd>${escapeHtml(formatDate(item.expectedTime))}</dd></div>
      </dl>
      ${item.noticeSummary ? `<div class="tl-demand-detail-description"><b>已授权的定位摘要 / 通知</b><p>${escapeHtml(publicText(item.noticeSummary))}</p></div>` : ''}
      <div class="tl-demand-detail-description"><b>具体需求</b><p>${escapeHtml(publicText(item.description))}</p></div>
      <div class="tl-demand-modal-note">为保护学生隐私，此处已隐去姓名、联系方式、简历原件与未授权档案字段。</div>
      ${isMentor && item.acceptStatus === 'open'
        ? `<div class="tl-demand-modal-actions">
            <button type="button" class="tl-demand-secondary" ${accepting ? '' : 'disabled'} onclick="acceptStudentDemand('${escapeHtml(item.id)}')">${accepting ? '直接接单' : '已暂停接单'}</button>
            <button type="button" class="tl-demand-primary" ${accepting ? '' : 'disabled'} onclick="tlChatWithDemand('${escapeHtml(item.id)}')">${accepting ? '聊一聊' : '已暂停接单'}</button>
          </div>`
        : '<button type="button" class="tl-demand-primary full" onclick="closeStudentDemandDetail()">关闭</button>'}
    </section>`;
    modal.addEventListener('click', event => { if (event.target === modal) modal.remove(); });
    (document.querySelector('.screen') || document.body).appendChild(modal);
  };
  window.closeStudentDemandDetail = function () { document.getElementById('tl-demand-detail-modal')?.remove(); };
  window.addEventListener?.('hashchange', () => document.getElementById?.('tl-demand-detail-modal')?.remove?.());

  PAGES.mentorDemands = function () {
    market.requireMentor(true);
    const accepting = market.workbench().accepting;
    return `<div class="page tl-demand-page tl-published-demands tl-demand-provider-page">${tlPublicationTabs('demands')}${!accepting ? '<p class="tl-work-status">当前已暂停接单。<button type="button" onclick="go(\'#/workbench\')">前往工作台恢复 ›</button></p>' : ''}${dynamicProviderDemandSection()}</div>`;
  };

  // The initial route may render before the demand module registers its pages.
  window.addEventListener('DOMContentLoaded', () => {
    if (['#/mentorDemands', '#/studentDemand', '#/studentDemandList'].includes(location.hash.split('?')[0])) render();
  }, {once:true});

  function syncStudentDemandTab() {
    const key = (location.hash.replace(/^#\/?/, '') || 'choose').split('/')[0];
    if (window.__TL?.role === 'student' && ['studentDemand', 'studentDemandList'].includes(key)) {
      const tabs = document.getElementById('tabbar');
      const buttons = tabs ? Array.from(tabs.querySelectorAll('.tab')) : [];
      buttons.forEach(button => {
        const isMessages = /#\/messages\b/.test(button.getAttribute('onclick') || '');
        button.classList.toggle('active', isMessages);
        button.setAttribute('aria-current', isMessages ? 'page' : 'false');
      });
    }
  }
  render = function () {
    originalRender();
    syncStudentDemandTab();
  };
  window.addEventListener('hashchange', syncStudentDemandTab);

  actionbar = function (name) {
    if (['studentDemand', 'studentDemandList'].includes(name)) return '';
    return originalActionbar(name);
  };
})();
