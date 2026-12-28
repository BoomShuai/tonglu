/* 同路学生资料 UI2.2 精简版，集成原项目 PAGES / Hash 路由 / V5简历及本地档案。 */
(function(){
"use strict";
const R=window.TongluStudentProfileRules,T=window.__TL,V5=window.__TLV5,V4=window.__TLV4;
if(!R||!T||!V5)return;
const KEY="tonglu-student-profile-v22-draft";
const ROUTES=["basic","school","contest","research"];
const TITLES=["基本信息","学业与目标","获奖与竞赛","科研与项目"];
const TAB_LABEL={common:"通用资料",bao:"保研升学",prep:"初试准备",exam:"复试与调剂",science:"科研提升",comp:"竞赛提升"};
const LABELS={nickname:"姓名 / 昵称",grade:"当前年级",school:"本科院校",major:"本科专业",rank:"专业名次",rankTotal:"专业总人数",rankNote:"原有排名说明","award.note":"获奖及竞赛经历","research.direction":"研究方向","research.note":"科研经历","bao.school":"升学意向院校","bao.major":"升学意向专业"};
const MATERIALS=[["transcript","本科成绩单"],["ranking","排名证明"],["english","英语成绩证明"],["exam","考研初试成绩单"],["interview","复试通知"],["award","竞赛获奖证书"],["research","科研与项目材料"]];
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const oldPage=PAGES.profile,oldAction=actionbar,oldBack=back,oldChoose=window.v5ChooseFiles;
let s=null,error=null,storageFailed=false,readFailed=false,review={},selectedReview=[],detail="",detailReturn="",returnRoute="basic",id=100;
const route=()=>location.hash.split("/")[1]||"";
const sub=()=>location.hash.split("/")[2]||"basic";
const root=()=>document.getElementById("tl-student-profile");
const isStudent=()=>T.role==="student";
const v=k=>s?.v[k]??"";
const has=k=>String(v(k)).trim()!=="";
const currentStep=()=>Math.max(1,ROUTES.indexOf(sub())+1);
function load(){
 if(s)return;
 let raw=null;try{raw=JSON.parse(localStorage.getItem(KEY)||"null");if(raw!==null&&(!raw||typeof raw!=="object"||Array.isArray(raw)))throw Error();}catch(_){readFailed=true;}
 s=R.fromLegacy(T.bg,V5.getState().student.fields||{},raw);
 id=Math.max(100,...s.awards,...s.projects,...s.extraEnglish,...s.subjects.map(x=>x.id));
}
function draft(){
 try{if(readFailed)throw Error();localStorage.setItem(KEY,JSON.stringify(R.normalize(s)));storageFailed=false;}catch(_){storageFailed=true;}
 const el=root()?.querySelector(".sp-status");
 if(el)el.textContent=storageFailed?"草稿未能保存，请检查本地存储。":"草稿保存在当前设备";
 return !storageFailed;
}
function heading(title,desc,step=0){return `<div class="sp-heading"><h2 tabindex="-1">${esc(title)}</h2>${step?`<span class="sp-no">0${step} / 04</span>`:""}</div><p class="sp-desc">${esc(desc)}</p>`}
function stepper(n){return `<nav class="sp-steps" aria-label="资料填写进度">${TITLES.map((x,i)=>`<button type="button" class="sp-step ${n===i+1?"active":n>i+1?"done":""}" data-sp-step="${i+1}" ${n===i+1?'aria-current="step"':""}><b>${n>i+1?"✓":"0"+(i+1)}</b><span>${esc(x)}</span></button>`).join("")}</nav>`}
function card(inner){return `<section class="sp-card">${inner}</section>`}
function head(t,tag=""){return `<div class="sp-head"><h3>${esc(t)}</h3>${tag}</div>`}
const note=t=>`<span class="sp-note">${esc(t)}</span>`;
const callout=t=>`<div class="sp-callout">${esc(t)}</div>`;
const link=(action,t)=>`<button type="button" class="sp-link" data-sp-action="${esc(action)}">${esc(t)}</button>`;
const line=()=>'<div class="sp-line"></div>';
const grid=(a,b)=>`<div class="sp-grid">${a}${b}</div>`;
const wrap=(label,inner,optional=false)=>`<div class="sp-field"><span class="sp-label">${esc(label)}${optional?'<span class="sp-optional">选填</span>':""}</span>${inner}</div>`;
function control(k,o={}){
 const a=`id="sp-${esc(k)}" data-sp-key="${esc(k)}" ${o.required?'aria-required="true"':""} ${error?.key===k?'aria-invalid="true"':""}`;
 const p=esc(o.placeholder||"");
 if(o.options){const options=[...o.options];if(has(k)&&!options.includes(v(k)))options.push(v(k));return `<select ${a}><option value="">${p||"请选择"}</option>${options.map(x=>`<option value="${esc(x)}" ${v(k)===x?"selected":""}>${esc(x)}</option>`).join("")}</select>`}
 if(o.rows)return `<textarea ${a} rows="${o.rows}" maxlength="2000" placeholder="${p}">${esc(v(k))}</textarea>`;
 return `<input ${a} type="${o.type||"text"}" ${o.mode?`inputmode="${o.mode}"`:""} maxlength="180" value="${esc(v(k))}" placeholder="${p}" autocomplete="off">`;
}
function field(k,l,o={}){return `<div class="${o.line?"sp-formline":"sp-field"}"><label class="sp-label" for="sp-${esc(k)}">${esc(l)}${o.required?'<span class="sp-required">*</span>':o.optional?'<span class="sp-optional">选填</span>':""}</label>${control(k,o)}</div>`}
function pair(a,b,l,p1,p2){return wrap(l,`<div class="sp-pair"><div><input aria-label="${esc(p1)}" id="sp-${esc(a)}" data-sp-key="${esc(a)}" value="${esc(v(a))}" inputmode="decimal" placeholder="${esc(p1)}" ${error?.key===a?'aria-invalid="true"':""}></div><span>/</span><div><input aria-label="${esc(p2)}" id="sp-${esc(b)}" data-sp-key="${esc(b)}" value="${esc(v(b))}" inputmode="decimal" placeholder="${esc(p2)}"></div></div>`,true)}
function chips(items,selected,kind,key="",goal=false){
 return `<div class="${goal?"sp-goals":"sp-chips"}" role="group" aria-label="${goal?"主要目标":"选项"}">${items.map(x=>`<button type="button" class="sp-chip ${selected.includes(x)?"active":""}" data-sp-${kind}="${esc(x)}" ${key?`data-sp-choice-key="${esc(key)}"`:""} aria-pressed="${selected.includes(x)}">${goal?'<i class="sp-check" aria-hidden="true">✓</i>':selected.includes(x)?"✓ ":""}${esc(x)}</button>`).join("")}</div>`;
}
function choices(k,l,items){return wrap(l,chips(items,[v(k)],"choice",k),true)}
function basic(){
 return stepper(1)+heading("基本信息","填写年级与目标，其他资料可日后完善。",1)+
 `<div class="sp-banner sp-row"><div class="sp-grow"><strong>有现成简历？可辅助预填</strong><small class="sp-note">核对后填入，不直接覆盖已有资料</small></div>${link("resume","上传简历 ›")}</div>`+
 card(field("nickname","姓名 / 昵称",{optional:true,placeholder:"请输入称呼"})+field("grade","当前年级",{required:true,options:R.GRADES})+
 `<div class="sp-field"><span class="sp-label">主要目标 <span class="sp-required">*</span><span class="sp-optional">（可多选）</span></span>${chips(R.GOALS,s.goals,"goal","",true)}</div>`+
 field("needs","具体诉求",{optional:true,rows:2,placeholder:"例如：想了解目标院校复试形式。"}));
}
function academicHead(){
 let available=R.tabs(s);if(!available.includes(s.tab))s.tab=R.primaryTab(s);
 return stepper(2)+heading("学业与目标","按目标补充，暂不确定的内容可跳过。",2)+
 (available.length>2?`<nav class="sp-tabs" aria-label="资料分区">${available.map(x=>`<button type="button" data-sp-tab="${x}" class="${s.tab===x?"active":""}" aria-pressed="${s.tab===x}">${TAB_LABEL[x]}</button>`).join("")}</nav>`:"");
}
function commonSummary(){
 return card(`<div class="sp-row"><div class="sp-grow"><b>当前院校与专业</b><span class="sp-optional">选填</span><div class="sp-note">${esc([v("school"),v("major")].filter(Boolean).join(" · ")||"尚未填写，可稍后补充")}</div></div>${link("common","修改 ›")}</div>`);
}
function common(){
 return card(head("当前院校",note("选填"))+field("school","本科院校",{placeholder:"请输入院校"})+field("major","本科专业",{placeholder:"请输入专业"}))+
 card(head("学业成绩",note("选填"))+grid(field("rank","专业名次",{mode:"numeric",placeholder:"名次"}),field("rankTotal","专业总人数",{mode:"numeric",placeholder:"总人数"}))+`<div class="sp-metric" id="sp-ratio">排名比例：${R.rankRatio(s)}</div>`+
 (has("rankNote")?field("rankNote","原有成绩 / 排名说明",{optional:true}):"")+line()+grid(field("gpa","平均绩点",{mode:"decimal",placeholder:"实际绩点"}),field("gpaScale","绩点满分",{mode:"decimal",placeholder:"如 4.00"})))+
 card(head("英语成绩",note("选填"))+grid(field("cet4","英语四级",{mode:"numeric",placeholder:"暂无 / 未知"}),field("cet6","英语六级",{mode:"numeric",placeholder:"暂无 / 未知"}))+
 s.extraEnglish.map((i,j)=>grid(field(`eng.${i}.name`,"考试名称",{placeholder:"如 TOEFL"}),field(`eng.${i}.score`,"实际成绩"))+`<button type="button" class="sp-link" data-sp-delete="extraEnglish" data-sp-id="${i}">移除第 ${j+1} 项</button>`).join("")+link("addenglish","＋ 添加其他英语成绩"))+
 link("attachments","补充附件（选填） ›");
}
function bao(){
 return commonSummary()+card(head("学业成绩",link("common","更多成绩 ›"))+
 grid(field("rank","专业名次",{mode:"numeric",placeholder:"名次"}),field("rankTotal","专业总人数",{mode:"numeric",placeholder:"总人数"}))+
 `<div class="sp-metric" id="sp-ratio">排名比例：${R.rankRatio(s)}</div>`+line()+
 grid(field("gpa","平均绩点",{mode:"decimal",placeholder:"实际绩点"}),field("gpaScale","绩点满分",{mode:"decimal",placeholder:"如 4.00"}))+
 field("cet6","英语六级",{mode:"numeric",placeholder:"暂无 / 未知"}))+
 card(head("目标院校（意向）",note("选填"))+
 field("bao.school","目标院校 / 地区",{line:true,placeholder:"暂无明确目标"})+field("bao.major","目标专业",{line:true,placeholder:"暂未确定"})+
 field("bao.degree","学位类型",{line:true,options:["学硕","专硕","直博","未确定"]})+
 field("bao.cross","跨专业意向",{line:true,options:["是","否","尚未确定"]})+
 `<details class="sp-details"><summary>补充保研诉求</summary>${field("bao.needs","目前希望获得的帮助",{rows:2,placeholder:"如院校定位、夏令营与预推免准备"})}</details>`)+link("attachments","补充附件（选填） ›");
}
function prep(){
 return commonSummary()+card(head("初试备考",note("报考意向"))+
 field("prep.school","意向院校",{line:true,placeholder:"学校或地区"})+
 field("prep.major","意向专业",{line:true,placeholder:"专业或代码"})+
 field("prep.year","考试年份",{line:true,mode:"numeric",placeholder:"例如：2027"})+
 field("prep.subjects","备考科目",{placeholder:"例如：政治、英语一、数学一、专业课"})+
 choices("prep.stage","当前进度",["择校中","基础复习","强化训练","冲刺模拟"])+
 field("prep.needs","希望获得的帮助",{rows:2,placeholder:"例如：安排复习计划、梳理专业课重点"}))+
 callout("这里记录备考意向，不会改动已填的第一志愿和调剂意向。");
}
function science(){
 return commonSummary()+card(head("科研提升",note("选填"))+
 field("research.direction","感兴趣的研究方向",{placeholder:"例如：计算机视觉"})+
 choices("research.stage","当前阶段",["探索方向","文献阅读","实验与分析","论文写作"])+
 field("research.needs","希望获得的帮助",{rows:3,placeholder:"例如：确定选题、理解研究方法或复盘实验结果"}))+
 callout("研究方向会带到第 4 步，已有项目和论文经历可以在那里补充。");
}
function exam(){
 const stage=v("exam.stage"),scored=R.SCORED.includes(stage);
 const schoolLabel=stage===R.STAGES[0]||!stage?"报考院校（待确认）":"第一志愿院校";
 let h=commonSummary()+card(head("考研报考信息",note("重点关注"))+
 field("exam.school",schoolLabel,{line:true,placeholder:"请填写院校"})+field("exam.major","报考专业",{line:true,placeholder:"专业或代码"})+field("exam.stage","当前考研阶段",{line:true,options:R.STAGES})+
 line()+`<div class="sp-row"><span class="sp-note sp-grow">${esc([v("exam.college"),v("exam.year"),v("exam.degree")].filter(Boolean).join(" · ")||"学院、年份、学位类型")}</span>${link("exam-extra","修改 ›")}</div>`);
 if(stage==="准备调剂"||s.goals.includes("考研调剂"))h+=card(head("调剂意向",link("adjust","填写 ›"))+`<div class="sp-note">${esc(v("adjust.school")||"保留第一志愿，单独记录调剂意向")}</div>`);
 h+=scored?card(head("初试成绩",link("scores","各科成绩 ›"))+pair("exam.total","exam.full","初试总分 / 满分","实际总分","实际满分")+
 `<div class="sp-row"><span class="sp-note">初试排名：${esc(has("exam.rank")?[v("exam.rank"),v("exam.rankTotal")].filter(Boolean).join(" / "):"暂未填写")}</span>${link("scores","补充 ›")}</div>`):
 card(head("初试成绩",note("可稍后补充"))+`<div class="sp-note">${stage===R.STAGES[1]?"成绩尚未公布，无需填写。":stage===R.STAGES[0]?"初试准备中，成绩公布后再补充。":"请选择当前阶段，未出分可直接继续。"}</div>`);
 h+=card(head("复试准备",link("exam-extra","补充 ›"))+`<div class="sp-note" style="margin-bottom:8px">复试时间：${esc(v("exam.date")||"尚未确定")}</div>`+
 chips(R.HELP.slice(0,4),s.help,"help"));
 return h+link("attachments","补充成绩单 / 复试通知（选填） ›");
}
function comp(){
 return commonSummary()+card(head("目标赛事",note("选填"))+field("comp.event","赛事 / 项目名称",{placeholder:"例如：数学建模竞赛"})+
 field("comp.track","赛道或方向",{placeholder:"例如：高教主赛道"})+
 choices("comp.stage","当前准备阶段",["尚未确定","正在组队","项目推进中","准备答辩"])+
 field("comp.needs","希望获得的帮助",{rows:2,placeholder:"如赛事选择、项目梳理、模拟答辩"}))+
 callout("不需要填写无关的升学信息，已有竞赛经历可在下一步补充。");
}
function academic(){
 const views={common,bao,prep,exam,science,comp};
 return academicHead()+(s.goals.includes("暂不明确")?callout("还没想好方向也可以建档。这里仅展示通用资料，之后可随时修改目标。"):"")+(views[s.tab]||common)();
}
function recordCard(kind,i,index){
 const k=`${kind}.${i}.`;
 return card(`<div class="sp-head"><span class="sp-record">${kind==="award"?"经历":"项目经历"} ${String(index+1).padStart(2,"0")}</span><button type="button" class="sp-link" data-sp-delete="${kind==="award"?"awards":"projects"}" data-sp-id="${i}">移除</button></div>`+
 (kind==="award"?field(k+"name","竞赛 / 奖项名称",{placeholder:"请输入名称"})+
 grid(field(k+"level","赛事级别",{options:["校级","省级","国家级","国际级","其他 / 不适用"]}),field(k+"result","获奖情况",{options:["特等奖 / 一等奖","二等奖","三等奖","其他奖项","参赛未获奖","正在参赛","其他荣誉"]}))+
 field(k+"time","参与时间",{placeholder:"例如：2025年9月"})+field(k+"role","个人角色与贡献",{rows:2,placeholder:"描述实际完成的工作"}):
 field(k+"name","项目 / 论文名称",{placeholder:"请输入项目或论文名称"})+
 grid(field(k+"type","项目类型",{options:["课程项目","大创项目","实验室科研","自主研究","论文","企业实践","其他"]}),field(k+"role","个人角色",{placeholder:"负责人 / 团队成员"}))+
 field(k+"contribution","具体工作与个人贡献",{rows:2,placeholder:"描述实际承担的工作"})+field(k+"result","目前进展与成果",{optional:true,placeholder:"例如：进行中、已结项"})));
}
function extraNote(k,label){return `<details class="sp-details" ${has(k)?"open":""}><summary>${esc(label)}（选填）</summary>${field(k,"补充说明",{rows:3})}</details>`}
function awards(){
 return stepper(3)+heading("获奖与竞赛","记录真实竞赛、奖项与个人贡献。",3)+
 (s.awards.length?s.awards.map((x,i)=>recordCard("award",x,i)).join(""):card('<div class="sp-empty"><strong>暂无已添加经历</strong>参赛未获奖、正在参赛也可以记录。</div>'))+
 `<button class="sp-add" type="button" data-sp-action="addaward">＋ 添加一段经历</button>`+extraNote("award.note","其他荣誉或补充说明")+
 link("attachments","补充获奖证书（选填） ›");
}
function projects(){
 return stepper(4)+heading("科研与项目","记录研究兴趣、项目经历与成果。",4)+card(field("research.direction","感兴趣的研究方向",{optional:true,placeholder:"例如：机器学习与计算机视觉"}))+
 (s.projects.length?s.projects.map((x,i)=>recordCard("project",x,i)).join(""):card('<div class="sp-empty"><strong>暂无已添加项目</strong>没有科研经历也可以正常保存。</div>'))+
 `<button class="sp-add" type="button" data-sp-action="addproject">＋ 添加项目 / 论文经历</button>`+extraNote("research.note","其他科研或项目经历")+
 link("attachments","补充项目材料（选填） ›");
}
function scores(){
 const sum=R.scoreSummary(s);
 return heading("初试成绩","按实际考试科目填写，未知数据可留空。")+
 card(head("初试总分")+pair("exam.total","exam.full","总分 / 满分","实际总分","实际满分")+line()+
 head("各科成绩",note("可增删"))+`<div class="sp-score-row sp-note"><span>考试科目</span><span>得分</span><span>满分</span><span></span></div>`+
 s.subjects.map(x=>`<div class="sp-score-row">${["name","score","max"].map((p,i)=>`<input data-sp-subject="${x.id}" data-sp-prop="${p}" aria-label="${["考试科目","得分","满分"][i]}" ${i?'inputmode="decimal"':""} value="${esc(x[p])}" placeholder="${["科目","得分","满分"][i]}">`).join("")}<button class="sp-remove" type="button" data-sp-delete="subjects" data-sp-id="${x.id}" aria-label="删除该科目">×</button></div>`).join("")+
 `<button type="button" class="sp-add" data-sp-action="addsubject">＋ 添加考试科目</button><div id="sp-score-summary" class="sp-note ${sum.mismatch?"sp-warning":""}">${esc(sum.text)}</div>`)+
 card(pair("exam.rank","exam.rankTotal","初试排名","名次","排名总人数"))+link("attachments","补充成绩证明（选填） ›");
}
function examExtra(){
 return heading("补充复试信息","可根据实际情况补充，无需一次填完。")+
 card(field("exam.college","报考学院",{placeholder:"请输入学院"})+grid(field("exam.year","报考年份",{mode:"numeric",placeholder:"例如：2027"}),field("exam.degree","学位类型",{options:["学硕","专硕","未确定"]}))+
 field("exam.date","复试时间",{optional:true,type:"date"})+wrap("希望获得的帮助",chips(R.HELP,s.help,"help"),true)+field("exam.difficulty","目前遇到的困难",{optional:true,rows:3,placeholder:"例如：不了解目标院校复试考核方式"}));
}
function adjust(){
 return heading("调剂意向","第一志愿信息单独保留，不会被覆盖。")+
 card(head(!v("exam.stage")||v("exam.stage")===R.STAGES[0]?"报考意向":"第一志愿",note("原报考记录"))+`<div class="sp-note">${esc([v("exam.school"),v("exam.major")].filter(Boolean).join(" · ")||"尚未填写")}</div>`)+
 card(field("adjust.school","意向院校",{optional:true})+field("adjust.region","地区偏好",{optional:true})+field("adjust.major","可接受专业范围",{optional:true})+
 choices("adjust.degree","学位类型",["学硕","专硕","均可","未确定"])+field("adjust.needs","具体需求",{optional:true,rows:2}));
}
function attachments(){
 return heading("补充附件","全部选填，可日后补充。")+
 callout("仅在本浏览器记录文件名、类型和大小，不上传原件。支持 PDF、图片、DOCX、TXT 和 MD，每份不超过 10 MB。")+
 card(MATERIALS.map(([k,t])=>`<div class="sp-row"><div class="sp-grow"><b>${esc(t)}</b><div class="sp-note">${esc(s.files[k]?.name||"尚未选择")}</div></div><input class="sp-file" type="file" id="sp-file-${k}" data-sp-file="${k}" accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.txt,.md" tabindex="-1"><button type="button" class="sp-link" data-sp-pick="${k}">${s.files[k]?"替换":"添加"}</button>${s.files[k]?`<button class="sp-link" type="button" data-sp-remove-file="${k}">移除</button>`:""}</div>${line()}`).join(""));
}
function resumeReview(){
 const entries=Object.entries(review);
 return heading("核对简历信息","勾选需要的内容，确认后只填入空白字段。")+
 (entries.length?card(entries.map(([k,val])=>`<div class="sp-reviewrow"><input type="checkbox" data-sp-review-check="${esc(k)}" aria-label="采用${esc(LABELS[k]||k)}" ${selectedReview.includes(k)?"checked":""} ${has(k)?"disabled":""}><div><label class="sp-label" for="sp-review-${esc(k)}">${esc(LABELS[k]||k)} ${has(k)?'<span class="sp-optional">保留原值</span>':""}</label><input id="sp-review-${esc(k)}" data-sp-review="${esc(k)}" value="${esc(val)}" ${has(k)?"disabled":""}></div></div>`).join("")):
 card('<div class="sp-empty">暂无可识别的字段，可返回手动填写。</div>'))+
 callout("简历识别内容需人工核对；不会自动选择主要目标或把意向院校当成已报考院校。");
}
function success(){
 const row=(name,action,title)=>`<div class="sp-row"><b>${name}</b>${link(action,title+" ›")}</div>`;
 return heading("完成建档","")+
 `<section class="sp-success"><div class="mark">✓</div><h2>资料已保存</h2><p class="sp-note">你可以先使用同路，之后随时完善。</p></section>`+
 card(head("后续可补充",note("均为选填"))+
 row("学业成绩与考研信息","edit-school","继续完善")+
 row("竞赛与获奖","edit-contest","添加经历")+
 row("科研与项目","edit-research","补充项目")+
 row("简历及证明材料","edit-files","补充材料"))+
 callout("资料保存在当前浏览器。证明材料只记录文件信息，不上传原件。");
}
function markup(){
 if(detail){const d={common,scores,examExtra,adjust,attachments};if(d[detail])return (detail==="common"?heading("通用学业资料","本科背景、成绩可日后补充。"):"")+d[detail]();}
 if(sub()==="review")return resumeReview();
 return [basic,academic,awards,projects][currentStep()-1]();
}
function body(){
 if(sub()==="done"&&!detail)return success();
 return markup()+(error?`<div class="sp-error" role="alert">${esc(error.message)}</div>`:"")+`<p class="sp-status" role="status">${storageFailed||readFailed?"草稿未能保存，请检查本地存储。":"草稿保存在当前设备"}</p>`;
}
function footer(){
 let left="上一步",right="下一步 →",primary="next",skip="稍后完善，先进入同路";
 if(detail){left="返回";right="确认并返回";primary="detailback";skip="";}
 else if(sub()==="review"){left="取消";right="确认并填入";primary="applyresume";skip="";}
 else if(sub()==="done"){left="返回修改";right="进入同路 →";primary="home";skip="";}
 else if(currentStep()===4){left="返回修改";right="保存并进入同路 →";skip="";}
 else if(currentStep()===3)skip=s.awards.length||has("award.note")?"":"暂无相关经历，跳过本页";
 return `<div class="tl-sp-footer"><div class="sp-actions"><button type="button" class="sp-btn" data-sp-action="back">${left}</button><button type="button" class="sp-btn primary" data-sp-action="${primary}">${right}</button></div>${skip?`<button type="button" class="sp-skip" data-sp-action="${currentStep()===3?"next":"later"}">${skip}</button>`:""}</div>`;
}
function repaint(keep=false){
 const a=root(),scroll=document.getElementById("app"),y=scroll?.scrollTop||0;
 if(a){a.innerHTML=body();document.getElementById("actionbar").innerHTML=footer();if(scroll)scroll.scrollTop=keep?y:0;}
}
function showError(p){
 error=p;
 if(p.tab)s.tab=p.tab;
 if(p.step===2){
   detail=p.detail||(p.tab==="common"?"common":(/^exam\.(rank|rankTotal)$/.test(p.key||"")?"scores":""));
 }
 if(p.step&&p.step!==currentStep()){s.step=p.step;draft();go("#/profile/"+ROUTES[p.step-1]);}
 else repaint();
 requestAnimationFrame(()=>{let el=p.key?document.getElementById("sp-"+p.key):null;el?.focus({preventScroll:true});(el||root()?.querySelector(".sp-error"))?.scrollIntoView({block:"nearest"});});
}
function jump(n){
 if(n>1){let p=R.validateBasic(s);if(p)return showError(p);}
 if(n>2){let p=R.validateAcademic(s);if(p)return showError(p);}
 detail="";error=null;s.step=n;if(n===2&&!R.tabs(s).includes(s.tab))s.tab=R.primaryTab(s);
 if(n===2&&currentStep()===1)s.tab=R.primaryTab(s);
 draft();go("#/profile/"+ROUTES[n-1]);
}
function save(){
 const p=R.validateBasic(s)||R.validateAcademic(s);if(p)return showError(p);
 if(!draft())return showError({message:"草稿保存失败，请检查设备存储后重试。"});
 const old=JSON.parse(JSON.stringify(T.bg)),projected=R.project(s,old);
 Object.assign(T.bg,projected.bg);
 if(!T.persistBG()){for(const k of Object.keys(T.bg))if(!(k in old))delete T.bg[k];Object.assign(T.bg,old);return showError({message:"资料保存失败，请重试。"});}
 const st=V5.getState().student;
 st.fields={...st.fields,...projected.legacyFields};st.edited=Array.from(new Set([...(st.edited||[]),...Object.keys(projected.legacyFields)]));st.confirmed=true;
 let syncOK=V5.persist();
 if(V4?.state?.targets){const t=V4.state.targets;Object.assign(t,{undergrad:projected.legacyFields.major,major:projected.legacyFields.targetMajor,schools:projected.legacyFields.targetSchool,degree:projected.legacyFields.degree,cross:projected.legacyFields.cross,direction:projected.legacyFields.direction});syncOK=V4.persist()&&syncOK;}
 if(syncOK===false){toast("主档案已保存，旧版兼容资料未能同步");}
 try{localStorage.removeItem(KEY);}catch(_){}
 s=null;detail="";error=null;go("#/profile/done");
}
function updateMetrics(){
 const r=document.getElementById("sp-ratio");if(r)r.textContent="排名比例："+R.rankRatio(s);
 const m=document.getElementById("sp-score-summary");if(m){const a=R.scoreSummary(s);m.textContent=a.text;m.classList.toggle("sp-warning",a.mismatch);}
}
function backStep(){
 if(sub()==="upload")return go("#/profile/"+returnRoute);
 if(sub()==="review"){review={};selectedReview=[];detail="";error=null;return go("#/profile/"+returnRoute);}
 if(detail){detail=detailReturn;detailReturn="";error=null;draft();return repaint();}
 if(sub()==="done"){s=null;return go("#/profile/basic");}
 if(currentStep()>1){error=null;s.step=currentStep()-1;draft();return go("#/profile/"+ROUTES[s.step-1]);}
 draft();go("#/home");
}
function active(el){return !!root()&&isStudent()&&(root().contains(el)||!!el.closest("#actionbar .tl-sp-footer"))}
document.addEventListener("input",ev=>{
 const el=ev.target;if(!active(el))return;
 if(el.dataset.spKey){s.v[el.dataset.spKey]=el.value;draft();updateMetrics();}
 if(el.dataset.spSubject){const row=s.subjects.find(x=>String(x.id)===el.dataset.spSubject);if(row&&["name","score","max"].includes(el.dataset.spProp)){row[el.dataset.spProp]=el.value;draft();updateMetrics();}}
 if(el.dataset.spReview)review[el.dataset.spReview]=el.value;
});
document.addEventListener("change",ev=>{
 const el=ev.target;if(!active(el))return;
 if(el.dataset.spKey){s.v[el.dataset.spKey]=el.value;draft();if(el.dataset.spKey==="exam.stage"){error=null;repaint(true);root()?.querySelector('[data-sp-key="exam.stage"]')?.focus({preventScroll:true});}}
 if(el.dataset.spReviewCheck){const k=el.dataset.spReviewCheck;selectedReview=el.checked?[...new Set([...selectedReview,k])]:selectedReview.filter(x=>x!==k);}
 if(el.dataset.spFile&&el.files?.length){try{s.files[el.dataset.spFile]=R.fileMeta(el.files[0]);error=null;draft();repaint(true);}catch(e){error={message:e.message};repaint(true);}}
});
document.addEventListener("click",ev=>{
 const b=ev.target.closest("button");if(!b||!active(b))return;
 const d=b.dataset,a=d.spAction;
 if(d.spGoal&&R.GOALS.includes(d.spGoal)){s.goals=R.selectGoal(s.goals,d.spGoal);s.tab=R.primaryTab(s);error=null;draft();repaint(true);root()?.querySelector(`[data-sp-goal="${d.spGoal}"]`)?.focus({preventScroll:true});return;}
 if(d.spChoice){s.v[d.spChoiceKey]=s.v[d.spChoiceKey]===d.spChoice?"":d.spChoice;draft();repaint(true);return;}
 if(d.spHelp){s.help=s.help.includes(d.spHelp)?s.help.filter(x=>x!==d.spHelp):[...s.help,d.spHelp];draft();repaint(true);return;}
 if(d.spTab&&R.tabs(s).includes(d.spTab)){s.tab=d.spTab;error=null;draft();repaint();return;}
 if(d.spStep)return jump(Number(d.spStep));
 if(d.spPick){document.getElementById("sp-file-"+d.spPick)?.click();return;}
 if(d.spRemoveFile){delete s.files[d.spRemoveFile];draft();repaint(true);return;}
 if(d.spDelete){
   let type=d.spDelete,i=Number(d.spId);
   if(type==="subjects")s.subjects=s.subjects.filter(x=>x.id!==i);
   else if(["awards","projects","extraEnglish"].includes(type)){s[type]=s[type].filter(x=>x!==i);let prefix=({awards:"award",projects:"project",extraEnglish:"eng"})[type]+"."+i+".";for(let k of Object.keys(s.v))if(k.startsWith(prefix))delete s.v[k];}
   draft();repaint(true);return;
 }
 if(["addsubject","addaward","addproject","addenglish"].includes(a)){
  const type=({addsubject:"subjects",addaward:"awards",addproject:"projects",addenglish:"extraEnglish"})[a];
  if(s[type].length>=(type==="subjects"?20:30)){toast("已达本地记录上限");return}
  s[type].push(type==="subjects"?{id:++id,name:"",score:"",max:""}:++id);draft();repaint(true);return;
 }
 if(a==="next"){const n=currentStep();return n===4?save():jump(n+1);}
 if(a==="back")return backStep();
 if(a==="later"){if(!draft())return showError({message:"草稿未能保存，请检查浏览器存储。"});detail="";error=null;return go("#/home");}
 if(a==="home"){detail="";detailReturn="";error=null;s=null;return go("#/home");}
 if(["edit-school","edit-contest","edit-research"].includes(a))return jump(ROUTES.indexOf(a.slice(5))+1);
 if(a==="edit-files"){detail="attachments";detailReturn="";return go("#/profile/basic");}
 if(a==="resume"){returnRoute=ROUTES[currentStep()-1]||"basic";draft();detail="";return go("#/profile/upload");}
 if(a==="applyresume"){R.applyResume(s,review,selectedReview);draft();review={};selectedReview=[];error=null;go("#/profile/"+returnRoute);return;}
 if(a==="detailback"){const p=R.validateAcademic(s);if(p&&((detail==="common"&&p.tab==="common")||(detail==="scores"&&p.tab==="exam")))return showError(p);detail=detailReturn;detailReturn="";error=null;draft();return repaint();}
 if(["common","scores","exam-extra","adjust","attachments"].includes(a)){
  if(a==="scores"&&!R.SCORED.includes(v("exam.stage")))return;
  detailReturn=detail;detail=a==="exam-extra"?"examExtra":a;error=null;repaint();return;
 }
});
PAGES.profile=function(){
 if(!isStudent()||sub()==="upload"){detail="";return oldPage();}
 if(sub()==="done"&&!T.bg.studentProfileV22){
   history.replaceState(null,"",location.pathname+location.search+"#/profile/basic");
 }
 load();
 if(ROUTES.includes(sub())){s.step=currentStep();if(!R.tabs(s).includes(s.tab))s.tab=R.primaryTab(s);}
 return `<div class="page tl-registration" id="tl-student-profile">${body()}</div>`;
};
actionbar=function(name){return name==="profile"&&isStudent()&&sub()!=="upload"?(load(),footer()):oldAction(name);};
back=function(){if(route()==="profile"&&isStudent()){load();return backStep();}return oldBack();};
window.v5ChooseFiles=async function(k,event){
 if(k!=="student")return oldChoose(k,event);
 load();
 const parsed=await oldChoose(k,event);
 if(!parsed||!isStudent()||route()!=="profile"||sub()!=="upload")return;
 review=R.resumeCandidates(parsed);
 selectedReview=Object.keys(review).filter(k=>!has(k));
 detail="";error=null;
 go("#/profile/review");
};
window.addEventListener("hashchange",()=>{if(route()!=="profile"){detail="";detailReturn="";error=null;review={};selectedReview=[];returnRoute="basic";}});
const oldDiagnosis=PAGES.diagnosis;
PAGES.diagnosis=function(){
 const saved=T.bg.studentProfileActiveV22;
 if(!isStudent()||!saved||saved.goals.includes("保研升学")&&(saved.v.school||saved.v.major))return oldDiagnosis();
 const msg=saved.goals.includes("保研升学")?"补充当前院校或专业后，再查看院校定位参考。":saved.goals.some(g=>g.startsWith("考研"))?"可在学业与目标中补充备考、复试或调剂信息。此处的保研定位不用于判断复试资格。":"当前目标无需保研定位。可以先完善通用资料、竞赛或科研经历。";
 return `<div class="page tl-v2-page"><div class="tl-v3-card"><h3>按当前目标完善资料</h3><p>${esc(msg)}</p><button class="tl-v3-softbtn" onclick="go('#/profile/school')">完善相关资料 ›</button></div></div>`;
};
const oldRender=render;
render=function(){oldRender();if(root()){document.getElementById("tabbar")?.classList.add("hidden");}};
if(isStudent()&&route()==="profile")render();
})();
