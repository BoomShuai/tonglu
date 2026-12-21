/* 当前展示站默认带样例数据（V1.2）；empty=1 保留空白流程验证。样例与原有资料分开保存。 */
(function(){
  'use strict';
  const params=new URLSearchParams(location.search);
  if(params.get('empty')==='1'||params.get('preview')==='0')return;
  if(window.TongluPreview)return;
  const prefix='tonglu-sample-v7:',local=window.localStorage,session=window.sessionStorage;
  const descriptors={local:Object.getOwnPropertyDescriptor(window,'localStorage'),session:Object.getOwnPropertyDescriptor(window,'sessionStorage')};
  function scoped(native){
    const keys=()=>Array.from({length:native.length},(_,i)=>native.key(i)).filter(k=>k?.startsWith(prefix));
    return Object.freeze({get length(){return keys().length;},key:i=>keys()[i]?.slice(prefix.length)??null,
      getItem:key=>native.getItem(prefix+String(key)),setItem:(key,value)=>native.setItem(prefix+String(key),String(value)),
      removeItem:key=>native.removeItem(prefix+String(key)),clear:()=>keys().forEach(key=>native.removeItem(key))});
  }
  try{
    Object.defineProperty(window,'localStorage',{configurable:true,get:()=>sandboxLocal});
    Object.defineProperty(window,'sessionStorage',{configurable:true,get:()=>sandboxSession});
  }catch(error){
    Object.defineProperty(window,'localStorage',descriptors.local);Object.defineProperty(window,'sessionStorage',descriptors.session);
    window.TongluPreview={enabled:false,error:true};return;
  }
  const sandboxLocal=scoped(local),sandboxSession=scoped(session);
  window.addEventListener('storage',event=>{
    if(event.storageArea!==local&&event.storageArea!==session)return;
    event.stopImmediatePropagation();
    if(event.key?.startsWith(prefix))window.dispatchEvent(new StorageEvent('storage',{key:event.key.slice(prefix.length),oldValue:event.oldValue,newValue:event.newValue}));
  },true);
  const day=(offset=0)=>{const d=new Date();d.setDate(d.getDate()+offset);return d.toLocaleDateString('sv-SE');};
  const at=(days=0,hour=10,minute=0)=>new Date(day(days)+`T${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}:00`).toISOString();
  const put=(key,value)=>sandboxLocal.setItem(key,JSON.stringify(value));
  function seed(){
    const people=[
      {
        id:'preview-mentor-lin',name:'林予安',avatarUrl:'assets/avatars/pixel-mentor-1.webp',major:'计算机科学与技术',discipline:'计算机类',focus:'项目经历表达与简历结构',
        competitiveness:'计科夏令营优营 · 简历项目问答复盘',avgReplyTime:'30 分钟内回复',
        capabilities:['简历润色','面试模拟','科研竞赛规划（保研延伸）','竞赛专项辅导'],teachingYears:'1–2 年',
        qualifications:['postgrad','competition'],showSchoolPublicly:true,
        summerCamp:'华东某高校计算机学院夏令营优秀营员',preAdmission:'计算机技术专硕预推免拟录取',
        competitionIds:['comp-cumcm','comp-lanqiao','comp-c4'],competitionTracks:'算法机试刷题、蓝桥杯软件赛与国赛数模编程',
        personalAwards:'蓝桥杯全国软件赛省级一等奖、全国大学生数学建模竞赛省级二等奖',
        studentAwardCases:'辅导 2 名计算机本科同学完成项目代码复盘与蓝桥杯赛前冲刺（已获学员授权脱敏展示）',
        projectShowcase:'开源简历结构对照模板与计算机项目问答复盘清单',
        verifications:{identity:{status:'verified',updatedAt:at(-3)},postgrad:{status:'verified',scopes:['本科学历','升学去向'],updatedAt:at(-3)},competitionAward:{status:'unverified'},mentoringCases:{status:'unverified'}},
        verification:{status:'verified',scopes:['身份核验','本科学历','升学去向'],reviewedBy:'运营核验员',reviewedAt:at(-3)}
      },
      {
        id:'preview-mentor-zhou',name:'周知夏',avatarUrl:'assets/avatars/pixel-mentor-2.webp',major:'金融学',discipline:'经管类',focus:'申请规划与面试复盘',
        competitiveness:'经管 985 夏令营入营 · 金融案例面试复盘',avgReplyTime:'1 小时内回复',
        capabilities:['面试模拟','保研规划辅导'],teachingYears:'2–3 年',
        qualifications:['postgrad'],showSchoolPublicly:true,
        summerCamp:'上海某 985 经管学院夏令营入营',preAdmission:'金融专硕预推免拟录取',
        competitionIds:[],competitionTracks:'',personalAwards:'',studentAwardCases:'',projectShowcase:'',
        verifications:{identity:{status:'verified',updatedAt:at(-5)},postgrad:{status:'verified',scopes:['本科学历','升学去向'],updatedAt:at(-5)},competitionAward:{status:'unverified'},mentoringCases:{status:'unverified'}},
        verification:{status:'verified',scopes:['身份核验','本科学历','升学去向'],reviewedBy:'运营核验员',reviewedAt:at(-5)}
      },
      {
        id:'preview-mentor-chen',name:'陈景行',avatarUrl:'assets/avatars/pixel-mentor-3.webp',major:'机械工程',discipline:'工科/机械',focus:'工程项目与科研竞赛梳理',
        competitiveness:'机创赛国二 · 智能制造项目梳理',avgReplyTime:'2 小时内回复',
        capabilities:['简历润色','科研竞赛规划（保研延伸）','竞赛专项辅导'],teachingYears:'1–2 年',
        qualifications:['postgrad','competition'],showSchoolPublicly:true,
        summerCamp:'工科高校智能制造方向夏令营入营',preAdmission:'机械工程学硕拟录取',
        competitionIds:['comp-mech-innov','comp-smartcar','comp-gongxun'],competitionTracks:'机构创新设计、实物样机打样与智能车控制调参',
        personalAwards:'全国大学生机械创新设计大赛全国二等奖、智能汽车竞赛分赛区一等奖',
        studentAwardCases:'协助 1 支本科队伍完成机构方案仿真与答辩 PPT 逻辑优化（学员授权脱敏）',
        projectShowcase:'机械传动样机结构仿真与测试记录示例',
        verifications:{identity:{status:'unverified'},postgrad:{status:'unverified'},competitionAward:{status:'unverified'},mentoringCases:{status:'unverified'}}
      },
      {
        id:'preview-mentor-xu',name:'许安然',avatarUrl:'assets/avatars/pixel-mentor-4.webp',major:'应用统计',discipline:'数理统计',focus:'建模经历与研究计划',
        competitiveness:'国赛数模国一 · 统计建模论文精修',avgReplyTime:'1 小时内回复',
        capabilities:['保研规划辅导','科研竞赛规划（保研延伸）','竞赛专项辅导'],teachingYears:'2–3 年',
        qualifications:['postgrad','competition'],showSchoolPublicly:true,
        summerCamp:'统计学院夏令营优秀营员',preAdmission:'应用统计硕士拟录取',
        competitionIds:['comp-cumcm','comp-stat-model','comp-market-survey'],competitionTracks:'数学建模优化算法、Python/MATLAB 建模与论文写作规范',
        personalAwards:'全国大学生数学建模竞赛国家一等奖、全国大学生统计建模大赛国家二等奖',
        studentAwardCases:'指导 4 支本科数学建模及市调队伍完成赛前模拟与论文精修，其中 3 队获省一及以上（已授权脱敏）',
        projectShowcase:'建模灵敏度分析代码框架与论文图表规范清单',
        verifications:{identity:{status:'verified',updatedAt:at(-4)},postgrad:{status:'verified',scopes:['本科学历'],updatedAt:at(-4)},competitionAward:{status:'verified',updatedAt:at(-4)},mentoringCases:{status:'verified',updatedAt:at(-4)}},
        verification:{status:'verified',scopes:['身份核验','本科学历','本人竞赛获奖','指导案例'],reviewedBy:'运营核验员',reviewedAt:at(-4)}
      },
      {
        id:'preview-mentor-shen',name:'沈屿川',avatarUrl:'assets/avatars/pixel-mentor-5.webp',major:'新闻传播学',discipline:'人文社科',focus:'个人陈述与跨方向申请',
        competitiveness:'人文社科跨专业申请 · PS 结构精修',avgReplyTime:'2 小时内回复',
        capabilities:['简历润色','保研规划辅导'],teachingYears:'1–2 年',
        qualifications:['postgrad'],showSchoolPublicly:true,
        summerCamp:'人文社科跨方向申请经验',preAdmission:'新闻与传播硕士拟录取',
        competitionIds:[],competitionTracks:'',personalAwards:'',studentAwardCases:'',projectShowcase:'',
        verifications:{identity:{status:'unverified'},postgrad:{status:'unverified'},competitionAward:{status:'unverified'},mentoringCases:{status:'unverified'}}
      },
      {
        id:'preview-mentor-tang',name:'唐沐晴',avatarUrl:'assets/avatars/pixel-mentor-6.webp',major:'创新创业指导',discipline:'通用学科',focus:'国创赛与挑战杯答辩打磨',
        competitiveness:'国创赛省金 · 商业计划书与路演答辩演练',avgReplyTime:'30 分钟内回复',
        capabilities:['竞赛专项辅导','商业计划书与答辩模拟'],teachingYears:'2–3 年',
        qualifications:['competition'],showSchoolPublicly:false,
        summerCamp:'',preAdmission:'',
        competitionIds:['comp-internet-plus','comp-challenge-cup','comp-ad-art','comp-3c-ecom'],
        competitionTracks:'国创赛高教主赛道商业计划书、路演 PPT 与评委追问演练',
        personalAwards:'中国国际大学生创新大赛（原互联网+）省级金奖、大广赛全国二等奖',
        studentAwardCases:'辅导 3 支跨专业团队完成挑战杯与三创赛答辩模拟与项目逻辑梳理（已获团队脱敏授权）',
        projectShowcase:'创新创业项目商业模式画布与路演复盘清单',
        verifications:{identity:{status:'verified',updatedAt:at(-2)},postgrad:{status:'unverified'},competitionAward:{status:'verified',updatedAt:at(-2)},mentoringCases:{status:'unverified'}},
        verification:{status:'verified',scopes:['身份核验','本人竞赛获奖'],reviewedBy:'运营核验员',reviewedAt:at(-2)}
      }
    ];
    const primary=people[0];
    const accounts=people.map(p=>({
      mentorId:p.id,account:p.id,authType:'profile',
      profile:{
        name:p.name,avatarUrl:p.avatarUrl||'',sample:true,school:'江城大学',major:p.major,discipline:p.discipline,
        destination:p.qualifications.includes('postgrad')?(p.major+'方向研究生'):'',
        teachingYears:p.teachingYears,competitiveness:p.competitiveness||'',avgReplyTime:p.avgReplyTime||'1 小时内回复',specialty:p.focus,services:p.focus,capabilities:p.capabilities,
        qualifications:p.qualifications,showSchoolPublicly:p.showSchoolPublicly,
        summerCamp:p.summerCamp,preAdmission:p.preAdmission,
        competitionIds:p.competitionIds,competitionTracks:p.competitionTracks,
        personalAwards:p.personalAwards,studentAwardCases:p.studentAwardCases,projectShowcase:p.projectShowcase,achievements:p.projectShowcase||p.summerCamp||'',
        verifications:p.verifications,...(p.verification?{verification:p.verification}:{}),
        bio:'围绕项目经历、申请材料和竞赛备赛提供具体建议，帮助学生建立可执行的准备计划。',
        educationProof:{name:'学历材料.txt',size:0},identityProof:{name:'身份核验件.txt',size:0},certFiles:[],registered:true
      }
    }));
    const categories=[['resume','简历润色'],['interview','面试模拟'],['guidance','保研规划辅导'],['research_ext','科研竞赛规划（保研延伸）'],['competition_coaching','竞赛专项辅导']];
    const specs=[
      [0,0,'计算机简历结构与项目贡献梳理','围绕一页简历逐段批注，梳理课程项目、个人分工与可核验成果，交付修改建议清单。',199,3,'postgrad',[],null],
      [0,1,'计算机项目问答模拟与复盘','45 分钟线上模拟，围绕简历项目追问方法、贡献与局限，附逐题复盘记录。',159,2,'postgrad',[],null],
      [1,2,'商科申请方向与材料清单梳理','结合个人背景与公开项目要求，整理目标方向对照表及准备清单，包含一次沟通。',299,2,'postgrad',[],null],
      [1,1,'金融商科面试模拟与经历表达','围绕实习、课程研究和案例分析练习表达，交付问题清单和后续练习建议。',169,4,'postgrad',[],null],
      [2,0,'机械工程项目经历表达反馈','梳理设计任务、工程约束、个人贡献和验证结果，提供简历批注与结构建议。',189,3,'postgrad',[],null],
      [2,3,'工程科研与竞赛复盘计划','基于已有项目和比赛资料梳理技术路线与复盘问题，交付四周行动计划，不代做项目。',259,2,'postgrad',[],null],
      [3,4,'数学建模赛前训练与论文结构精修','结合真题演练指导模型构建、灵敏度分析与论文图表排版，支持 3 阶段交付验收。',599,3,'competition',['comp-cumcm','comp-stat-model'],[{title:'首期赛题分析与分工',ratio:30,deliverable:'确定三人分工与模型准备清单',confirmDays:5},{title:'中期真题演练批注',ratio:40,deliverable:'完成 2 套真题代码与模型复盘',confirmDays:7},{title:'终期论文规范验收',ratio:30,deliverable:'交付论文模板与图表检查清单',confirmDays:7}]],
      [3,2,'数理统计申请准备清单','对照公开招生要求整理课程基础、英语、研究经历与材料优先级，交付可编辑清单。',249,1,'postgrad',[],null],
      [4,0,'人文社科个人陈述结构反馈','围绕真实阅读、课程和实践经历梳理申请动机，交付结构批注与修改提纲。',179,3,'postgrad',[],null],
      [4,2,'跨方向申请背景与课程梳理','核对目标项目公开要求，整理已有课程和实践的关联，标明需要自行补充的准备内容。',279,2,'postgrad',[],null],
      [5,4,'国创赛/挑战杯商业计划书与答辩模拟','分阶段梳理项目痛点、商业验证与路演 PPT，包含两轮逐页批注与模拟答辩复盘。',399,3,'competition',['comp-internet-plus','comp-challenge-cup'],[{title:'首期选题与框架诊断',ratio:40,deliverable:'输出商业模式诊断与修改提纲',confirmDays:5},{title:'终期路演答辩复盘',ratio:60,deliverable:'完成模拟答辩与评委追问清单',confirmDays:7}]],
      [0,3,'科研阅读与项目复盘安排','基于现有研究兴趣整理阅读路线、笔记模板与每周复盘安排，仅提供方法反馈。',239,2,'postgrad',[],null]
    ];
    const skus=specs.map(([p,c,title,subtitle,price,capacityLeft,businessLine,competitionIds,milestonesTemplate],i)=>({
      id:'preview-sku-'+(i+1),providerId:people[p].id,providerName:people[p].name,sample:true,
      providerType:businessLine==='competition'?'竞赛辅导教练':(people[p].competitiveness||'保研辅导规划师'),
      providerBrief:people[p].showSchoolPublicly?(people[p].major+' · '+people[p].focus):people[p].focus,
      businessLine,competitionIds,milestonesTemplate,
      title,subtitle,
      deliveryContent:i===0?'1. 简历逐段批注文档（标出项目贡献、指标量化与排版问题）\n2. 30 分钟线上语音梳理，对齐目标院校关注重点\n3. 针对性修改建议清单与下一轮迭代检查项':(i===6?'1. 赛题拆解与三人分工路线图\n2. 两套国赛真题代码与模型复盘批注\n3. 论文结构与灵敏度分析图表检查清单':''),
      purchaseNotes:i===0?'请提前准备一页 PDF/DOCX 简历初稿及课程/科研项目简介；服务仅围绕真实经历提供结构梳理与表达反馈，不编造项目，不承诺入营或录取结果。':(i===6?'支持一次性支付全款、按 3 阶段交付验收释放；仅提供方法训练与论文结构反馈，由参赛团队独立完成赛题，不承诺获奖结果。':''),
      category:categories[c][0],categoryLabel:categories[c][1],discipline:people[p].discipline,
      tags:[categories[c][1],people[p].discipline],price,capacityLeft,status:i===11?'off_shelf':'on_shelf',
      deliveryCycle:c===1?'预约后完成，次日提供复盘':'沟通后 3 日内',
      serviceMode:c===1?'线上模拟 + 复盘清单':'线上沟通 + 文档批注',
      complianceNote:'围绕真实经历提供保研申请与竞赛备赛辅导支持，不承诺竞赛奖项或院校录取结果。',
      salesCount:[6,4,5,3,2,2,4,3,2,1,5,0][i]||0,createdAt:at(-7),updatedAt:at(-i%3)
    }));
    const briefs=[
      ['简历润色','两段课程项目不知道怎样体现个人贡献，希望得到一页简历结构和项目表达的具体反馈。','open','postgrad',''],
      ['面试模拟','想练习五分钟项目介绍及方法追问，希望模拟后得到表达逻辑和薄弱点的复盘建议。','open','postgrad',''],
      ['科研竞赛规划（保研延伸）','计划参加今年全国大学生数学建模竞赛，希望梳理建模分工与赛前真题训练路线。','open','competition','comp-cumcm'],
      ['保研规划辅导','正在准备下一轮申请，想对照目标院校公开要求整理材料清单和每周行动安排。','open','postgrad',''],
      ['简历润色','需要将大创项目和课程设计整理成真实可核对的简历条目，已约定交付逐段批注和修改清单。','accepted','postgrad',''],
      ['面试模拟','准备计算机方向项目问答，希望围绕实验设计、个人分工和失败尝试进行一次模拟复盘。','accepted','postgrad',''],
      ['简历润色','已完成项目经历初稿，约定对教育背景、项目条目与个人贡献的表达进行一轮结构反馈。','completed','postgrad',''],
      ['面试模拟','希望练习英文自我介绍和课程项目说明，围绕表达清晰度与常见追问提供复盘清单。','completed','postgrad','']
    ];
    const demands=briefs.map(([category,description,status,businessLine,competitionId],i)=>({
      id:'preview-demand-'+(i+1),businessLine,competitionId,school:'江城理工大学',major:'计算机科学与技术',grade:'大三',rank:'12 / 126',discipline:'计算机类',
      targetSchool:'南京、杭州方向高校',targetMajor:'计算机技术',categories:[category],description,expectedTime:day(i<4?3:-3),
      status:'published',acceptStatus:status,acceptedBy:i<4?null:{mentorId:i===7?people[5].id:primary.id,mentorName:i===7?people[5].name:primary.name,acceptedAt:at(-4)},
      createdAt:at(i<4?-4+i:-10+i-4),updatedAt:at(i<4?0:-1,9+i,10)
    }));
    const orders=demands.slice(4).map((d,i)=>({
      id:'preview-order-'+(i+1),mentorId:d.acceptedBy.mentorId,sourceType:'demand',sourceId:d.id,businessLine:d.businessLine,title:d.description,sample:true,
      studentLabel:'小林',discipline:d.discipline,categoryLabel:d.categories.join('、'),price:[null,159,199,129][i],
      status:i<2?'in_progress':'completed',paymentStatus:i<2?'unpaid':'settled',createdAt:at(-4),updatedAt:at(-1,11+i),
      note:i<2?'服务范围与费用待双方确认；未付款。':'已完成材料反馈与复盘，服务记录已归档。'
    }));
    const conversations=[0,2,6,10].map((skuIndex,i)=>{
      const item=skus[skuIndex];
      const pairs=[
        ['我整理了大创和课程项目，想先确认简历结构。','可以先发去除联系方式的内容，我会从项目目标、个人分工和成果依据三个方面反馈。','好的，我希望周末前拿到修改建议清单。','已记下，沟通时会先一起确认交付范围。'],
        ['跨方向申请时应该先准备哪些材料？','建议先核对目标项目是否接收跨方向，再整理成绩、课程、研究与实践的证明。','明白了，我先把已有材料分类整理。'],
        ['建模比赛结束后，复盘应该保留哪些内容？','建议保留问题假设、你负责的部分、验证结果与局限性，避免只写奖项名称。','我已经有实验记录，想重点梳理个人贡献。','可以，沟通时我们按真实记录逐项核对。'],
        ['国创赛路演答辩最常被追问哪些问题？','通常集中在商业模式验证、真实数据来源与技术壁垒三块，建议先准备 1 页支撑数据表。','我先整理一版初稿发你看。']
      ];
      return {id:'preview-chat-'+(i+1),providerId:item.providerId,sample:true,studentName:'小林',skuId:item.id,skuSnapshot:item,entries:pairs[i].map((text,j)=>({who:j%2?'mentor':'me',text,at:at(i?-i:0,9+i,j*5)})),updatedAt:at(i?-i:0,9+i,25)};
    });
    const profile={sample:true,name:'小林',school:'江城理工大学',major:'计算机科学与技术',grade:'大三',goals:['保研','科研','竞赛'],confirmed:true,rank:'12 / 126',research:'图像分类课程项目：负责数据划分、基线复现和实验记录；大创项目中负责模型对比与结果分析。',contest:'数学建模校级比赛，负责数据清洗与结果可视化。',targetSchool:'南京、杭州方向高校',targetMajor:'计算机技术',direction:'机器学习与计算机视觉',degree:'专硕',cross:'否',updatedAt:at(-1)};
    profile.raw='姓名：小林\n本科院校：江城理工大学\n本科专业：计算机科学与技术\n当前年级：大三\n成绩排名：12/126\n科研经历：'+profile.research+'\n获奖经历：'+profile.contest+'\n目标：保研、科研、竞赛';

    const communityPosts=[
      {
        id:'preview-post-1',authorRole:'mentor',authorId:people[3].id,authorName:people[3].name,realAuthorName:people[3].name,anonymous:false,anonymousScopeNote:'',
        title:'国赛数学建模 72 小时复盘：选题、分工与灵敏度分析清单',
        body:'很多队伍在前 12 小时犹豫选题导致后面仓促收尾。建议赛前就固定建模、编程、写作主责人，并在第 24 小时前跑通基线结果，留出至少 16 小时做灵敏度检验、误差对比和图表排版规范检查。',
        category:'竞赛经验',tags:['数学建模','论文规范','备赛分工'],linkedSchool:'',linkedMajor:'统计学',linkedCompetitionId:'comp-cumcm',year:'2026',image:'',
        likes:['student-a','student-b'],favorites:['student-a'],comments:[{id:'cmt-seed-1',authorRole:'student',authorId:'student-local',authorName:'小林',anonymous:false,text:'请问基线模型对比一般放几组实验比较合适？',createdAt:at(-1,14,20)}],
        reports:[],status:'published',moderationNote:'',createdAt:at(-2,10,15),updatedAt:at(-1,14,20)
      },
      {
        id:'preview-post-2',authorRole:'student',authorId:'student-peer-1',authorName:'江城同学',realAuthorName:'江城同学',anonymous:false,anonymousScopeNote:'',
        title:'普通本科保研夏令营复盘：如何把课程项目写得经得起老师追问',
        body:'夏令营面试中老师最关注的不是堆叠模型名词，而是你为什么选这个方法、消融实验怎么设计、遇到异常结果如何定位。把每段项目整理成“问题—动作—可核验结果—局限性”四段非常有用。',
        category:'保研经验',tags:['夏令营','项目复盘','面试经验'],linkedSchool:'江城理工大学',linkedMajor:'计算机科学与技术',linkedCompetitionId:'',year:'2026',image:'',
        likes:['student-b'],favorites:[],comments:[],reports:[],status:'published',moderationNote:'',createdAt:at(-3,16,0),updatedAt:at(-3,16,0)
      },
      {
        id:'preview-post-3',authorRole:'student',authorId:'student-local',authorName:'匿名同学',realAuthorName:'小林',anonymous:true,anonymousScopeNote:'前台展示为“匿名同学”；平台后台保留发布主体与安全审核留痕。',
        title:'大三下同时准备预推免和科研收尾，节奏总是焦虑怎么办？',
        body:'目前成绩排名在前 10%，但英语六级刚过线、科研论文还在修改阶段，既担心夏令营入营难，又怕两边都顾不上，大家当时是怎么排优先级的？',
        category:'匿名树洞',tags:['保研心态','时间规划'],linkedSchool:'',linkedMajor:'计算机类',linkedCompetitionId:'',year:'2026',image:'',
        likes:['student-c'],favorites:[],comments:[],reports:[],status:'published',moderationNote:'',createdAt:at(-1,20,0),updatedAt:at(-1,20,0)
      }
    ];
    const orderReviews=[
      {id:'preview-rev-1',orderId:'preview-order-3',orderNo:'preview-order-3',providerId:primary.id,studentName:'小林',rating:5,content:'逐段批注非常细致，帮我把两段课程项目的个人贡献和实验验证逻辑理顺了，交付的修改清单很实用。',serviceTitle:'已完成项目经历初稿结构反馈',businessLine:'postgrad',verifiedOrder:true,createdAt:at(-1,18,0)}
    ];

    put('tonglu-mentor-accounts-v1',accounts);put('tonglu-mentor-auth-v1',{loggedIn:true,mentorId:primary.id,account:primary.id,registered:true,mode:'local_profile',loginAt:at()});put('tonglu-mentor-profile-identity-v1',primary.id);
    put('tonglu-sync-market-skus-v1',skus);put('tonglu-student-demands-v1',demands);put('tonglu-mentor-orders-v1',orders);put('tonglu-v4-local-consultations',conversations);
    put('tonglu-v3-student-bg',profile);put('tonglu-v3-plan-tasks',{bc1:true,research1:true,contest1:true});
    put('tonglu-v5-intake-draft',{student:{text:profile.raw,files:[],fields:{...profile,goals:profile.goals.join('、')},edited:[],preview:false,confirmed:true,source:'个人资料'},mentor:{files:[]}});
    put('tonglu-v4-supplement',{targets:{undergrad:profile.major,major:profile.targetMajor,schools:profile.targetSchool,degree:'专硕',direction:profile.direction,cross:'否'},research:[{id:'preview-research',title:'图像分类课程项目',role:'数据处理与基线复现',result:'完成实验记录与对比报告'}],contests:[{id:'preview-contest',title:'校级数学建模',role:'数据处理与可视化',result:'完成建模报告'}],files:[],ranks:[],myReviews:[]});
    put('tonglu-purple-gold-v1',{savedMentors:[people[0].id,people[1].id,people[3].id],savedSchools:['hit-2027-tuimian-xitong-tixing','sjtu-2027-yigong-jiaocha-boshi-jianzhang','tongji-2027-tuimian-xitong-liucheng-tishi'],customSchools:[],applications:[['南湖大学','准备中'],['海川大学','已投递'],['明州大学','审核中']].map(([school,status],i)=>({id:'preview-application-'+i,school,program:'计算机技术',date:day(-7+i),status,deadline:''}))});
    put('tonglu-mentor-workbench-v1',{[primary.id]:{accepting:true,slots:[['09:00','10:00','简历反馈沟通'],['14:00','15:00','项目问答模拟'],['19:00','20:00','材料复盘']].map(([start,end,note],i)=>({id:'preview-slot-'+i,date:day(i+1),start,end,note}))}});
    put('tonglu-mentor-peer-favorites-v1',{legacyImported:true,[primary.id]:[people[1].id,people[3].id]});
    put('tonglu-message-center-v1',{student:{chats:{'preview-chat-1':2,'preview-chat-2':3,'preview-chat-3':2},notices:{}},['mentor:'+primary.id]:{chats:{'preview-chat-1':1},notices:{}}});
    put('tonglu-community-posts-v1',communityPosts);
    put('tonglu-order-reviews-v1',orderReviews);
    put('tonglu-saved-competitions-v1',['comp-cumcm']);
    put('tonglu-mentor-metrics-v1',{[primary.id]:{profileViews:12,skuViews:8},[people[3].id]:{profileViews:19,skuViews:11}});
    sandboxLocal.setItem('preview-ready','1');
  }
  function reset(){sandboxLocal.clear();sandboxSession.clear();location.reload();}
  try{if(!sandboxLocal.getItem('preview-ready'))seed();window.TongluPreview={enabled:true,reset};}
  catch(error){sandboxLocal.clear();window.TongluPreview={enabled:false,error:true};}
})();
