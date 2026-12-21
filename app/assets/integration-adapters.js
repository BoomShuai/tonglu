/* 同路真实 AI / 数据库适配接口预留（未启用）。
 * 所有真实 API 调用必须经过后端鉴权；严禁在浏览器嵌入模型密钥。
 * 此文件没有 fetch、网络传输或自动上传用户数据，便于本地离线演示。
 */
(function(){
  'use strict';
  const disabled=async name=>({ok:false,status:'not_connected',service:name,message:'这项服务暂未开通，你的资料不会上传。请先使用已开放的功能。'});
  window.TongluAdapters={
    version:'v1',mode:'demo',
    auth:{currentUser:()=>disabled('auth.currentUser'),signIn:()=>disabled('auth.signIn'),signOut:()=>disabled('auth.signOut')},
    profiles:{get:()=>disabled('profiles.get'),save:()=>disabled('profiles.save'),delete:()=>disabled('profiles.delete')},
    documents:{parse:()=>disabled('documents.parse'),delete:()=>disabled('documents.delete')},
    speech:{transcribe:()=>disabled('speech.transcribe')},
    ai:{extractProfile:()=>disabled('ai.extractProfile'),followUp:()=>disabled('ai.followUp'),planSuggestions:()=>disabled('ai.planSuggestions')},
    experience:{search:()=>disabled('experience.search'),answerWithCitations:()=>disabled('experience.answerWithCitations')},
    mentors:{lookup:()=>disabled('mentors.lookup'),verification:()=>disabled('mentors.verification'),orderStats:()=>disabled('mentors.orderStats')},
    records:{applications:()=>disabled('records.applications'),tasks:()=>disabled('records.tasks'),favorites:()=>disabled('records.favorites')}
  };
  const extensions=['pdf','docx','txt','md'];
  const call=(host,method,options={})=>new Promise((resolve,reject)=>host[method]({...options,success:resolve,fail:error=>reject(Object.assign(new Error(error.errMsg||'文件导入未完成'),error))}));
  function nativeHost(source){
    if(source==='qq')return typeof window.qq?.chooseMessageFile==='function'?window.qq:null;
    return typeof window.wx?.chooseMessageFile==='function'?window.wx:typeof window.qq?.chooseMessageFile==='function'?window.qq:null;
  }
  function systemFile(){
    return new Promise(resolve=>{
      const input=document.createElement('input');input.type='file';input.accept=extensions.map(x=>'.'+x).join(',');input.hidden=true;
      const finish=files=>{input.remove();resolve(files);};
      input.addEventListener('change',()=>finish(Array.from(input.files||[])),{once:true});
      input.addEventListener('cancel',()=>finish([]),{once:true});
      document.body.appendChild(input);input.click();
    });
  }
  async function chooseResume(options={}){
    const host=nativeHost(options.source);
    if(!host)return systemFile();
    if(typeof host.getPrivacySetting==='function'){
      const setting=await call(host,'getPrivacySetting');
      if(setting.needAuthorization){
        if(typeof host.requirePrivacyAuthorize!=='function')throw new Error('请升级客户端并同意隐私保护指引后导入');
        await call(host,'requirePrivacyAuthorize');
      }
    }
    const result=await call(host,'chooseMessageFile',{count:1,type:'file',extension:extensions});
    return (result.tempFiles||[]).slice(0,1).map(file=>{
      if(!file.size||file.size>8*1024*1024)throw new Error('请选择不超过 8 MB 的简历文件');
      if(!/\.(pdf|docx|txt|md)$/i.test(file.name||''))throw new Error('请选择 PDF、DOCX、TXT 或 MD；旧版 DOC 请先另存为 DOCX');
      // 提供与浏览器 File 相同的读取契约；原生页面需注入支持 PDF/DOCX 的解析器。
      return {name:file.name,size:file.size,type:'',path:file.path,arrayBuffer:async()=>{
        const result=await call(host.getFileSystemManager(),'readFile',{filePath:file.path});return result.data;
      }};
    });
  }
  window.TongluAdapters.fileImport={canUseChat:()=>!!nativeHost(),chooseResume,chooseFromQQ:()=>chooseResume({source:'qq'})};
  /* 支付网关适配层：当前为纯前端演示模式，真实收款需由后端签发微信支付(JSAPI/H5/电商收付通)或支付宝(手机网站/直付通)参数并校验异步回调。 */
  window.TongluAdapters.payment={
    channels:[
      {id:'wechat',label:'微信支付',desc:'推荐 · 接入微信支付 JSAPI / H5 / 电商收付通'},
      {id:'alipay',label:'支付宝',desc:'接入支付宝手机网站支付 / 直付通担保'}
    ],
    isLive:()=>false,
    async pay(order,channel){
      const chosen=this.channels.find(c=>c.id===channel);
      if(!chosen)throw new Error('请选择有效的支付方式');
      return {
        ok:true,
        mode:'demo',
        channel:chosen.id,
        channelLabel:chosen.label,
        tradeNo:'DEMO-'+Date.now().toString(36).toUpperCase(),
        paidAt:new Date().toISOString(),
        message:'当前为流程体验，未真实扣款；接入企业商户后端后将拉起'+chosen.label+'。'
      };
    }
  };
  /* 营销价格预留：正式环境由平台鉴权后返回当前商品的可信报价和可比统计。
     当前没有优惠券核销或结算能力，默认不返回营销数据。
     getQuote 是同步缓存读取接口；未来网络加载由适配层完成，不在渲染函数中发请求。 */
  window.TongluAdapters.marketPromotion={
    getQuote:(_skuId)=>null,
    getCampaign:(_mode)=>null,
    canSettleCoupon:()=>false
  };
  // 平台公开素材缓存，须经过授权与服务端校验；缺省使用分类插图及姓氏头像。
  window.TongluAdapters.marketMedia={avatarUrl:(_providerId)=>null,coverUrl:(_skuId)=>null};
  // 可替换为异步远端排序；只返回已传入的需求，页面仍核对最新接单状态。
  window.TongluAdapters.matching={async rankDemands(demands,mentorProfile,options={}){
    const text=[mentorProfile.major,mentorProfile.specialty,mentorProfile.services,...(mentorProfile.capabilities||[])].filter(Boolean).join(' ');
    const ranked=demands.map(d=>{
      const reasons=[];
      if(d.major&&text.includes(d.major))reasons.push('专业方向相近');
      if((d.categories||[]).some(x=>text.includes(x)))reasons.push('服务能力相关');
      return {...d,matchMeta:{score:reasons.length,reasons,source:'local_fallback',algorithmVersion:'keyword-v1'}};
    });
    return ranked.sort((a,b)=>(options.sortMode==='recommended'?b.matchMeta.score-a.matchMeta.score:0)||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  }};
  /* 平台管理者端（/admin/）后端接口契约预留：正式环境需走独立后台域名 + 服务端 RBAC 鉴权 + 审计落库。 */
  window.TongluAdapters.admin={
    auth:{signIn:()=>disabled('admin.auth.signIn'),currentSession:()=>disabled('admin.auth.currentSession'),signOut:()=>disabled('admin.auth.signOut')},
    safety:{listClues:()=>disabled('admin.safety.listClues'),inspectContext:()=>disabled('admin.safety.inspectContext'),decide:()=>disabled('admin.safety.decide'),reviewAppeal:()=>disabled('admin.safety.reviewAppeal')},
    mentors:{list:()=>disabled('admin.mentors.list'),signedProofUrl:()=>disabled('admin.mentors.signedProofUrl'),verify:()=>disabled('admin.mentors.verify'),setAccepting:()=>disabled('admin.mentors.setAccepting')},
    market:{moderateSku:()=>disabled('admin.market.moderateSku'),moderateDemand:()=>disabled('admin.market.moderateDemand')},
    orders:{listDisputes:()=>disabled('admin.orders.listDisputes'),arbitrate:()=>disabled('admin.orders.arbitrate'),financeSettle:()=>disabled('admin.orders.financeSettle'),financeRefund:()=>disabled('admin.orders.financeRefund')},
    content:{patchNotice:()=>disabled('admin.content.patchNotice'),publishGuide:()=>disabled('admin.content.publishGuide'),updateTraining:()=>disabled('admin.content.updateTraining')},
    config:{get:()=>disabled('admin.config.get'),save:()=>disabled('admin.config.save'),publishAnnouncement:()=>disabled('admin.config.publishAnnouncement')},
    audit:{query:()=>disabled('admin.audit.query'),exportLogs:()=>disabled('admin.audit.exportLogs')}
  };
})();
