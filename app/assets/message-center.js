/* 双端统一消息中心 UI 2.0：
 * - 系统消息 / 服务通知双行吸顶
 * - 我的服务进度三宫格（真实订单汇总）
 * - 好友消息按服务内容分类筛选 + 仅看未读切换 + 真实头像/活跃绿点
 * - 底部收藏快捷条 + 底栏「消息」图标标准小红点数字角标（绝不在顶部标题旁堆 AI 味气泡）
 */
(function () {
  'use strict';
  const T = window.__TL, store = window.TongluMarket, E = value => escapeTL(String(value ?? ''));
  const mentor = () => T.role === 'mentor';
  const actor = () => mentor() ? 'mentor:' + store.requireMentor(true).mentorId : 'student';
  const key = () => location.hash.replace(/^#\/?/, '').split('/')[0];
  const routeGroup = () => location.hash.split('/')[2] || 'platform';
  const visibleChats = () => T.consults().filter(chat => chat && (!mentor() || chat.providerId === store.requireMentor(true).mentorId));
  const incoming = entry => entry.who !== 'system' && (mentor() ? entry.who !== 'mentor' : entry.who === 'mentor' || entry.from === 'mentor');
  const stamp = value => Number.isFinite(Date.parse(value)) ? Date.parse(value) : 0;
  const time = value => {
    if (!stamp(value)) return '';
    const d = new Date(value), today = new Date();
    return d.toDateString() === today.toDateString()
      ? d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
      : `${d.getMonth() + 1}-${d.getDate()}`;
  };

  let msgCatFilter = 'all';
  let msgUnreadOnly = false;

  function saved() {
    try {
      const value = JSON.parse(localStorage.getItem(store.KEYS.messages) || '{}');
      return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch (_) { return {}; }
  }
  function state() {
    try {
      const value = saved()[actor()] || {};
      return { chats: value.chats || {}, notices: value.notices || {} };
    } catch (_) { return { chats: {}, notices: {} }; }
  }
  function persist(value) {
    try {
      const all = saved();
      all[actor()] = value;
      localStorage.setItem(store.KEYS.messages, JSON.stringify(all));
    } catch (_) {
      toast('已读状态暂时无法保存，请检查设备存储空间后重试');
    }
  }
  function readChat(id) {
    const chat = visibleChats().find(c => c.id === id);
    if (!chat) return;
    const data = state(), count = (chat.entries || []).length;
    if (data.chats[id] === count) return;
    data.chats[id] = count;
    persist(data);
  }
  function unread(chat) {
    const count = Number(state().chats[chat.id]) || 0;
    return (chat.entries || []).slice(count).filter(incoming).length;
  }
  function providerInfo(providerId) {
    try { return store.providers({ includeIds: [providerId], includeAll: true }).find(p => p.id === providerId) || null; } catch (_) { return null; }
  }
  function safeAvatar(value) {
    if (typeof value !== 'string' || value.length > 350000) return '';
    if (/^assets\/(?:market|avatars)\/[a-zA-Z0-9_-]+\.(?:png|webp|jpg|jpeg)$/.test(value)) return value;
    if (/^https:\/\/[a-zA-Z0-9.-]+(?::443)?\/[^\s"'<>\\]+$/.test(value)) return value;
    if (/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) return value;
    return '';
  }
  function isRecentlyActive(providerId) {
    try {
      const raw = JSON.parse(localStorage.getItem('tonglu-market-presence-v1') || '{}');
      const ts = raw[providerId];
      return typeof ts === 'number' && ts > 0 && Date.now() - ts <= 86400000;
    } catch (_) { return false; }
  }
  function friendName(chat) {
    return mentor()
      ? (chat.studentName || '学生咨询')
      : (M.providers.find(p => p.id === chat.providerId)?.name || chat.skuSnapshot?.providerName || providerInfo(chat.providerId)?.name || chat.providerName || '服务者');
  }
  function chatCategory(chat) {
    const snap = chat.skuSnapshot;
    if (snap?.businessLine === 'competition' || snap?.category === 'competition_coaching') return { id: 'competition', label: '竞赛辅导', isComp: true };
    if (snap?.category === 'resume') return { id: 'resume', label: '简历润色', isComp: false };
    if (snap?.category === 'interview') return { id: 'interview', label: '面试模拟', isComp: false };
    if (snap?.category === 'guidance' || snap?.category === 'research_ext') return { id: 'postgrad', label: '保研辅导', isComp: false };
    const dSnap = chat.demandSnapshot;
    if (dSnap) {
      if (dSnap.businessLine === 'research') return { id: 'research', label: '科研辅导', isComp: false };
      if (dSnap.businessLine === 'competition') return { id: 'competition', label: '竞赛辅导', isComp: true };
      const cats = Array.isArray(dSnap.categories) ? dSnap.categories : [];
      if (cats.includes('简历润色')) return { id: 'resume', label: '简历润色', isComp: false };
      if (cats.includes('面试模拟')) return { id: 'interview', label: '面试模拟', isComp: false };
      return { id: 'postgrad', label: '保研辅导', isComp: false };
    }
    const p = providerInfo(chat.providerId);
    if (p?.qualifications?.includes('competition') && !p.qualifications.includes('postgrad')) return { id: 'competition', label: '竞赛辅导', isComp: true };
    if (p?.qualifications?.includes('postgrad')) return { id: 'postgrad', label: '保研辅导', isComp: false };
    return { id: 'consult', label: '咨询', isComp: false };
  }
  function chatOrderBadge(chat) {
    const skuOrder = TL13.chatOrder(chat);
    if (skuOrder) {
      if (skuOrder.status === 'refunded') return { label: '已退款', cls: 'is-done' };
      if (skuOrder.status === 'completed') return { label: '已完成', cls: 'is-done' };
      if (skuOrder.status === 'disputed') return { label: '异议中', cls: 'is-pending' };
      return { label: '进行中', cls: 'is-active' };
    }
    if (unread(chat) > 0) return { label: '待回复', cls: 'is-pending' };
    return { label: '咨询中', cls: '' };
  }
  const lastMessage = chat => (chat.entries || []).filter(entry => entry.who !== 'system').slice(-1)[0];
  const badge = count => count ? `<span class="tl-message-unread" aria-label="${count} 条未读">${count > 99 ? '99+' : count}</span>` : '';
  const icons = {
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    service: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M8 11h8M8 15h5"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;

  function adminAnnouncements() {
    try {
      const raw = JSON.parse(localStorage.getItem('tonglu-admin-announcements-v1') || '[]');
      if (!Array.isArray(raw)) return [];
      const isM = mentor(), mid = isM ? store.auth()?.mentorId : '';
      return raw.filter(item => item && (item.target === 'all' || (isM ? item.target === 'mentor' : item.target === 'student')) && (!item.targetMentorId || item.targetMentorId === mid))
        .map(item => ({ id: 'admin:' + item.id, title: item.title || '平台系统通知', body: item.body || '', at: item.at || '', note: `平台通知 · ${item.roleName || '同路平台'}`, isAdmin: true }));
    } catch (_) { return []; }
  }
  function notices(group) {
    if (group === 'platform') return [
      ...adminAnnouncements(),
      { id: 'privacy-v1', title: '资料与隐私提醒', body: '简历在当前设备解析。请勿在公开需求中填写联系方式、证件号或住址；分享材料前请先移除其他人的个人信息。' },
      { id: 'messages-v1', title: '消息保存说明', body: '当前会话和服务记录保存在此设备，暂不支持跨设备发送和同步。更换设备或清理浏览器前，请先在资料管理中导出需要保留的记录。' }
    ];
    return (mentor() ? store.orders() : store.studentOrders())
      .filter(order => ['in_progress', 'completed'].includes(order.status))
      .map(order => ({
        id: `${order.id}:${order.status}:${order.updatedAt || order.createdAt}`,
        title: order.status === 'completed' ? '服务已标记完成' : mentor() ? '已承接学生需求' : '你的需求已被承接',
        body: order.title,
        at: order.updatedAt || order.createdAt,
        note: mentor() ? '请根据实际约定处理服务与交付。' : `${order.providerName || '服务者'} · ${order.status === 'completed' ? '可到个人订单查看记录' : '可到个人订单查看服务进度'}`,
        action: mentor() ? 'mentorOrders' : 'studentOrders'
      }))
      .concat(TL13.owned().flatMap(o=>{
        const status={disputed:'订单有异议',completed:'订单已完成',refunded:'已退款'};
        const event=(tag,title,at,note)=>({id:'trade:'+o.id+':'+tag,title,body:o.title,at,note,
          order:o.id});
        const rows=[event('created',o.quoteId?'报价已确认':'订单已创建',o.createdAt,'模拟订单 · ¥'+o.price)];
        (o.milestones||[]).forEach((m,i)=>{
          if(m.deliveredAt)rows.push(event('delivery'+i,'已提交交付',m.deliveredAt,m.title));
          if(m.confirmedAt)rows.push(event('confirmed'+i,'阶段已验收',m.confirmedAt,m.title));
        });
        if(status[o.status])rows.push(event(o.status,status[o.status],o.updatedAt,'模拟订单 · ¥'+o.price));
        return rows;
      })).sort((a,b)=>stamp(b.at)-stamp(a.at));
  }
  function readNotices(group) {
    if (group === 'platform') {
      const data = state(), adminItems = adminAnnouncements();
      if (!adminItems.length || adminItems.every(item => data.notices[item.id])) return;
      adminItems.forEach(item => { data.notices[item.id] = true; });
      persist(data);
      return;
    }
    if (group !== 'service') return;
    const data = state(), list = notices(group);
    if (list.every(item => data.notices[item.id])) return;
    list.forEach(item => { data.notices[item.id] = true; });
    persist(data);
  }
  function noticeUnreadCount(group) {
    const st = state();
    if (group === 'platform') return adminAnnouncements().filter(item => !st.notices[item.id]).length;
    return notices('service').filter(item => !st.notices[item.id]).length;
  }
  function totalUnread() {
    try {
      if (!T.role || T.role === 'guest') return 0;
      if (mentor() && (!store.auth() || !store.profile().registered)) return 0;
      const chatCount = visibleChats().reduce((sum, c) => sum + unread(c), 0);
      return chatCount + noticeUnreadCount('platform') + noticeUnreadCount('service');
    } catch (_) { return 0; }
  }

  function pinnedRow(group, title, description, type) {
    const list = notices(group), adminLatest = group === 'platform' ? adminAnnouncements()[0] : null, latest = group === 'service' ? list[0] : adminLatest;
    const count = noticeUnreadCount(group);
    return `<button type="button" class="tl-message-row tl-message-system" data-notice-group="${group}" onclick="tlOpenMessageNotice('${group}')"><span class="tl-message-avatar tl-message-system-icon">${icon(type)}</span><span class="tl-message-main"><b>${title}</b><small>${E(latest ? latest.title : description)}</small></span><span class="tl-message-tail">${latest ? `<time>${E(time(latest.at))}</time>` : ''}<span class="tl-message-tail-bottom">${badge(count)}<span class="tl-message-chevron" aria-hidden="true">›</span></span></span></button>`;
  }

  function progressCard() {
    const isM = mentor();
    const orderRoute = isM ? 'mentorOrders' : 'studentOrders';
    const skuOrders = store.skuOrders ? (isM ? store.skuOrders(store.auth()?.mentorId) : store.skuOrders()) : [];
    const demandOrders = isM ? store.orders() : store.studentOrders();
    const pendingConfirm = skuOrders.filter(o => o.status === 'paid_escrow' || o.status === 'disputed').length;
    const inProgress = demandOrders.filter(o => o.status === 'in_progress').length + skuOrders.filter(o => o.status === 'paid_escrow').length;
    const completed = demandOrders.filter(o => o.status === 'completed').length + skuOrders.filter(o => o.status === 'completed').length;
    return `<section class="tl-msg-progress-card" aria-label="我的服务进度">
      <div class="tl-msg-progress-head">
        <b>我的服务进度</b>
        <button type="button" onclick="go('#/${orderRoute}')">查看全部 ›</button>
      </div>
      <div class="tl-msg-progress-grid">
        <button type="button" class="tl-msg-progress-item" onclick="go('#/${orderRoute}')"><strong>${pendingConfirm}</strong><small>待确认/交付</small></button>
        <button type="button" class="tl-msg-progress-item is-active" onclick="go('#/${orderRoute}')"><strong>${inProgress}</strong><small>进行中</small></button>
        <button type="button" class="tl-msg-progress-item is-done" onclick="go('#/${orderRoute}')"><strong>${completed}</strong><small>已完成</small></button>
      </div>
    </section>`;
  }

  window.tlStudentMessageTabs = function (active) {
    let openCount = 0;
    try {
      openCount = (store.demands ? store.demands() : []).filter(item => item.status === 'published' && item.acceptStatus === 'open').length;
    } catch (_) {}
    return `<nav class="v9-section-tabs tl-msg-mode-tabs" role="tablist" aria-label="消息与发布需求切换"><button type="button" role="tab" aria-selected="${active === 'messages'}" aria-current="${active === 'messages' ? 'page' : 'false'}" class="${active === 'messages' ? 'active' : ''}" onclick="go('#/messages')">消息会话</button><button type="button" role="tab" aria-selected="${active === 'demands'}" aria-current="${active === 'demands' ? 'page' : 'false'}" class="${active === 'demands' ? 'active' : ''}" onclick="go('#/studentDemandList')">我的发布需求${openCount ? `<em class="tl-msg-tab-count">${openCount > 99 ? '99+' : openCount}</em>` : ''}</button></nav>`;
  };

  function messagesPage() {
    const allList = visibleChats().slice().sort((a, b) => stamp(lastMessage(b)?.at || b.updatedAt) - stamp(lastMessage(a)?.at || a.updatedAt));
    const catMeta = [
      { id: 'all', label: '全部' },
      { id: 'postgrad', label: '保研辅导' },
      { id: 'competition', label: '竞赛辅导' },
      { id: 'resume', label: '简历润色' },
      { id: 'interview', label: '面试模拟' },
      { id: 'consult', label: '咨询' }
    ];
    const counts = { all: allList.length };
    allList.forEach(c => {
      const cat = chatCategory(c).id;
      counts[cat] = (counts[cat] || 0) + 1;
    });
    const list = allList.filter(c => (msgCatFilter === 'all' || chatCategory(c).id === msgCatFilter) && (!msgUnreadOnly || unread(c) > 0));

    const savedCount = mentor()
      ? (store.peerFavorites ? store.peerFavorites().length : 0)
      : (Array.isArray(window.__TL?.savedMentors) ? window.__TL.savedMentors.length : (typeof TL !== 'undefined' && Array.isArray(TL?.savedMentors) ? TL.savedMentors.length : ((window.TL?.savedMentors || []).length)));
    const savedBar = `<button type="button" class="tl-msg-saved-bar" onclick="${mentor() ? "go('#/mentorPeers')" : "tlOpenSavedProviders()"}">
      <span>★ ${mentor() ? `已收藏同行 ${savedCount} 人` : `已收藏服务者 ${savedCount} 人`}</span>
      <small>查看全部 ›</small>
    </button>`;

    return `<div class="page v8-message-page tl-inbox-page">
      <h1>消息中心</h1>
      ${!mentor() ? window.tlStudentMessageTabs('messages') : ''}
      <section class="tl-message-pinned" aria-label="系统消息">
        ${pinnedRow('platform', '系统消息', '平台通知与资料保护提醒', 'bell')}
        ${pinnedRow('service', '服务通知', '需求承接与服务进度会显示在这里', 'service')}
      </section>
      ${progressCard()}
      <section class="tl-message-friends" aria-labelledby="tl-friends-title">
        <div class="tl-msg-friends-head">
          <h2 id="tl-friends-title">好友消息</h2>
          <button type="button" class="tl-msg-sort-btn ${msgUnreadOnly ? 'is-active' : ''}" aria-pressed="${msgUnreadOnly}" onclick="tlToggleMsgUnreadOnly()">${msgUnreadOnly ? '仅看未读 ✓' : '按最近消息'}</button>
        </div>
        <div class="tl-msg-cat-pills" role="group" aria-label="按服务内容筛选会话">
          ${catMeta.filter(c => c.id === 'all' || counts[c.id] > 0).map(c =>
            `<button type="button" class="${msgCatFilter === c.id ? 'active' : ''}" aria-pressed="${msgCatFilter === c.id}" onclick="tlSetMsgCat('${c.id}')">${c.label} (${counts[c.id] || 0})</button>`
          ).join('')}
        </div>
        <div class="tl-message-friend-list">${list.map(chat => {
          const name = friendName(chat);
          const last = lastMessage(chat);
          const preview = last ? (incoming(last) ? last.text : '我：' + last.text) : '已建立会话，点击开始沟通';
          const cat = chatCategory(chat);
          const st = chatOrderBadge(chat);
          const p = mentor() ? null : providerInfo(chat.providerId);
          const avatarSrc = p ? safeAvatar(p.avatarUrl || window.TongluAdapters?.marketMedia?.avatarUrl?.(p.id)) : '';
          const online = !mentor() && isRecentlyActive(chat.providerId);
          const sub = mentor()
            ? (chat.skuSnapshot?.title || (chat.demandSnapshot ? '需求咨询 · ' + chat.demandSnapshot.title : ''))
            : (chat.skuSnapshot?.title || (chat.demandSnapshot ? '需求咨询 · ' + chat.demandSnapshot.title : (p?.brief || '')));
          return `<button type="button" class="tl-message-row v8-thread" data-conversation-id="${E(chat.id)}" onclick="openTongluConversation('${E(chat.id)}')">
            <span class="tl-message-avatar"><span>${E(name.slice(0, 1))}</span>${avatarSrc ? `<img${avatarSrc.includes('assets/avatars/pixel-') ? ' class="tl-pixel-img"' : ''} src="${E(avatarSrc)}" alt="" loading="lazy" data-market-media>` : ''}${online ? '<i class="tl-message-avatar-dot" aria-hidden="true"></i>' : ''}</span>
            <span class="tl-message-main">
              <span class="tl-message-name-row"><b>${E(name)}</b><span class="tl-msg-cat-tag ${cat.isComp ? 'is-comp' : ''}">${E(cat.label)}</span></span>
              ${sub ? `<span class="tl-message-submeta">${E(sub)}</span>` : ''}
              <small>${E(preview)}</small>
            </span>
            <span class="tl-message-tail">
              <time>${E(time(last?.at || chat.updatedAt))}</time>
              <span class="tl-message-tail-bottom">${st.label ? `<span class="tl-msg-state-pill ${st.cls}">${E(st.label)}</span>` : ''}${badge(unread(chat))}</span>
            </span>
          </button>`;
        }).join('') || `<div class="tl-message-empty"><b>${allList.length ? '当前分类暂无会话' : '还没有好友消息'}</b><p>${allList.length ? '试试切换其他服务分类或查看全部消息。' : mentor() ? '学生向你发起咨询后，会话会显示在这里。' : '选择感兴趣的服务并发起咨询，会话会显示在这里。'}</p><button type="button" onclick="${allList.length ? "tlResetMsgFilter()" : `go('#/${mentor() ? 'mentorDemands' : 'providers'}')`}">${allList.length ? '查看全部消息' : mentor() ? '查看学生需求 ›' : '逛同路集市 ›'}</button></div>`}</div>
      </section>
      ${savedBar}
    </div>`;
  }

  window.tlSetMsgCat = function (cat) { msgCatFilter = cat || 'all'; render(); };
  window.tlToggleMsgUnreadOnly = function () { msgUnreadOnly = !msgUnreadOnly; render(); };
  window.tlResetMsgFilter = function () { msgCatFilter = 'all'; msgUnreadOnly = false; render(); };

  window.TongluMessages = { page: messagesPage, readChat, unread, notices, totalUnread };
  window.tlOpenMessageNotice = function (group) {
    if (!['platform', 'service'].includes(group)) return;
    readNotices(group);
    go('#/messageNotice/' + group);
  };
  PAGES.messageNotice = function () {
    const group = routeGroup();
    if (!['platform', 'service'].includes(group)) return '<div class="page"><p>没有找到这类通知。</p><button onclick="go(\'#/messages\')">返回消息中心</button></div>';
    const list = notices(group); readNotices(group);
    return `<div class="page tl-notice-page"><h1>${group === 'platform' ? '系统消息' : '服务通知'}</h1>${list.map(item => `<article class="tl-message-notice"><div><h2>${E(item.title)}</h2>${item.at ? `<time>${E(time(item.at))}</time>` : ''}</div><p>${E(item.body)}</p>${item.note ? `<small>${E(item.note)}</small>` : ''}${item.order?`<button type="button" data-u="order" data-id="${E(item.order)}">查看订单 ›</button>`:item.action ? `<button type="button" onclick="go('#/${item.action}')">查看个人订单 ›</button>` : ''}</article>`).join('') || '<div class="tl-message-empty"><b>还没有服务通知</b><p>需求被承接或服务进度更新后，会在这里查看。</p></div>'}<button type="button" class="tl-message-back" onclick="go('#/messages')">返回消息中心</button></div>`;
  };
  PAGES.studentOrders = function () {
    const skuList = (store.skuOrders ? store.skuOrders() : []).slice().sort((a, b) => stamp(b.updatedAt || b.createdAt) - stamp(a.updatedAt || a.createdAt));
    const items = store.studentOrders().slice().sort((a, b) => stamp(b.updatedAt || b.createdAt) - stamp(a.updatedAt || a.createdAt));
    const skuSection = skuList.length ? `<h2 class="tl-orders-subhead">已购服务商品 · ${skuList.length}</h2>${skuList.map(item => `<article class="v9-provider" data-sku-order-id="${E(item.id)}"><div class="tl-student-order-heading"><small>${E(item.providerName)} · ${E(item.channelLabel)}</small><span>${item.status === 'completed' ? '已完成' : '担保服务中'}</span></div><h2>${E(item.title)}</h2><p>${E(item.categoryLabel)} · ${E(item.deliveryCycle)}</p><b>¥${E(item.price)}</b><p class="v9-market-footnote">${E(item.escrowNote)}</p><div class="v9-provider-actions"><button type="button" onclick="go('#/orderDetail/${E(item.id)}')">查看订单 ›</button>${item.status === 'paid_escrow' ? `<button type="button" class="v9-primary" onclick="tlConfirmSkuOrder('${E(item.id)}')">确认验收</button>` : ''}</div></article>`).join('')}` : '';
    const demandSection = items.length ? `${skuList.length ? `<h2 class="tl-orders-subhead">需求承接记录 · ${items.length}</h2>` : ''}${items.map(item => `<article class="v9-provider" data-student-order-id="${E(item.id)}"><div class="tl-student-order-heading"><small>${E(item.providerName)}</small><span>${item.status === 'completed' ? '已完成' : '服务中'}</span></div><h2>${E(item.title)}</h2><p>${E(item.categoryLabel)}</p><b>${item.price == null ? '费用待确认' : '¥' + E(item.price)}</b><p class="v9-market-footnote">${E(item.note)}</p><button type="button" class="v9-fav-btn" onclick="viewStudentDemand('${E(item.sourceId)}')">查看原需求 ›</button></article>`).join('')}` : '';
    return `<div class="page v9-page tl-student-orders"><h1>订单管理</h1><p class="v9-market-lead">查看已购服务商品与已承接需求的进度和记录。</p>${skuSection}${demandSection || (!skuList.length ? '<div class="v9-empty"><b>还没有服务记录</b><p>去同路集市下单服务或发布需求后，会在这里查看进度。</p><button onclick="go(\'#/providers\')">去同路集市</button></div>' : '')}</div>`;
  };
  NAV.messageNotice = { title: '消息通知' };
  NAV.studentOrders = { title: '订单管理' };
  const previousBack = back;
  back = function () {
    if(window.TL13?.returnToSource())return;
    if (key() === 'messageNotice' || key() === 'studentDemandList') return go('#/messages');
    if (key() === 'studentDemand') return go('#/studentDemandList');
    if (key() === 'studentOrders') return go('#/me');
    return previousBack();
  };
  if (T.role && ['messages', 'messageNotice', 'studentOrders'].includes(key())) render();
})();
