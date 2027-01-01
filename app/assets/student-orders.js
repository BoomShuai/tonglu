/* 同路 · 双角色订单管理页（按 2026-12-27 设计稿） */
(function () {
  'use strict';
  if (window.__TL_STUDENT_ORDERS_PATCH__) return;
  window.__TL_STUDENT_ORDERS_PATCH__ = true;
  const market = window.TongluMarket;

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }
  function notify(message) {
    if (typeof toast === 'function') toast(message);
    else if (typeof window.toast === 'function') window.toast(message);
    else if (typeof window.alert === 'function') window.alert(message);
  }
  function currentStudentName() {
    return String(window.__TL?.bg?.name || '').trim().slice(0, 40) || '同路同学';
  }
  function currentStudentOrders() {
    if (!market || typeof market.skuOrders !== 'function') return [];
    const name = currentStudentName();
    return market.skuOrders()
      .filter(order => order.studentId ? order.studentId === TL13.studentId() : String(order.studentName || '同路同学').trim() === name);
  }
  function orderMilestones(order) {
    if (Array.isArray(order.milestones) && order.milestones.length) return order.milestones;
    if (typeof market?.buildMilestones === 'function') return market.buildMilestones(order.price, null);
    return [];
  }
  function statusFor(order) {
    if (order.status === 'completed') return { label: '已完成', className: 'completed', active: false };
    if (order.status === 'refunded' || order.paymentStatus === 'refunded') return { label: '已退款', className: 'refunded', active: false };
    if (order.status === 'disputed') return { label: '异议处理中', className: 'disputed', active: false };
    if (order.status !== 'paid_escrow') return { label: '查看进度', className: 'other', active: false };
    return { label: '服务中', className: 'escrow', active: true };
  }
  function formatPrice(value) {
    const amount = Number(value || 0);
    return Number.isFinite(amount)
      ? amount.toLocaleString('zh-CN', { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 })
      : '0';
  }
  function safeOrderId(value) {
    return String(value || '').replace(/[^a-zA-Z0-9_-]/g, '');
  }
  function orderCard(order, mentor) {
    const id = safeOrderId(order.id);
    const status = statusFor(order);
    const stages = orderMilestones(order);
    const canConfirm = !mentor && status.active && stages.length === 1 && ['delivered'].includes(stages[0].status);
    const finished=stages.filter(x=>x.status==='confirmed').length;
    const current=stages.find(x=>!['confirmed','refunded'].includes(x.status));
    const note=current?current.title+' · '+({delivered:'待验收',disputed:'异议处理中',pending:'待交付'}[current.status]||status.label):status.label;
    return `<article class="tl-student-order-card" data-student-order-id="${escapeHtml(id)}">
      <div class="tl-student-order-meta">
        <span>${escapeHtml(mentor ? order.studentName || '同路同学' : order.providerName || '同路服务者')} · ${escapeHtml(order.channelLabel || '支付方式')}</span>
        <b class="tl-student-order-status is-${status.className}">${status.label}</b>
      </div>
      <h3>${escapeHtml(order.title || '服务商品')}</h3>
      <p class="tl-student-order-subtitle">${order.sourceType==='quote'?'聊天报价':'商品购买'} · ${escapeHtml(order.categoryLabel||'辅导服务')}</p>
      <div class="u-line"><span>已验收 ${finished} / ${stages.length} 阶段</span><strong>¥${formatPrice(order.price)}</strong></div>
      <progress value="${finished}" max="${stages.length||1}"></progress>
      <p class="tl-student-order-note">${escapeHtml(note)}</p>
      <div class="tl-student-order-actions">
        <button type="button" class="tl-student-order-view" onclick="go('#/orderDetail/${id}')">查看订单</button>
        <button type="button" class="tl-student-order-view" onclick="TL13.contact('${id}')">联系${mentor?'学生':'服务者'}</button>
        ${!mentor && status.active ? `<button type="button" class="tl-student-order-report" onclick="tlReportAndInterruptSkuOrder('${id}')">申请售后</button>` : ''}
        ${canConfirm ? `<button type="button" class="tl-student-order-confirm" onclick="tlConfirmSkuOrder('${id}')">确认验收</button>` : ''}
      </div>
    </article>`;
  }
  function demandCard(order, mentor) {
    const done = order.status === 'completed';
    const person = mentor ? order.studentLabel || '匿名学生' : order.providerName || '服务者';
    const chat = window.__TL.consults().find(c => c.demandId === order.sourceId && c.providerId === order.mentorId);
    return `<article class="tl-student-order-card" data-demand-order-id="${escapeHtml(order.id)}">
      <div class="tl-student-order-meta">
        <span>${escapeHtml(person)} · ${escapeHtml(order.discipline || '需求承接')}</span>
        <b class="tl-student-order-status">${done ? '已完成' : '沟通记录'}</b>
      </div>
      <h3>${escapeHtml(order.title)}</h3>
      <p class="tl-student-order-subtitle">${escapeHtml(order.categoryLabel)}</p>
      <strong class="tl-student-order-price">${order.price == null ? '费用待确认' : '¥' + formatPrice(order.price)}</strong>
      <div class="tl-student-order-divider"></div>
      <p class="tl-student-order-note">${escapeHtml(order.note)}</p>
      <div class="tl-student-order-actions is-demand">
        <button type="button" class="tl-student-order-view" onclick="viewStudentDemand('${safeOrderId(order.sourceId)}')">查看原需求</button>
        ${chat ? `<button type="button" class="tl-student-order-view" onclick="openTongluConversation('${safeOrderId(chat.id)}')">聊一聊</button>` : ''}
        ${mentor && order.status === 'in_progress' ? `<button type="button" class="tl-student-order-confirm" onclick="tlCompleteOrder('${safeOrderId(order.id)}')">标记交付完成</button>` : ''}
      </div>
    </article>`;
  }

  function ordersPage(mentor) {
    if (window.__TL?.role !== (mentor ? 'mentor' : 'student')) return '';
    const rows = mentor ? market.skuOrders(market.requireMentor(false).mentorId) : currentStudentOrders();
    const filter = mentor && location.hash.split('/')[2];
    const group = Object.hasOwn(TL13.orderGroups, filter) ? TL13.orderGroups[filter] : '';
    const visible = group ? rows.filter(order => TL13.orderGroup(order) === filter) : rows;
    const demands = mentor ? market.orders() : market.studentOrders();
    const tabs = mentor ? `<nav class="mc-filters" aria-label="筛选服务订单">
      ${Object.entries({all:'全部',...TL13.orderGroups}).map(([key,label])=>
        `<button type="button" aria-pressed="${group ? filter===key : key==='all'}" onclick="go('#/mentorOrders${key==='all'?'':'/'+key}')">${label}</button>`
      ).join('')}</nav>` : '';
    function section(title, items, card, empty) {
      items.sort((a,b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      return `<section class="tl-student-orders-section">
        <h2>${title} · ${items.length}</h2>
        ${items.length ? `<div class="tl-student-orders-list">${items.map(item => card(item, mentor)).join('')}</div>` : empty}
      </section>`;
    }
    const empty = mentor ? (group ? '暂无'+group+'订单' : '暂无服务订单') : '暂时还没有已购服务商品';
    const suggestion = mentor ? '' : `<button type="button" onclick="go('#/providers')">浏览服务商品</button>`;
    const skuEmpty = `<div class="tl-student-orders-empty"><b>${empty}</b>${suggestion}</div>`;
    const demandEmpty = `<div class="tl-student-orders-empty"><b>暂时还没有已承接的需求</b>
      <button type="button" onclick="go('#/${mentor ? 'mentorDemands' : 'studentDemandList'}')">${mentor ? '浏览学生需求' : '我的发布需求'}</button></div>`;
    return `<div class="page tl-student-orders-page">
      <p class="tl-student-orders-lead">模拟订单 · 未实际扣款</p>
      ${tabs}${section(group || '服务订单', visible, orderCard, skuEmpty)}
      ${!group && demands.length ? `<details><summary>需求承接记录 · ${demands.length}（不计入成交）</summary>${section('历史承接记录', demands, demandCard, demandEmpty)}</details>` : ''}
    </div>`;
  }


  window.tlReportAndInterruptSkuOrder = function (orderId) {
    if (window.__TL?.role !== 'student') { notify('请切换到学生身份后再操作'); return; }
    const order = currentStudentOrders().find(item => safeOrderId(item.id) === safeOrderId(orderId));
    if (!order) { notify('没有找到这笔订单，请刷新后重试'); return; }
    if (!statusFor(order).active) { notify('当前订单已完成或正在处理中，不能重复提交'); return; }
    const stages = orderMilestones(order);
    const index = stages.findIndex(stage => !['confirmed', 'refunded', 'disputed'].includes(stage.status));
    if (index < 0 || typeof market?.disputeMilestone !== 'function') {
      notify('当前订单没有可中断的未结算阶段，请进入订单详情查看'); return;
    }
    const reason = window.prompt(
      '请填写异议原因（至少 4 个字）。体验版仅在本机记录异议并暂停模拟结算。',
      ''
    );
    if (reason === null) return;
    if (String(reason).trim().length < 4) { notify('请至少填写 4 个字，便于平台核查'); return; }
    try {
      market.disputeMilestone(order.id, index, String(reason).trim());
      notify('服务异议已记录在本机，当前阶段已暂停模拟结算');
      if (typeof render === 'function') render();
    } catch (error) { notify(error?.message || '提交失败，请稍后重试'); }
  };

  PAGES.studentOrders = () => ordersPage(false);
  PAGES.mentorOrders = () => ordersPage(true);
  NAV.studentOrders = NAV.mentorOrders = { title: '订单管理' };
  if (['studentOrders','mentorOrders'].includes(location.hash.split('/')[1])) render();
})();
