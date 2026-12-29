/* 同路 · 学生端「我的发布需求」视觉改版
 * 以覆盖页面渲染的方式接入，不修改原有需求数据结构与 CRUD/API 契约。
 * 加载顺序：必须放在 student-demand.js 之后。
 */
(function () {
  'use strict';

  if (typeof PAGES === 'undefined' || !PAGES) {
    console.warn('[Tonglu] student-demand-redesign: PAGES is not available.');
    return;
  }

  const market = window.TongluMarket;
  let activeFilter = 'all';

  function escapeHtml(value) {
    const helper = window.__TL && window.__TL.H;
    if (typeof helper === 'function') return helper(String(value == null ? '' : value));
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char];
    });
  }

  function getItems() {
    if (!market || typeof market.demands !== 'function') {
      throw new Error('需求数据服务暂不可用，请刷新页面后重试。');
    }
    return market.demands().map(function (item) {
      const categories = Array.isArray(item.categories) ? item.categories : [];
      return Object.assign({}, item, {
        categories: categories.map(function (name) {
          if (name === '竞赛科研辅导') return '科研竞赛规划（保研延伸）';
          if (name === '保研辅导') return '保研规划辅导';
          return name;
        })
      });
    }).sort(function (a, b) {
      return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
    });
  }

  function getState(item) {
    if (item.status === 'withdrawn') return 'withdrawn';
    if (item.acceptStatus === 'completed') return 'completed';
    if (item.acceptStatus === 'accepted') return 'accepted';
    return 'open';
  }

  function formatDate(value) {
    if (!value) return '时间待定';
    const raw = String(value);
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return escapeHtml(raw);
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }

  function icon(name) {
    const common = 'width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    const paths = {
      hourglass: '<path d="M6 2h12M6 22h12M7 2v4a5 5 0 0 0 2 4l3 2 3-2a5 5 0 0 0 2-4V2M7 22v-4a5 5 0 0 1 2-4l3-2 3 2a5 5 0 0 1 2 4v4"/>',
      undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-1"/>',
      check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16.5 9"/>',
      calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M7 14h2M12 14h2M7 17h2"/>',
      school: '<path d="m3 9 9-5 9 5-9 5-9-5Z"/><path d="M7 11v5c3 2.5 7 2.5 10 0v-5M21 9v7"/>',
      building: '<path d="M4 21h16M6 21V8l6-4 6 4v13M9 11h1M14 11h1M9 15h1M14 15h1"/>',
      edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
      trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 10v7M14 10v7"/>'
    };
    return '<svg ' + common + '>' + (paths[name] || '') + '</svg>';
  }

  function demandChats(id) {
    try {
      const consults = window.__TL && typeof window.__TL.consults === 'function' ? window.__TL.consults() : [];
      return (Array.isArray(consults) ? consults : []).filter(function (chat) {
        return chat && chat.demandId === id;
      });
    } catch (_) {
      return [];
    }
  }

  function getOrderMap() {
    try {
      const orders = market && typeof market.studentOrders === 'function' ? market.studentOrders() : [];
      return new Map((Array.isArray(orders) ? orders : []).filter(function (order) {
        return order && order.sourceType === 'demand';
      }).map(function (order) { return [order.sourceId, order]; }));
    } catch (_) {
      return new Map();
    }
  }

  function renderStat(key, count, label, iconName, className) {
    const selected = activeFilter === key;
    const next = selected ? 'all' : key;
    return '<button type="button" class="tl-demand-v3-stat ' + className + (selected ? ' is-selected' : '') + '"'
      + ' aria-pressed="' + String(selected) + '"'
      + ' onclick="setMyStudentDemandFilter(\'' + next + '\')">'
      + '<span class="tl-demand-v3-stat-icon">' + icon(iconName) + '</span>'
      + '<span class="tl-demand-v3-stat-label">' + label + '</span>'
      + '<strong>' + count + '</strong>'
      + '</button>';
  }

  function renderCard(item, orderMap) {
    const state = getState(item);
    const categories = item.categories.length ? item.categories : [item.businessLine === 'competition' ? '竞赛辅导' : '保研规划辅导'];
    const statusLabel = state === 'withdrawn' ? '已撤回' : state === 'completed' ? '已完成' : state === 'accepted' ? '已承接' : '已发布';
    const statusClass = state === 'withdrawn' ? 'is-withdrawn' : state === 'completed' ? 'is-completed' : 'is-published';
    const description = escapeHtml(item.description || '暂无需求描述');
    const categoryHtml = categories.map(function (name) {
      return '<span class="tl-demand-v3-category">' + escapeHtml(name) + '</span>';
    }).join('');
    const schoolParts = [item.school, item.major, item.grade].filter(Boolean);
    const targetParts = [item.targetSchool, item.targetMajor].filter(Boolean);
    const schoolLine = schoolParts.length
      ? '<div class="tl-demand-v3-meta">' + icon('school') + '<span>' + schoolParts.map(escapeHtml).join('<i></i>') + '</span></div>' : '';
    const targetLine = targetParts.length
      ? '<div class="tl-demand-v3-meta">' + icon('building') + '<span>' + targetParts.map(escapeHtml).join(' · ') + '</span></div>' : '';
    const chats = demandChats(item.id);
    const primaryChat = item.acceptedBy?.mentorId ? chats.find(chat => chat.providerId === item.acceptedBy.mentorId) : chats[0];
    const order = orderMap.get(item.id);
    let actions = '';

    if (state === 'open') {
      actions = '<div class="tl-demand-v3-actions">'
        + '<button type="button" class="tl-demand-v3-action is-edit" data-id="' + escapeHtml(item.id) + '" onclick="editStudentDemand(this.dataset.id)">'
        + icon('edit') + '<span>修改需求</span></button>'
        + '<span class="tl-demand-v3-action-divider" aria-hidden="true"></span>'
        + '<button type="button" class="tl-demand-v3-action is-withdraw" data-id="' + escapeHtml(item.id) + '" onclick="withdrawStudentDemand(this.dataset.id)">'
        + icon('trash') + '<span>撤回需求</span></button></div>';
    } else if (state === 'accepted' || state === 'completed') {
      const chatAction = primaryChat ? 'openTongluConversation(this.dataset.chat)' : "go('#/messages')";
      actions = '<div class="tl-demand-v3-actions tl-demand-v3-actions-managed">'
        + (window.TongluMarket.skuOrders().some(o=>o.demandId===item.id) ? '<button type="button" class="tl-demand-v3-action is-edit" onclick="go(\'#/studentOrders\')">查看订单</button>' : '<span class="tl-demand-v3-note">沟通记录</span>')
        + '<span class="tl-demand-v3-action-divider" aria-hidden="true"></span>'
        + '<button type="button" class="tl-demand-v3-action is-edit" data-chat="' + escapeHtml(primaryChat?.id || '') + '" onclick="' + chatAction + '">联系服务者</button></div>';
    } else {
      actions = '<div class="tl-demand-v3-actions tl-demand-v3-actions-muted"><span>已撤回的需求仅保留记录</span></div>';
    }

    if (state === 'open' && primaryChat) {
      actions = '<button type="button" class="tl-demand-v3-action is-edit" onclick="openTongluConversation(this.dataset.chat)" data-chat="' + escapeHtml(primaryChat.id) + '">进入聊天 · ' + chats.length + ' 位服务者已咨询</button>' + actions;
    }
    return '<article class="tl-demand-v3-card" data-demand-state="' + state + '">'
      + '<div class="tl-demand-v3-card-top">'
      + '<span class="tl-demand-v3-status ' + statusClass + '">' + statusLabel + '</span>'
      + '<time>' + icon('calendar') + '<span>' + formatDate(item.createdAt || item.updatedAt) + '</span></time>'
      + '</div>'
      + '<h2 class="tl-demand-v3-description">' + description + '</h2>'
      + '<div class="tl-demand-v3-categories">' + categoryHtml + '</div>'
      + '<div class="tl-demand-v3-metadata">' + schoolLine + targetLine + '</div>'
      + '<div class="tl-demand-v3-card-footer">' + actions + '</div>'
      + '</article>';
  }

  function studentDemandListRedesign() {
    let items;
    try {
      items = getItems();
    } catch (error) {
      return '<div class="page tl-demand-list-v3"><div class="tl-demand-v3-error"><strong>暂时无法读取需求记录</strong><p>'
        + escapeHtml(error && error.message ? error.message : '请刷新页面后重试。') + '</p>'
        + '<button type="button" onclick="location.reload()">重新加载</button></div></div>';
    }

    const states = items.map(getState);
    const counts = {
      all: items.length,
      active: states.filter(function (state) { return state === 'open' || state === 'accepted'; }).length,
      withdrawn: states.filter(function (state) { return state === 'withdrawn'; }).length,
      completed: states.filter(function (state) { return state === 'completed'; }).length
    };
    const filtered = items.filter(function (item) {
      const state = getState(item);
      if (activeFilter === 'active') return state === 'open' || state === 'accepted';
      if (activeFilter === 'withdrawn' || activeFilter === 'completed') return state === activeFilter;
      return true;
    });
    const heading = {all:'全部需求',active:'进行中',withdrawn:'已撤回',completed:'已完成'}[activeFilter];
    const orderMap = getOrderMap();
    const listHtml = filtered.length
      ? '<div class="tl-demand-v3-list">' + filtered.map(function (item) { return renderCard(item, orderMap); }).join('') + '</div>'
      : '<div class="tl-demand-v3-empty"><span class="tl-demand-v3-empty-icon">✦</span>'
        + '<strong>' + (items.length ? '当前状态下暂无需求' : '还没有发布需求') + '</strong>'
        + '<p>' + (items.length ? '可以点击上方统计模块，查看其他需求记录。' : '发布你的需求，让合适的辅导者主动发现你。') + '</p>'
        + (!items.length ? '<button type="button" onclick="openStudentDemand()">＋ 发布第一条需求</button>' : '')
        + '</div>';

    return '<div class="page tl-demand-list-v3">'
      + '<div class="tl-demand-v3-intro">管理你发布的需求与承接进度。</div>'
      + '<section class="tl-demand-v3-stats" aria-label="需求状态统计">'
      + renderStat('active', counts.active, '进行中', 'hourglass', 'is-active')
      + '<span class="tl-demand-v3-stat-separator" aria-hidden="true"></span>'
      + renderStat('withdrawn', counts.withdrawn, '已撤回', 'undo', 'is-withdrawn')
      + '<span class="tl-demand-v3-stat-separator" aria-hidden="true"></span>'
      + renderStat('completed', counts.completed, '已完成', 'check', 'is-completed')
      + '</section>'
      + '<div class="tl-demand-v3-toolbar"><h2>' + heading + ' <span>· ' + filtered.length + '</span></h2>'
      + '<button type="button" class="tl-demand-v3-publish" onclick="openStudentDemand()"><b>＋</b> 发布新需求</button></div>'
      + listHtml
      + '</div>';
  }

  PAGES.studentDemandList = studentDemandListRedesign;
  NAV.studentDemandList = {title:'我的发布需求'};
  window.setMyStudentDemandFilter = function (value) {
    activeFilter = ['all', 'active', 'withdrawn', 'completed'].indexOf(value) >= 0 ? value : 'all';
    if (typeof window.render === 'function') window.render();
    else if (typeof render === 'function') render();
  };
  window.addEventListener('hashchange', () => { if (location.hash.split('/')[1] !== 'studentDemandList') activeFilter = 'all'; });
  if (location.hash.split('/')[1] === 'studentDemandList') render();
})();
