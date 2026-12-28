/* 同路 · 服务者端「学生需求详情」弹窗改版
 * 只调整详情弹窗的展示结构与可访问性；沿用现有需求数据、聊天咨询与接单逻辑。
 * 不新增 AI 功能，不改 API / localStorage 数据结构。
 */
(function () {
  'use strict';

  const MODAL_ID = 'tl-demand-detail-modal';
  let previousFocus = null;

  const icons = {
    cap: '<path d="m2 9 10-6 10 6-10 6L2 9Z"/><path d="M6 11.5V16c3.8 2.8 8.2 2.8 12 0v-4.5"/><path d="M22 9v6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 8 0 0 1 16 0v1"/>',
    school: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/><path d="M9 9h.01M15 9h.01"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    chart: '<path d="M4 20h16M6 20v-6h3v6M11 20V9h3v11M16 20V4h3v16"/>',
    flag: '<path d="M5 21V4m0 0c4-3 7 3 12 0v10c-5 3-8-3-12 0"/>',
    target: '<circle cx="11" cy="13" r="8"/><circle cx="11" cy="13" r="4"/><path d="m21 3-8.5 8.5M16 3h5v5"/>',
    bookmark: '<path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4V4.5Z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    file: '<path d="M6 3h8l5 5v13H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v6h5M8 13h8M8 17h8"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/>',
    message: '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4h2A7.5 7.5 0 0 1 20 11.5Z"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>'
  };

  function icon(name, className) {
    return `<svg class="${className || ''}" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function publicText(value) {
    return String(value == null ? '' : value)
      .replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, '[手机号已隐藏]')
      .replace(/(?<!\d)\d{17}[\dXx](?!\d)/g, '[证件号已隐藏]')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[邮箱已隐藏]');
  }

  function shown(value, fallback) {
    const safe = publicText(value).trim();
    return safe || fallback || '未授权公开';
  }

  function formatDate(value) {
    if (!value) return '时间待定';
    const raw = String(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return raw;
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function field(iconName, label, value, extraClass) {
    return `<div class="tl-demand-detail-field ${extraClass || ''}">
      <span class="tl-demand-detail-field-icon">${icon(iconName)}</span>
      <span class="tl-demand-detail-field-copy">
        <span class="tl-demand-detail-field-label">${escapeHtml(label)}</span>
        <strong class="tl-demand-detail-field-value">${escapeHtml(value)}</strong>
      </span>
    </div>`;
  }

  function sectionTitle(iconName, title, id) {
    return `<div class="tl-demand-detail-section-title">
      <span class="tl-demand-detail-section-icon">${icon(iconName)}</span>
      <h3 id="${id}">${escapeHtml(title)}</h3>
    </div>`;
  }

  function notify(message) {
    if (typeof window.toast === 'function') window.toast(message);
  }

  function closeStudentDemandDetail() {
    const modal = document.getElementById(MODAL_ID);
    if (modal) modal.remove();
    const focusTarget = previousFocus;
    previousFocus = null;
    if (focusTarget && focusTarget.isConnected && typeof focusTarget.focus === 'function') {
      try { focusTarget.focus({ preventScroll: true }); } catch (_) { focusTarget.focus(); }
    }
  }

  window.closeStudentDemandDetail = closeStudentDemandDetail;

  window.viewStudentDemand = function (id) {
    const store = window.TongluMarket;
    if (!store || typeof store.demands !== 'function') {
      notify('需求信息暂不可用，请刷新后重试');
      return;
    }

    const item = store.demands().find(entry => entry.id === id && entry.status === 'published');
    if (!item) {
      notify('这条需求可能已撤回或不存在');
      return;
    }

    const isMentor = window.__TL && window.__TL.role === 'mentor';
    if (isMentor) {
      try { store.requireMentor(true); }
      catch (error) { notify(error.message || '请先登录服务者身份'); return; }
    }

    let accepting = false;
    if (isMentor) {
      try { accepting = !!store.workbench().accepting; }
      catch (_) { accepting = false; }
    }

    document.getElementById(MODAL_ID)?.remove();
    previousFocus = document.activeElement;

    const categories = (item.categories || []).map(name => {
      if (name === '竞赛科研辅导') return '科研竞赛规划（保研延伸）';
      if (name === '保研辅导') return '保研规划辅导';
      return name;
    }).filter(Boolean);
    const primaryCategory = categories[0] || (item.businessLine === 'competition' ? '竞赛辅导' : '保研辅导');
    const extraCategories = categories.slice(1)
      .map(name => `<span class="tl-demand-detail-extra-tag">${escapeHtml(name)}</span>`).join('');

    const majorGrade = [shown(item.major, ''), shown(item.grade, '')]
      .filter(value => value && value !== '未授权公开').join(' · ') || '未授权公开';

    const basics = [
      field('school', '本科院校', shown(item.school)),
      field('layers', '专业 / 年级', majorGrade),
      field('chart', '成绩排名', shown(item.rank))
    ].join('');

    const goals = [
      field('target', '目标院校', shown(item.targetSchool)),
      field('bookmark', '目标专业', shown(item.targetMajor)),
      field('calendar', '期望开始时间', formatDate(item.expectedTime))
    ].join('') + (item.competitionId
      ? field('flag', '关联赛事', shown(window.TL_COMPETITIONS?.byId?.(item.competitionId)?.name, '赛事信息待确认'), 'is-extra')
      : '');

    const description = shown(item.description, '暂未填写具体需求说明');
    const notice = item.noticeSummary
      ? `<div class="tl-demand-detail-description tl-demand-detail-notice">
          <b>${icon('file')}已授权的定位摘要 / 通知</b>
          <p>${escapeHtml(publicText(item.noticeSummary))}</p>
        </div>`
      : '';

    const openForAccept = !item.acceptStatus || item.acceptStatus === 'open';
    let actions = '';
    if (isMentor && openForAccept) {
      actions = `<div class="tl-demand-detail-actions">
        <button type="button" class="tl-demand-detail-chat" data-action="chat" ${accepting ? '' : 'disabled'}>
          ${icon('message')}<span>聊一聊</span>
        </button>
        <button type="button" class="tl-demand-detail-accept" data-action="accept" ${accepting ? '' : 'disabled'}>
          接单
        </button>
      </div>
      ${accepting ? '' : '<p class="tl-demand-detail-paused" role="status">你已暂停接单，请先在服务工作台恢复接单后再咨询或承接。</p>'}`;
    } else {
      const statusText = item.acceptStatus === 'accepted' ? '该需求已被承接' :
        item.acceptStatus === 'completed' ? '该需求已完成' :
        item.status === 'withdrawn' ? '该需求已撤回' : '当前为只读详情';
      actions = `<p class="tl-demand-detail-status" role="status">${statusText}</p>
        <div class="tl-demand-detail-actions">
          <button type="button" class="tl-demand-detail-close-action" data-action="close">关闭</button>
        </div>`;
    }

    const modal = document.createElement('div');
    modal.id = MODAL_ID;
    modal.className = 'tl-demand-modal-backdrop';
    modal.innerHTML = `<section class="tl-demand-modal tl-demand-detail-redesign" role="dialog" aria-modal="true"
        aria-labelledby="tl-demand-modal-title" aria-describedby="tl-demand-detail-help" tabindex="-1">
      <button type="button" class="tl-demand-modal-close" data-action="close" aria-label="关闭需求详情">×</button>

      <header class="tl-demand-detail-header">
        <h2 id="tl-demand-modal-title">学生需求详情</h2>
        <div class="tl-demand-detail-category-row">
          <span class="tl-demand-detail-category">${icon('cap')}<span>${escapeHtml(primaryCategory)}</span></span>
          ${extraCategories}
        </div>
      </header>

      <div class="tl-demand-detail-body" tabindex="0" role="region" aria-label="需求信息">
        <section class="tl-demand-detail-section" aria-labelledby="tl-demand-detail-basic-title">
          ${sectionTitle('user', '学生基本情况', 'tl-demand-detail-basic-title')}
          <div class="tl-demand-detail-basics-grid">${basics}</div>
        </section>

        <section class="tl-demand-detail-section" aria-labelledby="tl-demand-detail-goal-title">
          ${sectionTitle('flag', '目标与时间', 'tl-demand-detail-goal-title')}
          <div class="tl-demand-detail-goals-grid">${goals}</div>
        </section>

        <section class="tl-demand-detail-section" aria-labelledby="tl-demand-detail-request-title">
          ${sectionTitle('file', '具体需求', 'tl-demand-detail-request-title')}
          <div class="tl-demand-detail-description">
            <p>${escapeHtml(description)}</p>
          </div>
          ${notice}
        </section>

        <div class="tl-demand-detail-note tl-demand-detail-privacy">
          <span>${icon('lock')}</span>
          <p>姓名、联系方式和简历原件等隐私资料不随需求展示。</p>
        </div>
        <div class="tl-demand-detail-divider"></div>
        <div class="tl-demand-detail-note tl-demand-detail-accept-note" id="tl-demand-detail-help">
          <span>${icon('info')}</span>
          <p>接单仅建立承接记录，不代表付款或服务完成。请双方沟通确认服务内容、费用和交付安排。</p>
        </div>

      </div>
      ${actions}
    </section>`;

    modal.addEventListener('click', event => {
      const actionButton = event.target.closest('[data-action]');
      if (actionButton) {
        const action = actionButton.getAttribute('data-action');
        if (action === 'close') closeStudentDemandDetail();
        if (action === 'chat' && !actionButton.disabled) {
          if (typeof window.tlChatWithDemand === 'function') window.tlChatWithDemand(item.id);
          else notify('聊天模块暂未就绪，请刷新后重试');
        }
        if (action === 'accept' && !actionButton.disabled) {
          if (typeof window.acceptStudentDemand === 'function') window.acceptStudentDemand(item.id);
          else notify('接单功能暂不可用，请刷新后重试');
        }
        return;
      }
      if (event.target === modal) closeStudentDemandDetail();
    });

    modal.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeStudentDemandDetail();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(modal.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter(node => node.offsetParent !== null);
      if (!focusable.length) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    (document.querySelector('.screen') || document.body).appendChild(modal);
    modal.querySelector('.tl-demand-modal-close')?.focus();
  };

  window.addEventListener('hashchange', closeStudentDemandDetail);
})();
