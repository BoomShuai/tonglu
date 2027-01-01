/* 同路 V8.1 / V1.2 · 辅导者一套账号双资质（保研/竞赛）差异化建档 + 聊天会话与安全线索
 * 本地原型：所有会话和资料保存在当前浏览器，与 /admin/ 同源联动。
 */
(function(){
  'use strict';
  const T=window.__TL;
  if(!T || !window.__TLV4) return;
  const esc=(v)=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const CHAT_KEY='tonglu-v4-local-consultations';
  const ACTIVE_KEY='tonglu-v8-active-conversation';
  const STEP_KEY='tonglu-v8-mentor-step';
  let mentorStep=0;
  try{mentorStep=Math.max(0,Math.min(3,Number(localStorage.getItem(STEP_KEY)||0)));}catch(_){}
  const providers=()=>M.providers||[];
  const consults=()=>T.consults();
  const getProvider=id=>providers().find(p=>p.id===id);
  const activeId=()=>{try{return sessionStorage.getItem(ACTIVE_KEY)||localStorage.getItem(ACTIVE_KEY)||'';}catch(_){return '';}};
  const setActive=id=>{try{sessionStorage.setItem(ACTIVE_KEY,id);localStorage.setItem(ACTIVE_KEY,id);}catch(_){}};
  const canReadChat=c=>T.role!=='mentor'||!!(c&&window.TongluMarket?.auth()?.mentorId===c.providerId);
  const currentChat=()=>consults().find(c=>c.id===activeId()&&canReadChat(c))||null;
  const persistChats=()=>{try{localStorage.setItem(CHAT_KEY,JSON.stringify(consults().slice(0,60)));return true;}catch(e){toast('消息未能保存，请检查设备存储空间后重试');return false;}};
  window.TLChatBridge={currentChat,persistChats};
  const saveMentor=patch=>T.persistMentor(patch);
  const draft=()=>T.mentorDraft||{};
  const quals=d=>{
    const raw=Array.isArray(d?.qualifications)?d.qualifications.filter(x=>x==='postgrad'||x==='competition'):[];
    return raw.length?raw:['postgrad'];
  };
  const MBTI_KEY='tonglu-v8-provider-mbti';
  let savedProviderMbti={};
  try{savedProviderMbti=JSON.parse(localStorage.getItem(MBTI_KEY)||'{}')||{};}catch(_){}
  function applySavedProviderMbti(){
    providers().forEach(p=>{if(savedProviderMbti[p.id])p.mbti=savedProviderMbti[p.id];});
  }
  applySavedProviderMbti();
  function syncDraftMbti(){
    const d=draft(), name=String(d.name||'').trim(), mbti=String(d.mbti||'').trim();
    if(!name||!mbti)return;
    const matches=providers().filter(p=>String(p.name||'').trim()===name);
    if(!matches.length)return;
    matches.forEach(p=>{p.mbti=mbti;savedProviderMbti[p.id]=mbti;});
    try{localStorage.setItem(MBTI_KEY,JSON.stringify(savedProviderMbti));}catch(_){}
  }

  const oldProvider=PAGES.provider;
  PAGES.provider=function(){
    let html=oldProvider();
    html=html.replace(/<details class="v4-fold"[^>]*><summary>核验依据（可展开）<\/summary>[\s\S]*?<\/details>/,'');
    html=html.replace(/<p class="v4-note">身份核验不等于能力认证；方案范围、价格与交付时间以确认页为准。<\/p>/,'<p class="v4-note">方案范围、价格与交付时间以确认页为准。</p>');
    html=html.replace('<span>MBTI</span>','<span>MBTI 性格类型</span>');
    return html;
  };

  /* 辅导者前置页：开通辅导能力（一套账号，可选保研辅导、竞赛辅导或两者，分别审核） */
  PAGES.mentorQualifications=function(){
    if(T.role!=='mentor')return '<div class="page tl-v2-page"><p>请切换到服务者身份后选择辅导能力。</p></div>';
    const d=draft(), selected=quals(d);
    const hasP=selected.includes('postgrad'), hasC=selected.includes('competition');
    return `<div class="page tl-v2-page tl-registration tl-reg-wizard" id="tl-mentor-qual-page">
      <header class="tl-reg-upload-heading">
        <h1 tabindex="-1">开通辅导能力</h1>
        <p class="tl-reg-intro">公共资料填写一次，可单选或多选；开通两类辅导无需注册两个账号。</p>
      </header>
      <div class="tl-qual-picker" role="group" aria-label="选择开通的辅导能力">
        <button type="button" class="tl-qual-card ${hasP?'is-selected':''}" data-qual="postgrad" aria-pressed="${hasP}" onclick="tlV8ToggleQualification('postgrad')">
          <div class="tl-qual-card-head"><b>保研辅导</b><span>${hasP?'✓ 已选择':'点击选择'}</span></div>
          <p>重点展示本科院校、专业、保研去向、夏令营/预推免经历与申请规划案例，需提交学历证明核验。</p>
        </button>
        <button type="button" class="tl-qual-card ${hasC?'is-selected':''}" data-qual="competition" aria-pressed="${hasC}" onclick="tlV8ToggleQualification('competition')">
          <div class="tl-qual-card-head"><b>竞赛辅导</b><span>${hasC?'✓ 已选择':'点击选择'}</span></div>
          <p>重点展示可指导赛事与赛道、本人参赛获奖证明（与指导学生案例分开）、项目成果；学校与专业可选公开。</p>
        </button>
        <div class="tl-qual-note-box">
          <b>公共资料一次维护 · 两类资质分别审核</b>
          头像、昵称、个人简介与接单状态只维护一份。保研资质审核通过不会自动覆盖竞赛资质审核；未核验内容展示为「辅导者自述」。
        </div>
      </div>
      <div class="v8-step-actions tl-reg-actions">
        <button type="button" class="v8-btn secondary tl-reg-secondary" onclick="go('#/mentorAuth')">上一步</button>
        <button type="button" class="v8-btn primary tl-reg-primary" onclick="tlV8ConfirmQualifications()">继续填写 →</button>
      </div>
    </div>`;
  };

  window.tlV8ToggleQualification=function(q){
    if(q!=='postgrad'&&q!=='competition')return;
    const d=draft(), cur=quals(d);
    let next;
    if(cur.includes(q)){
      if(cur.length===1){toast('请至少保留一项辅导能力');return;}
      next=cur.filter(x=>x!==q);
    }else{
      next=[...cur,q];
    }
    const patch={qualifications:next};
    if(!next.includes('postgrad')&&d.showSchoolPublicly===undefined)patch.showSchoolPublicly=false;
    saveMentor(patch);
    render();
  };
  window.tlV8ConfirmQualifications=function(){
    const d=draft(), cur=quals(d);
    saveMentor({qualifications:cur});
    mentorStep=0;try{localStorage.setItem(STEP_KEY,'0');}catch(_){}
    go('#/mentorProfile');
  };

  const MBTI=['INTJ','INTP','ENTJ','ENTP','INFJ','INFP','ENFJ','ENFP','ISTJ','ISFJ','ESTJ','ESFJ','ISTP','ISFP','ESTP','ESFP'];
  const TEACHING_YEARS=['暂无辅导经验（新入驻）','1 年以内','1–2 年','2–3 年','3–5 年','5 年以上'];
  const REPLY_TIMES=['30 分钟内回复','1 小时内回复','2 小时内回复','当日内回复'];
  const POSTGRAD_CAP_GROUPS=[
    {group:'简历润色',items:['简历结构优化','科研经历表达','竞赛经历表达','个人陈述修改']},
    {group:'面试模拟',items:['综合面试','专业课面试','英语面试','面试复盘']},
    {group:'科研竞赛规划（保研延伸）',items:['已有项目经历梳理','文献阅读复盘','大创经历表达','竞赛经历复盘']},
    {group:'保研规划辅导',items:['院校定位','夏令营申请','预推免申请','全流程规划']}
  ];
  const COMP_CAP_GROUPS=[
    {group:'竞赛专项辅导',items:['赛事选题与赛道匹配','建模/算法/代码指导','作品打磨与实验验证','商业计划书与答辩模拟']}
  ];

  function stepsFor(d){
    const q=quals(d), hasP=q.includes('postgrad'), hasC=q.includes('competition');
    const step2Fields=[];
    if(hasP)step2Fields.push('school','major','destination','educationProof','summerCamp','preAdmission');
    if(hasC){
      if(!hasP)step2Fields.push('schoolOptional','majorOptional','showSchoolPublicly','identityProof');
      step2Fields.push('competitionIds','competitionTracks','personalAwards','personalAwardsProof','studentAwardCases','projectShowcase');
    }
    return [
      {title:'基本信息',sub:'公共基础资料（仅维护一份），可同时开通保研与竞赛资质',fields:['qualSwitch','avatarUrl','name','competitiveness','teachingYears','avgReplyTime','mbti','specialty','bio']},
      {title:hasP&&hasC?'双资质背景':hasC?'竞赛资质':'学历与入营',sub:hasC&&!hasP?'填写可指导赛事、本人获奖与指导案例（学校专业可选公开）':'按所选辅导能力填写对应的专业资质与证明',fields:step2Fields},
      {title:'服务能力',sub:'写明你能提供的辅导方向、服务说明与接单条件',fields:['capabilities','services','conditions','slots']},
      {title:'证书与经验',sub:'补充证明材料与脱敏指导案例，提交审核',fields:['achievements','certificates','certFiles','servedTypes','served','experience','cases']}
    ];
  }

  const fieldMeta={
    qualSwitch:['已开通辅导能力','qualSwitch',''],
    avatarUrl:['个人照片 / 头像（选填）','avatar',''],
    name:['姓名或称呼 *','input','例如：陈同学 / 周教练'],
    competitiveness:['核心竞争力词条（选填）','input','例如：计科夏令营优营 · 项目问答复盘 / 国赛数模国一'],
    teachingYears:['辅导经验 *','select',''],
    avgReplyTime:['常规回复时长（选填）','select',''],
    mbti:['MBTI 性格类型（选填）','select',''],
    specialty:['个人特长','input','例如：跨专业保研规划、数学建模优化、答辩模拟'],
    bio:['个人简介','textarea','简单介绍你的学习或参赛经历、辅导风格与优势'],
    school:['本科院校 *','input','例如：天津大学'],
    major:['本科专业 *','input','例如：金融学'],
    schoolOptional:['院校背景（选填）','input','例如：江城大学（可选择不对外公开）'],
    majorOptional:['专业方向（选填）','input','例如：应用统计（可选择不对外公开）'],
    showSchoolPublicly:['公开展示学校与专业','toggle',''],
    destination:['升学去向 / 录取院校与专业','input','例如：复旦大学金融专硕'],
    educationProof:['学历证明 *','proof',''],
    identityProof:['身份核验材料（竞赛教练后台核验）*','idProof',''],
    summerCamp:['夏令营入营情况','textarea','例如：清华经管夏令营入营、复旦泛海优秀营员（如无可填暂无）'],
    preAdmission:['预推免 / 推免入营情况','textarea','例如：上海交大安泰预推免拟录取、人大财政金融入营'],
    competitionIds:['可指导赛事（核心，多选）*','compPicker',''],
    competitionTracks:['擅长赛道与方向说明 *','input','例如：数学建模优化与论文写作、国创赛高教主赛道'],
    personalAwards:['本人参赛获奖记录（与指导案例分开）','textarea','例如：全国大学生数学建模竞赛国一（2024）、统计建模省一'],
    personalAwardsProof:['本人竞赛获奖证明上传','awardProof',''],
    studentAwardCases:['指导学生 / 团队获奖案例（须授权脱敏）','textarea','例如：指导 3 支大二/大三队伍完成国赛数模训练，其中 2 队获省级一等奖（已获学员授权脱敏）'],
    projectShowcase:['项目成果与指导记录说明（推荐）','textarea','例如：开源建模代码模板、作品原型截图与答辩复盘记录说明'],
    capabilities:['可提供的核心能力与服务 *','capabilities',''],
    services:['服务内容与能力补充说明','textarea','例如：可提供简历精修、模拟面试、数模赛前冲刺与论文逐段批注等'],
    conditions:['接单条件 / 偏好说明','textarea','例如：擅长计算机/数理方向；每周可约晚间及周末沟通'],
    slots:['每周期可接待人数','select',''],
    achievements:['科研 / 竞赛补充成果','textarea','请填写项目、论文、竞赛及个人贡献'],
    certificates:['荣誉与证书说明','textarea','例如：国家奖学金、美赛 M 奖、雅思 7.5、CCF 认证等'],
    certFiles:['荣誉 / 能力证书上传（选填）','certs',''],
    servedTypes:['曾服务对象背景（请脱敏）','textarea','例如：统计、计算机等专业；大二至大三学生'],
    served:['历史辅导人数（个人申报）','input','例如：曾辅导 5 位同学'],
    experience:['个人辅导经验','textarea','你通常如何帮助学生？有哪些方法和心得？'],
    cases:['典型服务案例（请脱敏）','textarea','描述学生原始需求、你提供的帮助和交付内容']
  };

  function formatFileSize(bytes){
    if(!bytes||bytes<1024)return (bytes||0)+' B';
    if(bytes<1024*1024)return (bytes/1024).toFixed(0)+' KB';
    return (bytes/1024/1024).toFixed(1)+' MB';
  }
  function proofBox(fieldKey, label, tip, d, uploadFn, removeFn){
    const proof=d[fieldKey]&&d[fieldKey].name?d[fieldKey]:null;
    const preview=proof?'<div class="v8-proof-card">'+(proof.preview?'<img class="v8-proof-thumb" src="'+proof.preview+'" alt="材料预览" />':'<span class="v8-proof-badge">PDF</span>')+'<div class="v8-proof-meta"><b>'+esc(proof.name)+'</b><small>'+esc(formatFileSize(proof.size))+' · 已上传 · 待平台核验</small></div><button type="button" class="v8-proof-remove" onclick="'+removeFn+'()">移除</button></div>':'';
    return '<div class="v8-field"><span>'+label+' <em class="v8-field-tip">'+tip+'</em></span>'+
      '<label class="v8-proof-upload"><span class="v8-proof-icon" aria-hidden="true">⬆</span><span><b>'+(proof?'重新上传材料':'上传证明材料')+'</b><small>支持 JPG / PNG / WEBP / PDF · 单份最大 8 MB</small></span><input type="file" aria-label="上传'+esc(label.replace(/\s*\*/g,''))+'" accept="image/*,.pdf" onchange="'+uploadFn+'(event)" /></label>'+
      preview+
      '<small>仅用于平台后台资质核验，不对外展示原件敏感信息。</small></div>';
  }
  function certUploadControl(d){
    const list=Array.isArray(d.certFiles)?d.certFiles:[];
    const items=list.length?'<div class="v8-uploaded-list">'+list.map((f,i)=>'<div class="v8-uploaded-item"><span>'+(f.isImage?'🖼':'▤')+'</span><div><b>'+esc(f.name)+'</b><small>'+esc(formatFileSize(f.size))+' · 已上传</small></div><button type="button" onclick="tlV8RemoveCertFile('+i+')">移除</button></div>').join('')+'</div>':'';
    return '<div class="v8-field"><span>荣誉 / 能力证书上传（选填，最多 6 份）</span>'+
      '<label class="v8-proof-upload compact"><span class="v8-proof-icon" aria-hidden="true">＋</span><span><b>上传获奖 / 英语 / 技能证书</b><small>支持 JPG / PNG / WEBP / PDF</small></span><input type="file" aria-label="上传证书" accept="image/*,.pdf" multiple onchange="tlV8UploadCertFiles(event)" /></label>'+
      items+'</div>';
  }
  function capabilityPickerControl(d){
    const selected=Array.isArray(d.capabilities)?d.capabilities:[];
    const q=quals(d);
    const groups=[...(q.includes('postgrad')?POSTGRAD_CAP_GROUPS:[]),...(q.includes('competition')?COMP_CAP_GROUPS:[])];
    return '<div class="v8-field"><span>可提供的核心能力与服务 * <em class="v8-field-tip">可多选</em></span>'+
      '<div class="v8-cap-groups">'+groups.map(g=>{
        const mainOn=selected.includes(g.group);
        return '<div class="v8-cap-group"><button type="button" class="v8-cap-main'+(mainOn?' active':'')+'" aria-pressed="'+mainOn+'" onclick="tlV8ToggleCapability(\''+esc(g.group)+'\')"><span>'+esc(g.group)+'</span><em>'+(mainOn?'✓ 已选':'选择')+'</em></button>'+
          '<div class="v8-cap-chips">'+g.items.map(item=>{
            const on=selected.includes(item);
            return '<button type="button" class="v8-cap-chip'+(on?' active':'')+'" aria-pressed="'+on+'" onclick="tlV8ToggleCapability(\''+esc(item)+'\')">'+esc(item)+'</button>';
          }).join('')+'</div></div>';
      }).join('')+'</div></div>';
  }
  function compPickerControl(d){
    const selected=Array.isArray(d.competitionIds)?d.competitionIds:[];
    const items=window.TL_COMPETITIONS?.ITEMS||[];
    return '<div class="v8-field"><span>可指导赛事（多选，参考 2023 版 84 项目录）*</span>'+
      '<div class="tl-comp-check-grid">'+items.map(c=>{
        const on=selected.includes(c.id);
        return '<label class="tl-comp-check-item'+(on?' is-checked':'')+'"><input type="checkbox" value="'+esc(c.id)+'"'+(on?' checked':'')+' onchange="tlV8ToggleCompetition(\''+esc(c.id)+'\')"><span>'+esc(c.shortName)+'</span></label>';
      }).join('')+'</div><small>已选 '+selected.length+' 项赛事；学生可在竞赛详情页按赛事直接找到你。</small></div>';
  }

  function mentorControl(id,d){
    const [label,type,placeholder]=fieldMeta[id];
    const keyMap={schoolOptional:'school',majorOptional:'major'};
    const realKey=keyMap[id]||id;
    const value=d[realKey]||'';
    if(type==='qualSwitch'){
      const q=quals(d), hasP=q.includes('postgrad'), hasC=q.includes('competition');
      return `<div class="v8-field"><span>已开通辅导能力 <em class="v8-field-tip">同一账号可双选，分别审核</em></span>
        <div class="v9-multiselect" role="group" aria-label="切换辅导能力">
          <button type="button" class="${hasP?'active':''}" aria-pressed="${hasP}" onclick="tlV8ToggleQualification('postgrad')">${hasP?'✓ ':''}保研辅导</button>
          <button type="button" class="${hasC?'active':''}" aria-pressed="${hasC}" onclick="tlV8ToggleQualification('competition')">${hasC?'✓ ':''}竞赛辅导</button>
        </div></div>`;
    }
    if(type==='toggle'){
      const on=!!d.showSchoolPublicly;
      return `<label class="tl-privacy-check" style="border-top:0;padding:4px 0"><input type="checkbox" ${on?'checked':''} onchange="tlV8ToggleShowSchool(this.checked)"><span><b>对外主页公开展示学校与专业</b><small>不勾选时前端主页隐藏学校与专业，平台后台仍按规则进行身份核验。</small></span></label>`;
    }
    if(type==='avatar'){
      const src=typeof d.avatarUrl==='string'&&d.avatarUrl?d.avatarUrl:'';
      const presets=[1,2,3,4,5,6].map(n=>`assets/avatars/pixel-mentor-${n}.webp`);
      return `<div class="v8-field"><span>个人照片 / 头像（选填） <em class="v8-field-tip">展示于规划师卡片、主页与消息列表</em></span>
        <div class="tl-avatar-upload-row">
          <span class="tl-avatar-upload-preview">${src?`<img${src.includes('assets/avatars/pixel-')?' class="tl-pixel-img"':''} src="${esc(src)}" alt="个人头像预览" />`:`<b>${esc((d.name||'头').slice(0,1))}</b>`}</span>
          <label class="v8-proof-upload compact" style="flex:1"><span class="v8-proof-icon" aria-hidden="true">📷</span><span><b>${src?'更换个人照片':'上传个人照片'}</b><small>支持 JPG / PNG / WEBP · 自动压缩</small></span><input type="file" aria-label="上传个人头像照片" accept="image/png,image/jpeg,image/webp" onchange="tlV8UploadAvatar(event)" /></label>
          ${src?'<button type="button" class="v8-proof-remove" onclick="tlV8RemoveAvatar()">移除</button>':''}
        </div>
        <div class="tl-avatar-preset-wrap">
          <small class="tl-avatar-preset-title">或直接选用像素风默认头像（星露谷风格）：</small>
          <div class="tl-avatar-preset-row">${presets.map((pUrl,i)=>`<button type="button" class="tl-avatar-preset-btn ${src===pUrl?'is-active':''}" aria-pressed="${src===pUrl}" aria-label="选择像素风头像 ${i+1}" onclick="tlV8SelectPresetAvatar('${pUrl}')"><img class="tl-pixel-img" src="${pUrl}" alt="像素风头像 ${i+1}" /></button>`).join('')}</div>
        </div>
        <small>未上传时默认展示姓氏头像或所选像素风头像；自定义照片仅保存在本机演示存储中。</small></div>`;
    }
    if(type==='proof')return proofBox('educationProof','学历证明 *','学信网证明 / 学生证 / 录取通知书',d,'tlV8UploadEduProof','tlV8RemoveEduProof');
    if(type==='idProof')return proofBox('identityProof','身份核验材料 *','学生证 / 工作证 / 身份核验件（仅后台可见）',d,'tlV8UploadIdProof','tlV8RemoveIdProof');
    if(type==='awardProof')return proofBox('personalAwardsProof','本人参赛获奖证明（选填）','个人获奖证书扫描件或 PDF，审核后标注绿色已核验',d,'tlV8UploadAwardProof','tlV8RemoveAwardProof');
    if(type==='compPicker')return compPickerControl(d);
    if(type==='certs')return certUploadControl(d);
    if(type==='capabilities')return capabilityPickerControl(d);
    if(id==='teachingYears'){
      return '<label class="v8-field"><span>'+label+'</span><select name="teachingYears" onchange="tlV8MentorField(\'teachingYears\',this.value)"><option value="">请选择辅导经验</option>'+TEACHING_YEARS.map(v=>'<option value="'+esc(v)+'"'+(value===v?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select><small>请按实际情况选择辅导年限，帮助学生了解你。</small></label>';
    }
    if(id==='avgReplyTime'){
      return '<label class="v8-field"><span>'+label+'</span><select name="avgReplyTime" onchange="tlV8MentorField(\'avgReplyTime\',this.value)"><option value="">请选择常规回复时长</option>'+REPLY_TIMES.map(v=>'<option value="'+esc(v)+'"'+(value===v?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select><small>会展示在你的商品卡片与服务详情中，帮助学生建立响应预期。</small></label>';
    }
    if(id==='mbti'){
      return '<label class="v8-field"><span>'+label+'</span><select name="mbti" onchange="tlV8MentorField(\'mbti\',this.value)"><option value="">暂不填写</option>'+MBTI.map(v=>'<option value="'+v+'"'+(value===v?' selected':'')+'>'+v+'</option>').join('')+'</select><small>仅用于了解沟通偏好，不作为服务能力或推荐排序依据。</small></label>';
    }
    if(id==='slots'){
      const opts=['0','1','2','3','4','5'];
      return '<label class="v8-field"><span>'+label+'</span><select name="slots" onchange="tlV8MentorField(\'slots\',this.value)">'+opts.map(v=>'<option value="'+v+'"'+(String(value||'3')===v?' selected':'')+'>'+v+' 人</option>').join('')+'</select></label>';
    }
    const attr=' oninput="tlV8MentorField(\''+realKey+'\',this.value)"';
    if(type==='textarea')return '<label class="v8-field"><span>'+label+'</span><textarea name="'+realKey+'" rows="'+(realKey==='bio'||realKey==='summerCamp'||realKey==='preAdmission'?3:4)+'" maxlength="'+(realKey==='bio'?300:1000)+'" placeholder="'+placeholder+'"'+attr+'>'+esc(value)+'</textarea></label>';
    return '<label class="v8-field"><span>'+label+'</span><input name="'+realKey+'" maxlength="120" placeholder="'+placeholder+'" value="'+esc(value)+'"'+attr+' /></label>';
  }

  function mentorWizard(){
    if(T.role!=='mentor')return '<div class="page tl-v2-page"><p>请切换到服务者身份后完善资料。</p></div>';
    const d=draft(), steps=stepsFor(d), step=steps[mentorStep]||steps[0];
    const registration=window.TongluRegistration;
    const intro=mentorStep===3?'<div class="v8-declaration">本人参赛获奖与指导学生获奖已如实分开填写；平台仅对审核通过项显示绿色「已核验」，未核验项将标注为「辅导者自述」。</div>':'';
    const files=window.__TLV5?.getState().mentor.files||[];
    return '<div class="page tl-v2-page v8-mentor-wizard tl-registration tl-reg-wizard">'+registration.stepper(steps,mentorStep,'tlV8MentorGo')+
      '<section class="tl-reg-panel">'+registration.heading(step.title,mentorStep,step.sub)+
      (mentorStep===0?registration.resumeBar('mentor',files.some(file=>file.ok),window.__TLV5?.getState().mentor.text):'')+
      '<div class="v8-step-fields tl-reg-fields" id="v8-mentor-manual-fields">'+step.fields.map(id=>mentorControl(id,d)).join('')+'</div>'+intro+
      '<div class="v8-step-actions tl-reg-actions"><button type="button" class="v8-btn secondary tl-reg-secondary" onclick="'+(mentorStep>0?'tlV8MentorGo('+(mentorStep-1)+')':"go('#/mentorQualifications')")+'">上一步</button>'+
      (mentorStep<3?'<button type="button" class="v8-btn primary tl-reg-primary" onclick="tlV8MentorGo('+(mentorStep+1)+')">下一步 →</button>':'<button type="button" class="v8-btn primary tl-reg-primary" onclick="tlV8MentorSave()">'+(d.registered?'保存修改':'完成注册并进入')+'</button>')+'</div>'+
      '<button type="button" class="tl-reg-manual" onclick="go(\'#/choose\')">返回身份选择</button><p class="tl-reg-footnote">请填写真实资料，认证状态以平台实际分项审核结果为准。</p></section></div>';
  }

  window.tlV8FocusMentorManual=function(){
    const box=document.getElementById('v8-mentor-manual-fields');
    if(!box)return;
    box.scrollIntoView({behavior:'smooth',block:'center'});
    const first=box.querySelector('input,select,textarea');
    if(first)setTimeout(()=>first.focus({preventScroll:true}),240);
  };
  window.tlV8MentorField=function(id,value){
    if(!fieldMeta[id]&&!['school','major'].includes(id))return;
    const patch={};patch[id]=String(value||'').trim().slice(0,id==='bio'?300:1000);
    saveMentor(patch);
  };
  window.tlV8ToggleShowSchool=function(checked){
    saveMentor({showSchoolPublicly:!!checked});
    render();
  };
  window.tlV8ToggleCompetition=function(compId){
    const d=draft(), cur=Array.isArray(d.competitionIds)?d.competitionIds.slice():[];
    const idx=cur.indexOf(compId);
    if(idx>=0)cur.splice(idx,1);else cur.push(compId);
    saveMentor({competitionIds:cur});
    render();
  };
  window.tlV8ToggleCapability=function(name){
    const d=draft();
    const cur=Array.isArray(d.capabilities)?d.capabilities.slice():[];
    const idx=cur.indexOf(name);
    if(idx>=0)cur.splice(idx,1);else cur.push(name);
    const patch={capabilities:cur};
    if(!String(d.services||'').trim()&&cur.length)patch.services=cur.join('、');
    saveMentor(patch);
    render();
  };
  function uploadSingleProof(event, fieldKey, label){
    const input=event.target, f=input&&input.files&&input.files[0];
    if(!f)return;
    if(f.size>8*1024*1024){toast(label+'不能超过 8 MB');input.value='';return;}
    const isImg=/^image\//i.test(f.type)||/\.(png|jpe?g|webp|gif)$/i.test(f.name);
    const isPdf=/pdf$/i.test(f.type)||/\.pdf$/i.test(f.name);
    if(!isImg&&!isPdf){toast('请上传图片（JPG/PNG/WEBP）或 PDF 格式材料');input.value='';return;}
    const commit=preview=>{
      saveMentor({[fieldKey]:{name:String(f.name).slice(0,120),size:f.size,type:f.type||(isPdf?'application/pdf':'image/*'),preview:preview||'',uploadedAt:new Date().toISOString()}});
      try{input.value='';}catch(_){}
      toast(label+'已上传');
      render();
    };
    if(isImg&&f.size<=900*1024&&typeof FileReader!=='undefined'){
      const reader=new FileReader();
      reader.onload=()=>commit(typeof reader.result==='string'?reader.result:'');
      reader.onerror=()=>commit('');
      reader.readAsDataURL(f);
    }else{commit('');}
  }
  window.tlV8UploadEduProof=e=>uploadSingleProof(e,'educationProof','学历证明');
  window.tlV8UploadAvatar=function(event){
    const input=event.target, f=input&&input.files&&input.files[0];
    if(!f)return;
    if(f.size>5*1024*1024){toast('个人照片不能超过 5 MB');input.value='';return;}
    if(!/^image\/(png|jpeg|webp)$/i.test(f.type)&&!/\.(png|jpe?g|webp)$/i.test(f.name)){toast('请上传 JPG、PNG 或 WEBP 格式照片');input.value='';return;}
    const reader=new FileReader();
    reader.onload=function(){
      const raw=typeof reader.result==='string'?reader.result:'';
      if(!raw){toast('照片读取失败');return;}
      const img=new Image();
      img.onload=function(){
        try{
          const max=320, ratio=Math.min(1,max/Math.max(img.width||1,img.height||1));
          const w=Math.max(1,Math.round(img.width*ratio)), h=Math.max(1,Math.round(img.height*ratio));
          const c=document.createElement('canvas');c.width=w;c.height=h;
          c.getContext('2d').drawImage(img,0,0,w,h);
          const dataUrl=c.toDataURL('image/jpeg',0.82);
          saveMentor({avatarUrl:dataUrl});
          try{input.value='';}catch(_){}
          toast('个人照片已更新');
          render();
        }catch(_){
          if(raw.length<=300000){saveMentor({avatarUrl:raw});toast('个人照片已更新');render();}
          else toast('照片体积过大，请换一张更小的图片');
        }
      };
      img.onerror=function(){toast('无法解析该图片文件');};
      img.src=raw;
    };
    reader.onerror=function(){toast('照片读取失败');};
    reader.readAsDataURL(f);
  };
  window.tlV8SelectPresetAvatar=function(url){
    if(!/^assets\/avatars\/pixel-mentor-[1-6]\.webp$/.test(String(url||'')))return;
    saveMentor({avatarUrl:url});
    toast('已切换像素风头像');
    render();
  };
  window.tlV8RemoveAvatar=function(){saveMentor({avatarUrl:''});toast('已移除个人照片');render();};
  window.tlV8RemoveEduProof=()=>{saveMentor({educationProof:null});toast('已移除学历证明');render();};
  window.tlV8UploadIdProof=e=>uploadSingleProof(e,'identityProof','身份核验材料');
  window.tlV8RemoveIdProof=()=>{saveMentor({identityProof:null});toast('已移除身份核验材料');render();};
  window.tlV8UploadAwardProof=e=>uploadSingleProof(e,'personalAwardsProof','本人获奖证明');
  window.tlV8RemoveAwardProof=()=>{saveMentor({personalAwardsProof:null});toast('已移除本人获奖证明');render();};
  window.tlV8UploadCertFiles=function(event){
    const input=event.target, selected=Array.from(input&&input.files||[]);
    if(!selected.length)return;
    const d=draft();
    const list=Array.isArray(d.certFiles)?d.certFiles.slice():[];
    let added=0;
    for(const f of selected){
      if(list.length>=6){toast('最多上传 6 份证书证明');break;}
      if(f.size>8*1024*1024){toast(f.name+' 超过 8 MB，已跳过');continue;}
      const isImg=/^image\//i.test(f.type)||/\.(png|jpe?g|webp|gif)$/i.test(f.name);
      const isPdf=/pdf$/i.test(f.type)||/\.pdf$/i.test(f.name);
      if(!isImg&&!isPdf){toast(f.name+' 格式不支持，请上传图片或 PDF');continue;}
      list.push({name:String(f.name).slice(0,120),size:f.size,isImage:isImg,uploadedAt:new Date().toISOString()});
      added++;
    }
    try{input.value='';}catch(_){}
    if(added){saveMentor({certFiles:list});toast('已添加 '+added+' 份证书证明');render();}
  };
  window.tlV8RemoveCertFile=function(index){
    const d=draft();
    const list=Array.isArray(d.certFiles)?d.certFiles.slice():[];
    list.splice(index,1);
    saveMentor({certFiles:list});
    render();
  };
  function validateMentorStep(n){
    const d=draft(), q=quals(d), hasP=q.includes('postgrad'), hasC=q.includes('competition');
    if(n===0&&!String(d.name||'').trim()){toast('请先填写姓名或称呼');return false;}
    if(n===1){
      if(hasP&&(!String(d.school||'').trim()||!String(d.major||'').trim())){toast('开通保研辅导需先填写本科院校和专业');return false;}
      if(hasC&&!(Array.isArray(d.competitionIds)&&d.competitionIds.length)&&!String(d.competitionTracks||'').trim()){toast('开通竞赛辅导请至少选择一项可指导赛事或填写擅长赛道');return false;}
    }
    if(n===2&&!(Array.isArray(d.capabilities)&&d.capabilities.length)&&!String(d.services||'').trim()){toast('请至少选择一项服务能力或填写服务说明');return false;}
    return true;
  }
  window.tlV8MentorGo=function(n){
    if(!Number.isInteger(n)||n<0||n>3)return;
    if(n>mentorStep){for(let i=mentorStep;i<n;i++){if(!validateMentorStep(i)){mentorStep=i;render();return;}}}
    mentorStep=n;try{localStorage.setItem(STEP_KEY,String(n));}catch(_){}
    render();
    document.querySelector('.tl-reg-heading h1')?.focus({preventScroll:true});
  };
  window.tlV8ResetMentorStep=function(){mentorStep=0;try{localStorage.setItem(STEP_KEY,'0');}catch(_){}};
  window.tlV8MentorSave=function(){
    const d=draft(), q=quals(d), hasP=q.includes('postgrad'), hasC=q.includes('competition');
    for(let i=0;i<3;i++){if(!validateMentorStep(i)){mentorStep=i;try{localStorage.setItem(STEP_KEY,String(i));}catch(_){}render();return;}}
    if(hasP&&(!d.educationProof||!d.educationProof.name)){
      toast('开通保研辅导需先上传学历证明');
      mentorStep=1;try{localStorage.setItem(STEP_KEY,'1');}catch(_){}
      render();
      return;
    }
    if(hasC&&!hasP&&!d.identityProof?.name&&!d.educationProof?.name&&!d.personalAwardsProof?.name&&!(d.certFiles?.length)){
      toast('开通竞赛辅导需先上传身份核验材料或本人获奖证明');
      mentorStep=1;try{localStorage.setItem(STEP_KEY,'1');}catch(_){}
      render();
      return;
    }
    const wasRegistered=!!d.registered;
    const caps=Array.isArray(d.capabilities)?d.capabilities:[];
    const servicesText=String(d.services||'').trim()||caps.join('、');
    if(!saveMentor({...d,qualifications:q,services:servicesText,updatedAt:new Date().toISOString(),declared:true,registered:true}))return;
    syncDraftMbti();
    toast(wasRegistered?'服务者资料已更新':'服务者注册资料已保存');
    go(wasRegistered?'#/mentorMe':'#/messages');
  };
  window.tlV8ApplyParsedMentor=function(silent){
    if(!window.__TLV5||!window.__TLV5.getState)return;
    const st=window.__TLV5.getState().mentor;
    const f=st&&st.fields||{};
    const d=draft();
    const patch={};
    ['name','mbti','school','major','destination','summerCamp','preAdmission','specialty','certificates','services','servedTypes','served','results','experience','cases'].forEach(k=>{
      if(f[k]&&!String(d[k]||'').trim())patch[k]=String(f[k]).slice(0,k==='experience'||k==='cases'||k==='results'||k==='services'||k==='servedTypes'||k==='summerCamp'||k==='preAdmission'||k==='certificates'?1000:150);
    });
    if(f.achievements&&!String(d.achievements||'').trim())patch.achievements=String(f.achievements).slice(0,1000);
    const bio=[f.achievements,f.experience].filter(Boolean).join('；');
    if(bio&&!String(d.bio||'').trim())patch.bio=bio.slice(0,300);
    if(!Object.keys(patch).length){if(!silent)toast('暂未识别出可填入的资料，请手动填写');return;}
    saveMentor(patch);
    if(!silent){render();toast('已将识别结果填入资料步骤，请检查并修改');}
  };
  window.tlV8ImportMentor=function(){
    const box=document.getElementById('v5-mentor-text');
    if(box&&box.value&&window.v5KeepText)window.v5KeepText('mentor',box.value);
    if(!window.v5Analyze||!window.__TLV5){toast('暂时无法整理资料，请刷新页面后重试');return;}
    window.v5Analyze('mentor',{silent:true});
    window.tlV8ApplyParsedMentor(false);
  };
  PAGES.mentorProfile=mentorWizard;

  const oldMe=PAGES.me;
  window.tlV8ScrollPlan=function(){
    const cards=[...document.querySelectorAll('.tl-v3-card')];
    const target=cards.find(el=>/MY ROADMAP|我的行动时间线/.test(el.textContent||''))||document.querySelector('.tl-v3-empty-plan');
    if(target)target.scrollIntoView({behavior:'smooth',block:'start'});else toast('请先完善个人资料，生成行动计划');
  };
  PAGES.me=function(){
    let html=oldMe();
    if(T.role!=='student')return html;
    const bg=T.bg||{}, goals=Array.isArray(bg.goals)?bg.goals:[];
    const consultations=consults().length;
    const ready=!!(T.profileReady&&T.profileReady());
    const banner='<section class="v8-profile-banner"><div class="v8-profile-avatar">同</div><div class="v8-profile-copy"><b>学生个人档案</b><small>'+esc([bg.grade,...goals].filter(Boolean).join(' · ')||'完善个人资料，开启个性化服务')+'</small><span class="v8-profile-state '+(ready?'ready':'')+'">'+(ready?'资料已确认':'资料待完善')+'</span></div><button onclick="go(\'#/profile\')">编辑 ›</button></section>';
    const shortcuts='<section class="v8-my-shortcuts-wrap"><div class="v8-shortcuts-title"><b>常用功能</b><small>个人申请与服务入口</small></div><div class="v8-my-shortcuts">'+
      '<button onclick="go(\'#/messages\')"><span class="v8-shortcut-icon">✉</span><b>消息中心</b><small>'+consultations+' 个咨询会话</small></button>'+
      '<button onclick="tlV8ScrollPlan()"><span class="v8-shortcut-icon">▤</span><b>行动计划</b><small>查看成长任务</small></button>'+
      '<button onclick="S.schoolView=\'saved\';go(\'#/school\')"><span class="v8-shortcut-icon">☆</span><b>院校收藏</b><small>已收藏院校</small></button>'+
      '<button onclick="S.providerView=\'saved\';go(\'#/providers\')"><span class="v8-shortcut-icon">♡</span><b>服务者收藏</b><small>已收藏服务者</small></button></div></section>';
    html=html.replace(/<section class="tl-v3-card"><h3>消息与咨询<\/h3>[\s\S]*?<\/section>/,'');
    const marker='<span class="tl-v3-gold-label">学生体验</span></div>';
    if(html.includes(marker))html=html.replace(marker,marker+banner+shortcuts);
    else html=html.replace('<div class="page tl-v2-page tl-v3-my">','<div class="page tl-v2-page tl-v3-my">'+banner+shortcuts);
    return html;
  };

  /* 聊天会话与安全线索 */
  window.openTongluConversation=function(id){const c=consults().find(x=>x.id===id&&canReadChat(x));if(!c){toast('没有找到该会话');return;}window.TongluMessages?.readChat(id);setActive(id);go('#/conversation');};
  window.startTongluConsult=function(providerId){
    if(T.role!=='student'){toast('请以学生身份开始咨询');return;}
    const p=getProvider(providerId);if(!p){toast('没有找到该服务者');return;}
    let c=consults().find(x=>x.providerId===providerId&&!x.demandId);
    if(!c){c={id:'chat-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),providerId,studentName:T.bg.name||'同路同学',entries:[],updatedAt:new Date().toISOString()};consults().unshift(c);}
    setActive(c.id);persistChats();go('#/conversation');
  };
  window.startTongluDemandChat=function(demand){
    if(T.role!=='mentor'){toast('请先切换到服务者身份发起沟通');return null;}
    if(!demand||!demand.id){toast('没有找到这条需求');return null;}
    let auth;
    try{auth=window.TongluMarket?.requireMentor?.(true);}catch(err){toast(err.message||'请先完成服务者资料注册');return null;}
    if(!auth?.mentorId){toast('请先完成服务者登录');return null;}
    const list=consults();
    let c=list.find(x=>x&&x.demandId===demand.id&&x.providerId===auth.mentorId);
    const redact=v=>String(v||'').replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g,'[手机号已隐藏]').replace(/(?<!\d)\d{17}[\dXx](?!\d)/g,'[证件号已隐藏]').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[邮箱已隐藏]');
    const mentorProfile=window.TongluMarket?.profile?.()||{};
    const compTitle=demand.competitionId?(window.TL_COMPETITIONS?.byId?.(demand.competitionId)?.shortName||''):'';
    const snap={
      id:demand.id,
      title:(demand.categories||[]).join(' · ')||'辅导服务需求',
      categories:Array.isArray(demand.categories)?demand.categories.slice():[],
      discipline:demand.discipline||'通用学科',
      businessLine:TL13.demandLine(demand),
      competitionName:compTitle,
      major:redact(demand.major||'').slice(0,40),
      grade:redact(demand.grade||'').slice(0,20),
      description:redact(demand.description||'').slice(0,120)
    };
    if(!c){
      const labelMajor=snap.major?(' · '+snap.major.slice(0,12)):'';
      c={
        id:'chat-demand-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),
        providerId:auth.mentorId,
        providerName:mentorProfile.name||'服务者',
        demandId:demand.id,
        demandSnapshot:snap,
        studentName:'匿名学生'+labelMajor,
        entries:[{who:'system',text:'已发起咨询，确认方案后生成订单。',at:new Date().toISOString()}],
        updatedAt:new Date().toISOString()
      };
      list.unshift(c);
    }else{
      c.demandSnapshot=snap;
      c.providerName=mentorProfile.name||c.providerName||'服务者';
      c.updatedAt=new Date().toISOString();
    }
    setActive(c.id);
    persistChats();
    window.TongluMessages?.readChat?.(c.id);
    go('#/conversation');
    return c;
  };
  window.tlAppendDemandSystemNote=function(demandId,text){
    if(!demandId||!text)return;
    const mid=window.TongluMarket?.auth?.()?.mentorId||'';
    const target=consults().find(x=>x&&x.demandId===demandId&&(!mid||x.providerId===mid));
    if(!target)return;
    target.entries=Array.isArray(target.entries)?target.entries:[];
    target.entries.push({who:'system',text,at:new Date().toISOString()});
    target.updatedAt=new Date().toISOString();
    persistChats();
  };
  function pushSafetyClue(chat,source,type,summary){
    try{
      const key='tonglu-admin-safety-v1';
      const rows=JSON.parse(localStorage.getItem(key)||'[]');
      const list=Array.isArray(rows)?rows:[];
      if(source==='user_report'&&list.some(x=>x.chatId===chat.id&&x.source==='user_report'&&Date.now()-Date.parse(x.createdAt||0)<60000))return false;
      const p=getProvider(chat.providerId);
      const pName=(p&&p.name)||chat.skuSnapshot?.providerName||'服务者';
      const sName=chat.studentName||T.bg?.name||'同路同学';
      const snippet=(chat.entries||[]).slice(-5).map((e,idx)=>({index:idx,who:e.who,sender:e.who==='mentor'?pName+'（服务者）':e.who==='system'?'系统提示':sName+'（学生）',text:e.text,at:e.at,flagged:!!e.flagged,hiddenByAdmin:!!e.hiddenByAdmin}));
      list.unshift({id:'CLUE-LIVE-'+Date.now().toString(36).toUpperCase().slice(-5),chatId:chat.id,providerId:chat.providerId,providerName:pName,studentName:sName,risk:source==='rule_hit'?'high':'medium',source,sourceLabel:source==='rule_hit'?'规则命中':'用户举报',type,status:'pending',hitSummary:summary,officialHint:'',contextSnippet:snippet,attachment:null,liveSync:true,createdAt:new Date().toISOString(),slaMinutes:30,decision:null,appeal:null});
      localStorage.setItem(key,JSON.stringify(list.slice(0,80)));
      return true;
    }catch(_){return false;}
  }
  window.tlV8ReportChat=function(){
    const c=currentChat();if(!c){toast('没有找到当前会话');return;}
    const created=pushSafetyClue(c,'user_report','用户举报疑似外部导流或私下交易','当事人在会话页提交交易安全举报，等待审核员核查限定上下文。');
    toast(created?'举报已保存至本机记录':'未保存，请检查重复举报或存储空间');
  };
  window.tlV8SendMessage=function(event){
    event.preventDefault();
    const c=currentChat();if(!c){toast('会话不存在，请返回服务者详情重新发起');return;}
    if(TL13.restricted(c))return toast('请等待学生回复并保持推荐授权');
    const field=event.target.elements.message;
    const text=String(field&&field.value||'').trim().slice(0,500);
    if(!text)return;
    const flagged=/(?<!\d)1[3-9]\d{9}(?!\d)|(?:微信号?|加\s*[vV微]|wx[:：]?|WX[:：]?|QQ[:：]?\s*\d{6,}|二维码|私下转|微信转|支付宝转)/i.test(text);
    c.entries=Array.isArray(c.entries)?c.entries:[];
    c.entries.push({text,who:T.role==='mentor'?'mentor':'me',at:new Date().toISOString(),status:'本机保存',flagged});
    c.updatedAt=new Date().toISOString();
    if(flagged)toast('请在站内沟通，谨防私下转账');
    if(flagged)pushSafetyClue(c,'rule_hit','实时消息命中外部联系方式/私下交易规则','发送后人工审核触发：消息疑似包含手机号、微信号或站外转账引导，待审核员核查。');
    if(persistChats()){render();const log=document.querySelector('.v8-chat-log');if(log)log.scrollTop=log.scrollHeight;}
  };
  window.tlV8Appointment=function(){
    const c=currentChat(),p=c&&getProvider(c.providerId);
    const order=c&&TL13.chatOrder(c);
    if(order)return go('#/orderDetail/'+encodeURIComponent(order.id));
    if(c?.demandId)return viewStudentDemand(c.demandId);
    if(c&&!c.skuId)return go('#/providerDetail/'+encodeURIComponent(c.providerId));
    if(c?.skuId){go('#/sku/'+encodeURIComponent(c.skuId));return;}
    if(!p){toast('暂时找不到这位服务者，请返回集市重新选择');return;}
    if(typeof remain==='function'&&remain(p)===0){toast('该服务者当前名额已满');return;}
    if(!p.services||!p.services.length){toast('这位服务者暂未发布可预约服务，可以先查看其他服务');return;}
    go('#/providers');toast('请在同路集市查看当前在售服务');
  };
  window.tlV8Remind=function(){
    const c=currentChat(),p=c&&getProvider(c.providerId);
    if(!c||!p){toast('暂时找不到这位服务者，请返回集市重新选择');return;}
    const now=Date.now();
    if(c.lastRemindedAt&&(now-Number(c.lastRemindedAt))<TL13.config.reminderMs){
      toast('已记录提醒，请稍后查看会话');
      return;
    }
    c.entries=Array.isArray(c.entries)?c.entries:[];
    c.entries.push({text:'已记录提醒：希望 '+p.name+' 尽快回复你的消息',who:'system',at:new Date().toISOString()});
    c.lastRemindedAt=now;
    c.updatedAt=new Date().toISOString();
    if(persistChats()){
      toast('提醒已保存在此设备，暂未发送给对方');
      render();
      const log=document.querySelector('.v8-chat-log');
      if(log)log.scrollTop=log.scrollHeight;
    }
  };
  window.tlV8Phone=window.tlV8Remind;
  PAGES.messages=function(){return window.TongluMessages?TL13.reminders()+window.TongluMessages.page():'<div class="page"><p role="status">正在载入消息…</p></div>';};
  PAGES.conversation=function(){
    const c=currentChat();
    if(!c)return '<div class="page tl-v2-page v8-chat-page"><div class="v8-empty"><b>没有找到这段会话</b><button onclick="go(\'#/messages\')">返回消息中心</button></div></div>';
    window.TongluMessages?.readChat(c.id);
    const marketP=T.role!=='mentor'?(window.TongluMarket?.providers?.({includeIds:[c.providerId],includeAll:true})?.find(x=>x.id===c.providerId)||null):null;
    const p=getProvider(c.providerId),name=T.role==='mentor'?(c.studentName||'学生咨询'):(marketP?.name||p&&p.name||c.providerName||'服务者'),brief=T.role==='mentor'?(c.demandSnapshot?'匿名需求售前咨询':'来自学生的咨询'):(c.demandSnapshot?'响应你的需求咨询':(marketP?.competitiveness||p&&p.brief||'同路服务者'));
    const liveDemand=c.demandId?(window.TongluMarket?.demands?.().find(x=>x.id===c.demandId)||null):null;
    const dSnap=c.demandSnapshot||null;
    const dState=liveDemand?(liveDemand.status==='withdrawn'?'withdrawn':liveDemand.acceptStatus==='completed'?'completed':liveDemand.acceptStatus==='accepted'?'accepted':'open'):'open';
    const dStateText=({open:'沟通中',accepted:'已响应 · 请核对订单',completed:'已完成',withdrawn:'已撤回'})[dState]||'咨询中';
    const linkedOrder=TL13.chatOrder(c);
    const hasQuote=c.entries?.some(e=>e.quote&&!e.hiddenByAdmin);
    const canOffer=T.role==='mentor'&&(dState==='open'?TongluMarket.workbench().accepting:dState==='accepted'&&liveDemand?.acceptedBy?.mentorId===c.providerId);
    const demandBar=dSnap?`<section class="v9-provider tl-chat-sku-bar tl-chat-demand-bar" data-chat-demand-id="${esc(c.demandId)}">
      <div class="tl-chat-demand-info">
        <small>${esc(dStateText)} · ${TL13.labels[dSnap.businessLine]||'同路前辈'} · ${esc(dSnap.discipline||'通用学科')}</small>
        <b>${esc(dSnap.title||'学生匿名需求')}</b>
        <p>${esc(dSnap.description||'')}</p>
      </div>
      <div class="tl-chat-demand-btns">
        ${T.role==='mentor'
          ? `<button type="button" class="tl-chat-demand-view" onclick="viewStudentDemand('${esc(c.demandId)}')">详情</button>${linkedOrder?`<button class="v9-primary" data-u="order" data-id="${esc(linkedOrder.id)}">查看订单</button>`:canOffer?'<button type="button" class="v9-primary" onclick="TL13.quote()">发送方案</button>':''}`
          : `<button type="button" class="tl-chat-demand-view" onclick="go('#/${TongluMarket.skuOrders().some(o=>o.demandId===c.demandId)?'studentOrders':'studentDemandList'}')">${TongluMarket.skuOrders().some(o=>o.demandId===c.demandId)?'查看订单':'我的需求'}</button>`}
      </div>
    </section>`:'';
    const peerAvatarSrc=marketP?.avatarUrl&&(/^(?:assets\/(?:market|avatars)\/[a-zA-Z0-9_-]+\.(?:png|webp|jpg|jpeg)|data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+|https:\/\/[^\s"'<>\\]+)$/.test(marketP.avatarUrl))?marketP.avatarUrl:'';
    const renderAvatarHtml=(fallback)=>peerAvatarSrc&&T.role!=='mentor'?`<img${peerAvatarSrc.includes('assets/avatars/pixel-')?' class="tl-pixel-img"':''} src="${esc(peerAvatarSrc)}" alt="" />`:esc(fallback);
    const entries=(c.entries||[]).map(e=>{
      const time=e.at?new Date(e.at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):'';
      if(e.who==='system'){
        return '<div class="v8-chat-system"><span>'+esc(e.text)+(time?' · '+esc(time):'')+'</span></div>';
      }
      const incoming=T.role==='mentor'?(e.who!=='mentor'):(e.who==='mentor'||e.from==='mentor');
      const avatar=T.role==='mentor'?'学':name.slice(0,1);
      const displayText=e.hiddenByAdmin?'[该消息因违反平台交易安全规范已被隐藏，如有误判可提交申诉复核]':e.text;
      const body=e.hiddenByAdmin?esc(displayText):window.TL13?.quoteCard(e,c)||window.TongluChatFiles?.attachmentCard(e)||esc(displayText);
      return '<div class="v8-chat-row '+(incoming?'incoming':'outgoing')+'">'+(!incoming?'<span class="v8-chat-bubble'+(e.hiddenByAdmin?' is-admin-hidden':'')+'">'+body+'<small class="v8-chat-time">'+esc(time)+'</small></span>':'<span class="v8-chat-avatar" '+(T.role==='student'?'role="button" tabindex="0" data-profile="'+esc(c.providerId)+'"':'')+'>'+renderAvatarHtml(avatar)+'</span><span class="v8-chat-bubble'+(e.hiddenByAdmin?' is-admin-hidden':'')+'">'+body+'<small class="v8-chat-time">'+esc(time)+'</small></span>')+'</div>';
    }).join('');
    const actions=`<div class="v8-chat-actions">${T.role==='student'?'<button type="button" onclick="tlV8Appointment()">'+(linkedOrder?'查看订单':c.demandId?'需求详情':c.skuId?'服务详情':'前辈主页')+'</button><button type="button" onclick="tlV8Remind()">提醒回复</button>':''}<button type="button" data-u="help">联系客服</button></div>`;
    const placeholder=T.role==='mentor'?'回复学生消息…':'发送消息…';
    return '<div class="page tl-v2-page v8-chat-page"><header class="v8-chat-header"><button class="v8-chat-back" onclick="TL13.returnToSource()||go(\'#/messages\')" aria-label="返回">‹</button><span class="v8-thread-avatar" '+(T.role==='student'?'role="button" tabindex="0" data-profile="'+esc(c.providerId)+'"':'')+'>'+renderAvatarHtml(T.role==='mentor'?'学':name.slice(0,1))+'</span><span class="v8-chat-person"><b>'+esc(name)+'</b><small>'+(T.role==='student'?TL13.count(c.providerId)+' 人关注 · ':'')+esc(brief)+'</small></span><button type="button" class="v8-chat-report" onclick="tlV8ReportChat()" aria-label="交易安全举报" title="交易安全举报（非咨询客服）">举报</button></header>'+
      (c.skuSnapshot&&!hasQuote&&!linkedOrder?'<section class="v9-provider tl-chat-sku-bar u-mini"><div><b>'+esc(c.skuSnapshot.title)+'</b><p>¥'+esc(c.skuSnapshot.price)+'</p></div>'+(T.role==='student'&&c.skuId?'<button type="button" class="v9-primary" onclick="tlOpenOrderPay(\''+esc(c.skuId)+'\')">立即购买</button>':'')+'</section>':'')+
      demandBar+
      (c.recommended&&T.role==='student'?'<button class="u-btn" data-u="block">拒收主动联系</button>':'')+
      actions+
      '<div class="v8-chat-log">'+(entries||'<div class="v8-chat-empty">消息仅保存在此设备。</div>')+'</div>'+
      (window.TongluChatFiles?.sheetMarkup()||'')+
      '<form class="v8-chat-compose" onsubmit="tlV8SendMessage(event)">'+(window.TongluChatFiles?.plusButtonMarkup()||'')+'<textarea name="message" rows="1" maxlength="500" placeholder="'+placeholder+'" aria-label="发送消息" oninput="this.style.height=&quot;auto&quot;;this.style.height=Math.min(this.scrollHeight,110)+&quot;px&quot;" required></textarea><button type="submit" aria-label="发送">↑</button></form></div>';
  };

  const oldActionbar=actionbar;
  actionbar=function(name){if(['messages','conversation','mentorProfile','mentorQualifications'].includes(name))return '';return oldActionbar(name);};
  NAV.messages={title:'消息中心'};
  NAV.conversation={title:'聊天'};
  NAV.mentorProfile={title:'服务者资料'};
  NAV.mentorQualifications={title:'开通辅导能力'};
})();
