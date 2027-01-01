/* 同路集市 UI 2.0 + V1.2 融合版：
 * - 顶部三栏切换：保研辅导（专项服务商品） / 竞赛辅导（84项参考竞赛目录+专项服务） / 同路前辈（横向人选卡片）
 * - 紫金视觉与营销价格预留（getQuote/getCampaign 严格校验、不虚构优惠与比价）+ 公开素材安全加载与降级
 * - 真实活跃状态（仅认证可信交互）、列表滚动与焦点恢复、四栏服务详情与同路前辈主页
 * - 完整保留 V1.2 绿色已核验/辅导者自述、四层信任、本人获奖与指导案例分栏、统一 1–4 阶段结算与真实评价
 */
(function () {
  'use strict';
  const store = window.TongluMarket, E = value => escapeTL(String(value ?? ''));
  const filter = { mode: 'goods', category: 'all', discipline: '全部', compCategory: '全部', compMajor: '全部', compScope: 'all', q: '' };
  const checkoutState = { channel: 'wechat', note: '', busy: false, couponId: '', milestonePreset: 0, submitToken: '' };
  const providerCats = store.categories.filter(c => c.kind === 'provider' || c.kind === 'competition');
  let peerView = 'saved';
  let lastTrackedProfile = '', lastTrackedSku = '';
  let reviewDraft = { rating: 5, content: '' };

  window.tlPublicationTabs = active => `<nav class="tl-publication-tabs" aria-label="发布内容"><button class="${active === 'market' ? 'active' : ''}" aria-current="${active === 'market' ? 'page' : 'false'}" onclick="go('#/mentorMarket')">我的服务</button><button class="${active === 'demands' ? 'active' : ''}" aria-current="${active === 'demands' ? 'page' : 'false'}" onclick="go('#/mentorDemands')">学生需求</button></nav>`;
  const pathId = () => decodeURIComponent(location.hash.split('/')[2] || '');
  const money = value => '¥' + Number(value || 0).toFixed(2).replace(/\.00$/, '');
  const empty = (text, action = '', handler = '') => `<div class="v9-empty"><b>${E(text)}</b>${action ? `<p><button type="button" onclick="${handler}">${E(action)}</button></p>` : ''}</div>`;
  const page = (title, desc, body) => `<div class="page v9-page tl-market-page"><h1>${E(title)}</h1>${desc ? `<p class="v9-market-lead">${E(desc)}</p>` : ''}${body}</div>`;
  const studentPage = (title, body) => `<div class="page v9-page tl-market-page tl-market-ui2"><h1>${E(title)}</h1>${body}</div>`;

  function buttons(key, values, label) {
    const aria = label || (key === 'category' ? '服务分类' : key === 'discipline' ? '学科分类' : '筛选');
    return `<div class="v9-multiselect" role="group" aria-label="${E(aria)}">${values.map(v => `<button type="button" aria-pressed="${filter[key] === v.id}" class="${filter[key] === v.id ? 'active' : ''}" onclick="tlMarketFilter('${key}','${E(v.id)}')">${E(v.label)}</button>`).join('')}</div>`;
  }

  function mentorVerification(providerId) {
    try {
      const rows = JSON.parse(localStorage.getItem(store.KEYS.accounts) || '[]');
      const profile = Array.isArray(rows) ? rows.find(x => x && x.mentorId === providerId)?.profile : null;
      if (!profile) return null;
      return typeof store.normalizeVerifications === 'function' ? store.normalizeVerifications(profile) : (profile.verification || null);
    } catch (_) { return null; }
  }

  function verifiedTag(providerId, mode = 'summary') {
    const v = mentorVerification(providerId);
    if (!v) return '<span class="tl-badge-self">辅导者自述</span>';
    if (mode === 'postgrad') {
      if (v.postgrad?.status === 'verified') return '<span class="tl-verified-pill tl-badge-verified" title="平台已核验学历/升学材料">✓ 平台已核验</span>';
      if (v.identity?.status === 'verified') return '<span class="tl-verified-pill tl-badge-verified">✓ 身份已核验</span>';
      return '<span class="tl-badge-self">辅导者自述</span>';
    }
    if (mode === 'competition') {
      const tags = [];
      if (v.competitionAward?.status === 'verified') tags.push('<span class="tl-verified-pill tl-badge-verified">✓ 个人获奖已核验</span>');
      if (v.mentoringCases?.status === 'verified') tags.push('<span class="tl-verified-pill tl-badge-verified">✓ 指导案例已核验</span>');
      if (!tags.length && v.identity?.status === 'verified') tags.push('<span class="tl-verified-pill tl-badge-verified">✓ 身份已核验</span>');
      return tags.length ? tags.join(' ') : '<span class="tl-badge-self">辅导者自述</span>';
    }
    if (v.postgrad?.status === 'verified' || v.identity?.status === 'verified' || v.competitionAward?.status === 'verified' || v.status === 'verified') {
      const label = v.postgrad?.status === 'verified' ? '✓ 平台已核验' : v.competitionAward?.status === 'verified' ? '✓ 获奖已核验' : '✓ 平台已核验';
      return `<span class="tl-verified-pill tl-badge-verified" title="仅代表对应核验项已核验，不承诺录取或获奖结果">${label}</span>`;
    }
    return '<span class="tl-badge-self">辅导者自述</span>';
  }

  function compName(id) {
    return window.TL_COMPETITIONS?.byId(id)?.shortName || window.TL_COMPETITIONS?.byId(id)?.name || id;
  }

  /* ==================== 公开素材与本地压缩图片安全加载与降级 ==================== */
  const mediaBase = 'assets/market/';
  function safeMedia(value) {
    if (typeof value !== 'string' || value.length > 350000) return '';
    if (/^assets\/(?:market|avatars)\/[a-zA-Z0-9_-]+\.(?:png|webp|jpg|jpeg)$/.test(value)) return value;
    if (/^https:\/\/[a-zA-Z0-9.-]+(?::443)?\/[^\s"'<>\\]+$/.test(value)) return value;
    if (/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) return value;
    return '';
  }
  function publicMedia(kind, id) {
    try { return safeMedia(window.TongluAdapters?.marketMedia?.[kind]?.(id)); } catch (_) { return ''; }
  }
  function portrait(p, large = false) {
    const src = safeMedia(p?.avatarUrl) || publicMedia('avatarUrl', p?.id);
    const pixelCls = src && src.includes('assets/avatars/pixel-') ? ' class="tl-pixel-img"' : '';
    return `<span class="tl-provider-avatar ${large ? 'tl-ui2-portrait-large' : ''}" role="button" tabindex="0" data-profile="${E(p?.id)}"><span>${E((p?.name || '服').slice(0, 1))}</span>${src ? `<img${pixelCls} src="${E(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-market-media>` : ''}</span>`;
  }
  const icons = {
    resume: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    interview: '<rect x="3" y="4" width="18" height="13" rx="3"/><path d="m8 17-3 4v-4m3-7h8"/>',
    guidance: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    research_ext: '<path d="M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 13v5m-5 3h10"/>',
    competition_coaching: '<path d="M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 13v5m-5 3h10"/>',
    goods: '<path d="m2 9 10-5 10 5-10 5L2 9Zm5 3v5q5 4 10 0v-5"/>'
  };
  const icon = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key] || icons.guidance}</svg>`;
  const defaultCoverCategories = new Set(['resume', 'interview', 'guidance', 'research_ext', 'competition_coaching']);
  function productCover(item) {
    const src = safeMedia(item.coverImage) || publicMedia('coverUrl', item.id) || (defaultCoverCategories.has(item.category) ? mediaBase + item.category + '.webp?v=20261222-07' : '');
    return `<div class="tl-ui2-cover"><div class="tl-ui2-cover-fallback">${icon(item.category)}</div>${src ? `<img src="${E(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-market-media>` : ''}<small>${E(item.categoryLabel)}</small></div>`;
  }
  document.addEventListener('error', event => {
    if (event.target?.matches?.('img[data-market-media]')) event.target.hidden = true;
  }, true);

  /* ==================== 服务者真实活跃状态（仅认证可信交互写入） ==================== */
  const presenceKey = 'tonglu-market-presence-v1';
  const presenceLabel = (value, now = Date.now()) => {
    const t = typeof value === 'number' ? value : typeof value === 'string' && value ? Date.parse(value) : NaN;
    if (!Number.isFinite(t) || t <= 0 || t > now) return '';
    if (now - t <= 600000) return '10分钟内活跃';
    if (new Date(t).toDateString() === new Date(now).toDateString()) return '今日活跃';
    return '近期未活跃';
  };
  function localPresence(id) {
    try { return JSON.parse(localStorage.getItem(presenceKey) || '{}')[id]; } catch (_) { return undefined; }
  }
  function recordPresence(event) {
    try {
      if (!event.isTrusted || window.__TL?.role !== 'mentor') return;
      const a = store.auth(); if (!a || !store.profile().registered) return;
      const previous = localPresence(a.mentorId), now = Date.now();
      if (typeof previous === 'number' && now - previous < 60000) return;
      const rows = JSON.parse(localStorage.getItem(presenceKey) || '{}');
      localStorage.setItem(presenceKey, JSON.stringify({ ...rows, [a.mentorId]: now }));
    } catch (_) {}
  }
  function activeTag(id) {
    let t;
    try { t = window.TongluAdapters?.presence?.lastActiveAt?.(id); } catch (_) {}
    if (t == null) t = localPresence(id);
    const label = presenceLabel(t);
    return `<small class="tl-active-status ${label && label !== '近期未活跃' ? 'is-recent' : ''}">${label ? E(label) : '活跃状态暂未更新'}</small>`;
  }
  document.addEventListener('click', recordPresence);
  document.addEventListener('keydown', recordPresence);

  /* ==================== 列表滚动与焦点恢复 ==================== */
  let marketReturn = null;
  window.tlMarketOpen = route => {
    if (location.hash === '#/providers') {
      const app = document.getElementById?.('app');
      marketReturn = { scroll: app?.scrollTop || 0, route };
    }
    go(route);
  };
  function restoreMarketScroll() {
    if (window.__TL?.role !== 'student') { marketReturn = null; return; }
    if (!marketReturn || location.hash !== '#/providers') return;
    const saved = marketReturn; marketReturn = null;
    const restore = () => {
      const app = document.getElementById?.('app'); if (!app) return;
      app.scrollTop = saved.scroll;
      const btns = app.querySelectorAll?.('button[onclick]') || [];
      for (const button of btns) {
        if (button.getAttribute('onclick') === `tlMarketOpen('${saved.route}')`) {
          button.focus({ preventScroll: true });
          break;
        }
      }
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(restore);
  }
  window.addEventListener('hashchange', restoreMarketScroll);

  const detailSelection = new Map();
  function syncFavFabVisibility() {
    const app = document.getElementById?.('app');
    const fab = app?.querySelector?.('.tl-fav-fab');
    if (!fab || !app) return;
    fab.classList.toggle('is-revealed', app.scrollTop >= 72);
  }
  document.getElementById?.('app')?.addEventListener?.('scroll', syncFavFabVisibility, { passive: true });
  window.addEventListener('hashchange', () => { detailSelection.clear(); document.getElementById?.('tl-fav-drawer-modal')?.remove?.(); document.getElementById?.('tl-trade-guide-modal')?.remove?.(); if (typeof setTimeout === 'function') setTimeout(syncFavFabVisibility, 40); });
  function detailTabs(sections) {
    const selected = detailSelection.get(location.hash) || 0;
    return `<div class="tl-ui2-detailtabs"><div class="tl-ui2-tabrow" role="group" aria-label="详情栏目">${sections.map(([name], i) => `<button type="button" data-detail-tab="${i}" aria-pressed="${i === selected}" class="${i === selected ? 'active' : ''}" onclick="tlDetailTab(this,${i})">${E(name)}</button>`).join('')}</div>${sections.map(([name, body], i) => `<section class="v9-provider tl-ui2-panel" data-detail-panel="${i}" aria-label="${E(name)}" ${i !== selected ? 'hidden' : ''}>${body}</section>`).join('')}</div>`;
  }
  window.tlDetailTab = (button, index) => {
    detailSelection.set(location.hash, index);
    const group = button.closest('.tl-ui2-detailtabs');
    group.querySelectorAll('[data-detail-tab]').forEach((b, i) => { b.classList.toggle('active', i === index); b.setAttribute('aria-pressed', String(i === index)); });
    group.querySelectorAll('[data-detail-panel]').forEach((p, i) => { p.hidden = i !== index; });
  };

  /* ==================== 营销价格与比价校验（严格预留契约，默认不展示） ==================== */
  function marketingView(item, now = Date.now()) {
    const basePrice = item.price;
    let quote;
    try { quote = window.TongluAdapters?.marketPromotion?.getQuote?.(item.id); } catch (_) { return {}; }
    if (!quote || !['live', 'preview'].includes(quote.mode) || quote.skuId !== item.id || !Number.isFinite(basePrice) || basePrice < 0) return {};
    const date = v => typeof v === 'string' && v ? Date.parse(v) : NaN;
    const cents = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;
    const promotion = quote.promotion, comparison = quote.marketComparison;
    const validCoupon = promotion?.enabled === true && typeof promotion.couponId === 'string' && !!promotion.couponId.trim() && cents(promotion.couponPrice) && promotion.couponPrice < basePrice && date(promotion.expiresAt) > now;
    // 仅 preview 模式允许展示演示券后价；正式价不变。
    const preview = quote.mode === 'preview';
    const coupon = preview && validCoupon ? promotion.couponPrice : null;
    const comparisonTime = date(comparison?.updatedAt);
    const validComparison = comparison?.verified === true
      && comparison?.category === item.category
      && comparison?.discipline === item.discipline
      && comparison?.serviceMode === item.serviceMode
      && comparison?.deliveryCycle === item.deliveryCycle
      && comparison?.unit === 'per_service'
      && cents(comparison.averagePrice) && comparison.averagePrice > 0
      && Number.isInteger(comparison.sampleCount) && comparison.sampleCount >= 10
      && Number.isFinite(comparisonTime) && comparisonTime <= now && now - comparisonTime <= 7 * 86400000
      && typeof comparison.comparisonScope === 'string' && !!comparison.comparisonScope.trim();
    const comparePrice = coupon === null ? basePrice : coupon;
    const percentage = validComparison ? Math.floor((comparison.averagePrice - comparePrice) / comparison.averagePrice * 100) : 0;
    return { preview, coupon, comparison: percentage > 0 ? { percentage, scope: comparison.comparisonScope, count: comparison.sampleCount, updatedAt: comparison.updatedAt } : null };
  }
  function cardMarketing(item) {
    const m = marketingView(item);
    if (m.preview && m.coupon !== null) return `<small class="tl-ui2-comparison">演示优惠 ¥${(item.price - m.coupon).toFixed(2).replace(/\.00$/, '')} · 不结算</small>`;
    if (!m.preview && m.comparison) return `<small class="tl-ui2-comparison">低于同行均价${m.comparison.percentage}%</small>`;
    return '';
  }
  function marketingPrice(item) {
    const m = marketingView(item);
    const c = m.comparison;
    const label = c ? `<span class="tl-ui2-comparison">低于同行均价${c.percentage}%</span>` : '';
    const explanation = c ? `<details class="tl-ui2-comparison-info"><summary>比价说明</summary><p>${E(c.scope)} · ${E(String(c.count))}项样本 · ${E(c.updatedAt.slice(0, 10))}更新。按${m.coupon !== null ? '演示券后价' : '当前服务价'}比较。</p></details>` : '';
    return `<div class="tl-ui2-marketing-price"><div class="tl-ui2-price tl-ui2-price-main"><div class="tl-ui2-price-group"><strong>${money(item.price)}</strong>${m.coupon === null && !m.preview ? label : ''}</div><small>${!store.providerAccepting(item.providerId) ? '暂停接单' : item.capacityLeft > 0 ? '剩余 ' + item.capacityLeft + ' 个名额' : '名额已满'}</small></div>
      ${m.preview && (m.coupon !== null || c) ? `<div class="tl-ui2-promotion-preview"><small>营销展示示例 · 不参与结算</small><div class="tl-ui2-price-group">${m.coupon !== null ? `<span class="tl-ui2-coupon-label">券后价</span><strong>${money(m.coupon)}</strong>` : ''}${label}</div><small>实际购买金额仍为 ${money(item.price)}</small></div>` : ''}${explanation}</div>`;
  }

  /* ==================== 公共卡片与辅助函数 ==================== */
  const profileFor = id => store.providers({ includeIds: [id], includeAll: true }).find(p => p.id === id);
  const shortCredentials = p => (p?.showSchoolPublicly === false ? '' : [p?.school, p?.major, p?.destination].filter(Boolean).join(' · ')) || p?.brief || '';
  const credentials = p => [shortCredentials(p), p?.teachingYears ? '辅导 ' + p.teachingYears : ''].filter(Boolean).join(' · ') || p?.brief || '';
  const slots = item => !store.providerAccepting(item.providerId) ? '暂停接单' : item.capacityLeft > 0 ? `剩余 <em>${item.capacityLeft}</em> 个名额` : '名额已满';
  const kv = (label, value) => value ? `<div class="tl-provider-kv"><span>${E(label)}</span><b>${E(value)}</b></div>` : '';
  const studentCategories = mode => mode === 'competition'
    ? store.competitionCategoryIds
    : mode === 'providers'
      ? store.providerCategoryIds
      : store.goodsCategoryIds;

  // 服务者端管理卡片（保持与管理端隔离）
  function card(item) {
    const lineTag = item.businessLine === 'competition'
      ? '<span class="tl-badge-line is-comp">竞赛辅导</span>'
      : `<span class="tl-badge-line">${E(TL13.entry(item))}</span>`;
    const msCount = Array.isArray(item.milestonesTemplate) && item.milestonesTemplate.length > 1 ? ` · 支持 ${item.milestonesTemplate.length} 阶段结算` : '';
    const compTags = Array.isArray(item.competitionIds) && item.competitionIds.length
      ? `<div class="tl-provider-tags">${item.competitionIds.map(cid => `<span>${E(compName(cid))}</span>`).join('')}</div>` : '';
    return `<article class="v9-provider tl-sku-card" data-sku-id="${E(item.id)}">
      <div class="tl-sku-meta"><span>${E(item.categoryLabel)}</span><small>${E(item.discipline)}${msCount}${item.featured ? ' · 平台精选' : ''}</small></div>
      <h2>${E(item.title)}</h2><p>${E(item.subtitle)}</p>
      ${compTags}
      <div class="tl-sku-delivery">${lineTag} ${E(item.deliveryCycle)} · ${E(item.serviceMode)}</div>
      <div class="tl-sku-provider">${E(item.providerName)} · ${E(item.providerType)} ${verifiedTag(item.providerId)}</div>
      ${TL13.follow(item.providerId)}

      <div class="tl-sku-footer"><b>${money(item.price)}</b><small>${!store.providerAccepting(item.providerId) ? '暂停接单' : item.capacityLeft > 0 ? '剩余 ' + item.capacityLeft + ' 个名额' : '暂满'}</small></div>

    </article>`;
  }

  // 学生端 UI 2.0 紧凑服务商品卡（含竞争力词条、真实已服务人次与回复/交付时长）
  function studentCard(item) {
    const p = profileFor(item.providerId);
    const msBadge = Array.isArray(item.milestonesTemplate) && item.milestonesTemplate.length > 1 ? `<small>${item.milestonesTemplate.length}阶段结算</small>` : '';
    const servedCount = Number(item.salesCount) || 0;
    const statParts = [
      servedCount > 0 ? `已服务 ${servedCount} 人次` : '新上架服务',
      p?.avgReplyTime ? `平均 ${p.avgReplyTime}` : '',
      item.deliveryCycle || ''
    ].filter(Boolean);
    const sellerLine = p?.competitiveness || credentials(p) || item.providerBrief;
    return `<article class="v9-provider tl-ui2-goods tl-ui2-list-card tl-sku-card" data-sku-id="${E(item.id)}">
      <div class="tl-ui2-product">${productCover(item)}
        <div>
          <div class="tl-ui2-labels">${item.featured ? '<small class="tl-ui2-featured">平台精选</small>' : ''}${verifiedTag(item.providerId, item.businessLine || 'postgrad')}<small>${E(item.discipline)}</small>${msBadge}</div>
          <h2>${E(item.title)}</h2>
          <p>${E(item.subtitle)}</p>
        </div>
      </div>
      <div class="tl-ui2-service-stats">${statParts.map(t => `<span>${E(t)}</span>`).join('')}</div>
      <div class="tl-ui2-seller">
        ${portrait(p || { id: item.providerId, name: item.providerName })}
        <div>
          <div class="tl-ui2-seller-name"><b>${E(item.providerName)}</b> ${activeTag(item.providerId)}</div>
          <small>${E(sellerLine)}</small>
          ${window.TL13?.follow(item.providerId)||''}
        </div>
        <small class="tl-ui2-slots">${slots(item)}</small>
      </div>
      <div class="tl-ui2-card-bottom">
        <div class="tl-ui2-card-price"><strong>${money(item.price)}</strong>${cardMarketing(item)}</div>
        <button type="button" class="v9-primary tl-ui2-detail-button" onclick="tlMarketOpen('#/sku/${E(item.id)}')">查看服务详情 ›</button>
      </div>
    </article>`;
  }

  // 学生端 UI 2.0 同路前辈 / 辅导者卡片（兼容保研与竞赛教练，辅导年限只显示一次，展示自定义竞争力词条）
  function providerCard(p, detail = false, contextLine = 'postgrad') {
    const saved = isMentorSaved(p.id);
    const isComp = contextLine === 'competition' || (p.qualifications?.includes('competition') && !p.qualifications?.includes('postgrad'));
    const desc = isComp
      ? (p.competitionTracks || p.personalAwards || p.specialty || p.bio || '围绕竞赛备赛路线、作品打磨与答辩表达提供专项辅导。')
      : (p.specialty || p.services || p.bio || '围绕真实经历提供保研与科研竞赛规划建议。');
    const lineSkus = isComp ? (p.competitionSkus?.length ? p.competitionSkus : (p.allSkus || p.skus || [])) : (p.postgradSkus?.length ? p.postgradSkus : (p.allSkus || p.skus || []));
    const minP = lineSkus.length ? Math.min(...lineSkus.map(s => s.price)) : p.minPrice;
    const priceNote = minP !== null && minP !== undefined ? `参考 ${money(minP)} 起` : '按需沟通方案';
    const totalServed = (p.allSkus || []).reduce((sum, s) => sum + (Number(s.salesCount) || 0), 0) + (Number(p.completedOrderCount) || 0);
    const metaRight = p.reviewCount > 0
      ? `真实评价 ${p.avgRating} 分 · 已服务 ${totalServed} 人次`
      : (totalServed > 0 ? `已服务 ${totalServed} 人次${p.avgReplyTime ? ' · ' + p.avgReplyTime : ''}` : (lineSkus.length ? `${lineSkus.length} 项服务方案` : '一对一规划沟通'));
    const quals = Array.isArray(p.qualifications) && p.qualifications.length ? p.qualifications : ['postgrad'];
    const compChips = isComp && Array.isArray(p.competitionIds) && p.competitionIds.length
      ? p.competitionIds.slice(0, 3).map(cid => `<span class="is-category">${E(compName(cid))}</span>`).join('')
      : (p.categoryLabels || []).slice(0, 3).map(label => `<span class="is-category">${E(label)}</span>`).join('');
    return `<article class="v9-provider tl-provider-card ${detail ? 'tl-ui2-profile-hero' : ''}" data-provider-id="${E(p.id)}">
      <div class="tl-provider-head">
        ${portrait(p, !detail)}
        <div class="tl-provider-identity">
          <div class="tl-provider-title"><h2>${E(p.name)}</h2>${activeTag(p.id)}${verifiedTag(p.id, isComp ? 'competition' : 'postgrad')}<span class="tl-provider-status ${p.accepting ? 'is-open' : 'is-paused'}">${p.accepting ? '可接单' : '暂停接单'}</span></div>
          <p class="tl-provider-brief">${E(shortCredentials(p))}</p>
          ${window.TL13?.follow(p.id)||''}
          ${p.competitiveness ? `<div class="tl-ui2-competitiveness">${E(p.competitiveness)}</div>` : ''}
          ${p.teachingYears ? `<span class="tl-ui2-experience">辅导 ${E(p.teachingYears)}</span>` : ''}
          ${p.avgReplyTime ? `<span class="tl-ui2-reply-pill">${E(p.avgReplyTime)}</span>` : ''}
          ${detail
            ? `<div class="tl-provider-tags">${quals.map(q => `<span class="tl-badge-line ${q === 'competition' ? 'is-comp' : ''}">${q === 'competition' ? '竞赛辅导' : '保研辅导'}</span>`).join('')}<span>${E(p.discipline)}</span></div>`
            : `<p class="tl-provider-bio"><b>擅长方向：</b>${E(desc)}</p><div class="tl-provider-tags"><span>${E(p.discipline)}</span>${compChips}</div>`}
        </div>
      </div>
      ${detail ? '' : `<div class="tl-provider-meta"><span>${E(priceNote)}</span><small>${E(metaRight)}</small></div>`}
      <div class="v9-provider-actions">
        <button type="button" class="v9-fav-btn ${saved ? 'is-saved' : ''}" aria-pressed="${saved}" onclick="toggleMentorFavorite('${E(p.id)}')">${saved ? '♥ 已收藏' : '♡ 收藏'}</button>
        ${detail
          ? `<button type="button" class="v9-fav-btn" onclick="tlReportProvider('${E(p.id)}')">举报资质/合规</button>`
          : `<button type="button" onclick="tlMarketOpen('#/providerDetail/${encodeURIComponent(p.id)}')">查看主页</button><button type="button" class="v9-primary" ${p.accepting ? '' : 'disabled'} onclick="tlConsultProvider('${E(p.id)}')">${p.accepting ? '发起咨询 ›' : '暂停接单'}</button>`}
      </div>
    </article>`;
  }

  function competitionCard(comp, coachCount) {
    const saved = window.TongluV12?.isCompetitionSaved?.(comp.id);
    return `<article class="v9-provider tl-comp-card" data-competition-id="${E(comp.id)}">
      <div class="tl-comp-head">
        <span class="tl-comp-icon" aria-hidden="true">赛</span>
        <div class="tl-comp-title-wrap">
          <h2>${E(comp.name)}</h2>
          <small>${E(comp.tracks.slice(0, 3).join(' · '))}</small>
        </div>
        <span class="tl-comp-coach-pill ${coachCount ? '' : 'is-empty'}">${coachCount ? '相关教练 ' + coachCount + ' 位' : '暂无入驻教练'}</span>
      </div>
      <p class="tl-comp-summary">${E(comp.summary)}</p>
      <div class="tl-provider-tags">
        ${comp.categories.map(c => `<span class="is-category">${E(c)}</span>`).join('')}
        ${comp.majors.slice(0, 3).map(m => `<span>${E(m)}</span>`).join('')}
      </div>
      <div class="v9-provider-actions">
        <button type="button" class="v9-fav-btn ${saved ? 'is-saved' : ''}" aria-pressed="${!!saved}" onclick="tlToggleCompetitionFavorite('${E(comp.id)}')">${saved ? '♥ 已收藏赛事' : '♡ 收藏赛事'}</button>
        <button type="button" class="v9-primary" onclick="tlMarketOpen('#/competition/${encodeURIComponent(comp.id)}')">查看赛事与教练 ›</button>
      </div>
    </article>`;
  }

  function previewCountdown(expiresAt) {
    const diff = Date.parse(expiresAt) - Date.now();
    if (!Number.isFinite(diff) || diff <= 0) return '';
    const d = Math.floor(diff / 86400000), h = Math.floor((diff % 86400000) / 3600000), m = Math.floor((diff % 3600000) / 60000);
    const pad = n => String(n).padStart(2, '0');
    return `<span class="tl-ui2-countdown"><em>${pad(d)}</em>天<em>${pad(h)}</em>:<em>${pad(m)}</em></span>`;
  }
  function marketBanner(mode) {
    const copy = mode === 'providers'
      ? ['找到适合你的', '同路前辈', '选方向 · 看经历 · 一对一咨询']
      : mode === 'competition'
        ? ['科研竞赛专项', '1v1 规划辅导', '先选赛事 · 再找教练 · 分阶段交付']
        : ['保研冲刺 1v1 辅导', '', '简历优化 · 面试模拟 · 规划建议'];
    let campaign;
    try { campaign = window.TongluAdapters?.marketPromotion?.getCampaign?.(mode); } catch (_) {}
    // 真实优惠活动未接入结算前，仅 preview 模式展示演示提示与倒计时，默认严禁伪造折扣与倒计时。
    const preview = campaign?.mode === 'preview' && campaign?.enabled === true && Number.isFinite(campaign.maxDiscount) && campaign.maxDiscount > 0 && Date.parse(campaign.expiresAt) > Date.now();
    const cd = preview ? previewCountdown(campaign.expiresAt) : '';
    return `<section class="tl-ui2-banner tl-ui2-banner-final ${mode === 'providers' ? 'is-planners' : ''}">
      <div class="tl-ui2-banner-copy">
        <small>同路 · ${mode === 'providers' ? '同路前辈' : mode === 'competition' ? '竞赛辅导' : '专项服务'}</small>
        <b>${copy[0]}${copy[1] ? `<br><em>${copy[1]}</em>` : ''}</b>
        <p>${copy[2]}</p>
      </div>
      <img src="${mediaBase}campaign-people.webp" alt="宣传示意人物" data-market-media>
      <div class="tl-ui2-banner-strip">${preview ? `演示活动 · 最高优惠 ${money(campaign.maxDiscount)} · 不参与结算 ${cd}` : mode === 'providers' ? '核验范围透明 · 真实订单评价可查' : mode === 'competition' ? '先选赛事 · 真实供给 · 分阶段担保' : '选方向 · 看服务 · 平台担保分阶段结算'}</div>
    </section>`;
  }

  function savedMentorList() {
    if (Array.isArray(window.__TL?.savedMentors)) return window.__TL.savedMentors;
    if (typeof TL !== 'undefined' && Array.isArray(TL?.savedMentors)) return TL.savedMentors;
    if (Array.isArray(window.TL?.savedMentors)) return window.TL.savedMentors;
    return [];
  }
  function favFloatingButton() {
    const savedMentors = savedMentorList().length;
    const savedComps = window.TongluV12?.savedCompetitions?.()?.length || 0;
    const total = savedMentors + savedComps;
    return `<button type="button" class="tl-fav-fab" aria-label="打开我的收藏夹浮窗" title="我的收藏夹" onclick="tlOpenFavDrawer()"><span aria-hidden="true">♥</span>${total > 0 ? `<em>${total > 99 ? '99+' : total}</em>` : ''}</button>`;
  }

  function searchBar(saved, kind) {
    const placeholder = kind === 'providers' ? '搜索同路前辈、院校或关键词' : kind === 'competition' ? '搜索竞赛名称、赛道、教练或关键词' : '搜索服务、老师或关键词';
    const label = kind === 'providers' ? '搜索同路前辈' : kind === 'competition' ? '搜索竞赛' : '搜索商品';
    const totalFav = savedMentorList().length + (window.TongluV12?.savedCompetitions?.()?.length || 0);
    return `<div class="tl-ui2-searchrow"><form class="v9-search" onsubmit="tlMarketSearch(event)"><input name="q" aria-label="${label}" placeholder="${placeholder}" value="${E(filter.q)}"><button type="submit">搜索</button></form><button type="button" class="tl-ui2-favorite" title="打开我的收藏夹" aria-label="打开我的收藏夹" onclick="tlOpenFavDrawer()"><span aria-hidden="true">${totalFav > 0 ? '♥' : '♡'}</span><span>我的收藏</span>${totalFav > 0 ? `<em>${totalFav > 99 ? '99+' : totalFav}</em>` : ''}</button></div>`;
  }
  function savedScopeBanner(saved, kind) {
    if (kind === 'competition' && window.TL_COMPETITIONS && filter.compScope === 'saved') {
      return `<div class="tl-ui2-saved-banner"><span>♥ 当前仅展示已收藏赛事</span><button type="button" onclick="tlCompScope('all')">查看全部</button></div>`;
    }
    if (saved) {
      return `<div class="tl-ui2-saved-banner"><span>♥ 当前仅展示已收藏同路前辈及其服务</span><button type="button" onclick="setProviderView('all')">查看全部</button></div>`;
    }
    return '';
  }

  /* ==================== 学生端同路集市主视图（三栏融合） ==================== */
  function student() {
    if (window.__TL?.role !== 'student') return page('同路集市', '请选择学生身份浏览保研辅导与竞赛辅导服务。', `<button class="v9-primary" onclick="go('#/choose')">选择身份</button>`);
    const q = filter.q.trim().toLowerCase(), saved = S.providerView === 'saved';
    const modeSwitcher = `<nav class="tl-market-mode-tabs" role="tablist" aria-label="同路市集栏目切换">${[
      ['goods', '专项服务', 'goods'],
      ['competition', '竞赛辅导', 'research_ext'],
      ['providers', '同路前辈', 'guidance']
    ].map(([id, label, symbol]) => `<button type="button" role="tab" aria-selected="${filter.mode === id}" aria-pressed="${filter.mode === id}" class="${filter.mode === id ? 'active' : ''}" onclick="tlMarketMode('${id}')">${icon(symbol)}<b>${label}</b></button>`).join('')}</nav>`;

    // 栏目 3：同路前辈（横向人选卡片，对应图 06）
    if (filter.mode === 'providers') {
      const people = store.providers({ includeAll: true, includeIds: saved ? savedMentorList() : [] })
        .filter(p => (!saved || isMentorSaved(p.id))
          && (saved || p.qualifications?.includes('postgrad') || p.categories.some(id => store.providerCategoryIds.includes(id)))
          && (filter.category === 'all' || p.categories.includes(filter.category))
          && (filter.discipline === '全部' || p.disciplines.includes(filter.discipline))
          && (!q || [p.name, p.brief, p.school, p.major, p.destination, p.bio, p.services, p.specialty, p.discipline, ...(p.categoryLabels || []), ...(p.capabilities || [])].join(' ').toLowerCase().includes(q)));
      return studentPage('同路集市', `
        ${modeSwitcher}${searchBar(saved, 'providers')}${savedScopeBanner(saved, 'providers')}${marketBanner('providers')}
        <details class="tl-ui2-planner-filters" ${filter.category !== 'all' || filter.discipline !== '全部' ? 'open' : ''}><summary>筛选同路前辈</summary>
          <section class="tl-market-filters">
            <b>服务分类</b>${buttons('category', [{ id: 'all', label: '全部方向' }, ...providerCats.map(c => ({ id: c.id, label: c.label }))], '服务分类')}
            <b>学科分类</b>${buttons('discipline', [{ id: '全部', label: '全部' }, ...store.disciplines.map(x => ({ id: x, label: x }))], '学科分类')}
          </section>
        </details>
        <div class="v9-results"><span>共 ${people.length} 位同路前辈</span><button type="button" onclick="tlMarketReset()">重置筛选</button></div>
        ${people.map(p => providerCard(p, false, p.qualifications?.includes('postgrad') ? 'postgrad' : 'competition')).join('') || empty('还没有找到符合条件的同路前辈，试试切换方向或清空关键词', '查看全部同路前辈', 'tlMarketReset()')}
        <section class="v9-demand-cta"><div><b>没有找到合适的同路前辈？</b><p>发布你的背景与需求，等待契合的前辈或教练主动响应。</p></div><button type="button" class="v9-primary" onclick="openStudentDemand()">发布需求</button></section>
        <p class="v9-market-footnote">${E(store.complianceNote)}</p>${favFloatingButton()}`);
    }

    // 栏目 2：竞赛辅导（V1.2 先选赛事 84 项参考目录 + 关联竞赛专项服务）
    if (filter.mode === 'competition') {
      const compSkus = store.skus().filter(x => !x.example && x.status === 'on_shelf'
        && (studentCategories('competition').includes(x.category) || x.businessLine === 'competition')
        && (!saved || isMentorSaved(x.providerId))
        && (filter.category === 'all' || x.category === filter.category)
        && (filter.discipline === '全部' || x.discipline === filter.discipline)
        && (!q || [x.title, x.subtitle, x.providerName, x.discipline, x.providerBrief, credentials(profileFor(x.providerId))].join(' ').toLowerCase().includes(q)));

      const catalog = window.TL_COMPETITIONS;
      if (catalog && Array.isArray(catalog.ITEMS) && catalog.ITEMS.length) {
        const allCoaches = store.providers({ businessLine: 'competition', includeAll: true });
        const savedSet = new Set(window.TongluV12?.savedCompetitions?.() || []);
        const comps = catalog.filter({
          category: filter.compCategory,
          major: filter.compMajor,
          q: filter.q
        }).filter(item => filter.compScope !== 'saved' || savedSet.has(item.id));
        const catButtons = [{ id: '全部', label: '全部类别' }, ...catalog.CATEGORIES.map(c => ({ id: c, label: c }))];
        return studentPage('同路集市', `
          ${modeSwitcher}${searchBar(saved, 'competition')}${savedScopeBanner(saved, 'competition')}
          <section class="tl-market-filters">
            <b>竞赛类别</b>${buttons('compCategory', catButtons, '竞赛类别')}
            <label class="tl-comp-major-filter"><span>适配专业（支持一赛多专业）</span>
              <select aria-label="按专业筛选赛事" onchange="tlMarketFilter('compMajor',this.value)">
                <option value="全部">全部专业</option>
                ${catalog.ALL_MAJORS.map(m => `<option value="${E(m)}" ${filter.compMajor === m ? 'selected' : ''}>${E(m)}</option>`).join('')}
              </select>
            </label>
          </section>
          ${marketBanner('competition')}
          <p class="tl-comp-catalog-note"><b>${E(catalog.META.catalogName || '全国大学生竞赛目录')}（${E(catalog.META.catalogVersion || '2023 版参考目录')}）</b>：${E(catalog.META.disclaimer || '')}</p>
          <div class="v9-results"><span>权威参考赛事 · 共 ${comps.length} 项</span><button type="button" onclick="tlMarketReset()">重置筛选</button></div>
          ${comps.map(c => competitionCard(c, allCoaches.filter(m => m.competitionIds.includes(c.id)).length)).join('') || empty('还没有找到匹配的赛事，试试切换专业类别或清空关键词', '查看全部赛事', 'tlMarketReset()')}
          ${comps.length||compSkus.length?'':'<button class="u-btn" onclick="openStudentDemand()">发布我的需求</button>'}
          ${compSkus.length ? `<div class="v9-results" style="margin-top:16px"><span>在售竞赛与科研专项服务 · 共 ${compSkus.length} 件</span></div>${compSkus.map(studentCard).join('')}` : ''}
          <section class="v9-demand-cta"><div><b>没找到目标赛事或暂无教练？</b><p>发布竞赛辅导需求，写明目标赛事与赛道，等待对应教练响应。</p></div><button type="button" class="v9-primary" onclick="tlOpenCompDemand('')">发布竞赛需求</button></section>
          <p class="v9-market-footnote">${E(store.complianceNote)}</p>${favFloatingButton()}`);
      }

      // 无赛事目录时（如独立单元环境），直接展示竞赛/科研专项服务商品
      return studentPage('同路集市', `
        ${modeSwitcher}${searchBar(saved, 'competition')}${savedScopeBanner(saved, 'competition')}
        <section class="tl-market-filters">
          <b>服务类型</b>${buttons('category', [{ id: 'all', label: '全部商品' }, ...store.categories.filter(c => studentCategories('competition').includes(c.id)).map(c => ({ id: c.id, label: c.label }))], '服务分类')}
          <b>学科方向</b>${buttons('discipline', [{ id: '全部', label: '全部' }, ...store.disciplines.map(x => ({ id: x, label: x }))], '学科分类')}
        </section>
        ${marketBanner('competition')}
        <div class="v9-results"><span>在售服务商品 · 共 ${compSkus.length} 件服务商品</span><button type="button" onclick="tlMarketReset()">重置筛选</button></div>
        ${compSkus.map(studentCard).join('') || empty('还没有找到合适的服务商品，试试切换分类或清空关键词', '查看全部商品', 'tlMarketReset()')}
        <section class="v9-demand-cta"><div><b>没有找到合适的服务？</b><p>发布你的背景与需求，等待合适的服务者承接。</p></div><button type="button" class="v9-primary" onclick="openStudentDemand()">发布需求</button></section>
        <p class="v9-market-footnote">${E(store.complianceNote)}</p>`);
    }

    // 栏目 1：保研辅导（UI 2.0 专项服务商品列表，对应图 01+02）
    const items = store.skus().filter(x => !x.example && x.status === 'on_shelf'
      && studentCategories('goods').includes(x.category)
      && (x.businessLine || 'postgrad') === 'postgrad'
      && (!saved || isMentorSaved(x.providerId))
      && (filter.category === 'all' || x.category === filter.category)
      && (filter.discipline === '全部' || x.discipline === filter.discipline)
      && (!q || [x.title, x.subtitle, x.providerName, x.discipline, x.providerBrief, credentials(profileFor(x.providerId))].join(' ').toLowerCase().includes(q)));
    return studentPage('同路集市', `
      ${modeSwitcher}${searchBar(saved, 'goods')}${savedScopeBanner(saved, 'goods')}
      <section class="tl-market-filters">
        <b>服务类型</b>${buttons('category', [{ id: 'all', label: '全部' }, ...store.categories.filter(c => studentCategories('goods').includes(c.id)).map(c => ({ id: c.id, label: c.label }))], '服务分类')}
        <b>学科方向</b>${buttons('discipline', [{ id: '全部', label: '全部' }, ...store.disciplines.map(x => ({ id: x, label: x }))], '学科分类')}
      </section>
      ${marketBanner('goods')}
      <div class="v9-results"><span>在售服务商品 · 共 ${items.length} 件</span><button type="button" onclick="tlMarketReset()">重置筛选</button></div>
      ${items.map(studentCard).join('') || empty('还没有找到合适的服务商品，试试切换分类或清空关键词', '查看全部商品', 'tlMarketReset()')}
      <section class="v9-demand-cta"><div><b>没有找到合适的服务？</b><p>发布你的背景与需求，等待契合的保研前辈主动响应。</p></div><button type="button" class="v9-primary" onclick="openStudentDemand()">发布需求</button></section>
      <p class="v9-market-footnote">${E(store.complianceNote)}</p>${favFloatingButton()}`);
  }

  PAGES.providers = function () {
    if (window.__TL?.role === 'mentor') return PAGES.mentorMarket();
    try {
      const html = student();
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(syncFavFabVisibility);
      return html;
    } catch (_) { return studentPage('同路集市', empty('暂时无法读取市集资料，请重试', '重新加载', 'render()')); }
  };

  /* ==================== 赛事详情页（T02 / T03） ==================== */
  PAGES.competition = function () {
    const cid = pathId(), comp = window.TL_COMPETITIONS?.byId(cid);
    if (!comp) return page('赛事详情', '暂时找不到这项赛事，请返回竞赛辅导目录重新选择。', `<button type="button" class="v9-primary" onclick="tlMarketMode('competition');go('#/providers')">返回竞赛辅导</button>`);
    const saved = window.TongluV12?.isCompetitionSaved?.(comp.id);
    const coaches = store.providers({ competitionId: comp.id, includeAll: true });
    const compSkus = store.skus().filter(x => !x.example && x.status === 'on_shelf' && Array.isArray(x.competitionIds) && x.competitionIds.includes(comp.id));
    const relatedPosts = (window.TongluV12?.posts?.() || []).filter(p => p.linkedCompetitionId === comp.id);
    return studentPage(comp.name, `
      <article class="v9-provider tl-comp-card">
        <div class="tl-comp-head">
          <span class="tl-comp-icon" aria-hidden="true">赛</span>
          <div class="tl-comp-title-wrap">
            <h2>${E(comp.name)}</h2>
            <small>${E(comp.shortName)} · ${E(comp.catalogVersion)}</small>
          </div>
          <button type="button" class="v9-fav-btn ${saved ? 'is-saved' : ''}" aria-pressed="${!!saved}" onclick="tlToggleCompetitionFavorite('${E(comp.id)}')">${saved ? '♥ 已收藏' : '♡ 收藏'}</button>
        </div>
        <p class="tl-comp-summary">${E(comp.summary)}</p>
        <div class="tl-comp-detail-meta">
          <span>参考来源：${E(comp.catalogSource)}</span>
          <span>更新：${E(comp.updatedAt)}</span>
          ${comp.officialUrl ? `<a href="${E(comp.officialUrl)}" target="_blank" rel="noopener noreferrer">查看赛事官网 ↗</a>` : ''}
        </div>
      </article>
      <section class="v9-provider tl-provider-section">
        <h2>适配专业与赛事赛道</h2>
        <div class="tl-provider-kv"><span>竞赛类别</span><b>${E(comp.categories.join(' / '))}</b></div>
        <div class="tl-provider-tags">${comp.majors.map(m => `<span>${E(m)}</span>`).join('')}</div>
        <div class="tl-provider-kv"><span>常见赛道</span><b>${E(comp.tracks.join(' · '))}</b></div>
        <div class="tl-provider-kv"><span>参赛条件</span><b>${E(comp.eligibility)}</b></div>
        <div class="tl-provider-kv"><span>赛程参考</span><b>${E(comp.schedule)}</b></div>
        <h3 style="margin:10px 0 4px;font-size:13px">备赛建议</h3>
        <ul class="tl-comp-tip-list">${comp.tips.map(t => `<li>${E(t)}</li>`).join('')}</ul>
        <small>不同高校对竞赛认定等级与加分口径可能不同，报名时间与资格以主办方及本校官方通知为准。</small>
      </section>
      <section class="v9-provider tl-provider-section" data-competition-coaches>
        <h2>可辅导该赛事的教练（${coaches.length} 位）</h2>
        ${coaches.length
          ? coaches.map(c => providerCard(c, false, 'competition')).join('')
          : `<div class="tl-no-coach-box" data-no-coach="yes">
               <b>当前暂无入驻该赛事的辅导教练</b>
               <p>平台坚持真实供给，不会为了填充列表生成虚假教练或获奖案例。你可以先收藏该赛事，或发布竞赛辅导需求等待匹配的教练响应。</p>
               <div class="v9-provider-actions">
                 <button type="button" class="v9-fav-btn ${saved ? 'is-saved' : ''}" onclick="tlToggleCompetitionFavorite('${E(comp.id)}')">${saved ? '♥ 已收藏赛事' : '♡ 收藏赛事'}</button>
                 <button type="button" class="v9-primary" onclick="tlOpenCompDemand('${E(comp.id)}')">发布该赛事辅导需求</button>
               </div>
             </div>`}
      </section>
      ${compSkus.length ? `<section class="v9-provider tl-provider-section"><h2>关联竞赛辅导服务（${compSkus.length}）</h2>${compSkus.map(studentCard).join('')}</section>` : ''}
      <section class="v9-provider tl-provider-section">
        <div class="tl-work-heading"><h2>赛事经验与社区帖子（${relatedPosts.length}）</h2><button type="button" onclick="tlComposeForCompetition('${E(comp.id)}')">发布经验 ›</button></div>
        ${relatedPosts.length
          ? relatedPosts.map(post => `<button type="button" class="tl-peer-service" onclick="go('#/communityPost/${E(post.id)}')"><span><b>${E(post.title)}</b><small>${E(post.authorName)} · ${post.likes?.length || 0} 赞 · ${post.comments?.length || 0} 评论</small></span><strong>查看 ›</strong></button>`).join('')
          : '<p class="v9-market-footnote">暂无关联社区经验帖，欢迎参赛过的同学或教练分享备赛心得。</p>'}
      </section>
      <div class="v9-provider-actions">
        <button type="button" onclick="tlMarketMode('competition');go('#/providers')">返回赛事列表</button>
        <button type="button" class="v9-primary" onclick="tlOpenCompDemand('${E(comp.id)}')">发布辅导需求</button>
      </div>`);
  };

  /* ==================== 同路前辈/辅导者主页（UI 2.0 四栏 + V1.2 四层信任与竞赛分栏） ==================== */
  function reviewPanel(providerId) {
    const reviews = providerId ? (window.TongluV12?.reviews?.(providerId) || []) : [];
    if (!reviews.length) {
      return '<div data-real-reviews><h2>学生评价</h2><p>暂无可关联的已核验评价。仅已完成真实订单的学生可提交评价，平台不允许无交易评价冒充。</p></div>';
    }
    return `<div data-real-reviews><h2>真实订单评价（${reviews.length}）</h2>${reviews.map(r => `<article class="tl-review-item"><div class="tl-review-head"><span>${E(r.studentName)} · ${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span><span class="tl-badge-verified">✓ 真实订单评价</span></div><p>${E(r.content)}</p><small style="color:var(--ink-3)">服务项目：${E(r.serviceTitle)}</small></article>`).join('')}</div>`;
  }
  function resumePanel(p) {
    return `<h2>学业与辅导背景</h2>${kv('院校', p?.school)}${kv('专业', p?.major)}${kv('升学去向', p?.destination)}${kv('辅导经验', p?.teachingYears)}${kv('入营经历', p?.summerCamp)}${kv('预录取经历', p?.preAdmission)}${kv('成果', p?.achievements || p?.projectShowcase)}<p>服务者自填资料，认证范围以平台实际审核为准。</p>`;
  }
  function introPanel(p, v, hasCompetition, mentorPosts) {
    const compBlock = hasCompetition ? `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--hig-separator,#ece8f1)" data-competition-profile>
      <h2>竞赛辅导能力与成果</h2>
      ${p.showSchoolPublicly === false ? '<p class="v9-market-footnote" style="margin-top:0">该竞赛教练选择不对外公开学校与专业（平台后台仍按规则进行身份核验）。</p>' : ''}
      ${p.competitionIds?.length ? `<div style="margin:6px 0 8px"><small style="display:block;color:var(--ink-2);margin-bottom:6px">可指导赛事（点击查看赛事详情）</small><div class="tl-provider-tags">${p.competitionIds.map(cid => `<button type="button" class="tl-comp-chip-btn" onclick="go('#/competition/${encodeURIComponent(cid)}')">${E(compName(cid))} ›</button>`).join('')}</div></div>` : ''}
      ${p.competitionTracks ? kv('擅长赛道', p.competitionTracks) : ''}
      <div class="tl-award-split">
        <div class="tl-award-box" data-personal-awards>
          <div class="tl-award-box-head"><b>本人参赛获奖证明</b>${v.competitionAward?.status === 'verified' ? '<span class="tl-badge-verified">✓ 个人获奖已核验</span>' : '<span class="tl-badge-self">辅导者自述</span>'}</div>
          <p>${E(p.personalAwards || '暂未填写本人参赛获奖记录')}</p>
        </div>
        <div class="tl-award-box" data-student-cases>
          <div class="tl-award-box-head"><b>指导学生 / 团队获奖案例（与本人获奖分开展示）</b>${v.mentoringCases?.status === 'verified' ? '<span class="tl-badge-verified">✓ 指导案例已核验</span>' : '<span class="tl-badge-self">辅导者自述</span>'}</div>
          <p>${E(p.studentAwardCases || '暂未填写经授权脱敏的学生指导案例')}</p>
        </div>
      </div>
    </div>` : '';
    const notesBlock = mentorPosts.length ? `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--hig-separator,#ece8f1)"><h2>经验笔记（${mentorPosts.length}）</h2>${mentorPosts.map(post => `<button type="button" class="tl-peer-service" onclick="go('#/communityPost/${E(post.id)}')"><span><b>${E(post.title)}</b><small>${E(post.category)} · ${post.likes?.length || 0} 赞 · ${post.comments?.length || 0} 评论</small></span><strong>阅读 ›</strong></button>`).join('')}</div>` : '';
    return `<h2>同路前辈简介</h2>
      <div class="tl-ui2-profile-rows">${[
        ['个人简介', p.bio],
        ['核心亮点', p?.competitiveness],
        ['擅长方向', p?.specialty || p?.services],
        ['学业背景', shortCredentials(p)],
        ['成果亮点', p?.achievements || p?.projectShowcase],
        ['辅导经验', p?.teachingYears],
        ['回复时长', p?.avgReplyTime],
        ['接单说明', p?.conditions],
        ['能力标签', p?.capabilities?.join(' · ')]
      ].filter(([, val]) => val).map(([k, val]) => `<div><b>${E(k)}</b><span>${E(val)}</span></div>`).join('')}</div>
      <p>${E(p?.bio || '暂无个人简介')}</p>
      ${compBlock}${notesBlock}`;
  }

  PAGES.providerDetail = function () {
    if (window.__TL?.role !== 'student') return page('同路前辈主页', '请使用学生身份查看服务者详情。', `<button class="v9-primary" onclick="go('#/choose')">选择身份</button>`);
    const pid = pathId(), p = store.providers({ includeIds: [pid], includeAll: true }).find(x => x.id === pid);
    if (!p) return page('同路前辈主页', '暂时找不到这位服务者，可能已调整接单状态。', `<button class="v9-primary" onclick="go('#/providers')">返回同路集市</button>`);
    if (lastTrackedProfile !== pid) {
      lastTrackedProfile = pid;
      window.TongluV12?.trackProfileView?.(pid);
    }
    const v = p.verifications || (typeof store.normalizeVerifications === 'function' ? store.normalizeVerifications({}) : {});
    const quals = Array.isArray(p.qualifications) && p.qualifications.length ? p.qualifications : ['postgrad'];
    const hasPostgrad = quals.includes('postgrad');
    const hasCompetition = quals.includes('competition');
    const reviews = window.TongluV12?.reviews?.(p.id) || [];
    const mentorPosts = (window.TongluV12?.posts?.() || []).filter(post => post.authorRole === 'mentor' && post.authorId === p.id);
    const tierHtml = (title, ok, okLabel, selfLabel) => `<div class="tl-trust-item"><small>${E(title)}</small>${ok ? `<span class="tl-badge-verified">✓ ${E(okLabel)}</span>` : `<span class="tl-badge-self">${E(selfLabel)}</span>`}</div>`;

    return studentPage('同路前辈主页', `
      ${providerCard(p, true, hasCompetition && !hasPostgrad ? 'competition' : 'postgrad')}
      <section class="v9-provider tl-provider-section" data-trust-panel>
        <h2>信任与核验状态</h2>
        <div class="tl-trust-grid">
          ${tierHtml('身份核验', v.identity?.status === 'verified', '身份已核验', '身份待核验')}
          ${hasPostgrad ? tierHtml('学历与升学', v.postgrad?.status === 'verified', '学历已核验', '辅导者自述') : ''}
          ${hasCompetition ? tierHtml('本人竞赛获奖', v.competitionAward?.status === 'verified', '个人获奖已核验', '辅导者自述') : ''}
          ${tierHtml('指导案例', v.mentoringCases?.status === 'verified', '指导案例已核验', '辅导者自述')}
          <div class="tl-trust-item is-wide"><small>真实订单评价</small><b>${reviews.length ? `${p.avgRating} 分 · ${reviews.length} 条真实评价` : `已完成 ${p.completedOrderCount || 0} 单 · 暂无评价`}</b></div>
        </div>
        <small>平台只对实际审核通过的字段显示绿色「已核验」；未核验内容明确标为「辅导者自述」。</small>
      </section>
      ${detailTabs([
        ['简介', introPanel(p, v, hasCompetition, mentorPosts)],
        ['履历', resumePanel(p)],
        ['服务', p.allSkus.length ? p.allSkus.map(studentCard).join('') : '<p>暂无在售服务</p>'],
        ['评价', reviewPanel(p.id)]
      ])}
      <p class="v9-market-footnote">${E(store.complianceNote)}</p>`);
  };

  /* ==================== 服务详情页（UI 2.0 四栏 + 营销比价预留 + 分阶段结算预览） ==================== */
  function serviceText(value, emptyText) {
    const text = typeof value === 'string' ? value.trim() : '';
    return `<div class="tl-ui2-service-copy">${E(text || emptyText)}</div>`;
  }
  function servicePanels(item) {
    const previewMs = typeof store.buildMilestones === 'function' ? store.buildMilestones(item.price, item.milestonesTemplate) : [];
    const compChips = Array.isArray(item.competitionIds) && item.competitionIds.length
      ? `<div style="margin-top:8px"><small style="display:block;color:var(--ink-2);margin-bottom:6px">关联赛事</small><div class="tl-provider-tags">${item.competitionIds.map(cid => `<button type="button" class="tl-comp-chip-btn" onclick="go('#/competition/${encodeURIComponent(cid)}')">${E(compName(cid))} ›</button>`).join('')}</div></div>`
      : '';
    const msBlock = previewMs.length ? `<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--hig-separator,#ece8f1)">
      <b style="font-size:13px;color:var(--ink)">统一分阶段结算方案</b>
      <p>按服务者设置的 ${previewMs.length} 个阶段模拟交付与验收。</p>
      <div class="tl-ms-bar">${previewMs.map(m => `<span class="tl-ms-seg" style="width:${m.ratio}%"></span>`).join('')}</div>
      <small style="color:var(--ink-2)">${previewMs.map(m => `${TL13.due(m)}${E(m.title)} ${m.ratio}%（${money(m.amount)}）`).join(' · ')}</small>
    </div>` : '';
    return [
      ['服务详情', `<div class="tl-ui2-service-heading"><h2>服务介绍</h2><small>同路前辈自主发布</small></div>${serviceText(item.subtitle, '暂无服务介绍，请先咨询服务者。')}${compChips}`],
      ['交付内容', `<h2>交付内容</h2>${serviceText(item.deliveryContent, '尚未单独填写交付清单，请参阅服务详情或咨询确认。')}${kv('交付周期', item.deliveryCycle)}${kv('服务方式', item.serviceMode)}${msBlock}`],
      ...(item.purchaseNotes ? [['购买须知', `<h2>购买须知</h2>${serviceText(item.purchaseNotes, '服务具体范围与交付要求请在购买前沟通确认。')}<p class="v9-market-footnote" style="margin-top:8px">平台担保规则：先一次付款托管，按阶段交付凭证与学生确认释放；有异议立即暂停放款。<button type="button" style="border:0;background:none;color:var(--brand);font-weight:600;padding:0 4px" onclick="tlShowTradeGuide()">查看学生购买指南 ›</button></p><p class="tl-ui2-platform-note">${E(item.complianceNote || store.complianceNote)}</p>`]] : []),
      ['评价', reviewPanel(item.providerId)]
    ];
  }

  PAGES.sku = function () {
    const mentor = window.__TL?.role === 'mentor', ownId = mentor ? store.requireMentor(true).mentorId : '';
    const item = store.skus().find(x => !x.example && x.id === pathId() && (x.status === 'on_shelf' || mentor && x.providerId === ownId));
    const backRoute = mentor ? 'mentorMarket' : 'providers';
    if (!item) return page('服务详情', '该商品已下架或不存在。', `<button class="v9-primary" onclick="go('#/${backRoute}')">返回同路集市</button>`);
    if (!mentor && lastTrackedSku !== item.id) {
      lastTrackedSku = item.id;
      window.TongluV12?.trackSkuView?.(item.providerId, item.id);
    }
    const own = mentor && item.providerId === ownId, saved = mentor ? store.peerFavorites().includes(item.providerId) : isMentorSaved(item.providerId);
    const favorite = own ? '' : `<button type="button" class="v9-fav-btn ${saved ? 'is-saved' : ''}" aria-pressed="${saved}" onclick="${mentor ? 'tlTogglePeerFavorite' : 'toggleMentorFavorite'}('${E(item.providerId)}')">${saved ? '♥ 已收藏' : '♡ 收藏' + (mentor ? '同行' : '服务者')}</button>`;
    if (!mentor || own) {
      const p = profileFor(item.providerId);
      const lineBadge = item.businessLine === 'competition' ? '<small>竞赛辅导</small>' : '';
      const servedCount = Number(item.salesCount) || 0;
      const detailStats = [
        servedCount > 0 ? `已服务 ${servedCount} 人次` : '新上架服务',
        p?.avgReplyTime ? `平均 ${p.avgReplyTime}` : '',
        item.deliveryCycle ? `周期：${item.deliveryCycle}` : ''
      ].filter(Boolean);
      const customCover = safeMedia(item.coverImage) || publicMedia('coverUrl', item.id);
      return studentPage('服务详情', `<div class="tl-ui2-service-detail">${own?`<button class="mp-return" type="button" onclick="go('#/mentorMarket')">‹ 返回我的服务 · ${item.status==='on_shelf'?'预览':'已下架'}</button>`:''}
        <article class="v9-provider tl-ui2-goods tl-ui2-service-hero">
          ${customCover ? `<img class="tl-ui2-hero-cover" src="${E(customCover)}" alt="服务封面图" data-market-media>` : ''}
          <div class="tl-sku-meta"><span>${E(item.categoryLabel)}</span><small>${E(item.discipline)}</small>${lineBadge}</div>
          <h2>${E(item.title)}</h2>
          <p>${E(item.serviceMode)}</p>
          <div class="tl-ui2-service-stats" style="margin-top:8px">${detailStats.map(t => `<span>${E(t)}</span>`).join('')}</div>
          ${marketingPrice(item)}
        </article>
        <section class="v9-provider tl-ui2-compact-provider">
          <div class="tl-ui2-seller">
            ${portrait(p || { id: item.providerId, name: item.providerName })}
            <div>
              <div class="tl-ui2-seller-name"><b>${E(item.providerName)}</b> ${activeTag(item.providerId)} ${verifiedTag(item.providerId, item.businessLine || 'postgrad')}</div>
              <small>${E(p?.competitiveness || credentials(p) || item.providerBrief)}</small>
              ${window.TL13?.follow(item.providerId)||''}
            </div>
            ${own?'':`<button type="button" class="tl-ui2-profile-link" onclick="go('#/providerDetail/${encodeURIComponent(item.providerId)}')">查看主页 ›</button>`}
          </div>
          <div class="tl-ui2-detail-favorite">${favorite}</div>
        </section>
        ${detailTabs(servicePanels(item))}
        <p class="v9-market-footnote">${E(item.complianceNote || store.complianceNote)}</p>
      </div>`);
    }
    const previewMs = typeof store.buildMilestones === 'function' ? store.buildMilestones(item.price, item.milestonesTemplate) : [];
    return page('服务详情', item.categoryLabel, `${card(item)}
      <section class="v9-provider">
        <h2>结算方式（统一订单模型）</h2>
        <p>按服务者设置的 ${previewMs.length} 个阶段模拟交付与验收。</p>
        <div class="tl-ms-bar">${previewMs.map(m => `<span class="tl-ms-seg" style="width:${m.ratio}%"></span>`).join('')}</div>
        <small>${previewMs.map(m => `${TL13.due(m)}${E(m.title)} ${m.ratio}%（${money(m.amount)}）`).join(' · ')}</small>
      </section>
      <section class="v9-provider"><h2>辅导者信息</h2><b>${E(item.providerName)}</b><p>${E(item.providerBrief)}</p><small>服务者自填资料，认证状态以实际审核结果为准。</small>${favorite}</section>
      <p class="v9-market-footnote">${E(item.complianceNote)}</p><button class="v9-primary tl-market-wide" onclick="go('#/${own ? 'mentorMarket' : 'mentorPeers'}')">${own ? '返回我的服务' : '返回同行收藏'}</button>`);
  };

  /* ==================== 确认方案与分阶段付款页（T11 / T12） ==================== */
  const payIcons = {
    wechat: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.6 4.5C5.6 4.5 2.5 7.2 2.5 10.6c0 1.9 1 3.6 2.6 4.7l-.7 2.2 2.4-1.2c.9.2 1.8.4 2.8.4.3 0 .6 0 .9-.1-.2-.6-.3-1.2-.3-1.8 0-3.2 3-5.8 6.7-5.8.3 0 .6 0 .9.1C17 6.4 13.7 4.5 9.6 4.5Zm-2.5 5a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm4.9 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"/><path d="M16.9 10.1c-3.2 0-5.8 2.2-5.8 4.9s2.6 4.9 5.8 4.9c.8 0 1.5-.1 2.2-.4l2 1-.6-1.9c1.3-.9 2.2-2.2 2.2-3.6 0-2.7-2.6-4.9-5.8-4.9Zm-2 4a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8Zm4 0a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8Z"/></svg>',
    alipay: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.8 14.9c-2-.7-4.1-1.5-5.5-2.1.8-1.4 1.4-3 1.7-4.7h-3.6V6.6h4.5V5.3h-4.5V3.2h-2v2.1H6.1v1.3h4.3v1.5H6.8v1.2h6.8c-.3 1.1-.7 2.1-1.3 3-1.5-.5-3.1-.8-4.5-.8-2.3 0-3.9 1.2-3.9 3 0 1.9 1.6 3.1 4 3.1 2.1 0 3.9-.9 5.3-2.5 1.8.8 4.4 2 6.6 2.8v-3Zm-11.7 1.3c-1.5 0-2.4-.7-2.4-1.7s.9-1.6 2.4-1.6c1.2 0 2.5.4 3.7.9-1.1 1.5-2.4 2.4-3.7 2.4Z"/></svg>'
  };

  function milestonePresetPlan(_, item) {
    return item.milestonesTemplate || null;
  }

  function checkoutPricing(item) {
    const original = Number(item.price || 0);
    const eligible = window.TongluV12?.availableCoupons?.(original, item.businessLine || 'postgrad') || [];
    const chosen = eligible.find(c => c.id === checkoutState.couponId) || null;
    const discount = chosen ? Math.min(original, Number(chosen.amount || 0)) : 0;
    const finalPrice = Math.max(0, Math.round((original - discount) * 100) / 100);
    const milestones = store.buildMilestones(finalPrice, milestonePresetPlan(checkoutState.milestonePreset, item));
    return { original, eligible, chosen, discount, finalPrice, milestones };
  }

  PAGES.orderPay = function () {
    if (window.__TL?.role !== 'student') return page('确认订单', '请以学生身份下单购买服务。', `<button class="v9-primary" onclick="go('#/choose')">选择身份</button>`);
    const skuId = pathId(), item = store.skus().find(x => !x.example && x.id === skuId && x.status === 'on_shelf');
    if (!item) return page('确认订单', '该服务商品已下架或不存在。', `<button class="v9-primary" onclick="go('#/providers')">返回同路集市</button>`);
    const available = item.capacityLeft > 0 && store.providerAccepting(item.providerId);
    const channels = window.TongluAdapters?.payment?.channels || [{ id: 'wechat', label: '微信支付', desc: '推荐 · 微信支付 JSAPI / H5 / 电商收付通' }, { id: 'alipay', label: '支付宝', desc: '支付宝手机网站 / 直付通担保' }];
    const isLive = false;
    const pricing = checkoutPricing(item);
    const activeCount = pricing.milestones.length;

    return `<div class="page v9-page tl-market-page tl-order-pay-page">
      <h1>确认服务方案与付款</h1>
      <article class="v9-provider tl-checkout-goods">
        <div class="tl-checkout-seller">
          <span class="tl-provider-avatar tl-checkout-ava" aria-hidden="true">${E((item.providerName || '服').slice(0, 1))}</span>
          <div><b>${E(item.providerName)}</b><small>${E(item.providerType)} · 剩余 ${item.capacityLeft} 个名额</small>${TL13.follow(item.providerId)}</div>
          <span class="tl-provider-status ${available ? 'is-open' : 'is-paused'}">${available ? '可拍下' : '暂不可下单'}</span>
        </div>
        <div class="tl-checkout-item">
          <div class="tl-checkout-item-head"><span>${E(item.categoryLabel)}</span><small>${E(item.discipline)}</small></div>
          <h2>${E(item.title)}</h2>
          <p>${E(item.deliveryCycle)} · ${E(item.serviceMode)}</p>
          <div class="tl-checkout-item-price"><b>${money(item.price)}</b><span>× 1 份</span></div>
        </div>
      </article>

      <section class="v9-provider tl-escrow-card" aria-label="一次付款分阶段结算方案">
        <div class="tl-escrow-head"><div><b>服务者结算方案 · ${activeCount} 阶段</b><p>按约定逐阶段验收。如需调整，请先联系服务者。</p></div></div>
        <div class="tl-ms-bar">${pricing.milestones.map(m => `<span class="tl-ms-seg is-delivered" style="width:${m.ratio}%"></span>`).join('')}</div>
        <div class="tl-ms-list">
          ${pricing.milestones.map(m => `<div class="tl-ms-card">
            <div class="tl-ms-card-head"><b>第 ${m.index + 1} 阶段 · ${E(m.title)}（${m.ratio}%）</b><strong>${money(m.amount)}</strong></div>
            <small style="color:var(--ink-2)">${TL13.due(m)}${E(m.deliverable)} · 确认期 ${m.confirmDays} 天</small>
          </div>`).join('')}
        </div>
        <p class="v9-market-footnote" style="margin-top:8px">保护规则：需辅导者提交阶段交付凭证且学生确认（或确认期无异议）才释放；提出异议立即暂停对应阶段款项。<button type="button" style="border:0;background:none;color:var(--brand);font-weight:600;padding:0 4px" onclick="tlShowTradeGuide()">查看学生购买指南 ›</button></p>
      </section>

      ${pricing.eligible.length ? `<section class="v9-provider">
        <h2>优惠券抵扣（可用 ${pricing.eligible.length} 张）</h2>
        <select aria-label="选择优惠券" style="width:100%;height:40px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);padding:0 10px" onchange="tlSelectCheckoutCoupon(this.value)">
          <option value="">不使用优惠券</option>
          ${pricing.eligible.map(c => `<option value="${E(c.id)}" ${checkoutState.couponId === c.id ? 'selected' : ''}>${E(c.title)}（满 ${money(c.threshold)} 减 ${money(c.amount)}）</option>`).join('')}
        </select>
      </section>` : ''}

      <section class="v9-provider tl-checkout-note-card">
        <label class="tl-checkout-note-label"><span>给服务者留言（选填）</span><textarea rows="3" maxlength="300" placeholder="例如：方便沟通的时段、目标院校/竞赛赛道、最希望梳理的部分…" oninput="tlSetCheckoutNote(this.value)">${E(checkoutState.note)}</textarea></label>
      </section>

      <section class="v9-provider tl-pay-methods" aria-label="选择支付方式">
        <h2>支付方式</h2>
        <div class="tl-pay-list" role="radiogroup" aria-label="支付渠道">${channels.map(ch => {
          const checked = checkoutState.channel === ch.id;
          return `<button type="button" role="radio" aria-checked="${checked}" class="tl-pay-option ${checked ? 'active' : ''}" data-pay-channel="${E(ch.id)}" onclick="tlSelectPayChannel('${E(ch.id)}')">
            <span class="tl-pay-brand is-${E(ch.id)}">${payIcons[ch.id] || ''}</span>
            <span class="tl-pay-copy"><b>${E(ch.label)}${ch.id === 'wechat' ? '<em>推荐</em>' : ''}</b><small>${E(ch.desc)}</small></span>
            <span class="tl-pay-radio ${checked ? 'checked' : ''}" aria-hidden="true"></span>
          </button>`;
        }).join('')}</div>
        <p class="tl-pay-disclosure">${isLive ? '已连接正式支付通道，将跳转官方收银台完成一次性全款托管。' : '当前为前端体验版（未接通企业商户后端），点击下方确认付款仅模拟下单与分阶段流程，不会产生真实扣款；正式版由合规支付渠道确认支付与分账。'}</p>
      </section>

      <section class="v9-provider tl-checkout-summary">
        <div class="tl-provider-kv"><span>服务原价</span><b>${money(pricing.original)}</b></div>
        ${pricing.discount > 0 ? `<div class="tl-provider-kv"><span>优惠券抵扣</span><b style="color:#16794c">-${money(pricing.discount)}</b></div>` : ''}
        <div class="tl-provider-kv"><span>阶段金额合计（${pricing.milestones.length} 阶段）</span><b>${money(pricing.milestones.reduce((s, m) => s + m.amount, 0))}</b></div>
        <div class="tl-provider-kv tl-checkout-total"><span>一次性实付款</span><b>${money(pricing.finalPrice)}</b></div>
      </section>
    </div>`;
  };

  /* ==================== 统一订单详情与分阶段交付/确认/异议/评价页（T11 / T12） ==================== */
  PAGES.orderDetail = function () {
    const orderId = pathId(), order = store.skuOrders().find(x => x.id === orderId && (window.__TL.role==='mentor' ? x.providerId===store.auth()?.mentorId : !x.studentId||x.studentId===TL13.studentId()));
    const isMentor = window.__TL?.role === 'mentor';
    if (!order) return page('订单详情', '没有找到这条订单记录。', `<button class="v9-primary" onclick="go('#/${isMentor ? 'mentorOrders' : 'studentOrders'}')">返回订单管理</button>`);
    const milestones = Array.isArray(order.milestones) && order.milestones.length ? order.milestones : store.buildMilestones(order.price, null);
    const done = order.status === 'completed';
    const disputed = order.status === 'disputed';
    const refunded = order.status === 'refunded';
    const created = order.createdAt ? new Date(order.createdAt).toLocaleString('zh-CN', { hour12: false }) : '';
    const statusLabel = { pending: '待辅导者交付', delivered: '已提交交付 · 待学生确认', confirmed: '已确认释放', disputed: '异议暂停中', refunded: '已退款' };
    const existingReview = (window.TongluV12?.reviews?.(order.providerId) || []).find(r => r.orderId === order.id);

    return `<div class="page v9-page tl-market-page tl-order-detail-page">
      <h1>订单详情</h1>
      <section class="tl-order-hero ${done ? 'is-done' : ''}">
        <span class="tl-order-hero-badge">${order.demoPayment ? '体验单 · 未真实扣款' : '合规担保订单'} · 共 ${milestones.length} 阶段</span>
        <h2>${done ? '已完成 · 全部阶段已验收' : disputed ? '争议处理中 · 已暂停放款' : refunded ? '已退款关闭' : '服务进行中'}</h2>
        <p>${milestones.filter(m=>m.status==='confirmed').length} / ${milestones.length} 阶段已验收</p>
        <div class="tl-ms-bar" aria-label="阶段进度">${milestones.map(m => `<span class="tl-ms-seg is-${E(m.status)}" style="width:${m.ratio}%"></span>`).join('')}</div>
      </section>

      ${TL13.snapshot(order)}
      <section class="v9-provider" data-order-milestones>
        <div class="tl-work-heading"><h2>交付进度</h2><button type="button" onclick="tlShowTradeGuide()">交易规则 ›</button></div>
        <div class="tl-ms-list">
          ${milestones.map((m, idx) => {
            const canMentorDeliver = isMentor && m.status === 'pending' && milestones.slice(0, idx).every(prev => prev.status === 'confirmed');
            const canStudentConfirm = !isMentor && m.status === 'delivered';
            const canStudentDispute = !isMentor && (m.status === 'delivered' || m.status === 'pending') && !done && !refunded;
            return `<article class="tl-ms-card is-${E(m.status)}" data-milestone-index="${idx}">
              <div class="tl-ms-card-head">
                <b>第 ${idx + 1} 阶段 · ${TL13.due(m)}${E(m.title)}（${m.ratio}%）</b>
                <strong>${money(m.amount)}</strong>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                <small style="color:var(--ink-2)">${E(m.deliverable)}</small>
                <span class="tl-ms-status is-${E(m.status)}">${E(statusLabel[m.status] || m.status)}</span>
              </div>
              ${m.deliveryNote ? `<p style="margin:4px 0 0;font-size:12.5px;color:var(--ink)"><b>交付记录：</b>${E(m.deliveryNote)}</p>` : ''}
              ${m.disputeReason ? `<p style="margin:4px 0 0;font-size:12.5px;color:#b91c1c"><b>异议说明（已暂停释放）：</b>${E(m.disputeReason)}</p>` : ''}
              ${m.resolutionNote ? `<p style="margin:4px 0 0;font-size:12px;color:var(--brand)"><b>平台裁决：</b>${E(m.resolutionNote)}</p>` : ''}
              ${canMentorDeliver ? `<form class="tl-ms-delivery-form" onsubmit="tlSubmitMilestoneDelivery(event,'${E(order.id)}',${idx})">
                <textarea name="deliveryNote" rows="2" maxlength="400" required placeholder="填写本阶段完成情况、批注文档或交付说明（至少 4 字）"></textarea>
                <button type="submit" class="v9-primary">提交第 ${idx + 1} 阶段交付记录</button>
              </form>` : ''}
              ${!isMentor && (canStudentConfirm || canStudentDispute) ? `<div class="tl-ms-actions">
                ${canStudentConfirm ? `<button type="button" class="v9-primary" onclick="tlConfirmMilestone('${E(order.id)}',${idx})">确认本阶段并释放款项</button>` : ''}
                ${canStudentDispute ? `<button type="button" style="border:1px solid #fca5a5;background:#fff;color:#b91c1c" onclick="tlDisputeMilestone('${E(order.id)}',${idx})">提出异议（暂停放款）</button>` : ''}
              </div>` : ''}
            </article>`;
          }).join('')}
        </div>
        <p class="v9-market-footnote">自动结算保护：时间到不等于无条件打款，必须具备阶段交付凭证且无未决异议才可按约释放。</p>
      </section>

      <article class="v9-provider tl-checkout-goods">
        <div class="tl-checkout-seller">
          <span class="tl-provider-avatar tl-checkout-ava" aria-hidden="true">${E(((isMentor?order.studentName:order.providerName) || '服').slice(0, 1))}</span>
          <div><b>${E(isMentor?order.studentName:order.providerName)}</b><small>${E(order.categoryLabel)}</small></div>
          ${order.skuId&&!isMentor?`<button type="button" class="v9-fav-btn" onclick="go('#/sku/${E(order.skuId)}')">查看商品 ›</button>`:''}
        </div>
        <div class="tl-checkout-item">
          <h2>${E(order.title)}</h2>
          <p>${E(order.deliveryCycle)}</p>
          <div class="tl-checkout-item-price"><b>${money(order.price)}</b><span>× 1 份</span></div>
        </div>
      </article>

      <section class="v9-provider tl-checkout-summary">
        <div class="tl-provider-kv"><span>订单编号</span><b>${E(order.orderNo)}</b></div>
        <div class="tl-provider-kv"><span>支付方式</span><b>${E(order.channelLabel)}${order.demoPayment ? '（流程体验）' : ''}</b></div>
        ${order.discountAmount ? `<div class="tl-provider-kv"><span>优惠券抵扣</span><b>-${money(order.discountAmount)}</b></div>` : ''}
        <div class="tl-provider-kv"><span>实付金额</span><b>${money(order.price)}</b></div>
        ${created ? `<div class="tl-provider-kv"><span>下单时间</span><b>${E(created)}</b></div>` : ''}
        ${order.buyerNote ? `<div class="tl-provider-kv"><span>买家留言</span><b>${E(order.buyerNote)}</b></div>` : ''}
      </section>

      ${!isMentor && done ? `<section class="v9-provider" data-order-review-box>
        <h2>真实订单评价</h2>
        ${existingReview
          ? `<div class="tl-review-item"><div class="tl-review-head"><span>${'★'.repeat(existingReview.rating)}${'☆'.repeat(5 - existingReview.rating)}</span><span class="tl-badge-verified">✓ 已关联本订单</span></div><p>${E(existingReview.content)}</p></div>`
          : `<form class="tl-ms-delivery-form" onsubmit="tlSubmitOrderReview(event,'${E(order.id)}')">
               <label style="font-size:12.5px;color:var(--ink-2)">服务评分 <select name="rating" onchange="tlSetReviewRating(this.value)" style="margin-left:6px;padding:4px 8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">${[5, 4, 3, 2, 1].map(n => `<option value="${n}" ${reviewDraft.rating === n ? 'selected' : ''}>${n} 分</option>`).join('')}</select></label>
               <textarea name="content" rows="3" maxlength="400" minlength="6" required oninput="tlSetReviewDraft(this.value)" placeholder="请围绕实际辅导过程、反馈清晰度与履约体验客观评价（6—400 字，不以录取或获奖结果作为唯一评价依据）">${E(reviewDraft.content)}</textarea>
               <button type="submit" class="v9-primary">提交真实订单评价</button>
             </form>`}
      </section>` : ''}

      <div class="tl-order-detail-actions">
        ${isMentor ? `<button type="button" class="v9-primary tl-market-wide" onclick="TL13.contact('${E(order.id)}')">前往消息联系学生</button>` : `
          <button type="button" onclick="TL13.contact('${E(order.id)}')">联系服务者</button>
          ${done ? `<button type="button" class="v9-primary" onclick="go('#/studentOrders')">返回我的订单</button>` : (!disputed && milestones.length === 1 && milestones[0].status==='delivered' ? `<button type="button" class="v9-primary" onclick="tlConfirmSkuOrder('${E(order.id)}')">确认验收完成</button>` : `<button type="button" onclick="go('#/studentOrders')">返回我的订单</button>`)}
        `}
      </div>
    </div>`;
  };

  /* ==================== 辅导者端商品管理与编辑（支持交付内容与购买须知） ==================== */
  const scopes = { all: '全部', on_shelf: '已上架', off_shelf: '已下架' };
  let shelf = 'all', publisher = '';
  function serviceItem(item) {
    const live = item.status === 'on_shelf', locked = !live && !!item.adminOffShelfReason;
    const slots = Number(item.capacityLeft) || 0;
    const stages = item.milestonesTemplate?.length || 1;
    return `<article class="mp-item" data-sku-id="${E(item.id)}">
      <div class="mp-meta">
        <span>${E(item.categoryLabel)}<i></i>${E(item.discipline)}</span>
        <span class="mp-status ${live?'live':''}">${live?'已上架':locked?'平台下架':'已下架'}</span>
      </div>
      <div class="mp-product">
        ${productCover(item)}
        <div class="mp-info">
          <h2>${E(item.title)}</h2>
          <div class="mp-terms">${stages===1?'单阶段':stages+' 个阶段'} · ${E(item.deliveryCycle)}</div>
          <div class="mp-price"><strong>${money(item.price)}</strong><span>${slots?'剩余 '+slots+' 个名额':'名额已满'}</span></div>
        </div>
      </div>
      ${locked?`<p>下架原因 · ${E(item.adminOffShelfReason)}</p>`:''}
      <footer>
        ${locked?'<button type="button" data-u="help">联系客服</button>':`<button type="button" data-mp="status">${live?'下架':'重新上架'}</button>`}
        <button type="button" data-mp="preview"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>预览</button>
        <button type="button" data-mp="edit"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16 13-13 4 4-13 13H4Zm10-10 4 4"/></svg>编辑</button>
      </footer>
    </article>`;
  }
  PAGES.mentorMarket = function () {
    const a = store.requireMentor(true), items = store.skus().filter(x => !x.example && x.providerId === a.mentorId);
    if (publisher !== a.mentorId) { publisher = a.mentorId; shelf = 'all'; }
    const list = key => key === 'all' ? items : items.filter(x => x.status === key);
    return `<div class="page mp-manage">
      ${tlPublicationTabs('market')}
      <div class="mp-bar">
        <div role="group" aria-label="按上架状态筛选">${Object.entries(scopes).map(([key,label])=>`<button type="button" data-shelf="${key}" aria-pressed="${key===shelf}">${label} <b>${list(key).length}</b></button>`).join('')}</div>
        <button type="button" class="mp-add" onclick="go('#/mentorSku')">＋ 发布服务</button>
      </div>
      ${store.workbench().accepting?'':`<div class="mp-paused">已暂停接单<button type="button" onclick="go('#/mentorMe')">前往个人中心恢复 ›</button></div>`}
      ${list(shelf).map(serviceItem).join('') || `<div class="mp-blank">${icon('goods')}${items.length?'暂无'+scopes[shelf]+'的服务':'还没有发布服务'}</div>`}
    </div>`;
  };
  document.addEventListener('click', event => {
    const button = event.target.closest('.mp-manage [data-shelf],.mp-manage [data-mp]');
    if (!button) return;
    if (button.dataset.shelf) {
      shelf = button.dataset.shelf;
      render();
      document.querySelector('.mp-manage [aria-pressed="true"]')?.focus({preventScroll:true});
      return;
    }
    const id = button.closest('[data-sku-id]').dataset.skuId;
    if (button.dataset.mp === 'status') return tlToggleSku(id);
    go('#/' + (button.dataset.mp === 'preview' ? 'sku' : 'mentorSku') + '/' + encodeURIComponent(id));
  });

  window.tlPeerFavoritesPage = function () {
    const a = store.requireMentor(true), saved = store.peerFavorites();
    const groups = new Map();
    store.skus().filter(x => !x.example && x.providerId !== a.mentorId && (x.status === 'on_shelf' || saved.includes(x.providerId))).forEach(x => { if (!groups.has(x.providerId)) groups.set(x.providerId, []); groups.get(x.providerId).push(x); });
    saved.forEach(id => { if (!groups.has(id)) groups.set(id, []); });
    const rows = [...groups].filter(([id]) => peerView === 'all' || saved.includes(id));
    return page('同行收藏', '收藏感兴趣的同行，查看他们在同路集市发布的服务。', `<div class="v9-multiselect" aria-label="同行展示范围"><button class="${peerView === 'saved' ? 'active' : ''}" onclick="tlPeerView('saved')">我的收藏 · ${saved.length}</button><button class="${peerView === 'all' ? 'active' : ''}" onclick="tlPeerView('all')">发现同行</button></div>${rows.map(([id, items]) => { const legacy = M.providers.find(x => x.id === id), first = items[0], onShelf = items.filter(x => x.status === 'on_shelf'); return `<article class="v9-provider tl-peer-card" data-peer-id="${E(id)}"><div class="tl-sku-meta"><h2>${E(first?.providerName || legacy?.name || '已收藏的同行')}</h2><button class="v9-fav-btn" aria-pressed="${saved.includes(id)}" onclick="tlTogglePeerFavorite('${E(id)}')">${saved.includes(id) ? '取消收藏' : '收藏同行'}</button></div><p>${E(first?.providerBrief || legacy?.brief || '暂无在售服务')}</p>${onShelf.map(item => `<button class="tl-peer-service" data-sku-id="${E(item.id)}" onclick="go('#/sku/${E(item.id)}')"><span><b>${E(item.title)}</b><small>${E(item.categoryLabel)} · ${E(item.discipline)}</small></span><strong>${money(item.price)} ›</strong></button>`).join('') || '<small>这位同行暂未上架服务，你可以保留收藏，稍后再来查看。</small>'}</article>`; }).join('') || (peerView === 'saved' ? empty('还没有收藏同行', '发现同行', "tlPeerView('all')") : empty('暂时没有其他同行上架服务，可以稍后再来查看'))}`);
  };
  window.tlPeerView = function (value) { peerView = value === 'all' ? 'all' : 'saved'; render(); };
  window.tlTogglePeerFavorite = function (providerId) { try { const saved = store.togglePeerFavorite(providerId); render(); toast(saved ? '已收藏同行' : '已取消收藏'); } catch (error) { toast(error.message); } };

  PAGES.mentorSku = function () {
    const a = store.requireMentor(true), skuId = pathId(), item = store.skus().find(x => x.id === skuId && x.providerId === a.mentorId);
    if (skuId && !item) return page('暂时找不到这项服务', '这项服务暂时无法编辑，请返回你的服务列表重新选择。', `<button class="v9-primary" onclick="go('#/mentorMarket')">返回我的服务</button>`);
    const field = (key, title, type = 'text', value = '') => `<label><span>${title}</span><input name="${key}" type="${type}" required value="${E(item?.[key] ?? value)}" ${type === 'number' ? (key === 'price' ? 'min="0" max="100000" step="0.01"' : 'min="0" max="99" step="1"') : 'maxlength="' + (key === 'title' ? 60 : 80) + '"'}></label>`;
    const comps = window.TL_COMPETITIONS?.ITEMS || [];
    const selectedComps = Array.isArray(item?.competitionIds) ? item.competitionIds : [];
    const curLine = item?.businessLine || 'postgrad';
    return `<div class="page mp-editor"><form class="tl-demand-form" onsubmit="tlSaveSku(event)"><input name="id" type="hidden" value="${E(item?.id || '')}">
      <section class="mp-part"><h2>${item?'编辑服务':'发布服务'}</h2>
      <div class="tl-demand-field-grid">${field('title', '服务标题')}
      ${TL13.selector(item)}
      <label><span>学科分类</span><select name="discipline">${store.disciplines.map(x => `<option ${x === (item?.discipline || '通用学科') ? 'selected' : ''}>${E(x)}</option>`).join('')}</select></label>
      ${field('price', '服务价格（元） '+TL13.fee(), 'number')}${field('capacityLeft', '可承接名额', 'number', 1)}
      <input type="hidden" name="status" value="${E(item?.status || 'on_shelf')}"></div>
      <div id="tl-sku-comp-wrap" style="display:${curLine === 'competition' ? 'block' : 'none'};margin-bottom:12px">
        <span class="tl-demand-field-label">关联赛事（竞赛辅导可多选）</span>
        <div class="tl-comp-check-grid">${comps.map(c => `<label class="tl-comp-check-item ${selectedComps.includes(c.id) ? 'is-checked' : ''}"><input type="checkbox" name="competitionIds" value="${E(c.id)}" ${selectedComps.includes(c.id) ? 'checked' : ''} onchange="this.closest('label').classList.toggle('is-checked',this.checked)"><span>${E(c.shortName)}</span></label>`).join('')}</div>
      </div>
      <div class="tl-sku-cover-upload-box">
        <span class="tl-demand-field-label">服务封面（选填）</span>
        <input type="hidden" name="coverImage" id="tl-sku-cover-input" value="${E(item?.coverImage || '')}">
        <div class="tl-avatar-upload-row">
          <span class="tl-sku-cover-thumb" id="tl-sku-cover-preview">${safeMedia(item?.coverImage) ? `<img src="${E(item.coverImage)}" alt="服务封面预览" />` : '<span>默认封面</span>'}</span>
          <label class="v8-proof-upload compact" style="flex:1"><span><b>上传服务封面图</b><small>JPG、PNG 或 WebP</small></span><input type="file" aria-label="上传服务封面图片" accept="image/png,image/jpeg,image/webp" onchange="tlUploadSkuCover(event)" /></label>
          <button type="button" class="v8-proof-remove" id="tl-sku-cover-clear" style="display:${safeMedia(item?.coverImage) ? 'inline-flex' : 'none'}" onclick="tlClearSkuCover()">移除</button>
        </div>
      </div>
      </section>
      <section class="mp-part"><h2>服务内容</h2>
      <label class="tl-demand-textarea-wrap"><span>服务介绍</span><textarea name="subtitle" rows="3" placeholder="介绍适用人群和服务范围" minlength="8" maxlength="500" required>${E(item?.subtitle || '')}</textarea></label>
      <label class="tl-demand-textarea-wrap"><span>交付内容</span><textarea name="deliveryContent" placeholder="例如：简历批注稿、复盘清单" required rows="3" maxlength="1000">${E(item?.deliveryContent || '')}</textarea></label>
      </section>
      ${TL13.editor(item ? store.buildMilestones(item.price, item.milestonesTemplate) : null)}
      <button class="v9-primary tl-market-wide" type="submit">${item?'保存修改':'发布服务'}</button></form></div>`;
  };

  /* ==================== 全局交互处理函数 ==================== */
  window.tlMarketMode = function (mode) {
    filter.mode = ['goods', 'competition', 'providers'].includes(mode) ? mode : 'goods';
    filter.category = 'all';
    render();
  };
  window.tlMarketLine = function (line) {
    tlMarketMode(line === 'competition' ? 'competition' : 'goods');
  };
  window.tlPostgradSub = function (sub) {
    tlMarketMode(sub === 'services' ? 'goods' : 'providers');
  };
  window.tlCompScope = function (scope) {
    filter.compScope = scope === 'saved' ? 'saved' : 'all';
    render();
  };
  window.tlToggleCompetitionFavorite = function (compId) {
    if (!window.TongluV12) return;
    const saved = window.TongluV12.toggleSavedCompetition(compId);
    render();
    toast(saved ? '已收藏赛事' : '已取消赛事收藏');
  };
  window.tlOpenCompDemand = function (compId) {
    const comp = compId ? window.TL_COMPETITIONS?.byId(compId) : null;
    window.TongluV12?.setAiDemandDraft?.({
      businessLine: 'competition',
      categories: ['科研竞赛规划（保研延伸）'],
      discipline: comp?.categories?.includes('计算机类') ? '计算机类' : comp?.categories?.includes('数学统计类') ? '数理统计' : comp?.categories?.includes('经管财经类') ? '经管类' : '通用学科',
      competitionId: comp?.id || '',
      description: comp ? `希望寻找熟悉「${comp.name}」的竞赛辅导教练，帮助梳理选题方向、备赛分工与作品打磨计划。` : '希望寻找竞赛辅导教练，帮助梳理参赛方向、备赛节奏与作品表达。',
      expectedTime: ''
    });
    go('#/studentDemand');
  };
  window.tlComposeForCompetition = function (compId) {
    window.__TL_COMPOSE_PRESET = { category: '竞赛经验', linkedCompetitionId: compId };
    go('#/communityCompose');
  };
  window.tlReportProvider = function (providerId) {
    const reason = window.prompt('请填写需要平台核查的问题（例如：资质存疑、夸大宣传、站外引流等）：', '希望平台核查该辅导者展示资质的真实性');
    if (reason === null) return;
    const text = String(reason || '').trim();
    if (text.length < 4) { toast('请至少填写 4 字说明'); return; }
    try {
      const key = 'tonglu-admin-safety-v1';
      const rows = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(rows)) {
        const p = store.providers({ includeIds: [providerId], includeAll: true }).find(x => x.id === providerId);
        rows.unshift({
          id: 'CLUE-MENTOR-' + Date.now().toString(36).toUpperCase().slice(-5),
          chatId: '',
          providerId,
          providerName: p?.name || providerId,
          studentName: window.__TL?.bg?.name || '同路学生',
          risk: 'medium',
          source: 'user_report',
          sourceLabel: '主页举报',
          type: '辅导者资质/主页举报',
          status: 'pending',
          hitSummary: text.slice(0, 180),
          officialHint: '',
          contextSnippet: [{ index: 0, who: 'student', sender: '学生举报', text, at: new Date().toISOString(), flagged: true }],
          attachment: null,
          liveSync: true,
          createdAt: new Date().toISOString(),
          slaMinutes: 60,
          decision: null,
          appeal: null
        });
        localStorage.setItem(key, JSON.stringify(rows.slice(0, 80)));
      }
      toast('已提交至平台审核与售后队列，感谢反馈');
    } catch (_) { toast('提交失败，请稍后重试'); }
  };
  window.tlOpenSavedProviders = function () {
    Object.assign(filter, { mode: 'providers', category: 'all', discipline: '全部', q: '' });
    S.providerView = 'saved';
    go('#/providers');
  };
  window.tlMarketFilter = function (key, value) {
    if (key === 'category' && value !== 'all' && !studentCategories(filter.mode).includes(value)) {
      if (value === 'research_ext' || value === 'competition_coaching') filter.mode = 'competition';
      else if (store.goodsCategoryIds.includes(value) || value === 'guidance') filter.mode = 'goods';
      else return;
    }
    if (key in filter) { filter[key] = value; render(); }
  };
  window.tlMarketSearch = function (event) { event.preventDefault(); filter.q = event.target.elements.q.value; render(); };
  window.tlMarketReset = function () {
    Object.assign(filter, { category: 'all', discipline: '全部', compCategory: '全部', compMajor: '全部', compScope: 'all', q: '' });
    S.providerView = 'all';
    render();
  };
  window.tlConsultProvider = function (providerId) {
    if (window.__TL?.role !== 'student') return;
    if (!store.providerAccepting(providerId)) { toast('这位辅导者已暂停接单，你可以先收藏，稍后再来咨询'); render(); return; }
    const info = store.providers({ includeAll: true, includeIds: [providerId] }).find(x => x.id === providerId);
    if (!info) { toast('暂时找不到这位辅导者，请刷新后重试'); render(); return; }
    let p = M.providers.find(x => x.id === providerId);
    if (!p) { p = { id: info.id, name: info.name, brief: info.brief, tags: info.categoryLabels, services: info.allSkus.map(s => ({ name: s.title, desc: s.subtitle, price: s.price })), capacity: { u: 2, l: 0, h: 0 } }; M.providers.push(p); }
    else { p.name = info.name; p.brief = info.brief; }
    window.startTongluConsult(providerId);
  };
  window.tlSaveSku = function (event) {
    event.preventDefault();
    try {
      const fd = new FormData(event.target);
      const data = Object.fromEntries(fd);
      Object.assign(data, TL13.skuPlan(event.target,fd));
      store.upsertSku(data);
      if (!data.id) shelf = 'all';
      go('#/mentorMarket');
      toast('商品已保存');
    } catch (error) { toast(error.message); }
  };
  window.tlToggleSku = function (skuId) {
    const item = store.skus().find(x => x.id === skuId && x.providerId === store.auth()?.mentorId);
    if (!item || document.querySelector('.mp-confirm')) return;
    const remove = item.status === 'on_shelf', label = remove ? '下架' : '重新上架';
    const dialog = document.createElement('dialog');
    dialog.className = 'mp-confirm';
    dialog.setAttribute('aria-labelledby', 'mp-question');
    dialog.innerHTML = `<form method="dialog"><strong id="mp-question">确认${label}这项服务？</strong>
      <p>${E(item.title)}</p><small>${remove?'学生将无法再购买，已有订单不受影响。':'上架后，学生可在集市看到这项服务。'}</small>
      <div><button value="cancel" autofocus>取消</button><button value="yes" class="${remove?'remove':''}">确认${label}</button></div></form>`;
    document.body.append(dialog);
    const dismiss = () => dialog.close('cancel');
    window.addEventListener('hashchange', dismiss);
    dialog.addEventListener('close', () => {
      window.removeEventListener('hashchange', dismiss);
      dialog.remove();
      if (dialog.returnValue !== 'yes') return;
      try {
        const app = document.getElementById('app'), top = app.scrollTop;
        store.setSkuStatus(skuId, remove ? 'off_shelf' : 'on_shelf');
        render();
        app.scrollTop = top;
        toast('服务已' + label);
      } catch (error) { toast(error.message); }
    }, {once:true});
    dialog.showModal();
  };
  window.tlConsultSku = function (skuId) {
    if (window.__TL?.role !== 'student') return;
    const item = store.skus().find(x => x.id === skuId && x.status === 'on_shelf' && x.capacityLeft > 0 && store.providerAccepting(x.providerId));
    if (!item) { toast('服务暂不可咨询，请查看是否暂停接单、下架或名额已满'); render(); return; }
    let p = M.providers.find(x => x.id === item.providerId);
    if (!p) { p = { id: item.providerId, name: item.providerName, brief: item.providerBrief, tags: [], services: [], capacity: { u: 0, l: 0, h: 0 } }; M.providers.push(p); }
    p.services = [{ name: item.title, desc: item.subtitle, price: item.price }]; p.capacity = { u: item.capacityLeft, l: 0, h: 0 };
    window.startTongluConsult(item.providerId);
    const chat = window.__TL.consults().find(c => c.providerId === item.providerId);
    if (chat) { chat.skuId = item.id; chat.skuSnapshot = { ...item }; try { localStorage.setItem('tonglu-v4-local-consultations', JSON.stringify(window.__TL.consults())); } catch (_) { toast('本机咨询保存失败'); } }
  };
  const originalStartConsult = window.startTongluConsult;
  window.startTongluConsult = function (providerId) {
    if (!store.providerAccepting(providerId)) { toast('这位辅导者已暂停接单，你可以先收藏，稍后再来咨询'); return; }
    return originalStartConsult(providerId);
  };
  window.tlOpenOrderPay = function (skuId) {
    if (window.__TL?.role !== 'student') { toast('请先切换到学生身份下单'); return; }
    checkoutState.note = '';
    checkoutState.busy = false;
    checkoutState.couponId = '';
    checkoutState.milestonePreset = 0;
    checkoutState.submitToken = 'sub-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    go('#/orderPay/' + encodeURIComponent(skuId));
  };
  window.tlSelectCheckoutCoupon = function (couponId) { checkoutState.couponId = couponId || ''; render(); };
  window.tlSelectPayChannel = function (channel) { if (['wechat', 'alipay'].includes(channel)) { checkoutState.channel = channel; render(); } };
  window.tlSetCheckoutNote = function (value) { checkoutState.note = String(value || '').slice(0, 300); };
  window.tlSubmitOrderPay = async function (skuId) {
    if (window.__TL?.role !== 'student' || checkoutState.busy) return;
    const item = store.skus().find(x => !x.example && x.id === skuId && x.status === 'on_shelf');
    if (!item) { toast('该商品已下架或不存在'); render(); return; }
    checkoutState.busy = true; render();
    let navigated = false;
    try {
      const pricing = checkoutPricing(item);
      const payResult = {ok:true,mode:'demo',tradeNo:'DEMO-'+Date.now()};
      if (!payResult?.ok) throw new Error(payResult?.message || '支付未完成，订单未扣款，请重试');
      const order = store.createSkuOrder(item.id, {
        channel: checkoutState.channel,
        note: checkoutState.note,
        studentName: window.__TL?.bg?.name || '同路同学',
        tradeNo: payResult.tradeNo,
        demoPayment: payResult.mode !== 'live',
        couponId: checkoutState.couponId,
        submitToken: checkoutState.submitToken
      });
      let p = M.providers.find(x => x.id === item.providerId);
      if (!p) { p = { id: item.providerId, name: item.providerName, brief: item.providerBrief, tags: [], services: [{ name: item.title, desc: item.subtitle, price: item.price }], capacity: { u: item.capacityLeft, l: 0, h: 0 } }; M.providers.push(p); }
      const consults = window.__TL.consults();
      let chat = consults.find(c => c.providerId === item.providerId);
      if (!chat) { chat = { id: 'chat-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7), providerId: item.providerId, studentName: order.studentName, entries: [], updatedAt: order.createdAt }; consults.unshift(chat); }
      chat.skuId = item.id; chat.skuSnapshot = { ...item }; chat.orderId = order.id;
      chat.entries = Array.isArray(chat.entries) ? chat.entries : [];
      chat.entries.push({ who: 'system', text: `已拍下服务「${item.title}」（${money(order.price)} · ${order.milestones.length} 阶段结算 · ${order.channelLabel}${order.demoPayment ? ' · 体验单' : ''}）`, at: order.createdAt });
      chat.updatedAt = order.createdAt;
      try { localStorage.setItem('tonglu-v4-local-consultations', JSON.stringify(consults.slice(0, 60))); } catch (_) {}
      checkoutState.note = '';
      checkoutState.couponId = '';
      checkoutState.submitToken = '';
      toast(order.demoPayment ? '已模拟一次付全款（未真实扣款）' : '付款成功');
      navigated = true;
      go('#/orderDetail/' + encodeURIComponent(order.id));
    } catch (error) {
      toast(error.message || '下单未能完成，请重试');
    } finally {
      checkoutState.busy = false;
      if (!navigated) render();
    }
  };
  window.tlSubmitMilestoneDelivery = function (event, orderId, idx) {
    event.preventDefault();
    try {
      const note = event.target.elements.deliveryNote.value;
      store.submitMilestoneDelivery(orderId, idx, note);
      toast(`第 ${idx + 1} 阶段交付记录已提交，等待学生确认`);
      render();
    } catch (error) { toast(error.message); }
  };
  window.tlConfirmMilestone = function (orderId, idx) {
    try {
      store.confirmMilestone(orderId, idx);
      toast(`第 ${idx + 1} 阶段已确认释放`);
      render();
    } catch (error) { toast(error.message); }
  };
  window.tlDisputeMilestone = function (orderId, idx) {
    const reason = window.prompt('请填写本阶段异议原因（提交后将立即暂停该阶段款项释放并转交平台处理）：', '本阶段交付内容与约定范围存在差异，希望核实协商');
    if (reason === null) return;
    try {
      store.disputeMilestone(orderId, idx, reason);
      toast('已提交异议并暂停该阶段放款，平台将介入核查');
      render();
    } catch (error) { toast(error.message); }
  };
  window.tlSetReviewDraft = function (value) { reviewDraft.content = String(value || '').slice(0, 400); };
  window.tlSetReviewRating = function (value) { reviewDraft.rating = Math.max(1, Math.min(5, Number(value) || 5)); };
  window.tlSubmitOrderReview = function (event, orderId) {
    event.preventDefault();
    try {
      const fd = new FormData(event.target);
      window.TongluV12.submitOrderReview({
        orderId,
        rating: Number(fd.get('rating') || 5),
        content: String(fd.get('content') || ''),
        studentName: window.__TL?.bg?.name || '同路同学'
      });
      reviewDraft = { rating: 5, content: '' };
      toast('真实订单评价已发布，已同步至同路前辈主页');
      render();
    } catch (error) { toast(error.message); }
  };
  window.tlConfirmSkuOrder = function (orderId) {
    try {
      store.confirmSkuOrder(orderId);
      toast('已确认验收，订单已完成');
      render();
    } catch (error) { toast(error.message); }
  };
  window.tlConsultOrderProvider = function (orderId) {
    const order = store.skuOrders().find(x => x.id === orderId);
    if (!order) { toast('没有找到该订单'); return; }
    let p = M.providers.find(x => x.id === order.providerId);
    if (!p) { p = { id: order.providerId, name: order.providerName, brief: order.providerBrief || order.categoryLabel, tags: [], services: [{ name: order.title, desc: order.subtitle || '', price: order.price }], capacity: { u: 1, l: 0, h: 0 } }; M.providers.push(p); }
    window.startTongluConsult(order.providerId);
  };
  window.tlUploadSkuCover = function (event) {
    const input = event.target, f = input && input.files && input.files[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { toast('图片不能超过 5 MB'); input.value = ''; return; }
    if (!/^image\/(png|jpeg|webp)$/i.test(f.type) && !/\.(png|jpe?g|webp)$/i.test(f.name)) { toast('请上传 JPG、PNG 或 WEBP 图片'); input.value = ''; return; }
    const reader = new FileReader();
    reader.onload = function () {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) { toast('图片读取失败'); return; }
      const img = new Image();
      img.onload = function () {
        let dataUrl = raw;
        try {
          const max = 480, ratio = Math.min(1, max / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * ratio)), h = Math.max(1, Math.round(img.height * ratio));
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          dataUrl = c.toDataURL('image/jpeg', 0.82);
        } catch (_) {}
        if (dataUrl.length > 350000) { toast('图片体积过大，请换一张更小的图片'); return; }
        const hidden = document.getElementById('tl-sku-cover-input');
        const preview = document.getElementById('tl-sku-cover-preview');
        const clearBtn = document.getElementById('tl-sku-cover-clear');
        if (hidden) hidden.value = dataUrl;
        if (preview) preview.innerHTML = `<img src="${E(dataUrl)}" alt="服务封面预览" />`;
        if (clearBtn) clearBtn.style.display = 'inline-flex';
        toast('封面图已加载，提交后生效');
      };
      img.onerror = function () { toast('无法解析该图片文件'); };
      img.src = raw;
    };
    reader.readAsDataURL(f);
  };
  window.tlClearSkuCover = function () {
    const hidden = document.getElementById('tl-sku-cover-input');
    const preview = document.getElementById('tl-sku-cover-preview');
    const clearBtn = document.getElementById('tl-sku-cover-clear');
    if (hidden) hidden.value = '';
    if (preview) preview.innerHTML = '<span>默认封面</span>';
    if (clearBtn) clearBtn.style.display = 'none';
    toast('已恢复默认分类封面');
  };
  window.tlDrawerUnfavMentor = function (id) {
    if (typeof toggleMentorFavorite === 'function') toggleMentorFavorite(id);
    window.tlOpenFavDrawer();
  };
  window.tlDrawerUnfavComp = function (id) {
    window.TongluV12?.toggleSaveCompetition?.(id);
    render();
    window.tlOpenFavDrawer();
  };
  window.tlOpenFavDrawer = function () {
    document.getElementById('tl-fav-drawer-modal')?.remove();
    const savedMentorIds = savedMentorList();
    const savedPeople = store.providers({ includeIds: savedMentorIds, includeAll: true }).filter(p => savedMentorIds.includes(p.id));
    const savedSkus = store.skus().filter(x => !x.example && x.status === 'on_shelf' && savedMentorIds.includes(x.providerId));
    const savedCompIds = window.TongluV12?.savedCompetitions?.() || [];
    const savedComps = savedCompIds.map(cid => window.TL_COMPETITIONS?.byId(cid)).filter(Boolean);
    const totalCount = savedPeople.length + savedComps.length;
    const modal = document.createElement('div');
    modal.id = 'tl-fav-drawer-modal';
    modal.className = 'tl-demand-modal-backdrop';
    modal.innerHTML = `<section class="tl-demand-modal tl-fav-drawer" role="dialog" aria-modal="true" aria-labelledby="tl-fav-drawer-title">
      <button type="button" class="tl-demand-modal-close" aria-label="关闭" onclick="document.getElementById('tl-fav-drawer-modal')?.remove()">×</button>
      <h2 id="tl-fav-drawer-title">我的收藏（${totalCount}）</h2>
      <p class="tl-fav-drawer-sub">集中查看已收藏同路前辈、对应在售服务与关注竞赛，点击即可查看详情或发起咨询。</p>
      <div class="tl-fav-drawer-body">
        <div class="tl-fav-drawer-sec">
          <h3>已收藏同路前辈（${savedPeople.length}）</h3>
          ${savedPeople.length ? savedPeople.map(p => `<div class="tl-fav-drawer-row">
            <div class="tl-fav-drawer-avatar">${portrait(p)}</div>
            <div class="tl-fav-drawer-info"><b>${E(p.name)}</b><small>${E(p.competitiveness || shortCredentials(p))}</small></div>
              ${window.TL13?.follow(p.id)||''}
            <div class="tl-fav-drawer-btns">
              <button type="button" onclick="document.getElementById('tl-fav-drawer-modal')?.remove();tlMarketOpen('#/providerDetail/${encodeURIComponent(p.id)}')">主页</button>
              <button type="button" class="v9-primary" ${p.accepting ? '' : 'disabled'} onclick="document.getElementById('tl-fav-drawer-modal')?.remove();tlConsultProvider('${E(p.id)}')">咨询</button>
              <button type="button" class="tl-fav-drawer-remove" aria-label="取消收藏 ${E(p.name)}" title="取消收藏" onclick="tlDrawerUnfavMentor('${E(p.id)}')">×</button>
            </div>
          </div>`).join('') : '<p class="tl-fav-drawer-empty">还没有收藏同路前辈，在「同路前辈」卡片点击「♡ 收藏」即可加入。</p>'}
        </div>
        ${savedSkus.length ? `<div class="tl-fav-drawer-sec">
          <h3>收藏同路前辈的在售服务（${savedSkus.length}）</h3>
          ${savedSkus.slice(0, 6).map(s => `<button type="button" class="tl-peer-service" onclick="document.getElementById('tl-fav-drawer-modal')?.remove();tlMarketOpen('#/sku/${E(s.id)}')"><span><b>${E(s.title)}</b><small>${E(s.providerName)} · ${E(s.categoryLabel)}</small></span><strong>${money(s.price)} ›</strong></button>`).join('')}
        </div>` : ''}
        <div class="tl-fav-drawer-sec">
          <h3>已收藏赛事（${savedComps.length}）</h3>
          ${savedComps.length ? savedComps.map(c => `<div class="tl-fav-drawer-row">
            <div class="tl-fav-drawer-info"><b>${E(c.shortName)}</b><small>${E(c.categories.join(' · '))}</small></div>
            <div class="tl-fav-drawer-btns">
              <button type="button" onclick="document.getElementById('tl-fav-drawer-modal')?.remove();tlMarketOpen('#/competition/${encodeURIComponent(c.id)}')">查看赛事 ›</button>
              <button type="button" class="tl-fav-drawer-remove" aria-label="取消收藏 ${E(c.shortName)}" title="取消收藏" onclick="tlDrawerUnfavComp('${E(c.id)}')">×</button>
            </div>
          </div>`).join('') : '<p class="tl-fav-drawer-empty">暂未收藏竞赛，可在「竞赛辅导」中关注目标赛事。</p>'}
        </div>
      </div>
    </section>`;
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
    (document.querySelector('.screen') || document.body).appendChild(modal);
  };
  window.tlShowTradeGuide = function () {
    document.getElementById('tl-trade-guide-modal')?.remove();
    const modal = document.createElement('div');
    modal.id = 'tl-trade-guide-modal';
    modal.className = 'tl-demand-modal-backdrop';
    modal.innerHTML = `<section class="tl-demand-modal" role="dialog" aria-modal="true" aria-labelledby="tl-trade-title">
      <button type="button" class="tl-demand-modal-close" aria-label="关闭" onclick="document.getElementById('tl-trade-guide-modal')?.remove()">×</button>
      <h2 id="tl-trade-title">统一订单与分阶段结算指南</h2>
      <div class="tl-demand-detail-description"><b>学生购买指南</b><p>1. 确认服务范围、交付物与 1—4 个结算节点。<br>2. 一次性支付全款进入担保托管（体验态不扣款）。<br>3. 查看辅导者提交的阶段完成记录与交付凭证。<br>4. 满意则确认释放阶段款；如有问题可立即提出异议暂停放款。<br>5. 全部阶段完成后释放尾款并提交真实订单评价。</p></div>
      <div class="tl-demand-detail-description"><b>辅导者接单指南</b><p>1. 沟通明确服务范围、周期与各阶段比例（合计 100%）。<br>2. 待学生确认方案并付款后按阶段推进服务。<br>3. 每完成一阶段及时提交完成记录与交付凭证。<br>4. 仅在达到条件并经确认（或确认期无异议）后释放款项，争议期间暂停结算。</p></div>
      <button type="button" class="tl-demand-primary full" onclick="document.getElementById('tl-trade-guide-modal')?.remove()">我知道了</button>
    </section>`;
    modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
    (document.querySelector('.screen') || document.body).appendChild(modal);
  };

  /* ==================== 底部固定操作栏（SKU 咨询/购买、同路前辈咨询、分阶段下单） ==================== */
  const originalActionbarForPay = actionbar;
  actionbar = function (name) {
    if (name === 'sku' && window.__TL?.role === 'student') {
      const item = store.skus().find(x => !x.example && x.id === pathId() && x.status === 'on_shelf');
      if (!item) return '';
      const available = item.capacityLeft > 0 && store.providerAccepting(item.providerId);
      return `<div class="tl-sku-buy-bar tl-ui2-sticky"><button type="button" class="tl-sku-chat-btn" ${available ? '' : 'disabled'} onclick="tlConsultSku('${E(item.id)}')">咨询此服务</button><button type="button" class="v9-primary tl-sku-buy-btn" ${available ? '' : 'disabled'} onclick="tlOpenOrderPay('${E(item.id)}')">${available ? '立即购买 · ' + money(item.price) : store.providerAccepting(item.providerId) ? '名额已满' : '暂停接单'}</button></div>`;
    }
    if (name === 'providerDetail' && window.__TL?.role === 'student') {
      const p = profileFor(pathId());
      return p ? `<div class="tl-ui2-profile-action"><button type="button" class="v9-primary tl-market-wide" ${p.accepting ? '' : 'disabled'} onclick="tlConsultProvider('${E(p.id)}')">${p.accepting ? '向 TA 发起一对一咨询' : '服务者已暂停接单'}</button></div>` : '';
    }
    if (name === 'orderPay' && window.__TL?.role === 'student') {
      const item = store.skus().find(x => !x.example && x.id === pathId() && x.status === 'on_shelf');
      if (!item) return '';
      const available = item.capacityLeft > 0 && store.providerAccepting(item.providerId);
      const isLive = false;
      const pricing = checkoutPricing(item);
      return `<div class="tl-checkout-bar"><div class="tl-checkout-bar-price"><small>一次性实付</small><strong>${money(pricing.finalPrice)}</strong></div><button type="button" class="v9-primary tl-checkout-submit" ${available && !checkoutState.busy ? '' : 'disabled'} onclick="tlSubmitOrderPay('${E(item.id)}')">${checkoutState.busy ? '正在提交…' : available ? (isLive ? '确认方案并付款' : '确认方案并付款（体验）') : '暂不可下单'}</button></div>`;
    }
    return originalActionbarForPay(name);
  };

  NAV.sku = { title: '服务详情' };
  NAV.competition = { title: '赛事详情' };
  NAV.providerDetail = { title: '同路前辈主页' };
  NAV.orderPay = { title: '确认服务方案' };
  NAV.orderDetail = { title: '订单详情' };
  NAV.mentorMarket = { title: '发布中心' };
  NAV.mentorSku = { title: '服务设置' };

  try {
    store.skus().forEach(item => { if (!M.providers.some(p => p.id === item.providerId)) M.providers.push({ id: item.providerId, name: item.providerName, brief: item.providerBrief, tags: [], services: [{ name: item.title, desc: item.subtitle, price: item.price }], capacity: { u: item.capacityLeft, l: 0, h: 0 } }); });
    store.providers({ includeAll: true }).forEach(info => { if (!M.providers.some(p => p.id === info.id)) M.providers.push({ id: info.id, name: info.name, brief: info.brief, tags: info.categoryLabels, services: info.allSkus.map(s => ({ name: s.title, desc: s.subtitle, price: s.price })), capacity: { u: 2, l: 0, h: 0 } }); });
  } catch (error) { toast(error.message); }

  window.addEventListener('storage', event => {
    const watched = [
      presenceKey,
      ...Object.values(store.KEYS),
      ...Object.values(window.TongluV12?.KEYS || {}),
      'tonglu-admin-announcements-v1',
      'tonglu-admin-content-v1',
      'tonglu-v4-local-consultations'
    ];
    if (!event.key || watched.includes(event.key)) { try { render(); } catch (_) {} }
  });
})();
