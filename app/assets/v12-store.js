/* 同路 V1.2 扩展数据层：经验社区、权益与额度配置、经营指标、真实订单评价、赛事收藏、AI草稿与新手引导。
 * 数据保存在当前浏览器 localStorage，与 /admin/ 后台同源实时联动。
 */
(function (root) {
  'use strict';

  const KEYS = {
    community: 'tonglu-community-posts-v1',
    rightsConfig: 'tonglu-rights-config-v1',
    get rightsLedger(){return 'tonglu-rights-ledger-v1'+(window.__TL?.role==='mentor'?':'+window.TongluMarket?.auth()?.mentorId:'');},
    get rightsState(){return 'tonglu-rights-state-v1'+(window.__TL?.role==='mentor'?':'+window.TongluMarket?.auth()?.mentorId:'');},
    metrics: 'tonglu-mentor-metrics-v1',
    reviews: 'tonglu-order-reviews-v1',
    savedCompetitions: 'tonglu-saved-competitions-v1',
    aiDemandDraft: 'tonglu-ai-demand-draft-v1',
    onboarding: 'tonglu-onboarding-v1'
  };

  const COMMUNITY_CATEGORIES = ['保研经验', '竞赛经验', '考研复试', '求助问答', '匿名树洞'];

  const now = () => new Date().toISOString();
  const uid = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      const parsed = JSON.parse(raw);
      return parsed === null || parsed === undefined ? fallback : parsed;
    } catch (_) {
      return fallback;
    }
  }

  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
    return value;
  }

  function list(key) {
    const val = read(key, []);
    return Array.isArray(val) ? val : [];
  }

  /* ==================== 1. 赛事收藏 ==================== */
  function savedCompetitions() {
    return list(KEYS.savedCompetitions);
  }
  function isCompetitionSaved(compId) {
    return savedCompetitions().includes(compId);
  }
  function toggleSavedCompetition(compId) {
    const cur = savedCompetitions();
    const next = cur.includes(compId) ? cur.filter(x => x !== compId) : [compId, ...cur];
    write(KEYS.savedCompetitions, next);
    return next.includes(compId);
  }

  /* ==================== 2. AI 生成需求草稿与隐私授权 ==================== */
  function getAiDemandDraft() {
    const d = read(KEYS.aiDemandDraft, null);
    return d && typeof d === 'object' ? d : null;
  }
  function setAiDemandDraft(draft) {
    if (!draft) {
      localStorage.removeItem(KEYS.aiDemandDraft);
      return null;
    }
    const clean = {
      businessLine: draft.businessLine === 'competition' ? 'competition' : 'postgrad',
      categories: Array.isArray(draft.categories) ? draft.categories.slice(0, 4) : [],
      discipline: String(draft.discipline || '通用学科'),
      competitionId: String(draft.competitionId || ''),
      description: String(draft.description || '').trim().slice(0, 800),
      expectedTime: /^\d{4}-\d{2}-\d{2}$/.test(String(draft.expectedTime || '')) ? String(draft.expectedTime) : '',
      noticeTitle: String(draft.noticeTitle || '').trim().slice(0, 140),
      noticeSummary: String(draft.noticeSummary || '').trim().slice(0, 300),
      sourcePrompt: String(draft.sourcePrompt || '').trim().slice(0, 300),
      // 隐私红线（T07）：AI 草稿默认绝不自动公开个人档案或定位摘要，必须由学生显式勾选授权。
      shareProfileFields: {
        school: false,
        major: false,
        grade: false,
        rank: false,
        targetSchool: false,
        noticeSummary: false
      },
      createdAt: draft.createdAt || now()
    };
    return write(KEYS.aiDemandDraft, clean);
  }
  function clearAiDemandDraft() {
    localStorage.removeItem(KEYS.aiDemandDraft);
  }

  /* ==================== 3. 新手引导「带你认识同路」 ==================== */
  function getOnboardingState() {
    const s = read(KEYS.onboarding, null);
    return s && typeof s === 'object' ? s : { completed: false, skipped: false, updatedAt: '' };
  }
  function markOnboarding(status) {
    const next = {
      completed: status === 'completed',
      skipped: status === 'skipped',
      updatedAt: now()
    };
    return write(KEYS.onboarding, next);
  }

  /* ==================== 4. 经验社区（帖子、互动、匿名与举报审核） ==================== */
  function posts(options = {}) {
    const all = list(KEYS.community);
    if (options.includeHidden) return all;
    return all.filter(p => p && p.status === 'published');
  }

  function createPost(input = {}) {
    const title = String(input.title || '').trim().slice(0, 80);
    const body = String(input.body || '').trim().slice(0, 3000);
    const category = COMMUNITY_CATEGORIES.includes(input.category) ? input.category : '保研经验';
    if (title.length < 4) throw new Error('帖子标题请至少填写 4 个字');
    if (body.length < 10) throw new Error('帖子正文请至少填写 10 个字');
    const authorRole = input.authorRole === 'mentor' ? 'mentor' : 'student';
    const anonymous = authorRole === 'student' && (category === '匿名树洞' || !!input.anonymous);
    const authorId = String(input.authorId || (authorRole === 'mentor' ? 'mentor-local' : 'student-local'));
    const rawAuthorName = String(input.authorName || (authorRole === 'mentor' ? '同路辅导者' : '同路同学')).trim().slice(0, 40);
    const tags = (Array.isArray(input.tags) ? input.tags : String(input.tags || '').split(/[,，、\s]+/))
      .map(x => String(x || '').trim().slice(0, 16))
      .filter(Boolean)
      .slice(0, 6);
    const image = typeof input.image === 'string' && input.image.startsWith('data:image/') && input.image.length <= 700000 ? input.image : '';
    const post = {
      id: uid('post'),
      authorRole,
      authorId,
      authorName: anonymous ? '匿名同学' : rawAuthorName,
      realAuthorName: rawAuthorName,
      anonymous,
      anonymousScopeNote: anonymous ? '前台展示为“匿名同学”；平台后台保留发布主体与安全审核留痕。' : '',
      title,
      body,
      category,
      tags,
      linkedSchool: String(input.linkedSchool || '').trim().slice(0, 60),
      linkedMajor: String(input.linkedMajor || '').trim().slice(0, 60),
      linkedCompetitionId: String(input.linkedCompetitionId || '').trim().slice(0, 60),
      year: String(input.year || '').trim().slice(0, 10),
      image,
      attachment: input.attachment || null,
      likes: [],
      favorites: [],
      comments: [],
      reports: [],
      status: 'published',
      moderationNote: '',
      createdAt: now(),
      updatedAt: now()
    };
    const all = list(KEYS.community);
    all.unshift(post);
    write(KEYS.community, all);
    return post;
  }

  function updatePost(postId, patch = {}, actorId) {
    const all = list(KEYS.community);
    const row = all.find(x => x.id === postId);
    if (!row) throw new Error('帖子不存在');
    if (actorId && row.authorId !== actorId) throw new Error('只能编辑自己发布的帖子');
    if (patch.title !== undefined) {
      const t = String(patch.title).trim().slice(0, 80);
      if (t.length < 4) throw new Error('帖子标题请至少填写 4 个字');
      row.title = t;
    }
    if (patch.body !== undefined) {
      const b = String(patch.body).trim().slice(0, 3000);
      if (b.length < 10) throw new Error('帖子正文请至少填写 10 个字');
      row.body = b;
    }
    if(patch.image) row.image=patch.image;
    if(patch.attachment)row.attachment=patch.attachment;
    if(row.authorRole==='student'&&patch.category==='匿名树洞'){row.anonymous=true;row.authorName='匿名同学';}
    if (patch.category && COMMUNITY_CATEGORIES.includes(patch.category)) row.category = patch.category;
    if (patch.linkedSchool !== undefined) row.linkedSchool = String(patch.linkedSchool).trim().slice(0, 60);
    if (patch.linkedMajor !== undefined) row.linkedMajor = String(patch.linkedMajor).trim().slice(0, 60);
    if (patch.linkedCompetitionId !== undefined) row.linkedCompetitionId = String(patch.linkedCompetitionId).trim().slice(0, 60);
    if (patch.year !== undefined) row.year = String(patch.year).trim().slice(0, 10);
    if (patch.tags !== undefined) {
      row.tags = (Array.isArray(patch.tags) ? patch.tags : String(patch.tags || '').split(/[,，、\s]+/))
        .map(x => String(x || '').trim().slice(0, 16)).filter(Boolean).slice(0, 6);
    }
    row.updatedAt = now();
    write(KEYS.community, all);
    return row;
  }

  function deletePost(postId, actorId) {
    const all = list(KEYS.community);
    const row = all.find(x => x.id === postId);
    if (!row) throw new Error('帖子不存在');
    if (actorId && row.authorId !== actorId) throw new Error('只能删除自己发布的帖子');
    write(KEYS.community, all.filter(x => x.id !== postId));
    return true;
  }

  function togglePostLike(postId, actorId = 'student-local') {
    const all = list(KEYS.community);
    const row = all.find(x => x.id === postId && x.status === 'published');
    if (!row) throw new Error('帖子不存在或已下架');
    row.likes = Array.isArray(row.likes) ? row.likes : [];
    const has = row.likes.includes(actorId);
    row.likes = has ? row.likes.filter(x => x !== actorId) : [...row.likes, actorId];
    write(KEYS.community, all);
    return !has;
  }

  function togglePostFavorite(postId, actorId = 'student-local') {
    const all = list(KEYS.community);
    const row = all.find(x => x.id === postId && x.status === 'published');
    if (!row) throw new Error('帖子不存在或已下架');
    row.favorites = Array.isArray(row.favorites) ? row.favorites : [];
    const has = row.favorites.includes(actorId);
    row.favorites = has ? row.favorites.filter(x => x !== actorId) : [...row.favorites, actorId];
    write(KEYS.community, all);
    return !has;
  }

  function addPostComment(postId, input = {}) {
    const all = list(KEYS.community);
    const row = all.find(x => x.id === postId && x.status === 'published');
    if (!row) throw new Error('帖子不存在或已下架');
    const text = String(input.text || '').trim().slice(0, 500);
    if (text.length < 2) throw new Error('评论内容请至少输入 2 个字');
    const authorRole = input.authorRole === 'mentor' ? 'mentor' : 'student';
    const anonymous = authorRole === 'student' && !!input.anonymous;
    const comment = {
      id: uid('cmt'),
      authorRole,
      authorId: String(input.authorId || (authorRole === 'mentor' ? 'mentor-local' : 'student-local')),
      authorName: anonymous ? '匿名同学' : String(input.authorName || (authorRole === 'mentor' ? '同路辅导者' : '同路同学')).trim().slice(0, 40),
      anonymous,
      text,
      createdAt: now()
    };
    row.comments = Array.isArray(row.comments) ? row.comments : [];
    row.comments.push(comment);
    row.updatedAt = now();
    write(KEYS.community, all);
    return comment;
  }

  function reportPost(postId, input = {}) {
    const all = list(KEYS.community);
    const row = all.find(x => x.id === postId);
    if (!row) throw new Error('帖子不存在');
    const reason = String(input.reason || '涉嫌违规广告或不当内容').trim().slice(0, 200);
    const report = {
      id: uid('rep'),
      reporterId: String(input.reporterId || 'student-local'),
      reporterRole: input.reporterRole === 'mentor' ? 'mentor' : 'student',
      reason,
      at: now()
    };
    row.reports = Array.isArray(row.reports) ? row.reports : [];
    row.reports.push(report);
    write(KEYS.community, all);
    // 同步推送到 /admin/ 审核线索，确保内容安全闭环
    try {
      const safetyKey = 'tonglu-admin-safety-v1';
      const clues = read(safetyKey, []);
      if (Array.isArray(clues)) {
        clues.unshift({
          id: 'CLUE-POST-' + Date.now().toString(36).toUpperCase().slice(-5),
          postId: row.id,
          chatId: '',
          providerId: row.authorRole === 'mentor' ? row.authorId : '',
          providerName: row.realAuthorName || row.authorName,
          studentName: row.authorRole === 'student' ? (row.realAuthorName || '学生用户') : '社区读者',
          risk: 'medium',
          source: 'user_report',
          sourceLabel: '社区举报',
          type: '经验社区帖子举报',
          status: 'pending',
          hitSummary: `帖子《${row.title}》被举报：${reason}`,
          officialHint: row.anonymous ? '该帖为前台匿名发布，后台仅向审核员展示留痕主体用于核查。' : '',
          contextSnippet: [{ index: 0, who: row.authorRole, sender: `${row.realAuthorName || row.authorName}（${row.anonymous ? '匿名帖' : '公开帖'}）`, text: `${row.title}\n${row.body.slice(0, 220)}`, at: row.createdAt, flagged: true }],
          attachment: null,
          liveSync: true,
          createdAt: now(),
          slaMinutes: 60,
          decision: null,
          appeal: null
        });
        write(safetyKey, clues.slice(0, 80));
      }
    } catch (_) {}
    return report;
  }

  function moderatePost(postId, { action, reason = '', operator = '内容管理员' } = {}) {
    const all = list(KEYS.community);
    const row = all.find(x => x.id === postId);
    if (!row) throw new Error('帖子不存在');
    if (action === 'hide' || action === 'remove') {
      row.status = action === 'remove' ? 'removed' : 'hidden';
      row.moderationNote = String(reason || '因不符合社区内容规范已下架').trim().slice(0, 200);
    } else if (action === 'restore' || action === 'approve') {
      row.status = 'published';
      row.moderationNote = String(reason || '审核通过').trim().slice(0, 200);
    } else {
      throw new Error('不支持的社区审核操作');
    }
    row.moderatedBy = operator;
    row.moderatedAt = now();
    row.updatedAt = now();
    write(KEYS.community, all);
    return row;
  }

  /* ==================== 5. 权益、AI 额度、邀请码与优惠券（全配置化，不写死规则） ==================== */
  function defaultRightsConfig() {
    return {
      version: 1,
      updatedAt: now(),
      updatedBy: '系统默认配置',
      aiChatQuota: { enabled: true, dailyLimit: 20, label: '普通 AI 问答额度' },
      aiPositionQuota: { enabled: true, totalLimit: 5, refundOnFail: true, label: '深度定位额度' },
      inviteReward: {
        enabled: true,
        inviterAiBonus: 3,
        inviteeAiBonus: 2,
        couponTitle: '同路首单立减券',
        couponAmount: 20,
        couponThreshold: 150,
        validDays: 30,
        maxInvites: 20,
        campaign: '同路邀新计划（配置版）'
      },
      couponTemplates: [
        { id: 'tpl-welcome-20', title: '服务通用立减券', amount: 20, threshold: 150, scope: 'all', validDays: 30, active: true },
        { id: 'tpl-comp-30', title: '竞赛辅导专项券', amount: 30, threshold: 200, scope: 'competition', validDays: 30, active: true }
      ]
    };
  }

  function getRightsConfig() {
    const stored = read(KEYS.rightsConfig, null);
    const def = defaultRightsConfig();
    if (!stored || typeof stored !== 'object') return def;
    return {
      ...def,
      ...stored,
      aiChatQuota: { ...def.aiChatQuota, ...(stored.aiChatQuota || {}) },
      aiPositionQuota: { ...def.aiPositionQuota, ...(stored.aiPositionQuota || {}) },
      inviteReward: { ...def.inviteReward, ...(stored.inviteReward || {}) },
      couponTemplates: Array.isArray(stored.couponTemplates) ? stored.couponTemplates : def.couponTemplates
    };
  }

  function appendLedger(entry) {
    const rows = list(KEYS.rightsLedger);
    const record = { id: uid('rlog'), at: now(), ...entry };
    rows.unshift(record);
    write(KEYS.rightsLedger, rows.slice(0, 200));
    return record;
  }

  function getRightsLedger() {
    return list(KEYS.rightsLedger);
  }

  function saveRightsConfig(patch = {}, reason = '更新权益配置', operator = '系统管理员') {
    const cur = getRightsConfig();
    const next = {
      ...cur,
      aiChatQuota: {
        ...cur.aiChatQuota,
        ...(patch.aiChatQuota || {}),
        dailyLimit: Math.max(0, Number(patch.aiChatQuota?.dailyLimit ?? cur.aiChatQuota.dailyLimit) || 0)
      },
      aiPositionQuota: {
        ...cur.aiPositionQuota,
        ...(patch.aiPositionQuota || {}),
        totalLimit: Math.max(0, Number(patch.aiPositionQuota?.totalLimit ?? cur.aiPositionQuota.totalLimit) || 0),
        refundOnFail: patch.aiPositionQuota?.refundOnFail !== undefined ? !!patch.aiPositionQuota.refundOnFail : cur.aiPositionQuota.refundOnFail
      },
      inviteReward: {
        ...cur.inviteReward,
        ...(patch.inviteReward || {}),
        inviterAiBonus: Math.max(0, Number(patch.inviteReward?.inviterAiBonus ?? cur.inviteReward.inviterAiBonus) || 0),
        inviteeAiBonus: Math.max(0, Number(patch.inviteReward?.inviteeAiBonus ?? cur.inviteReward.inviteeAiBonus) || 0),
        couponAmount: Math.max(0, Number(patch.inviteReward?.couponAmount ?? cur.inviteReward.couponAmount) || 0),
        couponThreshold: Math.max(0, Number(patch.inviteReward?.couponThreshold ?? cur.inviteReward.couponThreshold) || 0),
        validDays: Math.max(1, Number(patch.inviteReward?.validDays ?? cur.inviteReward.validDays) || 30),
        maxInvites: Math.max(1, Number(patch.inviteReward?.maxInvites ?? cur.inviteReward.maxInvites) || 20)
      },
      couponTemplates: Array.isArray(patch.couponTemplates) ? patch.couponTemplates : cur.couponTemplates,
      version: Number(cur.version || 1) + 1,
      updatedAt: now(),
      updatedBy: operator
    };
    write(KEYS.rightsConfig, next);
    appendLedger({
      type: 'config_update',
      label: `权益规则更新至 v${next.version}`,
      delta: 0,
      operator,
      note: String(reason || '后台调整权益规则').slice(0, 160),
      snapshot: { chatLimit: next.aiChatQuota.dailyLimit, positionLimit: next.aiPositionQuota.totalLimit, couponAmount: next.inviteReward.couponAmount }
    });
    return next;
  }

  function todayKey() {
    return new Date().toLocaleDateString('sv-SE');
  }

  function getRightsState() {
    const s = read(KEYS.rightsState, null);
    const today = todayKey();
    const base = {
      inviteCode: 'TL' + Math.random().toString(36).slice(2, 8).toUpperCase(),
      redeemedByCode: '',
      inviteCount: 0,
      chatDate: today,
      chatUsedToday: 0,
      positionUsed: 0,
      positionReserved: {},
      bonusChat: 0,
      bonusPosition: 0,
      coupons: []
    };
    if (!s || typeof s !== 'object') {
      write(KEYS.rightsState, base);
      return base;
    }
    const merged = { ...base, ...s, positionReserved: s.positionReserved || {}, coupons: Array.isArray(s.coupons) ? s.coupons : [] };
    if (merged.chatDate !== today) {
      merged.chatDate = today;
      merged.chatUsedToday = 0;
      write(KEYS.rightsState, merged);
    }
    return merged;
  }

  function getQuotaSummary() {
    const cfg = getRightsConfig();
    const st = getRightsState();
    const chatTotal = cfg.aiChatQuota.dailyLimit + (st.bonusChat || 0);
    const positionTotal = cfg.aiPositionQuota.totalLimit + (st.bonusPosition || 0);
    const reservedCount = Object.keys(st.positionReserved || {}).length;
    return {
      configVersion: cfg.version,
      chat: {
        label: cfg.aiChatQuota.label,
        enabled: cfg.aiChatQuota.enabled,
        limit: chatTotal,
        used: st.chatUsedToday,
        remaining: Math.max(0, chatTotal - st.chatUsedToday)
      },
      position: {
        label: cfg.aiPositionQuota.label,
        enabled: cfg.aiPositionQuota.enabled,
        refundOnFail: cfg.aiPositionQuota.refundOnFail,
        limit: positionTotal,
        used: st.positionUsed,
        reserved: reservedCount,
        remaining: Math.max(0, positionTotal - st.positionUsed - reservedCount)
      },
      inviteCode: st.inviteCode,
      referral: st.referral,
      redeemedByCode: st.redeemedByCode,
      inviteCount: st.inviteCount,
      coupons: st.coupons
    };
  }

  function consumeAiChat(note = 'AI 问答') {
    const cfg = getRightsConfig();
    if (!cfg.aiChatQuota.enabled) return { ok: true, remaining: Infinity };
    const st = getRightsState();
    const total = cfg.aiChatQuota.dailyLimit + (st.bonusChat || 0);
    if (st.chatUsedToday >= total) {
      return { ok: false, remaining: 0, message: `今日 ${cfg.aiChatQuota.label}已用完，可在「我的 → 权益与邀请」查看或获取额外额度。` };
    }
    st.chatUsedToday += 1;
    write(KEYS.rightsState, st);
    appendLedger({ type: 'ai_chat_use', label: cfg.aiChatQuota.label, delta: -1, note: String(note).slice(0, 80), configVersion: cfg.version });
    return { ok: true, remaining: Math.max(0, total - st.chatUsedToday) };
  }

  function reservePositionQuota(note = '院校深度定位') {
    const cfg = getRightsConfig();
    if (!cfg.aiPositionQuota.enabled) return { ok: true, reservationId: '' };
    const st = getRightsState();
    const total = cfg.aiPositionQuota.totalLimit + (st.bonusPosition || 0);
    const reservedCount = Object.keys(st.positionReserved || {}).length;
    if (st.positionUsed + reservedCount >= total) {
      return { ok: false, reservationId: '', message: `${cfg.aiPositionQuota.label}不足，可在「我的 → 权益与邀请」查看额度说明。` };
    }
    const rid = uid('res');
    st.positionReserved[rid] = { note: String(note).slice(0, 80), at: now() };
    write(KEYS.rightsState, st);
    appendLedger({ type: 'ai_position_reserve', label: cfg.aiPositionQuota.label, delta: -1, reservationId: rid, note: `预占：${String(note).slice(0, 80)}`, configVersion: cfg.version });
    return { ok: true, reservationId: rid };
  }

  function commitPositionQuota(reservationId) {
    if (!reservationId) return true;
    const st = getRightsState();
    if (!st.positionReserved[reservationId]) return false;
    delete st.positionReserved[reservationId];
    st.positionUsed += 1;
    write(KEYS.rightsState, st);
    return true;
  }

  function refundPositionQuota(reservationId, reason = '定位失败自动返还') {
    if (!reservationId) return false;
    const cfg = getRightsConfig();
    const st = getRightsState();
    if (!st.positionReserved[reservationId]) return false;
    delete st.positionReserved[reservationId];
    write(KEYS.rightsState, st);
    appendLedger({ type: 'ai_position_refund', label: cfg.aiPositionQuota.label, delta: 1, reservationId, note: String(reason).slice(0, 100), configVersion: cfg.version });
    return true;
  }

  function redeemInviteCode(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{4,24}$/.test(code)) throw new Error('请输入有效的邀请码（4—24 位字母或数字）');
    const cfg = getRightsConfig();
    if (!cfg.inviteReward.enabled) throw new Error('当前邀请活动未开启');
    const st = getRightsState();
    if (code === st.inviteCode) throw new Error('不能使用自己的邀请码');
    if (st.redeemedByCode) throw new Error('你已填写过邀请码，不可重复领取');
    st.referral=TL13.referral(code);
    st.redeemedByCode = code;
    const bonus = cfg.inviteReward.inviteeAiBonus;
    st.bonusPosition = (st.bonusPosition || 0) + bonus;
    const expiresAt = new Date(Date.now() + cfg.inviteReward.validDays * 86400000).toISOString();
    const coupon = {
      id: uid('cpn'),
      title: cfg.inviteReward.couponTitle || '邀请立减券',
      amount: cfg.inviteReward.couponAmount,
      threshold: cfg.inviteReward.couponThreshold,
      scope: 'all',
      status: 'available',
      source: `邀请码 ${code}`,
      campaign: cfg.inviteReward.campaign,
      expiresAt,
      createdAt: now()
    };
    st.coupons.unshift(coupon);
    write(KEYS.rightsState, st);
    TL13.link(st.referral);
    appendLedger({
      type: 'invite_reward',
      label: '填写邀请码奖励',
      delta: bonus,
      inviteCode: code,
      couponId: coupon.id,
      note: `填写邀请码 ${code}：获赠 ${bonus} 次深度定位额度及 ¥${coupon.amount} 优惠券（满 ¥${coupon.threshold} 可用）`,
      configVersion: cfg.version
    });
    return { bonusPosition: bonus, coupon };
  }

  function claimCoupon(templateId) {
    const cfg = getRightsConfig();
    const tpl = (cfg.couponTemplates || []).find(t => t.id === templateId && t.active !== false);
    if (!tpl) throw new Error('该优惠券活动已结束或不存在');
    const st = getRightsState();
    if (st.coupons.some(c => c.templateId === templateId && c.status === 'available')) {
      throw new Error('你已领取过这张优惠券');
    }
    const coupon = {
      id: uid('cpn'),
      templateId: tpl.id,
      title: tpl.title,
      amount: tpl.amount,
      threshold: tpl.threshold,
      scope: tpl.scope || 'all',
      status: 'available',
      source: '活动领取',
      expiresAt: new Date(Date.now() + (tpl.validDays || 30) * 86400000).toISOString(),
      createdAt: now()
    };
    st.coupons.unshift(coupon);
    write(KEYS.rightsState, st);
    appendLedger({ type: 'coupon_claim', label: tpl.title, delta: 1, couponId: coupon.id, note: `领取优惠券：满 ¥${tpl.threshold} 减 ¥${tpl.amount}`, configVersion: cfg.version });
    return coupon;
  }

  function availableCoupons(orderAmount = 0, businessLine = 'postgrad') {
    const st = getRightsState();
    const nowMs = Date.now();
    return (st.coupons || []).filter(c => {
      if (c.status !== 'available') return false;
      if (c.expiresAt && Date.parse(c.expiresAt) < nowMs) return false;
      if (c.scope && c.scope !== 'all' && c.scope !== businessLine) return false;
      if (orderAmount > 0 && Number(c.threshold || 0) > orderAmount) return false;
      return true;
    });
  }

  function markCouponUsed(couponId, orderId) {
    if (!couponId) return null;
    const st = getRightsState();
    const row = (st.coupons || []).find(c => c.id === couponId && c.status === 'available');
    if (!row) return null;
    row.status = 'used';
    row.usedOrderId = orderId;
    row.usedAt = now();
    write(KEYS.rightsState, st);
    appendLedger({ type: 'coupon_use', label: row.title, delta: -1, couponId: row.id, orderId, note: `订单抵扣 ¥${row.amount}` });
    return row;
  }

  function adminGrantReward({ kind = 'position', amount = 2, reason = '运营活动发放', operator = '系统管理员' } = {}) {
    const n = Math.max(1, Math.min(100, Number(amount) || 1));
    const st = getRightsState();
    if (kind === 'chat') st.bonusChat = (st.bonusChat || 0) + n;
    else st.bonusPosition = (st.bonusPosition || 0) + n;
    write(KEYS.rightsState, st);
    return appendLedger({
      type: 'admin_grant',
      label: kind === 'chat' ? '活动奖励（普通问答）' : '活动奖励（深度定位）',
      delta: n,
      kind,
      operator,
      note: String(reason || '后台活动奖励发放').slice(0, 160)
    });
  }

  function adminRevokeReward(entryId, reason = '异常回收', operator = '系统管理员') {
    const rows = list(KEYS.rightsLedger);
    const target = rows.find(x => x.id === entryId);
    if (!target || target.revoked) throw new Error('未找到可撤销的奖励记录');
    const st = getRightsState();
    if (target.kind === 'chat') st.bonusChat = Math.max(0, (st.bonusChat || 0) - Number(target.delta || 0));
    else st.bonusPosition = Math.max(0, (st.bonusPosition || 0) - Number(target.delta || 0));
    target.revoked = true;
    target.revokedAt = now();
    target.revokedBy = operator;
    write(KEYS.rightsState, st);
    write(KEYS.rightsLedger, rows);
    return appendLedger({ type: 'admin_revoke', label: '撤销奖励', delta: -Math.abs(Number(target.delta || 0)), refId: entryId, operator, note: String(reason || '异常奖励撤销').slice(0, 160) });
  }

  /* ==================== 6. 辅导者真实经营指标采集 ==================== */
  function readMetricsStore() {
    const obj = read(KEYS.metrics, {});
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
  }

  function trackProfileView(mentorId) {
    if (!mentorId) return;
    const all = readMetricsStore();
    const row = all[mentorId] || { profileViews: 0, skuViews: 0 };
    row.profileViews = (Number(row.profileViews) || 0) + 1;
    row.lastViewAt = now();
    all[mentorId] = row;
    write(KEYS.metrics, all);
  }

  function trackSkuView(mentorId, skuId) {
    if (!mentorId) return;
    const all = readMetricsStore();
    const row = all[mentorId] || { profileViews: 0, skuViews: 0 };
    row.skuViews = (Number(row.skuViews) || 0) + 1;
    row.lastSkuId = skuId || '';
    row.lastSkuViewAt = now();
    all[mentorId] = row;
    write(KEYS.metrics, all);
  }

  function getMentorMetrics(mentorId) {
    const stored = readMetricsStore()[mentorId] || { profileViews: 0, skuViews: 0 };
    const market = typeof window !== 'undefined' ? window.TongluMarket : null;
    const consults = read('tonglu-v4-local-consultations', []);
    const newConsults = Array.isArray(consults) ? consults.filter(c => c && c.providerId === mentorId).length : 0;
    const demandOrders = read('tonglu-mentor-orders-v1', []).filter(x => x && x.mentorId === mentorId);
    const skuOrders = read('tonglu-sku-orders-v1', []).filter(x => x && x.providerId === mentorId);
    const allOrders = [...demandOrders, ...skuOrders];
    const inProgressOrders = allOrders.filter(x => ['in_progress', 'paid_escrow', 'disputed'].includes(x.status)).length;
    const settledIncome = market?.workbenchSummary ? market.workbenchSummary().income : 0;
    const ownPosts = posts().filter(p => p.authorRole === 'mentor' && p.authorId === mentorId);
    const contentInteractions = ownPosts.reduce((sum, p) => sum + (p.likes?.length || 0) + (p.favorites?.length || 0) + (p.comments?.length || 0), 0);
    return {
      profileViews: Number(stored.profileViews) || 0,
      skuViews: Number(stored.skuViews) || 0,
      newConsults,
      newOrders: allOrders.length,
      inProgressOrders,
      settledIncome,
      contentInteractions,
      postCount: ownPosts.length
    };
  }

  /* ==================== 7. 真实订单评价（严禁无交易造假评价，T10） ==================== */
  function reviews(providerId) {
    const all = list(KEYS.reviews);
    return providerId ? all.filter(r => r.providerId === providerId) : all;
  }

  function submitOrderReview({ orderId, rating, content, studentName = '同路同学' } = {}) {
    const skuOrders = read('tonglu-sku-orders-v1', []);
    const demandOrders = read('tonglu-mentor-orders-v1', []);
    const order = (Array.isArray(skuOrders) ? skuOrders : []).find(x => x.id === orderId)
      || (Array.isArray(demandOrders) ? demandOrders : []).find(x => x.id === orderId);
    if (!order) throw new Error('仅真实订单支持提交服务评价');
    if (order.status !== 'completed') throw new Error('请先确认订单完成后再提交真实评价');
    const all = list(KEYS.reviews);
    if (all.some(r => r.orderId === orderId)) throw new Error('该订单已提交过评价，不可重复评价');
    const stars = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
    const text = String(content || '').trim().slice(0, 400);
    if (text.length < 6) throw new Error('评价内容请至少填写 6 个字，围绕辅导过程与收获客观描述');
    const review = {
      id: uid('rev'),
      orderId: order.id,
      orderNo: order.orderNo || order.id,
      providerId: order.providerId || order.mentorId,
      studentName: String(studentName || order.studentName || '同路同学').trim().slice(0, 30),
      rating: stars,
      content: text,
      serviceTitle: order.title || '同路辅导服务',
      businessLine: order.businessLine || 'postgrad',
      verifiedOrder: true,
      createdAt: now()
    };
    all.unshift(review);
    write(KEYS.reviews, all);
    return review;
  }

  const api = {
    KEYS,
    COMMUNITY_CATEGORIES,
    savedCompetitions,
    isCompetitionSaved,
    toggleSavedCompetition,
    getAiDemandDraft,
    setAiDemandDraft,
    clearAiDemandDraft,
    getOnboardingState,
    markOnboarding,
    posts,
    createPost,
    updatePost,
    deletePost,
    togglePostLike,
    togglePostFavorite,
    addPostComment,
    reportPost,
    moderatePost,
    defaultRightsConfig,
    getRightsConfig,
    saveRightsConfig,
    getRightsState,
    getRightsLedger,
    getQuotaSummary,
    consumeAiChat,
    reservePositionQuota,
    commitPositionQuota,
    refundPositionQuota,
    redeemInviteCode,
    claimCoupon,
    availableCoupons,
    markCouponUsed,
    adminGrantReward,
    adminRevokeReward,
    trackProfileView,
    trackSkuView,
    getMentorMetrics,
    reviews,
    submitOrderReview
  };

  if (typeof window !== 'undefined') window.TongluV12 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
