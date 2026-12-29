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
  const fee = () => btn('!','fee');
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
      kind==='provider'||item?.businessLine==='research'?'senior':'special');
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
    const peer=T.consults().find(c=>order.chatId?c.id===order.chatId:c.orderId===id)||
      T.consults().find(c=>c.providerId===order.providerId&&c.skuId===order.skuId);
    if(peer)openTongluConversation(peer.id);
    else if(mentor())go('#/messages');
    else tlConsultOrderProvider(id);
  }
  const trail=new Map();
  window.addEventListener('hashchange',e=>{
    const from=new URL(e.oldURL).hash,to=location.hash;
    if(trail.get(from)===to){trail.delete(from);return;}
    if(/^#\/(providerDetail|sku|orderPay|orderDetail)\//.test(to)&&
       /^#\/(conversation|providers|mentorOrders|studentOrders|orderDetail|providerDetail|sku|competition)(\/|$)/.test(from)){
      trail.set(to,from);
    }else trail.clear();
  });
  function returnToSource(){
    const prev=trail.get(location.hash);
    if(!prev)return false;
    go(prev);return true;
  }
  const listing=o=>`<p>${E(entry(o))} · ${E(o.deliveryContent||o.subtitle)}</p>`;
  const snapshot=o=>`<section class="u-box"><b>${o.sourceType==='quote'?'聊天报价 · 第 '+Number(o.planVersion)+' 版':'商品购买'} · 成交快照</b>${listing(o)}
    <strong>${E(o.title)} · ¥${E(o.price)}</strong><p>${E(o.studentName)} 与 ${E(o.providerName)}</p>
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
      <small>${E(x.at.slice(0,10))} 关注</small></div>`).join('')||'暂无关注记录'}</section><small>仅记录当前浏览器里的关注关系，商品收藏独立保留。</small>`);
  }
  function image(){
    const el=document.querySelector('#tl-chat-file-input');
    el.accept='image/png,image/jpeg'; el.click(); setTimeout(()=>{el.accept='.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg';},500);
  }
  const current=()=>window.TLChatBridge.currentChat();
  const quotes=c=>(c.entries||[]).filter(e=>e.quote&&!e.hiddenByAdmin).map(e=>e.quote);
  const sold=(id)=>M.skuOrders().find(o=>o.quoteId===id);
  const newest=c=>quotes(c).at(-1);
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
    const q=last&&!sold(last.id)?last:c.demandSnapshot||sku||c.skuSnapshot;
    panel('发送订单方案',input('title','服务标题',q?.title||q?.categories?.join(' · '),'maxlength="60"')+selector(q)+
      input('price','总价（元）',q?.price,'type="number" min="0.01" max="100000" step="0.01"')+
      `<label>交付内容<textarea name="deliveryContent" maxlength="800" required>${E(q?.deliveryContent||q?.description||q?.subtitle)}</textarea></label>`+
      editor(q?.milestones||q?.milestonesTemplate)+submitBtn('发送方案 · 旧报价同步失效'),(form,fd)=>{
      const data=Object.fromEntries(fd),plan=skuPlan(form,fd);
      if(restricted(c)||!data.title.trim()||current()?.id!==c.id||me()!==c.providerId)throw Error('请确认标题和会话');
      const fresh=JSON.parse(localStorage.getItem('tonglu-v4-local-consultations')||'[]').find(x=>x.id===c.id);
      if(newest(fresh||{})?.id!==last?.id)throw Error('此会话已在其他页面更新，请刷新后重新发送');
      const entry={id:uid(),version:(last?.version||0)+1,title:data.title.trim(),price:+data.price,
        entryLine:plan.entryLine,category:data.category,categoryLabel:M.categories.find(x=>x.id===data.category).label,
        deliveryContent:data.deliveryContent.trim(),deliveryCycle:plan.deliveryCycle,milestones:M.buildMilestones(data.price,plan.milestonesTemplate)};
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
      const order=navigator.locks?await navigator.locks.request('tl-quote-'+id,buy):buy();
      close();go('#/orderDetail/'+order.id);
    });
  }
  const fields={school:'本科院校',grade:'年级',major:'本科专业',targetSchool:'目标院校',targetMajor:'目标专业'};
  function consent(){
    if(mentor())return;
    const existing=read('pool').find(x=>x.id===me());
    panel('推荐与联系设置',`<p>选择愿意让服务者看到的档案字段，保存后加入推荐列表。服务者可发送站内招呼。关闭后停止推荐。</p>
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
  const eligible=()=>read('pool').filter(x=>!read('blocked').includes(x.id+'|'+me()));
  const day=t=>new Date(t+28800000).toISOString().slice(0,10);
  const today=()=>new Set(read('hello').filter(x=>x.by===me()&&day(x.t)===day(Date.now())).map(x=>x.to));
  const replied=c=>c?.entries.some(e=>e.who==='me'||e.who==='student');
  function recommend(){
    if(!mentor())return;
    const p=M.profile();
    const score=x=>Object.values(x.visible).reduce((sum,v)=>sum+Number([p.school,p.destination,p.major,p.specialty,p.services].some(y=>y&&(y.includes(v)||v.includes(y)))),0);
    panel('推荐学生',`<p>今日已联系 ${today().size} / ${config.dailyGreetings} 人 · 按专业和院校匹配</p>${eligible().sort((a,b)=>score(b)-score(a)).map(x=>`<article class="u-box"><b>匿名学生 · ${score(x)?'背景匹配':'已授权'}</b>
      ${Object.entries(x.visible).map(([k,v])=>`<p>${fields[k]} · ${E(v)}</p>`).join('')}
      <p>${E(x.summary)}</p>${btn('打声招呼','hello',x.id)}</article>`).join('')||'暂时没有授权推荐的学生。'}`);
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
  const owned=()=>M.skuOrders().filter(o=>mentor()?o.providerId===me():o.studentId?o.studentId===me():o.studentName===T.bg?.name);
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
    return `<div class="u-box"><b>邀请记录 · 仅限本机体验</b>
      <p>学生 ${links.filter(x=>x.role==='student').length} 人 · 服务者 ${links.filter(x=>x.role==='mentor').length} 人 · 关联订单 ${rows.length} 笔</p>
      <small>使用同一浏览器另一角色生成的邀请码体验。现金奖励梯度待定，暂不发放。</small>
      ${rows.map(x=>`<p>${E(x.title)} · ${E(x.state)} · ${E(x.version)} · ¥${(x.amount/100).toFixed(2)}</p>`).join('')}</div>`;
  }
  function balance(){
    const entries=mentor()?owned().flatMap(o=>(o.milestones||[]).map(m=>{
      const amount=Math.round(m.amount*100*(1-(o.commissionRate??config.commissionRate)));
      const cleared=m.status==='confirmed'&&!['refunded','disputed'].includes(o.status);
      return {title:o.title+' · '+m.title,amount,cleared,status:cleared?'模拟结算':o.status==='refunded'?'已退款':o.status==='disputed'?'争议冻结':'待验收'};
    })):[];
    for(const r of rewards().rows)entries.push({title:'邀请 · '+r.title,status:r.state,cleared:r.state==='模拟入账',amount:r.amount});
    return {entries,total:(entries.reduce((s,x)=>s+(x.cleared?x.amount:0),0)/100).toFixed(2)};
  }
  function wallet(){
    const {entries,total}=balance();
    panel('我的钱包',`<section class="u-box"><small>可提现余额</small><h2>¥0.00</h2>
      <p>${mentor()?'模拟累计结算':'模拟邀请收益'} ¥${total}</p><button type="button" class="u-btn" disabled>提现暂未开放</button></section>
      <p>仅本地演示。未接入真实支付、银行卡或提现。优惠券和 AI 额度单独计算。</p>${btn('权益与邀请','rights')}
      <h3>${mentor()?'阶段明细 · 模拟扣除佣金后':'奖励明细'}</h3>
      ${entries.map(x=>`<div class="u-box"><b>${E(x.title)}</b><p>${x.status} · ¥${(x.amount/100).toFixed(2)}</p></div>`).join('')||'暂无现金流水'}`);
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
  function hub(){
    const rows=mentor()?owned():[], ops=mentor()?TongluV12.getMentorMetrics(me()):{};
    return `<section class="u-box u-hub">${mentor()?`<b>经营概览 · 本机</b>
      <div class="u-kpis">${[['主页访问',ops.profileViews],['新增咨询',ops.newConsults],['订单',rows.length],['已完成',rows.filter(o=>o.status==='completed').length]].map(([k,n])=>`<span><strong>${Number(n)||0}</strong>${k}</span>`).join('')}</div>
      <p>累计模拟结算 ¥${balance().total}</p>`:''}
      <div class="u-tools">${btn(mentor()?'关注我的人 '+count(me()):'我的关注','people')}${btn(mentor()?'个人主页':'推荐授权',mentor()?'profileEdit':'consent')}
      ${btn('我的钱包','wallet')}${btn('客服与提醒','help')}${mentor()?btn('权益与邀请','rights')+btn('推荐学生','recommend'):''}</div></section>`;
  }
  function help(){
    const key='help-'+me();
    panel('客服与提醒',`<p>常见问题</p><details><summary>如何调整报价？</summary>请在聊天中与服务者协商，重新发送后仅最新报价有效。</details>
      <details><summary>怎么反馈订单问题？</summary>进入订单管理，选择对应的订单并提交异议。</details>
      <label class="u-check"><input type="checkbox" name="remind" ${read('remind-'+me(),false)?'checked':''}>开启站内未回复提醒</label>
      <label>客服留言（仅本机记录）<textarea name="note" maxlength="300"></textarea></label>${submitBtn('保存')}
      ${read(key).map(x=>`<p>${E(x.at.slice(0,10))} · ${E(x.note)}</p>`).join('')}<small>暂未接入在线客服和微信通知。</small>`,(_,fd)=>{
      write('remind-'+me(),fd.has('remind'));if(fd.get('note').trim())write(key,[{at:now(),note:fd.get('note')},...read(key)]);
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
    rights(){close();go('#/rights');},
    chat(id){close();openTongluConversation(id);},
    order(id){go('#/orderDetail/'+encodeURIComponent(id));}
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
  window.TL13={demandLine,refreshDisclosure,canConfirm,invitations,referral,link,contact,returnToSource,entry,pickImage,attachment,labels,selector,follow,count,editor,skuPlan,due,snapshot,quoteCard,image,quote,fee,studentId,config,hub,bio,restricted,reminders};
})();
