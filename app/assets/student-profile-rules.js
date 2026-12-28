/* 同路学生档案 UI 2.2：多方向共用个人资料，意向与实际报考分开记录。 */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.TongluStudentProfileRules=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const GOALS=["保研升学","考研初试准备","考研复试指导","考研调剂","科研提升","竞赛提升","暂不明确"];
const unsure="暂不明确";
const legacyNames=["保研","考研","考研","考研","科研","竞赛",unsure];
function selectGoal(goals,goal){
 if(goals.includes(goal))return goals.filter(g=>g!==goal);
 if(goal===unsure)return [unsure];
 return GOALS.filter(g=>g!==unsure&&(g===goal||goals.includes(g)));
}
const STAGES=["尚未报考 / 准备初试","初试结束，等待成绩","初试成绩已公布","已进入复试","准备调剂","复试结束"];
const SCORED=STAGES.slice(2);
const HELP=["综合面试","英语面试","专业课复试","科研项目问答","简历与自我介绍","调剂院校选择"];
const GRADES=["大一","大二","大三","大四","大五","大五及以上","已毕业","其他"];
const FILES=["resume","transcript","ranking","english","exam","interview","award","research"];
const str=v=>typeof v==="string"?v.trim():typeof v==="number"?String(v):"";
const obj=v=>v&&typeof v==="object"&&!Array.isArray(v);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
const fresh=()=>({version:2,goals:[],v:{},help:[],awards:[],projects:[],subjects:[],extraEnglish:[],files:{},step:1,tab:"common"});
const allowedKey=k=>/^(nickname|grade|needs|school|major|rank|rankTotal|rankNote|gpa|gpaScale|cet4|cet6|bao\.(school|major|degree|cross|needs)|prep\.(school|major|year|subjects|stage|needs)|exam\.(school|college|major|year|degree|stage|total|full|rank|rankTotal|date|difficulty)|adjust\.(school|region|major|degree|needs)|comp\.(event|track|stage|needs)|research\.(direction|note|stage|needs)|award\.note|(?:award|project|eng)\.\d+\.(?:name|level|result|time|role|type|contribution|score))$/.test(k);
function normalize(raw){
 const s=fresh();if(!obj(raw))return s;
 s.goals=GOALS.filter(g=>Array.isArray(raw.goals)&&raw.goals.includes(g));
 if(s.goals.length>1)s.goals=s.goals.filter(g=>g!==unsure);
 for(const [k,v] of Object.entries(raw.v||{}))if(allowedKey(k)&&typeof v==="string")s.v[k]=v.slice(0,2000);
 s.help=HELP.filter(h=>Array.isArray(raw.help)&&raw.help.includes(h));
 for(const k of ["awards","projects","extraEnglish"])s[k]=Array.isArray(raw[k])?[...new Set(raw[k].filter(x=>Number.isSafeInteger(x)&&x>0))].slice(0,30):[];
 const ids=new Set();
 s.subjects=Array.isArray(raw.subjects)?raw.subjects.filter(x=>obj(x)&&Number.isSafeInteger(x.id)&&x.id>0&&!ids.has(x.id)&&ids.add(x.id)).slice(0,20).map(x=>({id:x.id,name:str(x.name).slice(0,100),score:str(x.score),max:str(x.max)})):[];
 for(const k of FILES){const f=raw.files?.[k];if(obj(f)&&str(f.name))s.files[k]={name:str(f.name).slice(0,180),size:Math.max(0,Number(f.size)||0),type:str(f.type).slice(0,100),localOnly:true};}
 s.step=Number.isInteger(raw.step)&&raw.step>=1&&raw.step<=4?raw.step:1;
 s.tab=tabs(s).includes(raw.tab)?raw.tab:primaryTab(s);
 return s;
}
function legacyGoals(input){
 const words=Array.isArray(input)?input.join("、"):str(input);
 const goals=GOALS.slice(0,-1).filter((g,i)=>[
  /保研|推免|夏令营/,/初试准备|准备初试|考研备考/,/复试/,/调剂/,/科研/,/竞赛|比赛/
 ][i].test(words));
 if(/考研/.test(words)&&!goals.some(g=>g.startsWith("考研")))goals.push("考研复试指导");
 return goals.length?goals:words.includes(unsure)?[unsure]:[];
}
function splitRank(text){
 const t=str(text),m=t.match(/^\s*(\d+)\s*[/／]\s*(\d+)\s*(?:名)?$/);
 return m?{rank:m[1],rankTotal:m[2]}:t?{rankNote:t}:{};
}
function fromLegacy(bg={},fields={},draft=null){
 const existing=draft||bg.studentProfileV22;
 if(obj(existing))return normalize(existing);
 const s=fresh();
 const f={...fields};
 for(const [k,v] of [["name",bg.name],["grade",bg.grade],["school",bg.school],["major",bg.major]])if(!str(f[k])&&str(v))f[k]=v;
 for(const [k,v] of Object.entries({nickname:f.name,grade:f.grade,school:f.school,major:f.major,"award.note":f.contest,"research.note":f.research,"research.direction":f.direction}))if(str(v))s.v[k]=str(v);
 s.goals=legacyGoals([...(Array.isArray(bg.goals)?bg.goals:[]),str(f.goals)]);
 if(str(f.goals))s.v.needs=str(f.goals); // old free text is preserved, not an extra selection.
 Object.assign(s.v,splitRank(f.rank));
 // Old generic target was an intention. Never transform it into an actual first-choice application.
 for(const [k,v] of Object.entries({"bao.school":f.targetSchool,"bao.major":f.targetMajor,"bao.degree":f.degree,"bao.cross":f.cross}))if(str(v))s.v[k]=str(v);
 if(!s.goals.includes("保研升学")&&(str(f.targetSchool)||str(f.targetMajor)))s.v.needs=[s.v.needs,["原有升学意向："+str(f.targetSchool),str(f.targetMajor)].filter(Boolean).join(" · ")].filter(Boolean).join("\n");
 return normalize(s);
}
function tabs(s){
 const map={"保研升学":"bao","考研初试准备":"prep","考研复试指导":"exam","考研调剂":"exam","科研提升":"science","竞赛提升":"comp"};
 return ["common",...new Set(s.goals.map(g=>map[g]).filter(Boolean))];
}
function primaryTab(s){return tabs(s)[1]||"common"}
function validPair(a,b,integer=false){
 const hasA=str(a)!=="",hasB=str(b)!=="",x=Number(a),y=Number(b);
 if(hasA&&!/^\d+(?:\.\d+)?$/.test(str(a))||hasB&&!/^\d+(?:\.\d+)?$/.test(str(b)))return false;
 if(hasA&&(!Number.isFinite(x)||x<0||(integer&&(!Number.isInteger(x)||x<1))))return false;
 if(hasB&&(!Number.isFinite(y)||y<=0||(integer&&!Number.isInteger(y))))return false;
 return !hasA||!hasB||x<=y;
}
function validateBasic(s){return !GRADES.includes(s.v.grade)?{step:1,key:"grade",message:"请选择当前年级。"}:!s.goals.length?{step:1,key:"",message:"请至少选择一个主要目标；尚未确定可稍后完善。"}:null;}
function validateAcademic(s){
 const v=s.v,err=(tab,key,message)=>({step:2,tab,key,message});
 if(!validPair(v.rank,v.rankTotal,true))return err("common","rank","请核对专业排名与总人数。");
 if(!validPair(v.gpa,v.gpaScale))return err("common","gpa","绩点不能超过满分，且不能为负数。");
 for(const k of ["cet4","cet6"])if(str(v[k])&&!/^\d+$/.test(str(v[k])))return err("common",k,"英语成绩请输入实际分数。");
 if(tabs(s).includes("exam")&&SCORED.includes(v["exam.stage"])){
  if(!validPair(v["exam.total"],v["exam.full"]))return err("exam","exam.total","初试总分不能超过实际满分。");
  if(!validPair(v["exam.rank"],v["exam.rankTotal"],true))return err("exam","exam.rank","请核对初试排名。");
  for(const x of s.subjects)if(!validPair(x.score,x.max))return {...err("exam","","请核对各科得分与满分。"),detail:"scores"};
 }
 return null;
}
function rankRatio(s){const a=s.v.rank,b=s.v.rankTotal;return str(a)&&str(b)&&validPair(a,b,true)?`前 ${(Number(a)/Number(b)*100).toFixed(2)}%`:"—"}
function scoreSummary(s){
 if(!s.subjects.length||s.subjects.some(x=>!str(x.name)||!str(x.score)||!str(x.max)||!validPair(x.score,x.max)))return {text:"按实际科目填写，未知数据可以留空。",mismatch:false};
 const total=s.subjects.reduce((a,x)=>a+Number(x.score),0),full=s.subjects.reduce((a,x)=>a+Number(x.max),0);
 const mismatch=(str(s.v["exam.total"])!==""&&Number(s.v["exam.total"])!==total)||(str(s.v["exam.full"])!==""&&Number(s.v["exam.full"])!==full);
 return {text:`各科合计 ${total} / ${full}${mismatch?"，请核对总分":""}`,mismatch};
}
function activeData(raw){
 const s=normalize(raw);
 const sections=tabs(s),exam=sections.includes("exam"),scored=exam&&SCORED.includes(s.v["exam.stage"]);
 const adjust=exam&&(s.goals.includes("考研调剂")||s.v["exam.stage"]==="准备调剂");
 for(const k of Object.keys(s.v)){
  const prefix=k.split('.')[0];
  if((["bao","comp","exam","prep"].includes(prefix)&&!sections.includes(prefix))||
     (prefix==="adjust"&&!adjust)||(/^research\.(stage|needs)$/.test(k)&&!sections.includes("science"))||
     (/^exam\.(total|full|rank|rankTotal)$/.test(k)&&!scored))delete s.v[k];
 }
 if(!exam){s.help=[];delete s.files.interview;}
 if(!scored){s.subjects=[];delete s.files.exam;}
 return s;
}
function project(raw,previous={}){
 const all=normalize(raw),error=validateBasic(all)||validateAcademic(all);if(error)throw new Error(error.message);
 const s=activeData(all),v=s.v,read=k=>str(v[k]);
 const pair=(a,b)=>read(a)&&read(b)?`${read(a)} / ${read(b)}`:read(a)?read(a):read(b)?`仅记录分母/满分 ${read(b)}`:"";
 const rec=(kind,ids,fields)=>ids.map(id=>fields.map(k=>read(`${kind}.${id}.${k}`)).filter(Boolean).join(" · ")).filter(Boolean).join("；");
 const contest=[rec("award",s.awards,["name","level","result","time","role"]),read("award.note")].filter(Boolean).join("；");
 const research=[rec("project",s.projects,["name","type","role","contribution","result"]),read("research.note")].filter(Boolean).join("；");
 const goals=[...new Set(s.goals.map(x=>legacyNames[GOALS.indexOf(x)]))];
 const parts=[["当前年级",read("grade")],["目标",s.goals.join("、")],["本科院校",read("school")],["本科专业",read("major")],["专业排名",pair("rank","rankTotal")||read("rankNote")],["GPA",pair("gpa","gpaScale")],["四级",read("cet4")],["六级",read("cet6")],["其他英语成绩",s.extraEnglish.map(i=>[read(`eng.${i}.name`),read(`eng.${i}.score`)].filter(Boolean).join(" ")).filter(Boolean).join("；")],["保研目标院校（意向）",read("bao.school")],["保研目标专业（意向）",read("bao.major")],["保研诉求",read("bao.needs")],["考研院校"+(!read("exam.stage")||read("exam.stage")===STAGES[0]?"（报考意向）":"（本人填写）"),read("exam.school")],["报考学院",read("exam.college")],["报考专业",read("exam.major")],["报考年份",read("exam.year")],["考研阶段",read("exam.stage")],["初试成绩",pair("exam.total","exam.full")],["初试各科",s.subjects.map(x=>[x.name,x.score!==""?x.score:"未填写",x.max!==""?`满分${x.max}`:""].filter(Boolean).join(" ")).join("；")],["初试排名",pair("exam.rank","exam.rankTotal")],["复试时间",read("exam.date")],["辅导需求",s.help.join("、")],["复试困难",read("exam.difficulty")],["调剂意向",read("adjust.school")],["调剂地区",read("adjust.region")],["调剂专业",read("adjust.major")],["调剂诉求",read("adjust.needs")],["目标赛事",read("comp.event")],["赛道",read("comp.track")],["赛事阶段",read("comp.stage")],["竞赛诉求",read("comp.needs")],["竞赛经历",contest],["研究方向",read("research.direction")],["科研经历",research],["具体诉求",read("needs")]];
 parts.push(["备考院校意向",read("prep.school")],["备考专业",read("prep.major")],["初试年份",read("prep.year")],
  ["备考科目",read("prep.subjects")],["备考阶段",read("prep.stage")],["备考诉求",read("prep.needs")],
  ["科研阶段",read("research.stage")],["科研诉求",read("research.needs")]);
 const p={...previous,...(!previous.studentProfileV22&&previous.raw?{studentProfileLegacyBackupV22:{raw:previous.raw,goals:Array.isArray(previous.goals)?previous.goals:[]}}:{}),studentProfileV22:{...all,step:1,tab:primaryTab(all)},studentProfileActiveV22:s,grade:read("grade"),goals,name:read("nickname"),school:read("school"),major:read("major"),raw:parts.filter(([,v])=>v).map(([k,v])=>k+"："+v).join("；").slice(0,12000),confirmed:true,updatedAt:new Date().toISOString()};
 return {bg:p,legacyFields:{name:p.name,grade:p.grade,goals:s.goals.join("、")+(read("needs")?"；"+read("needs"):""),school:p.school,major:p.major,rank:pair("rank","rankTotal")||read("rankNote"),contest,research,direction:read("research.direction"),targetSchool:read("bao.school"),targetMajor:read("bao.major"),degree:read("bao.degree")||"未定",cross:read("bao.cross")||"考虑中"}};
}
function resumeCandidates(fields={}){
 const s=fromLegacy({},fields);
 const result={};
 for(const k of ["nickname","grade","school","major","rank","rankTotal","rankNote","award.note","research.direction","research.note","bao.school","bao.major"])if(str(s.v[k]))result[k]=s.v[k];
 return result;
}
function applyResume(s,candidates,selected){for(const k of selected)if(allowedKey(k)&&!str(s.v[k])&&str(candidates[k]))s.v[k]=str(candidates[k]).slice(0,2000);return s}
function fileMeta(f){const name=str(f?.name),size=Number(f?.size);if(!/\.(pdf|png|jpe?g|webp|docx|txt|md)$/i.test(name)||!Number.isFinite(size)||size<=0||size>10*1024*1024)throw new Error("请选择支持的非空文件，单份不超过10MB。");return {name:name.slice(0,180),size,type:str(f.type),localOnly:true}}
return {GOALS,STAGES,SCORED,HELP,GRADES,FILES,fresh,normalize,selectGoal,legacyGoals,fromLegacy,tabs,primaryTab,validPair,validateBasic,validateAcademic,rankRatio,scoreSummary,activeData,project,resumeCandidates,applyResume,fileMeta};
});
