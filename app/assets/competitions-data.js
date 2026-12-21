/* 全国大学生竞赛目录基础数据（支持专业—赛事多对多关联）
 * 参考《2023 全国普通高校大学生竞赛分析报告》84 项竞赛目录整理。
 * 各高校对竞赛认定等级、加分口径与参赛资格可能有不同规定，以所在学校及主办方官方公告为准。
 */
(function (root) {
  'use strict';

  const META = {
    catalogName: '全国大学生竞赛目录',
    catalogSource: '《2023 全国普通高校大学生竞赛分析报告》84 项竞赛目录（参考）',
    catalogVersion: '2023 版参考目录',
    updatedAt: '2026-12-20',
    disclaimer: '目录整理自《2023 全国普通高校大学生竞赛分析报告》84 项竞赛参考目录。不同高校对竞赛加分、认定等级与参赛资格可能存在差异，不代表统一认定口径，具体请以所在高校及赛事主办方最新官方通知为准。'
  };

  const CATEGORIES = [
    '创新创业类',
    '计算机类',
    '数学统计类',
    '电子信息类',
    '机械工程类',
    '经管财经类',
    '设计艺术类',
    '其他专业类'
  ];

  const ITEMS = [
    {
      id: 'comp-cumcm',
      name: '全国大学生数学建模竞赛',
      shortName: '国赛数模（CUMCM）',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['数学统计类', '计算机类', '经管财经类'],
      majors: ['数学与应用数学', '统计学', '计算机科学与技术', '金融学', '物理与力学', '自动化'],
      tracks: ['本科组 A/B/C 题', '机理建模与优化', '数据分析与预测', '论文写作与排版'],
      summary: '面向全国高校在校大学生的基础性学科竞赛，通常 3 人组队在 72 小时内完成问题抽象、模型建立、算法求解与论文撰写。',
      eligibility: '普通高校全日制在校本科生/专科生，3 人一组（可跨专业组队），具体报名由所在高校统一组织。',
      schedule: '通常每年 9 月中旬举行（具体报名与比赛时间以中国工业与应用数学学会当年通知为准）。',
      officialUrl: 'https://www.mcm.edu.cn/',
      updatedAt: '2026-12-20',
      tips: ['明确建模、编程、写作三人分工，赛前完成 2–3 套真题限时演练。', '重视灵敏度分析、误差检验与图表规范，避免只堆砌模型名词。']
    },
    {
      id: 'comp-internet-plus',
      name: '中国国际大学生创新大赛',
      shortName: '国创赛（原“互联网+”）',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['创新创业类', '计算机类', '经管财经类', '其他专业类'],
      majors: ['全专业通用', '计算机科学与技术', '工商管理', '金融学', '生物医药', '材料与化工'],
      tracks: ['高教主赛道', '青年红色筑梦之旅赛道', '产业命题赛道'],
      summary: '综合性大学生创新创业赛事，重点考察项目创新性、技术壁垒、商业模式验证、社会价值与团队执行力。',
      eligibility: '普通高校全日制在校生及毕业 5 年内毕业生均可按赛道条件组队参赛，以当年大赛官网通知为准。',
      schedule: '通常每年 4–6 月校赛报名、7–8 月省赛、10–11 月国赛（以全国大学生创业服务网当年公告为准）。',
      officialUrl: 'https://cy.ncss.cn/',
      updatedAt: '2026-12-20',
      tips: ['商业计划书与路演 PPT 需突出真实痛点、可验证数据或原型，避免空泛口号。', '注意梳理成员贡献与知识产权归属，答辩前模拟评委财务与技术追问。']
    },
    {
      id: 'comp-challenge-cup',
      name: '“挑战杯”全国大学生课外学术科技作品竞赛',
      shortName: '挑战杯（大挑）',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['创新创业类', '计算机类', '机械工程类', '其他专业类'],
      majors: ['全专业通用', '计算机科学与技术', '机械工程', '社会学', '经济学', '法学'],
      tracks: ['自然科学类学术论文', '哲学社会科学类社会调查报告', '科技发明制作'],
      summary: '强调学术创新与社会实践调研的全国性学生科技竞赛，适合依托课题组研究、大创项目或深度田野调查持续打磨。',
      eligibility: '普通高校全日制在校本科生及硕士研究生（按组别），须经校级选拔推荐。',
      schedule: '每两年一届，通常于奇数年开展校赛、省赛与终审决赛（时间以共青团中央及大赛官网通知为准）。',
      officialUrl: 'https://www.tiaozhanbei.net/',
      updatedAt: '2026-12-20',
      tips: ['提前积累实证调研数据、专利或实验验证材料，注重研究方法严谨性。', '区分个人核心贡献与团队分工，答辩重点讲清创新点与应用场景。']
    },
    {
      id: 'comp-icpc',
      name: 'ICPC 国际大学生程序设计竞赛',
      shortName: 'ICPC 程序设计',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['计算机类', '数学统计类'],
      majors: ['计算机科学与技术', '软件工程', '人工智能', '数学与应用数学'],
      tracks: ['区域赛现场赛', '算法与数据结构', '图论与动态规划', '团队协作机试'],
      summary: '面向高校学生的经典算法程序设计竞赛，3 人共用一台计算机在 5 小时内解决多道算法与工程实现题目。',
      eligibility: '符合 ICPC 竞赛规则的全日制高校在校生（须通过校队选拔与网络预选赛）。',
      schedule: '通常每年 9 月网络赛、10–12 月亚洲区域赛（具体赛站安排以 ICPC 亚洲区官方通知为准）。',
      officialUrl: 'https://icpc.global/',
      updatedAt: '2026-12-20',
      tips: ['按数据结构、图论、数学与字符串划分队友主攻方向，坚持每周限时组队训练。', '复盘重点分析罚时原因与边界条件，整理可复用模板手册。']
    },
    {
      id: 'comp-lanqiao',
      name: '蓝桥杯全国软件和信息技术专业人才大赛',
      shortName: '蓝桥杯软件/电子赛',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['计算机类', '电子信息类'],
      majors: ['计算机科学与技术', '软件工程', '电子信息工程', '人工智能', '物联网工程'],
      tracks: ['C/C++ 程序设计', 'Java 软件开发', 'Python 程序设计', '嵌入式设计与开发', '单片机设计与开发'],
      summary: '个人赛制为主的软件算法与电子硬件类专业赛事，适合低年级打基础或作为机试算法专项演练。',
      eligibility: '普通高校全日制在校研究生、本科生及高职高专学生，按组别个人报名。',
      schedule: '通常每年 10–12 月报名、次年 4 月省赛、5–6 月国赛（以蓝桥杯官网当年公告为准）。',
      officialUrl: 'https://dasai.lanqiao.cn/',
      updatedAt: '2026-12-20',
      tips: ['优先刷近五年省赛/国赛真题，熟悉填空题与编程大题的时间分配策略。', '注意暴力骗分与复杂度边界评估，提前适应评测环境。']
    },
    {
      id: 'comp-c4',
      name: '中国高校计算机大赛',
      shortName: '中国高校计算机大赛（C4）',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['计算机类', '电子信息类'],
      majors: ['计算机科学与技术', '软件工程', '数据科学与大数据技术', '网络工程', '人工智能'],
      tracks: ['团体程序设计天梯赛', '大数据挑战赛', '网络技术挑战赛', '人工智能创意赛'],
      summary: '由高校计算机类专业教指委联合主办的系列赛事，涵盖算法天梯赛、大数据建模与网络系统开发等多个独立赛道。',
      eligibility: '普通高校全日制在校学生，各子赛道组队人数与要求以对应赛项章程为准。',
      schedule: '各赛道时间略有差异，通常在每年 3–8 月间组织报名、初赛与决赛。',
      officialUrl: 'https://www.c4best.cn/',
      updatedAt: '2026-12-20',
      tips: ['根据自身强项选择算法类或工程项目类子赛道，避免同时分散精力。', '工程类赛道注重系统可运行演示、压测指标与开源代码规范。']
    },
    {
      id: 'comp-ciscn',
      name: '全国大学生信息安全竞赛',
      shortName: '信息安全国赛（CISCN）',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['计算机类', '电子信息类'],
      majors: ['网络空间安全', '信息安全', '计算机科学与技术', '通信工程'],
      tracks: ['创新实践能力赛（CTF/攻防）', '作品赛（安全系统研发）'],
      summary: '聚焦网络空间安全攻防实战与安全系统研发的全国性专业竞赛，包含渗透攻防赛与创新作品赛两大方向。',
      eligibility: '普通高校全日制在校本科生，通常每队不超过 4 人，以大赛当年章程为准。',
      schedule: '通常每年 4–5 月初赛、6–7 月分区赛及总决赛。',
      officialUrl: 'https://www.ciscn.cn/',
      updatedAt: '2026-12-20',
      tips: ['能力赛重视 Web/Pwn/Reverse/Crypto 分工协作；作品赛重点做好安全威胁模型与实测验证。']
    },
    {
      id: 'comp-cmc',
      name: '全国大学生数学竞赛',
      shortName: '大学生数学竞赛（CMC）',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['数学统计类'],
      majors: ['数学与应用数学', '统计学', '计算机科学与技术', '物理学', '经济学', '工科各专业'],
      tracks: ['数学专业类（A/B）', '非数学专业类（A/B）'],
      summary: '中国数学会主办的个人闭卷数学竞赛，重点考察微积分、线性代数及数学专业核心课程的理论功底与解题能力。',
      eligibility: '普通高校全日制在校本科二年级及以上学生，分数学类与非数学类个人参赛。',
      schedule: '通常每年 10–11 月初赛、次年 3–4 月决赛（以各赛区数学会当年通知为准）。',
      officialUrl: 'https://www.cmathc.cn/',
      updatedAt: '2026-12-20',
      tips: ['扎实梳理高数/数分、高代核心定理证明，按专题刷历年初赛与决赛真题。']
    },
    {
      id: 'comp-stat-model',
      name: '全国大学生统计建模大赛',
      shortName: '全国统计建模大赛',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['数学统计类', '经管财经类'],
      majors: ['统计学', '应用统计学', '经济统计学', '数据科学与大数据技术', '金融学'],
      tracks: ['本科生组统计建模论文', '研究生组统计建模论文'],
      summary: '围绕当年经济社会热点主题，自主选题收集真实数据并运用统计方法建模分析，注重数据可靠性与统计推断严谨性。',
      eligibility: '普通高校全日制在校本科生、研究生，每队 3 人，不得跨校组队。',
      schedule: '通常每年 2–3 月发布主题与报名、5 月提交论文、7–8 月全国答辩。',
      officialUrl: 'https://tjjmds.ai-learning.net/',
      updatedAt: '2026-12-20',
      tips: ['选题紧扣当年主题且确保数据来源公开可核验，重视模型假设检验与稳健性分析。']
    },
    {
      id: 'comp-nuedc',
      name: '全国大学生电子设计竞赛',
      shortName: '全国电赛（NUEDC）',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['电子信息类', '计算机类'],
      majors: ['电子信息工程', '通信工程', '自动化', '微电子科学与工程', '电气工程'],
      tracks: ['电源类', '信号处理与仪器仪表类', '高频无线电类', '控制与智能系统类'],
      summary: '经典硬核电子工程竞赛，3 人组队在四天三夜内完成电路设计、PCB 焊接、嵌入式编程、系统联调与设计报告。',
      eligibility: '普通高校全日制在校本专科生，3 人一队，通过校内选拔报名。',
      schedule: '每两年一届国赛（奇数年 8 月）及偶数年省赛/专题邀请赛。',
      officialUrl: 'https://nuedc.xjtu.edu.cn/',
      updatedAt: '2026-12-20',
      tips: ['赛前备齐常用模块与测试仪器熟练度，明确硬件电路、MCU/FPGA 软件与测试文档分工。']
    },
    {
      id: 'comp-smartcar',
      name: '全国大学生智能汽车竞赛',
      shortName: '全国智能车竞赛',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['电子信息类', '机械工程类', '计算机类'],
      majors: ['自动化', '电子信息工程', '车辆工程', '机械工程', '计算机科学与技术'],
      tracks: ['电磁/摄像头竞速组', '视觉/模型车组', '室外自主导航组'],
      summary: '结合机械结构、传感器融合、控制算法与嵌入式视觉的综合工程赛事，以实际赛道运行稳定性与速度检验系统能力。',
      eligibility: '普通高校全日制在校本专科生，按组别要求 2–5 人组队。',
      schedule: '通常每年 3–5 月备赛报名、7 月分赛区竞赛、8 月全国总决赛。',
      officialUrl: 'https://smartcarrace.com/',
      updatedAt: '2026-12-20',
      tips: ['建立清晰的调参日志与故障排查清单，先保证稳定完赛再逐步提速优化控制算法。']
    },
    {
      id: 'comp-iot',
      name: '全国大学生物联网设计竞赛',
      shortName: '全国物联网设计竞赛',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['电子信息类', '计算机类'],
      majors: ['物联网工程', '计算机科学与技术', '电子信息工程', '通信工程', '自动化'],
      tracks: ['端边云协同应用', '智能硬件与感知', '行业数字化方案'],
      summary: '围绕物联网感知、通信协议、云平台与终端应用展开的工程创新赛，强调软硬件协同与真实场景落地。',
      eligibility: '普通高校全日制在校本科生/研究生（以当年章程为准），每队不超过 4 人。',
      schedule: '通常每年 4–6 月报名与初赛、7–8 月分赛区及全国决赛。',
      officialUrl: 'https://iot.sjtu.edu.cn/',
      updatedAt: '2026-12-20',
      tips: ['完整呈现传感器采集、通信链路、后端可视化与低功耗/可靠性实测数据。']
    },
    {
      id: 'comp-mech-innov',
      name: '全国大学生机械创新设计大赛',
      shortName: '全国机械创新大赛',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['机械工程类'],
      majors: ['机械设计制造及其自动化', '机械工程', '车辆工程', '机电一体化', '工业工程'],
      tracks: ['主题创新机构设计', '实物样机制作与演示', '数字孪生与仿真'],
      summary: '面向机械类专业的标志性设计制作竞赛，要求针对当年主题完成机构方案创新、力学仿真与可运行实物样机制作。',
      eligibility: '普通高校全日制在校本科生（每队一般不超过 5 人），须经省级预赛选拔。',
      schedule: '每两年一届（偶数年 4–5 月省赛、7 月全国决赛）。',
      officialUrl: 'https://umic.hust.edu.cn/',
      updatedAt: '2026-12-20',
      tips: ['重视机构创新性与加工可行性平衡，尽早完成关键传动件打样与重复可靠性测试。']
    },
    {
      id: 'comp-gongxun',
      name: '中国大学生工程实践与创新能力大赛',
      shortName: '工创赛（原工训赛）',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['机械工程类', '电子信息类'],
      majors: ['机械工程', '自动化', '能源与动力工程', '工业工程', '机器人工程'],
      tracks: ['新能源车赛道', '智能+赛道', '虚拟仿真赛道'],
      summary: '强调工程制造、装配调试与现场应变能力的全国性综合工程实践赛事。',
      eligibility: '普通高校全日制在校本科生，每队 3–4 人，由高校工程训练中心或相关学院组织报名。',
      schedule: '每两年一届全国赛，具体赛项与时间以教育部工程训练教指委当年通知为准。',
      officialUrl: 'https://www.gcxl.edu.cn/',
      updatedAt: '2026-12-20',
      tips: ['关注现场拆装、加工公差控制与故障快速恢复训练，准备完整工程工艺文档。']
    },
    {
      id: 'comp-market-survey',
      name: '全国大学生市场调查与分析大赛',
      shortName: '正大杯市调大赛',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['经管财经类', '数学统计类'],
      majors: ['统计学', '市场营销', '经济学', '金融学', '工商管理', '新闻传播学'],
      tracks: ['企业命题实践', '自主选题调研', '问卷设计与抽样分析'],
      summary: '涵盖知识赛网考与团队实践调研报告两阶段，重点考察抽样设计、问卷信效度、统计建模与商业落地建议。',
      eligibility: '普通高校全日制在校专科生、本科生、研究生，通过个人知识赛后组队（3–5 人）参加实践赛。',
      schedule: '通常每年 9–11 月报名与网考、次年 3–5 月校赛/省赛/国赛。',
      officialUrl: 'https://www.china-cssc.org/',
      updatedAt: '2026-12-20',
      tips: ['确保样本抽样方法合理与一手调研过程真实可核查，将统计结论转化为可执行商业建议。']
    },
    {
      id: 'comp-3c-ecom',
      name: '全国大学生电子商务“创新、创意及创业”挑战赛',
      shortName: '三创赛',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['经管财经类', '创新创业类'],
      majors: ['电子商务', '市场营销', '工商管理', '国际经济与贸易', '数字媒体'],
      tracks: ['常规赛', '乡村振兴/跨境电商/产学用实战赛道'],
      summary: '围绕电子商务与数字商业模式创新的全国性赛事，兼顾策划书撰写、运营实践与现场路演答辩。',
      eligibility: '普通高校全日制在校生，每队 3–5 人，经校赛选拔晋级省赛与国赛。',
      schedule: '通常每年 10–12 月团队报名、次年 3–4 月校赛、5–6 月省赛、7–8 月国赛。',
      officialUrl: 'https://www.3chuang.net/',
      updatedAt: '2026-12-20',
      tips: ['实战赛道重真实运营转化数据，常规赛需清晰交代竞品对比、盈利测算与风险控制。']
    },
    {
      id: 'comp-ad-art',
      name: '全国大学生广告艺术大赛',
      shortName: '大广赛',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['设计艺术类', '经管财经类'],
      majors: ['广告学', '视觉传达设计', '新闻传播学', '数字媒体艺术', '市场营销'],
      tracks: ['平面类', '视频/微电影/动画类', '互动/文案/营销策划案类'],
      summary: '面向新闻传播、艺术设计与商科学生的企业命题创意赛事，覆盖视觉设计、短视频制作与整合营销策划。',
      eligibility: '普通高校全日制在校研究生、本科生及专科生，个人或团队按类别参赛。',
      schedule: '通常每年 3 月发布命题、5–6 月作品提交与分赛区评审、7–8 月全国评审。',
      officialUrl: 'https://www.sun-ada.net/',
      updatedAt: '2026-12-20',
      tips: ['吃透企业命题单的品牌调性与受众洞察，策划案类需兼顾创意执行与预算排期。']
    },
    {
      id: 'comp-computer-design',
      name: '中国大学生计算机设计大赛',
      shortName: '计算机设计大赛（4C）',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['计算机类', '设计艺术类'],
      majors: ['计算机科学与技术', '数字媒体技术', '软件工程', '视觉传达设计', '信息管理'],
      tracks: ['软件应用与开发', '人工智能应用', '信息可视化设计', '数媒动漫与微电影'],
      summary: '融合计算机技术应用与数字内容设计的综合性赛事，适合跨专业组队将技术与人文/设计主题结合。',
      eligibility: '普通高校全日制在校本科生，按大类 1–5 人组队，经校赛/省赛推选。',
      schedule: '通常每年 3–5 月校赛/省赛、7–8 月各分大类全国决赛。',
      officialUrl: 'https://jsjds.blcu.edu.cn/',
      updatedAt: '2026-12-20',
      tips: ['注重系统工程完整度与交互体验，同时严格遵守各赛道版权与原创声明要求。']
    },
    {
      id: 'comp-industrial-design',
      name: '全国大学生工业设计大赛',
      shortName: '全国工业设计大赛',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['设计艺术类', '机械工程类'],
      majors: ['工业设计', '产品设计', '机械工程', '艺术设计'],
      tracks: ['智能装备与生活产品', '人因工程与可持续设计', '交互与服务设计'],
      summary: '聚焦产品形态创新、人机工程、材料工艺与可持续理念的全国性工业设计权威赛事。',
      eligibility: '普通高校全日制在校研究生、本科生及高职高专学生。',
      schedule: '通常每两年一届，具体征稿与评审安排以大赛官网当年通知为准。',
      officialUrl: 'https://www.cuidc.net/',
      updatedAt: '2026-12-20',
      tips: ['用真实用户调研与原型测试支撑设计决策，版面清晰呈现结构爆炸图与使用场景。']
    },
    // 以下赛事默认样例数据中不预置教练，用于真实呈现“暂无入驻教练”状态（T03），绝不生成虚假教练。
    {
      id: 'comp-neccs',
      name: '全国大学生英语竞赛',
      shortName: '大英赛（NECCS）',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['其他专业类'],
      majors: ['英语', '翻译', '全专业通用'],
      tracks: ['A 类（研究生）', 'B 类（英语专业）', 'C 类（非英语专业本科）', 'D 类（艺体类）'],
      summary: '全国性大学生英语综合能力竞赛，考察听力、阅读、翻译、写作与智力题，适合检验英语应用水平。',
      eligibility: '普通高校全日制在校本专科生及研究生，按类别个人报名。',
      schedule: '通常每年 4 月初赛、5 月决赛（以所在高校外语学院通知为准）。',
      officialUrl: 'https://www.chinaneccs.cn/',
      updatedAt: '2026-12-20',
      tips: ['重点适应高题量时间节奏，考前限时完成 3–5 套历年真题与作文模板梳理。']
    },
    {
      id: 'comp-chem-design',
      name: '全国大学生化工设计竞赛',
      shortName: '全国化工设计竞赛',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['其他专业类'],
      majors: ['化学工程与工艺', '应用化学', '制药工程', '环境工程', '能源化学工程'],
      tracks: ['工艺流程模拟（Aspen）', '设备选型与厂区布置', '安全环保与经济核算'],
      summary: '化工类核心团队工程设计竞赛，5 人团队围绕当年命题完成从工艺路线论证、模拟计算到图纸与经济分析的完整设计。',
      eligibility: '普通高校全日制在校本科生，每队 5 人。',
      schedule: '通常每年 3 月发布题目、7 月提交作品与赛区评审、8 月全国总决赛。',
      officialUrl: 'https://iche.zju.edu.cn/',
      updatedAt: '2026-12-20',
      tips: ['尽早完成工艺路线比选与物料能量衡算，预留充足时间核对 PID 图纸与安全规范。']
    },
    {
      id: 'comp-life-science',
      name: '全国大学生生命科学竞赛',
      shortName: '生科赛（CULSC）',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['其他专业类'],
      majors: ['生物科学', '生物技术', '生物工程', '基础医学', '农学', '药学'],
      tracks: ['科学探究类', '创新创业类'],
      summary: '面向生命科学与医学农学方向大学生的专业赛事，强调长期规范实验记录、科学假设验证与综述报告撰写。',
      eligibility: '普通高校全日制在校本科生，每队不超过 5 人。',
      schedule: '科学探究类通常需持续记录半年以上实验日志，次年 7 月省赛/国赛。',
      officialUrl: 'https://www.culsc.cn/',
      updatedAt: '2026-12-20',
      tips: ['科学探究类务必按节点规范上传真实实验记录，确保原始数据完整可溯源。']
    },
    {
      id: 'comp-structure-design',
      name: '全国大学生结构设计竞赛',
      shortName: '全国结构设计竞赛',
      catalogSource: META.catalogSource,
      catalogVersion: META.catalogVersion,
      categories: ['机械工程类', '其他专业类'],
      majors: ['土木工程', '工程力学', '建筑学', '水利水电工程', '交通工程'],
      tracks: ['竹皮/轻质材料结构模型', '静动荷载加载测试', '有限元计算书'],
      summary: '土木与力学类标志性赛事，要求团队完成结构力学分析、模型精细制作并通过现场加载测试检验承重与轻量化指标。',
      eligibility: '普通高校全日制在校本科生，每队 3 人，经省级分区赛晋级全国赛。',
      schedule: '通常每年 3–4 月发布赛题、6–7 月省赛、10–11 月全国总决赛。',
      officialUrl: 'https://www.structurecontest.com/',
      updatedAt: '2026-12-20',
      tips: ['将有限元受力分析与多轮破坏性加载试验结合，控制节点粘接工艺误差。']
    }
  ];

  const ALL_MAJORS = Array.from(new Set(ITEMS.flatMap(item => item.majors))).sort((a, b) => a.localeCompare(b, 'zh'));

  function byId(id) {
    return ITEMS.find(item => item.id === id) || null;
  }

  function filter(options = {}) {
    const category = options.category || '全部';
    const major = options.major || '全部';
    const q = String(options.q || '').trim().toLowerCase();
    return ITEMS.filter(item => {
      if (category !== '全部' && !item.categories.includes(category)) return false;
      if (major !== '全部' && !item.majors.includes(major) && !item.majors.includes('全专业通用')) return false;
      if (q) {
        const hay = [item.name, item.shortName, item.summary, ...item.categories, ...item.majors, ...item.tracks].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function matchByText(text) {
    const t = String(text || '').toLowerCase();
    if (!t.trim()) return [];
    const rules = [
      ['comp-cumcm', /数学建模|数模|cumcm|mcm/],
      ['comp-internet-plus', /互联网\+|创新大赛|国创赛|大创/],
      ['comp-challenge-cup', /挑战杯|大挑|小挑/],
      ['comp-icpc', /icpc|acm|程序设计|算法竞赛/],
      ['comp-lanqiao', /蓝桥杯|嵌入式|单片机/],
      ['comp-c4', /天梯赛|高校计算机大赛|大数据挑战赛/],
      ['comp-ciscn', /信息安全|ctf|网安|ciscn/],
      ['comp-cmc', /数学竞赛|高数竞赛/],
      ['comp-stat-model', /统计建模/],
      ['comp-nuedc', /电赛|电子设计/],
      ['comp-smartcar', /智能车|智能汽车/],
      ['comp-iot', /物联网/],
      ['comp-mech-innov', /机械创新/],
      ['comp-gongxun', /工创赛|工训赛|工程实践/],
      ['comp-market-survey', /市场调查|市调|正大杯/],
      ['comp-3c-ecom', /三创赛|电子商务/],
      ['comp-ad-art', /大广赛|广告艺术/],
      ['comp-computer-design', /计算机设计大赛|4c/],
      ['comp-industrial-design', /工业设计/],
      ['comp-neccs', /英语竞赛|大英赛|neccs/],
      ['comp-chem-design', /化工设计/],
      ['comp-life-science', /生命科学|生科赛/],
      ['comp-structure-design', /结构设计/]
    ];
    const matched = [];
    for (const [id, re] of rules) {
      if (re.test(t)) {
        const item = byId(id);
        if (item) matched.push(item);
      }
    }
    if (!matched.length && /竞赛|比赛|赛事|建模/.test(t)) {
      return ITEMS.slice(0, 3);
    }
    return matched;
  }

  const api = { META, CATEGORIES, ITEMS, ALL_MAJORS, byId, filter, matchByText };
  if (typeof window !== 'undefined') window.TL_COMPETITIONS = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
