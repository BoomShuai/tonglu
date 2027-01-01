/* 12.28 local preview. Never send profile, quote or ledger data to a remote endpoint. */
(() => {
  'use strict';
  const M = window.TongluMarket, T = window.__TL;
  const config = Object.freeze({commissionRate:.25, dailyGreetings:5, reminderMs:86400000,
    rewards:{version:'draft-1',student:[],mentor:[],mentorOrderLimit:null},
    ...window.TLPreviewRules});
  const labels = {special:'专项服务',competition:'竞赛辅导',senior:'同路前辈'};
  const kinds = {special:'goods',competition:'competition',senior:'provider'};
  const E = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const read = (k,empty=[]) => JSON.parse(localStorage.getItem('tl13-'+k)||'null') ?? empty;
  const write = (k,x) => localStorage.setItem('tl13-'+k,JSON.stringify(x));
  const uid = () => crypto.randomUUID();
  const studentId = () => {
    let id = read('student','');
    if (!id) {id=uid(); write('student',id);}
    return id;
  };
  const mentor = () => T.role==='mentor';
  const me = () => mentor()?M.auth()?.mentorId:studentId();
  const now = () => new Date().toISOString();
  const btn = (label,act,id='',cls='') => `<button type="button" class="u-btn ${cls}" data-u="${act}" data-id="${E(id)}">${E(label)}</button>`;
  function close(){document.getElementById('u-dialog')?.remove();}
  function panel(title,body,submit){
    close();
    const el=document.createElement('dialog');
    el.id='u-dialog';
    el.innerHTML=`<header><b>${E(title)}</b>${btn('关闭','close')}</header><form>${body}<p role="alert"></p></form>`;
    document.body.append(el);
    el.addEventListener('close',()=>el.remove());
    el.querySelector('form').onsubmit=async e=>{
      e.preventDefault();
      try{if(submit)await submit(e.target,new FormData(e.target));}
      catch(err){el.querySelector('[role=alert]').textContent=err.message;}
    };
    el.showModal();
    return el;
  }
  const submitBtn = text => `<button class="u-btn primary" type="submit">${text}</button>`;
  const input = (name,label,value='',attrs='') => `<label>${label}<input name="${name}" value="${E(value)}" ${attrs} required></label>`;
  const fee = () => '<button type="button" class="u-btn" aria-label="查看佣金比例" data-u="fee">i</button>';
  function topic(text){
    if(/复试|考研|调剂/.test(text))return '考研复试';
    if(/竞赛|备赛|建模|大赛/.test(text))return '竞赛经验';
    if(/求助|请问|[?？]/.test(text))return '求助问答';
    return '保研经验';
  }
  function options(line,chosen,multi){
    return M.categories.filter(x=>x.kind===kinds[line]).map(x=>multi?
      `<label><input name="categories" type="checkbox" value="${E(x.label)}" ${chosen.includes(x.label)?'checked':''}><span>${E(x.label)}</span></label>`:
      `<option value="${x.id}" ${chosen.includes(x.id)?'selected':''}>${E(x.label)}</option>`).join('');
  }
  function demandLine(item){
    if(Object.hasOwn(labels,item?.businessLine))return item.businessLine;
    const old=item?.categories||[];
    const category=M.categories.find(c=>old.includes(c.label));
    return category?.kind==='goods'?'special':category?.kind==='competition'?'competition':'senior';
  }
  function refreshDisclosure(d){
    let changed=false;
    for(const c of T.consults()){
      if(c.demandId!==d.id||!c.demandSnapshot)continue;
      const visible=d.status==='published';
      c.studentName='匿名学生';
      c.demandSnapshot.major=visible&&d.authorizedFields?.includes('major')?d.major:'';
      c.demandSnapshot.grade=visible&&d.authorizedFields?.includes('grade')?d.grade:'';
      if(!visible)c.demandSnapshot.description='该需求已撤回';
      changed=true;
    }
    if(changed)TLChatBridge.persistChats();
  }
  function selector(item,multi=false,selected=[]){
    const names=(selected.length?selected:item?.categories||[]).map(x=>x==='保研辅导'?'保研规划辅导':x);
    const kind=M.categories.find(c=>c.id===item?.category||names.includes(c.label))?.kind;
    const line=item?.entryLine || (Object.hasOwn(labels,item?.businessLine)?item.businessLine:
      kind==='competition'?'competition':kind==='provider'||item?.businessLine==='research'?'senior':'special');
    const head=`<label class="u-select"><span>业务线</span><select name="businessLine" data-line>${Object.entries(labels).map(([id,v])=>`<option value="${id}" ${id===line?'selected':''}>${v}</option>`).join('')}</select></label>`;
    return head+(multi?`<div class="tl-demand-cat-wrap"><b>服务分类 · 可多选</b><div class="u-chips tl-demand-category-grid" data-options>${options(line,names,true)}</div></div>`:
      `<label><span>服务分类</span><select name="category" data-options>${options(line,[item?.category],false)}</select></label>`);
  }
  document.addEventListener('change',({target:t})=>{
    if(!t.matches('[data-line]'))return;
    const box=t.form.querySelector('[data-options]');
    box.innerHTML=options(t.value,[],box.tagName!=='SELECT');
    const extra=t.form.querySelector('#tl-sku-comp-wrap,#tl-demand-comp-row');
    if(extra)extra.style.display=t.value==='competition'?'block':'none';
  });
  const defaults=[{title:'定金阶段',ratio:40,dueDays:1},{title:'尾款阶段',ratio:60,dueDays:7}];
  const stage = x => `<div class="u-stage">
    ${input('stage','阶段名称',x.title,'maxlength="40"')}
    ${input('ratio','占比 %',x.ratio,'type="number" min="1" max="100"')}
    ${input('day','下单后天数',x.dueDays,'type="number" min="1" max="3650"')}
    ${input('deliver','阶段交付',x.deliverable,'maxlength="140" placeholder="填写具体交付成果"')}
    ${btn('移除','removeStage')}</div>`;
  const editor = plan => `<section class="u-plan"><div><b>结算方案</b>${btn('＋ 阶段','stage')}</div>
    <small>按交付顺序填写，比例合计须为 100%。仅模拟结算。</small>
    <div data-stages>${(plan?.length?plan:defaults).map(stage).join('')}</div></section>`;
  function skuPlan(form,fd){
    const line=fd.get('businessLine');
    const plan=fd.getAll('stage').map((s,i)=>({title:s.trim(),ratio:+fd.getAll('ratio')[i],
      dueDays:+fd.getAll('day')[i],deliverable:fd.getAll('deliver')[i].trim()}));
    if(!String(fd.get('deliveryContent')||'').trim())throw Error('请填写交付内容');
    if(!plan.length||plan.some((m,i)=>!m.title||!m.deliverable||m.dueDays<1||m.dueDays<plan[i-1]?.dueDays))
      throw Error('请填完整各阶段，交付天数应依次递增或相同');
    M.buildMilestones(+fd.get('price'),plan);
    return {milestonesTemplate:plan,entryLine:line,deliveryCycle:`下单后 ${plan.at(-1).dueDays} 天内`,
      competitionIds:line==='competition'?fd.getAll('competitionIds'):[],serviceMode:'按阶段交付'};
  }
  const due=m=>m.dueDays?`下单后 ${m.dueDays} 天 · `:'';
  const entry=o=>labels[o.entryLine]||(o.businessLine==='competition'?labels.competition:M.providerCategoryIds.includes(o.category)?labels.senior:labels.special);
  function contact(id){
    const order=owned().find(o=>o.id===id);
    if(!order)return toast('订单不可用');
    const chats=T.consults();
    let peer=chats.find(c=>c.providerId===order.providerId&&(c.id===order.chatId||c.orderId===id));
    if(!peer){
      peer={id:'chat-'+uid(),providerId:order.providerId,providerName:order.providerName,
        studentName:order.studentName,orderId:id,skuId:order.skuId,updatedAt:now(),
        entries:[{who:'system',text:'订单咨询 · '+order.title,at:now()}]};
      chats.unshift(peer);
      if(!TLChatBridge.persistChats()){chats.shift();return toast('无法保存会话');}
    }
    openTongluConversation(peer.id);
  }
  const trail=new Map();
  window.addEventListener('hashchange',e=>{
    const from=new URL(e.oldURL).hash,to=new URL(e.newURL).hash;
    if(trail.get(from)===to){trail.delete(from);return;}
    if(/^#\/(providerDetail|sku|orderPay|orderDetail|conversation|studentOrders|mentorOrders|rights|studentDemandList)(\/|$)/.test(to)&&
       /^#\/(conversation|providers|mentorOrders|studentOrders|orderDetail|providerDetail|sku|competition|mentorDemands|studentDemandList|me|mentorMe|messageNotice|workbench)(\/|$)/.test(from)){
      if(trail.has(to))trail.clear();
      trail.set(to,from);
    }else trail.clear();
  });
  function returnToSource(){
    const prev=trail.get(location.hash);
    if(!prev)return false;
    go(prev);return true;
  }
  const listing=o=>`<p>${E(entry(o))} · ${E(o.categoryLabel||'服务')}</p>
    ${o.subtitle&&o.subtitle!==o.deliveryContent?`<small>服务介绍</small><p>${E(o.subtitle)}</p>`:''}
    <small>交付内容</small><p>${E(o.deliveryContent||o.subtitle||o.title)}</p>`;
  const snapshot=o=>`<section class="u-box u-snapshot"><small>${o.sourceType==='quote'?'聊天报价 · V'+Number(o.planVersion):'商品购买'}</small>
    <div class="u-line"><b>${E(o.title)}</b><strong>¥${E(o.price)}</strong></div><p>${E(o.studentName)} 与 ${E(o.providerName)}</p>${listing(o)}
    ${o.chatId?btn('回到会话','chat',o.chatId):''}</section>`;
  const count=id=>read('follows').filter(x=>x.provider===id).length;
  const followed=id=>read('follows').some(x=>x.provider===id&&x.student===studentId());
  const follow=id=>`<div class="u-follow"><span>${count(id)} 人关注</span>${mentor()?'':btn(followed(id)?'已关注':'＋ 关注','follow',id)}</div>`;
  const providers=()=>M.providers({includeAll:true});
  function toggle(id){
    if(mentor()||!id)return;
    const rows=read('follows'), active=followed(id);
    if(!active&&!confirm('关注后，服务者可看到你的昵称和关注时间。确认关注？'))return;
    write('follows',active?rows.filter(x=>x.provider!==id||x.student!==studentId()):
      [...rows,{student:studentId(),provider:id,name:T.bg?.name||'同路同学',at:now()}]);
    document.querySelectorAll('[data-u="follow"]').forEach(b=>{
      if(b.dataset.id===id)b.closest('.u-follow').outerHTML=follow(id);
    });
    if(document.querySelector('#u-dialog [data-follow-list]'))people();
    toast(active?'已取消关注':'已关注');
  }
  function people(){
    const rows=read('follows').filter(x=>mentor()?x.provider===me():x.student===me());
    panel((mentor()?'关注我的人':'我的关注')+' · '+rows.length,`<section data-follow-list>${rows.reverse().map(x=>
      `<div class="u-box">${mentor()?`<b>${E(x.name)}</b>`:btn(providers().find(p=>p.id===x.provider)?.name||'查看服务者','profile',x.provider)+follow(x.provider)}
      <small>${E(x.at.slice(0,10))} 关注</small></div>`).join('')||'暂无关注记录'}</section><small>仅展示本机记录</small>`);
  }
  function image(){
    const el=document.querySelector('#tl-chat-file-input');
    el.accept='image/png,image/jpeg'; el.click(); setTimeout(()=>{el.accept='.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg';},500);
  }
  const current=()=>window.TLChatBridge.currentChat();
  const quotes=c=>(c.entries||[]).filter(e=>e.quote&&!e.hiddenByAdmin).map(e=>e.quote);
  const sold=(id)=>M.skuOrders().find(o=>o.quoteId===id);
  const newest=c=>quotes(c).at(-1);
  const chatOrder=(chat,rows=owned())=>rows.find(o=>o.providerId===chat.providerId&&
    (o.id===chat.orderId||o.chatId===chat.id));
  function quoteCard(e,c){
    if(!e.quote)return '';
    const q=e.quote, order=sold(q.id);
    return `<span class="u-quote"><small>服务方案 · V${Number(q.version)}</small><b>${E(q.title)}</b>
      <strong>¥${E(q.price)} · ${q.milestones.length} 阶段</strong>
      ${order?btn('查看订单','order',order.id):newest(c)?.id===q.id?btn('查看方案','view',q.id):'已被新方案替代'}</span>`;
  }
  function quote(){
    const c=current();
    if(!mentor()||!c||c.providerId!==me())return;
    if(restricted(c))return toast('请先等待学生回复');
    document.querySelector('.tl-chat-file-close')?.click();
    if(c.demandId){
      const d=M.demands().find(x=>x.id===c.demandId);
      if(!d||d.status!=='published'||d.acceptedBy&&d.acceptedBy.mentorId!==me()||M.skuOrders().some(o=>o.demandId===d.id&&o.status!=='refunded'))return toast('需求已成交或已失效');
    }
    const last=newest(c), sku=M.skus().find(x=>x.id===c.skuSnapshot?.id&&x.providerId===me());
    const revising=last&&!sold(last.id);
    const q=revising?last:c.demandSnapshot||sku||c.skuSnapshot;
    panel('发送订单方案',input('title','服务标题',q?.title||q?.categories?.join(' · '),'maxlength="60"')+selector(q)+
      `<label>服务介绍（选填）<textarea name="subtitle" maxlength="500">${E(revising?q.subtitle:'')}</textarea></label>`+
      input('price','总价（元）',q?.price,'type="number" min="0.01" max="100000" step="0.01"')+
      `<label>交付内容<textarea name="deliveryContent" maxlength="800" required>${E(q?.deliveryContent||q?.description||q?.subtitle)}</textarea></label>`+
      editor(q?.milestones||q?.milestonesTemplate)+submitBtn(revising?'更新报价并替换旧版':'发送方案'),(form,fd)=>{
      const data=Object.fromEntries(fd),plan=skuPlan(form,fd);
      if(restricted(c)||!data.title.trim()||current()?.id!==c.id||me()!==c.providerId)throw Error('请确认标题和会话');
      const fresh=JSON.parse(localStorage.getItem('tonglu-v4-local-consultations')||'[]').find(x=>x.id===c.id);
      if(newest(fresh||{})?.id!==last?.id)throw Error('此会话已在其他页面更新，请刷新后重新发送');
      const entry={id:uid(),version:(last?.version||0)+1,title:data.title.trim(),price:+data.price,
        entryLine:plan.entryLine,category:data.category,categoryLabel:M.categories.find(x=>x.id===data.category).label,
        subtitle:data.subtitle.trim(),deliveryContent:data.deliveryContent.trim(),deliveryCycle:plan.deliveryCycle,milestones:M.buildMilestones(data.price,plan.milestonesTemplate)};
      c.entries=c.entries||[];
      c.entries.push({who:'mentor',at:now(),quote:entry,text:'服务方案 · '+entry.title+' ¥'+entry.price});
      c.updatedAt=now();
      if(!TLChatBridge.persistChats()){c.entries.pop();throw Error('本机空间不足');}
      close();render();
      const log=document.querySelector('.v8-chat-log');if(log)log.scrollTop=log.scrollHeight;
    });
  }
  function view(id){
    const c=current(),q=c&&newest(c);
    if(q?.id!==id)return toast('方案已变更，请查看最新报价');
    panel(q.title,`<b>¥${E(q.price)} · V${q.version}</b>${listing(q)}
      ${q.milestones.map(m=>`<div class="u-box"><b>${E(m.title)} · ¥${m.amount}</b><p>${due(m)}${E(m.deliverable)}</p></div>`).join('')}
      <small>仅在本机模拟成交，不会扣款。需要修改请先协商。</small>${mentor()?btn('调整并重新发送','quote'):submitBtn('确认方案并模拟下单')}`,async()=>{
      const buy=()=>{
        const fresh=JSON.parse(localStorage.getItem('tonglu-v4-local-consultations')||'[]').find(x=>x.id===c.id);
        if(mentor()||current()?.id!==c.id)throw Error('当前会话已切换');
        if(c.demandId){
          const d=M.demands().find(x=>x.id===c.demandId);
          if(!d||d.status!=='published'||d.acceptStatus==='completed'||d.acceptedBy&&d.acceptedBy.mentorId!==c.providerId)throw Error('需求已失效或已由其他服务者承接');
          const prior=M.skuOrders().find(o=>o.demandId===c.demandId&&o.status!=='refunded');
          if(prior&&prior.quoteId!==id)throw Error('这条需求已成交');
          if(prior)return prior;
        }
        if(mentor()||current()?.id!==c.id||newest(fresh||{})?.id!==id)throw Error('报价已变更，请刷新后核对');
        if(sold(id))return sold(id);
        const stamp=now(),o={...q,id:'buy-'+id,orderNo:'TL'+id.slice(0,12),sourceType:'quote',quoteId:id,
          studentName:c.demandId||c.recommended?'匿名学生':T.bg?.name||'同路同学',studentId:studentId(),providerName:c.providerName||providers().find(p=>p.id===c.providerId)?.name,
          providerId:c.providerId,chatId:c.id,demandId:c.demandId,planVersion:q.version,originalPrice:q.price,discountAmount:0,
          commissionRate:config.commissionRate,businessLine:q.entryLine==='competition'?'competition':'postgrad',
          status:'paid_escrow',demoPayment:true,paymentStatus:'escrow',channelLabel:'模拟成交',escrowNote:'本机体验订单，未实际扣款。',createdAt:stamp,updatedAt:stamp};
        localStorage.setItem(M.KEYS.skuOrders,JSON.stringify([o,...M.skuOrders()]));
        return o;
      };
      const order=navigator.locks?await navigator.locks.request('tl-quote-'+(c.demandId||id),buy):buy();
      close();go('#/orderDetail/'+order.id);
    });
  }
  const fields={school:'本科院校',grade:'年级',major:'本科专业',targetSchool:'目标院校',targetMajor:'目标专业'};
  function consent(){
    if(mentor())return;
    const existing=read('pool').find(x=>x.id===me());
    panel('推荐与联系设置',`<p>勾选资料后可收到站内招呼，随时可撤回。</p>
      ${Object.entries(fields).map(([k,label])=>`<label class="u-check"><input type="checkbox" name="visible" value="${k}" ${existing?.visible[k]?'checked':''} ${T.bg?.[k]?'':'disabled'}>${label} · ${E(T.bg?.[k]||'未填写')}</label>`).join('')}
      <label>需求摘要（选填）<textarea name="summary" maxlength="160">${E(existing?.summary)}</textarea></label>
      ${submitBtn('同意推荐并保存')} ${existing?btn('撤回授权','revoke'):''}`,(_,fd)=>{
      const visible=Object.fromEntries(fd.getAll('visible').map(k=>[k,T.bg[k]]));
      if(!Object.keys(visible).length)throw Error('请至少选择一项已填写的档案信息');
      if(/1[3-9]\d{9}|微信|QQ|@/i.test(fd.get('summary')))throw Error('请移除联系方式后再保存');
      write('pool',[...read('pool').filter(x=>x.id!==me()),{id:me(),visible,summary:fd.get('summary'),at:now()}]);
      close();toast('已保存推荐授权');
    });
  }
  const eligible=()=>{const blocked=read('blocked');return read('pool').filter(x=>!blocked.includes(x.id+'|'+me()));};
  const day=t=>new Date(t+28800000).toISOString().slice(0,10);
  const today=()=>new Set(read('hello').filter(x=>x.by===me()&&day(x.t)===day(Date.now())).map(x=>x.to));
  const replied=c=>c?.entries.some(e=>e.who==='me'||e.who==='student');
  function recommend(){
    if(!mentor())return;
    const p=M.profile();
    const match=(a,b)=>a&&b&&(String(a).includes(b)||String(b).includes(a));
    const services=[p.specialty,p.services,p.capabilities,...M.skus().filter(s=>s.providerId===me()).map(s=>s.title+' '+s.categoryLabel)].join(' ');
    const score=x=>{
      const {major,targetMajor,targetSchool,school}=x.visible;
      const terms=String(x.summary||'').match(/复试|竞赛|面试|简历|保研|科研|建模|答辩|文书/g)||[];
      return (match(p.major,targetMajor)||match(p.major,major)?4:0)
        +(match(p.destination,targetSchool)||match(p.school,targetSchool)?3:0)
        +(match(p.school,school)?1:0)+(terms.some(term=>services.includes(term))?2:0);
    };
    panel('推荐学生',`<p>今日已联系 ${today().size} / ${config.dailyGreetings} 人 · 按专业、院校和需求匹配</p><small>未回复时，24 小时内限一次招呼</small>${eligible().sort((a,b)=>score(b)-score(a)).map(x=>`<article class="u-box"><b>匿名学生 · ${score(x)?'背景匹配':'已授权'}</b>
      ${Object.entries(x.visible).map(([k,v])=>`<p>${fields[k]} · ${E(v)}</p>`).join('')}
      <p>${E(x.summary)}</p>${btn(replied(T.consults().find(c=>c.recommended===x.id&&c.providerId===me()))?'继续沟通':'打声招呼','hello',x.id,'primary')}</article>`).join('')||'暂时没有授权推荐的学生。'}`);
  }
  function hello(id){
    if(!mentor()||!eligible().some(x=>x.id===id))return;
    const by=M.requireMentor(true).mentorId,list=T.consults();
    let c=list.find(x=>x.recommended===id&&x.providerId===by);
    const history=read('hello'),t=Date.now();
    if(!replied(c)){
      if(history.some(x=>x.by===by&&x.to===id&&t-x.t<86400000))throw Error('对方尚未回复，24 小时内只能招呼一次');
      if(!today().has(id)&&today().size>=config.dailyGreetings)throw Error('今日招呼额度已用完');
      if(!c){
        c={id:'chat-'+uid(),providerId:by,providerName:M.profile().name,studentName:'匿名学生',recommended:id,entries:[]};
        list.unshift(c);
      }
      c.entries.push({who:'mentor',at:now(),text:'你好，我看到了你的学习目标。想了解一下你目前最需要哪方面的帮助？'});
      c.updatedAt=now();
      if(!TLChatBridge.persistChats()){c.entries.pop();throw Error('消息保存失败');}
      write('hello',[...history,{t,to:id,by}]);
    }
    close();openTongluConversation(c.id);
  }
  function restricted(c){
    return c?.recommended&&mentor()&&(!replied(c)||!eligible().some(s=>s.id===c.recommended));
  }
  const owned=()=>M.skuOrders().filter(o=>mentor()?o.providerId===me():o.studentId?o.studentId===me():o.studentName===(T.bg?.name||'同路同学'));
  // Codes and referrals belong to this preview only. No raw personal data is included.
  function registerCode(code){
    if(!me()||!code)return;
    const codes=read('codes',{});
    if(!Object.hasOwn(codes,code)){codes[code]={id:me(),role:T.role};write('codes',codes);}
  }
  function referral(code){
    const codes=read('codes',{});
    if(!Object.hasOwn(codes,code)||codes[code].id===me())throw Error('请填写本机另一角色在权益页生成的有效邀请码');
    const sponsor=codes[code];
    if(read('referrals').some(x=>x.to===me()))throw Error('当前账号已绑定邀请人');
    return {from:sponsor.id,to:me(),role:T.role,code,at:now(),rules:config.rewards};
  }
  function link(ref){
    const rows=read('referrals');
    if(ref&&!rows.some(x=>x.to===ref.to))write('referrals',[...rows,ref]);
  }
  function rewards(){
    const links=read('referrals').filter(x=>x.from===me());
    const rows=[];
    for(const ref of links){
      const orders=M.skuOrders().filter(o=>o.createdAt>=ref.at&&
        (ref.role==='mentor'?o.providerId:o.studentId)===ref.to).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
      const rules=ref.rules,tiers=[...(rules[ref.role]||[])].sort((a,b)=>b.fromFen-a.fromFen);
      orders.forEach((o,i)=>{
        if(ref.role==='mentor'&&rules.mentorOrderLimit!=null&&i>=rules.mentorOrderLimit)return;
        const fen=Math.round(o.price*100),tier=tiers.find(t=>fen>=t.fromFen);
        const revoked=o.status==='refunded'||o.milestones?.some(m=>m.status==='refunded');
        const amount=tier?Math.floor(fen*tier.basisPoints/10000):0;
        const state=revoked?'退款回退':o.status==='disputed'?'冻结':!tier?'规则待定':o.status==='completed'?'模拟入账':'待完成';
        rows.push({id:o.id,title:o.title,version:rules.version,state,amount:state==='模拟入账'?amount:0});
      });
    }
    return {links,rows};
  }
  function invitations(sum){
    registerCode(sum.inviteCode);
    link(sum.referral);
    const {links,rows}=rewards();
    const successful=new Set(links.filter(r=>M.skuOrders().some(o=>o.status==='completed'&&o.createdAt>=r.at&&
      (r.role==='mentor'?o.providerId:o.studentId)===r.to)).map(x=>x.to));
    return `<section class="u-box u-invite">
      <small>我的邀请码</small><div class="u-line"><b data-my-invite-code>${E(sum.inviteCode)}</b>
      <button type="button" class="u-btn" onclick="tlCopyInviteCode(this.parentElement.querySelector('b').textContent)">复制</button></div>
      <div class="u-kpis">${metrics([['累计邀请',links.length],['学生',links.filter(x=>x.role==='student').length],['服务者',links.filter(x=>x.role==='mentor').length],['已完单',successful.size]])}</div>
      <details><summary>关联订单 ${rows.length} 笔</summary>
      ${rows.map(x=>`<p>${E(x.title)} · ${E(x.state)} · ¥${(x.amount/100).toFixed(2)}</p>`).join('')||'<p>暂无关联记录</p>'}</details>
      <small>仅本机模拟。已完单按受邀者去重，奖励规则待定。</small></section>`;
  }
  const yuan=fen=>'¥'+(fen/100).toFixed(2);
  function balance(){
    const entries=mentor()?owned().flatMap(o=>(o.milestones||[]).map(m=>{
      const gross=Math.round(m.amount*100);
      const fee=Math.round(gross*(o.commissionRate??config.commissionRate));
      const status=m.status==='refunded'||o.status==='refunded'?'已退款':m.status==='confirmed'?'已结算':
        o.status==='disputed'?'争议冻结':m.status==='delivered'?'待验收':'待交付';
      return {id:o.id,title:o.title+' · '+m.title,amount:status==='已退款'?0:gross-fee,fee,gross,status};
    })):[];
    const sum=test=>entries.reduce((s,x)=>s+(test(x)?x.amount:0),0);
    return {entries,total:yuan(sum(x=>x.status==='已结算')),pending:yuan(sum(x=>['待交付','待验收'].includes(x.status)))};
  }
  function wallet(){
    const {entries,total,pending}=balance();
    const bonus=rewards().rows.reduce((s,x)=>s+x.amount,0);
    panel('我的钱包',`<section class="u-money"><small>可提现余额</small><div class="u-line"><b>¥0.00</b><button type="button" class="u-btn" disabled>暂不可提现</button></div>
      ${mentor()?`<div class="u-line">累计收益 ${total}<span>待结算 ${pending}</span></div>`:''}
      <p>邀请奖励 ${yuan(bonus)}</p></section>
      <small>本机模拟 · 金额按阶段扣除佣金</small>
      <div class="u-line"><b>收支明细</b>${btn('邀请与权益','rights')}</div>
      ${entries.map(x=>`<button type="button" data-u="order" data-id="${E(x.id)}" class="u-ledger">
        <span>${E(x.title)}<small>${yuan(x.gross)} · ${x.status==='已退款'?'已退回':'佣金 '+yuan(x.fee)}</small></span>
        <span>${yuan(x.amount)}<small>${x.status}</small></span></button>`).join('')||'<p>暂无订单流水</p>'}`);
  }
  function profile(){
    if(!mentor())return;
    const p=providers().find(x=>x.id===me())||M.profile();
    panel('个人主页 · 预览与编辑',`<div class="u-box"><b>${E(p.name)} · ${count(me())} 人关注</b><p>${E(p.brief)}</p><p>${E(p.bio)}</p></div>
      <label>公开简介<textarea name="bio" required maxlength="300">${E(p.bio)}</textarea></label>
      <small>简介为本人自述。教育经历与证明请到服务者资料中维护。</small>${submitBtn('保存简介')}`,(_,fd)=>{
      write('bio-'+me(),fd.get('bio').trim());close();render();toast('主页已更新');
    });
  }
  const bio=id=>read('bio-'+id,'');
  const metrics=pairs=>pairs.map(([label,n])=>`<span><strong>${Number(n)||0}</strong>${label}</span>`).join('');
  const paths={
    people:'M16 20v-1a6 6 0 00-12 0v1 M10 11a4 4 0 100-8 4 4 0 000 8 M17 5a3 3 0 010 6 M18 14q4 1 4 6',
    wallet:'M20 9V6H5a2 2 0 010-4h12v4 M3 4v14a2 2 0 002 2h15v-4 M21 10h-5a3 3 0 000 6h5z',
    help:'M3 14v-3a9 9 0 0118 0v5q0 5-8 5 M3 11h4v6H5q-2 0-2-2z M21 11h-4v6h4',
    rights:'M12 7C0 7 6-4 12 7C18-4 24 7 12 7V21 M3 7H21V12H3Z M5 12V21H19V12',
    consent:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5Z M8 11l3 3 5-5',
    profileEdit:'M4 21v-4L17 4l4 4-13 13z M14 7l4 4',
    recommend:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z',
    demands:'M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h3',
    goods:'M3 10l2-7h14l2 7q-3 4-6 0-3 4-6 0-3 4-6 0 M5 12v9h14v-9'
  };
  function hub(){
    const rows=owned(), m=mentor(),money=m?balance():null;
    const ops=m&&location.hash==='#/workbench'?TongluV12.getMentorMetrics(me()):null;
    const tools=m?[['goods','我的商品'],['people','关注我的人'],['profileEdit','个人主页'],['wallet','我的钱包'],['rights','邀请好友'],['help','联系客服']]:
      [['demands','我的需求'],['people','我的关注'],['consent','推荐授权'],['wallet','我的钱包'],['help','联系客服']];
    return `<section class="u-box u-hub">${m?`<div class="u-line"><b>经营概览</b>${btn('推荐学生','recommend')}</div>
      <div class="u-kpis">${metrics([['累计订单',rows.length],['服务中',rows.filter(o=>o.status==='paid_escrow').length],['已完成',rows.filter(o=>o.status==='completed').length],['关注我的人',count(me())]])}</div>
      ${ops?`<div class="u-line u-traffic"><span>主页访问 <b>${Number(ops.profileViews)||0}</b></span><span>新增咨询 <b>${Number(ops.newConsults)||0}</b></span></div>`:''}
      <button type="button" class="u-money" data-u="wallet"><span>累计收益 · 模拟<b>${money.total}</b></span><span>待结算<b>${money.pending}</b></span></button>`:''}
      <div class="u-tools">${tools.map(([act,title])=>`<button type="button" data-u="${act}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[act]}"/></svg>${title}</button>`).join('')}</div></section>`;
  }
  function help(){
    const key='help-'+me();
    panel('联系客服',`<small>本机记录 · 暂未连接在线客服</small>
      <label>问题类型<select name="kind">${['使用咨询','对方未回复','交付异常','订单争议','退款售后','投诉举报'].map(v=>'<option>'+v+'</option>').join('')}</select></label>
      <label>关联订单<select name="order"><option value="">不关联</option>${owned().map(o=>`<option value="${E(o.orderNo||o.id)}">${E(o.title)} · ${E(o.orderNo||o.id)}</option>`).join('')}</select></label>
      <label>问题描述<textarea name="note" maxlength="300" placeholder="请勿提供密码或联系方式"></textarea></label>
      <label class="u-check"><input type="checkbox" name="remind" ${read('remind-'+me(),false)?'checked':''}>站内提醒我回复超过 24 小时的消息</label>
      ${submitBtn('保存到本机')}
      <details><summary>服务与交易安全</summary><p>如遇私下转账要求，请在聊天页举报。交付争议请进入订单申请售后。</p></details>
      ${read(key).map(x=>`<div class="u-box"><b>${E(x.kind||'咨询')} · ${E(x.at.slice(0,10))}</b><small>${E(x.order)}</small><p>${E(x.note)}</p></div>`).join('')}`,(_,fd)=>{
      write('remind-'+me(),fd.has('remind'));
      if(fd.get('note').trim())write(key,[{at:now(),kind:fd.get('kind'),order:fd.get('order'),note:fd.get('note').trim()},...read(key)]);
      close();toast('已保存到本机');
    });
  }
  function reminders(){
    if(!read('remind-'+me(),false))return '';
    const waiting=T.consults().filter(c=>{
      if(mentor()&&c.providerId!==me())return false;
      const e=c.entries?.filter(x=>x.who!=='system').at(-1);
      return e&&(e.who==='mentor')!==mentor()&&Date.now()-Date.parse(e.at)>=config.reminderMs;
    });
    return waiting.length?btn('有 '+waiting.length+' 个会话等待你回复','chat',waiting[0].id):'';
  }
  const dataURL=f=>new Promise((resolve,reject)=>{
    const r=new FileReader();
    r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('文件读取失败'));r.readAsDataURL(f);
  });
  async function pickImage(el){
    const file=el.files[0], form=el.form;
    delete form.dataset.picture;
    form.querySelector('[data-image]').replaceChildren();
    if(!file)return;
    try{
      if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>512000)throw Error();
      const bitmap=await createImageBitmap(file);bitmap.close();
      const url=await dataURL(file);
      if(file!==el.files[0])return;
      form.dataset.picture=url;
      const img=new Image();img.src=url;img.className='tl-post-img';
      form.querySelector('[data-image]').append(img);
    }catch{el.value='';toast('请上传 500 KB 内的有效 JPG、PNG 或 WebP 图片');}
  }
  async function attachment(f){
    if(!f?.name)return null;
    if(f.size>512000||!f.size||!/\.(txt|pdf)$/i.test(f.name))throw Error('请选择 500 KB 内非空的 PDF 或 TXT 文件');
    const ext=f.name.split('.').pop().toLowerCase();
    if(ext==='pdf'?!((await f.slice(0,5).text())==='%PDF-'):(await f.text()).includes('\0'))throw Error('附件格式与内容不符');
    return {ext,data:await dataURL(new Blob([f],{type:'application/octet-stream'}))};
  }
  function download(id){
    const post=TongluV12.posts().find(x=>x.id===id&&x.status==='published');
    const file=post?.attachment;
    if(!file||!['pdf','txt'].includes(file.ext)||!/^data:application\/octet-stream;base64,[\w+/=]+$/.test(file.data))return toast('附件不可用');
    const a=document.createElement('a');a.download='学习资料.'+file.ext;a.href=file.data;a.click();
  }
  const actions={download,close,people,follow:toggle,quote,view,profileEdit:profile,consent,wallet,recommend,hello,help,
    fee:()=>panel('平台佣金',`<p>当前模拟费率 ${config.commissionRate*100}%，最终以正式协议为准。</p>`),
    stage(_,b){const box=b.closest('.u-plan').querySelector('[data-stages]');if(box.children.length<4)box.insertAdjacentHTML('beforeend',stage({}));else throw Error('最多四个阶段');},
    removeStage(_,b){const row=b.closest('.u-stage');if(row.parentElement.children.length>1)row.remove();},
    profile(id){close();document.getElementById('tl-fav-drawer-modal')?.remove();go('#/providerDetail/'+encodeURIComponent(id));},
    revoke(){write('pool',read('pool').filter(x=>x.id!==me()));write('revoked-'+me(),now());close();toast('已撤回推荐授权');},
    block(){const c=current();if(!mentor()&&c?.recommended){write('blocked',[...read('blocked'),c.recommended+'|'+c.providerId]);toast('已拒收此服务者的主动联系');}},
    demands(){go('#/studentDemandList');},
    goods(){go('#/mentorMarket');},
    rights(){close();go('#/rights');},
    chat(id){close();openTongluConversation(id);},
    order(id){close();go('#/orderDetail/'+encodeURIComponent(id));}
  };
  document.addEventListener('keydown',e=>{
    if(e.target.matches('[data-profile]')&&['Enter',' '].includes(e.key)){e.preventDefault();e.target.click();}
  });
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-u],[data-profile]');
    if(!b)return;
    e.stopImmediatePropagation();e.preventDefault();
    try{
      if(b.dataset.profile&&!mentor())return actions.profile(b.dataset.profile);
      actions[b.dataset.u]?.(b.dataset.id,b);
    }catch(err){
      const alert=document.querySelector('#u-dialog [role=alert]');
      if(alert)alert.textContent=err.message;else toast(err.message);
    }
  },true);
  window.addEventListener('hashchange',close);
  const canConfirm=o=>T.role==='student'&&o?.status==='paid_escrow'&&(o.studentId?o.studentId===studentId():o.studentName===(T.bg?.name||'同路同学'));
  window.TL13={owned,chatOrder,topic,demandLine,refreshDisclosure,canConfirm,invitations,referral,link,contact,returnToSource,entry,pickImage,attachment,labels,selector,follow,count,editor,skuPlan,due,snapshot,quoteCard,image,quote,fee,studentId,config,hub,bio,restricted,reminders};
})();
