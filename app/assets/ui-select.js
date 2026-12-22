/* 同路统一现代下拉浮层组件：
 * - 拦截真实用户点击原生 <select> 的丑陋黑框系统菜单，展示圆角毛玻璃自定义选项菜单
 * - 保留真实 <select> DOM 与 change 事件，确保所有既有筛选逻辑与自动化 .selectOption() 100% 兼容
 */
(function () {
  'use strict';

  let activeSelect = null;
  let backdropEl = null;
  let popoverEl = null;

  const DEFAULT_VALUES = new Set(['', '全部', 'all']);

  function syncSelectStates() {
    document.querySelectorAll('#app select').forEach(sel => {
      const val = String(sel.value || '');
      const isDefault = DEFAULT_VALUES.has(val);
      sel.classList.toggle('tl-select-active', !isDefault && sel.closest('.v9-filter-nav, .tl-comp-major-filter') !== null);
    });
  }

  function closePopover(restoreFocus = false) {
    if (activeSelect) {
      activeSelect.classList.remove('tl-select-open');
      if (restoreFocus) {
        try { activeSelect.focus({ preventScroll: true }); } catch (_) {}
      }
      activeSelect = null;
    }
    backdropEl?.remove();
    popoverEl?.remove();
    backdropEl = null;
    popoverEl = null;
  }

  function openPopover(select) {
    if (!select || select.disabled) return;
    if (activeSelect === select) {
      closePopover(false);
      return;
    }
    closePopover(false);

    const screen = document.querySelector('.screen');
    if (!screen) return;
    const options = Array.from(select.options || []);
    if (!options.length) return;

    activeSelect = select;
    select.classList.add('tl-select-open');

    const sr = screen.getBoundingClientRect();
    const tr = select.getBoundingClientRect();

    backdropEl = document.createElement('div');
    backdropEl.className = 'tl-select-backdrop';
    backdropEl.addEventListener('mousedown', e => {
      e.preventDefault();
      closePopover(false);
    });

    popoverEl = document.createElement('div');
    popoverEl.id = 'tl-select-popover';
    popoverEl.className = 'tl-select-popover';
    popoverEl.setAttribute('role', 'listbox');
    popoverEl.setAttribute('aria-label', select.getAttribute('aria-label') || '选择选项');

    const checkSvg = '<svg class="tl-select-option-check" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    options.forEach((opt, idx) => {
      if (opt.hidden) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tl-select-option' + (opt.selected ? ' is-selected' : '');
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(!!opt.selected));
      btn.disabled = !!opt.disabled;
      btn.dataset.index = String(idx);

      const span = document.createElement('span');
      span.className = 'tl-select-option-label';
      span.textContent = opt.textContent || '';
      btn.appendChild(span);
      if (opt.selected) btn.insertAdjacentHTML('beforeend', checkSvg);

      btn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        if (opt.disabled) return;
        const changed = select.value !== opt.value;
        select.value = opt.value;
        closePopover(false);
        syncSelectStates();
        if (changed) {
          select.dispatchEvent(new Event('input', { bubbles: true }));
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
      popoverEl.appendChild(btn);
    });

    screen.appendChild(backdropEl);
    screen.appendChild(popoverEl);

    // 精准定位在当前选择框下方（下方空间不足时自动向上翻展）
    const popW = Math.min(Math.max(Math.round(tr.width), 144), Math.round(sr.width - 24));
    popoverEl.style.width = popW + 'px';
    const popH = Math.min(popoverEl.scrollHeight + 12, 264);
    const spaceBelow = sr.bottom - tr.bottom - 14;
    const spaceAbove = tr.top - sr.top - 14;
    const openUp = spaceBelow < Math.min(popH, 160) && spaceAbove > spaceBelow;

    let left = Math.round(tr.left - sr.left);
    if (left + popW > sr.width - 12) left = Math.round(sr.width - popW - 12);
    left = Math.max(12, left);

    let top;
    if (openUp) {
      popoverEl.classList.add('is-up');
      top = Math.max(12, Math.round(tr.top - sr.top - popH - 6));
    } else {
      top = Math.min(Math.round(sr.height - popH - 12), Math.round(tr.bottom - sr.top + 6));
    }

    popoverEl.style.left = left + 'px';
    popoverEl.style.top = top + 'px';

    const selectedBtn = popoverEl.querySelector('.tl-select-option.is-selected');
    if (selectedBtn && typeof selectedBtn.scrollIntoView === 'function') {
      selectedBtn.scrollIntoView({ block: 'nearest' });
    }
  }

  document.addEventListener('mousedown', e => {
    const sel = e.target?.closest?.('#app select');
    if (!sel || e.button !== 0 || e.metaKey || e.ctrlKey) return;
    // 阻止原生黑框弹出菜单，改用圆角柔紫浮层
    e.preventDefault();
    try { sel.focus({ preventScroll: true }); } catch (_) {}
    openPopover(sel);
  }, true);

  document.addEventListener('keydown', e => {
    if (activeSelect && e.key === 'Escape') {
      e.preventDefault();
      closePopover(true);
      return;
    }
    const sel = e.target?.closest?.('#app select');
    if (!sel) return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      openPopover(sel);
    }
  });

  document.addEventListener('change', e => {
    if (e.target?.matches?.('#app select')) syncSelectStates();
  }, true);

  window.addEventListener('hashchange', () => {
    closePopover(false);
    requestAnimationFrame(syncSelectStates);
  });
  window.addEventListener('resize', () => closePopover(false));
  document.getElementById('app')?.addEventListener('scroll', () => { if (activeSelect) closePopover(false); }, { passive: true });

  if (typeof render === 'function') {
    const prevRender = render;
    render = function () {
      closePopover(false);
      prevRender();
      syncSelectStates();
    };
  }
  requestAnimationFrame(syncSelectStates);
})();
