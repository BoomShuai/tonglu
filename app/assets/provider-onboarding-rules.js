/* 同路服务者入驻 UI 2.1 — 共享字段规则与旧资料兼容。 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TongluProviderOnboardingRules=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const ORDER=['bao','exam','comp'];
  const LABEL={bao:'保研辅导',exam:'考研复试指导',comp:'竞赛指导'};
  const SUMMER=['未参加','已申请，未入营','已入营'];
  const PRE=['未参加','已申请，未进入考核','进入考核，未通过','通过考核，等待结果','获得拟录取 / 待录取资格'];
  const MAP={'basic.name':'name','basic.experience':'teachingYears','basic.mbti':'mbti','basic.strengths':'specialty','basic.bio':'bio','edu.school':'school','edu.major':'major','edu.destination':'destination','ability.description':'services','ability.preference':'conditions','cert.personal':'achievements','cert.honors':'certificates','case.background':'servedTypes','case.count':'served','case.experience':'experience','case.typical':'cases'};
  const fresh=()=>({version:2,step:0,dirs:[],tab:'bao',values:{},files:{},skills:{bao:[],exam:[],comp:[]},records:{summer:[1],pre:[1],comp:[1]}});
  const str=v=>typeof v==='string'?v.trim():typeof v==='number'?String(v):'';
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
  const isObj=o=>o&&typeof o==='object'&&!Array.isArray(o);
  const copy=o=>JSON.parse(JSON.stringify(o));
  function normalizeFile(f){
    if(typeof f==='string')return {name:f.slice(0,180),legacy:true,localOnly:true};
    if(!isObj(f)||!str(f.name))return null;
    return {name:str(f.name).slice(0,180),size:Math.max(0,Number(f.size)||0),type:str(f.type).slice(0,100),uploadedAt:str(f.uploadedAt),localOnly:true,...(f.legacy?{legacy:true}:{}),...(typeof f.preview==='string'&&/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(f.preview)&&f.preview.length<1500000?{preview:f.preview}:{})};
  }
  function normalize(raw){
    let s=fresh();
    if(!isObj(raw))return s;
    if(typeof raw.photo==='string'&&raw.photo.length<250000&&/^data:image\/jpeg;base64,[\w+/=]+$/.test(raw.photo))s.photo=raw.photo;
    s.step=Number.isInteger(raw.step)&&raw.step>=0&&raw.step<=4?raw.step:0;
    s.dirs=ORDER.filter(x=>Array.isArray(raw.dirs)&&raw.dirs.includes(x));
    s.tab=s.dirs.includes(raw.tab)?raw.tab:s.dirs[0]||'bao';
    if(!s.dirs.length)s.step=0;
    for(const [k,v] of Object.entries(raw.values||{})){
      if(/^(basic|edu|bao|exam|comp|ability|cert|case)\.[\w.]+$/.test(k)&&!k.includes('__proto__')&&typeof v==='string')s.values[k]=v.slice(0,2000);
    }
    for(const [k,arr] of Object.entries(raw.files||{})){
      if(/^(basic|edu|bao|exam|comp|cert)\.[\w.]+$/.test(k)&&Array.isArray(arr))s.files[k]=arr.map(normalizeFile).filter(Boolean).slice(0,k==='cert.files'?6:1);
    }
    for(const d of ORDER)s.skills[d]=Array.isArray(raw.skills?.[d])?[...new Set(raw.skills[d].filter(x=>typeof x==='string').map(x=>x.slice(0,100)))].slice(0,30):[];
    for(const k of ['summer','pre','comp']){
      const ids=Array.isArray(raw.records?.[k])?[...new Set(raw.records[k].filter(x=>Number.isSafeInteger(x)&&x>0&&x<1000000))].slice(0,10):[];
      s.records[k]=ids.length?ids:[1];
    }
    return s;
  }
  function fromLegacy(p={},existing=null){
    const s=normalize(existing||p.onboardingV21);
    for(const [key,old] of [['basic.tags','competitiveness'],['basic.response','avgReplyTime'],['cert.student','studentAwardCases']]){
      if(!own(s.values,key)&&str(p[old]))s.values[key]=str(p[old]).slice(0,2000);
    }
    for(const [key,old] of Object.entries(MAP)){
      if(!own(s.values,key)&&str(p[old]))s.values[key]=str(p[old]).slice(0,2000);
    }
    const years={'暂无辅导经验（新入驻）':'暂无正式辅导经历','1 年以内':'不足1年','1–2 年':'1–2年','2–3 年':'2–3年','3–5 年':'3–5年','5 年以上':'5年以上'};
    if(years[s.values['basic.experience']])s.values['basic.experience']=years[s.values['basic.experience']];
    // Existing free-text admissions history is not guessed into a successful status.
    if(!own(s.files,'edu.proof')&&p.educationProof?.name)s.files['edu.proof']=[normalizeFile({...p.educationProof,legacy:true})];
    if(!own(s.files,'cert.files')&&Array.isArray(p.certFiles))s.files['cert.files']=p.certFiles.map(f=>normalizeFile({...f,legacy:true})).filter(Boolean).slice(0,6);
    if(!own(s.values,'ability.capacity')&&str(p.slots)){
      const n=Number(p.slots);
      s.values['ability.capacity']=n===0?'暂不接单':n===1?'1人':n<=3?'2–3人':n<=5?'4–5人':'6人及以上';
    }
    return s;
  }
  const needsEdu=s=>Array.isArray(s.dirs)&&s.dirs.includes('bao');
  const error=(step,key,message,tab)=>({step,key,message,tab});
  function validateStep(s,step){
    const v=k=>str(s.values?.[k]), file=k=>Array.isArray(s.files?.[k])&&s.files[k].some(x=>str(x?.name));
    const miss=keys=>keys.find(k=>!v(k));
    const badYear=keys=>keys.find(k=>! /^(19|20)\d{2}$/.test(v(k)));
    let k;
    if(step===0)return s.dirs.length?null:error(0,'','请至少选择一个服务方向。');
    if(step===1){
      if(!['头像 A','头像 B','头像 C'].includes(v('basic.avatar'))&&!file('basic.avatar'))return error(1,'basic.avatar','请选择默认头像或上传头像。');
      if(v('basic.tags').split(/[，,、；;\n]/).filter(x=>x.trim()).length>3)return error(1,'basic.tags','核心竞争力最多填写 3 项。');
      if((k=miss(['basic.name','basic.identity','basic.experience','basic.realName','basic.phone'])))return error(1,k,'请补齐带 * 的基本信息。');
      if(!/^[+\d][\d\s\-()]{5,29}$/.test(v('basic.phone')))return error(1,'basic.phone','请输入有效的联系方式。');
      if(v('basic.tags').split(/[，,、;；]/).filter(x=>x.trim()).length>3)return error(1,'basic.tags','核心竞争力词条最多3项。');
    }
    if(step===2){
      if(needsEdu(s)){
        if((k=miss(['edu.school','edu.major','edu.degree'])))return error(2,k,'申请保研辅导需补齐核心通用学历信息。','bao');
      }
      for(const d of s.dirs){
        if(d==='bao'){
          if(!SUMMER.includes(v('bao.summer.status')))return error(2,'bao.summer.status','请选择夏令营入营状态。',d);
          if(!PRE.includes(v('bao.pre.status')))return error(2,'bao.pre.status','请选择预推免申请与考核状态。',d);
          for(const kind of ['summer','pre']){
            const active=kind==='summer'?v('bao.summer.status')===SUMMER[2]:PRE.slice(2).includes(v('bao.pre.status'));
            if(!active)continue;
            for(const id of s.records[kind]){
              const base=`bao.${kind}.${id}`;
              if((k=miss(['school','major','result'].map(x=>base+'.'+x))))return error(2,k,'请补齐该段入营或考核经历。',d);
            }
          }
          if((k=miss(['bao.admitSchool','bao.admitMajor','bao.admitYear','bao.admitPath'])))return error(2,k,'请补齐最终保研录取经历。',d);
          if((k=badYear(['bao.admitYear'])))return error(2,k,'入学年份请填写四位数字。',d);
          if(!['夏令营','预推免','九推 / 正式推免','其他'].includes(v('bao.admitPath')))return error(2,'bao.admitPath','请选择实际录取途径。',d);
          if(!file('bao.proof'))return error(2,'bao.proof','请选择保研录取证明。',d);
        }else if(d==='exam'){
          const path=v('exam.path');
          if(!['本人考研经历','教学 / 辅导经历'].includes(path))return error(2,'exam.path','请选择考研复试资质依据。',d);
          const keys=path==='教学 / 辅导经历'?['exam.teaching','exam.scope','exam.initialScore','exam.rank']:['exam.school','exam.major','exam.year','exam.result','exam.initialScore','exam.rank'];
          if((k=miss(keys)))return error(2,k,'请补齐考研复试方向的资质信息。',d);
          if(path==='本人考研经历'&&(k=badYear(['exam.year'])))return error(2,k,'考试年份请填写四位数字。',d);
          {
            if(!/^\d+(\.\d+)?$/.test(v('exam.initialScore')))return error(2,'exam.initialScore','请填写初试分数。',d);
            if(!/^[1-9]\d*$/.test(v('exam.rank')))return error(2,'exam.rank','请填写初试排名。',d);
          }
          if(!file('exam.proof'))return error(2,'exam.proof','请选择相关考研或教学辅导证明。',d);
        }else if(d==='comp'){
          for(const id of s.records.comp){
            const b=id===1?'comp.':'comp.'+id+'.';
            if((k=miss(['event','level','year','award','role'].map(x=>b+x))))return error(2,k,'请补齐赛事名称、级别、年份、奖项及贡献。',d);
            if((k=badYear([b+'year'])))return error(2,k,'参赛年份请填写四位数字。',d);
            if(!file(b+'proof'))return error(2,b+'proof','请为每条赛事选择证明。',d);
          }
        }
      }
    }
    if(step===4&&v('case.count')&&!/^\d+$/.test(v('case.count')))return error(4,'case.count','请输入非负整数。');
    if(step===4&&!v('case.typical'))return error(4,'case.typical','请填写真实案例；暂无案例可如实填写“暂无案例”。');
    return null;
  }
  function validateAll(raw){
    const s=normalize(raw);
    for(let i=0;i<=4;i++){const err=validateStep(s,i);if(err)return err;}
    return null;
  }
  // Keep unselected-direction drafts locally, but never submit hidden/stale branch fields.
  function submission(raw){
    const s=normalize(raw);s.step=0;
    for(const key of Object.keys(s.values).concat(Object.keys(s.files))){
      const d=key.split('.')[0];
      let keep=!ORDER.includes(d)||s.dirs.includes(d);
      if(/^bao\.summer\.\d+\./.test(key))keep=keep&&s.values['bao.summer.status']===SUMMER[2];
      if(/^bao\.pre\.\d+\./.test(key))keep=keep&&PRE.slice(2).includes(s.values['bao.pre.status']);
      if(s.values['exam.path']==='教学 / 辅导经历'&&/^exam\.(school|major|year|result|interviewScore)$/.test(key))keep=false;
      if(s.values['exam.path']==='本人考研经历'&&/^exam\.(teaching|scope)$/.test(key))keep=false;
      if(!keep){delete s.values[key];delete s.files[key];}
    }
    for(const d of ORDER)if(!s.dirs.includes(d))s.skills[d]=[];
    return s;
  }
  function project(raw,previous={}){
    const problem=validateAll(raw);if(problem)throw new Error(problem.message);
    const s=submission(raw),p={...previous},v=k=>str(s.values[k]),f=k=>s.files[k]?.[0]||null;
    for(const [key,old] of Object.entries(MAP))if(own(s.values,key))p[old]=v(key).slice(0,old==='bio'?300:2000);
    const idx=['头像 A','头像 B','头像 C'].indexOf(v('basic.avatar'));
    if(idx>=0)p.avatarUrl='assets/avatars/pixel-mentor-'+(idx+1)+'.webp';
    else if(s.photo)p.avatarUrl=s.photo;
    if(s.dirs.includes('bao'))p.destination=v('bao.admitSchool');
    if(own(s.files,'edu.proof'))p.educationProof=f('edu.proof');
    if(own(s.files,'cert.files'))p.certFiles=s.files['cert.files'];
    const skills=s.dirs.flatMap(d=>s.skills[d]);
    p.capabilities=[...new Set([...s.dirs.map(d=>d==='bao'?'保研规划辅导':d==='comp'?'竞赛专项辅导':'考研复试指导'),...skills])];
    p.services=v('ability.description')||[...s.dirs.map(d=>LABEL[d]),...skills].join('、');
    const slots={'暂不接单':'0','1人':'1','2–3人':'3','4–5人':'5','6人及以上':'6'};
    if(own(slots,v('ability.capacity')))p.slots=slots[v('ability.capacity')];
    function describe(kind){
      const base='bao.'+kind,status=v(base+'.status');
      return [status,...s.records[kind].map(id=>['school','major','result'].map(k=>v(`${base}.${id}.${k}`)).filter(Boolean).join(' · ')).filter(Boolean)].join('；');
    }
    if(s.dirs.includes('bao')){p.summerCamp=describe('summer');p.preAdmission=describe('pre');}
    // Do not retain old publicly projected admissions text if direction was deselected.
    else {p.summerCamp='';p.preAdmission='';}
    // 兼容市集现有的升学、竞赛两条业务线，具体审核方向单独保留。
    p.qualifications=[...new Set(s.dirs.map(d=>d==='comp'?'competition':'postgrad'))];
    p.selectedDirections=[...s.dirs];
    if(own(s.values,'basic.tags'))p.competitiveness=v('basic.tags');
    if(own(s.values,'basic.response'))p.avgReplyTime=v('basic.response');
    if(own(s.values,'cert.student'))p.studentAwardCases=v('cert.student');
    if(own(s.values,'cert.personal'))p.personalAwards=v('cert.personal');
    if(s.dirs.includes('comp'))p.competitionTracks=s.records.comp.map(id=>{
      const b=id===1?'comp.':'comp.'+id+'.';
      return [v(b+'event'),v(b+'track')].filter(Boolean).join(' · ');
    }).join('、');
    if(previous.selectedDirections?.includes('comp')&&!s.dirs.includes('comp'))p.competitionTracks='';
    p.onboardingV21=s;
    const changed=JSON.stringify(submission(previous.onboardingV21||fresh()))!==JSON.stringify(s);
    if(changed||!previous.reviewByDirection){
      p.reviewByDirection=Object.fromEntries(s.dirs.map(d=>[d,{status:'pending',note:'本地资料已保存，待正式审核',submittedAt:new Date().toISOString()}]));
      p.verification={status:'pending',scopes:[],note:'入驻资料已更新，待重新核验'};
      p.verifications={
        identity:{status:'pending'},
        postgrad:{status:p.qualifications.includes('postgrad')?'pending':'unverified',scopes:[]},
        competitionAward:{status:s.dirs.includes('comp')?'pending':'unverified'},
        mentoringCases:{status:'pending'}
      };
    }else p.reviewByDirection=Object.fromEntries(s.dirs.map(d=>[d,previous.reviewByDirection[d]||{status:'pending'}]));
    p.declared=true;p.registered=true;p.updatedAt=new Date().toISOString();
    return p;
  }
  function fileMeta(file,accept,maxBytes=10*1024*1024){
    const name=str(file?.name),size=Number(file?.size),allowed=accept.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
    if(!name||!Number.isFinite(size)||size<=0||size>maxBytes||!allowed.some(x=>name.toLowerCase().endsWith(x)))throw new Error('文件类型不支持、文件为空或超过10MB；请重新选择。');
    return normalizeFile({name,size,type:file.type,uploadedAt:new Date().toISOString(),localOnly:true});
  }
  return {ORDER,LABEL,SUMMER,PRE,fresh,normalize,fromLegacy,needsEdu,validateStep,validateAll,submission,project,fileMeta};
});
