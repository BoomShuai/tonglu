/* 同路 · 平台管理者端（Admin Portal）数据治理与 RBAC 权限层
 * 与 /app/ 同源共享 localStorage（兼容默认样例命名空间 tonglu-sample-v3: 与 empty=1 空白模式）。
 * 所有写操作强制经过最小权限（RBAC）校验并追加审计日志；普通日志不记录成绩单、聊天原文与凭证原图。
 */
(function () {
  'use strict';

  const market = window.TongluMarket;
  const SHARED_KEYS = {
    skus: market?.KEYS?.skus || 'tonglu-sync-market-skus-v1',
    demands: market?.KEYS?.demands || 'tonglu-student-demands-v1',
    orders: market?.KEYS?.orders || 'tonglu-mentor-orders-v1',
    skuOrders: market?.KEYS?.skuOrders || 'tonglu-sku-orders-v1',
    accounts: market?.KEYS?.accounts || 'tonglu-mentor-accounts-v1',
    workbench: market?.KEYS?.workbench || 'tonglu-mentor-workbench-v1',
    chats: 'tonglu-v4-local-consultations',
    feedback: 'tonglu-feedback-v1',
    studentBg: 'tonglu-v3-student-bg',
    v6Plans: 'tonglu-v6-demo-experience-plans'
  };

  const ADMIN_KEYS = {
    seeded: 'tonglu-admin-seeded-v1',
    session: 'tonglu-admin-session-v1',
    safety: 'tonglu-admin-safety-v1',
    announcements: 'tonglu-admin-announcements-v1',
    config: 'tonglu-admin-config-v1',
    content: 'tonglu-admin-content-v1',
    disputes: 'tonglu-admin-disputes-v1',
    privacy: 'tonglu-admin-privacy-v1',
    staff: 'tonglu-admin-staff-v1',
    audit: 'tonglu-admin-audit-v1',
    feedbackStatus: 'tonglu-admin-feedback-status-v1'
  };

  /* 六大原子岗位角色：最小权限与职责分离 */
  const ROLES = [
    {
      id: 'ops_verifier',
      name: '运营与核验员',
      shortName: '运营核验',
      monogram: '运',
      operatorName: '运营与核验员',
      account: 'ops@tonglu.internal',
      badge: '供给与资质',
      summary: '供给管理、学历核验与商品合规',
      desc: '负责服务者学历与入营资质核验、同路集市 SKU 合规治理、学生需求脱敏巡检与用户反馈跟进。',
      allowedModules: ['overview', 'mentors', 'market', 'settings'],
      settingsTabs: ['feedback'],
      permissions: [
        'overview.view',
        'mentor.view', 'mentor.view_proof', 'mentor.verify', 'mentor.toggle_accepting',
        'market.view', 'market.moderate', 'demand.view', 'demand.moderate',
        'feedback.view', 'feedback.resolve'
      ],
      forbidden: ['读取私人聊天上下文', '执行资金退款与结算', '修改全局 AI 额度与费率']
    },
    {
      id: 'safety_reviewer',
      name: '交易安全审核员',
      shortName: '交易安全',
      monogram: '安',
      operatorName: '交易安全审核员',
      account: 'safety@tonglu.internal',
      badge: '风控专职',
      summary: '站外联系方式与私下交易风控',
      desc: '专职处理平台聊天中的外部联系方式、二维码与疑似私下交易线索，不承担普通咨询客服职责。',
      allowedModules: ['overview', 'safety'],
      settingsTabs: [],
      permissions: [
        'overview.view',
        'safety.view_clue', 'safety.view_context', 'safety.decide', 'safety.appeal_review'
      ],
      forbidden: ['充当普通咨询客服', '直接执行订单退款', '自由导出全库会话', '审核服务者或修改配置']
    },
    {
      id: 'order_specialist',
      name: '订单与售后处理员',
      shortName: '订单售后',
      monogram: '单',
      operatorName: '订单与售后处理员',
      account: 'orders@tonglu.internal',
      badge: '履约仲裁',
      summary: '双轨订单监控、容量异常与争议仲裁',
      desc: '负责双轨订单监控、并发超卖容量异常核实、交付缺项争议仲裁与发起退款审批。',
      allowedModules: ['overview', 'orders', 'settings'],
      settingsTabs: ['feedback'],
      permissions: [
        'overview.view',
        'order.view', 'order.dispute_handle', 'order.capacity_fix', 'order.request_refund',
        'feedback.view', 'feedback.resolve'
      ],
      forbidden: ['无理由批量查看无关会话', '跳过财务复核直接执行打款退款', '修改资讯或系统配置']
    },
    {
      id: 'content_editor',
      name: '资讯管理员',
      shortName: '院校资讯',
      monogram: '讯',
      operatorName: '资讯管理员',
      account: 'content@tonglu.internal',
      badge: '信息准确',
      summary: '招生通知、院校库、经验库与培训维护',
      desc: '负责 9,689 条招生通知、331 所院校库、时间精度标注、改期版本重排与经验库/培训内容维护。',
      allowedModules: ['overview', 'content'],
      settingsTabs: [],
      permissions: [
        'overview.view',
        'content.view', 'content.notice_edit', 'content.catalogue_edit', 'content.guide_edit', 'content.training_edit'
      ],
      forbidden: ['阅读任何私人会话与学生材料', '核验服务者凭证', '执行订单退款或结算']
    },
    {
      id: 'finance_officer',
      name: '财务结算员',
      shortName: '财务结算',
      monogram: '财',
      operatorName: '财务结算员',
      account: 'finance@tonglu.internal',
      badge: '资金隔离',
      summary: '担保台账、验收放款与退款打款',
      desc: '负责担保托管台账核对、已验收订单结算放款、复核并执行退款打款及渠道对账单导出。',
      allowedModules: ['overview', 'orders'],
      settingsTabs: [],
      permissions: [
        'overview.view',
        'order.view', 'finance.view_ledger', 'finance.settle', 'finance.execute_refund', 'finance.export'
      ],
      forbidden: ['阅读私人聊天与学生成绩单原件', '审批服务者资质', '下架商品或修改资讯']
    },
    {
      id: 'sys_admin',
      name: '系统管理员',
      shortName: '系统管理',
      monogram: '管',
      operatorName: '系统管理员',
      account: 'admin@tonglu.internal',
      badge: '配置与审计',
      summary: '参数配置、公告推送、账号与审计',
      desc: '负责 AI 定位额度与容量规则配置、全局系统公告、高权限账号限制处置、权限分配与全链路审计。',
      allowedModules: ['overview', 'safety', 'mentors', 'market', 'orders', 'content', 'settings'],
      settingsTabs: ['config', 'rights', 'announcements', 'feedback', 'privacy', 'audit', 'staff'],
      permissions: [
        'overview.view',
        'safety.view_clue', 'safety.escalate_action',
        'mentor.view', 'mentor.toggle_accepting',
        'market.view', 'market.moderate', 'demand.view', 'demand.moderate',
        'order.view',
        'content.view', 'content.notice_edit',
        'config.view', 'config.edit',
        'announcement.publish',
        'feedback.view', 'feedback.resolve',
        'privacy.view', 'privacy.handle',
        'audit.view', 'audit.export',
        'staff.manage'
      ],
      forbidden: ['默认读取全部私人聊天上下文（须由交易安全审核员在队列内留痕查阅）', '直接跳过财务执行打款退款', '直接预览未脱敏学历原件']
    }
  ];

  const ROLE_MAP = Object.fromEntries(ROLES.map(r => [r.id, r]));

  const RISK_COMPLIANCE_RE = /(?<![不勿禁未无])(?:代[写做投考]|保[过奖录]|包[过奖发录]|买卖(?:论文|成果)|售卖(?:竞赛|奖项|结果)|保底录取|内部名额)/;
  const CONTACT_LEAK_RE = /(?<!\d)1[3-9]\d{9}(?!\d)|(?:微信号?|加\s*[vV微]|wx[:：]?|WX[:：]?|QQ[:：]?\s*\d{6,}|二维码|私下转|支付宝转|微信转)/i;

  const nowIso = () => new Date().toISOString();
  const uid = prefix => prefix + '-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10));
  const ago = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      const parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function listJson(key) {
    const val = readJson(key, []);
    return Array.isArray(val) ? val : [];
  }

  function defaultConfig() {
    return {
      version: 'v1.4',
      effectiveAt: '2026-12-01T00:00:00.000Z',
      updatedBy: '系统管理员',
      aiDailyQuota: 5,
      quotaResetTime: '00:00',
      quotaExhaustedNotice: '今日定位额度已用完，将于次日 00:00 自动恢复；期间可正常查看历史诊断、院校资讯与已有订单。',
      mentorDefaultCapacity: 3,
      mentorMaxCapacity: 6,
      autoConfirmDays: 7,
      platformFeeRate: 0,
      safetySampleRate: 15,
      allowChatImages: true,
      safetyRules: {
        phoneDetect: true,
        wechatDetect: true,
        qrImageDetect: true,
        offPlatformPayDetect: true
      },
      enabledCategories: ['resume', 'interview', 'guidance', 'research_ext'],
      enabledDisciplines: ['经管类', '计算机类', '工科/机械', '数理统计', '人文社科', '通用学科'],
      dutySchedule: '每日 09:00—22:30 人工值守（高风险线索目标 30 分钟内首响）',
      history: [
        { version: 'v1.4', at: '2026-12-01T00:00:00.000Z', by: '系统管理员', reason: '试运行阶段平台担保服务费率设为 0%，每日定位额度调整为 5 次', diff: '每日定位额度：3 → 5 次；平台服务费率：5% → 0%' },
        { version: 'v1.3', at: '2026-11-26T10:00:00.000Z', by: '系统管理员', reason: '开放四大服务分类与六大学科目录，同步开启聊天图片二维码人工抽检', diff: '聊天人工抽检比例：10% → 15%' }
      ]
    };
  }

  function defaultStaff() {
    return ROLES.map((r, idx) => ({
      id: 'staff-' + (idx + 1),
      name: r.operatorName,
      account: r.account,
      roleId: r.id,
      roleName: r.name,
      status: 'active',
      lastActiveAt: ago(12 + idx * 19),
      note: r.badge
    }));
  }

  /* 会话与权限辅助 */
  function getSession() {
    const raw = readJson(ADMIN_KEYS.session, null);
    if (raw && raw.roleId && ROLE_MAP[raw.roleId]) return raw;
    return { signedIn: true, roleId: 'ops_verifier', operatorName: ROLE_MAP.ops_verifier.operatorName, account: ROLE_MAP.ops_verifier.account, signedInAt: nowIso() };
  }

  function currentRole() {
    return ROLE_MAP[getSession().roleId] || ROLE_MAP.ops_verifier;
  }

  function hasPermission(perm) {
    return currentRole().permissions.includes(perm);
  }

  function canAccessModule(moduleId) {
    return currentRole().allowedModules.includes(moduleId);
  }

  function assertPermission(perm, label) {
    if (!hasPermission(perm)) {
      const r = currentRole();
      throw new Error(`权限不足：当前值守岗位「${r.name}」不可执行「${label || perm}」，请切换对应授权岗位`);
    }
  }

  function switchRole(roleId) {
    const next = ROLE_MAP[roleId];
    if (!next) throw new Error('未知的后台岗位角色');
    const prev = currentRole();
    const session = {
      signedIn: true,
      roleId: next.id,
      operatorName: next.operatorName,
      account: next.account,
      signedInAt: nowIso()
    };
    writeJson(ADMIN_KEYS.session, session);
    if (prev.id !== next.id) {
      appendAudit({
        module: 'auth',
        action: '切换值守岗位视角',
        targetType: 'session',
        targetId: next.id,
        reason: '多岗协作视角切换',
        beforeSummary: prev.name,
        afterSummary: next.name
      });
    }
    return session;
  }

  function signOutAdmin() {
    const s = getSession();
    writeJson(ADMIN_KEYS.session, { ...s, signedIn: false });
  }

  function signInAdmin(roleId, accountInput) {
    const r = ROLE_MAP[roleId] || ROLE_MAP.ops_verifier;
    const session = {
      signedIn: true,
      roleId: r.id,
      operatorName: r.operatorName,
      account: String(accountInput || r.account).trim() || r.account,
      signedInAt: nowIso()
    };
    writeJson(ADMIN_KEYS.session, session);
    appendAudit({
      module: 'auth',
      action: '管理员登录后台',
      targetType: 'session',
      targetId: r.id,
      reason: '独立后台鉴权进入',
      beforeSummary: '未登录',
      afterSummary: r.name
    });
    return session;
  }

  /* 不可篡改审计日志：强制脱敏，只记录编号、动作与前后状态摘要，严禁写入聊天全文/成绩单 */
  function appendAudit(entry) {
    const r = currentRole();
    const s = getSession();
    const logs = listJson(ADMIN_KEYS.audit);
    const row = {
      id: 'AUD-' + Date.now().toString(36).toUpperCase().slice(-6) + '-' + Math.floor(10 + Math.random() * 89),
      at: nowIso(),
      actor: s.operatorName || r.operatorName,
      roleId: r.id,
      roleName: r.name,
      module: entry.module || 'system',
      action: String(entry.action || '').slice(0, 80),
      targetType: entry.targetType || 'record',
      targetId: String(entry.targetId || '-').slice(0, 64),
      reason: String(entry.reason || '').replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, '[已脱敏]').slice(0, 200),
      beforeSummary: String(entry.beforeSummary || '—').slice(0, 120),
      afterSummary: String(entry.afterSummary || '—').slice(0, 120)
    };
    logs.unshift(row);
    writeJson(ADMIN_KEYS.audit, logs.slice(0, 300));
    return row;
  }

  function getAuditLogs() {
    return listJson(ADMIN_KEYS.audit);
  }

  /* 推送系统通知到双端消息中心顶部的「系统消息」 */
  function pushAnnouncementInternal(item) {
    const list = listJson(ADMIN_KEYS.announcements);
    const record = {
      id: item.id || uid('ann'),
      title: String(item.title || '').trim().slice(0, 80),
      body: String(item.body || '').trim().slice(0, 600),
      target: ['all', 'student', 'mentor'].includes(item.target) ? item.target : 'all',
      targetMentorId: item.targetMentorId || '',
      category: item.category || 'platform',
      at: item.at || nowIso(),
      author: item.author || currentRole().operatorName,
      roleName: item.roleName || currentRole().name
    };
    list.unshift(record);
    writeJson(ADMIN_KEYS.announcements, list.slice(0, 100));
    return record;
  }

  /* 初始化样例态后台治理数据（仅在样例模式下且首次打开管理台时写入，不干扰空态校验） */
  function ensureSeeded() {
    const isSample = !!window.TongluPreview?.enabled;
    if (!readJson(ADMIN_KEYS.config, null)) writeJson(ADMIN_KEYS.config, defaultConfig());
    if (!listJson(ADMIN_KEYS.staff).length) writeJson(ADMIN_KEYS.staff, defaultStaff());
    if (!readJson(ADMIN_KEYS.content, null)) {
      writeJson(ADMIN_KEYS.content, { noticePatches: {}, customGuides: [], trainingPatches: {}, catalogueAdmissions: [] });
    }
    if (!isSample || localStorage.getItem(ADMIN_KEYS.seeded) === '1') return;

    // 1. 为样例服务者补齐核验状态分层（直接更新同源 tonglu-mentor-accounts-v1 的 verification 字段，不改写原有资料）
    const accounts = listJson(SHARED_KEYS.accounts);
    const presetVerification = {
      'preview-mentor-lin': {
        status: 'verified',
        scopes: ['本科学历', '升学去向'],
        note: '已核对学信网学籍在线验证报告及拟录取公示截图，材料清晰一致。',
        reviewedBy: '运营与核验员',
        reviewedAt: ago(1800)
      },
      'preview-mentor-zhou': {
        status: 'verified',
        scopes: ['本科学历', '升学去向', '获奖证书'],
        note: '已完成金融学学历证明与获奖材料复核。',
        reviewedBy: '运营与核验员',
        reviewedAt: ago(1420)
      },
      'preview-mentor-chen': {
        status: 'pending',
        scopes: [],
        note: '',
        submittedAt: ago(165)
      },
      'preview-mentor-xu': {
        status: 'pending',
        scopes: [],
        note: '',
        submittedAt: ago(95)
      },
      'preview-mentor-shen': {
        status: 'rejected',
        scopes: [],
        note: '上传的学历证明截图边缘裁切缺少院校盖章，请在「服务者信息 → 学历与入营」重新上传完整清晰原件。',
        reviewedBy: '运营与核验员',
        reviewedAt: ago(420)
      },
      'preview-mentor-tang': {
        status: 'pending',
        scopes: [],
        note: '',
        submittedAt: ago(40)
      }
    };
    let accountChanged = false;
    accounts.forEach(acc => {
      if (acc && acc.profile && !acc.profile.verification && presetVerification[acc.mentorId]) {
        acc.profile.verification = presetVerification[acc.mentorId];
        if (!acc.profile.educationProof?.uploadedAt) {
          acc.profile.educationProof = {
            name: acc.profile.educationProof?.name || `${acc.profile.name}_学信网学籍验证报告.pdf`,
            size: acc.profile.educationProof?.size || 428600,
            type: 'application/pdf',
            uploadedAt: ago(200)
          };
        }
        if (!acc.profile.certFiles?.length && ['preview-mentor-chen', 'preview-mentor-tang'].includes(acc.mentorId)) {
          acc.profile.certFiles = [
            { name: acc.mentorId === 'preview-mentor-chen' ? '全国大学生机械创新设计大赛获奖证书.pdf' : '英语专业八级及口译证书.jpg', size: 612400, isImage: acc.mentorId === 'preview-mentor-tang', uploadedAt: ago(190) }
          ];
        }
        accountChanged = true;
      }
    });
    if (accountChanged) writeJson(SHARED_KEYS.accounts, accounts);

    // 2. 样例担保商品订单（若当前尚无担保单，补 2 笔真实关联预览 SKU 的担保体验单，覆盖担保中 + 已验收待财务结算）
    if (!listJson(SHARED_KEYS.skuOrders).length) {
      const skus = listJson(SHARED_KEYS.skus);
      const sku1 = skus[0];
      const sku2 = skus[2] || skus[1];
      const seededSkuOrders = [];
      if (sku1) {
        seededSkuOrders.push({
          id: 'buy-sample-escrow-1',
          orderNo: 'TL202612090915201',
          sourceType: 'sku_checkout',
          skuId: sku1.id,
          providerId: sku1.providerId,
          providerName: sku1.providerName,
          providerBrief: sku1.providerBrief,
          studentName: '小林',
          title: sku1.title,
          subtitle: sku1.subtitle,
          category: sku1.category,
          categoryLabel: sku1.categoryLabel,
          discipline: sku1.discipline,
          deliveryCycle: sku1.deliveryCycle,
          serviceMode: sku1.serviceMode,
          price: sku1.price,
          channel: 'wechat',
          channelLabel: '微信支付',
          tradeNo: 'DEMO-WX90821A',
          demoPayment: true,
          buyerNote: '希望重点梳理两段课程项目的个人分工和实验指标表达。',
          status: 'paid_escrow',
          settlementStatus: 'escrow_holding',
          escrowNote: '流程体验单（未真实扣款）：平台担保托管中，待交付验收后进入财务结算。',
          createdAt: ago(210),
          updatedAt: ago(180)
        });
      }
      if (sku2) {
        seededSkuOrders.push({
          id: 'buy-sample-escrow-2',
          orderNo: 'TL202612081640318',
          sourceType: 'sku_checkout',
          skuId: sku2.id,
          providerId: sku2.providerId,
          providerName: sku2.providerName,
          providerBrief: sku2.providerBrief,
          studentName: '小林',
          title: sku2.title,
          subtitle: sku2.subtitle,
          category: sku2.category,
          categoryLabel: sku2.categoryLabel,
          discipline: sku2.discipline,
          deliveryCycle: sku2.deliveryCycle,
          serviceMode: sku2.serviceMode,
          price: sku2.price,
          channel: 'alipay',
          channelLabel: '支付宝',
          tradeNo: 'DEMO-ALI77412B',
          demoPayment: true,
          buyerNote: '跨方向申请商科，希望核对目标院校公开申请条件。',
          status: 'completed',
          settlementStatus: 'pending_settlement',
          escrowNote: '学生已确认验收，等待财务结算放款（流程体验单）。',
          createdAt: ago(1560),
          updatedAt: ago(120)
        });
      }
      if (seededSkuOrders.length) writeJson(SHARED_KEYS.skuOrders, seededSkuOrders);
    }

    // 3. 交易安全审核队列（关联真实 preview-chat-1..4，覆盖高/中/低误报/申诉复核四种状态）
    if (!listJson(ADMIN_KEYS.safety).length) {
      writeJson(ADMIN_KEYS.safety, [
        {
          id: 'CLUE-2026-0118',
          chatId: 'preview-chat-1',
          providerId: 'preview-mentor-lin',
          providerName: '林予安',
          studentName: '小林',
          risk: 'high',
          source: 'rule_hit',
          sourceLabel: '规则命中',
          type: '疑似外部微信号与私下转账引导',
          status: 'pending',
          hitSummary: '正则命中「加我微信」与 11 位数字特征，疑似引导脱离平台担保交易。',
          officialHint: '',
          contextSnippet: [
            { index: 0, who: 'me', sender: '小林（学生）', text: '我整理了大创和课程项目，想先确认简历结构。', at: ago(42) },
            { index: 1, who: 'mentor', sender: '林予安（服务者）', text: '可以先发去除联系方式的内容，我会从项目目标、个人分工和成果依据三个方面反馈。', at: ago(38) },
            { index: 2, who: 'me', sender: '小林（学生）', text: '好的，我希望周末前拿到修改建议清单。要不加我微信 138****6021 直接发你原件并转账？', at: ago(16), flagged: true },
            { index: 3, who: 'mentor', sender: '林予安（服务者）', text: '已记下，沟通时会先一起确认交付范围，材料建议直接走平台内传。', at: ago(12) }
          ],
          attachment: null,
          createdAt: ago(16),
          slaMinutes: 30,
          decision: null,
          appeal: null
        },
        {
          id: 'CLUE-2026-0117',
          chatId: 'preview-chat-2',
          providerId: 'preview-mentor-zhou',
          providerName: '周知夏',
          studentName: '小林',
          risk: 'medium',
          source: 'user_report',
          sourceLabel: '用户举报',
          type: '图片附件含疑似个人二维码',
          status: 'pending',
          hitSummary: '用户在售前会话内点击举报：附件截图右下角包含疑似个人社交/收款二维码。',
          officialHint: '',
          contextSnippet: [
            { index: 0, who: 'me', sender: '小林（学生）', text: '跨方向申请时应该先准备哪些材料？', at: ago(125) },
            { index: 1, who: 'mentor', sender: '周知夏（服务者）', text: '建议先核对目标项目是否接收跨方向，再整理成绩、课程、研究与实践的证明。', at: ago(110) },
            { index: 2, who: 'me', sender: '小林（学生）', text: '明白了，我先把已有材料分类整理。[附件图片：申请清单截图_含二维码区域.png]', at: ago(58), flagged: true }
          ],
          attachment: { name: '申请清单截图_含二维码区域.png', type: 'image/png', size: '342 KB', detected: '检测到右下角二维码区域（人工复核中）' },
          createdAt: ago(58),
          slaMinutes: 60,
          decision: null,
          appeal: null
        },
        {
          id: 'CLUE-2026-0116',
          chatId: 'preview-chat-3',
          providerId: 'preview-mentor-xu',
          providerName: '许安然',
          studentName: '小林',
          risk: 'low',
          source: 'rule_hit',
          sourceLabel: '规则命中',
          type: '疑似电话号码（高校招办误报提示）',
          status: 'pending',
          hitSummary: '消息包含座机号「010-62751354」，触发号码规则提示。',
          officialHint: '系统比对：该号码高度匹配高校研招办/学院官网公示咨询电话，极可能为正常保研信息讨论，请核对后决定是否判为正常放行。',
          contextSnippet: [
            { index: 0, who: 'me', sender: '小林（学生）', text: '建模比赛结束后，复盘应该保留哪些内容？', at: ago(220) },
            { index: 1, who: 'mentor', sender: '许安然（服务者）', text: '建议保留问题假设、你负责的部分、验证结果与局限性；关于跨专业资格建议直接致电学院研招办 010-62751354 核实。', at: ago(185), flagged: true }
          ],
          attachment: null,
          createdAt: ago(185),
          slaMinutes: 120,
          decision: null,
          appeal: null
        },
        {
          id: 'CLUE-2026-0114',
          chatId: 'preview-chat-4',
          providerId: 'preview-mentor-tang',
          providerName: '唐沐晴',
          studentName: '小林',
          risk: 'medium',
          source: 'sample_check',
          sourceLabel: '按比例抽检',
          type: '外部邮箱地址（当事人已发起申诉）',
          status: 'appealing',
          hitSummary: '抽检会话命中邮箱 yzb@example.edu.cn，原处置已隐藏该条消息，当事人发起误判申诉。',
          officialHint: '该域名为 .edu.cn 教育机构域名，建议复核员核实是否为官网公告要求提交材料的公开邮箱。',
          contextSnippet: [
            { index: 0, who: 'me', sender: '小林（学生）', text: '英文项目介绍比较容易卡顿，可以先练结构吗？', at: ago(680) },
            { index: 1, who: 'mentor', sender: '唐沐晴（服务者）', text: '可以先练问题、方法、结果三部分；另外夏令营补充材料学院要求发到 yzb@example.edu.cn。', at: ago(650), flagged: true }
          ],
          attachment: null,
          createdAt: ago(650),
          slaMinutes: 120,
          decision: {
            action: 'hide_message',
            label: '隐藏问题消息',
            clause: '外部联系方式管控条款 §3.2',
            reason: '抽检命中外部邮箱地址，先行隐藏防止站外联系。',
            by: '交易安全审核员（值班席位）',
            at: ago(500)
          },
          appeal: {
            by: '唐沐晴（服务者）',
            at: ago(140),
            text: '该邮箱是目标学院官网推免通知里写明的研招办材料提交邮箱，并非我的个人邮箱，申请纠正误判恢复显示。',
            status: 'open'
          }
        }
      ]);
    }

    // 4. 订单异常与争议工单池
    if (!listJson(ADMIN_KEYS.disputes).length) {
      writeJson(ADMIN_KEYS.disputes, [
        {
          id: 'DSP-2026-0041',
          orderId: 'buy-sample-escrow-1',
          orderNo: 'TL202612090915201',
          orderType: 'sku_checkout',
          kind: 'delivery_gap',
          kindLabel: '交付缺项协商',
          studentName: '小林',
          providerName: '林予安',
          amount: 199,
          status: 'open',
          summary: '学生反馈首版批注缺少第二段课程项目的结构修改清单，申请平台记录并督促补齐交付。',
          proposalSnapshot: '计算机简历结构与项目贡献梳理 · 沟通后 3 日内 · 线上沟通 + 文档批注 · ¥199',
          deliveryVersions: ['v1 · 简历批注初稿.pdf（12-08 21:10）'],
          createdAt: ago(90),
          resolution: null
        },
        {
          id: 'DSP-2026-0039',
          orderId: 'preview-order-2',
          orderNo: 'DEM-20261207-002',
          orderType: 'demand',
          kind: 'capacity_conflict',
          kindLabel: '并发名额冲突',
          studentName: '小林',
          providerName: '林予安',
          amount: 159,
          status: 'refund_pending',
          summary: '确认方案瞬间服务者最后 1 个名额被并行订单占用，订单处理员已核实无法履约并提交全额退款审批（严禁私自更换服务者）。',
          proposalSnapshot: '面试模拟 · 计算机方向项目问答复盘 · ¥159',
          deliveryVersions: [],
          createdAt: ago(320),
          resolution: {
            decision: 'approve_refund',
            label: '核实异常 · 申请全额退款',
            note: '确认名额并发冲突，已通知学生可另选服务者，退款交由财务结算员执行打款。',
            by: '订单与售后处理员',
            at: ago(110)
          }
        }
      ]);
    }

    // 5. 隐私与资料更正/撤回授权请求（PRD F12）
    if (!listJson(ADMIN_KEYS.privacy).length) {
      writeJson(ADMIN_KEYS.privacy, [
        {
          id: 'PRV-2026-012',
          userRole: '学生',
          userName: '小林',
          type: 'revoke_auth',
          typeLabel: '撤回材料授权',
          target: '已结束咨询会话中的简历 PDF 临时预览权限',
          status: 'pending',
          createdAt: ago(240),
          note: '售前沟通未达成合作，申请立即失效服务者侧对该份简历的短期查看凭据。'
        },
        {
          id: 'PRV-2026-011',
          userRole: '服务者',
          userName: '沈屿川',
          type: 'data_correction',
          typeLabel: '核验资料更正',
          target: '升学去向专业名称拼写更正',
          status: 'completed',
          createdAt: ago(1900),
          note: '已完成更正并保留原核验变更留痕；订单凭证按合规保留期不删除。',
          handledBy: '系统管理员',
          handledAt: ago(1600)
        }
      ]);
    }

    // 6. 若样例模式尚无用户反馈，补 2 条真实场景反馈方便后台演示
    if (!listJson(SHARED_KEYS.feedback).length) {
      writeJson(SHARED_KEYS.feedback, [
        {
          id: 'fb-sample-1',
          type: '故障',
          page: 'school',
          steps: '打开院校资讯 → 搜索中南大学 2027 拟录取公示 → 点击查看原文',
          description: '中南大学该条通知原链接显示 404 无法访问，希望确认学院官网是否更换了新地址。',
          contact: '站内消息回复即可',
          createdAt: ago(310)
        },
        {
          id: 'fb-sample-2',
          type: '体验建议',
          page: 'providers',
          steps: '同路集市 → 切换规划服务者 → 按学科筛选',
          description: '希望能清晰看到哪些服务者的学历和升学去向已经通过平台核验，这样筛选更放心。',
          contact: '',
          createdAt: ago(740)
        }
      ]);
    }

    // 7. 初始审计日志（体现 AC39：仅记编号、操作与前后值，不泄敏感正文）
    if (!listJson(ADMIN_KEYS.audit).length) {
      writeJson(ADMIN_KEYS.audit, [
        {
          id: 'AUD-INIT04',
          at: ago(110),
          actor: '订单与售后处理员',
          roleId: 'order_specialist',
          roleName: '订单与售后处理员',
          module: 'orders',
          action: '核实容量异常并提交退款审批',
          targetType: 'dispute',
          targetId: 'DSP-2026-0039',
          reason: '最后名额并发占用，无法履约且不私自更换服务者，转财务复核退款',
          beforeSummary: '异常待核实',
          afterSummary: '待财务打款退款'
        },
        {
          id: 'AUD-INIT03',
          at: ago(420),
          actor: '运营与核验员',
          roleId: 'ops_verifier',
          roleName: '运营与核验员',
          module: 'mentors',
          action: '驳回服务者学历核验并要求补件',
          targetType: 'mentor',
          targetId: 'preview-mentor-shen',
          reason: '学历证明截图边缘裁切缺少公章',
          beforeSummary: '本人申报·待核验',
          afterSummary: '核验未通过·待补件'
        },
        {
          id: 'AUD-INIT02',
          at: ago(500),
          actor: '交易安全审核员',
          roleId: 'safety_reviewer',
          roleName: '交易安全审核员',
          module: 'safety',
          action: '抽检处置：隐藏含外部邮箱消息',
          targetType: 'clue',
          targetId: 'CLUE-2026-0114',
          reason: '命中外部邮箱，按条款 §3.2 隐藏并下发申诉入口',
          beforeSummary: '待审核',
          afterSummary: '已隐藏（现已申诉复核中）'
        },
        {
          id: 'AUD-INIT01',
          at: ago(1800),
          actor: '运营与核验员',
          roleId: 'ops_verifier',
          roleName: '运营与核验员',
          module: 'mentors',
          action: '通过服务者资质核验',
          targetType: 'mentor',
          targetId: 'preview-mentor-lin',
          reason: '学籍验证报告与拟录取公示核对一致',
          beforeSummary: '本人申报·待核验',
          afterSummary: '平台已核验（本科学历 · 升学去向）'
        }
      ]);
    }

    localStorage.setItem(ADMIN_KEYS.seeded, '1');
  }

  /* ================= 1. 服务者资质核验与运行态治理 ================= */
  function listMentors() {
    const accounts = listJson(SHARED_KEYS.accounts);
    const workbenchMap = readJson(SHARED_KEYS.workbench, {});
    const skus = listJson(SHARED_KEYS.skus).filter(x => !x.example);
    const demandOrders = listJson(SHARED_KEYS.orders);
    const skuOrders = listJson(SHARED_KEYS.skuOrders);
    return accounts.map(acc => {
      const p = acc.profile || {};
      const wb = workbenchMap[acc.mentorId] || { accepting: true, slots: [] };
      const ownSkus = skus.filter(s => s.providerId === acc.mentorId);
      const activeDemand = demandOrders.filter(o => o.mentorId === acc.mentorId && o.status === 'in_progress').length;
      const activeSku = skuOrders.filter(o => o.providerId === acc.mentorId && o.status === 'paid_escrow').length;
      const completedAll = demandOrders.filter(o => o.mentorId === acc.mentorId && o.status === 'completed').length
        + skuOrders.filter(o => o.providerId === acc.mentorId && o.status === 'completed').length;
      const verification = p.verification || { status: p.registered ? 'pending' : 'unsubmitted', scopes: [], note: '' };
      return {
        mentorId: acc.mentorId,
        account: acc.account,
        name: p.name || acc.account,
        school: p.school || '',
        major: p.major || '',
        discipline: p.discipline || '通用学科',
        destination: p.destination || '',
        teachingYears: p.teachingYears || '',
        specialty: p.specialty || p.services || '',
        bio: p.bio || '',
        summerCamp: p.summerCamp || '',
        preAdmission: p.preAdmission || '',
        capabilities: Array.isArray(p.capabilities) ? p.capabilities : [],
        slotsLimit: Number(p.slots || 3),
        educationProof: p.educationProof || null,
        certFiles: Array.isArray(p.certFiles) ? p.certFiles : [],
        registered: !!p.registered,
        verification,
        accepting: wb.accepting !== false,
        adminSuspended: !!wb.adminSuspended,
        suspendReason: wb.suspendReason || '',
        scheduleCount: Array.isArray(wb.slots) ? wb.slots.length : 0,
        skuCount: ownSkus.length,
        onShelfSkuCount: ownSkus.filter(s => s.status === 'on_shelf').length,
        activeLoad: activeDemand + activeSku,
        completedCount: completedAll
      };
    });
  }

  function logProofView(mentorId) {
    assertPermission('mentor.view_proof', '预览服务者学历证明原件');
    appendAudit({
      module: 'mentors',
      action: '水印查阅服务者核验原件',
      targetType: 'mentor',
      targetId: mentorId,
      reason: '资质人工核验复核（已加操作员水印，不记录原件内容）',
      beforeSummary: '未查阅',
      afterSummary: '已留痕查阅'
    });
  }

  function verifyMentor(mentorId, { decision, scopes = [], reason = '' }) {
    assertPermission('mentor.verify', '审批服务者资质核验');
    const cleanReason = String(reason || '').trim();
    if (!['verified', 'rejected'].includes(decision)) throw new Error('请选择通过或驳回结论');
    if (decision === 'verified' && !scopes.length) throw new Error('通过核验时请至少勾选一项核验范围');
    if (decision === 'rejected' && cleanReason.length < 4) throw new Error('驳回补件须填写至少 4 字的具体修改意见');

    const accounts = listJson(SHARED_KEYS.accounts);
    const acc = accounts.find(a => a.mentorId === mentorId);
    if (!acc) throw new Error('未找到该服务者账号');
    const prevStatus = acc.profile?.verification?.status || 'pending';
    const r = currentRole();
    acc.profile = acc.profile || {};
    const prevVer = acc.profile.verifications || {};
    const checked = new Set(decision === 'verified' ? scopes : []);
    // 分项核验（T10）：保研学历核验通过绝不自动覆盖竞赛获奖或指导案例核验
    const hasPostgradScope = checked.has('本科学历') || checked.has('升学去向') || checked.has('入营经历');
    const hasCompAwardScope = checked.has('本人竞赛获奖') || checked.has('获奖证书');
    const hasCaseScope = checked.has('指导案例');
    const hasIdentityScope = checked.has('身份核验') || hasPostgradScope || hasCompAwardScope;
    const at = nowIso();
    acc.profile.verifications = {
      identity: decision === 'rejected'
        ? { status: 'rejected', updatedAt: at, note: cleanReason }
        : (hasIdentityScope ? { status: 'verified', updatedAt: at, note: cleanReason } : (prevVer.identity || { status: 'unverified', updatedAt: '', note: '' })),
      postgrad: decision === 'rejected'
        ? { status: 'rejected', scopes: [], updatedAt: at, note: cleanReason }
        : (hasPostgradScope ? { status: 'verified', scopes: scopes.filter(s => ['本科学历', '升学去向', '入营经历'].includes(s)), updatedAt: at, note: cleanReason } : (prevVer.postgrad || { status: 'unverified', scopes: [], updatedAt: '', note: '' })),
      competitionAward: decision === 'rejected'
        ? { status: 'rejected', updatedAt: at, note: cleanReason }
        : (hasCompAwardScope ? { status: 'verified', updatedAt: at, note: cleanReason } : (prevVer.competitionAward || { status: 'unverified', updatedAt: '', note: '' })),
      mentoringCases: decision === 'rejected'
        ? { status: 'rejected', updatedAt: at, note: cleanReason }
        : (hasCaseScope ? { status: 'verified', updatedAt: at, note: cleanReason } : (prevVer.mentoringCases || { status: 'unverified', updatedAt: '', note: '' }))
    };
    acc.profile.verification = {
      status: decision,
      scopes: decision === 'verified' ? scopes : [],
      note: cleanReason || (decision === 'verified' ? '核验材料清晰一致，符合公开展示口径。' : ''),
      reviewedBy: r.operatorName,
      reviewedAt: at
    };
    writeJson(SHARED_KEYS.accounts, accounts);

    pushAnnouncementInternal({
      title: decision === 'verified' ? '资质核验已通过' : '资质核验需补充材料',
      body: decision === 'verified'
        ? `你提交的${scopes.join('、')}已通过平台核验，学生端服务卡将同步更新精确核验范围（核验仅代表材料一致，不构成录取保证）。`
        : `你提交的服务者核验暂未通过：${cleanReason}。请前往「个人中心 → 服务者信息」更新后重新提交。`,
      target: 'mentor',
      targetMentorId: mentorId,
      category: 'verification'
    });

    appendAudit({
      module: 'mentors',
      action: decision === 'verified' ? '通过服务者资质核验' : '驳回服务者资质并要求补件',
      targetType: 'mentor',
      targetId: mentorId,
      reason: cleanReason || `核验范围：${scopes.join('、')}`,
      beforeSummary: prevStatus,
      afterSummary: decision === 'verified' ? `verified（${scopes.join('·')}）` : 'rejected'
    });
    return acc.profile.verification;
  }

  function setMentorAcceptingByAdmin(mentorId, accepting, reason) {
    assertPermission('mentor.toggle_accepting', accepting ? '恢复服务者接单权限' : '暂停服务者接单权限');
    const cleanReason = String(reason || '').trim();
    if (!accepting && cleanReason.length < 4) throw new Error('暂停接单须填写具体原因（不影响已有进行中订单）');
    const wbMap = readJson(SHARED_KEYS.workbench, {});
    const cur = wbMap[mentorId] || { accepting: true, slots: [] };
    const before = cur.accepting !== false ? '正常接单' : '已暂停';
    wbMap[mentorId] = {
      ...cur,
      accepting: !!accepting,
      adminSuspended: !accepting,
      suspendReason: accepting ? '' : cleanReason
    };
    writeJson(SHARED_KEYS.workbench, wbMap);

    pushAnnouncementInternal({
      title: accepting ? '平台已恢复你的接单状态' : '平台已暂停你的新单接收',
      body: accepting
        ? `你的接单限制已解除（${cleanReason || '复核通过'}），学生现可重新浏览并咨询你的在售服务。`
        : `因「${cleanReason}」，平台已暂时关闭你的新单接收。已承诺的进行中订单请继续按约交付。`,
      target: 'mentor',
      targetMentorId: mentorId,
      category: 'governance'
    });

    appendAudit({
      module: 'mentors',
      action: accepting ? '解除服务者接单限制' : '平台强制暂停服务者接单',
      targetType: 'mentor',
      targetId: mentorId,
      reason: cleanReason || '解除限制',
      beforeSummary: before,
      afterSummary: accepting ? '正常接单' : '平台暂停接单（保留既有订单）'
    });
  }

  /* ================= 2. 交易安全审核中心（PRD F11） ================= */
  function listSafetyClues() {
    return listJson(ADMIN_KEYS.safety).sort((a, b) => {
      const rank = { pending: 0, reviewing: 0, appealing: 1, resolved: 2 };
      const rDiff = (rank[a.status] ?? 9) - (rank[b.status] ?? 9);
      if (rDiff !== 0) return rDiff;
      const riskRank = { high: 0, medium: 1, low: 2 };
      const kDiff = (riskRank[a.risk] ?? 9) - (riskRank[b.risk] ?? 9);
      if (kDiff !== 0) return kDiff;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }

  function inspectSafetyContext(clueId) {
    assertPermission('safety.view_context', '查阅线索限定会话上下文');
    const clues = listJson(ADMIN_KEYS.safety);
    const clue = clues.find(c => c.id === clueId);
    if (!clue) throw new Error('未找到该安全线索');
    if (clue.status === 'pending') {
      clue.status = 'reviewing';
      clue.claimedBy = currentRole().operatorName;
      clue.claimedAt = nowIso();
      writeJson(ADMIN_KEYS.safety, clues);
    }
    // 尝试实时补充同源聊天中的最新消息（限定前后 5 条，不读取全库）
    const chats = listJson(SHARED_KEYS.chats);
    const liveChat = chats.find(c => c.id === clue.chatId);
    let context = Array.isArray(clue.contextSnippet) ? clue.contextSnippet.slice() : [];
    if (liveChat && Array.isArray(liveChat.entries) && liveChat.entries.length && clue.liveSync) {
      context = liveChat.entries.slice(-6).map((e, idx) => ({
        index: Math.max(0, liveChat.entries.length - 6) + idx,
        who: e.who,
        sender: e.who === 'mentor' ? `${clue.providerName}（服务者）` : e.who === 'system' ? '系统提示' : `${clue.studentName}（学生）`,
        text: e.text,
        at: e.at,
        flagged: e.flagged || CONTACT_LEAK_RE.test(e.text || ''),
        hiddenByAdmin: !!e.hiddenByAdmin
      }));
    }
    appendAudit({
      module: 'safety',
      action: '查阅交易安全线索限定上下文',
      targetType: 'clue',
      targetId: clue.id,
      reason: '按线索编号查阅前后上下文与附件（未记录聊天原文）',
      beforeSummary: clue.status,
      afterSummary: '已留痕查阅'
    });
    return { clue, context };
  }

  function decideSafetyClue(clueId, { action, clause = '', reason = '' }) {
    const isEscalate = action === 'escalate_suspend';
    if (isEscalate && hasPermission('safety.escalate_action')) {
      // 系统管理员可执行高权限限制处置
    } else {
      assertPermission('safety.decide', '提交交易安全审核处置');
    }
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 4) throw new Error('必须填写具体处置理由（不少于 4 字）以便留痕与申诉复核');

    const labels = {
      normal_release: '判为正常（误报放行）',
      send_warning: '发送合规提醒',
      request_explain: '要求补充说明（24h）',
      hide_message: '隐藏违规消息/附件',
      escalate_review: '转交高权限限制处置',
      escalate_suspend: '高权限确认：暂停接单并隐藏内容'
    };
    if (!labels[action]) throw new Error('请选择有效的审核处置动作');

    const clues = listJson(ADMIN_KEYS.safety);
    const clue = clues.find(c => c.id === clueId);
    if (!clue) throw new Error('未找到该安全线索');

    const prevStatus = clue.status;
    const r = currentRole();
    clue.decision = {
      action,
      label: labels[action],
      clause: clause || (action === 'normal_release' ? '经核实为正常沟通或官方公开信息' : '平台交易安全规范 §3.1'),
      reason: cleanReason,
      by: r.name,
      at: nowIso()
    };
    clue.status = action === 'escalate_review' ? 'reviewing' : 'resolved';
    clue.escalated = action === 'escalate_review';

    // 若选择隐藏消息，同步隐藏双端会话里对应的消息文本
    if (action === 'hide_message' || action === 'escalate_suspend') {
      const chats = listJson(SHARED_KEYS.chats);
      const chat = chats.find(c => c.id === clue.chatId);
      if (chat && Array.isArray(chat.entries)) {
        let hitCount = 0;
        chat.entries.forEach(entry => {
          if (entry.who !== 'system' && (entry.flagged || CONTACT_LEAK_RE.test(entry.text || ''))) {
            entry.hiddenByAdmin = true;
            entry.hiddenReason = cleanReason;
            entry.clueId = clue.id;
            hitCount++;
          }
        });
        if (!hitCount && chat.entries.length) {
          const lastUser = [...chat.entries].reverse().find(e => e.who !== 'system');
          if (lastUser) {
            lastUser.hiddenByAdmin = true;
            lastUser.hiddenReason = cleanReason;
            lastUser.clueId = clue.id;
          }
        }
        writeJson(SHARED_KEYS.chats, chats);
      }
    }

    // 高权限直接执行暂停接单
    if (action === 'escalate_suspend' && clue.providerId) {
      const wbMap = readJson(SHARED_KEYS.workbench, {});
      const cur = wbMap[clue.providerId] || { accepting: true, slots: [] };
      wbMap[clue.providerId] = { ...cur, accepting: false, adminSuspended: true, suspendReason: `交易安全高权限限制：${cleanReason}` };
      writeJson(SHARED_KEYS.workbench, wbMap);
    }

    // 向当事人推送可理解的处理结果与申诉说明
    if (action !== 'normal_release' && action !== 'escalate_review') {
      pushAnnouncementInternal({
        title: `交易安全处理通知 · ${clue.id}`,
        body: `结论：${labels[action]}。说明：${cleanReason}。如认为存在误判（如高校官方联系方式），可在消息内提交申诉复核，平台将由其他复核员重新核查。`,
        target: 'all',
        category: 'safety'
      });
    }

    writeJson(ADMIN_KEYS.safety, clues);
    appendAudit({
      module: 'safety',
      action: `交易安全处置：${labels[action]}`,
      targetType: 'clue',
      targetId: clue.id,
      reason: cleanReason,
      beforeSummary: prevStatus,
      afterSummary: `${labels[action]}（${clue.status}）`
    });
    return clue;
  }

  function reviewSafetyAppeal(clueId, { overturn, reason }) {
    assertPermission('safety.appeal_review', '复核交易安全申诉');
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 4) throw new Error('请填写复核结论说明（不少于 4 字）');

    const clues = listJson(ADMIN_KEYS.safety);
    const clue = clues.find(c => c.id === clueId);
    if (!clue || !clue.appeal) throw new Error('未找到对应的申诉单');

    const r = currentRole();
    clue.appeal.status = overturn ? 'overturned' : 'upheld';
    clue.appeal.reviewedBy = r.name;
    clue.appeal.reviewedAt = nowIso();
    clue.appeal.reviewNote = cleanReason;
    clue.status = 'resolved';

    if (overturn) {
      const chats = listJson(SHARED_KEYS.chats);
      const chat = chats.find(c => c.id === clue.chatId);
      if (chat && Array.isArray(chat.entries)) {
        chat.entries.forEach(entry => {
          if (entry.clueId === clue.id) {
            delete entry.hiddenByAdmin;
            delete entry.hiddenReason;
          }
        });
        writeJson(SHARED_KEYS.chats, chats);
      }
    }

    pushAnnouncementInternal({
      title: `申诉复核结果 · ${clue.id}`,
      body: overturn
        ? `你的申诉已通过复核：确属误判，已恢复相关消息并撤销记录。复核说明：${cleanReason}`
        : `你的申诉已完成复核：维持原处置结论。复核说明：${cleanReason}`,
      target: 'all',
      category: 'safety'
    });

    writeJson(ADMIN_KEYS.safety, clues);
    appendAudit({
      module: 'safety',
      action: overturn ? '申诉复核：纠正误判并恢复' : '申诉复核：维持原判',
      targetType: 'clue',
      targetId: clue.id,
      reason: cleanReason,
      beforeSummary: 'appealing',
      afterSummary: overturn ? 'overturned（已纠正恢复）' : 'upheld（维持原判）'
    });
    return clue;
  }

  /* ================= 3. 同路集市 SKU 与学生需求治理 ================= */
  function listSkusWithCompliance() {
    const accounts = new Map(listJson(SHARED_KEYS.accounts).map(a => [a.mentorId, a.profile || {}]));
    const wb = readJson(SHARED_KEYS.workbench, {});
    return listJson(SHARED_KEYS.skus).filter(s => !s.example).map(s => {
      const text = `${s.title || ''} ${s.subtitle || ''}`;
      const hitCompliance = RISK_COMPLIANCE_RE.test(text);
      const priceWarning = Number(s.price) > 5000 || Number(s.price) <= 0;
      const mp = accounts.get(s.providerId) || {};
      return {
        ...s,
        mentorVerified: mp.verification?.status || 'pending',
        mentorAccepting: wb[s.providerId]?.accepting !== false,
        complianceAlert: hitCompliance ? '疑似命中违规承诺词' : priceWarning ? '价格偏离常见区间，建议复核' : ''
      };
    });
  }

  function moderateSku(skuId, { action, reason }) {
    assertPermission('market.moderate', '治理同路集市商品');
    const cleanReason = String(reason || '').trim();
    if (action === 'force_off' && cleanReason.length < 4) throw new Error('强制下架商品须填写至少 4 字的违规原因');
    const items = listJson(SHARED_KEYS.skus);
    const sku = items.find(s => s.id === skuId);
    if (!sku) throw new Error('未找到该商品');

    const before = `${sku.status}${sku.featured ? '·推荐' : ''}`;
    if (action === 'force_off') {
      sku.status = 'off_shelf';
      sku.adminOffShelfReason = cleanReason;
      sku.adminOffShelfAt = nowIso();
      sku.featured = false;
      pushAnnouncementInternal({
        title: '服务商品已被平台下架',
        body: `你的服务「${sku.title}」因「${cleanReason}」被平台下架。修改合规后可在「发布 → 同路集市」重新编辑保存。`,
        target: 'mentor',
        targetMentorId: sku.providerId,
        category: 'market'
      });
    } else if (action === 'restore') {
      sku.status = 'on_shelf';
      delete sku.adminOffShelfReason;
      delete sku.adminOffShelfAt;
    } else if (action === 'toggle_feature') {
      const wb = readJson(SHARED_KEYS.workbench, {});
      if (!sku.featured && (sku.status !== 'on_shelf' || !(sku.capacityLeft > 0) || wb[sku.providerId]?.accepting === false)) {
        throw new Error('规范拦截：已下架、名额已满或暂停接单的服务不可设为推荐展示');
      }
      sku.featured = !sku.featured;
    } else {
      throw new Error('未知的商品操作');
    }
    sku.updatedAt = nowIso();
    writeJson(SHARED_KEYS.skus, items);
    appendAudit({
      module: 'market',
      action: action === 'force_off' ? '强制下架违规 SKU' : action === 'restore' ? '恢复 SKU 上架' : sku.featured ? '设为平台精选推荐' : '取消平台精选推荐',
      targetType: 'sku',
      targetId: sku.id,
      reason: cleanReason || '合规复核完成',
      beforeSummary: before,
      afterSummary: `${sku.status}${sku.featured ? '·推荐' : ''}`
    });
    return sku;
  }

  function listDemandsWithCheck() {
    const nowMs = Date.now();
    return listJson(SHARED_KEYS.demands).map(d => {
      const hasContactLeak = CONTACT_LEAK_RE.test(String(d.description || ''));
      const hasComplianceRisk = RISK_COMPLIANCE_RE.test(String(d.description || ''));
      const ageHours = d.createdAt ? Math.max(0, Math.round((nowMs - Date.parse(d.createdAt)) / 3600000)) : 0;
      const longOpen = d.status === 'published' && (d.acceptStatus || 'open') === 'open' && ageHours >= 48;
      return {
        ...d,
        acceptStatus: d.acceptStatus || 'open',
        hasContactLeak,
        hasComplianceRisk,
        ageHours,
        longOpen
      };
    });
  }

  function moderateDemand(demandId, { action, reason }) {
    assertPermission('demand.moderate', '治理学生匿名需求');
    const cleanReason = String(reason || '').trim();
    if (action === 'withdraw' && cleanReason.length < 4) throw new Error('下架需求须填写至少 4 字的具体原因');
    const items = listJson(SHARED_KEYS.demands);
    const row = items.find(d => d.id === demandId);
    if (!row) throw new Error('未找到该需求');
    const before = row.status;

    if (action === 'mask_privacy') {
      row.description = String(row.description || '')
        .replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, '[手机号已脱敏]')
        .replace(/(?:微信号?|加\s*[vV微]|wx[:：]?|WX[:：]?|QQ[:：]?)\s*[\w-]{4,24}/gi, '[外部联系方式已脱敏]')
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[邮箱已脱敏]');
      row.adminNote = '平台已完成二次隐私脱敏';
    } else if (action === 'withdraw') {
      row.status = 'withdrawn';
      row.adminNote = `平台下架：${cleanReason}`;
      pushAnnouncementInternal({
        title: '你发布的一条需求已被平台下架',
        body: `需求因「${cleanReason}」已停止公开展示，请移除隐私信息或违规描述后重新发布。`,
        target: 'student',
        category: 'demand'
      });
    } else if (action === 'boost_match') {
      row.opsBoostedAt = nowIso();
      row.adminNote = `已推送定向匹配提醒给 ${row.discipline || '对应学科'} 活跃服务者`;
      pushAnnouncementInternal({
        title: `学科需求待承接 · ${row.discipline || '通用学科'}`,
        body: `有一条「${(row.categories || []).join(' / ') || '保研辅导'}」需求等待超过 48 小时，欢迎符合方向的服务者前往「发布 → 学生需求」查看。`,
        target: 'mentor',
        category: 'demand'
      });
    } else {
      throw new Error('未知的需求治理动作');
    }
    row.updatedAt = nowIso();
    writeJson(SHARED_KEYS.demands, items);
    appendAudit({
      module: 'market',
      action: action === 'mask_privacy' ? '需求二次隐私脱敏' : action === 'withdraw' ? '下架违规学生需求' : '长尾需求定向撮合提醒',
      targetType: 'demand',
      targetId: row.id,
      reason: cleanReason || row.adminNote,
      beforeSummary: before,
      afterSummary: `${row.status}（${row.adminNote}）`
    });
    return row;
  }

  /* ================= 4. 双轨订单、争议仲裁与财务结算 ================= */
  function listAllOrders() {
    const skuOrders = listJson(SHARED_KEYS.skuOrders).map(o => ({
      ...o,
      track: 'sku',
      settlementStatus: o.settlementStatus || (o.status === 'completed' ? 'pending_settlement' : o.status === 'refunded' ? 'refunded' : 'escrow_holding')
    }));
    const demandOrders = listJson(SHARED_KEYS.orders).map(o => ({
      ...o,
      track: 'demand',
      orderNo: o.orderNo || 'DEM-' + String(o.id || '').slice(-6).toUpperCase(),
      paymentStatus: o.paymentStatus || (o.status === 'completed' ? 'settled' : 'unpaid')
    }));
    const disputes = listJson(ADMIN_KEYS.disputes);
    return { skuOrders, demandOrders, disputes };
  }

  function handleDispute(disputeId, { decision, reason }) {
    assertPermission('order.dispute_handle', '处理订单异常与争议仲裁');
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 4) throw new Error('仲裁结论须填写不少于 4 字的具体依据');
    const disputes = listJson(ADMIN_KEYS.disputes);
    const dsp = disputes.find(d => d.id === disputeId);
    if (!dsp) throw new Error('未找到该争议工单');
    const before = dsp.status;
    const r = currentRole();

    const map = {
      continue_delivery: { status: 'resolved', label: '维持履约 · 要求服务者补交' },
      approve_refund: { status: 'refund_pending', label: '仲裁同意退款 · 待财务执行打款' },
      reject_claim: { status: 'resolved', label: '核实交付符合方案快照 · 驳回诉求' }
    };
    if (!map[decision]) throw new Error('请选择有效的仲裁结论');
    if (decision === 'approve_refund') assertPermission('order.request_refund', '提交退款审批至财务');

    dsp.status = map[decision].status;
    dsp.resolution = {
      decision,
      label: map[decision].label,
      note: cleanReason,
      by: r.name,
      at: nowIso()
    };
    writeJson(ADMIN_KEYS.disputes, disputes);

    // 同步更新对应担保订单的状态标记（不篡改原始价格与方案快照）
    if (dsp.orderType === 'sku_checkout') {
      const skuOrders = listJson(SHARED_KEYS.skuOrders);
      const row = skuOrders.find(o => o.id === dsp.orderId);
      if (row) {
        row.disputeStatus = dsp.status;
        row.escrowNote = `${map[decision].label}：${cleanReason}`;
        row.updatedAt = nowIso();
        writeJson(SHARED_KEYS.skuOrders, skuOrders);
      }
    }

    pushAnnouncementInternal({
      title: `订单争议处理进展 · ${dsp.orderNo}`,
      body: `结论：${map[decision].label}。说明：${cleanReason}。`,
      target: 'all',
      category: 'order'
    });

    appendAudit({
      module: 'orders',
      action: `订单争议仲裁：${map[decision].label}`,
      targetType: 'dispute',
      targetId: dsp.id,
      reason: cleanReason,
      beforeSummary: before,
      afterSummary: dsp.status
    });
    return dsp;
  }

  function financeSettleSkuOrder(orderId, reason) {
    assertPermission('finance.settle', '执行担保订单结算放款');
    const orders = listJson(SHARED_KEYS.skuOrders);
    const row = orders.find(o => o.id === orderId);
    if (!row) throw new Error('未找到该担保订单');
    if (row.status !== 'completed') throw new Error('仅学生已确认验收完成的担保订单可执行结算放款');
    if (row.settlementStatus === 'settled') throw new Error('该订单已完成结算，请勿重复放款');

    row.settlementStatus = 'settled';
    row.settledAt = nowIso();
    row.escrowNote = row.demoPayment
      ? '财务已核对完成模拟结算（体验单，未产生真实银行打款）。'
      : '财务已完成担保结算放款。';
    row.updatedAt = nowIso();
    writeJson(SHARED_KEYS.skuOrders, orders);

    pushAnnouncementInternal({
      title: `订单已结算 · ${row.orderNo}`,
      body: `服务「${row.title}」（¥${row.price}）已完成验收结算${row.demoPayment ? '（当前为流程体验单）' : ''}。`,
      target: 'mentor',
      targetMentorId: row.providerId,
      category: 'finance'
    });

    appendAudit({
      module: 'finance',
      action: '财务确认担保订单结算放款',
      targetType: 'sku_order',
      targetId: row.orderNo,
      reason: String(reason || '学生已确认验收，核对金额一致放款').trim(),
      beforeSummary: 'pending_settlement',
      afterSummary: `settled（¥${row.price}）`
    });
    return row;
  }

  function financeExecuteRefund(disputeId, reason) {
    assertPermission('finance.execute_refund', '执行退款打款');
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 4) throw new Error('执行退款须填写对账备注（不少于 4 字）');
    const disputes = listJson(ADMIN_KEYS.disputes);
    const dsp = disputes.find(d => d.id === disputeId);
    if (!dsp || dsp.status !== 'refund_pending') throw new Error('仅处于「待财务打款退款」状态的工单可执行退款');

    dsp.status = 'refunded';
    dsp.refundedAt = nowIso();
    dsp.refundedBy = currentRole().name;
    dsp.refundNote = cleanReason;
    writeJson(ADMIN_KEYS.disputes, disputes);

    if (dsp.orderType === 'sku_checkout') {
      const skuOrders = listJson(SHARED_KEYS.skuOrders);
      const row = skuOrders.find(o => o.id === dsp.orderId);
      if (row) {
        row.status = 'refunded';
        row.settlementStatus = 'refunded';
        row.escrowNote = `已完成退款（¥${dsp.amount}）：${cleanReason}`;
        row.updatedAt = nowIso();
        writeJson(SHARED_KEYS.skuOrders, skuOrders);
      }
    } else {
      const demandOrders = listJson(SHARED_KEYS.orders);
      const row = demandOrders.find(o => o.id === dsp.orderId);
      if (row) {
        row.paymentStatus = 'refunded';
        row.status = 'refunded';
        row.note = `平台核实异常并已退款：${cleanReason}`;
        row.updatedAt = nowIso();
        writeJson(SHARED_KEYS.orders, demandOrders);
      }
    }

    pushAnnouncementInternal({
      title: `退款已执行 · ${dsp.orderNo}`,
      body: `订单 ${dsp.orderNo} 已完成退款流程（¥${dsp.amount}），财务备注：${cleanReason}。`,
      target: 'all',
      category: 'finance'
    });

    appendAudit({
      module: 'finance',
      action: '财务复核并执行退款',
      targetType: 'dispute',
      targetId: dsp.id,
      reason: cleanReason,
      beforeSummary: 'refund_pending',
      afterSummary: `refunded（¥${dsp.amount}）`
    });
    return dsp;
  }

  /* ================= 5. 院校资讯、院校库、经验库与培训维护 ================= */
  function getContentStore() {
    const c = readJson(ADMIN_KEYS.content, null);
    return {
      noticePatches: c?.noticePatches || {},
      customGuides: Array.isArray(c?.customGuides) ? c.customGuides : [],
      trainingPatches: c?.trainingPatches || {},
      catalogueAdmissions: Array.isArray(c?.catalogueAdmissions) ? c.catalogueAdmissions : []
    };
  }

  function updateNoticePatch(noticeId, patch) {
    assertPermission('content.notice_edit', '维护招生通知与时间精度版本');
    const precision = patch.deadlinePrecision;
    if (!['minute', 'date', 'month', 'historical', 'unknown'].includes(precision)) {
      throw new Error('必须明确标注时间精度（时刻级 / 日期级 / 月份级 / 历史年份 / 待公布）');
    }
    const deadline = String(patch.deadline || '').trim();
    // PRD F08 硬校验：日期级禁止补时刻，月份级/待公布禁止虚构具体日期
    if (precision === 'date' && /T\d{2}:\d{2}|\d{2}:\d{2}/.test(deadline)) {
      throw new Error('红线拦截：日期级精度严禁补齐具体时刻（如 23:59），请仅填写 YYYY-MM-DD');
    }
    if (precision === 'month' && /\d{4}-\d{2}-\d{2}/.test(deadline)) {
      throw new Error('红线拦截：月份级精度不应填写推测的精确日，请填写 YYYY-MM 或留空显示「时间待公布」');
    }
    const changeNote = String(patch.changeNote || '').trim();
    if (changeNote.length < 4) throw new Error('更新资讯版本必须填写变更说明（不少于 4 字）');

    const store = getContentStore();
    const prev = store.noticePatches[noticeId] || { versionNum: 1, changes: [] };
    const nextVersionNum = (prev.versionNum || 1) + 1;
    const next = {
      versionNum: nextVersionNum,
      version: 'v' + nextVersionNum,
      deadline,
      deadlinePrecision: precision,
      url: String(patch.url || '').trim(),
      statusTag: patch.statusTag || 'verified',
      updatedAt: nowIso(),
      updatedBy: currentRole().operatorName,
      rescheduledReminders: !!patch.rescheduleReminders,
      changes: [
        { v: 'v' + nextVersionNum, at: nowIso(), by: currentRole().operatorName, note: changeNote },
        ...(prev.changes || [])
      ].slice(0, 12)
    };
    store.noticePatches[noticeId] = next;
    writeJson(ADMIN_KEYS.content, store);

    if (patch.rescheduleReminders) {
      pushAnnouncementInternal({
        title: `院校通知时间变更提醒 · ${next.version}`,
        body: `通知 ${noticeId} 已按最新官网口径更新：${changeNote}。已收藏该通知的截止提醒已按新版本重新排期。`,
        target: 'student',
        category: 'notice'
      });
    }

    appendAudit({
      module: 'content',
      action: `更新院校通知 ${next.version}${patch.rescheduleReminders ? '并重排提醒' : ''}`,
      targetType: 'notice',
      targetId: noticeId,
      reason: changeNote,
      beforeSummary: `v${prev.versionNum || 1} (${prev.deadlinePrecision || '原版本'})`,
      afterSummary: `${next.version} (${precision}${deadline ? ' · ' + deadline : ''})`
    });
    return next;
  }

  function addCustomGuide(input) {
    assertPermission('content.guide_edit', '发布保研经验库官方指南');
    const title = String(input.title || '').trim();
    const source = String(input.source || '').trim();
    const sourceUrl = String(input.sourceUrl || '').trim();
    const a = String(input.a || '').trim();
    if (title.length < 4 || a.length < 12 || !source) throw new Error('请填写完整标题、官方来源说明与指南摘要');
    if (sourceUrl && !/^https:\/\//i.test(sourceUrl)) throw new Error('官方来源链接需以 https:// 开头');
    const store = getContentStore();
    const row = {
      id: uid('guide'),
      title: title.slice(0, 80),
      direction: String(input.direction || '通用').trim().slice(0, 30),
      stage: String(input.stage || '材料准备').trim().slice(0, 20),
      year: String(input.year || '2027 批次参考').trim().slice(0, 24),
      tags: String(input.tags || '保研,材料').split(/[,，、\s]+/).filter(Boolean).slice(0, 5),
      q: String(input.q || '关注要点与核对事项').trim().slice(0, 120),
      a: a.slice(0, 800),
      source: source.slice(0, 140),
      sourceUrl,
      checkedAt: new Date().toISOString().slice(0, 10),
      publishedBy: currentRole().operatorName
    };
    store.customGuides.unshift(row);
    writeJson(ADMIN_KEYS.content, store);
    appendAudit({
      module: 'content',
      action: '新增保研经验库只读指南',
      targetType: 'guide',
      targetId: row.id,
      reason: `来源：${row.source}`,
      beforeSummary: '—',
      afterSummary: `${row.title}（${row.year}）`
    });
    return row;
  }

  function removeCustomGuide(guideId) {
    assertPermission('content.guide_edit', '下线保研经验库指南');
    const store = getContentStore();
    const target = store.customGuides.find(g => g.id === guideId);
    if (!target) throw new Error('未找到该自定义指南');
    store.customGuides = store.customGuides.filter(g => g.id !== guideId);
    writeJson(ADMIN_KEYS.content, store);
    appendAudit({
      module: 'content',
      action: '下线保研经验库指南',
      targetType: 'guide',
      targetId: guideId,
      reason: '运营内容维护下线',
      beforeSummary: target.title,
      afterSummary: '已下线'
    });
  }

  function updateTrainingGuide(index, { title, desc, steps, reason }) {
    assertPermission('content.training_edit', '维护服务者培训专题');
    const store = getContentStore();
    const parsedSteps = String(steps || '').split('\n').map(s => s.trim()).filter(Boolean);
    if (!title || parsedSteps.length < 1) throw new Error('请填写专题标题和至少 1 条指引条款');
    store.trainingPatches[String(index)] = {
      title: title.trim().slice(0, 60),
      desc: String(desc || '').trim().slice(0, 120),
      steps: parsedSteps.slice(0, 8),
      updatedAt: nowIso(),
      updatedBy: currentRole().operatorName
    };
    writeJson(ADMIN_KEYS.content, store);
    appendAudit({
      module: 'content',
      action: '更新服务者培训指引',
      targetType: 'training',
      targetId: 'guide-0' + (Number(index) + 1),
      reason: String(reason || '更新培训规范条款').trim(),
      beforeSummary: `专题 0${Number(index) + 1}`,
      afterSummary: `${title.trim()}（${parsedSteps.length} 条）`
    });
    return store.trainingPatches[String(index)];
  }

  /* ================= 6. 系统配置、公告、反馈与隐私请求 ================= */
  function getConfig() {
    return { ...defaultConfig(), ...(readJson(ADMIN_KEYS.config, {}) || {}) };
  }

  function saveConfig(patch, reason) {
    assertPermission('config.edit', '更新系统业务参数配置');
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 4) throw new Error('修改系统配置必须填写变更原因（不少于 4 字）');
    const cur = getConfig();
    const quota = Number(patch.aiDailyQuota);
    const cap = Number(patch.mentorDefaultCapacity);
    const maxCap = Number(patch.mentorMaxCapacity);
    const days = Number(patch.autoConfirmDays);
    const fee = Number(patch.platformFeeRate);
    const sample = Number(patch.safetySampleRate);
    if (!Number.isInteger(quota) || quota < 1 || quota > 50) throw new Error('每日定位额度须为 1—50 的整数');
    if (!Number.isInteger(cap) || cap < 1 || cap > 20 || !Number.isInteger(maxCap) || maxCap < cap || maxCap > 30) throw new Error('服务者默认/最大容量设置无效');
    if (!Number.isInteger(days) || days < 1 || days > 30) throw new Error('担保自动验收天数须为 1—30 天');
    if (!Number.isFinite(fee) || fee < 0 || fee > 30) throw new Error('平台服务费率须在 0%—30% 之间');
    if (!Number.isInteger(sample) || sample < 0 || sample > 100) throw new Error('聊天人工抽检比例须为 0%—100%');

    const prevNum = parseFloat(String(cur.version || 'v1.0').replace(/^v/, '')) || 1.0;
    const nextVersion = 'v' + (Math.round((prevNum + 0.1) * 10) / 10).toFixed(1);
    const diffs = [];
    if (cur.aiDailyQuota !== quota) diffs.push(`每日定位额度: ${cur.aiDailyQuota} → ${quota}`);
    if (cur.mentorDefaultCapacity !== cap) diffs.push(`默认接单容量: ${cur.mentorDefaultCapacity} → ${cap}`);
    if (cur.autoConfirmDays !== days) diffs.push(`自动验收天数: ${cur.autoConfirmDays} → ${days}`);
    if (cur.platformFeeRate !== fee) diffs.push(`平台服务费率: ${cur.platformFeeRate}% → ${fee}%`);
    if (cur.safetySampleRate !== sample) diffs.push(`安全抽检比例: ${cur.safetySampleRate}% → ${sample}%`);
    if (cur.allowChatImages !== !!patch.allowChatImages) diffs.push(`聊天图片附件: ${cur.allowChatImages ? '开启' : '关闭'} → ${patch.allowChatImages ? '开启' : '关闭'}`);
    const diffText = diffs.join('; ') || '更新文案与值守配置';

    const next = {
      ...cur,
      version: nextVersion,
      effectiveAt: nowIso(),
      updatedBy: currentRole().name,
      aiDailyQuota: quota,
      quotaResetTime: String(patch.quotaResetTime || '00:00').slice(0, 10),
      quotaExhaustedNotice: String(patch.quotaExhaustedNotice || cur.quotaExhaustedNotice).trim().slice(0, 200),
      mentorDefaultCapacity: cap,
      mentorMaxCapacity: maxCap,
      autoConfirmDays: days,
      platformFeeRate: fee,
      safetySampleRate: sample,
      allowChatImages: !!patch.allowChatImages,
      dutySchedule: String(patch.dutySchedule || cur.dutySchedule).trim().slice(0, 120),
      history: [
        { version: nextVersion, at: nowIso(), by: currentRole().operatorName, reason: cleanReason, diff: diffText },
        ...(cur.history || [])
      ].slice(0, 30)
    };
    writeJson(ADMIN_KEYS.config, next);
    appendAudit({
      module: 'config',
      action: `发布全局配置 ${nextVersion}（不改写历史快照）`,
      targetType: 'config',
      targetId: nextVersion,
      reason: cleanReason,
      beforeSummary: cur.version,
      afterSummary: `${nextVersion}: ${diffText}`
    });
    return next;
  }

  function publishAnnouncement({ title, body, target }) {
    assertPermission('announcement.publish', '发布全站系统公告');
    if (String(title || '').trim().length < 2 || String(body || '').trim().length < 6) {
      throw new Error('请填写公告标题（≥2字）与正文（≥6字）');
    }
    const rec = pushAnnouncementInternal({ title, body, target, category: 'broadcast' });
    appendAudit({
      module: 'settings',
      action: '推送系统公告至用户消息中心',
      targetType: 'announcement',
      targetId: rec.id,
      reason: `定向范围：${rec.target}`,
      beforeSummary: '—',
      afterSummary: rec.title
    });
    return rec;
  }

  function listAnnouncements() {
    return listJson(ADMIN_KEYS.announcements);
  }

  function listFeedback() {
    const raw = listJson(SHARED_KEYS.feedback);
    const statusMap = readJson(ADMIN_KEYS.feedbackStatus, {});
    return raw.map(item => ({
      ...item,
      adminStatus: statusMap[item.id]?.status || 'open',
      adminReply: statusMap[item.id]?.reply || '',
      handledBy: statusMap[item.id]?.handledBy || '',
      handledAt: statusMap[item.id]?.handledAt || ''
    }));
  }

  function resolveFeedback(feedbackId, reply) {
    assertPermission('feedback.resolve', '闭环处理用户反馈');
    const cleanReply = String(reply || '').trim();
    if (cleanReply.length < 4) throw new Error('请填写处理记录与答复说明（不少于 4 字）');
    const statusMap = readJson(ADMIN_KEYS.feedbackStatus, {});
    statusMap[feedbackId] = {
      status: 'resolved',
      reply: cleanReply,
      handledBy: currentRole().operatorName,
      handledAt: nowIso()
    };
    writeJson(ADMIN_KEYS.feedbackStatus, statusMap);
    pushAnnouncementInternal({
      title: '你的意见与反馈已处理',
      body: `平台已跟进你提交的反馈：${cleanReply}`,
      target: 'all',
      category: 'feedback'
    });
    appendAudit({
      module: 'settings',
      action: '处理并闭环用户反馈',
      targetType: 'feedback',
      targetId: feedbackId,
      reason: cleanReply,
      beforeSummary: 'open',
      afterSummary: 'resolved'
    });
  }

  function listPrivacyRequests() {
    return listJson(ADMIN_KEYS.privacy);
  }

  function handlePrivacyRequest(reqId, note) {
    assertPermission('privacy.handle', '处理资料更正与撤回授权申请');
    const cleanNote = String(note || '').trim();
    if (cleanNote.length < 4) throw new Error('请填写处理与留痕说明（不少于 4 字）');
    const rows = listJson(ADMIN_KEYS.privacy);
    const target = rows.find(r => r.id === reqId);
    if (!target) throw new Error('未找到该隐私申请');
    target.status = 'completed';
    target.handledBy = currentRole().operatorName;
    target.handledAt = nowIso();
    target.handleNote = cleanNote;
    writeJson(ADMIN_KEYS.privacy, rows);
    appendAudit({
      module: 'privacy',
      action: `完成隐私请求：${target.typeLabel}`,
      targetType: 'privacy_request',
      targetId: target.id,
      reason: cleanNote,
      beforeSummary: 'pending',
      afterSummary: 'completed'
    });
    return target;
  }

  function listStaff() {
    return listJson(ADMIN_KEYS.staff);
  }

  function saveStaffMember({ name, account, roleId }) {
    assertPermission('staff.manage', '新增后台授权成员');
    const cleanName = String(name || '').trim();
    const cleanAcc = String(account || '').trim();
    if (cleanName.length < 2 || !cleanAcc.includes('@') || !ROLE_MAP[roleId]) {
      throw new Error('请填写成员姓名、有效内部邮箱并指定单一岗位角色');
    }
    const list = listStaff();
    if (list.some(s => s.account === cleanAcc)) throw new Error('该内部邮箱账号已存在');
    const member = {
      id: uid('staff'),
      name: cleanName.slice(0, 24),
      account: cleanAcc.slice(0, 80),
      roleId,
      roleName: ROLE_MAP[roleId].name,
      status: 'active',
      lastActiveAt: nowIso(),
      note: ROLE_MAP[roleId].badge
    };
    list.unshift(member);
    writeJson(ADMIN_KEYS.staff, list);
    appendAudit({
      module: 'staff',
      action: '新增后台角色成员',
      targetType: 'staff',
      targetId: member.id,
      reason: `授权岗位：${member.roleName}`,
      beforeSummary: '—',
      afterSummary: `${member.name}（${member.roleName}）`
    });
    return member;
  }

  function toggleStaffStatus(staffId) {
    assertPermission('staff.manage', '启停后台成员账号');
    const list = listStaff();
    const row = list.find(s => s.id === staffId);
    if (!row) throw new Error('未找到该成员');
    const before = row.status;
    row.status = row.status === 'active' ? 'disabled' : 'active';
    writeJson(ADMIN_KEYS.staff, list);
    appendAudit({
      module: 'staff',
      action: row.status === 'active' ? '恢复后台账号' : '停用后台账号',
      targetType: 'staff',
      targetId: row.id,
      reason: '内部权限周期维护',
      beforeSummary: before,
      afterSummary: row.status
    });
    return row;
  }

  /* 汇总统计（供驾驶舱与侧边栏角标使用） */
  function summaryStats() {
    const clues = listSafetyClues();
    const mentors = listMentors();
    const skus = listSkusWithCompliance();
    const demands = listDemandsWithCheck();
    const { skuOrders, demandOrders, disputes } = listAllOrders();
    const feedback = listFeedback();
    const privacy = listPrivacyRequests();

    const pendingSafety = clues.filter(c => ['pending', 'reviewing', 'appealing'].includes(c.status)).length;
    const highRiskSafety = clues.filter(c => c.risk === 'high' && ['pending', 'reviewing'].includes(c.status)).length;
    const pendingMentors = mentors.filter(m => m.verification.status === 'pending').length;
    const verifiedMentors = mentors.filter(m => m.verification.status === 'verified').length;
    const pausedMentors = mentors.filter(m => !m.accepting).length;
    const openDisputes = disputes.filter(d => ['open', 'refund_pending'].includes(d.status)).length;
    const refundPending = disputes.filter(d => d.status === 'refund_pending').length;
    const openFeedback = feedback.filter(f => f.adminStatus !== 'resolved').length;
    const openPrivacy = privacy.filter(p => p.status !== 'completed').length;

    const escrowAmount = skuOrders.filter(o => o.status === 'paid_escrow').reduce((s, o) => s + Number(o.price || 0), 0);
    const pendingSettlementAmount = skuOrders.filter(o => o.status === 'completed' && o.settlementStatus !== 'settled').reduce((s, o) => s + Number(o.price || 0), 0);
    const settledAmount = skuOrders.filter(o => o.settlementStatus === 'settled').reduce((s, o) => s + Number(o.price || 0), 0)
      + demandOrders.filter(o => o.status === 'completed' && o.paymentStatus === 'settled' && Number.isFinite(o.price)).reduce((s, o) => s + Number(o.price), 0);

    const newsItems = window.TL_SCHOOL_NEWS?.items || [];
    const articleStats = window.TL_NEWS_ARTICLES?.stats || null;
    const schoolsCount = window.TL_SCHOOL_CATALOGUE?.schools?.length || 0;

    return {
      pendingSafety, highRiskSafety,
      pendingMentors, verifiedMentors, totalMentors: mentors.length, pausedMentors,
      totalSkus: skus.length, onShelfSkus: skus.filter(s => s.status === 'on_shelf').length,
      flaggedSkus: skus.filter(s => !!s.complianceAlert).length,
      totalDemands: demands.length, openDemands: demands.filter(d => d.status === 'published' && d.acceptStatus === 'open').length,
      longOpenDemands: demands.filter(d => d.longOpen).length,
      skuOrdersCount: skuOrders.length, demandOrdersCount: demandOrders.length,
      openDisputes, refundPending,
      escrowAmount: Math.round(escrowAmount * 100) / 100,
      pendingSettlementAmount: Math.round(pendingSettlementAmount * 100) / 100,
      settledAmount: Math.round(settledAmount * 100) / 100,
      openFeedback, openPrivacy,
      newsTotal: newsItems.length,
      schoolsCount,
      articleStats
    };
  }

  /* 自动迁移旧缓存中的个人姓氏别称，确保已访问过页面的浏览器刷新后即刻切换为标准职位称谓 */
  function migrateLegacyOperators() {
    const replacers = [
      [/杜运营/g, '运营与核验员'],
      [/林审员/g, '交易安全审核员'],
      [/安审-赵（值班）/g, '交易安全审核员（值班席位）'],
      [/安审-赵/g, '交易安全审核员'],
      [/周专员（订单与售后处理员）/g, '订单与售后处理员'],
      [/周专员/g, '订单与售后处理员'],
      [/彭编辑/g, '资讯管理员'],
      [/李财务/g, '财务结算员'],
      [/牛管（系统管理员）/g, '系统管理员'],
      [/牛管/g, '系统管理员'],
      [/ops\.du@tonglu\.internal/g, 'ops@tonglu.internal'],
      [/safety\.lin@tonglu\.internal/g, 'safety@tonglu.internal'],
      [/order\.zhou@tonglu\.internal/g, 'orders@tonglu.internal'],
      [/content\.peng@tonglu\.internal/g, 'content@tonglu.internal'],
      [/finance\.li@tonglu\.internal/g, 'finance@tonglu.internal'],
      [/admin\.niu@tonglu\.internal/g, 'admin@tonglu.internal'],
      [/aiDailyQuota: 3 → 5; platformFeeRate: 5% → 0%/g, '每日定位额度：3 → 5 次；平台服务费率：5% → 0%'],
      [/safetySampleRate: 10% → 15%/g, '聊天人工抽检比例：10% → 15%']
    ];
    const cleanStr = (str) => replacers.reduce((acc, [re, rep]) => acc.replace(re, rep), str);
    const keysToClean = [
      ADMIN_KEYS.session, ADMIN_KEYS.staff, ADMIN_KEYS.audit, ADMIN_KEYS.config,
      ADMIN_KEYS.safety, ADMIN_KEYS.disputes, ADMIN_KEYS.privacy, ADMIN_KEYS.announcements,
      ADMIN_KEYS.feedbackStatus, SHARED_KEYS.accounts
    ];
    keysToClean.forEach(k => {
      try {
        const raw = localStorage.getItem(k);
        if (!raw) return;
        const next = cleanStr(raw);
        if (next !== raw) localStorage.setItem(k, next);
      } catch (_) {}
    });
  }

  /* ==================== V1.2 新增：经验社区审核、权益动态配置与分阶段争议处理 ==================== */
  function listCommunityPosts() {
    assertPermission('content.view', '查看经验社区内容');
    return listJson('tonglu-community-posts-v1');
  }

  function moderateCommunityPost(postId, { action, reason = '' }) {
    assertPermission('content.guide_edit', '审核或下架经验社区帖子');
    const posts = listJson('tonglu-community-posts-v1');
    const row = posts.find(p => p.id === postId);
    if (!row) throw new Error('未找到该社区帖子');
    const before = row.status;
    const cleanReason = String(reason || '').trim();
    if (action === 'hide' || action === 'remove') {
      if (cleanReason.length < 4) throw new Error('下架社区帖子请填写至少 4 字原因');
      row.status = action === 'remove' ? 'removed' : 'hidden';
      row.moderationNote = cleanReason;
    } else if (action === 'approve' || action === 'restore') {
      row.status = 'published';
      row.moderationNote = cleanReason || '审核通过并正常展示';
    } else {
      throw new Error('不支持的社区审核操作');
    }
    row.moderatedBy = currentRole().operatorName;
    row.moderatedAt = nowIso();
    row.updatedAt = nowIso();
    writeJson('tonglu-community-posts-v1', posts);
    appendAudit({
      module: 'content',
      action: action === 'hide' || action === 'remove' ? '下架经验社区帖子' : '审核通过/恢复社区帖子',
      targetType: 'community_post',
      targetId: postId,
      reason: row.moderationNote,
      beforeSummary: before,
      afterSummary: row.status
    });
    return row;
  }

  function getRightsConfig() {
    const fallback = {
      version: 1,
      updatedAt: nowIso(),
      updatedBy: '系统默认配置',
      aiChatQuota: { enabled: true, dailyLimit: 20, label: '普通 AI 问答额度' },
      aiPositionQuota: { enabled: true, totalLimit: 5, refundOnFail: true, label: '深度定位额度' },
      inviteReward: { enabled: true, inviterAiBonus: 3, inviteeAiBonus: 2, couponTitle: '同路首单立减券', couponAmount: 20, couponThreshold: 150, validDays: 30, maxInvites: 20, campaign: '同路邀新计划（配置版）' },
      couponTemplates: [
        { id: 'tpl-welcome-20', title: '服务通用立减券', amount: 20, threshold: 150, scope: 'all', validDays: 30, active: true },
        { id: 'tpl-comp-30', title: '竞赛辅导专项券', amount: 30, threshold: 200, scope: 'competition', validDays: 30, active: true }
      ]
    };
    const stored = readJson('tonglu-rights-config-v1', null);
    if (!stored || typeof stored !== 'object') return fallback;
    return {
      ...fallback,
      ...stored,
      aiChatQuota: { ...fallback.aiChatQuota, ...(stored.aiChatQuota || {}) },
      aiPositionQuota: { ...fallback.aiPositionQuota, ...(stored.aiPositionQuota || {}) },
      inviteReward: { ...fallback.inviteReward, ...(stored.inviteReward || {}) },
      couponTemplates: Array.isArray(stored.couponTemplates) ? stored.couponTemplates : fallback.couponTemplates
    };
  }

  function saveRightsConfig(patch, reason) {
    assertPermission('config.edit', '调整权益、AI 额度与邀请优惠配置');
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 4) throw new Error('调整权益配置请填写至少 4 字原因');
    const cur = getRightsConfig();
    const op = currentRole().operatorName;
    const next = {
      ...cur,
      aiChatQuota: { ...cur.aiChatQuota, dailyLimit: Math.max(0, Number(patch.chatDailyLimit ?? cur.aiChatQuota.dailyLimit) || 0) },
      aiPositionQuota: { ...cur.aiPositionQuota, totalLimit: Math.max(0, Number(patch.positionTotalLimit ?? cur.aiPositionQuota.totalLimit) || 0), refundOnFail: patch.refundOnFail !== undefined ? !!patch.refundOnFail : cur.aiPositionQuota.refundOnFail },
      inviteReward: {
        ...cur.inviteReward,
        inviterAiBonus: Math.max(0, Number(patch.inviterAiBonus ?? cur.inviteReward.inviterAiBonus) || 0),
        inviteeAiBonus: Math.max(0, Number(patch.inviteeAiBonus ?? cur.inviteReward.inviteeAiBonus) || 0),
        couponAmount: Math.max(0, Number(patch.couponAmount ?? cur.inviteReward.couponAmount) || 0),
        couponThreshold: Math.max(0, Number(patch.couponThreshold ?? cur.inviteReward.couponThreshold) || 0),
        validDays: Math.max(1, Number(patch.validDays ?? cur.inviteReward.validDays) || 30)
      },
      version: Number(cur.version || 1) + 1,
      updatedAt: nowIso(),
      updatedBy: op
    };
    writeJson('tonglu-rights-config-v1', next);
    const ledger = listJson('tonglu-rights-ledger-v1');
    ledger.unshift({
      id: uid('rlog'),
      at: nowIso(),
      type: 'config_update',
      label: `后台更新权益规则至 v${next.version}`,
      delta: 0,
      operator: op,
      note: cleanReason,
      configVersion: next.version
    });
    writeJson('tonglu-rights-ledger-v1', ledger.slice(0, 200));
    appendAudit({
      module: 'settings',
      action: `发布权益与额度配置 v${next.version}`,
      targetType: 'rights_config',
      targetId: `v${next.version}`,
      reason: cleanReason,
      beforeSummary: `问答${cur.aiChatQuota.dailyLimit}/定位${cur.aiPositionQuota.totalLimit}/券¥${cur.inviteReward.couponAmount}`,
      afterSummary: `问答${next.aiChatQuota.dailyLimit}/定位${next.aiPositionQuota.totalLimit}/券¥${next.inviteReward.couponAmount}`
    });
    return next;
  }

  function getRightsLedger() {
    return listJson('tonglu-rights-ledger-v1');
  }

  function grantRightsReward({ kind = 'position', amount = 2, reason = '' }) {
    assertPermission('config.edit', '发放活动 AI 额度奖励');
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 4) throw new Error('发放活动奖励请填写至少 4 字原因');
    const n = Math.max(1, Math.min(100, Number(amount) || 1));
    const st = readJson('tonglu-rights-state-v1', { inviteCode: 'TLADMIN1', bonusChat: 0, bonusPosition: 0, coupons: [], chatUsedToday: 0, positionUsed: 0, positionReserved: {} });
    if (kind === 'chat') st.bonusChat = (Number(st.bonusChat) || 0) + n;
    else st.bonusPosition = (Number(st.bonusPosition) || 0) + n;
    writeJson('tonglu-rights-state-v1', st);
    const op = currentRole().operatorName;
    const ledger = listJson('tonglu-rights-ledger-v1');
    const entry = { id: uid('rlog'), at: nowIso(), type: 'admin_grant', kind, label: kind === 'chat' ? '后台发放问答额度' : '后台发放深度定位额度', delta: n, operator: op, note: cleanReason };
    ledger.unshift(entry);
    writeJson('tonglu-rights-ledger-v1', ledger.slice(0, 200));
    appendAudit({ module: 'settings', action: `发放活动额度 +${n}`, targetType: 'rights', targetId: entry.id, reason: cleanReason, beforeSummary: kind, afterSummary: `+${n}` });
    return entry;
  }

  function resolveMilestoneDispute(orderId, milestoneIndex, decision, reason) {
    assertPermission('order.dispute_handle', '仲裁分阶段订单争议');
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 4) throw new Error('请填写至少 4 字裁决理由');
    const orders = listJson(SHARED_KEYS.skuOrders);
    const row = orders.find(x => x.id === orderId);
    if (!row || !Array.isArray(row.milestones)) throw new Error('未找到该分阶段订单');
    const stage = row.milestones[Number(milestoneIndex)];
    if (!stage || stage.status !== 'disputed') throw new Error('该阶段不在争议暂停状态，不可重复处理');
    if (decision === 'release') {
      stage.status = 'confirmed';
      stage.confirmedAt = nowIso();
      stage.settledAt = nowIso();
    } else if (decision === 'refund') {
      stage.status = 'refunded';
      stage.refundedAt = nowIso();
    } else {
      throw new Error('裁决类型须为 release 或 refund');
    }
    stage.resolutionNote = cleanReason;
    const stillDisputed = row.milestones.some(m => m.status === 'disputed');
    const allDone = row.milestones.every(m => m.status === 'confirmed' || m.status === 'refunded');
    if (stillDisputed) row.status = 'disputed';
    else if (allDone) row.status = row.milestones.every(m => m.status === 'refunded') ? 'refunded' : 'completed';
    else row.status = 'paid_escrow';
    row.escrowNote = `平台裁决第 ${stage.index + 1} 阶段：${cleanReason}`;
    row.updatedAt = nowIso();
    writeJson(SHARED_KEYS.skuOrders, orders);
    appendAudit({ module: 'orders', action: decision === 'release' ? '分阶段争议裁决放款' : '分阶段争议裁决退款', targetType: 'sku_order', targetId: `${orderId}#${milestoneIndex}`, reason: cleanReason, beforeSummary: 'disputed', afterSummary: stage.status });
    return row;
  }

  ensureSeeded();
  migrateLegacyOperators();

  window.TongluAdmin = {
    SHARED_KEYS,
    ADMIN_KEYS,
    ROLES,
    ROLE_MAP,
    ensureSeeded,
    getSession,
    currentRole,
    hasPermission,
    canAccessModule,
    assertPermission,
    switchRole,
    signInAdmin,
    signOutAdmin,
    appendAudit,
    getAuditLogs,
    listMentors,
    logProofView,
    verifyMentor,
    setMentorAcceptingByAdmin,
    listSafetyClues,
    inspectSafetyContext,
    decideSafetyClue,
    reviewSafetyAppeal,
    listSkusWithCompliance,
    moderateSku,
    listDemandsWithCheck,
    moderateDemand,
    listAllOrders,
    handleDispute,
    resolveMilestoneDispute,
    financeSettleSkuOrder,
    financeExecuteRefund,
    getContentStore,
    updateNoticePatch,
    addCustomGuide,
    removeCustomGuide,
    updateTrainingGuide,
    listCommunityPosts,
    moderateCommunityPost,
    getConfig,
    saveConfig,
    getRightsConfig,
    saveRightsConfig,
    getRightsLedger,
    grantRightsReward,
    publishAnnouncement,
    listAnnouncements,
    listFeedback,
    resolveFeedback,
    listPrivacyRequests,
    handlePrivacyRequest,
    listStaff,
    saveStaffMember,
    toggleStaffStatus,
    summaryStats
  };
})();
