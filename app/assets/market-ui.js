/* 同路集市 V1.2：保研辅导（先选人）与竞赛辅导（先选赛）分流、赛事详情、四层信任辅导者主页、统一分阶段结算与真实评价。 */
(function () {
  'use strict';
  const store = window.TongluMarket, E = value => escapeTL(String(value ?? ''));
  const filter = { line: 'postgrad', subView: 'mentors', category: 'all', discipline: '全部', compCategory: '全部', compMajor: '全部', compScope: 'all', q: '' };
  const checkoutState = { channel: 'wechat', note: '', busy: false, couponId: '', milestonePreset: 0, submitToken: '' };
  const goodsCats = store.categories.filter(c => c.kind === 'goods');
  const providerCats = store.categories.filter(c => c.kind === 'provider');
  let peerView = 'saved';
  let lastTrackedProfile = '', lastTrackedSku = '';
  let reviewDraft = { rating: 5, content: '' };

  window.tlPublicationTabs = active => `<nav class="tl-publication-tabs" aria-label="发布内容"><button class="${active === 'market' ? 'active' : ''}" aria-current="${active === 'market' ? 'page' : 'false'}" onclick="go('#/mentorMarket')">同路集市</button><button class="${active === 'demands' ? 'active' : ''}" aria-current="${active === 'demands' ? 'page' : 'false'}" onclick="go('#/mentorDemands')">学生需求</button></nav>`;
  const pathId = () => decodeURIComponent(location.hash.split('/')[2] || '');
  const money = value => '¥' + Number(value || 0).toFixed(2).replace(/\.00$/, '');
  const empty = (text, action = '', handler = '') => `<div class="v9-empty"><b>${E(text)}</b>${action ? `<p><button type="button" onclick="${handler}">${E(action)}</button></p>` : ''}</div>`;
  const page = (title, desc, body) => `<div class="page v9-page tl-market-page"><h1>${E(title)}</h1>${desc ? `<p class="v9-market-lead">${E(desc)}</p>` : ''}${body}</div>`;

  function buttons(key, values, label) {
    return `<div class="v9-multiselect" role="group" aria-label="${E(label || '筛选')}">${values.map(v => `<button type="button" aria-pressed="${filter[key] === v.id}" class="${filter[key] === v.id ? 'active' : ''}" onclick="tlMarketFilter('${key}','${E(v.id)}')">${E(v.label)}</button>`).join('')}</div>`;
  }

  function mentorVerification(providerId) {
    try {
      const rows = JSON.parse(localStorage.getItem(store.KEYS.accounts) || '[]');
      const profile = Array.isArray(rows) ? rows.find(x => x && x.mentorId === providerId)?.profile : null;
      return profile ? store.normalizeVerifications(profile) : null;
    } catch (_) { return null; }
  }

  function verifiedTag(providerId, mode = 'summary') {
    const v = mentorVerification(providerId);
    if (!v) return '<span class="tl-badge-self">辅导者自述</span>';
    if (mode === 'postgrad') {
      if (v.postgrad?.status === 'verified') return '<span class="tl-badge-verified" title="平台已核验学历/升学材料">✓ 学历已核验</span>';
      if (v.identity?.status === 'verified') return '<span class="tl-badge-verified">✓ 身份已核验</span>';
      return '<span class="tl-badge-self">辅导者自述</span>';
    }
    if (mode === 'competition') {
      const tags = [];
      if (v.competitionAward?.status === 'verified') tags.push('<span class="tl-badge-verified">✓ 个人获奖已核验</span>');
      if (v.mentoringCases?.status === 'verified') tags.push('<span class="tl-badge-verified">✓ 指导案例已核验</span>');
      if (!tags.length && v.identity?.status === 'verified') tags.push('<span class="tl-badge-verified">✓ 身份已核验</span>');
      return tags.length ? tags.join(' ') : '<span class="tl-badge-self">辅导者自述</span>';
    }
    if (v.postgrad?.status === 'verified' || v.identity?.status === 'verified' || v.competitionAward?.status === 'verified') {
      const label = v.postgrad?.status === 'verified' ? '✓ 已核验' : v.competitionAward?.status === 'verified' ? '✓ 获奖已核验' : '✓ 身份已核验';
      return `<span class="tl-verified-pill tl-badge-verified">${label}</span>`;
    }
    return '<span class="tl-badge-self">辅导者自述</span>';
  }

  function compName(id) {
    return window.TL_COMPETITIONS?.byId(id)?.shortName || window.TL_COMPETITIONS?.byId(id)?.name || id;
  }

  function card(item, owner) {
    const offNote = owner && item.adminOffShelfReason ? `<p class="v9-market-footnote" style="color:var(--danger,#d93f3f)">平台下架说明：${E(item.adminOffShelfReason)}</p>` : '';
    const lineTag = item.businessLine === 'competition'
      ? '<span class="tl-badge-line is-comp">竞赛辅导</span>'
      : '<span class="tl-badge-line">保研辅导</span>';
    const msCount = Array.isArray(item.milestonesTemplate) && item.milestonesTemplate.length > 1 ? ` · 支持 ${item.milestonesTemplate.length} 阶段结算` : '';
    const compTags = Array.isArray(item.competitionIds) && item.competitionIds.length
      ? `<div class="tl-provider-tags">${item.competitionIds.map(cid => `<span>${E(compName(cid))}</span>`).join('')}</div>` : '';
    return `<article class="v9-provider tl-sku-card" data-sku-id="${E(item.id)}">
      <div class="tl-sku-meta"><span>${E(item.categoryLabel)}</span><small>${E(item.discipline)}${msCount}${item.featured ? ' · 平台精选' : ''}</small></div>
      <h2>${E(item.title)}</h2><p>${E(item.subtitle)}</p>
      ${compTags}
      <div class="tl-sku-delivery">${lineTag} ${E(item.deliveryCycle)} · ${E(item.serviceMode)}</div>
      <div class="tl-sku-provider">${E(item.providerName)} · ${E(item.providerType)} ${verifiedTag(item.providerId)}</div>
      ${offNote}
      <div class="tl-sku-footer"><b>${money(item.price)}</b><small>${owner ? (item.status === 'on_shelf' ? '已上架' : item.adminOffShelfReason ? '平台下架' : '已下架') : !store.providerAccepting(item.providerId) ? '暂停接单' : item.capacityLeft > 0 ? '剩余 ' + item.capacityLeft + ' 个名额' : '暂满'}</small></div>
      <div class="v9-provider-actions">${owner ? `<button onclick="go('#/mentorSku/${E(item.id)}')">编辑商品</button><button onclick="go('#/sku/${E(item.id)}')">查看学生端展示</button><button class="v9-primary" onclick="tlToggleSku('${E(item.id)}')">${item.status === 'on_shelf' ? '下架' : '上架'}</button>` : `<button class="v9-primary" onclick="go('#/sku/${E(item.id)}')">查看服务详情 ›</button>`}</div>
    </article>`;
  }

  function providerCard(p, contextLine = 'postgrad') {
    const saved = isMentorSaved(p.id);
    const desc = contextLine === 'competition'
      ? (p.competitionTracks || p.personalAwards || p.bio || '围绕竞赛备赛路线、作品打磨与答辩表达提供专项辅导。')
      : (p.summerCamp || p.preAdmission || p.specialty || p.bio || '围绕真实经历提供保研申请准备与规划建议。');
    const lineSkus = contextLine === 'competition' ? (p.competitionSkus.length ? p.competitionSkus : p.allSkus) : (p.postgradSkus.length ? p.postgradSkus : p.allSkus);
    const minP = lineSkus.length ? Math.min(...lineSkus.map(s => s.price)) : p.minPrice;
    const priceNote = minP !== null && minP !== undefined ? `参考 ${money(minP)} 起` : '按需沟通方案';
    const reviewText = p.reviewCount > 0 ? `真实评价 ${p.avgRating} 分（${p.reviewCount} 条）` : (p.completedOrderCount > 0 ? `已完成 ${p.completedOrderCount} 单` : '暂无完成订单评价');
    const compChips = contextLine === 'competition' && p.competitionIds.length
      ? p.competitionIds.slice(0, 3).map(cid => `<span class="is-category">${E(compName(cid))}</span>`).join('')
      : p.categoryLabels.slice(0, 3).map(label => `<span class="is-category">${E(label)}</span>`).join('');
    return `<article class="v9-provider tl-provider-card" data-provider-id="${E(p.id)}">
      <div class="tl-provider-head">
        <span class="tl-provider-avatar" aria-hidden="true">${E((p.name || '服').slice(0, 1))}</span>
        <div class="tl-provider-identity">
          <div class="tl-provider-title"><h2>${E(p.name)}</h2>${verifiedTag(p.id, contextLine)}<span class="tl-provider-status ${p.accepting ? 'is-open' : 'is-paused'}">${p.accepting ? '可接单' : '暂停接单'}</span></div>
          <p class="tl-provider-brief">${E(p.brief)}</p>
        </div>
      </div>
      <p class="tl-provider-bio">${E(desc)}</p>
      <div class="tl-provider-tags">
        ${compChips}
        <span>${E(p.discipline)}</span>
        ${p.teachingYears ? `<span>辅导 ${E(p.teachingYears)}</span>` : ''}
      </div>
      <div class="tl-provider-meta"><span>${E(priceNote)}</span><small>${E(reviewText)}</small></div>
      <div class="v9-provider-actions">
        <button type="button" class="v9-fav-btn ${saved ? 'is-saved' : ''}" aria-pressed="${saved}" onclick="toggleMentorFavorite('${E(p.id)}')">${saved ? '♥ 已收藏' : '♡ 收藏'}</button>
        <button type="button" onclick="go('#/providerDetail/${encodeURIComponent(p.id)}')">查看主页</button>
        <button type="button" class="v9-primary" ${p.accepting ? '' : 'disabled'} onclick="tlConsultProvider('${E(p.id)}')">${p.accepting ? '发起咨询 ›' : '暂停接单'}</button>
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
        <button type="button" class="v9-primary" onclick="go('#/competition/${encodeURIComponent(comp.id)}')">查看赛事与教练 ›</button>
      </div>
    </article>`;
  }

  function student() {
    if (window.__TL?.role !== 'student') return page('同路集市', '请选择学生身份浏览保研辅导与竞赛辅导服务。', `<button class="v9-primary" onclick="go('#/choose')">选择身份</button>`);
    const isCompLine = filter.line === 'competition';
    const q = filter.q.trim().toLowerCase();
    const saved = S.providerView === 'saved';

    const modeSwitcher = `<nav class="tl-market-mode-tabs" role="tablist" aria-label="同路集市业务线切换">
      <button type="button" role="tab" aria-selected="${!isCompLine}" class="${!isCompLine ? 'active' : ''}" onclick="tlMarketLine('postgrad')"><b>保研辅导</b><small>先看辅导者 · 简历与规划</small></button>
      <button type="button" role="tab" aria-selected="${isCompLine}" class="${isCompLine ? 'active' : ''}" onclick="tlMarketLine('competition')"><b>竞赛辅导</b><small>先选赛事 · 再找教练</small></button>
    </nav>`;

    if (isCompLine) {
      const catalog = window.TL_COMPETITIONS || { CATEGORIES: [], ALL_MAJORS: [], ITEMS: [], META: {} };
      const allCoaches = store.providers({ businessLine: 'competition', includeAll: true });
      const savedSet = new Set(window.TongluV12?.savedCompetitions?.() || []);
      const comps = catalog.filter({
        category: filter.compCategory,
        major: filter.compMajor,
        q: filter.q
      }).filter(item => filter.compScope !== 'saved' || savedSet.has(item.id));
      const catButtons = [{ id: '全部', label: '全部类别' }, ...catalog.CATEGORIES.map(c => ({ id: c, label: c }))];
      return page('同路集市', '', `
        ${modeSwitcher}
        <div class="v9-multiselect tl-market-scope" aria-label="赛事展示范围">
          <button type="button" class="${filter.compScope === 'all' ? 'active' : ''}" onclick="tlCompScope('all')">全部赛事（${catalog.ITEMS.length}）</button>
          <button type="button" class="${filter.compScope === 'saved' ? 'active' : ''}" onclick="tlCompScope('saved')">已收藏赛事（${savedSet.size}）</button>
        </div>
        <form class="v9-search" onsubmit="tlMarketSearch(event)"><input name="q" aria-label="搜索竞赛" placeholder="搜索竞赛名称、赛道或专业" value="${E(filter.q)}"><button type="submit">搜索</button></form>
        <section class="tl-market-filters">
          <b>按专业类别浏览（支持一赛多专业）</b>
          ${buttons('compCategory', catButtons, '竞赛类别')}
          <label class="tl-comp-major-filter"><span>适配专业</span>
            <select aria-label="按专业筛选赛事" onchange="tlMarketFilter('compMajor',this.value)">
              <option value="全部">全部专业</option>
              ${catalog.ALL_MAJORS.map(m => `<option value="${E(m)}" ${filter.compMajor === m ? 'selected' : ''}>${E(m)}</option>`).join('')}
            </select>
          </label>
        </section>
        <p class="tl-comp-catalog-note"><b>${E(catalog.META.catalogName || '全国大学生竞赛目录')}（${E(catalog.META.catalogVersion || '2023 版参考目录')}）</b>：${E(catalog.META.disclaimer || '')}</p>
        <div class="v9-results"><span>共 ${comps.length} 项赛事</span><button type="button" onclick="tlMarketReset()">重置筛选</button></div>
        ${comps.map(c => competitionCard(c, allCoaches.filter(m => m.competitionIds.includes(c.id)).length)).join('') || empty('还没有找到匹配的赛事，试试切换专业类别或清空关键词', '查看全部赛事', 'tlMarketReset()')}
        <section class="v9-demand-cta"><div><b>没找到目标赛事或暂无教练？</b><p>发布竞赛辅导需求，写明目标赛事与赛道，等待对应教练响应。</p></div><button type="button" class="v9-primary" onclick="tlOpenCompDemand('')">发布竞赛需求</button></section>
        <p class="v9-market-footnote">${E(store.complianceNote)}</p>`);
    }

    // 保研辅导：默认按人展示（先看辅导者背景与经历），同时保留“保研专项服务”切换以兼容商品直购
    const showServices = filter.subView === 'services';
    const postgradPeople = store.providers({ businessLine: 'postgrad', includeAll: true, includeIds: saved ? (window.TL?.savedMentors || []) : [] })
      .filter(p => (!saved || isMentorSaved(p.id))
        && (filter.category === 'all' || p.categories.includes(filter.category) || p.postgradSkus.some(s => s.category === filter.category))
        && (filter.discipline === '全部' || p.disciplines.includes(filter.discipline))
        && (!q || [p.name, p.brief, p.school, p.major, p.destination, p.bio, p.services, p.specialty, p.summerCamp, p.preAdmission, p.discipline, ...p.categoryLabels, ...p.capabilities].join(' ').toLowerCase().includes(q)));

    const postgradSkus = store.skus().filter(x => !x.example && x.status === 'on_shelf' && (x.businessLine || 'postgrad') === 'postgrad'
      && (!saved || isMentorSaved(x.providerId))
      && (filter.category === 'all' || x.category === filter.category)
      && (filter.discipline === '全部' || x.discipline === filter.discipline)
      && (!q || [x.title, x.subtitle, x.providerName, x.discipline, x.providerBrief].join(' ').toLowerCase().includes(q)));

    const subTabs = `<div class="v9-multiselect tl-market-scope" aria-label="保研辅导视角切换">
      <button type="button" class="${!showServices && !saved ? 'active' : ''}" onclick="tlPostgradSub('mentors')">保研辅导者</button>
      <button type="button" class="${showServices && !saved ? 'active' : ''}" onclick="tlPostgradSub('services')">专项服务商品</button>
      <button type="button" class="${saved ? 'active' : ''}" onclick="setProviderView('saved')">已收藏</button>
    </div>`;

    const allPostgradCats = [...providerCats, ...goodsCats];

    return page('同路集市', '', `
      ${modeSwitcher}
      ${subTabs}
      <form class="v9-search" onsubmit="tlMarketSearch(event)"><input name="q" aria-label="搜索保研辅导" placeholder="${showServices ? '搜索简历润色、面试模拟或服务者' : '搜索院校、专业、保研去向或姓名'}" value="${E(filter.q)}"><button type="submit">搜索</button></form>
      <section class="tl-market-filters">
        <b>辅导方向</b>${buttons('category', [{ id: 'all', label: '全部方向' }, ...allPostgradCats.map(c => ({ id: c.id, label: c.label }))], '服务分类')}
        <b>学科分类</b>${buttons('discipline', [{ id: '全部', label: '全部' }, ...store.disciplines.map(x => ({ id: x, label: x }))], '学科分类')}
      </section>
      ${showServices
        ? `<div class="v9-results"><span>共 ${postgradSkus.length} 件保研服务商品</span><button type="button" onclick="tlMarketReset()">重置筛选</button></div>
           ${postgradSkus.map(x => card(x, false)).join('') || empty('还没有找到符合条件的保研服务商品，试试切换分类或清空关键词', '查看全部服务', 'tlMarketReset()')}`
        : `<div class="v9-results"><span>共 ${postgradPeople.length} 位保研辅导者</span><button type="button" onclick="tlMarketReset()">重置筛选</button></div>
           ${postgradPeople.map(p => providerCard(p, 'postgrad')).join('') || empty('还没有找到符合条件的保研辅导者，试试切换方向或清空关键词', '查看全部辅导者', 'tlMarketReset()')}`}
      <section class="v9-demand-cta"><div><b>没有找到合适的辅导者？</b><p>发布你的背景与需求，等待契合的保研前辈主动响应。</p></div><button type="button" class="v9-primary" onclick="openStudentDemand()">发布需求</button></section>
      <p class="v9-market-footnote">${E(store.complianceNote)}</p>`);
  }

  PAGES.providers = function () { return window.__TL?.role === 'mentor' ? PAGES.mentorMarket() : student(); };

  /* ==================== 赛事详情页（T02 / T03） ==================== */
  PAGES.competition = function () {
    const cid = pathId(), comp = window.TL_COMPETITIONS?.byId(cid);
    if (!comp) return page('赛事详情', '暂时找不到这项赛事，请返回竞赛辅导目录重新选择。', `<button type="button" class="v9-primary" onclick="tlMarketLine('competition');go('#/providers')">返回竞赛辅导</button>`);
    const saved = window.TongluV12?.isCompetitionSaved?.(comp.id);
    const coaches = store.providers({ competitionId: comp.id, includeAll: true });
    const compSkus = store.skus().filter(x => !x.example && x.status === 'on_shelf' && Array.isArray(x.competitionIds) && x.competitionIds.includes(comp.id));
    const relatedPosts = (window.TongluV12?.posts?.() || []).filter(p => p.linkedCompetitionId === comp.id);
    return page(comp.name, comp.catalogSource, `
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
          <span>信息更新：${E(comp.updatedAt)}</span>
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
          ? coaches.map(c => providerCard(c, 'competition')).join('')
          : `<div class="tl-no-coach-box" data-no-coach="yes">
               <b>当前暂无入驻该赛事的辅导教练</b>
               <p>平台坚持真实供给，不会为了填充列表生成虚假教练或获奖案例。你可以先收藏该赛事，或发布竞赛辅导需求等待匹配的教练响应。</p>
               <div class="v9-provider-actions">
                 <button type="button" class="v9-fav-btn ${saved ? 'is-saved' : ''}" onclick="tlToggleCompetitionFavorite('${E(comp.id)}')">${saved ? '♥ 已收藏赛事' : '♡ 收藏赛事'}</button>
                 <button type="button" class="v9-primary" onclick="tlOpenCompDemand('${E(comp.id)}')">发布该赛事辅导需求</button>
               </div>
             </div>`}
      </section>
      ${compSkus.length ? `<section class="v9-provider tl-provider-section"><h2>关联竞赛辅导服务（${compSkus.length}）</h2>${compSkus.map(x => card(x, false)).join('')}</section>` : ''}
      <section class="v9-provider tl-provider-section">
        <div class="tl-work-heading"><h2>赛事经验与社区帖子（${relatedPosts.length}）</h2><button type="button" onclick="tlComposeForCompetition('${E(comp.id)}')">发布经验 ›</button></div>
        ${relatedPosts.length
          ? relatedPosts.map(post => `<button type="button" class="tl-peer-service" onclick="go('#/communityPost/${E(post.id)}')"><span><b>${E(post.title)}</b><small>${E(post.authorName)} · ${post.likes?.length || 0} 赞 · ${post.comments?.length || 0} 评论</small></span><strong>查看 ›</strong></button>`).join('')
          : '<p class="v9-market-footnote">暂无关联社区经验帖，欢迎参赛过的同学或教练分享备赛心得。</p>'}
      </section>
      <div class="v9-provider-actions">
        <button type="button" onclick="tlMarketLine('competition');go('#/providers')">返回赛事列表</button>
        <button type="button" class="v9-primary" onclick="tlOpenCompDemand('${E(comp.id)}')">发布辅导需求</button>
      </div>`);
  };

  /* ==================== 差异化辅导者主页 + 四层信任体系（T05 / T10） ==================== */
  PAGES.providerDetail = function () {
    if (window.__TL?.role !== 'student') return page('辅导者主页', '请使用学生身份查看辅导者详情。', `<button class="v9-primary" onclick="go('#/choose')">选择身份</button>`);
    const pid = pathId(), p = store.providers({ includeIds: [pid], includeAll: true }).find(x => x.id === pid);
    if (!p) return page('辅导者主页', '暂时找不到这位辅导者，可能已调整接单状态。', `<button class="v9-primary" onclick="go('#/providers')">返回同路集市</button>`);
    if (lastTrackedProfile !== pid) {
      lastTrackedProfile = pid;
      window.TongluV12?.trackProfileView?.(pid);
    }
    const saved = isMentorSaved(p.id);
    const v = p.verifications || store.normalizeVerifications({});
    const hasPostgrad = p.qualifications.includes('postgrad');
    const hasCompetition = p.qualifications.includes('competition');
    const reviews = window.TongluV12?.reviews?.(p.id) || [];
    const mentorPosts = (window.TongluV12?.posts?.() || []).filter(post => post.authorRole === 'mentor' && post.authorId === p.id);

    const tierHtml = (title, ok, okLabel, selfLabel) => `<div class="tl-trust-item"><small>${E(title)}</small>${ok ? `<span class="tl-badge-verified">✓ ${E(okLabel)}</span>` : `<span class="tl-badge-self">${E(selfLabel)}</span>`}</div>`;

    return page('辅导者主页', p.qualifications.map(q => q === 'competition' ? '竞赛辅导' : '保研辅导').join(' · '), `
      <article class="v9-provider tl-provider-card tl-provider-detail-card">
        <div class="tl-provider-head">
          <span class="tl-provider-avatar" aria-hidden="true">${E((p.name || '服').slice(0, 1))}</span>
          <div class="tl-provider-identity">
            <div class="tl-provider-title"><h2>${E(p.name)}</h2><span class="tl-provider-status ${p.accepting ? 'is-open' : 'is-paused'}">${p.accepting ? '可接单' : '暂停接单'}</span></div>
            <p class="tl-provider-brief">${E(p.brief)}</p>
          </div>
        </div>
        <div class="tl-provider-tags">
          ${p.qualifications.map(q => `<span class="tl-badge-line ${q === 'competition' ? 'is-comp' : ''}">${q === 'competition' ? '竞赛辅导' : '保研辅导'}</span>`).join('')}
          <span>${E(p.discipline)}</span>
          ${p.teachingYears ? `<span>辅导 ${E(p.teachingYears)}</span>` : ''}
        </div>
        <div class="tl-provider-detail-actions">
          <button type="button" class="v9-fav-btn ${saved ? 'is-saved' : ''}" aria-pressed="${saved}" onclick="toggleMentorFavorite('${E(p.id)}')">${saved ? '♥ 已收藏辅导者' : '♡ 收藏辅导者'}</button>
          <button type="button" class="v9-fav-btn" onclick="tlReportProvider('${E(p.id)}')">举报资质/合规问题</button>
        </div>
      </article>

      <section class="v9-provider tl-provider-section" data-trust-panel>
        <h2>信任与核验状态</h2>
        <div class="tl-trust-grid">
          ${tierHtml('身份核验', v.identity?.status === 'verified', '身份已核验', '身份待核验')}
          ${hasPostgrad ? tierHtml('学历与升学', v.postgrad?.status === 'verified', '学历已核验', '辅导者自述') : ''}
          ${hasCompetition ? tierHtml('本人竞赛获奖', v.competitionAward?.status === 'verified', '个人获奖已核验', '辅导者自述') : ''}
          ${tierHtml('指导案例', v.mentoringCases?.status === 'verified', '指导案例已核验', '辅导者自述')}
          <div class="tl-trust-item"><small>真实订单评价</small><b>${reviews.length ? `${p.avgRating} 分 · ${reviews.length} 条真实评价` : `已完成 ${p.completedOrderCount} 单 · 暂无评价`}</b></div>
        </div>
        <small>平台只对实际审核通过的字段显示绿色「已核验」；未核验内容明确标为「辅导者自述」。</small>
      </section>

      <section class="v9-provider tl-provider-section">
        <h2>个人简介与擅长方向</h2>
        <p>${E(p.bio || '围绕真实经历提供申请准备、备赛规划与作品反馈。')}</p>
        ${p.specialty ? `<div class="tl-provider-kv"><span>擅长方向</span><b>${E(p.specialty)}</b></div>` : ''}
        ${p.conditions ? `<div class="tl-provider-kv"><span>接单说明</span><b>${E(p.conditions)}</b></div>` : ''}
        ${p.capabilities.length ? `<div class="tl-provider-tags">${p.capabilities.map(cap => `<span>${E(cap)}</span>`).join('')}</div>` : ''}
      </section>

      ${hasPostgrad ? `<section class="v9-provider tl-provider-section" data-postgrad-profile>
        <h2>保研升学背景</h2>
        ${p.school ? `<div class="tl-provider-kv"><span>本科院校与专业</span><b>${E([p.school, p.major].filter(Boolean).join(' · '))}</b></div>` : ''}
        ${p.destination ? `<div class="tl-provider-kv"><span>保研去向</span><b>${E(p.destination)}</b></div>` : ''}
        ${p.summerCamp ? `<div class="tl-provider-kv"><span>夏令营经历</span><b>${E(p.summerCamp)}</b></div>` : ''}
        ${p.preAdmission ? `<div class="tl-provider-kv"><span>预推免经历</span><b>${E(p.preAdmission)}</b></div>` : ''}
      </section>` : ''}

      ${hasCompetition ? `<section class="v9-provider tl-provider-section" data-competition-profile>
        <h2>竞赛辅导能力与成果</h2>
        ${!p.showSchoolPublicly ? '<p class="v9-market-footnote" style="margin-top:0">该竞赛教练选择不对外公开学校与专业（平台后台仍按规则进行身份核验）。</p>' : ''}
        ${p.competitionIds.length ? `<div style="margin:6px 0 8px"><small style="display:block;color:var(--ink-2);margin-bottom:6px">可指导赛事（点击查看赛事详情）</small><div class="tl-provider-tags">${p.competitionIds.map(cid => `<button type="button" class="tl-comp-chip-btn" onclick="go('#/competition/${encodeURIComponent(cid)}')">${E(compName(cid))} ›</button>`).join('')}</div></div>` : ''}
        ${p.competitionTracks ? `<div class="tl-provider-kv"><span>擅长赛道</span><b>${E(p.competitionTracks)}</b></div>` : ''}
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
        ${p.projectShowcase ? `<div class="tl-provider-kv" style="margin-top:8px"><span>项目成果与指导记录</span><b>${E(p.projectShowcase)}</b></div>` : ''}
      </section>` : ''}

      ${p.allSkus.length ? `<section class="v9-provider tl-provider-section">
        <h2>在售辅导服务（${p.allSkus.length}）</h2>
        <div class="tl-provider-sku-list">${p.allSkus.map(item => `<button type="button" class="tl-peer-service" data-sku-id="${E(item.id)}" onclick="go('#/sku/${E(item.id)}')"><span><b>${E(item.title)}</b><small>${E(item.businessLine === 'competition' ? '竞赛辅导' : '保研辅导')} · ${E(item.categoryLabel)} · ${E(item.deliveryCycle)}</small></span><strong>${money(item.price)} ›</strong></button>`).join('')}</div>
      </section>` : ''}

      <section class="v9-provider tl-provider-section">
        <h2>经验笔记（${mentorPosts.length}）</h2>
        ${mentorPosts.length
          ? mentorPosts.map(post => `<button type="button" class="tl-peer-service" onclick="go('#/communityPost/${E(post.id)}')"><span><b>${E(post.title)}</b><small>${E(post.category)} · ${post.likes?.length || 0} 赞 · ${post.comments?.length || 0} 评论</small></span><strong>阅读 ›</strong></button>`).join('')
          : '<p class="v9-market-footnote">这位辅导者还没有发布经验笔记。</p>'}
      </section>

      <section class="v9-provider tl-provider-section" data-real-reviews>
        <h2>真实订单评价（${reviews.length}）</h2>
        ${reviews.length
          ? reviews.map(r => `<article class="tl-review-item"><div class="tl-review-head"><span>${E(r.studentName)} · ${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span><span class="tl-badge-verified">✓ 真实订单评价</span></div><p>${E(r.content)}</p><small style="color:var(--ink-3)">服务项目：${E(r.serviceTitle)}</small></article>`).join('')
          : '<p class="v9-market-footnote">暂无真实订单评价。仅已完成真实订单的学生可以提交评价，平台不允许无交易评价冒充。</p>'}
      </section>

      <p class="v9-market-footnote">${E(store.complianceNote)}</p>
      <button type="button" class="v9-primary tl-market-wide" ${p.accepting ? '' : 'disabled'} onclick="tlConsultProvider('${E(p.id)}')">${p.accepting ? '向 TA 发起一对一咨询' : '服务者已暂停接单'}</button>`);
  };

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
    const available = item.capacityLeft > 0 && store.providerAccepting(item.providerId);
    const favorite = own ? '' : `<button class="v9-fav-btn" aria-pressed="${saved}" onclick="${mentor ? 'tlTogglePeerFavorite' : 'toggleMentorFavorite'}('${E(item.providerId)}')">${saved ? '♥ 已收藏' : '♡ 收藏' + (mentor ? '同行' : '服务者')}</button>`;
    const previewMs = store.buildMilestones(item.price, item.milestonesTemplate);
    return page('服务详情', item.categoryLabel, `${card(item, false).replace(/<div class="v9-provider-actions">[\s\S]*?<\/div>/, '')}
      <section class="v9-provider">
        <h2>结算方式（统一订单模型）</h2>
        <p>${previewMs.length > 1 ? `支持一次性支付全款、分 ${previewMs.length} 阶段交付验收释放。` : '短期服务默认一次性支付、交付确认后验收；下单页也可按需协商 1—4 阶段结算方案。'}</p>
        <div class="tl-ms-bar">${previewMs.map(m => `<span class="tl-ms-seg" style="width:${m.ratio}%"></span>`).join('')}</div>
        <small>${previewMs.map(m => `${m.title} ${m.ratio}%（${money(m.amount)}）`).join(' · ')}</small>
      </section>
      <section class="v9-provider"><h2>辅导者信息</h2><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><b>${E(item.providerName)}</b>${verifiedTag(item.providerId, item.businessLine || 'postgrad')}</div><p>${E(item.providerBrief)}</p><small>未核验信息标注为辅导者自述，认证状态以平台实际审核结果为准。</small><div class="v9-provider-actions" style="margin-top:8px">${favorite}${!mentor ? `<button type="button" onclick="go('#/providerDetail/${encodeURIComponent(item.providerId)}')">查看辅导者主页 ›</button>` : ''}</div></section>
      <p class="v9-market-footnote">${E(item.complianceNote)}</p>${mentor ? `<button class="v9-primary tl-market-wide" onclick="go('#/${own ? 'mentorMarket' : 'mentorPeers'}')">${own ? '返回我的服务' : '返回同行收藏'}</button>` : available ? `<div class="tl-sku-buy-bar"><button type="button" class="tl-sku-chat-btn" onclick="tlConsultSku('${E(item.id)}')">咨询此服务</button><button type="button" class="v9-primary tl-sku-buy-btn" onclick="tlOpenOrderPay('${E(item.id)}')">立即购买 · ${money(item.price)}</button></div>` : `<button type="button" class="v9-primary tl-market-wide" disabled>${store.providerAccepting(item.providerId) ? '当前名额已满' : '服务者已暂停接单'}</button>`}`);
  };

  const payIcons = {
    wechat: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.6 4.5C5.6 4.5 2.5 7.2 2.5 10.6c0 1.9 1 3.6 2.6 4.7l-.7 2.2 2.4-1.2c.9.2 1.8.4 2.8.4.3 0 .6 0 .9-.1-.2-.6-.3-1.2-.3-1.8 0-3.2 3-5.8 6.7-5.8.3 0 .6 0 .9.1C17 6.4 13.7 4.5 9.6 4.5Zm-2.5 5a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm4.9 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"/><path d="M16.9 10.1c-3.2 0-5.8 2.2-5.8 4.9s2.6 4.9 5.8 4.9c.8 0 1.5-.1 2.2-.4l2 1-.6-1.9c1.3-.9 2.2-2.2 2.2-3.6 0-2.7-2.6-4.9-5.8-4.9Zm-2 4a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8Zm4 0a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8Z"/></svg>',
    alipay: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.8 14.9c-2-.7-4.1-1.5-5.5-2.1.8-1.4 1.4-3 1.7-4.7h-3.6V6.6h4.5V5.3h-4.5V3.2h-2v2.1H6.1v1.3h4.3v1.5H6.8v1.2h6.8c-.3 1.1-.7 2.1-1.3 3-1.5-.5-3.1-.8-4.5-.8-2.3 0-3.9 1.2-3.9 3 0 1.9 1.6 3.1 4 3.1 2.1 0 3.9-.9 5.3-2.5 1.8.8 4.4 2 6.6 2.8v-3Zm-11.7 1.3c-1.5 0-2.4-.7-2.4-1.7s.9-1.6 2.4-1.6c1.2 0 2.5.4 3.7.9-1.1 1.5-2.4 2.4-3.7 2.4Z"/></svg>'
  };

  function milestonePresetPlan(preset, item) {
    if (preset === 1) return [{ title: '全额服务交付与验收', ratio: 100, deliverable: '按服务约定完成交付与反馈清单', confirmDays: 7 }];
    if (preset === 2) return [
      { title: '首期启动与方案梳理', ratio: 40, deliverable: '明确准备路线、材料或备赛分工', confirmDays: 5 },
      { title: '终期交付与尾款验收', ratio: 60, deliverable: '完成全部批注、模拟或作品复盘交付', confirmDays: 7 }
    ];
    if (preset === 3) return [
      { title: '首期启动款', ratio: 30, deliverable: '初诊规划与资料梳理', confirmDays: 5 },
      { title: '中期指导款', ratio: 40, deliverable: '核心内容打磨与过程反馈', confirmDays: 7 },
      { title: '终期尾款', ratio: 30, deliverable: '最终验收与冲刺复盘', confirmDays: 7 }
    ];
    if (preset === 4) return [
      { title: '首期服务款', ratio: 20, deliverable: '完成第一阶段约定诊断与规划', confirmDays: 5 },
      { title: '第二阶段款', ratio: 30, deliverable: '完成第二阶段核心指导与记录', confirmDays: 7 },
      { title: '第三阶段款', ratio: 30, deliverable: '完成第三阶段迭代修改与演练', confirmDays: 7 },
      { title: '尾款验收', ratio: 20, deliverable: '最终交付完成并验收归档', confirmDays: 7 }
    ];
    return Array.isArray(item?.milestonesTemplate) && item.milestonesTemplate.length ? item.milestonesTemplate : null;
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

  /* ==================== 确认方案并付款页（统一一次付全款 + 分阶段结算方案预览） ==================== */
  PAGES.orderPay = function () {
    if (window.__TL?.role !== 'student') return page('确认订单', '请以学生身份下单购买服务。', `<button class="v9-primary" onclick="go('#/choose')">选择身份</button>`);
    const skuId = pathId(), item = store.skus().find(x => !x.example && x.id === skuId && x.status === 'on_shelf');
    if (!item) return page('确认订单', '该服务商品已下架或不存在。', `<button class="v9-primary" onclick="go('#/providers')">返回同路集市</button>`);
    const available = item.capacityLeft > 0 && store.providerAccepting(item.providerId);
    const channels = window.TongluAdapters?.payment?.channels || [{ id: 'wechat', label: '微信支付', desc: '推荐 · 微信支付 JSAPI / H5 / 电商收付通' }, { id: 'alipay', label: '支付宝', desc: '支付宝手机网站 / 直付通担保' }];
    const isLive = !!window.TongluAdapters?.payment?.isLive?.();
    const pricing = checkoutPricing(item);
    const activeCount = pricing.milestones.length;

    return `<div class="page v9-page tl-market-page tl-order-pay-page">
      <h1>确认服务方案与付款</h1>
      <article class="v9-provider tl-checkout-goods">
        <div class="tl-checkout-seller">
          <span class="tl-provider-avatar tl-checkout-ava" aria-hidden="true">${E((item.providerName || '服').slice(0, 1))}</span>
          <div><b>${E(item.providerName)}</b><small>${E(item.providerType)} · 剩余 ${item.capacityLeft} 个名额</small></div>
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
        <div class="tl-escrow-head"><span class="tl-escrow-shield" aria-hidden="true">✓</span><div><b>一次性支付全款 · 按阶段交付确认释放</b><p>不是分多次付款；短期服务可用 1 阶段，长期保研/竞赛服务可按双方约定设置 2—4 个结算节点。</p></div></div>
        <div class="tl-ms-plan-pills" role="group" aria-label="选择结算阶段方案">
          ${[[1, '1 阶段（一次性验收）'], [2, '2 阶段（40% / 60%）'], [3, '3 阶段（30% / 40% / 30%）'], [4, '4 阶段（20/30/30/20%）']].map(([n, label]) =>
            `<button type="button" class="${activeCount === n ? 'active' : ''}" onclick="tlSelectMilestonePreset(${n})">${label}</button>`
          ).join('')}
        </div>
        <div class="tl-ms-bar">${pricing.milestones.map(m => `<span class="tl-ms-seg is-delivered" style="width:${m.ratio}%"></span>`).join('')}</div>
        <div class="tl-ms-list">
          ${pricing.milestones.map(m => `<div class="tl-ms-card">
            <div class="tl-ms-card-head"><b>第 ${m.index + 1} 阶段 · ${E(m.title)}（${m.ratio}%）</b><strong>${money(m.amount)}</strong></div>
            <small style="color:var(--ink-2)">${E(m.deliverable)} · 确认期 ${m.confirmDays} 天</small>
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
    const orderId = pathId(), order = store.skuOrders().find(x => x.id === orderId);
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
        <h2>${done ? '已完成 · 全部阶段已验收' : disputed ? '争议处理中 · 已暂停放款' : refunded ? '已退款关闭' : '已一次付全款 · 按阶段交付中'}</h2>
        <p>${E(order.escrowNote)}</p>
        <div class="tl-ms-bar" aria-label="阶段进度">${milestones.map(m => `<span class="tl-ms-seg is-${E(m.status)}" style="width:${m.ratio}%"></span>`).join('')}</div>
      </section>

      <section class="v9-provider" data-order-milestones>
        <div class="tl-work-heading"><h2>分阶段交付与结算（合计 ${money(milestones.reduce((s, m) => s + m.amount, 0))}）</h2><button type="button" onclick="tlShowTradeGuide()">交易规则 ›</button></div>
        <div class="tl-ms-list">
          ${milestones.map((m, idx) => {
            const canMentorDeliver = isMentor && m.status === 'pending' && milestones.slice(0, idx).every(prev => prev.status === 'confirmed');
            const canStudentConfirm = !isMentor && m.status === 'delivered';
            const canStudentDispute = !isMentor && (m.status === 'delivered' || m.status === 'pending') && !done && !refunded;
            return `<article class="tl-ms-card is-${E(m.status)}" data-milestone-index="${idx}">
              <div class="tl-ms-card-head">
                <b>第 ${idx + 1} 阶段 · ${E(m.title)}（${m.ratio}%）</b>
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
          <span class="tl-provider-avatar tl-checkout-ava" aria-hidden="true">${E((order.providerName || '服').slice(0, 1))}</span>
          <div><b>${E(order.providerName)}</b><small>${E(order.categoryLabel)} · ${E(order.discipline)}</small></div>
          <button type="button" class="v9-fav-btn" onclick="go('#/sku/${E(order.skuId)}')">查看商品 ›</button>
        </div>
        <div class="tl-checkout-item">
          <h2>${E(order.title)}</h2>
          <p>${E(order.deliveryCycle)} · ${E(order.serviceMode)}</p>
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
               <label style="font-size:12.5px;color:var(--ink-2)">服务评分 <select name="rating" style="margin-left:6px;padding:4px 8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">${[5, 4, 3, 2, 1].map(n => `<option value="${n}" ${reviewDraft.rating === n ? 'selected' : ''}>${n} 分</option>`).join('')}</select></label>
               <textarea name="content" rows="3" maxlength="400" minlength="6" required placeholder="请围绕实际辅导过程、反馈清晰度与履约体验客观评价（6—400 字，不以录取或获奖结果作为唯一评价依据）">${E(reviewDraft.content)}</textarea>
               <button type="submit" class="v9-primary">提交真实订单评价</button>
             </form>`}
      </section>` : ''}

      <div class="tl-order-detail-actions">
        ${isMentor ? `<button type="button" class="v9-primary tl-market-wide" onclick="go('#/messages')">前往消息联系学生</button>` : `
          <button type="button" onclick="tlConsultOrderProvider('${E(order.id)}')">联系服务者</button>
          ${done ? `<button type="button" class="v9-primary" onclick="go('#/studentOrders')">返回我的订单</button>` : (!disputed && milestones.length === 1 ? `<button type="button" class="v9-primary" onclick="tlConfirmSkuOrder('${E(order.id)}')">确认验收完成</button>` : `<button type="button" onclick="go('#/studentOrders')">返回我的订单</button>`)}
        `}
      </div>
    </div>`;
  };

  PAGES.mentorMarket = function () {
    const a = store.requireMentor(true), items = store.skus().filter(x => !x.example && x.providerId === a.mentorId);
    return page('同路集市', '发布你能提供的保研辅导或竞赛辅导服务；内容、价格、阶段与名额会同步展示给学生。', `${tlPublicationTabs('market')}<button class="v9-primary tl-market-wide" onclick="go('#/mentorSku')">＋ 发布服务商品</button>${!store.workbench().accepting ? '<p class="tl-work-status">当前已暂停接单，学生仍可浏览服务。<button onclick="go(\'#/workbench\')">前往恢复接单 ›</button></p>' : ''}${items.map(x => card(x, true)).join('') || empty('还没有发布服务，点击上方按钮，介绍你能提供的帮助')}`);
  };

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
    const curMs = Array.isArray(item?.milestonesTemplate) ? item.milestonesTemplate.length : 1;
    return page(item ? '编辑服务商品' : '发布服务商品', '请描述真实的保研规划、竞赛备赛或材料反馈服务。', `<form class="tl-demand-form" onsubmit="tlSaveSku(event)"><input name="id" type="hidden" value="${E(item?.id || '')}">
      <div class="tl-demand-field-grid">${field('title', '商品标题')}
      <label><span>业务线</span><select name="businessLine" onchange="document.getElementById('tl-sku-comp-wrap').style.display=this.value==='competition'?'block':'none'"><option value="postgrad" ${curLine === 'postgrad' ? 'selected' : ''}>保研辅导</option><option value="competition" ${curLine === 'competition' ? 'selected' : ''}>竞赛辅导</option></select></label>
      <label><span>服务分类</span><select name="category">${store.categories.map(c => `<option value="${c.id}" ${c.id === item?.category ? 'selected' : ''}>${E(c.label)}</option>`).join('')}</select></label>
      <label><span>学科分类</span><select name="discipline">${store.disciplines.map(x => `<option ${x === (item?.discipline || '通用学科') ? 'selected' : ''}>${E(x)}</option>`).join('')}</select></label>
      ${field('price', '服务价格（元）', 'number')}${field('capacityLeft', '可承接名额', 'number', 1)}${field('deliveryCycle', '交付周期', 'text', '沟通后 3 日内')}${field('serviceMode', '服务方式', 'text', '线上沟通 + 文档反馈')}
      <label><span>默认结算阶段</span><select name="milestoneCount"><option value="1" ${curMs === 1 ? 'selected' : ''}>1 阶段（短期一次性验收）</option><option value="2" ${curMs === 2 ? 'selected' : ''}>2 阶段（40% / 60%）</option><option value="3" ${curMs === 3 ? 'selected' : ''}>3 阶段（30% / 40% / 30%）</option><option value="4" ${curMs === 4 ? 'selected' : ''}>4 阶段（20% / 30% / 30% / 20%）</option></select></label>
      <label><span>商品状态</span><select name="status"><option value="on_shelf" ${item?.status === 'on_shelf' ? 'selected' : ''}>上架</option><option value="off_shelf" ${item?.status === 'off_shelf' || !item ? 'selected' : ''}>暂不上架</option></select></label></div>
      <div id="tl-sku-comp-wrap" style="display:${curLine === 'competition' ? 'block' : 'none'};margin-bottom:12px">
        <span class="tl-demand-field-label">关联赛事（竞赛辅导可多选）</span>
        <div class="tl-comp-check-grid">${comps.map(c => `<label class="tl-comp-check-item ${selectedComps.includes(c.id) ? 'is-checked' : ''}"><input type="checkbox" name="competitionIds" value="${E(c.id)}" ${selectedComps.includes(c.id) ? 'checked' : ''} onchange="this.closest('label').classList.toggle('is-checked',this.checked)"><span>${E(c.shortName)}</span></label>`).join('')}</div>
      </div>
      <label class="tl-demand-textarea-wrap"><span>服务范围与交付说明</span><textarea name="subtitle" rows="5" minlength="8" maxlength="500" required>${E(item?.subtitle || '')}</textarea></label>
      <p class="v9-market-footnote">${E(store.complianceNote)}</p><button class="v9-primary tl-market-wide" type="submit">保存商品</button></form>`);
  };

  window.tlMarketLine = function (line) {
    filter.line = line === 'competition' ? 'competition' : 'postgrad';
    filter.category = 'all';
    S.providerView = 'all';
    render();
  };
  // 兼容旧调用
  window.tlMarketMode = function (mode) {
    if (mode === 'competition') { tlMarketLine('competition'); return; }
    filter.line = 'postgrad';
    filter.subView = mode === 'goods' ? 'services' : 'mentors';
    filter.category = 'all';
    render();
  };
  window.tlPostgradSub = function (sub) {
    filter.subView = sub === 'services' ? 'services' : 'mentors';
    S.providerView = 'all';
    render();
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
      discipline: comp?.categories?.includes('计算机类') ? '计算机类' : comp?.categories?.includes('数学统计类') ? '数理统计' : comp?.categories?.includes('经管财经类') ? '经管财经类' : '通用学科',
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
    Object.assign(filter, { line: 'postgrad', subView: 'mentors', category: 'all', discipline: '全部', q: '' });
    S.providerView = 'saved';
    go('#/providers');
  };
  window.tlMarketFilter = function (key, value) {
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
      data.competitionIds = fd.getAll('competitionIds');
      store.upsertSku(data);
      go('#/mentorMarket');
      toast('商品已保存');
    } catch (error) { toast(error.message); }
  };
  window.tlToggleSku = function (skuId) { try { const item = store.skus().find(x => x.id === skuId); store.upsertSku({ ...item, status: item.status === 'on_shelf' ? 'off_shelf' : 'on_shelf' }); render(); } catch (error) { toast(error.message); } };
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
  window.tlSelectMilestonePreset = function (n) {
    if (![1, 2, 3, 4].includes(n)) return;
    checkoutState.milestonePreset = n;
    render();
  };
  window.tlSelectCheckoutCoupon = function (couponId) {
    checkoutState.couponId = couponId || '';
    render();
  };
  window.tlSelectPayChannel = function (channel) {
    if (!['wechat', 'alipay'].includes(channel)) return;
    checkoutState.channel = channel; render();
  };
  window.tlSetCheckoutNote = function (value) { checkoutState.note = String(value || '').slice(0, 300); };
  window.tlSubmitOrderPay = async function (skuId) {
    if (window.__TL?.role !== 'student' || checkoutState.busy) return;
    const item = store.skus().find(x => !x.example && x.id === skuId && x.status === 'on_shelf');
    if (!item) { toast('该商品已下架或不存在'); render(); return; }
    checkoutState.busy = true; render();
    try {
      const adapter = window.TongluAdapters?.payment;
      const pricing = checkoutPricing(item);
      const payResult = adapter ? await adapter.pay({ ...item, price: pricing.finalPrice }, checkoutState.channel) : { ok: true, mode: 'demo', channel: checkoutState.channel, tradeNo: 'DEMO-' + Date.now() };
      if (!payResult?.ok) throw new Error(payResult?.message || '支付未完成，订单未扣款，请重试');
      const order = store.createSkuOrder(item.id, {
        channel: checkoutState.channel,
        note: checkoutState.note,
        studentName: window.__TL?.bg?.name || '同路同学',
        tradeNo: payResult.tradeNo,
        demoPayment: payResult.mode !== 'live',
        couponId: checkoutState.couponId,
        milestones: milestonePresetPlan(checkoutState.milestonePreset, item),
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
      go('#/orderDetail/' + encodeURIComponent(order.id));
    } catch (error) {
      toast(error.message || '下单未能完成，请重试');
    } finally {
      checkoutState.busy = false;
      render();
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
      toast('真实订单评价已发布，已同步至辅导者主页');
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
    document.body.appendChild(modal);
  };

  const originalActionbarForPay = actionbar;
  actionbar = function (name) {
    if (name === 'orderPay' && window.__TL?.role === 'student') {
      const item = store.skus().find(x => !x.example && x.id === pathId() && x.status === 'on_shelf');
      if (!item) return '';
      const available = item.capacityLeft > 0 && store.providerAccepting(item.providerId);
      const isLive = !!window.TongluAdapters?.payment?.isLive?.();
      const pricing = checkoutPricing(item);
      return `<div class="tl-checkout-bar"><div class="tl-checkout-bar-price"><small>一次性实付</small><strong>${money(pricing.finalPrice)}</strong></div><button type="button" class="v9-primary tl-checkout-submit" ${available && !checkoutState.busy ? '' : 'disabled'} onclick="tlSubmitOrderPay('${E(item.id)}')">${checkoutState.busy ? '正在提交…' : available ? (isLive ? '确认方案并付款' : '确认方案并付款（体验）') : '暂不可下单'}</button></div>`;
    }
    return originalActionbarForPay(name);
  };

  NAV.sku = { title: '服务详情' };
  NAV.competition = { title: '赛事详情' };
  NAV.providerDetail = { title: '辅导者主页' };
  NAV.orderPay = { title: '确认服务方案' };
  NAV.orderDetail = { title: '订单详情' };
  NAV.mentorMarket = { title: '同路集市' };
  NAV.mentorSku = { title: '服务商品' };

  try {
    store.skus().forEach(item => { if (!M.providers.some(p => p.id === item.providerId)) M.providers.push({ id: item.providerId, name: item.providerName, brief: item.providerBrief, tags: [], services: [{ name: item.title, desc: item.subtitle, price: item.price }], capacity: { u: item.capacityLeft, l: 0, h: 0 } }); });
    store.providers({ includeAll: true }).forEach(info => { if (!M.providers.some(p => p.id === info.id)) M.providers.push({ id: info.id, name: info.name, brief: info.brief, tags: info.categoryLabels, services: info.allSkus.map(s => ({ name: s.title, desc: s.subtitle, price: s.price })), capacity: { u: 2, l: 0, h: 0 } }); });
  } catch (error) { toast(error.message); }

  window.addEventListener('storage', event => {
    const watched = [
      ...Object.values(store.KEYS),
      ...Object.values(window.TongluV12?.KEYS || {}),
      'tonglu-admin-announcements-v1',
      'tonglu-admin-content-v1',
      'tonglu-v4-local-consultations'
    ];
    if (!event.key || watched.includes(event.key)) { try { render(); } catch (_) {} }
  });
})();
