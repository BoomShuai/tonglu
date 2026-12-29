/* 同路 · 紫金三身份 V3 | 独立于原壹/贰业务脚本的体验增强层
   注意：本地交互版，无真实登录、AI 调用、学生匹配或后台订单统计。
*/
(function () {
  'use strict';
  const K = 'tonglu-role-v3-mentor-draft';
  let role = null;
  let planPrefill = '';
  let mentorFilter = '全部';
  const messages = [];
  const stubMentor = {name:'',school:'',major:'',destination:'',services:'',bio:'',slots:'3',teachingYears:'',specialty:'',summerCamp:'',preAdmission:'',conditions:'',certificates:'',capabilities:[],educationProof:null,certFiles:[],registered:false};
  let mentorDraft = {...stubMentor};
  try {mentorDraft = {...stubMentor,...JSON.parse(localStorage.getItem(K)||'{}')};} catch (_) {}
  const PROFILE_KEY = 'tonglu-v3-student-bg';
  const TASK_KEY = 'tonglu-v3-plan-tasks';
  const DEFAULT_PROFILE = {raw:'',grade:'',goals:[],confirmed:false,updatedAt:''};
  let studentBG={...DEFAULT_PROFILE};
  let planTasks={};
  try { const data=JSON.parse(localStorage.getItem(PROFILE_KEY)||'{}'); if(data&&typeof data==='object')studentBG={...DEFAULT_PROFILE,...data}; } catch (_) {}
  try { const data=JSON.parse(localStorage.getItem(TASK_KEY)||'{}'); if(data&&typeof data==='object')planTasks=data; } catch (_) {}
  let planCategory = '全部';
  let chatBusy = false;
  let pendingNotice = null;
  let lastNavFrom = '';
  const savedListScroll = {school:0,providers:0};
  let messageView = '咨询';
  let activeConversation = null;
  const CHAT_KEY = 'tonglu-v4-local-consultations';
  let consults = [];
  function reloadConsults(){
    try {const v=JSON.parse(localStorage.getItem(CHAT_KEY)||'[]');if(Array.isArray(v)) consults=v.filter(x=>x&&typeof x==='object').slice(0,60);}catch(_){}
  }
  reloadConsults();
  window.addEventListener('storage',function(ev){if(!ev.key||ev.key===CHAT_KEY)reloadConsults();});
  let chatSerial = 0;
  function persistBG(){try{localStorage.setItem(PROFILE_KEY,JSON.stringify(studentBG));return true;}catch(e){toast('资料暂时无法保存，请检查设备存储空间后重试');return false;}}
  function persistPlans(){try{localStorage.setItem(TASK_KEY,JSON.stringify(planTasks));return true;}catch(e){toast('进度暂时无法保存，请检查设备存储空间后重试');return false;}}
  function detectGrade(text){const x=String(text).match(/(?:大|本科)\s*([一二三四五12345])/);if(!x)return '';return {1:'大一',2:'大二',3:'大三',4:'大四',5:'大五','一':'大一','二':'大二','三':'大三','四':'大四','五':'大五'}[x[1]]||'';}
  function detectGoals(text){const goals=[];const v=String(text);if(/保研|推免|夏令营|预推免/.test(v)||(!/考研|复试|调剂/.test(v)&&/申请院校|升学/.test(v)))goals.push('保研');if(/考研|复试|调剂/.test(v))goals.push('考研');if(/竞赛|比赛|数学建模|建模|挑战杯|大创|互联网\+|蓝桥杯/.test(v))goals.push('竞赛');if(/科研|研究|课题|论文|实验室/.test(v))goals.push('科研');if(/学习|英语|四六级|绩点|课程/.test(v))goals.push('学业');return goals;}
  function hasBackground(text){
    const t=String(text||'').trim();
    if(t.length<6)return false;
    if(detectGrade(t))return true;
    return /大学|学院|高校|本科|专科|专业|学校|绩点|排名|成绩|科研|竞赛|大创|论文|实验室|实习|项目|保研|推免|夏令营|考研|复试|GPA/i.test(t);
  }
  function profileReady(){return !!studentBG.confirmed && !!studentBG.grade && studentBG.goals.length>0 && (!!studentBG.studentProfileV22||hasBackground(studentBG.raw));}
  /* 从自由描述里回读已识别的字段，用于对话里的即时反馈。 */
  const LEAD=/^(?:我(?:是|在|读|来自)|就读于|毕业于|本科(?:就读于|院校|学校)?|目前|现在|在)\s*/;
  function bgChips(){
    const t=String(studentBG.raw||'').replace(LEAD,'');
    const chips=[];
    const school=((t.match(/[\u4e00-\u9fa5]{2,20}?(?:大学|学院)/g)||[])[0]||'').replace(LEAD,'');
    if(school)chips.push('院校 '+school);
    const major=((t.match(/(?:大学|学院)([\u4e00-\u9fa5]{2,16}?)(?:专业|系)/)||[])[1]||'').replace(LEAD,'');
    if(major)chips.push('专业 '+major+'专业');
    if(studentBG.grade)chips.push('年级 '+studentBG.grade);
    if(studentBG.goals.length)chips.push('目标 '+studentBG.goals.join(' / '));
    const rank=(t.match(/(?:排名|前)\s*[\d.]+\s*(?:%|\/\s*\d+|名)?/)||[])[0];
    if(rank)chips.push('排名 '+rank.replace(/\s+/g,''));
    return chips;
  }
  /* 对话内嵌的服务者推荐，未确认时只作方向预览，不声称是匹配结果。 */
  /* 同一处推荐只保留最新一份，避免对话里堆出重复卡片。 */
  function stripRecCards(){messages.forEach(m=>{if(m.card)delete m.card;});}
  function recCardHtml(preview){
    const pool=M.providers.map(p=>({p,w:recommendationWeight(p),free:remain(p)>0}));
    pool.sort((a,b)=>(b.free-a.free)||(b.w-a.w));
    const picks=pool.slice(0,preview?2:3).map(x=>x.p);
    if(!picks.length)return '';
    return `<div class="tl-v3-rec-inline"><small>${preview?'方向相近的服务者':'为你推荐的服务者'}</small>${picks.map(p=>`<button type="button" onclick="selectProvider('${p.id}')"><span class="tl-avatar">${H(p.name.slice(0,1))}</span><span><b>${H(p.name)}</b><small>${H(recommendationReason(p))}</small></span><i>›</i></button>`).join('')}<button type="button" class="tl-v3-rec-more" onclick="go('#/providers')">${preview?'确认档案后看更多推荐 ›':'逛同路集市 ›'}</button></div>`;
  }
  const ASK_PEOPLE=/推荐|学姐|学长|服务者|顾问|找谁|谁来帮|约谁|有没有人/;
  /* 已确认档案后，按用户这句话的意图回答，而不是永远回同一句。 */
  const ASK_ADVICE=/最该补|补什么|补哪|短板|不足|提升|怎么准备|如何准备|下一步|接下来|建议/;
  const ASK_TIME=/时间|什么时候|几月|节奏|规划|安排|来得及|timeline/i;
  const ASK_SCHOOL=/院校|学校|选校|夏令营|预推免|推免|报名|截止|招生|简章/;
  const ASK_MATERIAL=/材料|简历|文书|个人陈述|推荐信|成绩单|自我介绍/;
  const ASK_INTERVIEW=/面试|复试|口语|提问|导师/;
  function nextChips(items){
    return '<div class="tl-v3-next">'+items.map(x=>`<button type="button" onclick="${x[1]}">${H(x[0])}</button>`).join('')+'</div>';
  }
  function bgGaps(){
    const raw=String(studentBG.raw||'');const out=[];
    const selected=studentBG.studentProfileActiveV22?.goals||[];
    if(selected.includes('暂不明确'))return [['探索方向','先了解不同发展方向，再按兴趣补充个人目标']];
    if(selected.includes('考研初试准备'))out.push(['初试准备','核对考试大纲和备考科目，按周安排复习与自测']);
    if(selected.includes('考研调剂'))out.push(['调剂意向','整理可接受的院校、专业与地区，核对官方调剂通知']);
    if(selected.includes('科研提升'))out.push(['科研提升','围绕感兴趣的方向阅读文献，记录研究问题、方法和进度']);
    if(out.length&&!selected.includes('考研复试指导')&&!selected.includes('保研升学'))return out;
    if(studentBG.goals.includes('考研')&&!studentBG.goals.includes('保研')){
      const v=studentBG.studentProfileActiveV22?.v||{};
      if(!v['exam.school']||!v['exam.major'])out.push(['报考资料','先补充第一志愿院校、专业和当前考研阶段']);
      if(['初试成绩已公布','已进入复试','准备调剂','复试结束'].includes(v['exam.stage'])&&!v['exam.total'])out.push(['初试成绩','按实际满分补充总分，分科与排名如有可继续完善']);
      out.push(['复试准备','核对目标院校的官方复试形式、材料与时间']);
      out.push(['模拟练习','整理自我介绍、专业课和项目经历问答']);
      if(studentBG.goals.includes('竞赛'))out.push(['竞赛','根据赛事安排补充项目材料和准备进度']);
      return out.slice(0,3);
    }
    if(studentBG.goals.includes('竞赛')&&!studentBG.goals.includes('保研')&&!studentBG.goals.includes('考研')){
      return [['目标赛事','确定适合的赛事和赛道，以官方规则为准'],['项目准备','明确当前阶段、团队分工与作品提交要求'],['答辩与复盘','整理本人贡献，记录真实进展和待改进之处']];
    }
    if(!/(排名|前\s*\d|绩点|GPA|加权)/i.test(raw))out.push(['排名与绩点','写清排名口径（专业排名或百分比）和绩点，多数院校报名表要填这一项']);
    if(!/(科研|论文|专利|实验室|课题|项目)/.test(raw))out.push(['一段科研或项目经历','写清你负责的部分和产出，不必等到有论文']);
    if(!/(竞赛|数模|数学建模|ACM|挑战杯|大创|比赛)/.test(raw))out.push(['一项可验证的竞赛或项目','优先选与目标方向一致的，写清角色和结果']);
    if(!/(六级|CET|雅思|托福|英语)/i.test(raw))out.push(['英语成绩','六级分数是多数院校的硬门槛，先确认是否达标']);
    if(!out.length)out.push(['把已有经历写成可核对的条目','时间、角色、动作、结果各一句，后面填报名表会省很多时间']);
    return out.slice(0,3);
  }
  function adviceReply(){
    const g=bgGaps();
    const intro=`建议优先关注（${studentBG.grade} · ${studentBG.goals.join(' / ')}）：`;
    const note='具体节奏可以结合目标院校的申请要求调整。';
    const lines=g.map((x,i)=>`${g.length>1?'①②③'[i]+' ':''}${x[0]}：${x[1]}`);
    return {text:[intro,...lines,note].join('\n'),advice:{intro,items:g,note},
      card:nextChips([['根据本次分析生成需求',"tlCreateDemandFromAI('advice')"],['看我的成长规划',"go('#/me')"],['看院校资讯',"go('#/school')"]])};
  }
  const ASK_COMP=/竞赛|比赛|赛事|数学建模|数模|挑战杯|互联网\+|国创赛|蓝桥杯|ICPC|电赛|智能车|市调|大广赛|工创赛/i;
  function confirmedReply(value){
    const v=String(value||'');
    if(ASK_COMP.test(v)){
      const matches=window.TL_COMPETITIONS?.matchByText?.(v)||[];
      const top=matches[0];
      const names=matches.slice(0,3).map(c=>`《${c.name}》`).join('、');
      const chips=[];
      if(top)chips.push([`查看${top.shortName}`,"go('#/competition/"+top.id+"')"]);
      else chips.push(['查看竞赛辅导目录',"tlMarketLine('competition');go('#/providers')"]);
      chips.push(['根据本次分析生成需求',"tlCreateDemandFromAI('competition')"]);
      chips.push(['找辅导者',"go('#/providers')"]);
      return {text:top?`结合你的提问，推荐重点了解${names}。你可以在竞赛详情页查看适配专业、常见赛道与可辅导该赛事的教练；若暂未找到合适教练，也可一键生成竞赛辅导需求草稿。`:'你可以在「同路集市 → 竞赛辅导」按专业类别筛选 84 项参考目录赛事，查看赛事介绍与对应指导教练。',card:nextChips(chips)};
    }
    if(ASK_INTERVIEW.test(v))return {text:'面试准备建议先把简历里的每段经历整理成「背景—行动—结果」三句话，再准备 1 分钟自我介绍。各院校复试形式与时间可在院校资讯中查看。',
      card:nextChips([['根据本次分析生成需求',"tlCreateDemandFromAI('interview')"],['看院校资讯',"go('#/school')"],['看经验社区',"go('#/school/experience')"]])};
    if(ASK_MATERIAL.test(v))return {text:'申请材料建议按「成绩单与排名证明 → 简历 → 个人陈述 → 推荐信」的顺序准备，随时可以回到资料页更新或更换简历。',
      card:nextChips([['根据本次分析生成需求',"tlCreateDemandFromAI('material')"],['修改个人资料',"go('#/profile/basic')"],['看我的成长规划',"go('#/me')"]])};
    if(ASK_TIME.test(v))return {text:'个人准备节奏可以在「我的 · 行动时间线」里按阶段查看；各院校报名截止时间以院校资讯中的最新官方通知为准。',
      card:nextChips([['根据本次分析生成需求',"tlCreateDemandFromAI('timeline')"],['看我的成长规划',"go('#/me')"],['看院校资讯',"go('#/school')"]])};
    if(ASK_SCHOOL.test(v))return {text:'你可以在院校资讯里按院校和类型筛选招生通知，遇到合适的先收藏，再加入投递记录本跟踪进度。',
      card:nextChips([['根据本次分析生成需求',"tlCreateDemandFromAI('school')"],['打开院校资讯',"go('#/school')"],['看我的投递记录',"go('#/school')"]])};
    if(ASK_PEOPLE.test(v))return {text:'这几位是结合你的背景方向推荐的服务者，点开可查看履历、服务内容与可预约情况。',card:recCardHtml(false)};
    if(ASK_ADVICE.test(v))return adviceReply();
    if(hasBackground(studentBG.raw)&&studentBG.confirmed)return {text:'已记录补充信息。可继续询问下一步准备重点。',
      card:nextChips([['我现在最该补什么',"tlStart('我现在最该补什么？')"],['根据本次分析生成需求',"tlCreateDemandFromAI('general')"],['看我的成长规划',"go('#/me')"]])};
    return {text:'档案已更新，以下是与你方向相近的服务者，有新经历也可以随时补充。',card:recCardHtml(false)};
  }
  function inferNextQuestion(lastText){
    const chips=bgChips();
    const heard=chips.length?`已记录 ${chips.length} 项：${chips.join(' · ')}。`:'';
    if(!hasBackground(studentBG.raw)){
      if(ASK_PEOPLE.test(String(lastText||'')))return {text:'先为你展示几位方向相近的服务者，点开可查看履历与服务说明。补充学校和年级后，推荐会更贴合你的情况。',card:recCardHtml(true)};
      return {text:'可以简单说说你的学校、专业、年级或准备方向，一句就行，也可以先上传简历。'};
    }
    if(!studentBG.grade)return {text:`${heard}你目前大几？`,card:recCardHtml(true)};
    if(!studentBG.goals.length)return {text:`${heard}目前主要关注哪些方向？比如保研、考研、科研或竞赛，可以多选。`,card:recCardHtml(true)};
    if(studentBG.confirmed)return confirmedReply(lastText);
    return {text:`${heard}信息基本齐全了。你可以先看看下面几位服务者，点击「确认个人档案」后即可解锁完整行动时间线。`,card:recCardHtml(true)};
  }
  function handleStudentBG(value){
    if(/^(你好|您好|在吗|hi|hello|嗨|哈喽)[!！。~\s]*$/i.test(value))return '你好！直接说说你的学校、专业、年级和保研想法就行，比如「某大学统计大二，想准备保研和数学建模」。';
    if(/考研|出国|就业|工作|实习了/.test(value)&&!/保研|推免/.test(value+studentBG.raw)){/* 不阻断，仅记录 */}
    studentBG.raw=(studentBG.raw ? studentBG.raw+'\n' : '')+value;
    studentBG.raw=studentBG.raw.slice(-12000);
    studentBG.grade=detectGrade(value)||studentBG.grade||detectGrade(studentBG.raw);
    if(!studentBG.studentProfileV22)studentBG.goals=[...new Set([...(studentBG.goals||[]),...detectGoals(value)])];
    studentBG.updatedAt=new Date().toISOString();persistBG();
    return inferNextQuestion(value);
  }
  // 仅调整学生首页对话的展示；建议仍来自原有 bgGaps()，完整正文仍保存在消息中。
  function studentAdviceHtml(m){
    const {intro,items,note}=m.advice;
    if(items.length===1)return `<p>${H(intro)}</p><p><strong>${H(items[0][0])}</strong>：${H(items[0][1])}</p><p>${H(note)}</p>`;
    return `<p>${H(intro)}</p><ol class="tl-chat-advice-list">${items.map(x=>`<li>${H(x[0])}</li>`).join('')}</ol><details class="tl-chat-advice-details"><summary>查看详细建议</summary><ul>${items.map(x=>`<li><strong>${H(x[0])}</strong>：${H(x[1])}</li>`).join('')}</ul></details><p>${H(note)}</p>`;
  }
  function aiMessagesHtml(){
    return messages.slice(-18).map(m=>{
      const mine=m.who==='me';
      const structured=role==='student'&&!mine&&m.advice;
      const label=role==='student'?` role="group" aria-label="${mine?'你的消息':'同路回复'}"`:'';
      return `<div class="tl-v2-msg ${mine?'mine':'bot'}${structured?' tl-chat-advice':''}"${label}>${structured?studentAdviceHtml(m):H(m.text)}</div>${m.card||''}`;
    }).join('');
  }
  function profileConfirmInline(){
    if(role!=='student')return '';
    const readyDraft=hasBackground(studentBG.raw)&&!!studentBG.grade&&studentBG.goals.length>0;
    if(studentBG.confirmed)return `<div class="tl-v3-confirmed"><span>✓ 档案已确认 · ${H(studentBG.grade)} · ${H(studentBG.goals.join(' / '))}</span><button onclick="go('#/me')">到「我的」看计划 ›</button></div>`;
    if(!studentBG.raw)return '';
    return `<div class="tl-v3-check"><small>待确认的个人档案</small><p>${H(studentBG.raw)}</p><div class="tl-v3-check-tags"><span>${H(studentBG.grade||'请选择年级')}</span><span>${H(studentBG.goals.join(' / ')||'请填写申请目标')}</span></div><div class="tl-v3-check-actions"><button type="button" class="tl-v3-edit" onclick="go('#/profile/basic')">修改个人信息</button><button type="button" class="tl-v3-confirm" ${readyDraft?'':'disabled'} onclick="confirmTongluBG()">${readyDraft?'确认个人档案':'补充年级 / 目标后可确认'}</button></div></div>`;
  }

  const H = (s) => escapeTL(s);
  const goRole = (r) => {
    role=r;document.body.dataset.role=r;
    const url=new URL(location.href);url.searchParams.set('role',r);
    history.replaceState(null,'',url.pathname+url.search+url.hash);
    if(r==='student')go('#/profile');else if(r==='mentor')go('#/mentorHome');else go('#/guestHome');
  };
  const roleName = () => ({student:'学生',mentor:'服务者',guest:'游客'}[role]||'选择身份');
  const origRender = render;
  const origActionbar = actionbar;
  const origHome = pageHome;
  const origSaved = schoolSavedView;
  const origRecords = schoolRecordsView;
  const origOpenDrawer = openDrawer;
  function demoLabel(){return '<span class="tl-v2-demo">同路</span>';}

  function roleChoose(){
    return `<section class="tl-role-chooser">
      <div class="tl-role-identity"><img src="assets/tonglu-logo.svg" alt="同路 Logo" /><span>同 路</span><small>与你并肩，走向理想院校</small></div>
      <h1>选择你的身份</h1><p>请选择适合你的入口进入同路</p>
      ${[['student','学生','完善个人档案 · 保研规划与服务对接','graduation-cap'],['mentor','服务者','发布个人服务 · 查看学生需求','users']].map(([r,n,d,i])=>`<button class="tl-role-card" onclick="selectTongluRole('${r}')"><span class="tl-role-icon">${r==='student'?'✦':'◇'}</span><span><b>${n}</b><small>${d}</small></span><span class="tl-role-arrow">›</span></button>`).join('')}
    </section>`;
  }

  function publishedDemandCount(){
    try {
      const list=JSON.parse(localStorage.getItem('tonglu-student-demands-v1')||'[]');
      return Array.isArray(list)?list.filter(x=>x&&x.status==='published').length:0;
    } catch(_){ return 0; }
  }
  function homeQuickList(){
    if(role!=='student'||messages.length)return '';
    const count=publishedDemandCount();
    const ready=profileReady();
    return `<div class="tl-v3-quick-list" aria-label="快捷入口">
      <div class="tl-v3-quick-label">为你推荐</div>
      <button type="button" class="tl-v3-quick-item is-primary" onclick="openStudentDemand()">✦ 发布我的需求</button>
      <button type="button" class="tl-v3-quick-item" onclick="go('#/studentDemandList')">${count?'查看我的需求（'+count+'）':'查看我的需求'}</button>
      <button class="tl-v3-quick-item" data-u="rights">权益与邀请</button><button class="tl-v3-quick-item" data-u="help">联系客服</button>
      <button type="button" class="tl-v3-quick-item" onclick="go('${ready?'#/profile/basic':'#/profile/upload'}')">${ready?'修改个人信息 / 上传简历':'上传简历'}</button>
      <button type="button" class="tl-v3-quick-item" onclick="tlStart('帮我梳理当前年级的保研时间线与准备重点')">帮我梳理当前年级的保研时间线与准备重点</button>
    </div>`;
  }
  function introAI(){
    const isGuest=role==='guest';const isMentor=role==='mentor';
    const isStudent=role==='student';
    const ready=profileReady();
    const inStudentConversation=isStudent&&messages.length>0;
    return `<section class="tl-v3-ai"${inStudentConversation?' data-student-conversation="yes"':''}>
      <div class="tl-v3-chatlog" id="tl-v2-chat" aria-live="polite">${messages.length?aiMessagesHtml():`<div class="tl-v3-welcome"><h1 aria-label="你好，欢迎来到同路">${Array.from('你好，欢迎来到同路').map((char,i)=>`<span class="tl-welcome-char" aria-hidden="true" style="--char:${i}">${char}</span>`).join('')}</h1></div>`}</div>
      ${messages.length&&!studentBG.confirmed?profileConfirmInline():''}
      ${homeQuickList()}
      <form class="tl-v3-form" onsubmit="sendTongluChat(event)">
        <textarea id="tl-v2-chat-input" maxlength="800" rows="2" aria-label="输入你的问题" placeholder="${isGuest?'了解保研流程…':isMentor?'询问服务规划…':inStudentConversation?'输入你的问题…':''}" required></textarea>
        <div class="tl-v3-form-bar">
          <div class="tl-v3-form-tools">${isStudent?`<button type="button" class="tl-v3-tool-btn" onclick="go('${ready?'#/profile/basic':'#/profile/upload'}')">＋ ${ready?'修改资料':'上传简历'}</button><button type="button" class="tl-v3-tool-btn" onclick="openStudentDemand()">发布需求</button>`:''}</div>
          <button type="submit" class="tl-v3-send-btn" aria-label="发送"${inStudentConversation&&chatBusy?' disabled':''}>↑</button>
        </div>
      </form>
    </section>`;
  }
  function aiOnlyHome(){return `<div class="page tl-v3-home">${introAI()}</div>`;}
  function studentHome(){return aiOnlyHome();}
  function mentorHome(){return aiOnlyHome();}
  function guestHome(){return aiOnlyHome();}

    /* 三位额外的虚构供给侧样例，只用于让不同专业用户观察推荐布局。
     不是平台已招募或已核验的服务者。 */
  const EXTRA_MENTORS = [
    {id:'demo-stat',name:'许同学',verified:false,brief:'应用统计 / 数学建模方向 · 资料待核验',tags:['应用统计','数学建模','科研经历梳理','申请材料'],capacity:{u:3,l:1,h:0},check:[{k:'学历及去向',v:'本人申报 · 待核验'},{k:'辅导经验',v:'本人申报 · 待核验'}],services:[{name:'竞赛与研究经历梳理',desc:'内容和价格以实际服务方案为准',price:0}],rating:{score:'—',count:0},review:{text:'这位服务者还没有收到评价。',meta:'评价在服务完成后才可以提交'}},
    {id:'demo-ai',name:'唐同学',verified:false,brief:'计算机 / 人工智能方向 · 资料待核验',tags:['计算机','人工智能','科研经历梳理','竞赛材料'],capacity:{u:3,l:1,h:0},check:[{k:'学历及去向',v:'本人申报 · 待核验'},{k:'辅导经验',v:'本人申报 · 待核验'}],services:[{name:'AI 项目和竞赛材料整理',desc:'内容和价格以实际服务方案为准',price:0}],rating:{score:'—',count:0},review:{text:'这位服务者还没有收到评价。',meta:'评价在服务完成后才可以提交'}},
    {id:'demo-finance',name:'林同学',verified:false,brief:'金融商科 / 申请材料方向 · 资料待核验',tags:['金融','商科','材料诊断','面试辅导'],capacity:{u:3,l:1,h:0},check:[{k:'学历及去向',v:'本人申报 · 待核验'},{k:'辅导经验',v:'本人申报 · 待核验'}],services:[{name:'金融方向材料诊断',desc:'内容和价格以实际服务方案为准',price:0}],rating:{score:'—',count:0},review:{text:'这位服务者还没有收到评价。',meta:'评价在服务完成后才可以提交'}}
  ];
  M.providers.push(...EXTRA_MENTORS.filter(p=>!M.providers.some(v=>v.id===p.id)));

  const DEMAND = [
    {id:'s01',major:'金融 / 商科',needs:'院校规划、个人陈述修改',stage:'准备材料',tags:['材料诊断','院校规划'],about:'希望了解申请方向与材料结构；个人信息已作匿名化处理。'},
    {id:'s02',major:'计算机 / 人工智能',needs:'科研经历梳理、面试准备',stage:'院校调研',tags:['科研经历','面试辅导'],about:'主要关注科研经历表达与复试沟通的准备方式。'},
    {id:'s03',major:'数学 / 统计',needs:'申请材料、研究计划',stage:'建立院校清单',tags:['材料诊断','院校规划'],about:'希望梳理竞赛项目与研究经历之间的关联。'},
    {id:'s04',major:'工程 / 自动化',needs:'竞赛经历、科研规划',stage:'完善个人资料',tags:['科研经历','竞赛'],about:'需要帮助评估项目经历的呈现方式和材料完整度。'}
  ];
  function demandReasons(d) {
    const services=String(mentorDraft.services||'').toLowerCase();
    const terms=d.tags.filter(t=>services.includes(t.toLowerCase().slice(0,2)));
    return terms.length?`服务方向相关 · ${terms.join(' / ')}`:'可查看需求后判断是否适合';
  }
  function mentorDemands(){
    const list = DEMAND.filter(d=>mentorFilter==='全部'||d.tags.includes(mentorFilter));
    return `<div class="page tl-v2-page tl-mentor-publish-restored">
      <div class="tl-v2-kicker">MENTOR WORKSPACE</div><h1 class="tl-v2-headline">发布中心</h1><p class="tl-v2-sub">在这里查看学生发布的需求，了解可以提供帮助的方向。学生信息以匿名方式展示。</p>
      <div class="tl-v2-mini-profile"><span class="tl-v2-avatar">${H((mentorDraft.name||'服').slice(0,1))}</span><div><b>${H(mentorDraft.name||'完善你的服务者资料')}</b><small>${H(mentorDraft.destination||'去向院校待填写')} · ${H(mentorDraft.services||'服务方向待填写')}</small></div><button onclick="go('#/mentorProfile')">编辑 ›</button></div>
      <div class="tl-v2-filters">${['全部','院校规划','材料诊断','科研经历','面试辅导','竞赛'].map(t=>`<button class="${mentorFilter===t?'on':''}" onclick="setMentorDemandFilter('${t}')">${t}</button>`).join('')}</div>
      <div class="tl-v2-panel-title"><h3>学生需求</h3><span>${list.length} 条待接需求</span></div>
      ${list.map(d=>`<article class="tl-v2-demand"><div class="tl-v2-panel-title"><b>匿名需求 · ${H(d.major)}</b><span>${H(d.stage)}</span></div><h3>${H(d.needs)}</h3><div class="tl-v2-reason">${H(demandReasons(d))}</div><div class="tl-v2-demand-actions"><button onclick="showTongluDemand('${d.id}')">了解需求</button><button onclick="go('#/mentorProfile')">完善服务资料 ›</button></div></article>`).join('')||'<div class="tl-v2-empty">暂无符合筛选条件的待接需求。</div>'}
      <section class="tl-v2-panel"><div class="tl-v2-panel-title"><h3>服务工作台</h3><button onclick="go('#/workbench')">进入工作台 ›</button></div><div class="tl-v2-stats"><span><strong>—</strong><small>已完成服务</small></span><span><strong>—</strong><small>待处理申请</small></span><span><strong>${H(mentorDraft.slots)}</strong><small>可接单名额</small></span></div><p class="tl-v2-sub">服务记录与评价将随接单进度自动更新。</p></section>
      <div class="tl-v2-footnote">以上为匿名示例需求，仅供了解服务方向。学生实际发布的需求显示在下方，可查看详情与接单。</div>
    </div>`;
  }
  function mentorProfile(){
    return `<div class="page tl-v2-page"><div class="tl-v2-kicker">MENTOR PROFILE</div><h1 class="tl-v2-headline">完善服务者资料</h1><p class="tl-v2-sub">用于服务展示与资质审核，填写越清晰越容易获得学生咨询。</p>
      <form class="tl-v2-profile-form" onsubmit="saveTongluMentor(event)">
      ${[['name','展示姓名或称呼','例如：陈同学'],['school','本科院校','例如：天津大学'],['major','本科专业','例如：金融学'],['destination','升学去向','例如：复旦大学金融专硕'],['services','可提供的服务','例如：材料诊断、科研经历、院校规划'],['bio','奖项、科研与辅导经验','请填写真实经历，未经核验不显示认证']].map(([id,label,placeholder])=>`<label>${label}${id==='bio'?`<textarea name="${id}" maxlength="300" rows="4" placeholder="${placeholder}">${H(mentorDraft[id])}</textarea>`:`<input name="${id}" maxlength="120" placeholder="${placeholder}" value="${H(mentorDraft[id])}" />`}</label>`).join('')}
      <label>自设可接单名额<select name="slots">${['0','1','2','3','4','5'].map(v=>`<option value="${v}" ${mentorDraft.slots===v?'selected':''}>${v} 人</option>`).join('')}</select></label>
      <button class="tl-v2-main-button" type="submit">保存服务者资料</button>
      </form><div class="tl-v2-footnote">身份、学历、论文、辅导经历需后台核验；填写资料不代表已认证。</div>
      <button class="tl-v2-plain-button" onclick="go('#/workbench')">查看服务者工作台 ›</button>
    </div>`;
  }

    function guestSchools(){return `<div class="page tl-v2-page"><div class="tl-v2-kicker">CAMPUS PREVIEW</div><h1 class="tl-v2-headline">院校资讯 · 游客预览</h1><p class="tl-v2-sub">只展示少量公开信息。官方报名时间和资格要求需以学校公告为准。</p>${M.notices.slice(0,2).map(n=>`<div class="tl-v2-guest-card"><b>${H(n.title)}</b><small>${H(n.source)} · ${H(n.status)}</small><button onclick="needTongluSignIn()">查看详情与收藏 ›</button></div>`).join('')}<button class="tl-v2-main-button" onclick="needTongluSignIn()">登录查看全部院校资讯</button></div>`;}
  function guestProviders(){return `<div class="page tl-v2-page"><div class="tl-v2-kicker">MENTOR PREVIEW</div><h1 class="tl-v2-headline">服务者 · 游客预览</h1><p class="tl-v2-sub">仅可预览少量服务者，完整履历、筛选和收藏需要登录。</p>${M.providers.slice(0,2).map(p=>`<div class="tl-v2-guest-card"><b>${H(p.name)}</b><small>${H(p.brief)} · ${H(p.tags.join(' / '))}</small><button onclick="needTongluSignIn()">查看详情 ›</button></div>`).join('')}<button class="tl-v2-main-button" onclick="needTongluSignIn()">登录查看更多服务者</button></div>`;}
  function myIcon(name){
    const paths={
      message:'<path d="M4 5.5h16v11H9l-5 3v-14Z"/><path d="M8 9h8M8 13h5"/>',
      plan:'<rect x="4" y="4.5" width="16" height="16" rx="2.5"/><path d="M8 2.8v3.4M16 2.8v3.4M4 9h16M8 13h3M8 16.5h6"/>',
      school:'<path d="m2.8 9 9.2-5 9.2 5-9.2 5-9.2-5Z"/><path d="M6.5 11.2v5c3.5 2.5 7.5 2.5 11 0v-5M21.2 9v6"/>',
      heart:'<path d="M20.5 8.8c0 5-8.5 10-8.5 10s-8.5-5-8.5-10a4.5 4.5 0 0 1 8.5-2 4.5 4.5 0 0 1 8.5 2Z"/>',
      users:'<circle cx="9" cy="8" r="3.2"/><path d="M2.8 20c.5-3.4 2.7-5.3 6.2-5.3s5.7 1.9 6.2 5.3M16 5.3a3.2 3.2 0 0 1 0 5.8M17.2 14.8c2.2.6 3.5 2.3 4 5.2"/>',
      work:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4.5h8V7M3 12h18M10 12v2h4v-2"/>',
      profile:'<circle cx="12" cy="8" r="3.4"/><path d="M4.5 20c.6-3.5 3.2-5.4 7.5-5.4s6.9 1.9 7.5 5.4"/>',
      record:'<path d="M6 3.5h9l4 4V20H6a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2Z"/><path d="M14.5 3.8V8H19M8 12h8M8 16h8"/>',
      bookmark:'<path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4V4.5Z"/>',
      sparkle:'<path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>'
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[name]||paths.profile}</svg>`;
  }

  function mentorMe(){
    const name=String(mentorDraft.name||'服务者用户').trim()||'服务者用户';
    const sub=[mentorDraft.destination,mentorDraft.school,mentorDraft.major].filter(Boolean).join(' · ')||'完善个人资料，展示你的升学经历与辅导方向';
    const saved=TL.savedMentors.length;
    const filled=[mentorDraft.name,mentorDraft.school,mentorDraft.major,mentorDraft.destination,mentorDraft.services,mentorDraft.bio].filter(v=>String(v||'').trim()).length;
    const rate=Math.round(filled/6*100);
    return `<div class="page tl-v2-page tl-my-page tl-mentor-restored" data-my-role="mentor">
      <header class="tl-my-identity">
        <div class="tl-my-identity-main">
          <div class="tl-my-avatar">${H(name.slice(0,1))}</div>
          <div class="tl-my-identity-copy"><div class="tl-my-name-line"><h1>${H(name)}</h1><span class="tl-my-role-tag">服务者</span></div><p>${H(sub)}</p></div>
          <button class="tl-my-edit" onclick="go('#/mentorProfile')">编辑资料 <span>›</span></button>
        </div>
        <div class="tl-my-profile-state"><div><b>服务者资料</b><span>${rate>=100?'资料已填写':'资料完善度 '+rate+'%'}</span></div><div class="tl-my-progress"><i style="width:${rate}%"></i></div></div>
      </header>

      <section class="tl-my-shortcuts">
        <div class="tl-my-section-title"><h2>常用功能</h2><span>快捷入口</span></div>
        <div class="tl-my-shortcut-grid">
          <button onclick="go('#/messages')"><i class="tl-my-shortcut-icon">${myIcon('message')}</i><b>消息中心</b><small>${consults.length?consults.length+' 个咨询会话':'查看咨询消息'}</small></button>
          <button onclick="go('#/mentorDemands')"><i class="tl-my-shortcut-icon">${myIcon('users')}</i><b>学生需求</b><small>发现适合的学生</small></button>
          <button onclick="go('#/workbench')"><i class="tl-my-shortcut-icon">${myIcon('work')}</i><b>服务工作台</b><small>管理服务事项</small></button>
          <button onclick="S.providerView='saved';go('#/providers')"><i class="tl-my-shortcut-icon">${myIcon('heart')}</i><b>同行收藏</b><small>已收藏 ${saved} 位</small></button>
        </div>
      </section>

      <section class="tl-my-feature">
        <div class="tl-my-feature-head"><div><small>MY SERVICE PROFILE</small><h2>我的服务资料</h2></div><button onclick="go('#/mentorProfile')">编辑 ›</button></div>
        <p>${mentorDraft.services?H(mentorDraft.services):'补充你的辅导方向、个人经验与服务内容，让学生更了解你。'}</p>
        <div class="tl-my-meta">${mentorDraft.school?`<span>${H(mentorDraft.school)}</span>`:''}${mentorDraft.major?`<span>${H(mentorDraft.major)}</span>`:''}${mentorDraft.destination?`<span>去向：${H(mentorDraft.destination)}</span>`:''}</div>
        <button class="tl-my-primary" onclick="go('#/mentorProfile')">${rate>=100?'查看并编辑资料':'继续完善服务资料'} <b>›</b></button>
      </section>

      <section class="tl-my-group">
        <div class="tl-my-section-title"><h2>服务管理</h2><span>我的工作</span></div>
        <button class="tl-my-row" onclick="go('#/mentorDemands')"><span class="tl-my-row-icon">${myIcon('users')}</span><span class="tl-my-row-copy"><b>学生需求广场</b><small>浏览学生的匿名辅导需求</small></span><span class="tl-my-row-arrow">›</span></button>
        <button class="tl-my-row" onclick="go('#/workbench')"><span class="tl-my-row-icon">${myIcon('work')}</span><span class="tl-my-row-copy"><b>服务工作台</b><small>查看服务管理与工作事项</small></span><span class="tl-my-row-arrow">›</span></button>
        <button class="tl-my-row" onclick="go('#/messages')"><span class="tl-my-row-icon">${myIcon('message')}</span><span class="tl-my-row-copy"><b>咨询与消息</b><small>查看当前浏览器保存的咨询记录</small></span><span class="tl-my-row-arrow">›</span></button>
      </section>

      <section class="tl-my-group">
        <div class="tl-my-section-title"><h2>个人资料与收藏</h2><span>个人管理</span></div>
        <button class="tl-my-row" onclick="go('#/mentorProfile')"><span class="tl-my-row-icon">${myIcon('profile')}</span><span class="tl-my-row-copy"><b>编辑服务者资料</b><small>教育背景、升学去向、服务经历</small></span><span class="tl-my-row-arrow">›</span></button>
        <button class="tl-my-row" onclick="S.providerView='saved';go('#/providers')"><span class="tl-my-row-icon">${myIcon('heart')}</span><span class="tl-my-row-copy"><b>收藏的其他服务者</b><small>已收藏 ${saved} 位同行</small></span><span class="tl-my-row-arrow">›</span></button>
      </section>
      <div class="tl-my-footnote">当前为本地体验版。资料、收藏与咨询记录保存在当前浏览器；真实消息、服务订单和跨设备同步需后续接入后端。</div>
    </div>`;
  }
  function guestMe(){return `<div class="page tl-v2-page"><h1 class="tl-v2-headline">加入同路</h1><p class="tl-v2-sub">登录学生身份可管理投递与收藏；服务者身份可维护履历和服务项目。</p><button class="tl-v2-main-button" onclick="go('#/choose')">选择体验身份</button></div>`;}

  function makeSuggestedTasks(){
    const grade=studentBG.grade;
    const out=[];
    const add=(cat,title,note,id)=>out.push({id,cat,title,note});
    if(studentBG.goals.includes('保研')){
      if(grade==='大一'){add('保研','了解本校推免条件','先核实本校政策与成绩排名规则','ba1');add('保研','建立学习与科研探索清单','关注课程基础，不提前承诺推免资格','ba2');}
      if(grade==='大二'){add('保研','回顾学业与综合表现','整理成绩、英语、科研和竞赛经历','bb1');add('保研','调研目标院校与项目','关注近年的官方要求，建立初步清单','bb2');}
      if(grade==='大三'||grade==='大四'||grade==='大五'){add('保研','准备申请材料','简历、成绩排名、个人陈述及其他证明','bc1');add('保研','跟踪院校官方通知','留意夏令营、预推免、报名与面试安排','bc2');add('保研','确认推免流程节点','所有截止日期以当年官方通知为准','bc3');}
    }
    if(studentBG.goals.includes('竞赛')){
      add('竞赛',grade==='大一'?'尝试适合的入门竞赛':'确定本学期的竞赛目标','根据兴趣和年级选择，不要求每项都参加','contest1');
      add('竞赛','组队、训练与作品准备','建立每周训练或项目检查节点','contest2');
      add('竞赛','核实竞赛报名与提交时间','时间以对应赛事官网为准','contest3');
    }
    const selected=studentBG.studentProfileActiveV22?.goals;
    if(selected?.includes('暂不明确'))add('方向探索','了解不同发展方向','结合课程与项目体验记录自己的兴趣，之后随时更新目标','explore1');
    if(selected?.includes('考研初试准备'))add('考研','制定初试复习计划','核对招生目录与考试科目，分阶段安排复习和模拟训练','prep1');
    if(selected?.includes('考研调剂'))add('考研','跟进调剂信息','核对意向专业的调剂要求和开放时间，单独记录志愿','adjust1');
    if(selected?selected.includes('考研复试指导'):studentBG.goals.includes('考研')){
      add('考研','核对第一志愿与当前阶段','成绩尚未公布可先准备，复试资格以官方通知为准','exam1');
      add('考研','整理初试成绩与复试材料','按实际科目记录成绩，准备自我介绍和项目问答','exam2');
      add('考研','确认复试或调剂安排','以目标院校的正式通知为准，不承诺录取结果','exam3');
    }
    if(studentBG.goals.includes('科研')){add('科研','梳理研究兴趣与基础','关注专业方向和可投入时间','research1');add('科研','记录科研过程与成果','保留贡献说明、证据和真实经历','research2');}
    if(studentBG.goals.includes('学业')){add('学业','设定本学期课程与英语计划','按每周进度检查，不设虚假达标承诺','study1');}
    if(!out.length)add('综合','梳理当前目标','根据自己的情况确定接下来最重要的一项工作','generic1');
    return out;
  }
  function timelineView(){
    if(!profileReady())return `<section class="tl-v3-card tl-v3-empty-plan"><h3>我的行动时间线</h3><p>完善个人档案后，将为你生成对应年级的保研参考待办。</p><button class="tl-v3-softbtn" onclick="go('#/profile/basic')">完善个人档案 ›</button></section>`;
    const grade=studentBG.grade;
    const items=makeSuggestedTasks();
    const appItems=TL.applications.filter(a=>a.deadline).map(a=>({id:'application-'+a.id,cat:'院校投递',title:a.school+' · '+a.program,note:'自设报名提醒日期：'+a.deadline,deadline:a.deadline}));
    const all=[...items,...appItems];
    const cats=['全部',...new Set(all.map(t=>t.cat))];
    const filter=cats.includes(planCategory)?planCategory:'全部';
    const visible=all.filter(t=>filter==='全部'||t.cat===filter);
    const completed=all.filter(t=>(planTasks[t.id]||{}).status==='已完成').length;
    return `<section class="tl-v3-card"><div class="tl-v3-section-head"><div><small>行动计划 · ${H(grade)}</small><h3>我的行动时间线</h3></div><span class="tl-v3-gold-label">${completed}/${all.length} 已完成</span></div>
      <p class="tl-v3-desc">根据你的年级与目标生成的参考待办，具体时间以各院校最新官方通知为准。</p>
      <div class="tl-v3-filters">${cats.map(c=>`<button class="${filter===c?'on':''}" onclick="filterTongluPlan('${c}')">${c}</button>`).join('')}</div>
      <div class="tl-v3-plan-list">${visible.map(t=>{
        const state=planTasks[t.id]||{};
        const status=state.status||'未开始';const due=state.due||t.deadline||'';
        return `<div class="tl-v3-plan-item"><div class="tl-v3-plan-dot ${status==='已完成'?'done':''}"></div><div class="tl-v3-plan-main"><div class="tl-v3-plan-title"><b>${H(t.title)}</b><span>${H(t.cat)}</span></div><p>${H(t.note)}</p><div class="tl-v3-plan-edit"><select aria-label="任务状态" onchange="updateTongluPlan('${t.id}','status',this.value)">${['未开始','进行中','已完成'].map(v=>`<option ${status===v?'selected':''}>${v}</option>`).join('')}</select><label>个人截止日 <input type="date" aria-label="个人设置的截止日期" value="${H(due)}" onchange="updateTongluPlan('${t.id}','due',this.value)"></label></div></div></div>`;
      }).join('')}</div>
      <div class="tl-v3-note">支持为每项任务自定义截止日提醒。</div></section>`;
  }
  function studentMe(){
    const ready=profileReady();
    const goals=studentBG.goals||[];
    const savedSchools=TL.savedSchools.length+TL.customSchools.length;
    const savedMentors=TL.savedMentors.length;
    const displayName=String(studentBG.name||'').trim()||'同路学生';
    const metaLine=[studentBG.school,studentBG.major,studentBG.grade].filter(Boolean).join(' · ')||[studentBG.grade,...goals].filter(Boolean).join(' · ');
    const demands=(window.TongluMarket?.demands?.()||[]).filter(item=>item.status==='published'&&item.acceptStatus!=='completed').length;
    const totalOrders=(window.TongluMarket?.studentOrders?.().length||0)+(window.TongluMarket?.skuOrders?.().length||0);
    return `<div class="page tl-v2-page tl-my-page tl-student-me-clean" data-my-role="student">
      <header class="tl-my-identity">
        <div class="tl-my-identity-main">
          <div class="tl-my-avatar">${H(displayName.slice(0,1))}</div>
          <div class="tl-my-identity-copy">
            <div class="tl-my-name-line"><h1>${H(displayName)}</h1><span class="tl-my-role-tag">学生</span></div>
            <p>${ready?H(metaLine||'个人档案已完善'):'完善个人档案，获取更贴合自身需求的建议'}</p>
          </div>
          <button type="button" class="tl-my-edit" onclick="go('${ready?'#/profile/basic':'#/profile'}')">${ready?'编辑档案':'去完善'} <span>›</span></button>
        </div>
        ${ready?`${goals.length?`<div class="tl-my-tags">${goals.map(g=>`<span>${H(g)}</span>`).join('')}</div>`:''}`:`<div class="tl-my-profile-state"><div><b>个人档案</b><span>待完善</span></div><div class="tl-my-progress"><i style="width:0%"></i></div></div>`}
      </header>
      ${window.TL13?.hub()||''}
      <section class="tl-my-group">
        <div class="tl-my-section-title"><h2>我的保研</h2><span>申请与收藏</span></div>
        <button type="button" class="tl-my-row" onclick="go('#/school/records')"><span class="tl-my-row-icon">${myIcon('record')}</span><span class="tl-my-row-copy"><b>投递记录本</b><small>管理已投递院校与申请进度</small></span><span class="tl-my-row-count">${TL.applications.length}</span><span class="tl-my-row-arrow">›</span></button>
        <button type="button" class="tl-my-row" onclick="go('#/school/saved')"><span class="tl-my-row-icon">${myIcon('school')}</span><span class="tl-my-row-copy"><b>院校收藏</b><small>已收藏的招生通知与关注院校</small></span><span class="tl-my-row-count">${savedSchools}</span><span class="tl-my-row-arrow">›</span></button>
        <button type="button" class="tl-my-row" onclick="tlOpenSavedProviders()"><span class="tl-my-row-icon">${myIcon('heart')}</span><span class="tl-my-row-copy"><b>服务者收藏</b><small>查看已收藏的同路前辈与教练</small></span><span class="tl-my-row-count">${savedMentors}</span><span class="tl-my-row-arrow">›</span></button>
      </section>

      <section class="tl-my-group">
        <div class="tl-my-section-title"><h2>订单与权益</h2><span>服务进度</span></div>
        <button type="button" class="tl-my-row" onclick="go('#/studentOrders')"><span class="tl-my-row-icon">${myIcon('work')}</span><span class="tl-my-row-copy"><b>订单管理</b><small>查看已购服务商品、分阶段进度与真实评价</small></span><span class="tl-my-row-count">${totalOrders}</span><span class="tl-my-row-arrow">›</span></button>
        <button type="button" class="tl-my-row" onclick="go('#/rights')"><span class="tl-my-row-icon">${myIcon('sparkle')}</span><span class="tl-my-row-copy"><b>权益与邀请</b><small>AI 问答/定位额度、邀请码、优惠券与流水</small></span><span class="tl-my-row-arrow">›</span></button>
      </section>

      <section class="tl-my-group">
        <div class="tl-my-section-title"><h2>资料与关于</h2><span>偏好设置</span></div>
        <button type="button" class="tl-my-row" onclick="openTongluTour()"><span class="tl-my-row-icon">${myIcon('sparkle')}</span><span class="tl-my-row-copy"><b>使用指南</b><small>重新查看「带你认识同路」五步新手教程</small></span><span class="tl-my-row-arrow">›</span></button>
        <button type="button" class="tl-my-row" onclick="go('#/dataCenter')"><span class="tl-my-row-icon">${myIcon('profile')}</span><span class="tl-my-row-copy"><b>资料管理与导出</b><small>查看本设备存储范围、导出或清理记录</small></span><span class="tl-my-row-arrow">›</span></button>
        <button type="button" class="tl-my-row" onclick="go('#/about')"><span class="tl-my-row-icon">${myIcon('sparkle')}</span><span class="tl-my-row-copy"><b>关于同路</b><small>了解平台定位、服务边界与说明</small></span><span class="tl-my-row-arrow">›</span></button>
      </section>
    </div>`;
  }
  window.filterTongluPlan=function(c){planCategory=c;render();};
  window.updateTongluPlan=function(id,key,value){const item=planTasks[id]||{};item[key]=value;planTasks[id]=item;persistPlans();render();};
  window.editTongluBG=function(){studentBG.confirmed=false;persistBG();messages.length=0;go('#/profile');};
  window.confirmTongluBG=function(){
    if(!hasBackground(studentBG.raw)||!studentBG.grade||!studentBG.goals.length){toast('还差年级或目标，补充一句就行');return;}
    studentBG.confirmed=true;studentBG.updatedAt=new Date().toISOString();persistBG();stripRecCards();
    messages.push({who:'bot',text:'档案已确认。为你挑了几位方向契合的服务者，点开可查看履历；「我的」页面也已生成对应年级的行动时间线。',card:recCardHtml(false)});
    render();
  };

  /* 保留原服务者功能与收藏，去掉可能误导的百分制“匹配度”。 */
  function recommendationWeight(p){
    const t=studentBG.goals.join(' ')+' '+studentBG.raw;
    const hay=p.tags.join(' ')+p.brief+p.services.map(v=>v.name).join(' ');
    const rules=[['竞赛','竞赛'],['科研','研究'],['论文','研究'],['材料','材料'],['面试','面试'],['保研','材料']];
    let n=0;for(const [need,skill] of rules)if(t.includes(need)&&hay.includes(skill))n+=1;
    for(const [need,field] of [['统计','统计'],['数学','数学'],['数据','统计'],['AI','人工智能'],['人工智能','人工智能'],['计算机','计算机'],['金融','金融'],['经济','商科'],['机械','机械'],['工程','工程']])if(t.includes(need)&&hay.includes(field))n+=5;
    return n;
  }
  function recommendationReason(p){
    const text=studentBG.raw+' '+studentBG.goals.join(' ');
    const matched=p.tags.filter(t=>(/竞赛|建模/.test(text)&&/竞赛|建模/.test(t))||(/科研|研究|论文/.test(text)&&/科研|研究/.test(t))||(/保研|推免|材料/.test(text)&&/材料/.test(t))||(/统计|数学/.test(text)&&/统计|数学/.test(t))||(/AI|人工智能|计算机/i.test(text)&&/计算机|人工智能/.test(t))||(/金融|经济|商科/.test(text)&&/金融|商科/.test(t)));
    return matched.length?'与你提到的「'+matched.join('、')+'」方向相关':'可了解其'+p.tags.join('、')+'服务';
  }

  function providersV2(){
    let list=[...M.providers];
    if(S.providerView==='saved') list=list.filter(p=>isMentorSaved(p.id));
    if(S.providerFilter!=='全部') list=list.filter(p=>p.tags.some(t=>t.includes(S.providerFilter)));
    if(S.providerSearch) list=list.filter(p=>(p.name+p.brief+p.tags.join(' ')).includes(S.providerSearch));
    const isStudent=role==='student';
    const showRecommendations=isStudent&&profileReady()&&S.providerView==='all'&&!S.providerSearch&&S.providerFilter==='全部';
    const recommendations=showRecommendations?[...M.providers].sort((a,b)=>recommendationWeight(b)-recommendationWeight(a)).slice(0,Math.min(3,M.providers.length)):[];
    const recommendationsHtml=recommendations.length?`<section class="tl-v3-card tl-v3-recommend"><div class="tl-v3-section-head"><div><small>PERSONAL PICKS · 本地规则</small><h3>优先为你推荐</h3></div><span class="tl-v3-gold-label">${recommendations.length} 位</span></div><p class="tl-v3-desc">根据你确认的诉求与服务方向关键词初步排列，不代表真实匹配分数、身份核验或服务效果。</p>${recommendations.map(p=>`<div class="tl-v3-rec-row"><div class="tl-avatar">${H(p.name.slice(0,1))}</div><div><b>${H(p.name)}</b><small>${H(recommendationReason(p))}</small></div><button onclick="selectProvider('${p.id}')">详情 ›</button></div>`).join('')}</section>`:'';
    return `<div class="page tl-v2-page"><div class="tl-v2-kicker">MENTOR COMMUNITY</div><h1 class="tl-v2-headline">${role==='mentor'?'看看其他同行的服务方向':'全部服务者'}</h1>
      <p class="tl-v2-sub">按专业方向、服务内容和可核验资料选择。不展示匹配分数或录取概率。</p>
      ${isStudent&&!profileReady()?`<div class="tl-v3-unmatched">还没有确认个人资料。下面是按你已说的年级和目标做的粗排，补齐并确认后顺序会更贴合；任何时候都不显示个人匹配度或录取概率。<button onclick="go('#/home')">去首页补充 ›</button></div>`:''}
      ${recommendationsHtml}
      <div class="tl-switch"><button class="${S.providerView==='all'?'on':''}" onclick="setProviderView('all')">全部服务者</button><button class="${S.providerView==='saved'?'on':''}" onclick="setProviderView('saved')">♡ 已收藏 (${TL.savedMentors.length})</button></div>
      <form class="tl-search" onsubmit="searchMentors(event)"><input id="tl-provider-search" aria-label="搜索服务者" placeholder="搜索专业、服务或姓名" value="${H(S.providerSearch)}" /><button type="submit">搜索</button></form>
      <div class="tl-chips">${['全部','材料诊断','研究经历','竞赛'].map(t=>`<button class="${S.providerFilter===t?'on':''}" onclick="setProviderFilter('${t}')">${t}</button>`).join('')}</div>
      <div class="tl-v2-panel-title"><h3>服务者资料</h3><span>${list.length} 位</span></div>
      ${list.length?list.map(p=>`<article class="tl-mentor-card"><div class="tl-mentor-header"><span class="tl-avatar">${H(p.name.slice(0,1))}</span><div class="grow"><b>${H(p.name)}</b><div class="tiny dim mt6">${H(p.brief)}</div></div><button aria-label="${isMentorSaved(p.id)?'取消收藏':'收藏服务者'}" class="tl-heart ${isMentorSaved(p.id)?'on':''}" onclick="toggleMentorFavorite('${p.id}')">${isMentorSaved(p.id)?'♥':'♡'}</button></div>
      <div class="tl-v2-reason">${H(showRecommendations?recommendationReason(p):'擅长：'+p.tags.join('、'))} · 资料待核验</div><div class="tl-tags">${p.tags.map(t=>`<span>${H(t)}</span>`).join('')}</div><div class="tl-mentor-bottom"><span>资料状态：个人申报 · 待核验</span><button onclick="selectProvider('${p.id}')">查看履历 ›</button></div></article>`).join(''):`<div class="tl-v2-empty">暂无符合条件的收藏或服务者。<button onclick="S.providerView='all';S.providerFilter='全部';S.providerSearch='';render()">重置筛选</button></div>`}
      <div class="tl-v2-footnote">排序暂为示例资料展示顺序，不作录取预测或服务效果保证。</div></div>`;
  }
  function addPlanBtn(id,label,isNotice){return `<button class="tl-v2-secondary" onclick="planTongluSchool('${id}',${isNotice?'true':'false'})">加入投递计划</button>`;}
  function savedSchoolsV2(){
    return `<div class="tl-section-kicker">MY CAMPUS COLLECTION</div><h2 class="tl-page-title">我的院校收藏</h2><p class="tl-desc">收藏院校后可以一键加入投递记录本，无需再次输入院校名称。</p>
      <form class="tl-school-form" onsubmit="addCustomSchool(event)"><input id="tl-school-name" maxlength="60" placeholder="输入要关注的院校名称" required /><button>＋ 收藏</button></form>
      ${TL.customSchools.map(s=>`<div class="tl-saved-row tl-v2-saved"><div class="grow"><b>${H(s.name)}</b><small>自选关注院校</small></div>${addPlanBtn(s.id,'',false)}<button class="tl-heart on" aria-label="取消收藏" onclick="removeCustomSchool('${s.id}')">♥</button></div>`).join('')}
      ${M.notices.filter(n=>isSchoolSaved(n.id)).map(n=>`<div class="tl-saved-row tl-v2-saved"><div class="grow"><b>${H(n.title)}</b><small>${H(n.source)} · ${H(n.status)}</small></div>${addPlanBtn(n.id,'',true)}<button class="tl-heart on" aria-label="取消收藏" onclick="toggleSchoolFavorite('${n.id}')">♥</button></div>`).join('')}
      ${!TL.customSchools.length&&!TL.savedSchools.length?'<div class="tl-v2-empty">还没有收藏的院校。可以先浏览资讯或添加院校。</div>':''}
    `;
  }
  function recordsV2(){
    let html=origRecords();
    if(planPrefill){html=html.replace('name="school" maxlength="80"',`name="school" value="${H(planPrefill)}" maxlength="80"`);}
    html=html.replace('name="date" type="date"', 'name="date" type="date"').replace('<button class="tl-submit" type="submit">', '<label class="tl-v3-deadline-label">报名截止日期（选填）<input name="deadline" type="date"></label><button class="tl-submit" type="submit">');
    return html;
  }
  function noticeDetailV2(){const n=M.notices.find(x=>x.id===S.currentNoticeId);if(!n)return pageNoticeDetail();return pageNoticeDetail()+`<div class="tl-v2-detail-action"><button class="tl-v2-secondary" onclick="planTongluSchool('${n.id}',true)">加入投递计划</button></div>`;}

  // Register new pages without touching the original workflow functions.
  PAGES.choose=roleChoose;
  PAGES.mentorHome=mentorHome;
  PAGES.mentorDemands=mentorDemands;
  PAGES.mentorProfile=mentorProfile;
  PAGES.mentorMe=mentorMe;
  PAGES.guestHome=guestHome;
  PAGES.guestSchools=guestSchools;
  PAGES.guestProviders=guestProviders;
  PAGES.guestMe=guestMe;
  PAGES.profile=function(){return `<div class="page tl-v2-page"><div class="tl-v3-card"><h3>个人资料建档已改为对话方式</h3><p>无需填写多项表单。直接在首页自由描述你的学校、专业、年级和诉求，由对话助手逐步追问。</p><button class="tl-v3-softbtn" onclick="go('#/home')">去首页对话建档 ›</button></div></div>`;};
  PAGES.diagnosis=function(){if(!profileReady())return `<div class="page tl-v2-page"><div class="tl-v3-card"><h3>请先完善个人档案</h3><p>补充院校、年级与目标方向后即可查看个人定位建议。</p><button class="tl-v3-softbtn" onclick="go('#/profile/basic')">去完善档案 ›</button></div></div>`;return `<div class="page tl-v2-page"><div class="tl-v3-card"><div class="tl-v3-section-head"><div><small>PERSONAL INSIGHTS</small><h3>你的背景与行动建议</h3></div></div><p class="tl-v3-bgtext">${H(studentBG.raw)}</p><p class="tl-v3-desc">可以到同路集市浏览对应方向的服务者，或在「我的」中查看个人行动时间线。</p><button class="tl-v3-softbtn" onclick="go('#/providers')">逛同路集市 ›</button></div></div>`;};
  PAGES.home=studentHome;
  PAGES.me=studentMe;
  PAGES.providers=providersV2;
  PAGES.noticeDetail=noticeDetailV2;
  PAGES.messages=function(){return messagesCenter();};
  PAGES.conversation=function(){return conversationCenter();};
  NAV.choose={hidden:true};
  NAV.mentorHome={brand:true};NAV.mentorDemands={title:'学生需求广场'}; NAV.mentorProfile={title:'服务者资料'};NAV.mentorMe={title:'我的服务空间'};
  NAV.guestHome={brand:true};NAV.guestSchools={title:'院校资讯 · 预览'};NAV.guestProviders={title:'同路集市 · 预览'};NAV.guestMe={title:'加入同路'};
  NAV.messages={title:'消息中心'};NAV.conversation={title:'咨询草稿'};
  schoolSavedView=savedSchoolsV2;
  schoolRecordsView=recordsV2;
  actionbar=function(name){
    if(name==='choose'||role==='guest'||name==='home'||name==='mentorHome'||name==='guestHome'||name==='me')return '';
    if(role==='mentor'){
      if(name==='mentorDemands')return `<button class="btn line" onclick="go('#/providers')">浏览其他服务者</button><button class="btn primary wide" onclick="go('#/mentorProfile')">完善我的服务</button>`;
      if(name==='mentorProfile')return '';
      if(name==='mentorMe')return '';
      if(name==='providers')return `<button class="btn line" onclick="setProviderView('saved')">我的收藏</button><button class="btn primary wide" onclick="go('#/mentorHome')">返回需求广场</button>`;
      if(name==='provider')return `<button class="btn line" onclick="toggleMentorFavorite('${provider().id}')">${isMentorSaved(provider().id)?'♥ 已收藏':'♡ 收藏同行'}</button><button class="btn primary wide" onclick="go('#/mentorMe')">回我的服务空间</button>`;
    }
    if(name==='providers')return `<button class="btn line" onclick="setProviderView('saved')">我的收藏</button><button class="btn primary wide" onclick="go('#/home')">返回首页</button>`;
    if(name==='diagnosis')return `<button class="btn line" onclick="go('#/home')">返回首页</button><button class="btn primary wide" onclick="go('#/providers')">逛同路集市 ›</button>`;
    if(name==='messages'||name==='conversation')return '';
    if(name==='provider'){
      const p=provider();const full=remain(p)===0;
      return `<button class="btn line" onclick="toggleMentorFavorite('${p.id}')">${isMentorSaved(p.id)?'♥ 已收藏':'♡ 收藏'}</button><button class="btn primary wide" onclick="${full?"go('#/providers');showTongluNext('该服务者当前已满额，可查看其他服务者','查看全部服务者','providers')":"startTongluConsult('"+p.id+"')"}">${full?'查看其他服务者':'咨询该服务者 ›'}</button>`;
    }
    if(name==='noticeDetail')return `<button class="btn line" onclick="toggleSchoolFavorite(S.currentNoticeId)">${isSchoolSaved(S.currentNoticeId)?'♥ 已收藏':'♡ 收藏院校'}</button><button class="btn primary wide" onclick="planTongluSchool(S.currentNoticeId,true)">加入投递计划 ›</button>`;
    if(name==='presale')return `<button class="btn line" onclick="go('#/messages')">消息中心</button><button class="btn primary wide" onclick="go('#/proposal')">查看方案 ›</button>`;
    if(name==='delivery'&&role==='student')return `<button class="btn line" onclick="go('#/messages')">消息 / 服务记录</button><button class="btn primary wide" onclick="go('#/me')">回到我的 ›</button>`;
    return origActionbar(name);
  };
  /* V4 可用性增强：可操作的收藏反馈、统一消息草稿、稳定返回与流程联动。 */
  let nextTimer=0;
  function showNext(text,label,callback){
    const screen=document.querySelector('.screen');if(!screen)return;
    let bar=document.getElementById('tl-v4-next');
    if(!bar){bar=document.createElement('div');bar.id='tl-v4-next';bar.className='tl-v4-next';bar.setAttribute('role','status');screen.appendChild(bar);}
    bar.replaceChildren();
    const msg=document.createElement('span');msg.textContent=text;bar.appendChild(msg);
    if(label&&callback){const b=document.createElement('button');b.type='button';b.textContent=label+' ›';b.addEventListener('click',()=>{bar.classList.remove('show');callback();});bar.appendChild(b);}
    bar.classList.add('show');clearTimeout(nextTimer);nextTimer=setTimeout(()=>bar.classList.remove('show'),6500);
  }
  window.showTongluNext=function(message,label,path){showNext(message,label,()=>go('#/'+path));};
  const baseMentorFav=toggleMentorFavorite;
  toggleMentorFavorite=function(id){const was=isMentorSaved(id);baseMentorFav(id);showNext(was?'已取消服务者收藏':'已收藏服务者',was?'查看全部':'查看收藏',()=>{if(!was&&typeof window.tlOpenSavedProviders==='function'){window.tlOpenSavedProviders();return;}S.providerView=was?'all':'saved';S.providerFilter='全部';S.providerSearch='';go('#/providers');});};
  const baseSchoolFav=toggleSchoolFavorite;
  toggleSchoolFavorite=function(id){const was=isSchoolSaved(id);baseSchoolFav(id);showNext(was?'已取消院校收藏':'已收藏院校通知',was?'浏览院校':'查看收藏',()=>{S.schoolView=was?'notices':'saved';go('#/school');});};
  const baseAddCustom=addCustomSchool;
  addCustomSchool=function(event){const before=TL.customSchools.length;baseAddCustom(event);if(TL.customSchools.length>before)showNext('已添加院校收藏','加入投递计划',()=>{S.schoolView='saved';go('#/school');});};
  function saveConsults(){try{localStorage.setItem(CHAT_KEY,JSON.stringify(consults.slice(0,60)));return true;}catch(e){toast('浏览器存储不可用，草稿无法保存');return false;}}
  function currentConsult(){return consults.find(c=>c.id===activeConversation);}
  function providerForChat(c){return M.providers.find(p=>p.id===c?.providerId);}
  function messagesCenter(){
    const cats=['咨询','订单','系统'];
    let inner='';
    if(role==='mentor')inner=`<div class="tl-v4-empty">服务者消息尚未接入真实后台，当前没有可处理的用户咨询。<button onclick="go('#/mentorMe')">返回服务者空间 ›</button></div>`;
    else if(messageView==='咨询')inner=consults.length?consults.map(c=>{
      const p=providerForChat(c);return `<button class="tl-v4-thread" onclick="openTongluConversation('${H(c.id)}')"><span class="tl-v4-thread-icon">${H((p?.name||'服').slice(0,1))}</span><span><b>${H(p?.name||'服务者')}</b><small>${c.entries?.length?'已保存 '+c.entries.length+' 条本地咨询草稿':'待撰写咨询内容'} · 未发送给真实服务者</small></span><span>›</span></button>`;
    }).join(''):`<div class="tl-v4-empty">还没有咨询记录。可以从服务者详情点击「咨询该服务者」。<button onclick="go('#/providers')">去找服务者 ›</button></div>`;
    else if(messageView==='订单')inner=`<div class="tl-v4-empty">当前没有订单消息。服务方案与交付页面可以走通流程。<button onclick="go('#/presale')">查看售前流程 ›</button></div>`;
    else inner=`<div class="tl-v4-empty">暂无系统消息。报名节点请以院校官方通知及个人设置的截止日为准。<button onclick="go('#/me')">查看我的行动时间线 ›</button></div>`;
    return `<div class="page tl-v2-page tl-v4-message-page"><div class="tl-v2-kicker">MESSAGE CENTER</div><h1 class="tl-v2-headline">消息中心</h1><p class="tl-v2-sub">咨询、订单与系统通知都在这里。当前消息只保存在本机，不会发送给外部。</p><div class="tl-v4-message-tabs">${cats.map(cat=>`<button class="${messageView===cat?'on':''}" onclick="setTongluMessageView('${cat}')">${cat}</button>`).join('')}</div>${inner}</div>`;
  }
  function conversationCenter(){
    const c=currentConsult();if(!c)return `<div class="page tl-v2-page"><div class="tl-v4-empty">没有找到这段咨询草稿。<button onclick="go('#/messages')">返回消息中心 ›</button></div></div>`;
    const p=providerForChat(c);
    return `<div class="page tl-v2-page tl-v4-message-page"><div class="tl-v2-kicker">LOCAL DRAFT</div><h1 class="tl-v2-headline">${H(p?.name||'服务者')} · 咨询草稿</h1><p class="tl-v2-sub">咨询内容仅保存在当前浏览器，尚未发给服务者。正式消息系统上线后才能实际沟通。</p><div class="tl-v4-chat-drafts">${(c.entries||[]).length?c.entries.map(e=>`<div class="tl-v4-draft"><small>我 · 本地保存</small><p>${H(e.text)}</p></div>`).join(''):'<div class="tl-v4-empty">描述你想获得哪些辅导帮助，例如材料诊断、研究方向建议或面试训练。</div>'}</div><form class="tl-v4-compose" onsubmit="saveTongluDraft(event)"><textarea name="draft" aria-label="咨询草稿" rows="3" maxlength="500" placeholder="写下想咨询的问题…" required></textarea><button type="submit">保存到消息中心</button></form><button class="tl-v3-softbtn" onclick="go('#/messages')">返回全部消息 ›</button></div>`;
  }
  window.setTongluMessageView=function(v){messageView=v;render();};
  window.openTongluConversation=function(id){activeConversation=id;go('#/conversation');};
  window.startTongluConsult=function(providerId){
    if(role!=='student'){toast('学生身份才能建立咨询草稿');return;}
    const p=M.providers.find(x=>x.id===providerId);if(!p){toast('没有找到服务者');return;}
    if(remain(p)===0){showNext('该服务者当前已满额，请查看其他服务者','浏览服务者',()=>go('#/providers'));return;}
    let c=consults.find(x=>x.providerId===providerId);
    if(!c){c={id:'chat-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),providerId,entries:[],updatedAt:new Date().toISOString()};consults.unshift(c);saveConsults();}
    activeConversation=c.id;go('#/conversation');
  };
  window.saveTongluDraft=function(e){e.preventDefault();const c=currentConsult();if(!c)return;const form=e.target;const v=String(form.elements.draft.value||'').trim().slice(0,500);if(!v){toast('请先输入咨询内容');return;}c.entries=(c.entries||[]).slice(-29);c.entries.push({text:v,at:new Date().toISOString()});c.updatedAt=new Date().toISOString();if(saveConsults()){render();showNext('咨询草稿已保存到消息中心（未发送）','查看消息',()=>go('#/messages'));}};
  const oldSaveApp=saveApplication;
  saveApplication=function(e){
    e.preventDefault();const f=e.target;const school=String(f.elements.school.value||'').trim(),program=String(f.elements.program.value||'').trim();
    if(!school||!program){toast('请填写院校与专业');return;}
    if(school.length>80||program.length>80){toast('名称请控制在 80 字以内');return;}
    const duplicate=TL.applications.some(a=>a.school===school&&a.program===program&&a.status!=='未通过');
    if(duplicate){showNext('这所院校和专业已有进行中的记录，可直接更新状态','查看记录',()=>{S.schoolView='records';go('#/school');});return;}
    const oldLength=TL.applications.length;oldSaveApp(e);
    if(TL.applications.length>oldLength){showNext('已保存投递记录，时间线可关联你填写的截止日','查看计划',()=>go('#/me'));}
  };

  const allowedGuest=new Set(['choose','guestHome','guestSchools','guestProviders','guestMe','experience','dataCenter']);
  const allowedMentor=new Set(['rights','choose','mentorAuth','mentorQualifications','mentorMarket','mentorSku','mentorPeers','mentorOrders','mentorHome','mentorDemands','mentorProfile','mentorMe','school','providers','provider','sku','competition','communityCompose','communityPost','orderDetail','noticeDetail','workbench','admin','messages','messageNotice','conversation','experience','dataCenter']);
  const studentForbidden=new Set(['mentorAuth','mentorQualifications','mentorMarket','mentorSku','mentorPeers','mentorOrders','mentorHome','mentorDemands','mentorProfile','mentorMe','guestHome','guestSchools','guestProviders','guestMe']);
  const mentorTabs=[['首页','mentorHome',ICON.home],['院校资讯','school',ICON.school],['同路集市','providers',ICON.users],['我的','mentorMe',ICON.me]];
  const guestTabs=[['首页','guestHome',ICON.home],['院校资讯','guestSchools',ICON.school],['同路集市','guestProviders',ICON.users],['登录','guestMe',ICON.me]];
  const studentTabs=[['首页','home',ICON.home],['院校资讯','school',ICON.school],['同路集市','providers',ICON.users],['消息','messages',ICON.messages],['我的','me',ICON.me]];
  const tabKeys=new Set(['mentorHome','mentorMe','guestHome','guestSchools','guestProviders','guestMe']);
  function renderV3(){
    if(role&&!['student','mentor'].includes(role))role=null;
    let key=(location.hash.replace(/^#\/?/,'')||'choose').split('/')[0];
    if((/^guest/.test(key))||(!role&&key!=='choose')||(role==='guest'&&!allowedGuest.has(key))||(role==='mentor'&&!allowedMentor.has(key))||(role==='student'&&studentForbidden.has(key))){history.replaceState(null,'',location.pathname+location.search+'#/choose');key='choose';}
    if(role==='student'){
      // 已淘汰的固定人选、模拟订单与管理页面不能进入公开用户流程。
      const legacy={presale:'messages',proposal:'messages',checkout:'messages',delivery:'messages',quota:'about',admin:'me',workbench:'me'};
      if(key==='provider'){
        const item=window.TongluMarket?.skus().find(x=>!x.example&&x.providerId===S.activeProvider&&x.status==='on_shelf');
        history.replaceState(null,'',location.pathname+location.search+(item?'#/sku/'+item.id:'#/providers'));key=item?'sku':'providers';
      }else if(legacy[key]){key=legacy[key];history.replaceState(null,'',location.pathname+location.search+'#/'+key);}
    }
    if(role==='mentor'){
      const aliases={mentorHome:'messages',providers:'mentorMarket',provider:'mentorPeers',admin:'mentorPeers',dataCenter:'mentorPeers'};
      if(aliases[key]){key=aliases[key];history.replaceState(null,'',location.pathname+location.search+'#/'+key);}
    }
    if(role==='mentor'&&key!=='choose'&&window.TongluMarket){
      let auth=null,registered=false;
      try{auth=window.TongluMarket.auth();registered=!!window.TongluMarket.profile().registered;}catch(_){}
      const target=!auth?(['mentorAuth','mentorQualifications','mentorProfile'].includes(key)?key:'mentorAuth'):!registered&&!['mentorAuth','mentorQualifications'].includes(key)?'mentorProfile':key;
      if(target!==key){
        if(!['mentorAuth','mentorQualifications','mentorProfile'].includes(key))window.__TLMentorReturn=location.hash;
        history.replaceState(null,'',location.pathname+location.search+'#/'+target);key=target;
      }
    }
    document.body.dataset.role=role||'none';
    document.body.dataset.chatHome=(key==='home'||key==='mentorHome'||key==='guestHome')?'yes':'no';
    document.body.classList.toggle('tl-debug', QS.has('debug') && role!=='guest' && !!role);
    origRender();
    const tab=document.getElementById('tabbar');
    if(role && key!=='choose'){
      const tabs=role==='mentor'?mentorTabs:role==='guest'?guestTabs:studentTabs;
      const activeKey=(key==='sku'||key==='orderPay'||key==='providerDetail'||key==='provider'||key==='competition'||key==='presale'||key==='proposal'||key==='checkout'||key==='delivery')?'providers':
        ((key==='noticeDetail'||key==='communityCompose'||key==='communityPost')?'school':((key==='messages'||key==='conversation')?(role==='mentor'?'mentorMe':'messages'):(['workbench','admin','mentorProfile','mentorQualifications','mentorDemands'].includes(key)?'mentorMe':(['diagnosis','quota','nocandidate','orderDetail','rights'].includes(key)?'me':key))));
      tab.innerHTML=tabs.map(([title,path,icon])=>`<button class="tab ${path===activeKey?'active':''}" onclick="go('#/${path}')">${icon}<span>${title}</span></button>`).join('');
      tab.className=role==='student'?'tabbar tl-student-tabbar-5':'tabbar';
    }else{tab.className='tabbar hidden';tab.innerHTML='';}
    const appArea=document.getElementById('app');
    if(key==='providers'&&lastNavFrom==='provider') appArea.scrollTop=savedListScroll.providers;
    if(key==='school'&&lastNavFrom==='noticeDetail') appArea.scrollTop=savedListScroll.school;
    const nav=document.getElementById('navbar');
    if(key!=='choose'){
      nav.querySelectorAll('.tl-v2-switch-role').forEach(x=>x.remove());
      const btn=document.createElement('button');btn.className='tl-v2-switch-role';btn.textContent=roleName()+' · 切换';btn.addEventListener('click',()=>go('#/choose'));
      nav.appendChild(btn);
    }
    const _fab=document.getElementById('fabDemo');if(_fab)_fab.style.display=(role==='guest'||key==='choose')?'none':'';
    if(role==='guest'||key==='choose')document.querySelectorAll('#actionbar button').forEach(b=>b.disabled=true);
    if(key==='choose') {tab.className='tabbar hidden';document.getElementById('actionbar').innerHTML='';}
  }
  render=renderV3;
  const baseGo=go;
  go=function(hash){
    const current=(location.hash.replace(/^#\/?/,'')||'choose').split('/')[0];
    lastNavFrom=current;
    if(current==='providers'||current==='school'){
      const app=document.getElementById('app');if(app)savedListScroll[current]=app.scrollTop;
    }
    baseGo(hash);
  };
  back=function(){
    const key=(location.hash.replace(/^#\/?/,'')||'choose').split('/')[0];
    const backTo={sku:'providers',competition:'providers',orderPay:'providers',orderDetail:'studentOrders',providerDetail:'providers',provider:'providers',noticeDetail:'school',communityCompose:'school/experience',communityPost:'school/experience',rights:'me',conversation:'messages',messages:role==='mentor'?'messages':'home',presale:'messages',proposal:'presale',checkout:'proposal',delivery:'messages',mentorQualifications:'mentorAuth',mentorProfile:'mentorMe',mentorDemands:'mentorMe',workbench:'mentorMe',admin:'mentorMe',diagnosis:'me'};
    const home=role==='mentor'?'messages':'home';
    go('#/'+(backTo[key]||home));
  };
  // Replace original hash-change listener with role-aware guard instead of rendering twice.
  window.removeEventListener('hashchange',origRender);
  window.addEventListener('hashchange',renderV3);
  openDrawer=function(){if(role==='guest'||!role){toast('请先选择学生或服务者身份');return;}origOpenDrawer();};
  // The original script's hashchange listener invokes the reassigned render binding.
  window.selectTongluRole=function (r){if(!['student','mentor'].includes(r))return;messages.length=0;chatSerial+=1;chatBusy=false;goRole(r);};
  window.tlStart=function(text){
    if(role==='student'&&chatBusy){toast('上一条回复正在整理，请稍后再试');return;}
    const field=document.getElementById('tl-v2-chat-input');if(!field)return;
    field.value=String(text||'').slice(0,800);
    const form=field.closest('form');
    if(form&&typeof form.requestSubmit==='function')form.requestSubmit();else field.focus();
  };
  /* 公告是参考资料，不能作为学生本人背景写入档案。 */
  window.tlStartNotice=function(question,notice){
    if(chatBusy){toast('上一条回复正在整理，请稍后再试');return;}
    pendingNotice=notice;
    window.tlStart(question);
  };
  window.sendTongluChat=function(event){
    event.preventDefault();if(chatBusy)return;
    const field=document.getElementById('tl-v2-chat-input');if(!field)return;
    const value=field.value.trim().slice(0,800);if(!value)return;
    messages.push({who:'me',text:value});
    const currentRole=role;
    const parse=r=>typeof r==='string'?{text:r}:r;
    const guestReply=parse('这里是保研常识：可以提前准备成绩排名证明、个人陈述和目标项目清单；实际时间以院校官方通知为准。游客不提供个人匹配。如需看服务者，请先选择学生身份并填写个人资料。');
    const mentorReply=parse('服务者端可以这样推进：先在「我的」完善服务方向，再到学生需求广场看匿名需求；真实需求匹配和订单管理仍需后端支持。');
    const notice=pendingNotice;pendingNotice=null;
    const noticeReply=notice?{text:`已引用《${notice.title}》。\n${notice.summary||'请核对学校官方原文。'}\n\n${profileReady()?'当前档案为 '+studentBG.grade+'，关注方向为 '+studentBG.goals.join(' / ')+'。':'补充并确认年级、专业和申请目标后，可逐项对照准备。'}建议重点核对：招生方式、报名资格、目标专业、申请材料与截止时间。`,card:nextChips([['根据本次分析生成需求',"tlCreateDemandFromAI('notice')"],['核对个人资料',"go('#/profile/basic')"],['返回招生通知',"go('#/school/notices')"]])}:null;
    if(notice)window.__TL_LAST_AI_NOTICE=notice;
    if(currentRole==='student'&&window.TongluV12?.consumeAiChat){try{window.TongluV12.consumeAiChat(value.slice(0,40));}catch(_){}}
    const reply=currentRole==='guest'?guestReply:currentRole==='mentor'?mentorReply:noticeReply||parse(handleStudentBG(value));
    messages.push({who:'bot',text:'正在整理…'});
    field.value='';chatBusy=true;
    const serial=++chatSerial;
    document.querySelector('.tl-v3-quick-list')?.remove();
    const log=document.getElementById('tl-v2-chat');
    if(log){
      if(currentRole==='student'){
        log.closest('.tl-v3-ai')?.setAttribute('data-student-conversation','yes');
        field.placeholder='输入你的问题…';
        const send=field.form?.querySelector('.tl-v3-send-btn');
        if(send){const focused=document.activeElement===send;send.disabled=true;if(focused)field.focus({preventScroll:true});}
      }
      log.innerHTML=aiMessagesHtml();log.scrollTop=log.scrollHeight;
    }
    setTimeout(()=>{
      if(serial!==chatSerial||role!==currentRole)return;
      stripRecCards();const last=messages[messages.length-1];last.text=reply.text;
      if(reply.card)last.card=reply.card;
      if(reply.advice)last.advice=reply.advice;
      chatBusy=false;
      // 原有整页 render 会替换输入框；保留等待期间键入的下一条草稿及输入焦点。
      const activeField=currentRole==='student'?document.getElementById('tl-v2-chat-input'):null;
      const draft=activeField?{value:activeField.value,start:activeField.selectionStart,end:activeField.selectionEnd,focused:document.activeElement===activeField}:null;
      render();
      const newField=draft?document.getElementById('tl-v2-chat-input'):null;
      if(newField){newField.value=draft.value;if(draft.focused)newField.focus({preventScroll:true});newField.setSelectionRange(draft.start,draft.end);}
      const c=document.getElementById('tl-v2-chat');if(c)c.scrollTop=c.scrollHeight;
    },440);
  };
    window.setMentorDemandFilter=function(v){mentorFilter=v;render();};
  /* AI 对话结果 → 可编辑需求草稿（绝不自动公开个人档案或自动发布，T06/T07） */
  window.tlCreateDemandFromAI=function(intent){
    if(role!=='student'){toast('请先切换到学生身份');return;}
    const lastUser=[...messages].reverse().find(m=>m.who==='me')?.text||'';
    const lastBot=[...messages].reverse().find(m=>m.who==='bot')?.text||'';
    const combined=lastUser+' '+lastBot;
    const compMatches=window.TL_COMPETITIONS?.matchByText?.(combined)||[];
    const isComp=intent==='competition'||(compMatches.length>0&&/竞赛|比赛|赛事|数模|建模|挑战杯|国创|蓝桥杯/.test(lastUser));
    const cats=[];
    if(isComp)cats.push('科研竞赛规划（保研延伸）');
    else if(intent==='interview'||/面试|复试/.test(lastUser))cats.push('面试模拟');
    else if(intent==='material'||/简历|个人陈述|文书/.test(lastUser))cats.push('简历润色');
    else cats.push('保研规划辅导');
    const disc=/计算机|软件|人工智能|AI|算法/i.test(combined+studentBG.raw)?'计算机类':/金融|经济|商科|管理/.test(combined+studentBG.raw)?'经管类':/数学|统计|建模/.test(combined+studentBG.raw)?'数理统计':/机械|电子|自动化|工程/.test(combined+studentBG.raw)?'工科/机械':/新闻|法学|文学|社科/.test(combined+studentBG.raw)?'人文社科':'通用学科';
    const explicitDate=(lastUser.match(/(\d{4}-\d{2}-\d{2})/)||[])[1]||'';
    const notice=intent==='notice'?window.__TL_LAST_AI_NOTICE:null;
    const draftDesc=isComp&&compMatches[0]
      ?`希望围绕「${compMatches[0].name}」寻找有经验的竞赛教练，梳理选题方向、备赛分工与作品打磨计划。`
      :notice
        ?`结合《${notice.title}》的申请条件，希望辅导者协助评估匹配点、梳理材料清单与备考节奏。`
        :`围绕近期咨询内容（${(lastUser||'保研规划与短板提升').slice(0,60)}），希望辅导者提供针对性的规划梳理与可执行建议。`;
    window.TongluV12?.setAiDemandDraft?.({
      businessLine:isComp?'competition':'postgrad',
      categories:cats,
      discipline:disc,
      competitionId:isComp&&compMatches[0]?compMatches[0].id:'',
      description:draftDesc,
      expectedTime:explicitDate,
      noticeTitle:notice?.title||'',
      noticeSummary:notice?.summary||'',
      sourcePrompt:lastUser.slice(0,180)
    });
    go('#/studentDemand');
    toast('已根据本次 AI 分析生成可编辑草稿，个人档案默认不公开');
  };
  window.showTongluDemand=function(id){const d=DEMAND.find(x=>x.id===id);if(!d)return;toast(`${d.major}：${d.about}`);};
  window.saveTongluMentor=function(event){
    event.preventDefault();const f=event.target;
    const next={};for(const k of Object.keys(stubMentor)){const field=f.elements.namedItem(k);next[k]=field?String(field.value||'').trim().slice(0,k==='bio'?300:120):'';}
    mentorDraft=next;
    try{localStorage.setItem(K,JSON.stringify(mentorDraft));toast('服务者资料已保存到当前设备');}catch(e){toast('未能保存，请检查浏览器设置后重试');}
    go('#/mentorHome');
  };
  window.needTongluSignIn=function(){toast('请先选择学生或服务者身份体验');setTimeout(()=>go('#/choose'),520);};
  window.planTongluSchool=function(id,isNotice){
    const item=isNotice?M.notices.find(n=>n.id===id):TL.customSchools.find(n=>n.id===id);
    if(!item){toast('这条通知暂时无法加入投递计划，请刷新后重试');return;}planPrefill=isNotice?schoolNameForNotice(item):item.name;S.schoolView='records';go('#/school');
  };
  // Existing record form saves through the original local-only function; reset prefill only after submit.
  const origSaveApplication=saveApplication;
  saveApplication=function(e){const deadline=e.target.elements.deadline?.value||'';origSaveApplication(e);if(deadline&&TL.applications[0]){TL.applications[0].deadline=deadline;saveTL();}planPrefill='';};
  /* 加载页：Logo 以流线型遮罩扫过入场，品牌字逐字升起，尾部收束成一条流光。
     仅用 opacity / transform / clip-path / mask，单次播放，可被 reduced-motion 降级。 */
  function showBrandSplash(){
    const screen=document.querySelector('.screen');if(!screen)return;
    if(FAST){return;}
    if(document.getElementById('tlSplash'))return;
    const reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    const overlay=document.createElement('div');
    overlay.id='tlSplash';overlay.className='tl-v2-splash v4-splash';overlay.setAttribute('aria-hidden','true');
    overlay.innerHTML=`<div class="v4-splash-glow"></div>
      <div class="v4-splash-logo"><img src="assets/tonglu-logo.svg" alt="" /></div>
      <div class="v4-splash-word">${['同','路'].map((c,i)=>`<span style="--i:${i}">${c}</span>`).join('')}</div>
      <div class="v4-splash-line"></div>
      <div class="v4-splash-sub">每一步，都有人与你同路</div>`;
    screen.appendChild(overlay);
    const wait=reduce?200:1200;
    setTimeout(()=>{overlay.classList.add('out');setTimeout(()=>overlay.remove(),420);},wait);
  }
  // 状态桥：V4 页面层（assets/v4.js）需要复用本层的角色、档案与推荐逻辑。
  window.__TL={get role(){return role;},get bg(){return studentBG;},profileReady,hasBackground,H,
    persistBG,persistMentor:draft=>{mentorDraft={...mentorDraft,...draft};try{localStorage.setItem(K,JSON.stringify(mentorDraft));return true;}catch(e){toast("本地保存失败");return false;}},get mentorDraft(){return mentorDraft;},
    planTasks:()=>planTasks,consults:()=>consults,recommendationWeight,recommendationReason,
    setRole:r=>{role=['student','mentor'].includes(r)?r:null;},get savedMentors(){return TL.savedMentors;},openNext:(m,l,p)=>showNext(m,l,()=>go('#/'+p))};
  // Enter the role gateway on every new load. Local draft and saved lists remain separate.
  history.replaceState(null,'',location.pathname+location.search+'#/choose');
  render();showBrandSplash();
})();
