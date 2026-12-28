/* 同路 V5 · 学生与服务者智能资料录入体验
 * 仅本地运行：规则提取，不调用真实大模型；PDF/.docx 正文在浏览器内解析；无后台身份认证。
 * 依赖：role-v3.js / v4.js；保留原有申请、服务、收藏、时间轴流程。
 */
(function () {
  'use strict';
  const T = window.__TL, V4 = window.__TLV4;
  if (!T || !V4) return;
  const STORE = 'tonglu-v5-intake-draft';
  const blank = () => ({ text:'', files:[], fields:{}, edited:[], preview:false, confirmed:false, intro:'', source:'', question:'', cardOpen:{} });
  let state = {student:blank(), mentor:blank()};
  try {
    const o=JSON.parse(localStorage.getItem(STORE)||'{}');
    ['student','mentor'].forEach(k=>{if(o[k]&&typeof o[k]==='object')state[k]={...blank(),...o[k],files:Array.isArray(o[k].files)?o[k].files.slice(0,5):[]};});
  } catch(e){}
  let voice=null;
  const uploading={student:false,mentor:false};
  const E=v=>escapeTL(String(v==null?'':v));
  const $=id=>document.getElementById(id);
  const clip=(v,n=400)=>String(v||'').trim().slice(0,n);
  function persist(){try{localStorage.setItem(STORE,JSON.stringify(state));return true;}catch(e){toast('内容暂时无法保存，请检查设备存储空间后重试');return false;}}
  function read(id){const e=$(id);return e?String(e.value||''):'';}
  function getText(k){return read('v5-'+k+'-text')||state[k].text;}
  function one(text,regex){const m=String(text).match(regex);return m?clip(m[1],90):'';}
  /* 简历常把多个字段挤在一行，取值后要在下一个字段名处截断 */
  const NEXT_LABEL=/本科|当前|年级|排名|成绩|科研|竞赛|目标|研究方向|意向|姓名|称呼|就读|升学|去向|擅长|个人|案例|学历|专业|院校|学校|电话|邮箱|经历|成果|GPA|荣誉|奖项/i;
  const NEXT_LABEL_HARD=/(?:本科院校|本科专业|当前年级|目标院校|目标专业|研究方向|意向方向|升学去向|成绩|排名|GPA|电话|邮箱|获奖|荣誉|科研经历|竞赛经历|实习经历|实践经历|个人陈述|自我评价|获奖经历)/;
  const LABEL_PREFIX=/^(?:本科院校|本科学校|本科专业|当前年级|专业排名|年级排名|排名|成绩|目标院校|目标专业|意向专业|研究方向|意向方向|升学去向|姓名|称呼|学校|院校|专业|年级|目标|科研经历|竞赛经历|获奖经历|实践经历|实习经历|教育背景|个人陈述|自我评价)\s*[：:]\s*/;
  function val(s){
    let v=String(s||'').replace(LABEL_PREFIX,'').trim();
    if(!v)return '';
    const i=v.search(NEXT_LABEL);
    if(i>0)v=v.slice(0,i);
    return clip(v.replace(/[\s：:，,、。；;]+$/,'').replace(/\s{2,}/g,' ').trim(),90);
  }
  /* 简历里的字段常连成一行，按标点切不开时再用下一个字段名切 */
  function excerpt(text,rx){
    const segs=String(text).split(/[。；;\n]/).map(x=>x.trim()).filter(Boolean);
    for(const seg of segs){
      if(!rx.test(seg))continue;
      let hit=seg;
      const at=hit.search(rx);
      if(at>0)hit=hit.slice(at);
      const cut=hit.slice(1).search(NEXT_LABEL_HARD);
      if(cut>0)hit=hit.slice(0,cut+1);
      return clip(hit.replace(LABEL_PREFIX,'').replace(/\s{2,}/g,' ').trim(),160);
    }
    return '';
  }
  function detectGrade(text){const m=String(text).match(/(?:大|本科)\s*([一二三四五12345])/);if(!m)return '';const n={'1':'大一','2':'大二','3':'大三','4':'大四','5':'大五','一':'大一','二':'大二','三':'大三','四':'大四','五':'大五'};return n[m[1]]||'';}
  /* 只从表达意愿的句子里读目标；简历里“科研经历/竞赛经历”是经历，不是诉求 */
  function detectGoals(text){
    const t=String(text||'');
    const segs=t.split(/[。；;\n]/).map(x=>x.trim()).filter(Boolean);
    const INTENT=/想|希望|打算|计划|目标|诉求|准备|争取|冲刺|方向是|我要|求助|需要/g;
    // 简历常把整段挤成一句，只截取表达意愿的前后一小段，避免把“竞赛经历”误读成诉求
    const hits=[];
    segs.forEach(seg=>{
      INTENT.lastIndex=0;let m;
      while((m=INTENT.exec(seg))&&hits.length<8){
        hits.push(seg.slice(Math.max(0,m.index-16),m.index+70));
        if(m.index===INTENT.lastIndex)INTENT.lastIndex++;
      }
    });
    const src=hits.length?hits.join('。'):t;
    const out=[];
    if(/保研|推免|夏令营|预推免/.test(src))out.push('保研');
    if(/考研|复试|调剂/.test(src))out.push('考研');
    if(/竞赛|比赛|建模|挑战杯|蓝桥杯/.test(src))out.push('竞赛');
    if(/科研|论文|课题|实验室|大创/.test(src))out.push('科研');
    if(/英语|雅思|托福|六级|学业|绩点|课程/.test(src))out.push('学业');
    if(/实习|就业|求职|工作/.test(src))out.push('实习');
    return out.join('、');
  }
  function guessSchool(text){return one(text,/(?:本科(?:院校|学校|就读于|毕业于)?|就读于|毕业于|我(?:是|在|来自))\s*[：:\s]*([\u4e00-\u9fa5]{2,18}?(?:大学|学院))/);}
  const EN={school:/(?:university|college|institute)\b/i,major:/\b(?:major|program)\b/i,grade:/\b(?:freshman|sophomore|junior|senior|grade\s*\d|year\s*[1-5])\b/i,rank:/\brank(?:ed|ing)?\b|\bGPA\b/i};
  function parseStudentEN(text){
    const t=String(text||'');
    const school=one(t,/((?:[A-Z][A-Za-z.&'-]*\s+){0,5}(?:University|College|Institute)(?:\s+of\s+(?:[A-Z][A-Za-z.&'-]*\s*){1,4})?)/);
    const major=(one(t,/\b(?:Major|Program)\s*[:：]\s*([A-Za-z ,&'-]{2,40})/i)||'').split(/\b(?:Grade|Year|Rank|GPA|School|University|Goal|Email|Phone)\b/i)[0].replace(/[\s,]+$/,'');
    const gradeRaw=one(t,/\b(Freshman|Sophomore|Junior|Senior)\b/i);
    const gradeMap={freshman:'大一',sophomore:'大二',junior:'大三',senior:'大四'};
    const g=(gradeRaw||'').toLowerCase();
    return {
      school,major,
      grade:gradeMap[g]||detectGrade(t),
      rank:one(t,/\bRank(?:ed|ing)?\s*[:：]?\s*([\d.]+\s*(?:%|\/\s*\d+)?)/i)||one(t,/\bGPA\s*[:：]?\s*([\d.]+(?:\s*\/\s*[\d.]+)?)/i),
      research:excerpt(t,/research|project|lab|thesis/i),
      contest:excerpt(t,/contest|competition|award|prize|honou?r/i),
      goals:detectGoals(t),
      targetSchool:one(t,/(?:Target(?:\s+School)?|Apply(?:ing)?\s+to)\s*[:：]\s*((?:[A-Z][A-Za-z.&'-]*\s+){0,5}(?:University|College|Institute))/i),
      targetMajor:'',direction:''
    };
  }
  function parseStudent(text){
    if(window.TongluResumeFields)return window.TongluResumeFields.parseStudent(text);
    const out={};
    const school=val(one(text,/本科(?:院校|学校)\s*[：:]\s*([^，,。；;\n]{2,30})/))||val(guessSchool(text));
    const major=val(one(text,/本科专业\s*[：:\s]*([^，,。；;\n]{2,28})/))||val(one(text,/(?:大学|学院)([\u4e00-\u9fa5]{2,20}?)(?:专业|系)/))||val(one(text,/我(?:是|读)\s*([^，,。；;\n]{2,24}?)(?:专业|方向)/));
    Object.assign(out,{
      name:val(one(text,/(?:姓名|称呼|我叫)\s*[：:\s]*([^，,。；;\n]{2,14})/))||one(text,/\bName\s*[:：]\s*([A-Za-z .'-]{2,40})/i),
      school,major,grade:detectGrade(text),
      rank:one(text,/(?:专业|年级)?排名\s*[：:的]?\s*((?:前|第)?\s*[\d.]+\s*(?:%|\/\s*\d+|名|\/\s*\d+\s*名)?)/)||one(text,/(GPA\s*[:：]?\s*[\d.]+(?:\s*\/\s*[\d.]+)?)/i),
      research:excerpt(text,/科研|课题|研究|大创|论文|实验室/),
      contest:excerpt(text,/竞赛|比赛|建模|获奖|国奖|省奖/),
      goals:detectGoals(text),
      targetSchool:val(one(text,/(?:目标院校|申请院校|想去|希望去|保研到)\s*[：:\s]*([\u4e00-\u9fa5]{2,18}?(?:大学|学院))/)),
      targetMajor:val(one(text,/(?:目标专业|申请专业|意向专业)\s*[：:]\s*([^，,。；;\n]{2,28})/)),
      direction:val(one(text,/(?:研究方向|意向方向)\s*[：:]\s*([^，,。；;\n]{2,30})/))
    });
    // 中文规则读不到时，再试英文简历写法；仍然为空就保持空，不编造
    if(!out.school&&!out.major&&EN.school.test(String(text))){const en=parseStudentEN(text);Object.keys(en).forEach(k=>{if(en[k]&&!out[k])out[k]=en[k];});}
    return out;
  }
  function parseMentor(text){
    const base=window.TongluResumeFields?window.TongluResumeFields.parseStudent(text):{};
    const baseAchieve=[base.research,base.contest].filter(Boolean).join('；').slice(0,220);
    return {
      name:base.name||val(one(text,/(?:称呼|姓名|我叫)\s*[：:\s]*([^，,。；;\n]{2,14})/)),
      school:base.school||val(one(text,/(?:本科(?:院校|学校|毕业于)|毕业于)\s*[：:\s]*([\u4e00-\u9fa5]{2,18}?(?:大学|学院))/))||val(guessSchool(text)),
      major:base.major||val(one(text,/本科专业\s*[：:\s]*([^，,。；;\n]{2,30})/))||val(one(text,/(?:大学|学院)([\u4e00-\u9fa5]{2,18}?)(?:专业|系)/)),
      destination:val(one(text,/(?:保研到|升学去向|拟录取|考入|现就读于|硕士就读于|博士就读于)\s*[：:\s]*([^，,。；;\n]{2,38})/))||val(one(text,/就读于\s*[：:\s]*([^，,。；;\n]{2,38})/)),
      summerCamp:excerpt(text,/夏令营|优营|优秀营员/),
      preAdmission:excerpt(text,/预推免|推免入营|拟录取|推免复试/),
      specialty:val(one(text,/(?:个人特长|特长|擅长方向)\s*[：:\s]*([^。；;\n]{2,100})/))||excerpt(text,/特长|擅长|熟练掌握/),
      certificates:excerpt(text,/证书|雅思|托福|六级|四级|国奖|奖学金|CCF|计算机二级|资格证/i),
      achievements:excerpt(text,/论文|竞赛|国奖|省奖|获奖|科研|SCI|SSCI/i)||baseAchieve,
      services:val(one(text,/(?:擅长|服务方向|辅导方向|提供)\s*[：:\s]*([^，,。；;\n]{2,80})/))||excerpt(text,/简历润色|面试模拟|材料诊断|院校规划|科研辅导|竞赛辅导|面试辅导|保研辅导|申请指导/),
      served:one(text,/(?:辅导过|服务过|指导过|辅导)\s*(\d+\s*(?:位|名|人)\s*(?:学生|同学)?)/),
      results:excerpt(text,/录取|上岸|去向|最终结果|保研成功/),
      experience:one(text,/(?:个人经验(?:是)?|我的经验(?:是)?|经验是)\s*[：:\s]*([^。；;\n]{2,120})/)||excerpt(text,/个人经验|方法|策略|心得|经验|复盘/),
      cases:excerpt(text,/案例|曾帮助|服务对象|指导学生|学生背景/)
    };
  }
  const CFG={
    student:[['name','姓名/昵称'],['school','本科院校'],['major','本科专业'],['grade','当前年级'],['rank','成绩 / 排名'],['research','科研经历'],['contest','获奖经历'],['goals','目标与诉求'],['targetSchool','学校偏好 / 目标院校'],['targetMajor','目标专业'],['direction','研究方向'],['degree','学位类型'],['cross','跨专业意向']],
    mentor:[['name','展示姓名或称呼'],['school','本科院校'],['major','本科专业'],['destination','升学去向'],['achievements','科研 / 竞赛成果'],['services','可提供的服务'],['served','历史辅导人数（个人申报）'],['results','历史辅导结果（个人申报）'],['experience','个人辅导经验'],['cases','典型服务案例（需脱敏）']]
  };
  const large=new Set(['research','contest','goals','achievements','services','results','experience','cases']);
  // 旧档案只作初始回填；卡片里的修改仍需确认后才写入正式个人资料。
  const prior=parseStudent(T.bg.raw||'');
  let targets={};
  try{targets=JSON.parse(localStorage.getItem('tonglu-v4-supplement')||'{}').targets||{};}catch(_){}
  const fallback={name:T.bg.name||'',grade:T.bg.grade||'',goals:(T.bg.goals||[]).join('、'),major:targets.undergrad||'',targetSchool:targets.schools||'',targetMajor:targets.major||'',direction:targets.direction||'',degree:targets.degree||'未定',cross:targets.cross||'考虑中',
    research:(V4.state.research||[]).map(x=>[x.title,x.role,x.result].filter(Boolean).join(' · ')).join('\n'),
    contest:(V4.state.contests||[]).map(x=>[x.title,x.role,x.result].filter(Boolean).join(' · ')).join('\n')};
  Object.keys(fallback).forEach(id=>{if(!prior[id])prior[id]=fallback[id];});
  state.student.fields={...prior,...state.student.fields};

  const STUDENT_CARDS=[
    {id:'basic',title:'基本信息',hint:'姓名/昵称、年级与申请诉求',fields:['name','grade','goals']},
    {id:'school',title:'院校信息',hint:'本科院校、专业与学校偏好',fields:['school','major','rank','targetSchool','targetMajor','degree','cross']},
    {id:'contest',title:'获奖经历',hint:'竞赛、奖项与个人荣誉',fields:['contest']},
    {id:'research',title:'科研经历',hint:'研究方向、项目与个人贡献',fields:['direction','research']}
  ];
  function studentSummary(card){
    const f=state.student.fields;
    const values=({basic:[f.name,f.grade],school:[f.school,f.major],contest:[f.contest],research:[f.direction,f.research]})[card.id];
    return values.filter(Boolean).join(' · ')||card.hint;
  }
  function studentField(id){
    const label=CFG.student.find(x=>x[0]===id)[1], value=state.student.fields[id]||'';
    const help=id==='contest'?'例如：奖项名称、级别、时间与个人角色。':'';
    const attrs=' id="v5-student-'+id+'" name="'+id+'" oninput="v5KeepField(\''+id+'\',this.value)"'+(help?' aria-describedby="v5-help-'+id+'"':'');
    const choices={grade:['','大一','大二','大三','大四','大五'],degree:['未定','学硕','专硕'],cross:['考虑中','否','是']};
    const placeholders={name:'你的姓名或昵称',school:'本科就读院校',major:'本科专业',rank:'例如：8/120 或 GPA 3.8/4.0',goals:'例如：保研申请、科研提升',targetSchool:'例如：东南大学，或城市、院校偏好',targetMajor:'希望申请的专业',direction:'感兴趣的研究方向',contest:'奖项名称、级别、时间与个人角色',research:'项目内容、个人贡献与成果'};
    let control;
    if(choices[id]){
      const options=choices[id].includes(value)?choices[id]:['',value,...choices[id].filter(Boolean)];
      control='<select'+attrs+'>'+options.map(v=>'<option value="'+E(v)+'"'+(v===value?' selected':'')+'>'+E(v||'请选择')+'</option>').join('')+'</select>';
    }else if(large.has(id)){
      control='<textarea'+attrs+' rows="'+(id==='goals'?2:7)+'" maxlength="'+(id==='research'||id==='contest'?2000:500)+'" placeholder="'+E(help?'':placeholders[id]||'')+'">'+E(value)+'</textarea>';
    }else{
      control='<input'+attrs+' maxlength="150"'+(id==='name'?' autocomplete="name"':'')+' value="'+E(value)+'" placeholder="'+E(placeholders[id]||'')+'">';
    }
    const needed=['grade','goals'].includes(id);
    const mark=['school','major'].includes(id)?' <small class="tl-profile-optional">（至少填一项）</small>':needed?' <b class="tl-profile-required" aria-label="个性化规划所需">*</b>':(['name'].includes(id)?' <small class="tl-profile-optional">（选填）</small>':'');
    return '<div class="v5-field"><label for="v5-student-'+id+'">'+E(label)+mark+'</label>'+control+(help?'<small class="tl-profile-help" id="v5-help-'+id+'">'+E(help)+'</small>':'')+'</div>';
  }
  const RESUME_ACCEPT='.pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown';
  function isUploadLanding(){
    const seg=location.hash.split('/')[2]||'';
    return !seg||seg==='upload';
  }
  function studentStep(){let id=location.hash.split('/')[2]||'basic';if(id==='research_ext')id='research';return Math.max(0,STUDENT_CARDS.findIndex(c=>c.id===id));}
  function studentUploadLanding(){
    return window.TongluRegistration.uploadPage('student',state.student,uploading.student);
  }
  window.v5PickResume=async function(event){
    const importer=window.TongluAdapters?.fileImport;
    if(!importer?.canUseChat())return;
    event.preventDefault();
    if(uploading.student)return;
    try{const files=await importer.chooseResume();if(files.length)await window.v5ChooseFiles('student',{target:{files,value:''}});}
    catch(error){if(!/cancel/i.test(error.errMsg||error.message||''))toast(error.message||'文件导入失败');}
  };
  function studentIntake(){
    if(isUploadLanding())return studentUploadLanding();
    const s=state.student, index=studentStep(), card=STUDENT_CARDS[index];
    const busy=uploading.student;
    const hasOk=s.files.some(f=>f.ok);
    const steps=window.TongluRegistration.stepper(STUDENT_CARDS,index,'v5GoStep');
    const resumeBar=index===0?window.TongluRegistration.resumeBar('student',hasOk,state.student.text):'';
    const group=(title,ids)=>'<section class="v5-step-fields tl-reg-fields" aria-label="'+title+'"><h2 class="tl-profile-group-title">'+title+'</h2>'+ids.map(studentField).join('')+'</section>';
    const fields=index===1?group('当前院校',card.fields.slice(0,3))+group('目标院校（意向）',card.fields.slice(3)):
      '<section class="v5-step-fields tl-reg-fields" aria-label="'+card.title+'">'+card.fields.map(studentField).join('')+'</section>';
    return '<div class="page tl-v2-page v5-student-intake tl-registration tl-reg-wizard tl-student-wizard" id="v5-intake">'+
      '<form id="v5-student-form" onsubmit="v5SubmitStudent(event)"><div class="tl-profile-scroll">'+steps+
      '<section class="v5-step-panel tl-reg-panel">'+window.TongluRegistration.heading(index===0&&T.bg.raw?'修改个人情况':card.title,index,index===0?'填写基本情况，完成后可获得针对性的规划与推荐。':card.hint)+
      (index===0?'<p class="tl-profile-help"><b class="tl-profile-required">*</b> 为个性化规划所需，其他可选填。</p>':'')+resumeBar+
      '<div id="v5-student-manual-fields">'+fields+'</div>'+
      (index===0?'<p class="v5-student-privacy">填写内容自动保存为草稿。</p>':'')+
      '</section></div><div class="tl-profile-footer"><p id="v5-save-status" role="status" aria-live="polite"></p>'+
      '<div class="v5-wizard-actions tl-reg-actions"><button type="button" class="v5-btn v5-wizard-back tl-reg-secondary" onclick="'+(index>0?'v5GoStep('+(index-1)+')':"go('#/profile')")+'">'+(index===3?'返回修改':'上一步')+'</button>'+
      '<button type="submit" class="v5-btn v5-primary v5-student-continue tl-reg-primary"'+(busy?' disabled':'')+'>'+(index===3?'保存并进入同路':'下一步')+' <span aria-hidden="true">→</span></button></div></div></form></div>';
  }
  window.v5OpenResumeAssist=function(){go('#/profile');};
  window.v5ShowManualStudentFields=function(){
    if(isUploadLanding()){go('#/profile/basic');return;}
    const fields=$('v5-student-manual-fields');
    if(!fields)return;
    fields.scrollIntoView({behavior:'smooth',block:'center'});
    const first=fields.querySelector('input,textarea,select');
    if(first)window.setTimeout(()=>first.focus({preventScroll:true}),260);
  };
  window.v5GoStep=function(index){
    if(index<0||index>=STUDENT_CARDS.length)return;
    syncFields('student');const path='#/profile/'+STUDENT_CARDS[index].id;
    if(location.hash===path)return;
    window.addEventListener('hashchange',()=>document.querySelector('.tl-reg-heading h1')?.focus({preventScroll:true}),{once:true});
    go(path);
  };
  const beforeWizardBack=back;
  back=function(){if(location.hash.split('/')[1]==='profile'&&T.role==='student'&&studentStep()>0){v5GoStep(studentStep()-1);return;}beforeWizardBack();};
  window.v5KeepField=function(id,value){
    if(!CFG.student.some(x=>x[0]===id))return;
    state.student.fields[id]=clip(value,id==='research'||id==='contest'?2000:500);
    state.student.edited=Array.from(new Set([...(state.student.edited||[]),id]));
    state.student.confirmed=false;persist();
    const status=$('v5-save-status');if(status)status.textContent='';
    const card=STUDENT_CARDS.find(x=>x.fields.includes(id));
    const summary=$('v5-summary-'+card.id);if(summary)summary.textContent=studentSummary(card);
  };
  window.v5SubmitStudent=function(event){event.preventDefault();if(uploading.student)return;if(studentStep()<3){v5GoStep(studentStep()+1);return;}if(v5Confirm('student')){go('#/home');}else{const status=$('v5-save-status');if(status)status.textContent='未完成保存，请检查填写内容或设备存储后重试。';}};
  window.v5ImportStudentText=function(text){
    if(state.student.text.trim()&&state.student.text.trim()!==text.trim()&&!confirm('用对话内容更新简历文字草稿吗？资料卡中手动修改的字段会保留。'))return;
    state.student.text=clip(text,12000);v5Analyze('student');
  };
  function missingQuestion(k,fields){
    if(k==='student'){
      if(!fields.school&&!fields.major)return '你本科就读哪所学校、什么专业？';
      if(!fields.grade)return '你现在大几？这会影响保研和竞赛的规划阶段。';
      if(!fields.goals)return '你现在最希望获得哪些帮助？例如保研升学、竞赛提升、考研复试指导。';
      if(!fields.targetSchool)return '有目标院校或目标方向吗？暂时没有也可以先留空。';
      return '科研、竞赛或排名有需要补充的细节吗？你也可以直接确认当前档案。';
    }
    if(!fields.school||!fields.destination)return '请补充本科院校、专业和实际升学去向。';
    if(!fields.services)return '你能提供哪些具体服务？例如简历润色、面试模拟、科研竞赛规划（保研延伸）或保研辅导，请结合真实经历说明。';
    if(!fields.experience)return '你有哪些亲身经验或常用的辅导方法？';
    if(fields.served&&!fields.cases)return '辅导人数是个人申报，可否补充一项经过授权且去标识化的真实案例？';
    return '如果有证明材料可以后续申请核验；无法证明的成果仍保留“个人申报”。';
  }
  function formatPreview(k){
    const s=state[k];if(!s.preview)return '';
    const labels=CFG[k];
    const body=labels.map(([id,label])=>{
      const value=s.fields[id]||'';
      return '<label class="v5-field"><span>'+E(label)+'</span>'+(large.has(id)?'<textarea id="v5-'+k+'-'+id+'" rows="2" maxlength="420">'+E(value)+'</textarea>':'<input id="v5-'+k+'-'+id+'" maxlength="150" value="'+E(value)+'" placeholder="未识别，可自行补充">')+'</label>';
    }).join('');
    return '<section class="v5-preview"><div class="v5-section-head"><b>资料草稿</b><span>确认后保存</span></div>'+
      '<p class="v5-sub">'+E(s.source?('来源：'+s.source+'。'):'')+'已整理出以下信息，请核对后保存；未识别的内容可稍后补充。</p>'+
      '<div class="v5-preview-fields">'+body+'</div>'+
      '<div class="v5-followup"><b>建议补充追问</b><p>'+E(missingQuestion(k,s.fields))+'</p></div>'+
      (k==='mentor'?'<div class="v5-trust"><b>信息状态：</b>个人申报 / 待平台核验。AI 自动整理 ≠ 证书、学历、服务结果核验。平台完成服务次数：—（未来从真实订单自动统计）。</div>':'')+
      (k==='mentor'?'<button type="button" class="v5-btn v5-secondary" onclick="v5MakeIntro()">根据已填写事实生成服务者介绍</button>'+(s.intro?'<div class="v5-intro"><b>介绍草稿 · 可人工编辑</b><textarea id="v5-mentor-intro" rows="4" maxlength="600">'+E(s.intro)+'</textarea><small>仅根据已填写资料生成，不添加虚构荣誉或服务结果。</small></div>':''):'')+
      '<button type="button" class="v5-btn v5-primary" onclick="v5Confirm(\''+k+'\')">确认资料并保存到'+(k==='student'?'学生个人资料':'服务者档案')+'</button>'+
      '<p class="v5-sub">资料不完整也可保存草稿。学生端只有确认年级、背景和诉求后才会开启个性化推荐与时间轴。</p></section>';
  }
  function fileRows(k){
    const files=state[k].files;
    if(!files.length)return '<p class="v5-sub">还没有选择简历。上传后可自动填写个人资料，也可以直接手动填写。</p>';
    return files.map((f,i)=>'<div class="v5-file'+(f.ok?' v5-file-ok':f.err?' v5-file-err':'')+'"><span>'+(f.ok?'✓':f.err?'!':'▤')+'</span><div><b>'+E(f.name)+'</b><small id="v5-file-status-'+k+'-'+i+'" role="status">'+E(f.status)+'</small></div><button type="button"'+(uploading[k]?' disabled':'')+' onclick="v5RemoveFile(\''+k+'\','+i+')">移除</button></div>').join('');
  }
  function intakeCard(k){
    const s=state[k], mentor=k==='mentor';
    const guide=mentor?'可以写：本科院校与专业、升学去向、科研成果、可提供的服务、曾服务对象的类型、具体帮助、结果和个人经验。不要提交其他学生的实名资料。':'可以写：本科院校、专业、年级、排名、科研竞赛、目标院校及你最希望解决的问题，不要求按固定顺序。';
    return '<div class="v5-card" id="v5-intake"><div class="v5-eyebrow">个人资料整理</div><h2>'+(mentor?'智能完善服务者资料':'用你习惯的方式完善个人资料')+'</h2>'+
      '<p class="v5-sub">上传 PDF / Word / TXT 简历后，会在本机浏览器里读出正文并自动识别院校、专业、年级、排名、科研竞赛等信息，识别结果可直接核对修改。规范表单仍保留在下方。</p>'+
      '<div class="v5-input-modes"><span><b>01</b> 自由描述</span><span><b>02</b> 上传简历</span><span><b>03</b> 语音口述</span></div>'+
      '<label class="v5-field"><span>自由输入 · 想写什么都可以</span><textarea id="v5-'+k+'-text" rows="5" maxlength="12000" placeholder="'+E(guide)+'" oninput="v5KeepText(\''+k+'\',this.value)">'+E(s.text)+'</textarea></label>'+
      '<div class="v5-voicebar"><button type="button" class="v5-btn v5-secondary" onclick="v5Voice(\''+k+'\')">语音转文字</button><span id="v5-'+k+'-voice-status">支持情况取决于手机浏览器，必要时可直接打字</span></div>'+
      '<label class="v5-upload"><b>上传简历，自动识别信息</b><small>PDF / Word(.docx) / TXT / MD，最多 5 份，单份不超过 8 MB</small><input type="file" accept="'+RESUME_ACCEPT+'" multiple onchange="v5ChooseFiles(\''+k+'\',event)" /></label>'+
      fileRows(k)+
      '<div class="v5-local">隐私提示：简历只在你自己的浏览器里解析，不上传服务器、不联网发送。扫描版 PDF 会自动进行中英文图片文字识别；旧版 .doc 请另存为 .docx。语音识别由浏览器提供，请勿输入身份证号等敏感信息。</div>'+
      '<button type="button" class="v5-btn v5-primary" onclick="v5Analyze(\''+k+'\')">识别并整理上面这段文字</button>'+
      formatPreview(k)+
      '<div class="v5-bottom-note"><b>识别小提示：</b>识别后请核对姓名、院校和经历，确认无误后再保存。当前资料仅保存在此设备。</div></div>';
  }
  function syncFields(k){
    if(k!=='student'&&!state[k].preview)return;
    CFG[k].forEach(([id])=>{const el=$('v5-'+k+'-'+id);if(el)state[k].fields[id]=clip(el.value,id==='research'||id==='contest'?2000:500);});
    if(k==='mentor'&&$('v5-mentor-intro'))state.mentor.intro=clip($('v5-mentor-intro').value,600);
    return persist();
  }
  window.v5KeepText=function(k,value){if(!state[k])return;const changed=state[k].text!==clip(value,12000);state[k].text=clip(value,12000);if(changed&&state[k].preview){state[k].preview=false;const el=document.querySelector('.v5-preview');if(el)el.remove();}persist();};
  window.v5RemoveFile=function(k,i){
    if(!state[k]||uploading[k])return;
    syncFields(k);state[k].files.splice(i,1);
    if(k==='student'&&!state[k].files.length){state[k].text='';state[k].source='';}
    persist();render();if(k==='student')toast('简历已移除，已填写的信息仍保留');
  };
  function isSupportedResumeFile(f){
    const name=String(f&&f.name||'');
    const mime=String(f&&f.type||'').toLowerCase();
    if(/\.(pdf|docx|doc|txt|md)$/i.test(name))return true;
    if(mime==='application/pdf'||mime.includes('wordprocessingml')||mime==='application/msword'||mime==='text/plain'||mime==='text/markdown')return true;
    return !/\.[a-z0-9]{1,8}$/i.test(name);
  }
  window.v5ChooseFiles=async function(k,event){
    if(uploading[k])return;
    const input=event.target, selected=Array.from(input.files||[]).slice(0,k==='student'?1:5);
    if(!selected.length)return;
    const X=window.TongluExtract;if(!X){toast('暂时无法读取简历，请刷新重试或手动填写');return;}
    syncFields(k);uploading[k]=true;
    let read=0, added=0, lastErr='', reviewFields=null;
    try {
      for(const f of selected){
        if(k!=='student'&&state[k].files.length>=5){toast('最多保留 5 份文件');break;}
        if(f.size>8*1024*1024){toast(f.name+' 超过 8 MB，请压缩后再试');continue;}
        if(!isSupportedResumeFile(f)){toast('请选择 PDF、Word(.docx)、TXT 或 MD');continue;}
        const row={name:clip(f.name||'未命名简历',100),status:'正在读取简历…',ok:false,err:false,chars:0};
        if(k==='student')state[k].files=[row];else state[k].files.push(row);
        const rowIndex=state[k].files.length-1;added++;persist();render();
        try {
          const res=await X.fromFile(f,{onProgress:info=>{
            row.status=info.message;
            const el=$('v5-file-status-'+k+'-'+rowIndex);if(el)el.textContent=info.message;
          }});
          row.status='已识别 '+(res.pages?res.pages+' 页 · ':'')+res.text.replace(/\s/g,'').length+' 字'+(res.ocrPages?' · 扫描页文字已提取':'');
          row.ok=true;row.err=false;row.chars=res.text.replace(/\s/g,'').length;row.kind=res.kind;
          if(k==='student'&&window.TongluStudentProfileRules){
            reviewFields=parseStudent(clip(res.text,50000));
            read++;
            continue;
          }
          state[k].text=clip(k==='student'?res.text:[state[k].text,res.text].filter(Boolean).join('\n'),50000);
          read++;
          v5Analyze(k,{silent:true,replace:k==='student'});
          if(k==='mentor'&&typeof window.tlV8ApplyParsedMentor==='function')window.tlV8ApplyParsedMentor(true);
        } catch(err) {
          lastErr=window.TongluUI?.errorMessage(err,'暂时无法读取这份简历，请重新选择文件或手动填写。')||(err&&err.message)||'识别失败，请重试';
          row.status=lastErr;
          row.err=true;
        }
        persist();render();
      }
    } finally {
      uploading[k]=false;try{input.value='';}catch(_){}persist();render();
    }
    if(read){
      if(k==='student'){
        toast('简历已识别，请核对个人情况');
        if(reviewFields)return reviewFields;
        if(isUploadLanding())go('#/profile/basic');
      } else {
        toast('简历已识别，请核对资料');
      }
    }
    else if(added)toast(lastErr||'简历未识别成功，已保留你原来填写的资料');
  };
  function countFields(k){const f=state[k].fields||{};return Object.keys(f).filter(x=>f[x]).length;}
  window.v5Voice=function(k){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){toast('当前浏览器不支持此语音入口，请使用文字输入');return;}
    if(voice){try{voice.stop();}catch(e){}voice=null;return;}
    let rec=new SR();voice=rec;rec.lang='zh-CN';rec.interimResults=false;rec.continuous=false;
    const status=$('v5-'+k+'-voice-status');if(status)status.textContent='正在倾听…再次点击可停止';
    rec.onresult=e=>{const t=Array.from(e.results).map(v=>v[0]&&v[0].transcript||'').join(' ');state[k].text=clip((state[k].text+'\n'+t).trim(),12000);state[k].preview=false;persist();render();toast('已转为文字，可继续补充描述');};
    rec.onerror=e=>{toast('语音识别未完成：'+(e.error||'请检查麦克风权限'));};
    rec.onend=()=>{voice=null;const s=$('v5-'+k+'-voice-status');if(s)s.textContent='语音已结束，可继续打字';};
    try{rec.start();}catch(e){voice=null;toast('无法启动语音，请检查麦克风权限');}
  };
  window.v5Analyze=function(k,opts){
    const text=getText(k);if(!text.trim()){toast('请先输入或粘贴文字，或上传一份可读的简历');return;}
    state[k].text=clip(text,50000);
    const parsed=k==='student'?parseStudent(text):parseMentor(text);
    const existing=state[k].fields||{};
    state[k].fields={...existing};
    Object.keys(parsed).forEach(field=>{if((parsed[field]||(opts&&opts.replace))&&!(k==='student'&&(state[k].edited||[]).includes(field)))state[k].fields[field]=parsed[field]||'';});
    state[k].preview=true;state[k].confirmed=false;state[k].intro='';
    state[k].source=state[k].files.some(f=>f.ok)?'简历识别':'自由文字 / 语音转写';
    state[k].question=missingQuestion(k,state[k].fields);persist();render();
    if(opts&&opts.silent)return;
    const el=$('v5-intake');if(el)el.scrollIntoView({block:'start',behavior:'smooth'});
    toast('已整理文字草稿；如需保存，请确认必要字段');
  };
  window.v5MakeIntro=function(){
    syncFields('mentor');const f=state.mentor.fields||{};
    const parts=[];
    if(f.school||f.major)parts.push('本科背景：'+[f.school,f.major].filter(Boolean).join(' · '));
    if(f.destination)parts.push('升学去向：'+f.destination);
    if(f.achievements)parts.push('个人成果：'+f.achievements);
    if(f.services)parts.push('可提供的服务：'+f.services);
    if(f.experience)parts.push('辅导经验：'+f.experience);
    if(f.served)parts.push('历史辅导人数（个人申报，待核验）：'+f.served);
    if(f.results)parts.push('辅导结果（个人申报，待核验）：'+f.results);
    state.mentor.intro=clip(parts.join('。')+(parts.length?'。':''),600);
    persist();render();toast('已根据填写事实整理介绍草稿');
  };
  window.v5Confirm=function(k){
    const draftSaved=syncFields(k);const f=state[k].fields||{};
    if(k==='student'){
      if(!draftSaved)return false;
      const bg=T.bg;
      const pieces=[f.name?'姓名：'+f.name:'',f.school?'本科院校：'+f.school:'',f.major?'本科专业：'+f.major:'',f.grade?'当前年级：'+f.grade:'',f.rank?'成绩排名：'+f.rank:'',f.research?'科研经历：'+f.research:'',f.contest?'竞赛经历：'+f.contest:'',f.goals?'目标与诉求：'+f.goals:'',f.targetSchool?'目标院校：'+f.targetSchool:'',f.targetMajor?'目标专业：'+f.targetMajor:'',f.direction?'研究方向：'+f.direction:''].filter(Boolean);
      if(!pieces.length){toast('请至少确认一项个人背景信息');return;}
      const st=V4.state.targets;
      const oldBG={...bg},oldTargets={...st},oldConfirmed=state.student.confirmed;
      const keys=['tonglu-v3-student-bg','tonglu-v4-supplement',STORE];
      let previous;
      try{previous=keys.map(key=>localStorage.getItem(key));}catch(e){toast('无法读取设备存储，请重试');return false;}
      const rollback=()=>{
        Object.assign(bg,oldBG);Object.assign(st,oldTargets);state.student.confirmed=oldConfirmed;
        keys.forEach((key,i)=>{try{if(previous[i]===null)localStorage.removeItem(key);else localStorage.setItem(key,previous[i]);}catch(e){}});
        toast('保存未完成，已填写内容仍保留，请重试');return false;
      };
      bg.raw=clip(pieces.join('；'),6000);
      bg.name=clip(f.name,150);
      const grades=['大一','大二','大三','大四','大五'];bg.grade=grades.includes(f.grade)?f.grade:'';
      bg.goals=['保研','竞赛','科研','学业','考研'].filter(x=>(f.goals||'').includes(x));
      bg.confirmed=!!(f.school||f.major)&&!!bg.grade&&bg.goals.length>0&&T.hasBackground(bg.raw);
      bg.updatedAt=new Date().toISOString();
      if(!T.persistBG())return rollback();
      st.undergrad=clip(f.major,40);
      st.major=clip(f.targetMajor,40);
      st.schools=clip(f.targetSchool,150);
      st.direction=clip(f.direction,40);
      st.degree=f.degree||'未定';st.cross=f.cross||'考虑中';
      if(V4.persist()===false)return rollback();
      state.student.confirmed=true;if(!persist())return rollback();
      render();
      toast(bg.confirmed?'个人资料已保存，可以查看建议与行动计划':'草稿已保存，补充年级与目标后可解锁个性化内容');
    } else {
      const basic={name:clip(f.name,120),school:clip(f.school,120),major:clip(f.major,120),destination:clip(f.destination,120),services:clip(f.services,120),bio:clip([f.achievements,f.experience].filter(Boolean).join('；'),300)};
      if(!Object.values(basic).some(Boolean)){toast('请至少补充一项服务者资料');return;}
      if(!T.persistMentor(basic))return;
      state.mentor.confirmed=true;persist();render();
      toast('服务者资料已保存为个人申报，尚未平台核验');
    }
    return true;
  };

  /* 不覆盖既有路由或功能，只扩展两个资料页。 */
  const oldStudent=PAGES.profile;
  const oldMentor=PAGES.mentorProfile;
  PAGES.profile=function(){
    return T.role==='student'?studentIntake():oldStudent();
  };
  const previousActionbar=actionbar;
  actionbar=function(name){return name==='profile'&&T.role==='student'?'':previousActionbar(name);};
  PAGES.mentorProfile=function(){
    const html=oldMentor();
    if(T.role!=='mentor')return html;
    return html.replace('<form class="tl-v2-profile-form"',intakeCard('mentor')+'<div class="v5-manual-heading"><b>规范化表单 · 手动核对与修改</b><small>与上方智能录入互为补充</small></div><form class="tl-v2-profile-form"');
  };
  /* 继承 V4 的完整筛选与收藏，只恢复“确认个人资料后顶部 3 位优先推荐”区域。 */
  const oldProviders=PAGES.providers;
  PAGES.providers=function(){
    const html=oldProviders();
    // 只在“全部服务者”默认视图下插入推荐；用户一旦搜索或筛选，就把列表交还给他自己
    if(T.role!=='student'||S.providerView==='saved'||S.v4Search||S.providerFilter!=='全部'||S.v4Identity!=='全部')return html;
    const ready=T.profileReady();
    const picks=M.providers.slice().sort((a,b)=>{
      const available=(remain(b)>0?1:0)-(remain(a)>0?1:0);
      return available||T.recommendationWeight(b)-T.recommendationWeight(a);
    }).slice(0,3);
    if(!picks.length)return html;
    const rec='<div class="v5-recommended v4-card flat"><div class="v4-head"><h3>'+(ready?'优先为你推荐':'可以先看这几位')+'</h3><span class="v4-count">'+picks.length+' 位 · 供你参考</span></div>'+
      '<p class="v5-sub">'+(ready?'基于你确认的个人资料和服务方向做关键词排序。':'还没确认档案，先按年级与目标的关键词做粗排；补齐个人资料后顺序会跟着变。')+'不代表录取概率、正式匹配度或服务者核验结果。</p>'+
      picks.map(p=>'<button type="button" class="v5-pick" onclick="v4Open(\''+p.id+'\')"><span class="v5-avatar">'+E(p.name.slice(0,1))+'</span><span><b>'+E(p.name)+'</b><small>'+E(T.recommendationReason(p))+'</small></span><strong>详情 ›</strong></button>').join('')+'</div>';
    return html.replace('<div class="tl-switch">',rec+'<div class="tl-switch">');
  };
  const oldMe=PAGES.me;
  PAGES.me=function(){return oldMe().replace('补充资料与申请目标','个人资料· 简历与资料卡');};
  NAV.profile={title:'学生资料'};
  NAV.mentorProfile={title:'服务者注册与资料'};
  window.__TLV5={getState:()=>state,isUploading:k=>!!uploading[k],persist};
})();
