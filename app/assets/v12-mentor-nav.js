/* 服务者账号入口、五栏导航和个人中心。账号与服务数据当前均保存在本机。 */
(function () {
  'use strict';
  const store=window.TongluMarket,T=window.__TL,E=value=>escapeTL(String(value??''));
  const mentorRole=()=>T.role==='mentor';
  const routeKey=()=>location.hash.replace(/^#\/?/,'').split('/')[0]||'choose';
  const originalRender=render,originalGo=go,originalBack=back,originalActionbar=actionbar,originalSelectRole=window.selectTongluRole;
  const originalPersist=T.persistMentor;
  let loadedMentorId='';
  const registrationPage=PAGES.mentorProfile;
  const originalExperiencePage=PAGES.experience,studentExperienceNav={...NAV.experience};
  const studentConversationNav={...NAV.conversation};
  const studentWorkbenchNav={...NAV.workbench};
  let previousDraft={...T.mentorDraft};
  try{if(!previousDraft.name){const legacy=JSON.parse(localStorage.getItem('tonglu-mentor-legacy-draft-v1')||'null');if(legacy?.profile)previousDraft={...legacy.profile,intakeDraft:legacy.intake};}}catch(_){}
  // 旧版资料没有账号归属，先保留备份，不把它自动认领给新注册的账号。
  try{
    const key='tonglu-mentor-legacy-draft-v1';
    if(!store.auth()&&!localStorage.getItem(key)&&(T.mentorDraft.name||window.__TLV5?.getState().mentor.files.length))localStorage.setItem(key,JSON.stringify({profile:T.mentorDraft,intake:window.__TLV5?.getState().mentor}));
  }catch(_){}
  function hydrateProfile(){
    const a=store.auth(),identity=a?.mentorId||'registration-draft';
    if(identity===loadedMentorId)return;
    let p=a?store.profile():null;
    if(!a){
      try{p=JSON.parse(localStorage.getItem(store.KEYS.registrationDraft)||'null');}catch(_){}
      p=p||store.registrationProfile()||previousDraft;
      p={...p,registered:false};
    }
    loadedMentorId=identity;
    if(typeof window.tlV8ResetMentorStep==='function')window.tlV8ResetMentorStep();
    const reset=Object.fromEntries(Object.keys(T.mentorDraft).map(key=>[key,Array.isArray(T.mentorDraft[key])?[]:null]));
    originalPersist({...reset,slots:'3',registered:false,...p});
    if(window.__TLV5){const state=window.__TLV5.getState();state.mentor=p.intakeDraft||{text:'',files:[],fields:{},edited:[],preview:false,confirmed:false,intro:'',source:'',question:'',cardOpen:{}};window.__TLV5.persist();}
  }
  T.persistMentor=function(patch){
    try{
      const value={...T.mentorDraft,...patch};
      if(window.__TLV5)value.intakeDraft=JSON.parse(JSON.stringify(window.__TLV5.getState().mentor));
      if(store.auth())store.saveProfile(value);
      else if(patch.registered===true)store.registerProfile(value);
      else localStorage.setItem(store.KEYS.registrationDraft,JSON.stringify({...value,registered:false}));
      return originalPersist(value);
    }catch(error){toast(error.message||'资料保存失败');return false;}
  };
  PAGES.mentorAuth=function(){return window.TongluRegistration.uploadPage('mentor',window.__TLV5.getState().mentor,window.__TLV5.isUploading('mentor'));};
  window.tlMentorLogout=function(){store.signOut();loadedMentorId='';window.__TLMentorReturn='';hydrateProfile();go('#/mentorAuth');};
  const icons = {
    messages: '<path d="M4 5.5h16v11H9l-5 3v-14Z"/><path d="M8 9h8M8 13h5"/>',
    publish: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>',
    discover:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',
    shop:'<path d="M3 10l2-7h14l2 7q-3 4-6 0-3 4-6 0-3 4-6 0M5 12v8h14v-8M10 20v-5h4v5"/>',
    demand:'<rect x="4" y="4" width="16" height="17" rx="3"/><path d="M9 2h6v4H9zM8 11h8M8 15h5"/>',
    card:'<rect x="2" y="4" width="20" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M5.5 16a3.5 3.5 0 017 0M15 10h3m-3 4h2"/>',
    bookmark:'<path d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-4.5L5 21ZM9.5 8h5"/>',
    gift:'<path d="M12 7C0 7 6-4 12 7C18-4 24 7 12 7V21M3 7H21V12H3ZM5 12V21H19V12"/>',
    help:'<path d="M3 14v-3a9 9 0 0118 0v5q0 5-8 5M3 11h4v6H5q-2 0-2-2zM21 11h-4v6h4"/>',
    arrow:'<path d="m9 6 6 6-6 6"/>',
    edit:'<path d="M4 20h4L21 7l-4-4L4 16ZM14 6l4 4"/>',
    personal: '<circle cx="12" cy="8" r="3.3"/><path d="M4.5 20c.6-3.5 3.2-5.3 7.5-5.3s6.9 1.8 7.5 5.3"/>',
    training: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5v-17Z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 6h8M8 9.5h8"/>'
  };

  const tabIcon=key=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icons[key]+'</svg>';
  const tabs=[['消息','messages',tabIcon('messages')],['发布','mentorMarket',tabIcon('publish')],['推荐学生','recommend',tabIcon('discover')],['个人','mentorMe',tabIcon('personal')],['培训','experience',tabIcon('training')]];
  function renderMentorTabs(){
    if(!mentorRole())return;
    const key=routeKey(),bar=document.getElementById('tabbar');
    if(['choose','mentorAuth','mentorQualifications'].includes(key)||!store.auth()||!store.profile().registered){bar.innerHTML='';bar.className='tabbar hidden';return;}
    const active=['mentorMarket','mentorSku','mentorDemands','providers','sku'].includes(key)?'mentorMarket':['mentorProfile','mentorQualifications','mentorMe','workbench','mentorOrders','mentorPeers','provider','orderDetail','communityCompose','communityPost'].includes(key)?'mentorMe':['experience','dataCenter'].includes(key)?'experience':'messages';
    bar.innerHTML=tabs.map(([title,path,icon])=>`<button class="tab v12-mentor-tab${active===path?' active':''}" type="button" aria-current="${active===path?'page':'false'}" ${path==='recommend'?'data-u="recommend"':`onclick="go('#/${path}')"`}>${icon}<span>${title}</span></button>`).join('');bar.className='tabbar v12-mentor-tabbar';
  }
  PAGES.experience = function () {
    if (!mentorRole()) return originalExperiencePage ? originalExperiencePage() : '<div class="page"></div>';
    const baseGuides=[
      ['平台入驻与服务流程','了解资料完善、服务发布和交付流程。',['在服务者信息中填写真实教育背景、经历与服务能力，提交所需证明。','在同路集市发布具体服务，写清服务范围、价格、名额和交付时间。','接单前确认双方的目标与安排；交付完成后在订单管理更新状态。']],
      ['沟通与咨询规范','明确诉求、服务边界与隐私保护。',['先了解学生的年级、申请方向与当前问题，再判断能否提供帮助。','提前说明沟通次数、反馈方式和交付内容；有变更时重新确认。','仅使用获授权的材料，不转发简历原件、联系方式或其他人的个人信息。']],
      ['简历与申请材料反馈','围绕真实经历梳理结构与表达。',['先核对目标项目要求，再检查教育、科研、竞赛与实践经历的顺序。','围绕问题、方法、个人贡献与结果给出具体修改建议，保留可核实依据。','不编造经历、不代写成果；交付批注与修改清单，帮助学生自行完善。']],
      ['面试与科研竞赛准备','明确目标，提供可执行的练习反馈。',['依据公开要求共同确定练习主题与时间安排，不承诺录取或获奖。','模拟问答后说明表达、逻辑与知识准备中的改进点，给出复盘清单。','科研和竞赛围绕已有真实经历做规划，不交易论文、名额或结果。']],
      ['统一订单与分阶段结算规范','了解 1—4 阶段服务交付、确认释放与异议处理。',['沟通确认服务范围、周期和 1—4 个结算节点（各阶段比例之和须为 100%）。','学生一次性支付全款进入平台担保托管；短期服务可用 1 阶段，长期保研或竞赛辅导建议拆分阶段。','每完成一阶段须在订单详情提交完成记录或交付凭证，待学生确认（或确认期无异议）后按约释放阶段款。','若学生对某阶段提出异议，对应阶段款项将立即暂停释放并转入平台核查处理，不以时间到期自动放款。']]
    ];
    let patches={};
    try{patches=JSON.parse(localStorage.getItem('tonglu-admin-content-v1')||'{}')?.trainingPatches||{};}catch(_){}
    const guides=baseGuides.map((g,i)=>patches[String(i)]?[patches[String(i)].title||g[0],patches[String(i)].desc||g[1],Array.isArray(patches[String(i)].steps)&&patches[String(i)].steps.length?patches[String(i)].steps:g[2]]:g);
    return `<div class="page tl-v2-page v12-training-page">
      <div class="tl-v2-kicker">MENTOR LEARNING CENTER</div>
      <h1 class="tl-v2-headline">培训中心</h1>
      <p class="tl-v2-sub">了解平台服务流程与基本规范，让每一次经验分享都更清晰、更有帮助。</p>
      <section class="v12-training-intro"><span class="v12-training-mark">同路 · 服务者指南</span><b>先了解规则，再开始服务</b><p>点击下方主题阅读指引，开始服务前可随时回来核对。</p></section>
      <div class="v12-training-list">
        ${guides.map(([title,desc,steps],i)=>`<details class="tl-training-guide"><summary><span class="v12-training-no">0${i+1}</span><span><b>${title}</b><small>${desc}</small></span><span class="v12-training-arrow">›</span></summary><ol>${steps.map(step=>`<li>${step}</li>`).join('')}</ol></details>`).join('')}
      </div>
      <p class="v12-training-note">以上为平台服务指引，阅读不代表获得资质认证或培训证书。</p>
    </div>`;
  };

  function portrait(p){
    const src=String(p.avatarUrl||'');
    if(/^assets\/(avatars|market)\/[\w-]+\.(webp|png|jpe?g)$|^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/i.test(src))
      return `<img src="${E(src)}" alt="">`;
    return E(Array.from(p.name||'服')[0]);
  }
  const ribbon=`<svg class="mc-ribbon" aria-hidden="true" viewBox="0 0 360 124" preserveAspectRatio="none" fill="none">
    <path d="M95 135Q194 138 259 70T404 53V140Z" fill="#fff" opacity=".06"/>
    ${Array.from({length:17},(_,i)=>`<path d="M${70+i*6} 146 C240 ${155-i*4} 225 ${-30+i*8} 380 ${46+i*2}" stroke="currentColor" opacity="${.09+i*.009}" stroke-width=".8"/>`).join('')}
  </svg>`;
  PAGES.mentorMe=function(){
    if(!mentorRole())return PAGES.me();
    const p=store.profile(),a=store.auth();
    if(!a||!p.registered)return PAGES.mentorProfile();
    const active=store.workbench().accepting, ops=TongluV12.getMentorMetrics(a.mentorId);
    const rows=TL13.owned(), money=TL13.balance(), saved=store.peerFavorites().length;
    const tools=[['shop','我的商品','mentorMarket'],['demand','学生需求','mentorDemands'],
      ['card','服务者资料','mentorProfile'],['bookmark','同行收藏','mentorPeers']];
    const name=E(p.name||'服务者'), info=E([p.school,p.major].filter(Boolean).join(' · '));
    return `<div class="page mc-center">
      <header class="mc-account">
        <button type="button" data-u="profileEdit" aria-label="编辑个人主页" class="mc-id">
          <span class="mc-photo">${portrait(p)}</span>
          <span class="mc-bio"><strong>${name} ${tabIcon('edit')}</strong><small>${info||'编辑个人主页'}</small></span>
        </button>
        <button type="button" class="mc-switch" role="switch" aria-label="接收新订单" aria-checked="${active}" onclick="tlSetAccepting(${!active})">${active?'接单中':'已暂停'}<i></i></button>
      </header>
      <div class="mc-stats">
        <span><b>${Number(ops.profileViews)||0}</b>主页访问</span>
        <span><b>${Number(ops.newConsults)||0}</b>新增咨询</span>
        <button type="button" data-u="people"><b>${TL13.count(a.mentorId)}</b>关注我的人 ${tabIcon('arrow')}</button>
      </div>
      <button type="button" class="mc-earn" data-u="wallet">
        ${ribbon}<span class="mc-wallet">我的钱包 ${tabIcon('arrow')}</span>
        <span>累计收益 · 模拟</span>
        <strong><small>¥</small>${money.total.slice(1)}</strong>
        <span>待结算 <b>${money.pending}</b></span>
      </button>
      <section class="mc-panel">
        <div class="mc-heading"><strong>订单管理</strong><button type="button" onclick="go('#/mentorOrders')">全部订单 ${rows.length} ${tabIcon('arrow')}</button></div>
        <div class="mc-orders">${Object.entries(TL13.orderGroups).map(([key,label])=>{
          const n=rows.filter(o=>TL13.orderGroup(o)===key).length;
          return `<button type="button" onclick="go('#/mentorOrders/${key}')"><b class="${n&&key==='pending'?'mc-action':''}">${n}</b>${label}</button>`;
        }).join('')}</div>
      </section>
      <section class="mc-panel">
        <div class="mc-heading"><strong>常用功能</strong></div>
        <div class="mc-links">${tools.map(([icon,label,path])=>`<button type="button" onclick="go('#/${path}')"><i>${tabIcon(icon)}</i>${label}${path==='mentorPeers'&&saved?`<sup>${saved}</sup>`:''}</button>`).join('')}</div>
        <div class="mc-support"><button type="button" data-u="rights">${tabIcon('gift')}邀请好友${tabIcon('arrow')}</button>
          <button type="button" data-u="help">${tabIcon('help')}联系客服${tabIcon('arrow')}</button></div>
      </section>
    </div>`;
  };
  const originalWorkbench=PAGES.workbench;
  PAGES.workbench=()=>mentorRole()?PAGES.mentorMe():originalWorkbench();
  window.tlSetAccepting=function(value){try{store.setAccepting(value);render();toast(value?'已恢复接单':'已暂停接单');}catch(error){toast(error.message);}};
  window.tlSaveSlot=function(event){event.preventDefault();const f=event.currentTarget.elements;try{store.addSlot({date:f.slotDate.value,start:f.slotStart.value,end:f.slotEnd.value,note:f.slotNote.value});render();toast('排班已保存');}catch(error){toast(error.message);}};
  window.tlRemoveSlot=function(slotId){try{store.removeSlot(slotId);render();toast('排班已删除');}catch(error){toast(error.message);}};
  PAGES.mentorOrders=function(){
    const a=store.requireMentor(false),items=store.orders(),skuItems=store.skuOrders?store.skuOrders(a.mentorId):[];
    const skuCards=skuItems.length?`<h2 class="tl-orders-subhead">学生已购商品订单 · ${skuItems.length}</h2>${skuItems.map(x=>`<article class="v9-provider" data-sku-order-id="${E(x.id)}"><small>${E(x.studentName)} · ${E(x.channelLabel)}${x.demoPayment?'（体验单）':''}</small><h2>${E(x.title)}</h2><p>${E(x.categoryLabel)} · ${E(x.discipline)}</p><b>${x.status==='completed'?'已完成验收':'已拍下 · 担保服务中'} · ¥${E(x.price)}</b><p class="v9-market-footnote">${E(x.escrowNote)}</p><button type="button" class="v9-fav-btn" onclick="go('#/orderDetail/${E(x.id)}')">查看订单详情 ›</button></article>`).join('')}`:'';
    const demandCards=items.length?`${skuItems.length?`<h2 class="tl-orders-subhead">已承接的学生需求 · ${items.length}</h2>`:''}${items.map(x=>`<article class="v9-provider"><small>${E(x.studentLabel)} · ${E(x.discipline)}</small><h2>${E(x.title)}</h2><p>${E(x.categoryLabel)}</p><b>${x.status==='completed'?'已完成':'服务中'} · ${x.price===null?'费用待确认':'¥'+E(x.price)}</b><p class="v9-market-footnote">${E(x.note)}</p>${x.status==='in_progress'?`<button class="v9-primary" onclick="tlCompleteOrder('${E(x.id)}')">标记交付完成</button>`:''}</article>`).join('')}`:'';
    return `<div class="page v9-page"><h1>订单管理</h1><p class="v9-market-lead">查看学生已拍下的商品订单与已承接需求，记录交付状态。</p>${skuCards}${demandCards||(!skuItems.length?'<div class="v9-empty"><b>还没有服务记录</b><p>前往学生需求，看看你能提供哪些帮助。</p><button class="v9-primary" onclick="go(\'#/mentorDemands\')">浏览学生需求</button></div>':'')}</div>`;
  };
  window.tlCompleteOrder=function(orderId){try{store.completeOrder(orderId);render();toast('交付状态已更新');}catch(error){toast(error.message);}};
  PAGES.mentorPeers=window.tlPeerFavoritesPage;
  NAV.mentorAuth={title:'个人简历'};NAV.mentorDemands={title:'学生需求'};NAV.mentorMe={title:'个人中心'};NAV.mentorPeers={title:'同行收藏'};NAV.mentorOrders={title:'订单管理'};
  actionbar=function(name){if(mentorRole())return '';return originalActionbar(name);};
  render=function(){
    if(mentorRole()){
      if(routeKey()==='workbench')history.replaceState(history.state,'','#/mentorMe');
      hydrateProfile();
    }
    if(T.role==='student')NAV.profile={title:location.hash.split('/')[2]==='upload'?'个人简历':'学生资料'};
    NAV.experience=mentorRole()?{title:'培训中心'}:{...studentExperienceNav};
    NAV.conversation=mentorRole()?{title:'消息详情'}:{...studentConversationNav};
    NAV.workbench=mentorRole()?NAV.mentorMe:{...studentWorkbenchNav};
    originalRender();renderMentorTabs();
  };
  go=function(hash){
    if(mentorRole()){
      if(hash==='#/mentorHome'||hash==='#/workbench')hash='#/mentorMe';
      if(hash==='#/providers')hash=S.providerView==='saved'?'#/mentorPeers':'#/mentorMarket';
      if(['#/admin','#/dataCenter'].includes(hash))hash='#/mentorPeers';
    }
    return originalGo(hash);
  };
  back=function(){
    if(TL13.returnToSource())return;
    if(mentorRole()){
      const key=routeKey();
      if(key==='mentorAuth')return go('#/choose');
      if(key==='mentorQualifications')return go('#/mentorAuth');
      if(key==='mentorSku')return go('#/mentorMarket');
      if(key==='provider')return go('#/mentorPeers');
      if(key==='sku')return go('#/mentorMarket');
      if(key==='orderDetail')return go('#/mentorOrders');
      if(['communityCompose','communityPost'].includes(key))return go('#/mentorMe');
      if(['providers','mentorProfile','workbench','mentorPeers','mentorOrders'].includes(key))return go('#/mentorMe');
      return go('#/messages');
    }
    return originalBack();
  };
  window.selectTongluRole=function(role){originalSelectRole(role);if(role==='student'&&window.TongluPreview?.enabled)go('#/home');if(role==='mentor'){hydrateProfile();go(store.auth() && store.profile().registered ? '#/mentorMe' : '#/mentorProfile');}};
  window.addEventListener('storage',event=>{if(Object.values(store.KEYS).includes(event.key)||event.key===null){loadedMentorId='';render();}});
  if(mentorRole())render();
})();
