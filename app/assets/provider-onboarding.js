/* 同路服务者入驻 UI 2.1 · 原生 JS 页面模块，复用原项目角色、路由与本地资料存储。 */
(function(){

"use strict";
const ICONS=["assets/provider-onboarding/recommendation.webp","assets/provider-onboarding/postgraduate.webp","assets/provider-onboarding/competition.webp"];
const DIRS={
  bao:{label:"保研辅导",icon:ICONS[0],tags:["夏令营 / 预推免 / 九推","简历材料","面试复盘"],skills:["简历润色","项目经历梳理","夏令营问答","预推免规划","保研规划"]},
  exam:{label:"考研复试指导",icon:ICONS[1],tags:["复试模拟","英语面试","专业课问答"],skills:["复试模拟","英语面试","专业课问答","复试复盘"]},
  comp:{label:"竞赛指导",icon:ICONS[2],tags:["赛事规划","项目表达","答辩复盘"],skills:["赛事规划","项目表达","答辩模拟","文书 / 材料复盘"]}
};
const ORDER=Object.keys(DIRS);
const STEPS=["基本信息","学历与资质","服务能力","证书与案例"];
const S_STATUS=["未参加","已申请，未入营","已入营"];
const P_STATUS=["未参加","已申请，未进入考核","进入考核，未通过","通过考核，等待结果","获得拟录取 / 待录取资格"];
const R=window.TongluProviderOnboardingRules,T=window.__TL,store=window.TongluMarket;
if(!R||!T||!store)return;
let state=null,owner="",storageFailed=false,storageReadFailed=false;
const root=()=>document.getElementById("tl-provider-onboarding");
const scrollArea=()=>document.getElementById("app");
const fileName=f=>f?.name||"";
function identity(){
 const a=store.auth();
 let id=null;try{id=JSON.parse(localStorage.getItem(store.KEYS.profileIdentity)||"null")}catch(_){}
 return a?"account:"+a.mentorId:"registration:"+(id||"new");
}
const keyFor=id=>"tonglu-provider-onboarding-v21:"+id;
function profile(){return {...T.mentorDraft,...(store.auth()?store.profile():{})}}
function ensureState(){
 const id=identity();
 if(state&&owner===id)return;
 owner=id;storageReadFailed=false;storageFailed=false;
 let raw=null;try{raw=JSON.parse(localStorage.getItem(keyFor(owner))||"null")}catch(_){storageReadFailed=true;}
 state={...R.fromLegacy(profile(),raw),error:"",badKey:"",completed:false};
}
function persist(){
 try{
   if(storageReadFailed)throw new Error("unreadable draft");
   localStorage.setItem(keyFor(owner),JSON.stringify(R.normalize(state)));
   storageFailed=false;
 }catch(_){storageFailed=true;}
 const status=root()?.querySelector(".draftstatus");
 if(status){status.classList.toggle("failed",storageFailed);status.textContent=storageFailed?"草稿未能保存，请检查本地存储。":"草稿保存在当前设备";}
 return !storageFailed;
}
function sameOwner(){return !!state&&owner===identity()}

const e=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const val=k=>state.values[k]??"";
const has=k=>String(val(k)).trim().length>0;
const requiredEdu=()=>state.dirs.includes("bao");
const isSummerRecord=()=>val("bao.summer.status")==="已入营";
const isPreRecord=()=>P_STATUS.slice(2).includes(val("bao.pre.status"));
const attr=k=>`data-key="${e(k)}" id="${e(k)}" ${state.badKey===k?'aria-invalid="true"':''}`;
function req(r){return r?'<span class="req" aria-label="必填"> *</span>':'<span class="optional">（选填）</span>'}
function wrap(k,label,control,o={}){
  const {required=false,row=false,hint="",noOptional=false}=o;
  return `<div class="field ${row?"rowfield":""}"><div class="labelwrap"><label for="${e(k)}">${e(label)}${noOptional?"":req(required)}</label>${hint?`<small>${e(hint)}</small>`:""}</div><div class="control">${control}</div></div>`;
}
function field(k,label,o={}){
  const {placeholder="",type="text",multiline=false,options=null,required=false}=o;
  const r=required?' aria-required="true"':"";
  let control;
  if(options)control=`<select ${attr(k)}${r}><option value="">${e(placeholder||"请选择")}</option>${options.map(x=>`<option ${val(k)===x?"selected":""} value="${e(x)}">${e(x)}</option>`).join("")}</select>`;
  else if(multiline)control=`<textarea ${attr(k)}${r} placeholder="${e(placeholder)}" maxlength="${k==='basic.bio'?300:2000}">${e(val(k))}</textarea>`;
  else control=`<input ${attr(k)}${r} type="${type}" placeholder="${e(placeholder)}" value="${e(val(k))}" maxlength="${type==="tel"?30:180}" autocomplete="off">`;
  return wrap(k,label,control,o);
}
function choices(k,label,options,o={}){
  return wrap(k,label,`<div id="${e(k)}" tabindex="-1" class="chips" role="group" aria-label="${e(label)}" ${o.required?'aria-required="true"':""}>${options.map(x=>`<button type="button" class="chip ${val(k)===x?"active":""}" data-choice="${e(k)}" data-value="${e(x)}" aria-pressed="${val(k)===x}">${e(x)}</button>`).join("")}</div>`,o);
}
function upload(k,label,o={}){
  const {required=false,accept=".pdf,.png,.jpg,.jpeg",hint="支持 PDF / PNG / JPG，单份不超过 10MB",multiple=false,max=1,row=false}=o;
  const list=state.files[k]||[];
  let c=`<input type="file" class="filehidden" tabindex="-1" id="${e(k)}" data-file="${e(k)}" data-max="${max}" accept="${accept}" ${multiple?"multiple":""} aria-label="${e(label)}"><button type="button" class="upload" data-upload="${e(k)}"><span class="upicon">↑</span><span><strong>${list.length?"继续选择 / 替换材料":"选择"+e(label)}</strong><small>${e(hint)}</small></span></button>`;
  c+=list.map((f,i)=>`<div class="fileitem"><span>✓ ${e(fileName(f))} · 本地记录</span><button type="button" data-remove-file="${e(k)}" data-index="${i}" aria-label="移除 ${e(fileName(f))}">移除</button></div>`).join("");
  return wrap(k,label,c,{required,row});
}
function head(icon,title,badge="",gold=false){return `<div class="panelhead"><span class="symbol" aria-hidden="true">${icon}</span><h3>${e(title)}</h3>${badge?`<span class="hintbadge ${gold?"gold":""}">${e(badge)}</span>`:""}</div>`}
function panel(inner){return `<section class="panel">${inner}</section>`}
function note(s,gold=false){return `<div class="notice ${gold?"gold":""}"><b aria-hidden="true">ⓘ</b><span>${e(s)}</span></div>`}
function stepper(){return `<nav class="steps" aria-label="入驻进度">${STEPS.map((x,i)=>`<div class="step ${state.step===i+1?"active":state.step>i+1?"done":""}" ${state.step===i+1?'aria-current="step"':""}><i>${state.step>i+1?"✓":String(i+1).padStart(2,"0")}</i><span>${x}</span></div>`).join("")}</nav>`}
function heading(title,desc){return `<div class="heading"><h2>${title}</h2><span class="stepcount">${String(state.step).padStart(2,"0")} / 04</span></div><p class="lead">${desc}</p>`}
function selected(){return `<div class="selbar"><strong>已选服务方向</strong>${state.dirs.map(d=>`<span class="hintbadge">✓ ${DIRS[d].label}</span>`).join("")}</div>`}
function actions(last=false,single=false){return `${state.error?`<div role="alert" class="error">${e(state.error)}</div>`:""}<div class="actions ${single?"single":""}">${single?"":'<button class="btn" type="button" data-action="back">上一步</button>'}<button class="btn primary" type="button" data-action="next">${single?"开始填写资料　→":last?"保存修改":"下一步　→"}</button></div><button class="return" type="button" data-action="${state.step===0?"identity":"role"}">${state.step===0?"返回身份选择":"返回服务方向选择"}</button>`}
function directionPage(){
 return `<div class="intro"><div class="mark">⚑</div><div><strong>第 0 步 · 选择服务方向</strong><p>先选方向，再用 4 步完善资料</p></div></div>
 <div class="heading"><h2>先选择你可提供的服务</h2></div><p class="lead">可多选，同一账号可开通多个方向，资质分别审核。</p>
 ${ORDER.map(d=>{let x=DIRS[d],on=state.dirs.includes(d);return `<button type="button" class="dircard ${on?"selected":""}" data-dir="${d}" aria-pressed="${on}"><img src="${x.icon}" alt=""><div><strong>${x.label}</strong><span class="hintbadge">${d==="bao"?"核验保研经历":d==="exam"?"核验复试能力":"核验竞赛经历"}</span><div class="tags" style="margin-top:6px">${x.tags.map(t=>`<span class="pill">${t}</span>`).join("")}</div></div><span class="check">✓</span></button>`}).join("")}
 ${note("仅申请考研复试指导或竞赛指导时，本科院校、专业等通用学历信息可选填。")}
 <div class="roadmap"><h3>接下来你将填写 4 个步骤</h3><div class="cells">${STEPS.map((t,i)=>`<div><b>0${i+1}</b>${t}</div>`).join("")}</div></div>${actions(false,true)}`;
}
function basicPage(){
 const row={row:true};
 const avatarChoices=["头像 A","头像 B","头像 C"];
 return stepper()+heading("基本信息","共用资料只维护一份，可同时用于多个服务方向。")+selected()+
 `<section class="resume"><span class="upicon" style="font-size:27px;color:var(--brand)" aria-hidden="true">▤</span><div><strong>有现成简历？可辅助预填</strong><small>沿用原项目简历识别入口，识别后请核对</small></div><button type="button" data-action="resume">上传简历 ↑</button></section>`+
 panel(head("◉","公开展示资料")+wrap("basic.avatar","头像",`<div class="avatars"><input class="filehidden" tabindex="-1" id="basic.avatar" type="file" data-file="basic.avatar" data-max="1" accept=".jpg,.jpeg,.png,.webp"><button type="button" class="avatarupload" data-upload="basic.avatar">上传</button>${avatarChoices.map((x,i)=>`<button type="button" class="${val("basic.avatar")===x?"active":""}" data-choice="basic.avatar" data-value="${x}" aria-label="${x}" aria-pressed="${val("basic.avatar")===x}">${["林","周","许"][i]}</button>`).join("")}</div>${(state.files["basic.avatar"]||[]).map(x=>`<small>✓ ${e(fileName(x))}</small>`).join("")}`,{...row,required:true,hint:"建议使用本人清晰照片"})+
 field("basic.name","姓名或昵称",{...row,required:true,placeholder:"请输入对外展示的称呼"})+
 choices("basic.identity","当前身份",["在读本科生","在读研究生","在读博士","毕业生","高校教师","其他"],{...row,required:true})+
 field("basic.tags","核心竞争力词条",{...row,placeholder:"计算机保研、面试辅导（最多3项）"})+
 field("basic.experience","辅导经验",{...row,required:true,options:["暂无正式辅导经历","不足1年","1–2年","2–3年","3–5年","5年以上"]})+
 field("basic.response","常规回复时长",{...row,options:["1小时内","3小时内","当天","1–2天"]})+
 field("basic.mbti","MBTI 人格类型",{...row,options:["INTJ","INTP","ENTJ","ENTP","INFJ","INFP","ENFJ","ENFP","ISTJ","ISFJ","ESTJ","ESFJ","ISTP","ISFP","ESTP","ESFP","不便透露"]})+
 field("basic.strengths","个人特长",{...row,placeholder:"如：科研方法指导、答辩表达"})+
 field("basic.bio","个人简介",{...row,multiline:true,placeholder:"简述学术背景、主要成果与擅长辅导人群"})+
 field("basic.region","所在地区 / 时区",{...row,placeholder:"例如：中国 / UTC+8"})+
 `<div class="private"><p class="captionline">身份核验资料 · 不在市集公开展示</p><p class="note">体验版仅保存在当前浏览器，请使用模拟姓名和联系方式。</p>`+
 field("basic.realName","真实姓名",{...row,required:true,placeholder:"用于身份核验"})+
 field("basic.phone","联系方式",{...row,required:true,type:"tel",placeholder:"用于平台联系与核验"})+`</div>`)+actions();
}
function educationFields(r){
 const o={row:true,required:r};
 return field("edu.school","本科院校",{...o,placeholder:"请输入或选择院校"})+
 field("edu.major","本科专业",{...o,placeholder:"请输入或选择专业"})+
 field("edu.degree","最高学历 / 当前阶段",{...o,options:["本科在读","本科（已毕业）","硕士在读","硕士（已毕业）","博士在读","博士（已毕业）","其他"]})+
 field("edu.destination","升学去向 / 在读院校",{...o,placeholder:"如：保研至浙江大学"})+
 field("edu.year","本科入学 / 毕业年份",{row:true,required:r,placeholder:"如：2021入学 / 2025毕业"})+
 upload("edu.proof","学历证明",{required:r,row:true,hint:"PDF / PNG / JPG，材料仅供审核；本地选择记录"});
}
function recordBlock(kind){
 const label=kind==="summer"?"夏令营":"预推免";
 const base=kind==="summer"?"bao.summer":"bao.pre";
 const statuses=kind==="summer"?S_STATUS:P_STATUS;
 const active=kind==="summer"?isSummerRecord():isPreRecord();
 let result=`<section class="subsection"><h4>${label}${kind==="summer"?"入营情况":"申请与考核情况"}<span class="req"> *</span></h4><p class="note">必须如实选择；未参加不等于未通过。</p>`;
 result+=field(base+".status","经历状态",{required:true,options:statuses});
 if(active){
   const ids=state.records[kind];
   const incomplete=ids.some(id=>["school","major","year","result"].some(f=>!has(`${base}.${id}.${f}`)));
   const overview=ids.map(id=>[val(`${base}.${id}.school`),val(`${base}.${id}.year`),val(`${base}.${id}.result`)].filter(Boolean).join(" · ")).filter(Boolean).join("；");
   result+=`<details class="history-records" ${incomplete?"open":""}><summary>查看 / 编辑 ${ids.length} 条${label}经历</summary>${overview?`<div class="history-overview">${e(overview)}</div>`:""}`;
   result+=state.records[kind].map((id,i)=>{let prefix=base+"."+id;return `<div class="record"><div class="recordhead"><span>${label}经历 ${String(i+1).padStart(2,"0")}</span>${state.records[kind].length>1?`<button type="button" class="textbutton" data-remove-record="${kind}" data-id="${id}">删除</button>`:""}</div>`+
   field(prefix+".school","入营 / 考核院校",{required:true,placeholder:"填写院校及学院"})+
   `<div class="grid2">${field(prefix+".major","申请专业",{required:true,placeholder:"如：计算机科学"})}${field(prefix+".year","年份",{required:true,placeholder:"如：2025"})}</div>`+
   field(prefix+".result",kind==="summer"?"入营后的结果":"考核结果",{required:true,options:kind==="summer"?["已入营，尚未考核","完成考核，未获优营","优秀营员","拟录取 / 待录取","其他结果"]:["未通过","通过，等待录取","拟录取 / 待录取","其他结果"]})+
   upload(prefix+".proof","相关证明",{hint:"入营通知、优营 / 考核结果等，仅审核可见"})+"</div>"}).join("");
   result+=`<button class="addrecord" type="button" data-add-record="${kind}">＋ 添加另一段${label}经历</button></details>`;
 }else if(has(base+".status")){
   result+=`<p class="note">当前状态无需填写入营 / 考核院校。若有申请记录，可在证书与案例中补充。</p>`;
 }
 return result+"</section>";
}
function baoQual(){
 return `<div class="sectionhead"><h4>保研辅导资质</h4><span class="hintbadge">按保研方向审核</span></div><p class="note">本科背景与实际推免经历均需核验。夏令营、预推免分别记录，不再合并为一个单选申请方式。</p>`+
 ((!profile().onboardingV21&&(profile().summerCamp||profile().preAdmission))?`<details class="optional-edu"><summary>查看原版入营经历（仅供重新填写参考）</summary><div class="existing-evidence">夏令营：${e(profile().summerCamp||"未填写")}\n预推免：${e(profile().preAdmission||"未填写")}</div></details>`:"")+
 recordBlock("summer")+recordBlock("pre")+
 `<section class="subsection"><h4>最终保研录取经历<span class="req"> *</span></h4>`+
 field("bao.admitSchool","录取院校 / 学院",{required:true,placeholder:"填写实际录取院校及学院"})+
 `<div class="grid2">${field("bao.admitMajor","录取专业",{required:true,placeholder:"填写实际录取专业"})}${field("bao.admitYear","入学年份",{required:true,placeholder:"如：2025"})}</div>`+
 choices("bao.admitPath","最终录取途径",["夏令营","预推免","九推 / 正式推免","其他"],{required:true})+
 field("bao.cross","是否跨校 / 跨专业",{options:["本校本专业","跨校","跨专业","跨校且跨专业"]})+
 upload("bao.proof","保研录取证明",{required:true,hint:"录取通知、推免系统记录等，仅审核可见"})+
 `</section>`+note("夏令营或预推免未参加可如实填写；不要求两个阶段都成功。对无法核实的经历，不显示平台已核验标签。",true);
}
function examQual(){
 const own=val("exam.path")!=="教学 / 辅导经历";
 return `<div class="sectionhead"><h4>考研复试指导资质</h4><span class="hintbadge">核验复试能力</span></div><p class="note">重点核验与拟提供服务相关的考研或教学辅导经验，不要求本科院校和本科专业。</p>`+
 choices("exam.path","资质依据",["本人考研经历","教学 / 辅导经历"],{required:true})+
 (own?field("exam.school","考研目标 / 录取院校",{required:true,placeholder:"填写实际经历对应的院校"})+
 `<div class="grid2">${field("exam.major","考研专业",{required:true,placeholder:"如：应用经济学"})}${field("exam.year","考试年份",{required:true,placeholder:"如：2025"})}</div>`+
 field("exam.result","复试及录取结果",{required:true,options:["未进入复试","进入复试未录取","复试通过 / 拟录取","已录取","其他（人工审核）"]})+
 `<div class="grid2">${field("exam.initialScore","初试成绩",{placeholder:"如实填写"})}${field("exam.interviewScore","复试成绩 / 排名",{placeholder:"如实填写"})}</div>`+
 upload("exam.proof","考研相关证明",{required:true,hint:"复试通知、成绩单或录取证明，按实际经历提供"}):
 field("exam.teaching","相关教学 / 辅导经历",{required:true,multiline:true,placeholder:"说明任教、复试辅导或专业课教学经历"})+
 field("exam.scope","可核验的辅导方向",{required:true,placeholder:"如：专业课复试、英语面试"})+
 upload("exam.proof","教学或辅导证明",{required:true,hint:"任教、辅导成果等相关证明，转人工审核"}))+
 note("有成绩、排名等对外宣传内容时须另行核验；未录取或非本人考研路径提交后由人工判断是否符合开通条件。",true);
}
function compQual(){
 const mentor=val("comp.path")==="指导学生 / 团队";
 return `<div class="sectionhead"><h4>竞赛指导资质</h4><span class="hintbadge">核验赛事经历</span></div><p class="note">根据所申报的竞赛方向判断是否有实际参赛、项目或指导能力，不要求本科背景。</p>`+
 choices("comp.path","经历类型",["个人参赛 / 项目","指导学生 / 团队"],{required:true})+
 field("comp.event","竞赛 / 项目名称",{required:true,placeholder:"填写真实赛事或项目全称"})+
 field("comp.track","赛事赛道 / 组别",{required:true,placeholder:"如：数学建模本科组"})+
 `<div class="grid2">${field("comp.level","赛事级别",{required:true,options:["国家级","省部级","校级","行业 / 国际赛事","其他项目"]})}${field("comp.year","参赛 / 指导年份",{required:true,placeholder:"如：2024"})}</div>`+
 field("comp.award",mentor?"学生 / 团队成果":"个人获奖 / 项目成果",{required:true,options:["特等奖 / 一等奖","二等奖","三等奖","其他奖项","未获奖（有项目成果）","其他可核验成果"]})+
 field("comp.role",mentor?"本人指导职责":"本人角色与贡献",{required:true,multiline:true,placeholder:mentor?"说明具体指导内容、职责及可核验贡献":"说明本人承担的工作与项目贡献"})+
 upload("comp.proof","竞赛 / 指导证明",{required:true,hint:"证书、项目成果、指导关系等，可提交脱敏材料"})+
 note("本人获奖与指导学生获奖分别记录。指导成果不自动等同个人获奖；无奖项的项目成果由人工评估。",true);
}
function qualificationPage(){
 const r=requiredEdu();
 const selectedTab=state.dirs.includes(state.tab)?state.tab:state.dirs[0];
 state.tab=selectedTab;
 return stepper()+heading("学历与资质","共享学历信息按方向确定必填项，服务资质分方向提交审核。")+selected()+
 (r?panel(head("▤","通用学历信息","保研方向必填")+`<p class="note">因已选择保研辅导，以下核心学历字段必填；其他方向共享已填写资料，不重复录入。</p>`+educationFields(true)):
 `<details class="optional-edu"><summary>通用学历信息（全部选填）</summary><p class="note">当前未选择保研辅导，可跳过本区直接填写服务资质。</p>${educationFields(false)}</details>`)+
 panel(head("◇","服务资质","分别审核")+
 `<div class="qualnav" role="group" aria-label="选择资质表单">${state.dirs.map(d=>`<button type="button" class="${d===selectedTab?"active":""}" data-tab="${d}" aria-pressed="${d===selectedTab}">${DIRS[d].label}</button>`).join("")}</div><section class="qualblock">${selectedTab==="bao"?baoQual():selectedTab==="exam"?examQual():compQual()}</section>`+
 (state.dirs.length>1?'<p class="note">请填写全部已选方向的资质；切换栏目时保留草稿。</p>':""))+actions();
}
function abilityPage(){
 return stepper()+heading("服务能力","写明各方向可以提供的具体辅导、典型服务及接单偏好。")+selected()+
 panel(head("◇","可提供的核心能力","可多选")+
 state.dirs.map(d=>`<div class="ability"><div class="a-head"><img src="${DIRS[d].icon}" alt=""><strong>${DIRS[d].label}</strong></div><div class="chips" role="group" aria-label="${DIRS[d].label}能力">${DIRS[d].skills.map(s=>`<button type="button" class="chip ${state.skills[d].includes(s)?"active":""}" data-skill-dir="${d}" data-skill="${e(s)}" aria-pressed="${state.skills[d].includes(s)}">${e(s)}</button>`).join("")}</div></div>`).join("")+
 `<p class="note">这里只选择已申请方向的服务能力；新增服务方向请返回第0步补齐资质。</p>`)+
 panel(field("ability.description","服务内容与能力补充说明",{multiline:true,placeholder:"例如：项目经历梳理、简历优化、竞赛答辩及复试问答等"})+
 field("ability.preference","接单条件 / 偏好说明",{multiline:true,placeholder:"例如：优先接收计算机相关方向；更倾向长期规划类辅导"})+
 field("ability.capacity","每周可同时接待人数",{options:["暂不接单","1人","2–3人","4–5人","6人及以上"]}))+
 note("仅审核通过的方向可以正式提供对应服务；能力标签不代表平台已经核验。")+actions();
}
function certificatePage(){
 return stepper()+heading("证书与案例","补充核验材料与过往案例，提升服务可信度。")+
 panel(head("◇","核验材料","补充资质与能力佐证")+
 field("cert.personal","本人获奖 / 科研 / 竞赛成果",{multiline:true,placeholder:"例如：本人获省级二等奖、参与校级科研项目"})+
 field("cert.student","指导学生 / 团队成果",{multiline:true,placeholder:"例如：指导某团队获得省级奖项，请注明本人职责"})+
 field("cert.honors","荣誉与证书说明",{multiline:true,placeholder:"如英语等级、专业技能证书及获得时间"})+
 upload("cert.files","获奖 / 英语 / 技能证书",{multiple:true,max:6,hint:"支持 PDF / PNG / JPG，最多6份，10MB / 份"}))+
 panel(head("☆","案例经验","脱敏后可展示")+
 field("case.background","曾服务对象背景（请脱敏）",{multiline:true,placeholder:"例如：某高校大二学生，计划申请保研"})+
 field("case.count","历史辅导人数（个人申报）",{options:["暂无","1–5人","6–10人","11–30人","30人以上"]})+
 field("case.experience","个人辅导经验",{multiline:true,placeholder:"说明真实辅导经验与主要方向"})+
 field("case.typical","典型服务案例（请脱敏）",{required:true,multiline:true,hint:"可填1–3个案例；无案例如实填写“暂无案例”",placeholder:"背景、具体辅导内容、实际结果；无案例可填写暂无案例"}))+
 note("本人获奖与指导学生获奖须分开填写。证明材料只用于审核；仅审核通过的事实可标记为已核验，其余为个人自述。")+actions(true);
}

function pageMarkup(){
 const pages=[directionPage,basicPage,qualificationPage,abilityPage,certificatePage];
 if(state.completed){
   return `<section class="success"><div class="big">✓</div><h2>服务者资料已保存</h2><p class="lead">已保存至当前设备。各服务方向的正式审核需接入平台服务；资料完整不代表审核通过。</p>${selected()}<div class="reviewline">${state.dirs.map(d=>`<span class="reviewstatus">${DIRS[d].label} · ${profile().reviewByDirection?.[d]?.status==="verified"?"已核验":profile().reviewByDirection?.[d]?.status==="rejected"?"待补充":"待审核"}</span>`).join("")}</div><button class="btn primary" type="button" data-action="finish">进入服务者个人中心</button><button class="btn" type="button" data-action="edit">返回修改</button></section>`;
 }
 return pages[state.step]()+`<div class="draftstatus ${storageFailed||storageReadFailed?"failed":""}" role="status">${storageReadFailed?"本地草稿无法读取，请保留原数据并检查浏览器存储。":storageFailed?"草稿未能保存，请检查本地存储。":"草稿保存在当前设备"}</div><p class="previewline">本地体验 · 证明材料仅记录文件信息，未上传至平台；真实审核以平台结果为准。</p>`;
}
function paint(){const app=root();if(app)app.innerHTML=pageMarkup()}
function scrollTop(){const a=scrollArea();if(a)a.scrollTop=0;}
function setError(key,message,tab,step){
 if(Number.isInteger(step))state.step=step;
 if(tab)state.tab=tab;
 state.error=message;state.badKey=key;persist();paint();
 const app=root(),node=document.getElementById(key);
 if(node&&app?.contains(node)){
   for(let p=node.parentElement;p&&p!==app;p=p.parentElement)if(p.tagName==="DETAILS")p.open=true;
   const target=node.type==="file"?[...app.querySelectorAll("[data-upload]")].find(x=>x.dataset.upload===key):node;
   target?.focus({preventScroll:true});target?.scrollIntoView({block:"center"});
 }else app?.querySelector(".error")?.scrollIntoView({block:"center"});
 return false;
}
function showProblem(problem){return setError(problem.key,problem.message,problem.tab,problem.step)}
function goStep(step){
 state.step=step;state.error="";state.badKey="";state.completed=false;persist();paint();scrollTop();
}
function refreshKeepFocus(el){
 const selectors=["data-choice","data-tab","data-dir","data-skill","data-key"];
 const s=selectors.find(x=>el.hasAttribute(x)),v=s?el.getAttribute(s):"",extra=el.dataset.value;
 const y=scrollArea()?.scrollTop||0;persist();paint();
 if(scrollArea())scrollArea().scrollTop=y;
 if(s)[...root().querySelectorAll("["+s+"]")].find(n=>n.getAttribute(s)===v&&(!extra||n.dataset.value===extra))?.focus({preventScroll:true});
}
function saveFinal(){
 const err=R.validateAll(state);if(err)return showProblem(err);
 if(!persist())return setError("","草稿保存失败，请检查设备存储后重试。");
 const previous=profile(),beforeOwner=owner;
 let payload;try{payload=R.project(state,previous)}catch(error){return setError("",error.message)}
 if(!T.persistMentor(payload))return setError("","资料暂时无法保存，请检查设备存储后重试。");
 // The account identity may change on first registration. Clear only the submitted draft.
 try{localStorage.removeItem(keyFor(beforeOwner));localStorage.removeItem(keyFor(identity()));}catch(_){}
 owner=identity();state={...R.normalize(state),step:4,error:"",badKey:"",completed:true};
 paint();scrollTop();toast("服务者资料已保存，方向资质待审核");
}
function active(el){return !!root()&&root().contains(el)&&sameOwner()}
document.addEventListener("input",ev=>{
 const el=ev.target;if(!active(el)||!el.dataset.key)return;
 state.values[el.dataset.key]=el.value;persist();
});
document.addEventListener("change",ev=>{
 const el=ev.target;if(!active(el))return;
 if(el.dataset.file){
   const k=el.dataset.file,max=Number(el.dataset.max)||1;
   const incoming=[...el.files];if(!incoming.length)return;
   let selected;try{selected=incoming.map(f=>R.fileMeta(f,el.accept))}catch(error){setError(k,error.message);return}
   const all=max===1?selected:[...(state.files[k]||[]),...selected];
   if(all.length>max){setError(k,`最多选择${max}份文件。`);return}
   state.files[k]=all;
   if(k==="basic.avatar")state.values["basic.avatar"]="";
   state.error="";state.badKey="";persist();paint();return;
 }
 if(el.dataset.key&&el.tagName==="SELECT"){
   state.values[el.dataset.key]=el.value;
   if(["bao.summer.status","bao.pre.status"].includes(el.dataset.key))refreshKeepFocus(el);else persist();
 }
});
document.addEventListener("click",ev=>{
 const b=ev.target.closest("button");if(!b||!active(b))return;
 const a=b.dataset.action;
 if(a==="back"){goStep(Math.max(0,state.step-1));return}
 if(a==="identity"){persist();go("#/choose");return}
 if(a==="role"){goStep(0);return}
 if(a==="resume"){persist();go("#/mentorAuth");return}
 if(a==="edit"){goStep(4);return}
 if(a==="finish"){state=null;go("#/mentorMe");return}
 if(a==="next"){
   const problem=R.validateStep(state,state.step);if(problem){showProblem(problem);return}
   if(state.step===4)saveFinal();else goStep(state.step+1);return;
 }
 if(b.dataset.dir){
   const d=b.dataset.dir;if(!ORDER.includes(d))return;
   state.dirs=state.dirs.includes(d)?state.dirs.filter(x=>x!==d):ORDER.filter(x=>[...state.dirs,d].includes(x));
   state.error="";state.badKey="";refreshKeepFocus(b);return;
 }
 if(b.dataset.tab){state.tab=b.dataset.tab;state.error="";state.badKey="";refreshKeepFocus(b);return}
 if(b.dataset.choice){
   const k=b.dataset.choice,old=val(k);state.values[k]=b.dataset.value;
   if(k==="basic.avatar")state.files[k]=[];
   if(old&&old!==b.dataset.value&&["exam.path","comp.path"].includes(k)){
     const fileKey=k.split(".")[0]+".proof";
     if(state.files[fileKey]?.length){state.files[fileKey]=[];toast("资质依据已切换，请重新选择对应证明");}
   }
   state.error="";state.badKey="";refreshKeepFocus(b);return;
 }
 if(b.dataset.skillDir){const d=b.dataset.skillDir,s=b.dataset.skill;if(!state.dirs.includes(d))return;
   state.skills[d]=state.skills[d].includes(s)?state.skills[d].filter(x=>x!==s):[...state.skills[d],s];refreshKeepFocus(b);return;
 }
 if(b.dataset.upload){document.getElementById(b.dataset.upload)?.click();return}
 if(b.dataset.removeFile){const k=b.dataset.removeFile;state.files[k]?.splice(Number(b.dataset.index),1);persist();paint();return}
 if(b.dataset.addRecord){const k=b.dataset.addRecord,ids=state.records[k];if(ids.length>=10){toast("每阶段最多记录10段经历");return}ids.push(Math.max(...ids)+1);persist();paint();return}
 if(b.dataset.removeRecord){const k=b.dataset.removeRecord,id=Number(b.dataset.id);
   if(state.records[k].length>1){state.records[k]=state.records[k].filter(x=>x!==id);const prefix=`bao.${k}.${id}.`;for(const obj of [state.values,state.files])for(const k of Object.keys(obj))if(k.startsWith(prefix))delete obj[k];persist();paint()}return;
 }
});
PAGES.mentorProfile=function(){
 if(T.role!=="mentor")return '<div class="page">请切换至服务者身份后填写资料。</div>';
 try{ensureState();return `<div class="page tl-registration" id="tl-provider-onboarding">${pageMarkup()}</div>`}
 catch(error){return `<div class="page tl-registration" id="tl-provider-onboarding"><div class="error" role="alert">暂时无法读取服务者资料，请刷新后重试。</div></div>`;}
};
NAV.mentorProfile={title:"服务者资料"};
PAGES.mentorQualifications=PAGES.mentorProfile;
NAV.mentorQualifications=NAV.mentorProfile;
const originalBack=back;
back=function(){
 if(root()&&T.role==="mentor"&&state&&sameOwner()){
   if(state.completed){state=null;return go("#/mentorMe")}
   if(state.step>0)return goStep(state.step-1);
   persist();return go(store.auth()&&store.profile().registered?"#/mentorMe":"#/choose");
 }
 return originalBack();
};
// v12 account hydration calls this hook when identities change. Persisted per-account drafts survive.
window.tlV8ResetMentorStep=function(){state=null;owner=""};
window.tlStartMentorRegistration=function(){go("#/mentorProfile")};
window.tlV8ApplyParsedMentor=function(silent){
 try{
   ensureState();const f=window.__TLV5?.getState().mentor.fields||{};
   const map={name:"basic.name",mbti:"basic.mbti",school:"edu.school",major:"edu.major",destination:"edu.destination",specialty:"basic.strengths",certificates:"cert.honors",services:"ability.description",servedTypes:"case.background",served:"case.count",experience:"case.experience",cases:"case.typical",achievements:"cert.personal"};
   let changed=0;
   for(const [old,key] of Object.entries(map))if(typeof f[old]==="string"&&f[old].trim()&&!val(key).trim()){
     state.values[key]=f[old].slice(0,2000);changed++;
   }
   // Parsed summer/pre-admission text is retained in the original intake; the user must select actual statuses.
   persist();if(root())paint();if(!silent)toast(changed?"已填入识别结果，请逐项核对":"暂未识别到可补充字段，请手动填写");
 }catch(_){if(!silent)toast("暂时无法整理简历，请手动填写")}
};
const oldRender=render;
render=function(){oldRender();if(root())document.getElementById("tabbar")?.classList.add("hidden");};
if(T.role==="mentor"&&["mentorProfile","mentorQualifications"].includes(location.hash.split("/")[1]))render();
})();
