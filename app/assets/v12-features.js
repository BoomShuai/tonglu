/* 同路 V1.2 功能层：
 * 1) 「带你认识同路」半透明分步新手引导（支持跳过与「我的 → 使用指南」随时重看）
 * 2) 经验社区（院校资讯第 3 Tab，保留官方指南，支持学生/辅导者发帖、匿名、点赞/收藏/评论/举报）
 * 3) 权益与邀请中心（全配置化 AI 问答/深度定位额度、失败返还、邀请码、优惠券与流水记录）
 */
(function () {
  'use strict';

  const T = window.__TL;
  const V12 = window.TongluV12;
  const market = window.TongluMarket;
  if (!T || !V12) return;

  const E = v => escapeTL(String(v ?? ''));
  const pathId = () => decodeURIComponent(location.hash.split('/')[2] || '');
  const actorId = () => T.role === 'mentor' ? (market?.auth?.()?.mentorId || 'mentor-local') : 'student-local';
  const actorName = () => T.role === 'mentor' ? (market?.profile?.()?.name || T.mentorDraft?.name || '同路辅导者') : (T.bg?.name || '同路同学');

  /* ==================== 1. 「带你认识同路」聚光灯交互式新手引导 ==================== */
  const TOUR_STEPS = [
    {
      stepLabel: '第一步 · 共 5 步',
      scene: '首页 · 个人档案',
      hash: '#/home',
      selectors: ['.tl-v3-form-tools button:first-child', '.tl-v3-quick-item:nth-child(4)', '.tl-v3-form'],
      placement: 'top',
      pad: 6,
      radius: 999,
      tapHint: '👆 点亮按钮试试',
      title: '先让同路认识你',
      body: '点击白色高亮的「＋ 修改资料 / 上传简历」按钮，就会进入四步个人档案与简历导入页：上传简历可自动提取专业、排名与科研经历，后续分析才会贴合你的真实情况。',
      resultHint: '点击出现 → 四步建档与简历自动解析'
    },
    {
      stepLabel: '第二步 · 共 5 步',
      scene: '首页 · AI 对话',
      hash: '#/home',
      selectors: ['.tl-v3-form', '#tl-v2-chat-input'],
      placement: 'top',
      pad: 6,
      radius: 22,
      tapHint: '👆 点此继续体验',
      title: '像熟悉的 AI 助手一样连续提问',
      body: '点击高亮的输入框直接提问（如保研时间线、材料准备或竞赛选择）并发送，页面就会实时生成多轮诊断分析，并在回复下方给出下一步建议与需求草稿入口。',
      resultHint: '点击出现 → AI 多轮诊断与行动建议'
    },
    {
      stepLabel: '第三步 · 共 5 步',
      scene: '院校资讯 · 三大板块',
      hash: '#/school/notices',
      selectors: ['.v9-section-tabs', '.v9-news-open', '#tabbar button[onclick*="#/school"]'],
      placement: 'bottom',
      pad: 6,
      radius: 999,
      tapHint: '👆 点此切到下一步',
      title: '查招生通知、找专业服务者、逛经验社区',
      body: '进入「院校资讯」后，高亮的三个栏目分别对应：「招生通知」点进详情可一键「帮我定位」；「院校库」点开具体专业直接看到匹配服务者；「经验社区」可看复盘帖与发帖互动。',
      resultHint: '点击出现 → 招生通知 · 专业匹配服务者 · 经验社区'
    },
    {
      stepLabel: '第四步 · 共 5 步',
      scene: '同路集市 · 辅导与赛事',
      hash: '#/providers',
      selectors: ['.tl-market-mode-tabs', '.tl-ui2-list-card', '#tabbar button[onclick*="#/providers"]'],
      placement: 'bottom',
      pad: 6,
      radius: 18,
      tapHint: '👆 点此继续体验',
      title: '在集市找保研辅导或竞赛教练',
      body: '「同路集市」顶部三栏分别对应：「保研辅导」选专项服务，「竞赛辅导」按专业筛选 84 项参考赛事再找教练，「规划师」横向对比核验资质、竞争力词条与真实订单评价。',
      resultHint: '点击出现 → 专项服务 · 84 项赛事目录 · 核验规划师'
    },
    {
      stepLabel: '第五步 · 共 5 步',
      scene: '首页 · 发布需求',
      hash: '#/home',
      selectors: ['.tl-v3-quick-item.is-primary', '.tl-v3-form-tools button:nth-child(2)', '.tl-v3-form'],
      placement: 'top',
      pad: 6,
      radius: 999,
      tapHint: '👆 点此直达发需求',
      title: '一键发布需求，等待合适老师联系',
      body: '暂未找到完全匹配的服务？点击高亮的「✦ 发布我的需求」（或 AI 回复下的「根据本次分析生成需求」），个人档案默认不公开、逐项确认后发布，坐等合适辅导者响应。',
      resultHint: '点击出现 → 隐私可控的需求发布表单',
      onSpotlightFinish: () => {
        if (typeof window.openStudentDemand === 'function') window.openStudentDemand();
        else go('#/studentDemand');
      }
    }
  ];

  let tourStep = 0;
  let tourOpen = false;
  let tourLitEl = null;
  let tourRaf = 0;
  let tourTimer = 0;

  function clearTourLit() {
    if (tourLitEl) {
      tourLitEl.classList.remove('tl-tour-target-lit');
      tourLitEl = null;
    }
  }

  function removeTourDom() {
    if (tourRaf) { cancelAnimationFrame(tourRaf); tourRaf = 0; }
    if (tourTimer) { clearTimeout(tourTimer); tourTimer = 0; }
    clearTourLit();
    document.getElementById('tl-tour-overlay')?.remove();
  }

  function findTourTarget(step) {
    const screen = document.querySelector('.screen');
    if (!screen || !step?.selectors) return null;
    for (const sel of step.selectors) {
      const el = screen.querySelector(sel);
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) return el;
      }
    }
    return null;
  }

  function positionTourSpotlight() {
    if (!tourOpen) return;
    const overlay = document.getElementById('tl-tour-overlay');
    const spot = document.getElementById('tl-tour-spotlight');
    const card = document.getElementById('tl-tour-card');
    const arrow = document.getElementById('tl-tour-arrow');
    const hint = document.getElementById('tl-tour-tap-hint');
    const screen = document.querySelector('.screen');
    if (!overlay || !spot || !card || !screen) return;

    const item = TOUR_STEPS[tourStep] || TOUR_STEPS[0];
    const app = document.getElementById('app');
    if (app && item.placement === 'bottom' && app.scrollTop > 0) app.scrollTop = 0;

    clearTourLit();
    const target = findTourTarget(item);
    const sr = screen.getBoundingClientRect();
    const cw = Math.min(342, Math.max(264, sr.width - 24));
    card.style.width = cw + 'px';

    if (!target) {
      overlay.classList.add('is-fallback');
      spot.hidden = true;
      card.style.left = Math.round((sr.width - cw) / 2) + 'px';
      card.style.top = Math.max(24, Math.round((sr.height - (card.offsetHeight || 260)) / 2)) + 'px';
      if (arrow) arrow.hidden = true;
      return;
    }

    overlay.classList.remove('is-fallback');
    spot.hidden = false;
    target.classList.add('tl-tour-target-lit');
    tourLitEl = target;

    const tr = target.getBoundingClientRect();
    const pad = Number(item.pad) || 6;
    const x = Math.max(6, Math.round(tr.left - sr.left - pad));
    const y = Math.max(6, Math.round(tr.top - sr.top - pad));
    const w = Math.min(Math.round(sr.width - 12), Math.round(tr.width + pad * 2));
    const h = Math.min(Math.round(sr.height - 12), Math.round(tr.height + pad * 2));
    const computedRadius = parseFloat(getComputedStyle(target).borderRadius || '0');
    const radius = Number.isFinite(item.radius) ? Math.min(item.radius, Math.round(Math.min(w, h) / 2) + 8) : Math.max(12, Math.round(computedRadius + 4));

    spot.style.left = x + 'px';
    spot.style.top = y + 'px';
    spot.style.width = w + 'px';
    spot.style.height = h + 'px';
    spot.style.borderRadius = radius + 'px';
    spot.setAttribute('aria-label', `${item.title}，点击高亮区域体验下一步`);

    const cardH = card.offsetHeight || 248;
    const spaceAbove = y - 16;
    const spaceBelow = sr.height - (y + h) - 16;
    let place = item.placement || (spaceAbove >= spaceBelow ? 'top' : 'bottom');
    if (place === 'top' && spaceAbove < cardH + 14 && spaceBelow > spaceAbove) place = 'bottom';
    if (place === 'bottom' && spaceBelow < cardH + 14 && spaceAbove > spaceBelow) place = 'top';

    const targetCenterX = x + w / 2;
    const cardLeft = Math.max(12, Math.min(sr.width - cw - 12, Math.round(targetCenterX - cw / 2)));
    let cardTop;
    if (place === 'top') {
      cardTop = Math.max(12, Math.round(y - cardH - 16));
    } else {
      cardTop = Math.min(sr.height - cardH - 12, Math.round(y + h + 16));
    }
    card.style.left = cardLeft + 'px';
    card.style.top = cardTop + 'px';
    card.dataset.place = place;

    if (arrow) {
      arrow.hidden = false;
      arrow.className = 'tl-tour-arrow ' + (place === 'top' ? 'is-bottom' : 'is-top');
      const arrowLeft = Math.max(22, Math.min(cw - 22, Math.round(targetCenterX - cardLeft)));
      arrow.style.left = arrowLeft + 'px';
    }
    if (hint) {
      hint.textContent = item.tapHint || '👆 点此高亮处';
      hint.className = 'tl-tour-tap-hint ' + (place === 'top' ? 'is-below' : 'is-above');
    }
  }

  function scheduleTourPosition() {
    positionTourSpotlight();
    if (tourRaf) cancelAnimationFrame(tourRaf);
    tourRaf = requestAnimationFrame(() => {
      positionTourSpotlight();
      tourRaf = 0;
    });
    if (tourTimer) clearTimeout(tourTimer);
    tourTimer = setTimeout(() => {
      positionTourSpotlight();
      tourTimer = 0;
    }, 90);
  }

  function renderTourOverlay() {
    if (!tourOpen || T.role !== 'student') { removeTourDom(); return; }
    const screen = document.querySelector('.screen');
    if (!screen) return;
    const item = TOUR_STEPS[tourStep] || TOUR_STEPS[0];

    let overlay = document.getElementById('tl-tour-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'tl-tour-overlay';
      overlay.className = 'tl-tour-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', 'tl-tour-title');
      overlay.innerHTML = `<button type="button" class="tl-tour-spotlight" id="tl-tour-spotlight" onclick="tlTourClickSpotlight()">
          <span class="tl-tour-ripple" aria-hidden="true"></span>
          <span class="tl-tour-tap-hint" id="tl-tour-tap-hint">👆 点此高亮处</span>
        </button>
        <div class="tl-tour-card" id="tl-tour-card"></div>`;
      screen.appendChild(overlay);
    }

    const card = document.getElementById('tl-tour-card');
    if (card) {
      card.innerHTML = `<span class="tl-tour-arrow" id="tl-tour-arrow" aria-hidden="true"></span>
        <div class="tl-tour-top">
          <span class="tl-tour-brand">✦ 带你认识同路</span>
          <span class="tl-tour-scene">${E(item.scene || '')}</span>
          <button type="button" class="tl-tour-skip" onclick="closeTongluTour('skipped')">跳过教程</button>
        </div>
        <div class="tl-tour-dots" aria-hidden="true">${TOUR_STEPS.map((_, i) => `<span class="${i === tourStep ? 'is-active' : i < tourStep ? 'is-done' : ''}"></span>`).join('')}</div>
        <div class="tl-tour-step-tag">${E(item.stepLabel)}</div>
        <h2 id="tl-tour-title">${E(item.title)}</h2>
        <p>${E(item.body)}</p>
        ${item.resultHint ? `<div class="tl-tour-result-pill">${E(item.resultHint)}</div>` : ''}
        <div class="tl-tour-actions">
          ${tourStep > 0 ? `<button type="button" class="tl-tour-prev" onclick="stepTongluTour(-1)">上一步</button>` : `<button type="button" class="tl-tour-prev" onclick="closeTongluTour('skipped')">稍后再看</button>`}
          ${tourStep < TOUR_STEPS.length - 1
            ? `<button type="button" class="tl-tour-next" onclick="stepTongluTour(1)">下一步（第 ${tourStep + 2} 步）→</button>`
            : `<button type="button" class="tl-tour-next" onclick="closeTongluTour('completed')">开始使用同路</button>`}
        </div>`;
    }
    scheduleTourPosition();
  }

  function applyTourStep(index) {
    tourStep = Math.max(0, Math.min(TOUR_STEPS.length - 1, index));
    const item = TOUR_STEPS[tourStep];
    if (item?.hash && location.hash !== item.hash) {
      go(item.hash);
    }
    renderTourOverlay();
  }

  window.tlTourClickSpotlight = function () {
    if (!tourOpen) return;
    const item = TOUR_STEPS[tourStep];
    if (tourStep < TOUR_STEPS.length - 1) {
      applyTourStep(tourStep + 1);
    } else {
      tourOpen = false;
      removeTourDom();
      V12.markOnboarding('completed');
      toast('已完成同路引导，为你打开需求发布页');
      if (typeof item?.onSpotlightFinish === 'function') item.onSpotlightFinish();
    }
  };

  window.openTongluTour = function () {
    if (T.role !== 'student') { toast('新手引导适用于学生端使用说明'); return; }
    tourOpen = true;
    applyTourStep(0);
  };
  window.stepTongluTour = function (delta) {
    if (!tourOpen) return;
    applyTourStep(tourStep + delta);
  };
  window.closeTongluTour = function (status) {
    const wasAway = tourOpen && location.hash !== '#/home';
    tourOpen = false;
    removeTourDom();
    V12.markOnboarding(status === 'completed' ? 'completed' : 'skipped');
    if (wasAway) go('#/home');
    if (status === 'completed') toast('已完成同路引导，可随时在「我的 → 使用指南」重看');
  };

  window.addEventListener('resize', () => { if (tourOpen) scheduleTourPosition(); });

  function maybeAutoShowTour() {
    const route = (location.hash.replace(/^#\/?/, '') || 'choose').split('/')[0];
    if (T.role !== 'student') {
      if (tourOpen) { tourOpen = false; removeTourDom(); }
      return;
    }
    if (tourOpen) {
      const expected = TOUR_STEPS[tourStep]?.hash || '#/home';
      const expectedRoute = expected.replace(/^#\/?/, '').split('/')[0];
      if (route === expectedRoute) {
        renderTourOverlay();
      } else {
        tourOpen = false;
        removeTourDom();
      }
      return;
    }
    if (route !== 'home') return;
    const params = new URLSearchParams(location.search);
    // 自动化空白测试入口（?empty=1）或禁用参数时不自动弹出遮挡；首次正常进入展示引导（允许跳过）
    if (params.get('empty') === '1' || params.get('notour') === '1') return;
    const st = V12.getOnboardingState();
    if (!st.completed && !st.skipped) {
      tourStep = 0;
      tourOpen = true;
      renderTourOverlay();
    }
  }

  /* ==================== 2. 经验社区（院校资讯第 3 Tab + 发帖 + 详情互动） ==================== */
  const FEED_FILTERS = ['全部', '官方指南', '保研经验', '竞赛经验', '求助问答', '匿名树洞'];
  let feedCategory = '全部';
  let feedQuery = '';
  let officialOpen = '';
  let composeImageData = '';

  function mentorVerifiedBadge(mentorId) {
    if (!mentorId || !market) return '';
    try {
      const rows = JSON.parse(localStorage.getItem(market.KEYS.accounts) || '[]');
      const profile = Array.isArray(rows) ? rows.find(x => x && x.mentorId === mentorId)?.profile : null;
      if (!profile) return '';
      const v = market.normalizeVerifications(profile);
      if (v.postgrad?.status === 'verified' || v.identity?.status === 'verified' || v.competitionAward?.status === 'verified') {
        return '<span class="tl-badge-verified">✓ 平台已核验</span>';
      }
      return '<span class="tl-badge-self">辅导者</span>';
    } catch (_) { return ''; }
  }

  function compTitle(compId) {
    return window.TL_COMPETITIONS?.byId(compId)?.shortName || window.TL_COMPETITIONS?.byId(compId)?.name || '';
  }

  function renderCommunityFeed() {
    const q = feedQuery.trim().toLowerCase();
    const userPosts = V12.posts().filter(p => {
      if (feedCategory === '官方指南') return false;
      if (feedCategory !== '全部' && p.category !== feedCategory) return false;
      if (!q) return true;
      const hay = [p.title, p.body, p.category, p.authorName, p.linkedSchool, p.linkedMajor, compTitle(p.linkedCompetitionId), ...(p.tags || [])].join(' ').toLowerCase();
      return hay.includes(q);
    });
    const officialItems = (feedCategory === '全部' || feedCategory === '官方指南')
      ? (window.__TLV6?.getExperienceCases?.() || []).filter(item => {
          if (!q) return true;
          const hay = [item.title, item.direction, item.stage, item.q, item.a, ...(item.tags || [])].join(' ').toLowerCase();
          return hay.includes(q);
        })
      : [];
    const me = actorId();

    const postCards = userPosts.map(p => {
      const liked = (p.likes || []).includes(me);
      const fav = (p.favorites || []).includes(me);
      const compLabel = compTitle(p.linkedCompetitionId);
      const authorEl = p.authorRole === 'mentor' && T.role === 'student'
        ? `<button type="button" class="tl-post-author-btn" onclick="go('#/providerDetail/${encodeURIComponent(p.authorId)}')">${E(p.authorName)} ›</button>${mentorVerifiedBadge(p.authorId)}`
        : `<span>${E(p.authorName)}${p.anonymous ? '（匿名发布）' : ''}</span>`;
      return `<article class="tl-post-card" data-post-id="${E(p.id)}">
        <div class="tl-post-meta">
          <div class="tl-post-author"><span class="tl-badge-line ${p.category === '竞赛经验' ? 'is-comp' : ''}">${E(p.category)}</span>${authorEl}</div>
          <small style="color:var(--ink-3)">${E((p.createdAt || '').slice(0, 10))}</small>
        </div>
        <h3 class="tl-post-title" style="cursor:pointer" onclick="go('#/communityPost/${E(p.id)}')">${E(p.title)}</h3>
        <p class="tl-post-excerpt">${E(p.body.length > 140 ? p.body.slice(0, 140) + '…' : p.body)}</p>
        ${p.image ? `<img class="tl-post-img" src="${E(p.image)}" alt="帖子配图" loading="lazy" />` : ''}
        <div class="tl-provider-tags">
          ${compLabel ? `<button type="button" class="tl-comp-chip-btn" onclick="go('#/competition/${encodeURIComponent(p.linkedCompetitionId)}')">赛 · ${E(compLabel)} ›</button>` : ''}
          ${p.linkedSchool ? `<span>${E(p.linkedSchool)}${p.linkedMajor ? ' · ' + E(p.linkedMajor) : ''}</span>` : ''}
          ${p.year ? `<span>${E(p.year)}</span>` : ''}
          ${(p.tags || []).map(tag => `<span>#${E(tag)}</span>`).join('')}
        </div>
        <div class="tl-post-actions">
          <button type="button" class="${liked ? 'is-active' : ''}" onclick="tlTogglePostLike('${E(p.id)}')">${liked ? '♥' : '♡'} 赞 ${p.likes?.length || 0}</button>
          <button type="button" class="${fav ? 'is-active' : ''}" onclick="tlTogglePostFav('${E(p.id)}')">${fav ? '★' : '☆'} 收藏 ${p.favorites?.length || 0}</button>
          <button type="button" onclick="go('#/communityPost/${E(p.id)}')">💬 评论 ${p.comments?.length || 0}</button>
          <button type="button" style="margin-left:auto" onclick="go('#/communityPost/${E(p.id)}')">详情 ›</button>
        </div>
      </article>`;
    }).join('');

    const officialCards = officialItems.map(item => {
      const opened = officialOpen === item.id;
      const badge = item.sourceUrl ? '官方指南' : '准备建议';
      return `<article class="tl-post-card" data-official-guide="${E(item.id)}">
        <div class="tl-post-meta">
          <span class="tl-badge-verified">${E(badge)}</span>
          <small style="color:var(--ink-3)">${E(item.direction || item.stage || '官方整理')}</small>
        </div>
        <h3 class="tl-post-title">${E(item.title)}</h3>
        ${opened
          ? `<p class="tl-post-excerpt">${E(item.a || item.q || '')}</p><small style="color:var(--ink-3)">${E(item.source || '')}</small>${item.sourceUrl ? `<a href="${E(item.sourceUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:12px">查看官方来源 ↗</a>` : ''}`
          : `<p class="tl-post-excerpt">${E(item.q || item.a || '')}</p>`}
        <div class="tl-post-actions">
          <button type="button" onclick="tlToggleOfficialGuide('${E(item.id)}')">${opened ? '收起摘要' : '展开官方指南 ›'}</button>
        </div>
      </article>`;
    }).join('');

    const total = userPosts.length + officialItems.length;
    return `<div class="page v9-page v9-experience-page">
      <form class="v9-exp-search" onsubmit="tlCommunitySearch(event)">
        <span aria-hidden="true">⌕</span>
        <input name="q" type="search" maxlength="80" value="${E(feedQuery)}" placeholder="搜索学校、专业、竞赛或经验帖" aria-label="搜索经验社区">
        <button type="submit">搜索</button>
      </form>
      <nav class="v9-exp-filters" aria-label="经验社区分类">
        ${FEED_FILTERS.map(cat => `<button type="button" class="${feedCategory === cat ? 'active' : ''}" aria-pressed="${feedCategory === cat}" onclick="tlCommunityCategory('${E(cat)}')">${E(cat)}</button>`).join('')}
      </nav>
      <div class="tl-community-bar">
        <div class="v9-exp-results" style="margin:0"><b>${q ? '搜索结果' : '经验社区'}</b><span style="margin-left:8px">${total} 条</span></div>
        <button type="button" class="tl-community-compose-btn" onclick="go('#/communityCompose')">＋ 发布帖子</button>
      </div>
      ${total
        ? `<div class="tl-post-list">${postCards}${officialCards}</div>`
        : `<div class="v9-empty"><b>暂时没有找到相关内容</b><p>换个关键词或分类，也可以发布你的第一篇经验或求助帖。</p><button type="button" onclick="tlCommunityReset()">查看全部</button></div>`}
      <p class="v9-footnote">公开帖子与匿名服务需求为独立入口；匿名树洞前台展示「匿名同学」，后台保留安全审核留痕。官方指南仅作参考，具体要求以当年院校或赛事官网为准。</p>
    </div>`;
  }

  PAGES.communityCompose = function () {
    const editId = pathId();
    const existing = editId ? V12.posts({ includeHidden: true }).find(p => p.id === editId && p.authorId === actorId()) : null;
    const preset = (!existing && window.__TL_COMPOSE_PRESET) ? window.__TL_COMPOSE_PRESET : {};
    const curCat = existing?.category || preset.category || (T.role === 'mentor' ? '保研经验' : '保研经验');
    const curComp = existing?.linkedCompetitionId || preset.linkedCompetitionId || '';
    const comps = window.TL_COMPETITIONS?.ITEMS || [];
    const cats = T.role === 'mentor' ? ['保研经验', '竞赛经验', '求助问答'] : V12.COMMUNITY_CATEGORIES;
    return `<div class="page v9-page tl-market-page">
      <h1>${existing ? '编辑帖子' : '发布社区帖子'}</h1>
      <p class="v9-market-lead">分享保研经验、竞赛备赛心得或求助讨论。如需一对一辅导请前往「发布我的需求」，公开帖子不等同于服务需求。</p>
      <form class="tl-demand-form" onsubmit="tlSubmitCommunityPost(event)">
        <input type="hidden" name="postId" value="${E(existing?.id || '')}">
        <div class="tl-demand-field-grid">
          <label class="tl-demand-span-full"><span>帖子标题 *</span><input name="title" required minlength="4" maxlength="80" value="${E(existing?.title || '')}" placeholder="例如：从普通本科到目标院校：我的夏令营与面试复盘"></label>
          <label><span>内容分类</span><select name="category">${cats.map(c => `<option value="${E(c)}" ${curCat === c ? 'selected' : ''}>${E(c)}</option>`).join('')}</select></label>
          <label><span>年份（选填）</span><input name="year" maxlength="10" value="${E(existing?.year || '2026')}" placeholder="例如：2026"></label>
          <label><span>关联院校（选填）</span><input name="linkedSchool" maxlength="60" value="${E(existing?.linkedSchool || '')}" placeholder="例如：东南大学"></label>
          <label><span>关联专业（选填）</span><input name="linkedMajor" maxlength="60" value="${E(existing?.linkedMajor || '')}" placeholder="例如：计算机技术"></label>
          <label class="tl-demand-span-full"><span>关联竞赛赛事（选填，将同步在对应赛事详情页展示）</span>
            <select name="linkedCompetitionId">
              <option value="">不关联特定赛事</option>
              ${comps.map(c => `<option value="${E(c.id)}" ${curComp === c.id ? 'selected' : ''}>${E(c.name)}</option>`).join('')}
            </select>
          </label>
          <label class="tl-demand-span-full"><span>标签（用空格或逗号分隔）</span><input name="tags" maxlength="80" value="${E((existing?.tags || []).join(' '))}" placeholder="例如：夏令营 面试复盘 数学建模"></label>
        </div>
        <label class="tl-demand-textarea-wrap"><span>正文内容 *</span><textarea name="body" rows="6" required minlength="10" maxlength="3000" placeholder="分享真实经历、备赛经验、项目复盘或具体求助问题（10—3000 字）">${E(existing?.body || '')}</textarea></label>
        <div class="v8-field" style="margin:10px 0">
          <span>配图（选填，单张 ≤ 500 KB）</span>
          <input type="file" accept="image/*" aria-label="上传帖子配图" onchange="tlPickPostImage(event)">
          ${composeImageData || existing?.image ? `<img class="tl-post-img" style="margin-top:8px" src="${E(composeImageData || existing?.image)}" alt="已选配图预览">` : ''}
        </div>
        ${T.role === 'student' && !existing ? `<label class="tl-privacy-check"><input type="checkbox" name="anonymous" value="1"><span><b>匿名发布</b><small>前台展示为「匿名同学」，不展示真实姓名；平台后台仍保留安全审核与举报核查留痕。</small></span></label>` : ''}
        <button type="submit" class="v9-primary tl-market-wide">${existing ? '保存修改' : '发布到经验社区'}</button>
      </form>
    </div>`;
  };

  PAGES.communityPost = function () {
    const pid = pathId();
    const post = V12.posts({ includeHidden: true }).find(p => p.id === pid);
    if (!post || post.status !== 'published') {
      return `<div class="page v9-page"><div class="v9-empty"><b>${post ? '该帖子已被平台审核下架' : '帖子不存在或已删除'}</b><p>${E(post?.moderationNote || '可以返回经验社区查看其他内容。')}</p><button type="button" class="v9-primary" onclick="go('#/${T.role === 'mentor' ? 'workbench' : 'school/experience'}')">返回</button></div></div>`;
    }
    const me = actorId();
    const isOwner = post.authorId === me;
    const liked = (post.likes || []).includes(me);
    const fav = (post.favorites || []).includes(me);
    const compLabel = compTitle(post.linkedCompetitionId);
    const authorBlock = post.authorRole === 'mentor' && T.role === 'student'
      ? `<button type="button" class="tl-post-author-btn" onclick="go('#/providerDetail/${encodeURIComponent(post.authorId)}')">${E(post.authorName)} · 查看主页 ›</button>${mentorVerifiedBadge(post.authorId)}`
      : `<b>${E(post.authorName)}</b>${post.anonymous ? '<span class="tl-badge-self">匿名发布</span>' : ''}`;
    return `<div class="page v9-page tl-market-page">
      <article class="tl-post-card" data-post-detail="${E(post.id)}">
        <div class="tl-post-meta">
          <span class="tl-badge-line ${post.category === '竞赛经验' ? 'is-comp' : ''}">${E(post.category)}</span>
          <small style="color:var(--ink-3)">${E(new Date(post.createdAt).toLocaleString('zh-CN', { hour12: false }))}</small>
        </div>
        <h1 style="margin:2px 0;font-size:19px;line-height:1.4">${E(post.title)}</h1>
        <div class="tl-post-author">${authorBlock}</div>
        ${post.anonymousScopeNote ? `<small style="color:var(--ink-3)">${E(post.anonymousScopeNote)}</small>` : ''}
        <p class="tl-post-excerpt" style="color:var(--ink)">${E(post.body)}</p>
        ${post.image ? `<img class="tl-post-img" src="${E(post.image)}" alt="帖子配图" />` : ''}
        <div class="tl-provider-tags">
          ${compLabel ? `<button type="button" class="tl-comp-chip-btn" onclick="go('#/competition/${encodeURIComponent(post.linkedCompetitionId)}')">关联赛事：${E(compLabel)} ›</button>` : ''}
          ${post.linkedSchool ? `<span>${E(post.linkedSchool)}${post.linkedMajor ? ' · ' + E(post.linkedMajor) : ''}</span>` : ''}
          ${(post.tags || []).map(tag => `<span>#${E(tag)}</span>`).join('')}
        </div>
        <div class="tl-post-actions">
          <button type="button" class="${liked ? 'is-active' : ''}" onclick="tlTogglePostLike('${E(post.id)}')">${liked ? '♥ 已赞' : '♡ 点赞'} ${post.likes?.length || 0}</button>
          <button type="button" class="${fav ? 'is-active' : ''}" onclick="tlTogglePostFav('${E(post.id)}')">${fav ? '★ 已收藏' : '☆ 收藏'} ${post.favorites?.length || 0}</button>
          <button type="button" onclick="tlReportCommunityPost('${E(post.id)}')">举报</button>
          ${isOwner ? `<button type="button" onclick="go('#/communityCompose/${E(post.id)}')">编辑</button><button type="button" style="color:#b91c1c" onclick="tlDeleteCommunityPost('${E(post.id)}')">删除</button>` : ''}
        </div>
      </article>
      <section class="tl-post-card" style="margin-top:12px">
        <h2 style="margin:0;font-size:15px">全部评论（${post.comments?.length || 0}）</h2>
        <form class="tl-ms-delivery-form" onsubmit="tlSubmitPostComment(event,'${E(post.id)}')">
          <textarea name="comment" rows="2" maxlength="500" required placeholder="友善交流你的看法或追问（2—500 字）"></textarea>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            ${T.role === 'student' ? '<label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--ink-2)"><input type="checkbox" name="anonymous" value="1"> 匿名评论</label>' : '<span></span>'}
            <button type="submit" class="v9-primary" style="padding:8px 16px;border-radius:10px">发送评论</button>
          </div>
        </form>
        <div class="tl-comment-box">
          ${(post.comments || []).length
            ? post.comments.map(c => `<div class="tl-comment-item"><b>${E(c.authorName)}${c.authorRole === 'mentor' ? ' · 辅导者' : ''}</b><small style="margin-left:6px;color:var(--ink-3)">${E((c.createdAt || '').slice(0, 10))}</small><p>${E(c.text)}</p></div>`).join('')
            : '<p class="v9-market-footnote" style="margin:0">还没有评论，快来发表第一条交流回复。</p>'}
        </div>
      </section>
    </div>`;
  };

  window.TongluCommunity = { renderFeed: renderCommunityFeed };
  window.tlCommunitySearch = function (event) { event.preventDefault(); feedQuery = String(event.target.elements.q.value || '').trim().slice(0, 80); render(); };
  window.tlCommunityCategory = function (cat) { if (!FEED_FILTERS.includes(cat)) return; feedCategory = cat; render(); };
  window.tlCommunityReset = function () { feedQuery = ''; feedCategory = '全部'; render(); };
  window.tlToggleOfficialGuide = function (id) { officialOpen = officialOpen === id ? '' : id; render(); };
  window.tlPickPostImage = function (event) {
    const f = event.target.files?.[0];
    if (!f) return;
    if (f.size > 500 * 1024) { toast('配图大小请控制在 500 KB 以内'); event.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => { composeImageData = typeof reader.result === 'string' ? reader.result : ''; render(); };
    reader.readAsDataURL(f);
  };
  window.tlSubmitCommunityPost = function (event) {
    event.preventDefault();
    try {
      const fd = new FormData(event.target);
      const postId = String(fd.get('postId') || '').trim();
      const payload = {
        title: String(fd.get('title') || ''),
        body: String(fd.get('body') || ''),
        category: String(fd.get('category') || '保研经验'),
        year: String(fd.get('year') || ''),
        linkedSchool: String(fd.get('linkedSchool') || ''),
        linkedMajor: String(fd.get('linkedMajor') || ''),
        linkedCompetitionId: String(fd.get('linkedCompetitionId') || ''),
        tags: String(fd.get('tags') || ''),
        anonymous: !!fd.get('anonymous'),
        image: composeImageData,
        authorRole: T.role === 'mentor' ? 'mentor' : 'student',
        authorId: actorId(),
        authorName: actorName()
      };
      const saved = postId ? V12.updatePost(postId, payload, actorId()) : V12.createPost(payload);
      composeImageData = '';
      window.__TL_COMPOSE_PRESET = null;
      toast(postId ? '帖子已更新' : '帖子已发布到经验社区');
      go('#/communityPost/' + encodeURIComponent(saved.id));
    } catch (error) { toast(error.message); }
  };
  window.tlTogglePostLike = function (id) { try { V12.togglePostLike(id, actorId()); render(); } catch (e) { toast(e.message); } };
  window.tlTogglePostFav = function (id) { try { const on = V12.togglePostFavorite(id, actorId()); render(); toast(on ? '已收藏帖子' : '已取消收藏'); } catch (e) { toast(e.message); } };
  window.tlSubmitPostComment = function (event, id) {
    event.preventDefault();
    try {
      const fd = new FormData(event.target);
      V12.addPostComment(id, {
        text: String(fd.get('comment') || ''),
        anonymous: !!fd.get('anonymous'),
        authorRole: T.role === 'mentor' ? 'mentor' : 'student',
        authorId: actorId(),
        authorName: actorName()
      });
      toast('评论已发布');
      render();
    } catch (e) { toast(e.message); }
  };
  window.tlReportCommunityPost = function (id) {
    const reason = window.prompt('请填写举报原因（例如：广告引流、不实承诺、人身攻击等）：', '内容疑似违规广告或引导站外交易');
    if (reason === null) return;
    try {
      V12.reportPost(id, { reporterId: actorId(), reporterRole: T.role, reason });
      toast('已提交至平台内容安全审核队列');
    } catch (e) { toast(e.message); }
  };
  window.tlDeleteCommunityPost = function (id) {
    if (!window.confirm('确定删除这篇帖子吗？删除后无法恢复。')) return;
    try {
      V12.deletePost(id, actorId());
      toast('帖子已删除');
      go(T.role === 'mentor' ? '#/workbench' : '#/school/experience');
    } catch (e) { toast(e.message); }
  };

  /* ==================== 3. 权益与邀请中心（#/rights，全配置化，T09） ==================== */
  PAGES.rights = function () {
    const cfg = V12.getRightsConfig();
    const sum = V12.getQuotaSummary();
    const ledger = V12.getRightsLedger();
    const templates = (cfg.couponTemplates || []).filter(t => t.active !== false);
    return `<div class="page v9-page tl-market-page" data-rights-page>
      <h1>权益与邀请</h1>
      <p class="v9-market-lead">查看当前配置的 AI 问答/深度定位额度、邀请码、优惠券与历史流水（规则版本 v${cfg.version}）。</p>
      <div class="tl-rights-quota-grid">
        <article class="tl-rights-card">
          <small>${E(sum.chat.label)}</small>
          <strong data-quota-chat-remaining>${sum.chat.remaining} / ${sum.chat.limit}</strong>
          <small>今日已用 ${sum.chat.used} 次 · 查看历史记录不重复扣减</small>
        </article>
        <article class="tl-rights-card">
          <small>${E(sum.position.label)}</small>
          <strong data-quota-pos-remaining>${sum.position.remaining} / ${sum.position.limit}</strong>
          <small>已用 ${sum.position.used} 次 · ${sum.position.refundOnFail ? '定位失败自动返还预占额度' : '按后台规则核销'}</small>
        </article>
      </div>

      <section class="v9-provider">
        <h2>邀请码与客带客奖励</h2>
        <div class="tl-provider-kv"><span>我的专属邀请码</span><b data-my-invite-code>${E(sum.inviteCode)}</b></div>
        <p style="margin:6px 0 10px;font-size:12px;color:var(--ink-2)">当前后台规则：好友填写邀请码可获得 <b>${cfg.inviteReward.inviteeAiBonus} 次</b>深度定位额度及 <b>¥${cfg.inviteReward.couponAmount}</b> 优惠券（满 ¥${cfg.inviteReward.couponThreshold} 可用，有效期 ${cfg.inviteReward.validDays} 天）。</p>
        <div class="v9-provider-actions" style="margin-bottom:10px">
          <button type="button" onclick="tlCopyInviteCode('${E(sum.inviteCode)}')">复制我的邀请码</button>
        </div>
        ${sum.redeemedByCode
          ? `<p class="v9-market-footnote" style="margin:0;color:#16794c">✓ 你已使用邀请码 <b>${E(sum.redeemedByCode)}</b> 领取奖励。</p>`
          : `<form class="v9-search" style="margin:0" onsubmit="tlRedeemInvite(event)"><input name="code" maxlength="24" placeholder="输入好友邀请码（例如 TLFRIEND88）" aria-label="输入邀请码" required><button type="submit">兑换奖励</button></form>`}
        <p class="v9-market-footnote">平台不强制要求转发朋友圈作为默认获取方式；具体活动额度、优惠与有效期由后台统一配置。</p>
      </section>

      <section class="v9-provider">
        <h2>优惠券中心（我的优惠券 ${sum.coupons.length} 张）</h2>
        ${templates.length ? `<div style="margin-bottom:10px">${templates.map(t => `<div class="tl-coupon-row"><div><b>${E(t.title)} · ¥${t.amount}</b><small style="display:block;color:var(--ink-2)">满 ¥${t.threshold} 可用 · ${t.scope === 'competition' ? '限竞赛辅导' : t.scope === 'postgrad' ? '限保研辅导' : '全业务通用'}</small></div><button type="button" class="v9-primary" style="padding:7px 12px;border-radius:10px;font-size:12px" onclick="tlClaimCoupon('${E(t.id)}')">领取</button></div>`).join('')}</div>` : ''}
        ${sum.coupons.length
          ? sum.coupons.map(c => `<div class="tl-coupon-row ${c.status !== 'available' ? 'is-used' : ''}"><div><b>${E(c.title)} · ¥${c.amount}</b><small style="display:block;color:var(--ink-2)">满 ¥${c.threshold} 可用 · 来源：${E(c.source)} · ${c.status === 'used' ? '已核销' : '可使用（下单页自动匹配）'}</small></div><span class="${c.status === 'available' ? 'tl-badge-verified' : 'tl-badge-self'}">${c.status === 'available' ? '可用' : '已使用'}</span></div>`).join('')
          : '<p class="v9-market-footnote" style="margin:0">暂无已领取优惠券，可点击上方活动券领取或填写邀请码获得。</p>'}
      </section>

      <section class="v9-provider">
        <h2>权益流水记录（可追溯 · ${ledger.length} 条）</h2>
        ${ledger.length
          ? ledger.slice(0, 15).map(row => `<div class="tl-review-item"><div class="tl-review-head"><b>${E(row.label)}</b><span>${row.delta > 0 ? '+' + row.delta : row.delta < 0 ? String(row.delta) : '配置'}</span></div><p style="font-size:12px;color:var(--ink-2)">${E(row.note || '')}</p><small style="color:var(--ink-3)">${E(new Date(row.at).toLocaleString('zh-CN', { hour12: false }))}${row.configVersion ? ' · 规则 v' + row.configVersion : ''}</small></div>`).join('')
          : '<p class="v9-market-footnote" style="margin:0">暂无额度或奖励变动记录。</p>'}
      </section>
    </div>`;
  };

  window.tlCopyInviteCode = function (code) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).then(() => toast('邀请码已复制：' + code)).catch(() => toast('你的邀请码：' + code));
    } else {
      toast('你的邀请码：' + code);
    }
  };
  window.tlRedeemInvite = function (event) {
    event.preventDefault();
    try {
      const code = event.target.elements.code.value;
      const res = V12.redeemInviteCode(code);
      toast(`兑换成功：获赠 ${res.bonusPosition} 次深度定位额度及 ¥${res.coupon.amount} 优惠券`);
      render();
    } catch (e) { toast(e.message); }
  };
  window.tlClaimCoupon = function (tplId) {
    try {
      const c = V12.claimCoupon(tplId);
      toast(`已领取「${c.title}」（¥${c.amount}）`);
      render();
    } catch (e) { toast(e.message); }
  };

  NAV.communityCompose = { title: '发布帖子' };
  NAV.communityPost = { title: '帖子详情' };
  NAV.rights = { title: '权益与邀请' };

  const prevActionbar = actionbar;
  actionbar = function (name) {
    if (['communityCompose', 'communityPost', 'rights', 'competition'].includes(name)) return '';
    return prevActionbar(name);
  };

  const prevRender = render;
  render = function () {
    prevRender();
    maybeAutoShowTour();
  };
  window.addEventListener('hashchange', maybeAutoShowTour);
})();
