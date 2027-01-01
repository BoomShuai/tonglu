/* 双端服务数据契约（V1.2）。支持一套账号双资质（保研/竞赛）、赛事关联商品与 1—4 阶段统一结算状态机。
 * 当前存储限定于同源浏览器；生产环境由鉴权后端与合规支付通道实现同一接口。
 */
(function () {
  'use strict';
  const KEYS = {
    skus: 'tonglu-sync-market-skus-v1',
    demands: 'tonglu-student-demands-v1',
    orders: 'tonglu-mentor-orders-v1',
    skuOrders: 'tonglu-sku-orders-v1',
    auth: 'tonglu-mentor-auth-v1',
    accounts: 'tonglu-mentor-accounts-v1',
    registrationDraft: 'tonglu-mentor-registration-draft-v1',
    profileIdentity: 'tonglu-mentor-profile-identity-v1',
    workbench: 'tonglu-mentor-workbench-v1',
    peerFavorites: 'tonglu-mentor-peer-favorites-v1',
    messages: 'tonglu-message-center-v1'
  };
  const categories = [
    { id: 'resume', label: '简历润色', kind: 'goods', businessLine: 'postgrad' },
    { id: 'interview', label: '面试模拟', kind: 'goods', businessLine: 'postgrad' },
    { id: 'guidance', label: '保研规划辅导', kind: 'provider', businessLine: 'postgrad' },
    { id: 'research_ext', label: '科研竞赛规划（保研延伸）', kind: 'provider', businessLine: 'postgrad' },
    { id: 'materials', label: '材料审核', kind: 'goods', businessLine: 'postgrad' },
    { id: 'consult', label: '单项咨询', kind: 'goods', businessLine: 'postgrad' },
    { id: 'retest', label: '考研复试辅导', kind: 'provider', businessLine: 'postgrad' },
    { id: 'competition_review', label: '作品复盘', kind: 'competition', businessLine: 'competition' },
    { id: 'competition_plan', label: '备赛规划', kind: 'competition', businessLine: 'competition' },
    { id: 'competition_coaching', label: '竞赛专项辅导', kind: 'competition', businessLine: 'competition' }
  ];
  const goodsCategoryIds = categories.filter(c => c.kind === 'goods').map(c => c.id);
  const providerCategoryIds = categories.filter(c => c.kind === 'provider').map(c => c.id);
  const competitionCategoryIds = categories.filter(c => c.kind === 'competition').map(c => c.id);
  const disciplines = ['经管类', '计算机类', '工科/机械', '数理统计', '人文社科', '通用学科'];
  const complianceNote = '围绕真实经历提供保研申请与竞赛备赛辅导支持，不承诺竞赛奖项或院校录取结果。';
  const now = () => new Date().toISOString();
  const id = prefix => prefix + '-' + crypto.randomUUID();
  const roundFen = v => Math.round(Number(v || 0) * 100) / 100;

  function read(key, fallback) {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    try { return JSON.parse(raw); } catch (_) { throw new Error('暂时无法读取已保存的记录，请刷新重试；清理前请先保留需要的资料'); }
  }
  function list(key) { const value = read(key, []); if (!Array.isArray(value)) throw new Error('暂时无法读取列表，请刷新后重试'); return value; }
  function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

  // 同步写入接单状态与订单，失败回滚，避免出现界面已接单却没有订单。
  function commitDemands(demands, orders) {
    const beforeOrders = localStorage.getItem(KEYS.orders);
    write(KEYS.orders, orders);
    try { write(KEYS.demands, demands); } catch (error) {
      if (beforeOrders === null) localStorage.removeItem(KEYS.orders); else localStorage.setItem(KEYS.orders, beforeOrders);
      throw error;
    }
  }

  function normalizeQualifications(value) {
    const raw = Array.isArray(value?.qualifications) ? value.qualifications : [];
    const cleaned = [...new Set(raw.filter(q => q === 'postgrad' || q === 'competition'))];
    if (cleaned.length) return cleaned;
    if (Array.isArray(value?.competitionIds) && value.competitionIds.length && !value?.school && !value?.major) {
      return ['competition'];
    }
    return ['postgrad'];
  }

  function normalizeVerifications(profileObj) {
    const legacy = profileObj?.verification && typeof profileObj.verification === 'object' ? profileObj.verification : null;
    const v = profileObj?.verifications && typeof profileObj.verifications === 'object' ? profileObj.verifications : {};
    const legacyVerified = legacy?.status === 'verified';
    const legacyScopes = Array.isArray(legacy?.scopes) ? legacy.scopes : [];
    const base = {
      identity: { status: v.identity?.status || (legacyVerified ? 'verified' : 'unverified'), updatedAt: v.identity?.updatedAt || legacy?.updatedAt || '', note: v.identity?.note || '' },
      postgrad: { status: v.postgrad?.status || (legacyVerified ? 'verified' : 'unverified'), scopes: Array.isArray(v.postgrad?.scopes) ? v.postgrad.scopes : (legacyVerified ? legacyScopes : []), updatedAt: v.postgrad?.updatedAt || legacy?.updatedAt || '', note: v.postgrad?.note || '' },
      competitionAward: { status: v.competitionAward?.status || 'unverified', updatedAt: v.competitionAward?.updatedAt || '', note: v.competitionAward?.note || '' },
      mentoringCases: { status: v.mentoringCases?.status || 'unverified', updatedAt: v.mentoringCases?.updatedAt || '', note: v.mentoringCases?.note || '' }
    };
    return base;
  }

  function auth() { const a = read(KEYS.auth, null); return a && a.loggedIn === true && a.mentorId && list(KEYS.accounts).some(x => x.mentorId === a.mentorId && x.account === a.account) ? a : null; }
  function requireMentor(ready) {
    const a = auth();
    if (!a) throw new Error('请先完成服务者注册');
    if (ready && !profile().registered) throw new Error('请先完善服务者信息');
    return a;
  }
  function profile() { const a = auth(); return a ? list(KEYS.accounts).find(x => x.mentorId === a.mentorId)?.profile || {} : {}; }
  function saveProfile(value) {
    const a = requireMentor(false), accounts = list(KEYS.accounts), row = accounts.find(x => x.mentorId === a.mentorId);
    const prev = row.profile || {};
    const quals = normalizeQualifications({ ...prev, ...value });
    row.profile = { ...prev, ...value, qualifications: quals };
    write(KEYS.accounts, accounts);
    write(KEYS.auth, { ...a, registered: !!row.profile.registered });
    return row.profile;
  }
  function registrationProfile() {
    const mentorId = read(KEYS.profileIdentity, null);
    return list(KEYS.accounts).find(x => x.mentorId === mentorId)?.profile || null;
  }

  // 一套账号、双资质注册：按所选保研/竞赛资质动态校验；重复更新或新增第二类资质绝不创建重复账号（T04）。
  function registerProfile(value) {
    const onboarding = value.onboardingV21?.version === 2;
    if (onboarding) {
      const rules = window.TongluProviderOnboardingRules;
      if (!rules) throw new Error('暂时无法校验入驻资料，请刷新后重试');
      // 首次注册只接受已校验的方向资料，不沿用外部传入的核验状态。
      value = rules.project(value.onboardingV21, { ...value, onboardingV21: undefined, reviewByDirection: undefined });
    }
    const quals = normalizeQualifications(value);
    const hasPostgrad = quals.includes('postgrad');
    if (!onboarding) {
      const hasCompetition = quals.includes('competition');
      const hasName = !!String(value.name || '').trim();
      const hasService = !!(value.capabilities?.length || String(value.services || '').trim());
      if (!hasName || !hasService) {
        throw new Error('请先填写姓名/称呼并选择至少一项辅导能力');
      }
      if (hasPostgrad) {
        if (!String(value.school || '').trim() || !String(value.major || '').trim() || !value.educationProof?.name) {
          throw new Error('开通保研辅导需要填写本科院校、专业并上传学历证明');
        }
      }
      if (hasCompetition) {
        const hasCompTarget = (Array.isArray(value.competitionIds) && value.competitionIds.length > 0) || !!String(value.competitionTracks || '').trim();
        const hasAnyProof = !!(value.educationProof?.name || value.identityProof?.name || value.personalAwardsProof?.name || (Array.isArray(value.certFiles) && value.certFiles.length > 0));
        if (!hasCompTarget) throw new Error('开通竞赛辅导需要选择至少一项可指导赛事或填写擅长赛道');
        if (!hasPostgrad && !hasAnyProof) throw new Error('开通竞赛辅导需要上传身份核验材料或本人获奖证明（学校和专业可不对外公开）');
      }
    }
    const accounts = list(KEYS.accounts), mentorId = read(KEYS.profileIdentity, null);
    let row = accounts.find(x => x.mentorId === mentorId);
    if (!row) {
      const nextId = id('mentor');
      row = { account: nextId, mentorId: nextId, authType: 'profile', profile: {} };
      accounts.push(row);
    }
    const existingVerifications = onboarding ? value.verifications : (row.profile?.verifications || value.verifications);
    row.profile = {
      ...row.profile,
      ...value,
      qualifications: quals,
      showSchoolPublicly: value.showSchoolPublicly !== undefined ? !!value.showSchoolPublicly : (hasPostgrad ? true : !!row.profile?.showSchoolPublicly),
      ...(existingVerifications ? { verifications: existingVerifications } : {}),
      registered: true
    };
    const session = { loggedIn: true, account: row.account, mentorId: row.mentorId, registered: true, loginAt: now(), mode: 'local_profile' };
    write(KEYS.accounts, accounts);
    write(KEYS.profileIdentity, row.mentorId);
    write(KEYS.auth, session);
    localStorage.removeItem(KEYS.registrationDraft);
    return session;
  }

  function signOut() {
    const a = auth(); if (a) write(KEYS.profileIdentity, a.mentorId);
    localStorage.removeItem(KEYS.auth);
  }
  async function digest(password, salt) {
    if (!crypto.subtle) throw new Error('当前访问方式无法安全登录，请从正式网站入口重新打开');
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
    return Array.from(new Uint8Array(bits), x => x.toString(16).padStart(2, '0')).join('');
  }
  async function signIn(account, password, register) {
    account = String(account || '').trim(); password = String(password || '');
    if (!/^[a-zA-Z0-9_@.+-]{3,80}$/.test(account) || password.length < 8 || password.length > 128) throw new Error('账号需为 3—80 位字母、数字或邮箱，密码需为 8—128 位');
    let accounts = list(KEYS.accounts), row = accounts.find(x => x.account === account);
    if (register) {
      if (row) throw new Error('这个账号已注册，请直接登录');
      const salt = crypto.randomUUID(), hash = await digest(password, salt);
      accounts = list(KEYS.accounts);
      if (accounts.some(x => x.account === account)) throw new Error('这个账号已注册，请直接登录');
      row = { account, mentorId: id('mentor'), salt, hash, profile: {} }; accounts.push(row); write(KEYS.accounts, accounts);
    } else if (!row || row.authType === 'profile' || await digest(password, row.salt) !== row.hash) throw new Error('账号或密码不正确');
    const value = { loggedIn: true, account, mentorId: row.mentorId, registered: !!row.profile?.registered, loginAt: now(), mode: 'local' };
    write(KEYS.auth, value); return value;
  }

  function skus() {
    if (localStorage.getItem(KEYS.skus) === null) write(KEYS.skus, []);
    return list(KEYS.skus);
  }

  /* 统一 1—4 阶段结算方案构建：保证各阶段金额合计与订单实付金额精确一致（T11）。 */
  function buildMilestones(totalAmount, plan) {
    const total = roundFen(Math.max(0, Number(totalAmount) || 0));
    const templates = Array.isArray(plan) && plan.length ? plan : [
      { title: '全额服务交付与验收', ratio: 100, deliverable: '按服务约定完成交付并提交记录', confirmDays: 7 }
    ];
    if (templates.length < 1 || templates.length > 4) {
      throw new Error('分阶段结算节点数量需在 1 至 4 个之间');
    }
    const ratioSum = templates.reduce((sum, item) => sum + Number(item.ratio || 0), 0);
    if (!Number.isFinite(ratioSum) || Math.abs(ratioSum - 100) > 1e-8 || templates.some(item => !(Number(item.ratio) > 0))) {
      throw new Error('各阶段结算比例之和必须等于 100%');
    }
    let allocated = 0;
    return templates.map((item, idx) => {
      const ratio = Number(item.ratio);
      const isLast = idx === templates.length - 1;
        const amount = isLast ? roundFen(total - allocated) : Math.min(roundFen(total - allocated), roundFen(total * ratio / 100));
      allocated = roundFen(allocated + amount);
      return {
        index: idx,
        title: String(item.title || (isLast && templates.length > 1 ? '尾款验收' : `第 ${idx + 1} 阶段`)).trim().slice(0, 40),
        ratio,
        dueDays: Number(item.dueDays) || null,
        amount,
        deliverable: String(item.deliverable || '完成本阶段约定内容并提交交付记录').trim().slice(0, 140),
        confirmDays: Math.max(1, Math.min(30, Number(item.confirmDays) || 7)),
        status: 'pending',
        deliveryNote: '',
        deliveredAt: '',
        confirmedAt: '',
        disputedAt: '',
        disputeReason: '',
        settledAt: ''
      };
    });
  }

  function setSkuStatus(skuId, status) {
    const mentor = requireMentor(true), items = skus();
    const item = items.find(x => x.id === skuId && !x.example && x.providerId === mentor.mentorId);
    if (!item || !['on_shelf','off_shelf'].includes(status)) throw new Error('无法更改这项服务的状态');
    if (status === 'on_shelf' && item.adminOffShelfReason) throw new Error('请先联系平台确认下架原因');
    item.status = status;
    item.updatedAt = now();
    write(KEYS.skus, items);
  }

  function upsertSku(input) {
    const a = requireMentor(true), items = skus(), current = input.id ? items.find(x => x.id === input.id) : null;
    if (input.id && (!current || current.providerId !== a.mentorId)) throw new Error('只能管理自己发布的商品');
    const cat = categories.find(x => x.id === input.category), p = profile();
    const title = String(input.title || '').trim(), subtitle = String(input.subtitle || '').trim();
    const optionalText = key => String(input[key] ?? current?.[key] ?? '').trim();
    const deliveryContent = optionalText('deliveryContent'), purchaseNotes = optionalText('purchaseNotes');
    if (deliveryContent.length > 1000 || purchaseNotes.length > 1000) throw new Error('交付内容与购买须知各不得超过1000字');
    const rawCover = input.coverImage !== undefined ? String(input.coverImage || '').trim() : String(current?.coverImage || '').trim();
    const coverImage = rawCover && rawCover.length <= 350000 && (/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(rawCover) || /^assets\/(?:market|avatars)\/[a-zA-Z0-9_-]+\.(?:png|webp|jpg|jpeg)$/.test(rawCover)) ? rawCover : '';
    const price = Number(input.price), capacityLeft = Number(input.capacityLeft);
    if (!cat || !disciplines.includes(input.discipline) || title.length < 4 || title.length > 60 || subtitle.length < 8 || subtitle.length > 500 || !String(input.price).trim() || !Number.isFinite(price) || price < 0 || price > 100000 || !String(input.capacityLeft).trim() || !Number.isInteger(capacityLeft) || capacityLeft < 0 || capacityLeft > 99 || !['on_shelf', 'off_shelf'].includes(input.status)) throw new Error('请检查商品标题、交付说明、价格、名额与分类');
    if (/代[写做投考]|保[过奖录]|包[过奖发录]|买卖(?:论文|成果)|售卖(?:竞赛|奖项|结果)/.test(title + subtitle + deliveryContent + purchaseNotes)) throw new Error('请描述真实的经历梳理、规划与反馈服务，不得承诺或售卖结果');
    const deliveryCycle = String(input.deliveryCycle || '').trim().slice(0, 80), serviceMode = String(input.serviceMode || '').trim().slice(0, 80);
    if (!deliveryCycle || !serviceMode) throw new Error('请填写交付周期和服务方式');
    const businessLine = input.businessLine === 'competition' || cat.id === 'competition_coaching' ? 'competition' : 'postgrad';
    const competitionIds = Array.isArray(input.competitionIds)
      ? input.competitionIds.filter(Boolean).slice(0, 8)
      : (typeof input.competitionIds === 'string' && input.competitionIds.trim() ? input.competitionIds.split(',').map(x => x.trim()).filter(Boolean) : (current?.competitionIds || []));
    const competitionTrack = String(input.competitionTrack ?? current?.competitionTrack ?? '').trim().slice(0, 80);
    const milestoneCount = Number(input.milestoneCount || 0);
    let milestonesTemplate = Array.isArray(input.milestonesTemplate) ? input.milestonesTemplate : current?.milestonesTemplate || null;
    if (milestoneCount === 1) {
      milestonesTemplate = [{ title: '全额服务交付与验收', ratio: 100, deliverable: '按服务约定完成全部内容并交付记录', confirmDays: 7 }];
    } else if (milestoneCount === 2) {
      milestonesTemplate = [
        { title: '首期启动与方案梳理', ratio: 40, deliverable: '完成需求诊断、资料梳理与阶段计划', confirmDays: 5 },
        { title: '终期交付与尾款验收', ratio: 60, deliverable: '完成最终辅导复盘与交付清单', confirmDays: 7 }
      ];
    } else if (milestoneCount === 3) {
      milestonesTemplate = [
        { title: '首期启动与规划', ratio: 30, deliverable: '明确准备路线与资料框架', confirmDays: 5 },
        { title: '中期专项指导', ratio: 40, deliverable: '完成核心内容批注/训练与迭代反馈', confirmDays: 7 },
        { title: '终期验收尾款', ratio: 30, deliverable: '完成最终冲刺复盘与交付归档', confirmDays: 7 }
      ];
    } else if (milestoneCount === 4) {
      milestonesTemplate = [
        { title: '首期服务款', ratio: 20, deliverable: '完成初诊评估与阶段计划确认', confirmDays: 5 },
        { title: '第二阶段款', ratio: 30, deliverable: '完成中期核心材料/模型或训练反馈', confirmDays: 7 },
        { title: '第三阶段款', ratio: 30, deliverable: '完成深度迭代修改与模拟演练', confirmDays: 7 },
        { title: '尾款验收', ratio: 20, deliverable: '完成最终交付与复盘清单', confirmDays: 7 }
      ];
    }
    const brief = businessLine === 'competition' && p.showSchoolPublicly === false
      ? [p.competitionTracks || p.specialty || '竞赛辅导教练'].filter(Boolean).join(' · ')
      : ([p.school, p.major, p.destination].filter(Boolean).join(' · ') || '本人申报 · 待核验');
    const value = {
      id: current?.id || id('sku'),
      providerId: a.mentorId,
      providerName: p.name || a.account,
      providerType: businessLine === 'competition' ? '竞赛辅导教练' : (p.competitiveness ? String(p.competitiveness).slice(0, 32) : '同路前辈'),
      providerBrief: brief,
      businessLine,
      entryLine: cat.kind === 'provider' ? 'senior' : cat.kind === 'competition' ? 'competition' : 'special',
      competitionIds,
      competitionTrack,
      milestonesTemplate,
      title,
      subtitle,
      deliveryContent,
      purchaseNotes,
      coverImage,
      category: cat.id,
      categoryLabel: cat.label,
      discipline: input.discipline,
      tags: [cat.label, input.discipline],
      price: roundFen(price),
      capacityLeft,
      ...(current?.adminOffShelfReason ? { adminOffShelfReason: current.adminOffShelfReason } : {}),
      status: current?.status || input.status,
      deliveryCycle,
      serviceMode,
      complianceNote,
      salesCount: current?.salesCount || 0,
      createdAt: current?.createdAt || now(),
      updatedAt: now()
    };
    if (current) items[items.indexOf(current)] = value; else items.unshift(value);
    write(KEYS.skus, items); return value;
  }

  const demands = () => {
    const trades = new Map(skuOrders().filter(o=>o.demandId&&o.status!=='refunded').map(o=>[o.demandId,o]));
    return list(KEYS.demands).map(x => {
      const trade=trades.get(x.id);
      return {
        ...x,
        businessLine: x.businessLine || 'postgrad',
        discipline: x.discipline || '通用学科',
        acceptStatus: trade ? (trade.status==='completed'?'completed':'accepted') : x.acceptStatus || 'open',
        acceptedBy: trade ? {mentorId:trade.providerId,mentorName:trade.providerName,acceptedAt:trade.createdAt} : x.acceptedBy || null
      };
    });
  };
  const orders = () => { const a = requireMentor(false); return list(KEYS.orders).filter(x => x.mentorId === a.mentorId); };
  function studentOrders() {
    const own = new Map(demands().map(item => [item.id, item]));
    return list(KEYS.orders).filter(item => item.sourceType === 'demand' && item.mentorId && own.get(item.sourceId)?.acceptedBy?.mentorId === item.mentorId)
      .map(item => ({ ...item, providerName: own.get(item.sourceId).acceptedBy.mentorName || '服务者' }));
  }

  function workbench() {
    const a = requireMentor(true), rows = read(KEYS.workbench, {});
    return { accepting: true, slots: [], ...rows[a.mentorId] };
  }
  function providerAccepting(providerId) { return read(KEYS.workbench, {})[providerId]?.accepting !== false; }
  function saveWorkbench(value) {
    const a = requireMentor(true), rows = read(KEYS.workbench, {});
    rows[a.mentorId] = value; write(KEYS.workbench, rows); return value;
  }
  function setAccepting(value) {
    if (typeof value !== 'boolean') throw new Error('请选择是否接收新需求');
    return saveWorkbench({ ...workbench(), accepting: value });
  }
  function addSlot(input) {
    const settings = workbench(), date = String(input.date || ''), start = String(input.start || ''), end = String(input.end || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end) || start >= end) throw new Error('请选择有效日期，结束时间需晚于开始时间');
    const day = new Date(date + 'T00:00:00');
    if (!Number.isFinite(day.getTime()) || [day.getFullYear(), String(day.getMonth() + 1).padStart(2, '0'), String(day.getDate()).padStart(2, '0')].join('-') !== date || new Date(date + 'T' + end + ':00').getTime() <= Date.now()) throw new Error('请选择尚未结束的有效日期与时段');
    if (settings.slots.some(s => s.date === date && s.start < end && s.end > start)) throw new Error('这个时段与已有排班重叠，请调整后再保存');
    const slot = { id: id('slot'), date, start, end, note: String(input.note || '').trim().slice(0, 80) };
    saveWorkbench({ ...settings, slots: [...settings.slots, slot].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)) }); return slot;
  }
  function removeSlot(slotId) { const settings = workbench(); saveWorkbench({ ...settings, slots: settings.slots.filter(x => x.id !== slotId) }); }

  function workbenchSummary() {
    const a = requireMentor(false);
    const items = orders();
    const settledDemand = items.filter(x => x.status === 'completed' && x.paymentStatus === 'settled' && Number.isFinite(x.price) && x.price >= 0);
    // 仅统计已由合规结算流程确认的实际已结算订单，不包含体验单模拟金额或未确认/争议订单
    const skuList = skuOrders(a.mentorId);
    const settledSkuIncome = skuList
      .filter(x => !x.demoPayment && x.paymentStatus === 'settled' && Number.isFinite(x.price) && x.price >= 0)
      .reduce((sum, x) => sum + x.price, 0);
    const income = roundFen(settledDemand.reduce((sum, x) => sum + x.price, 0) + settledSkuIncome);
    return {
      active: skuList.filter(x=>x.status==='paid_escrow').length,
      pending: skuList.filter(x=>x.status==='paid_escrow').length,
      completed: skuList.filter(x=>x.status==='completed').length,
      income
    };
  }

  function peerFavorites() {
    const a = requireMentor(true), rows = read(KEYS.peerFavorites, {});
    if (!Array.isArray(rows[a.mentorId])) {
      rows[a.mentorId] = rows.legacyImported ? [] : [...new Set(window.__TL?.savedMentors || [])].filter(x => x !== a.mentorId);
      rows.legacyImported = true;
      write(KEYS.peerFavorites, rows);
    }
    return rows[a.mentorId];
  }
  function togglePeerFavorite(providerId) {
    const a = requireMentor(true), saved = peerFavorites(), rows = read(KEYS.peerFavorites, {});
    if (providerId === a.mentorId || !skus().some(x => x.providerId === providerId) && !saved.includes(providerId)) throw new Error('暂时找不到这位同行，请刷新后重试');
    rows[a.mentorId] = saved.includes(providerId) ? saved.filter(x => x !== providerId) : [...saved, providerId]; write(KEYS.peerFavorites, rows);
    return rows[a.mentorId].includes(providerId);
  }
  function acceptDemand(demandId) {
    const a = requireMentor(true), items = demands(), row = items.find(x => x.id === demandId), allOrders = list(KEYS.orders);
    if (!workbench().accepting) throw new Error('你已暂停接单，请在个人中心恢复后再承接新需求');
    if (!row || row.status !== 'published' || row.acceptStatus !== 'open' || allOrders.some(x => x.sourceType === 'demand' && x.sourceId === demandId)) throw new Error('该需求已被承接或已撤回，请刷新列表');
    row.acceptStatus = 'accepted'; row.updatedAt = now(); row.acceptedBy = { mentorId: a.mentorId, mentorName: profile().name || a.account, acceptedAt: row.updatedAt };
    const publicTitle = String(row.description || '').replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, '[手机号已隐藏]').replace(/(?<!\d)\d{17}[\dXx](?!\d)/g, '[证件号已隐藏]').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[邮箱已隐藏]');
    const order = { id: id('order'), mentorId: a.mentorId, sourceType: 'demand', sourceId: row.id, businessLine: row.businessLine || 'postgrad', competitionId: row.competitionId || '', title: publicTitle, studentLabel: '匿名学生', discipline: row.discipline, categoryLabel: (row.categories || []).join('、'), price: null, status: 'negotiating', createdAt: now(), updatedAt: now(), note: '需求承接记录，服务范围与费用待双方确认；未付款。' };
    allOrders.unshift(order); commitDemands(items, allOrders); return order;
  }
  function completeOrder(orderId) {
    const a = requireMentor(true), allOrders = list(KEYS.orders), row = allOrders.find(x => x.id === orderId && x.mentorId === a.mentorId);
    if (!row || row.status !== 'in_progress') throw new Error('订单不存在或状态已变化');
    row.status = 'completed'; row.updatedAt = now();
    const items = demands(), d = items.find(x => x.id === row.sourceId);
    if (row.sourceType === 'demand' && d?.acceptedBy?.mentorId === a.mentorId) { d.acceptStatus = 'completed'; d.updatedAt = now(); }
    commitDemands(items, allOrders);
  }

  function inferDiscipline(p, skuList) {
    if (p?.discipline && disciplines.includes(p.discipline)) return p.discipline;
    const skuDisc = skuList.map(s => s.discipline).find(d => disciplines.includes(d));
    if (skuDisc) return skuDisc;
    const text = [p?.major, p?.destination, p?.services, p?.specialty].filter(Boolean).join(' ');
    if (/计算机|软件|人工智能|信息|通信|电子|网安|自动化/.test(text)) return '计算机类';
    if (/金融|经济|会计|管理|商科|国贸|财政|工商/.test(text)) return '经管类';
    if (/机械|力学|土木|材料|能源|电气|工程/.test(text)) return '工科/机械';
    if (/数学|统计|应用统计|物理|运筹/.test(text)) return '数理统计';
    if (/新闻|传播|法学|文学|历史|社会|哲|心理|教育|外语|语言/.test(text)) return '人文社科';
    return '通用学科';
  }

  function inferProviderCategories(p, planningSkus) {
    const set = new Set();
    planningSkus.forEach(s => { if (providerCategoryIds.includes(s.category)) set.add(s.category); });
    const caps = Array.isArray(p?.capabilities) ? p.capabilities : [];
    const capText = caps.join(' ');
    if(p.selectedDirections?.includes('exam') || /考研复试/.test(capText))set.add('retest');
    if (caps.includes('保研规划辅导') || /保研规划|院校定位|夏令营申请|预推免申请|全流程规划/.test(capText)) set.add('guidance');
    if (caps.includes('科研竞赛规划（保研延伸）') || /科研竞赛|项目经历梳理|文献阅读复盘|大创经历|竞赛经历/.test(capText)) set.add('research_ext');
    if (caps.includes('竞赛专项辅导') || normalizeQualifications(p).includes('competition')) set.add('competition_coaching');
    if (!set.size && p?.services) {
      if (/保研规划|申请规划|院校定位|全流程|规划辅导/.test(p.services)) set.add('guidance');
      if (/科研|竞赛|建模/.test(p.services)) set.add('research_ext');
    }
    return [...set];
  }

  function providers(options = {}) {
    const includeIds = new Set(Array.isArray(options.includeIds) ? options.includeIds : []);
    const allMode = !!options.includeAll || !!options.businessLine || !!options.competitionId;
    const allSkus = skus().filter(x => !x.example && x.status === 'on_shelf');
    const accountMap = new Map();
    list(KEYS.accounts).forEach(row => {
      if (row && row.mentorId && row.profile?.registered) accountMap.set(row.mentorId, row.profile);
    });
    const skuGroups = new Map();
    allSkus.forEach(item => {
      if (!skuGroups.has(item.providerId)) skuGroups.set(item.providerId, []);
      skuGroups.get(item.providerId).push(item);
    });
    const allReviews = read('tonglu-order-reviews-v1', []);
    const allSkuOrders = read(KEYS.skuOrders, []);
    const allDemandOrders = read(KEYS.orders, []);
    const ids = new Set([...accountMap.keys(), ...skuGroups.keys()]);
    const result = [];
    ids.forEach(providerId => {
      const p = accountMap.get(providerId) || {};
      const ownSkus = skuGroups.get(providerId) || [];
      const planningSkus = ownSkus.filter(x => providerCategoryIds.includes(x.category));
      const matchedCats = inferProviderCategories(p, planningSkus);
      const quals = normalizeQualifications(p);
      const hasCompetitionSku = ownSkus.some(s => s.businessLine === 'competition' || s.category === 'competition_coaching');
      const businessLines = [...new Set([...quals, ...(hasCompetitionSku ? ['competition'] : []), ...(ownSkus.some(s => (s.businessLine || 'postgrad') === 'postgrad') ? ['postgrad'] : [])])];
      const competitionIds = [...new Set([
        ...(Array.isArray(p.competitionIds) ? p.competitionIds : []),
        ...ownSkus.flatMap(s => Array.isArray(s.competitionIds) ? s.competitionIds : [])
      ].filter(Boolean))];
      if (!allMode && !matchedCats.length && !includeIds.has(providerId)) return;
      if (options.businessLine && !businessLines.includes(options.businessLine)) return;
      if (options.competitionId && !competitionIds.includes(options.competitionId)) return;

      const first = planningSkus[0] || ownSkus[0];
      const discSet = new Set();
      if (p.discipline && disciplines.includes(p.discipline)) discSet.add(p.discipline);
      planningSkus.forEach(s => { if (disciplines.includes(s.discipline)) discSet.add(s.discipline); });
      ownSkus.forEach(s => { if (disciplines.includes(s.discipline)) discSet.add(s.discipline); });
      const primaryDiscipline = inferDiscipline(p, planningSkus.length ? planningSkus : ownSkus);
      discSet.add(primaryDiscipline);

      const showSchoolPublicly = p.showSchoolPublicly !== undefined ? !!p.showSchoolPublicly : quals.includes('postgrad');
      const publicSchoolLine = showSchoolPublicly ? [p.school, p.major, p.destination].filter(Boolean).join(' · ') : '';
      const brief = publicSchoolLine || (quals.includes('competition') ? (p.competitionTracks || p.specialty || '竞赛专项辅导教练') : (first?.providerBrief || '本人申报 · 待核验'));
      const verifications = normalizeVerifications(p);
      const pReviews = Array.isArray(allReviews) ? allReviews.filter(r => r && r.providerId === providerId) : [];
      const completedOrderCount = (Array.isArray(allSkuOrders) ? allSkuOrders.filter(o => o && o.providerId === providerId && o.status === 'completed').length : 0);

      result.push({
        id: providerId,
        name: p.name || first?.providerName || '服务者',
        providerType: p.onboardingV21?.version === 2 && p.selectedDirections?.includes('exam') && !p.selectedDirections.includes('bao')
          ? (p.selectedDirections.includes('comp') ? '考研复试与竞赛指导' : '考研复试指导')
          : businessLines.includes('competition') && !businessLines.includes('postgrad') ? '竞赛辅导教练' : (p.competitiveness ? String(p.competitiveness).slice(0, 36) : (first?.providerType || '同路前辈')),
        avatarUrl: typeof p.avatarUrl === 'string' && p.avatarUrl.length <= 350000 && (/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.avatarUrl) || /^assets\/(?:market|avatars)\/[a-zA-Z0-9_-]+\.(?:png|webp|jpg|jpeg)$/.test(p.avatarUrl) || /^https:\/\/[a-zA-Z0-9.-]+(?::443)?\/[^\s"'<>\\]+$/.test(p.avatarUrl)) ? p.avatarUrl : '',
        competitiveness: typeof p.competitiveness === 'string' ? p.competitiveness.trim().slice(0, 80) : '',
        avgReplyTime: typeof p.avgReplyTime === 'string' ? p.avgReplyTime.trim().slice(0, 30) : '',
        qualifications: quals,
        businessLines,
        showSchoolPublicly,
        school: showSchoolPublicly ? (p.school || '') : '',
        major: showSchoolPublicly ? (p.major || '') : '',
        destination: p.destination || '',
        summerCamp: p.summerCamp || '',
        preAdmission: p.preAdmission || '',
        competitionIds,
        competitionTracks: p.competitionTracks || '',
        personalAwards: p.personalAwards || p.certificates || '',
        studentAwardCases: p.studentAwardCases || (p.onboardingV21?.version === 2 ? '' : p.cases || ''),
        projectShowcase: p.projectShowcase || p.achievements || '',
        achievements: typeof p.achievements === 'string' && p.achievements.trim() ? p.achievements : (p.projectShowcase || ''),
        brief,
        bio: window.TL13?.bio(providerId) || p.bio || first?.subtitle || '',
        services: p.services || '',
        specialty: p.specialty || '',
        teachingYears: p.teachingYears || '',
        conditions: p.conditions || '',
        capabilities: Array.isArray(p.capabilities) ? p.capabilities : [],
        categories: matchedCats,
        categoryLabels: matchedCats.length ? matchedCats.map(cid => categories.find(c => c.id === cid)?.label).filter(Boolean) : [...new Set(ownSkus.map(s => s.categoryLabel).filter(Boolean))],
        discipline: primaryDiscipline,
        disciplines: [...discSet],
        verifications,
        accepting: providerAccepting(providerId),
        skus: planningSkus,
        allSkus: ownSkus,
        postgradSkus: ownSkus.filter(s => (s.businessLine || 'postgrad') === 'postgrad'),
        competitionSkus: ownSkus.filter(s => s.businessLine === 'competition'),
        reviewCount: pReviews.length,
        avgRating: pReviews.length ? roundFen(pReviews.reduce((s, r) => s + Number(r.rating || 5), 0) / pReviews.length) : null,
        completedOrderCount,
        minPrice: ownSkus.length ? Math.min(...ownSkus.map(s => s.price)) : null
      });
    });
    return result;
  }

  function skuOrders(mentorId) {
    const rows = list(KEYS.skuOrders);
    return mentorId ? rows.filter(x => x.providerId === mentorId) : rows;
  }

  function createSkuOrder(skuId, options = {}) {
    const items = skus(), item = items.find(x => !x.example && x.id === skuId && x.status === 'on_shelf');
    if (!item) throw new Error('该服务商品已下架或不存在');
    if (!providerAccepting(item.providerId)) throw new Error('该服务者已暂停接单，暂时无法下单');
    if (!(item.capacityLeft > 0)) throw new Error('该服务当前名额已满');

    const all = skuOrders();
    if (options.submitToken && all.some(x => x.submitToken === options.submitToken)) {
      throw new Error('该订单已提交，请勿重复下单');
    }

    const originalPrice = roundFen(item.price);
    let discountAmount = 0;
    let appliedCoupon = null;
    if (options.couponId && typeof window !== 'undefined' && window.TongluV12?.availableCoupons) {
      const eligible = window.TongluV12.availableCoupons(originalPrice, item.businessLine || 'postgrad');
      const cpn = eligible.find(c => c.id === options.couponId);
      if (cpn) {
        discountAmount = roundFen(Math.min(originalPrice, Number(cpn.amount || 0)));
        appliedCoupon = { id: cpn.id, title: cpn.title, amount: discountAmount };
      }
    }
    const finalPrice = roundFen(Math.max(0, originalPrice - discountAmount));
    const milestones = buildMilestones(finalPrice, item.milestonesTemplate);

    const channel = options.channel === 'alipay' ? 'alipay' : 'wechat';
    const channelLabel = channel === 'alipay' ? '支付宝' : '微信支付';
    const buyerNote = String(options.note || '').trim().slice(0, 300);
    const createdAt = now();
    const orderNo = 'TL' + createdAt.replace(/\D/g, '').slice(0, 14) + Math.floor(100 + Math.random() * 900);
    const row = {
      id: id('buy'),
      orderNo,
      submitToken: options.submitToken ? String(options.submitToken).slice(0, 64) : '',
      sourceType: 'sku_checkout',
      deliveryContent: item.deliveryContent || item.subtitle,
      entryLine: item.entryLine, commissionRate: window.TL13?.config.commissionRate,
      studentId: window.TL13?.studentId(),
      businessLine: item.businessLine || 'postgrad',
      competitionIds: Array.isArray(item.competitionIds) ? item.competitionIds : [],
      skuId: item.id,
      providerId: item.providerId,
      providerName: item.providerName,
      providerBrief: item.providerBrief,
      studentName: String(options.studentName || '同路同学').trim().slice(0, 40),
      title: item.title,
      subtitle: item.subtitle,
      category: item.category,
      categoryLabel: item.categoryLabel,
      discipline: item.discipline,
      deliveryCycle: item.deliveryCycle,
      serviceMode: item.serviceMode,
      originalPrice,
      discountAmount,
      coupon: appliedCoupon,
      price: finalPrice,
      planVersion: 1,
      milestones,
      channel,
      channelLabel,
      tradeNo: String(options.tradeNo || '').slice(0, 80),
      demoPayment: options.demoPayment !== false,
      buyerNote,
      status: 'paid_escrow',
      paymentStatus: 'escrow',
      escrowNote: options.demoPayment !== false
        ? (milestones.length > 1 ? `流程体验单（未真实扣款）：已一次性模拟托管全款，共 ${milestones.length} 个结算阶段，每阶段交付并确认后按约释放。` : '流程体验单（未真实扣款）：模拟平台担保托管，确认验收后标记完成。')
        : (milestones.length > 1 ? `平台担保托管中，共 ${milestones.length} 个阶段节点，按阶段交付确认后释放。` : '平台担保托管中，确认服务交付后结算给服务者。'),
      createdAt,
      updatedAt: createdAt
    };
    all.unshift(row);
    item.capacityLeft = Math.max(0, item.capacityLeft - 1);
    item.salesCount = (item.salesCount || 0) + 1;
    item.updatedAt = createdAt;
    const beforeSkus = localStorage.getItem(KEYS.skus);
    write(KEYS.skus, items);
    try {
      write(KEYS.skuOrders, all);
    } catch (error) {
      if (beforeSkus === null) localStorage.removeItem(KEYS.skus); else localStorage.setItem(KEYS.skus, beforeSkus);
      throw error;
    }
    if (appliedCoupon && typeof window !== 'undefined' && window.TongluV12?.markCouponUsed) {
      try { window.TongluV12.markCouponUsed(appliedCoupon.id, row.id); } catch (_) {}
    }
    return row;
  }

  function ensureOrderMilestones(row) {
    if (!Array.isArray(row.milestones) || !row.milestones.length) {
      row.milestones = buildMilestones(row.price, null);
      if (row.status === 'completed') {
        row.milestones[0].status = 'confirmed';
        row.milestones[0].confirmedAt = row.updatedAt || now();
      }
    }
    return row.milestones;
  }

  /* 辅导者提交阶段交付记录/凭证（T11：无交付凭证不可直接完成结算） */
  function submitMilestoneDelivery(orderId, milestoneIndex, deliveryNote) {
    const all = skuOrders(), row = all.find(x => x.id === orderId);
    if (!row) throw new Error('订单不存在');
    if(window.__TL.role!=='mentor'||row.providerId!==auth()?.mentorId||row.status!=='paid_escrow')throw Error('当前订单不可提交交付');
    if (row.status === 'completed' || row.status === 'refunded') throw new Error('该订单已终结，无需提交交付');
    const ms = ensureOrderMilestones(row);
    const idx = Number(milestoneIndex);
    const stage = ms[idx];
    if (!stage) throw new Error('阶段节点不存在');
    if (stage.status === 'confirmed' || stage.status === 'refunded') throw new Error('该阶段已结算或退款，不可重复提交');
    if (stage.status === 'disputed') throw new Error('该阶段处于争议暂停状态，请先完成平台处理');
    const prevUnfinished = ms.slice(0, idx).some(m => m.status !== 'confirmed');
    if (prevUnfinished) throw new Error('请先完成并确认上一阶段服务');
    const note = String(deliveryNote || '').trim().slice(0, 400);
    if (note.length < 4) throw new Error('请填写至少 4 字的阶段完成记录或交付凭证说明');
    stage.status = 'delivered';
    stage.deliveryNote = note;
    stage.deliveredAt = now();
    row.updatedAt = now();
    write(KEYS.skuOrders, all);
    return row;
  }

  /* 学生确认阶段交付并释放该阶段款项（T11/T12：未提交交付记录或争议暂停中不可放款） */
  function confirmMilestone(orderId, milestoneIndex) {
    const all = skuOrders(), row = all.find(x => x.id === orderId);
    if (!row) throw new Error('订单不存在');
    if(!window.TL13.canConfirm(row))throw Error('当前订单不可验收');
    const ms = ensureOrderMilestones(row);
    const stage = ms[Number(milestoneIndex)];
    if (!stage) throw new Error('阶段节点不存在');
    if (stage.status === 'confirmed') throw new Error('该阶段已确认释放，请勿重复操作');
    if (stage.status === 'refunded') throw new Error('该阶段已退款，无法再放款');
    if (stage.status === 'disputed') throw new Error('该阶段处于争议暂停状态，不可自动或手动放款');
    if (stage.status !== 'delivered') throw new Error('辅导者尚未提交本阶段交付记录，不可提前放款');
    stage.status = 'confirmed';
    stage.confirmedAt = now();
    stage.settledAt = now();
    const allDone = ms.every(m => m.status === 'confirmed' || m.status === 'refunded');
    const anyRefunded = ms.some(m => m.status === 'refunded');
    if (allDone) {
      row.status = anyRefunded && ms.every(m => m.status === 'refunded') ? 'refunded' : 'completed';
      row.paymentStatus = row.demoPayment ? 'demo_settled' : 'settled';
      row.escrowNote = row.demoPayment
        ? '全部阶段已确认验收（流程体验单，未产生真实资金结算）。'
        : '全部阶段已确认验收，订单已完成并进入结算流程。';
    }
    row.updatedAt = now();
    write(KEYS.skuOrders, all);
    return row;
  }

  /* 学生提出异议 -> 立即暂停对应阶段放款并进入平台争议队列（T11/T12） */
  function disputeMilestone(orderId, milestoneIndex, reason) {
    const all = skuOrders(), row = all.find(x => x.id === orderId);
    if (!row) throw new Error('订单不存在');
    if(!window.TL13.canConfirm(row))throw Error('当前订单不可申请异议');
    const ms = ensureOrderMilestones(row);
    const stage = ms[Number(milestoneIndex)];
    if (!stage) throw new Error('阶段节点不存在');
    if (stage.status === 'confirmed' || stage.status === 'refunded') throw new Error('该阶段已完成结算或退款');
    if (stage.status === 'disputed') throw new Error('该阶段已提交异议并暂停放款，平台正在处理中');
    const text = String(reason || '').trim().slice(0, 300);
    if (text.length < 4) throw new Error('请填写至少 4 字的异议原因，便于平台核实');
    stage.status = 'disputed';
    stage.disputedAt = now();
    stage.disputeReason = text;
    row.status = 'disputed';
    row.escrowNote = `第 ${stage.index + 1} 阶段（${stage.title}）已由学生提出异议，对应阶段款项已暂停释放，等待平台处理。`;
    row.updatedAt = now();
    write(KEYS.skuOrders, all);
    try {
      const key = 'tonglu-admin-disputes-v1';
      const disputes = read(key, []);
      if (Array.isArray(disputes)) {
        disputes.unshift({
          id: 'DSP-MS-' + Date.now().toString(36).toUpperCase().slice(-5),
          orderId: row.id,
          orderNo: row.orderNo,
          milestoneIndex: stage.index,
          milestoneTitle: stage.title,
          studentName: row.studentName,
          providerId: row.providerId,
          providerName: row.providerName,
          title: `${row.title} · ${stage.title}`,
          amount: stage.amount,
          reason: text,
          status: 'open',
          createdAt: now(),
          updatedAt: now()
        });
        write(key, disputes.slice(0, 80));
      }
    } catch (_) {}
    return row;
  }

  /* 平台处理阶段争议：支持释放或退款，严格防止重复放款/重复退款（T12） */
  function resolveMilestoneDispute(orderId, milestoneIndex, decision, note = '') {
    const all = skuOrders(), row = all.find(x => x.id === orderId);
    if (!row) throw new Error('订单不存在');
    const ms = ensureOrderMilestones(row);
    const stage = ms[Number(milestoneIndex)];
    if (!stage || stage.status !== 'disputed') throw new Error('该阶段不在争议处理状态，不可重复裁决');
    if (decision === 'release') {
      stage.status = 'confirmed';
      stage.confirmedAt = now();
      stage.settledAt = now();
      stage.resolutionNote = String(note || '平台核实交付有效，释放本阶段款项').slice(0, 200);
    } else if (decision === 'refund') {
      stage.status = 'refunded';
      stage.refundedAt = now();
      stage.resolutionNote = String(note || '平台核实支持本阶段退款').slice(0, 200);
    } else {
      throw new Error('裁决类型须为 release 或 refund');
    }
    const stillDisputed = ms.some(m => m.status === 'disputed');
    const allSettled = ms.every(m => m.status === 'confirmed' || m.status === 'refunded');
    if (stillDisputed) {
      row.status = 'disputed';
    } else if (allSettled) {
      row.status = ms.every(m => m.status === 'refunded') ? 'refunded' : 'completed';
      row.paymentStatus = ms.every(m => m.status === 'refunded') ? 'refunded' : (row.demoPayment ? 'demo_settled' : 'settled');
    } else {
      row.status = 'paid_escrow';
    }
    row.escrowNote = `第 ${stage.index + 1} 阶段争议已处理：${stage.resolutionNote}`;
    row.updatedAt = now();
    write(KEYS.skuOrders, all);
    return row;
  }

  function confirmSkuOrder(orderId) {
    const all = skuOrders(), row = all.find(x => x.id === orderId);
    if (!row || !['paid_escrow'].includes(row.status)) throw new Error('订单不存在、处于争议暂停中或已完成验收');
    const ms = ensureOrderMilestones(row);
    if (window.__TL.role!=='student'||row.studentId&&row.studentId!==TL13.studentId()||ms.some(m=>m.status==='pending')) throw new Error('请等待服务者交付后再确认');
    if (ms.some(m => m.status === 'disputed')) throw new Error('订单存在争议阶段，暂不可整单确认');
    ms.forEach(m => {
      if (m.status === 'pending' || m.status === 'delivered') {
        m.status = 'confirmed';
        m.confirmedAt = now();
        m.settledAt = now();
      }
    });
    row.status = 'completed';
    row.paymentStatus = row.demoPayment ? 'demo_settled' : 'settled';
    row.updatedAt = now();
    row.escrowNote = row.demoPayment
      ? '已完成验收（流程体验单，未产生真实资金结算）。'
      : '已确认验收，订单已完成并进入结算流程。';
    write(KEYS.skuOrders, all);
    return row;
  }

  window.TongluMarket = {
    KEYS,
    categories,
    goodsCategoryIds,
    providerCategoryIds,
    competitionCategoryIds,
    disciplines,
    complianceNote,
    normalizeQualifications,
    normalizeVerifications,
    buildMilestones,
    auth,
    requireMentor,
    profile,
    saveProfile,
    registrationProfile,
    registerProfile,
    signIn,
    signOut,
    skus,
    providers,
    upsertSku,
    setSkuStatus,
    demands,
    orders,
    studentOrders,
    skuOrders,
    createSkuOrder,
    confirmSkuOrder,
    submitMilestoneDelivery,
    confirmMilestone,
    disputeMilestone,
    resolveMilestoneDispute,
    acceptDemand,
    completeOrder,
    workbench,
    setAccepting,
    providerAccepting,
    addSlot,
    removeSlot,
    workbenchSummary,
    peerFavorites,
    togglePeerFavorite
  };
})();
