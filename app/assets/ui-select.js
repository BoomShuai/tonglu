/* 同路统一现代下拉组件与浮层菜单：
 * - 为每个 #app select 注入纯净自定义展示层 (.tl-select-face)，原生 <select> 透明叠盖其上，彻底杜绝任何浏览器/WebView 绘制原生黑三角 ▼
 * - 拦截真实用户点击/轻触，弹出圆角毛玻璃柔紫选项浮层；同时 100% 兼容真实 DOM onchange 与 Playwright .selectOption()
 */
(function () {
  'use strict';

  let activeSelect = null;
  let backdropEl = null;
  let popoverEl = null;
  let touchStartPos = null;
  let ignoreNextMouse = false;

  const DEFAULT_VALUES = new Set(['', '全部', 'all']);
  const CARET_SVG = '<svg class="tl-select-caret" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function wrapClassFor(sel) {
    if (sel.closest('.v9-nav-select')) return 'tl-select-wrap is-nav-inline';
    if (sel.closest('.v9-subheading, .tl-apply-status, .tl-v3-plan-edit, .tl-demand-sort, .v6-task-edit')) return 'tl-select-wrap is-compact';
    if (sel.closest('.tl-reg-fields, .tl-demand-field-grid, .v8-field, .v5-step-fields')) return 'tl-select-wrap is-field-lg';
    return 'tl-select-wrap';
  }

  function enhanceSelect(sel) {
    if (!sel || sel.tagName !== 'SELECT') return null;
    let wrap = sel.parentElement;
    if (!wrap || !wrap.classList.contains('tl-select-wrap')) {
      wrap = document.createElement('span');
      wrap.className = wrapClassFor(sel);
      sel.parentNode.insertBefore(wrap, sel);
      wrap.appendChild(sel);
      const face = document.createElement('span');
      face.className = 'tl-select-face';
      face.setAttribute('aria-hidden', 'true');
      face.innerHTML = '<span class="tl-select-value"></span>' + CARET_SVG;
      wrap.appendChild(face);
    }
    syncSelect(sel);
    return wrap;
  }

  function syncSelect(sel) {
    if (!sel || sel.tagName !== 'SELECT') return;
    const wrap = sel.closest('.tl-select-wrap');
    if (!wrap) return;
    const valNode = wrap.querySelector('.tl-select-value');
    const opt = sel.options?.[sel.selectedIndex] || Array.from(sel.options || []).find(o => o.value === sel.value);
    const labelText = (opt?.textContent || sel.value || '').trim();
    if (valNode) valNode.textContent = labelText;

    const val = String(sel.value || '');
    const isFilter = sel.closest('.v9-filter-nav, .tl-comp-major-filter') !== null;
    const isActive = isFilter && !DEFAULT_VALUES.has(val);
    wrap.classList.toggle('is-active', isActive);
    wrap.classList.toggle('is-disabled', !!sel.disabled);
    const navLabel = sel.closest('.v9-nav-select');
    if (navLabel) navLabel.classList.toggle('is-active', isActive);
  }

  function syncAllSelects() {
    document.querySelectorAll('#app select').forEach(enhanceSelect);
  }

  function setOpenState(sel, open) {
    if (!sel) return;
    sel.classList.toggle('tl-select-open', open);
    sel.closest('.tl-select-wrap')?.classList.toggle('is-open', open);
    sel.closest('.v9-nav-select')?.classList.toggle('is-open', open);
  }

  function closePopover(restoreFocus = false) {
    if (activeSelect) {
      setOpenState(activeSelect, false);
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
    enhanceSelect(select);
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
    setOpenState(select, true);

    const anchor = select.closest('.v9-nav-select') || select.closest('.tl-select-wrap') || select;
    const sr = screen.getBoundingClientRect();
    const tr = anchor.getBoundingClientRect();

    backdropEl = document.createElement('div');
    backdropEl.className = 'tl-select-backdrop';
    backdropEl.addEventListener('mousedown', e => {
      e.preventDefault();
      closePopover(false);
    });
    backdropEl.addEventListener('touchstart', e => {
      e.preventDefault();
      closePopover(false);
    }, { passive: false });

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
        syncSelect(select);
        closePopover(false);
        if (changed) {
          select.dispatchEvent(new Event('input', { bubbles: true }));
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
      popoverEl.appendChild(btn);
    });

    screen.appendChild(backdropEl);
    screen.appendChild(popoverEl);

    const popW = Math.min(Math.max(Math.round(tr.width), 152), Math.round(sr.width - 24));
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

  function findTargetSelect(target) {
    if (!target || typeof target.closest !== 'function') return null;
    const direct = target.closest('#app select');
    if (direct) return direct;
    const navLabel = target.closest('#app label.v9-nav-select');
    if (navLabel) return navLabel.querySelector('select');
    return null;
  }

  document.addEventListener('touchstart', e => {
    const sel = findTargetSelect(e.target);
    if (!sel || !e.touches?.length) { touchStartPos = null; return; }
    touchStartPos = { x: e.touches[0].clientX, y: e.touches[0].clientY, sel };
  }, { passive: true, capture: true });

  document.addEventListener('touchend', e => {
    if (!touchStartPos) return;
    const { x, y, sel } = touchStartPos;
    touchStartPos = null;
    const t = e.changedTouches?.[0];
    if (!t || Math.hypot(t.clientX - x, t.clientY - y) > 10) return;
    e.preventDefault();
    ignoreNextMouse = true;
    setTimeout(() => { ignoreNextMouse = false; }, 450);
    openPopover(sel);
  }, { passive: false, capture: true });

  document.addEventListener('mousedown', e => {
    if (ignoreNextMouse) return;
    const sel = findTargetSelect(e.target);
    if (!sel || e.button !== 0 || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    try { sel.focus({ preventScroll: true }); } catch (_) {}
    openPopover(sel);
  }, true);

  document.addEventListener('focusin', e => {
    if (e.target?.matches?.('#app select')) {
      e.target.closest('.tl-select-wrap')?.classList.add('is-focused');
      e.target.closest('.v9-nav-select')?.classList.add('is-focused');
    }
  }, true);

  document.addEventListener('focusout', e => {
    if (e.target?.matches?.('#app select')) {
      e.target.closest('.tl-select-wrap')?.classList.remove('is-focused');
      e.target.closest('.v9-nav-select')?.classList.remove('is-focused');
    }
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
    if (e.target?.matches?.('#app select')) syncSelect(e.target);
  }, true);

  window.addEventListener('hashchange', () => {
    closePopover(false);
    requestAnimationFrame(syncAllSelects);
  });
  window.addEventListener('resize', () => closePopover(false));
  const appEl = document.getElementById('app');
  appEl?.addEventListener('scroll', () => { if (activeSelect) closePopover(false); }, { passive: true });

  if (appEl && typeof MutationObserver === 'function') {
    const mo = new MutationObserver(() => {
      if (appEl.querySelector('select:not(.tl-select-wrap > select)')) {
        syncAllSelects();
      }
    });
    mo.observe(appEl, { childList: true, subtree: true });
  }

  if (typeof render === 'function') {
    const prevRender = render;
    render = function () {
      closePopover(false);
      prevRender();
      syncAllSelects();
    };
  }
  syncAllSelects();
  requestAnimationFrame(syncAllSelects);
})();
