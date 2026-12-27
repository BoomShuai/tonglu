/* 学生板块改版：通知导航、院校库及服务者多选。沿用既有资料与咨询页面。 */
(function(){
  'use strict';
  const T=window.__TL,V4=window.__TLV4,C=window.TongluV9Core,D=window.TL_SCHOOL_CATALOGUE;
  if(!T||!V4||!C||!D)return;
  const E=v=>escapeTL(String(v??''));
  const safeUrl=u=>/^https?:\/\//i.test(String(u||''))?String(u):'';
  const link=(url,label)=>safeUrl(url)?`<a href="${E(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${E(label)} ↗</a>`:'';
  const schools=D.schools,schoolMap=new Map(schools.map(s=>[s.name,s])),schoolByName=name=>schoolMap.get(name);
  const sync=window.TL_SCHOOL_NEWS?.sync;
  const years=C.recentYears();
  const initialFilters=()=>({major:[],type:[],city:[],year:[],category:[],q:''});
  const filters={news:initialFilters(),library:initialFilters()};
  let programmeQuery='',rosterYear='',providerReturn='',noticeContext=null;
  let experienceQuery='',experienceCategory='全部',experienceOpen='';
  let newsLimit=40,libraryLimit=40,newsCacheKey='',newsCache=[],libraryKey='';
  const parts=()=>location.hash.replace(/^#\//,'').split('/');
  const route=path=>go('#/'+path);
  const cities=[...new Set(schools.map(s=>s.city).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh'));
  const schoolMeta=s=>[s?.type,s?.city].filter(Boolean).join(' · ')||'院校信息请以官网为准';
  function credits(){return sync?`<details class="v11-source-panel"><summary>来源：深研派开源合集 · MIT · 同步于 ${E(new Date(sync.syncedAt).toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}))}</summary><p>标题、截止时间与原文链接按开源仓库收录。合集年度与公告发布日期分别保留，学校最新要求以原文为准。</p>${sync.repositories.map(r=>`<div>${link(r.url,r.year+' '+r.collection)}${link(new URL(r.licenseUrl,location.href).href,'MIT 许可')}</div>`).join('')}</details>`:'';}
  // 仅用于筛选。按教育部第二轮名单区分本地院校库中的非 985、211 高校。
  // https://www.moe.gov.cn/srcsite/A22/s7065/202202/t20220211_598710.html
  const doubleFirst=new Set([
    '北京协和医学院','首都师范大学','外交学院','天津工业大学','天津中医药大学','山西大学',
    '上海海洋大学','上海中医药大学','上海体育大学','上海科技大学','南京邮电大学','南京林业大学',
    '南京信息工程大学','南京医科大学','南京中医药大学','宁波大学','河南大学','湘潭大学',
    '华南农业大学','广州医科大学','广州中医药大学','南方科技大学','西南石油大学','成都理工大学',
    '成都中医药大学','中国科学院大学'
  ]);
  const schoolType=s=>s?.type==='普通本科'&&doubleFirst.has(s.name)?'双一流':s?.type||'未标注';
  const typeNames={'211':'211（非985）','双一流':'双一流（非985、211）'};
  const quickCategories=['夏令营','预推免','博士招生'];
  const pinnedCities=['北京','上海','杭州','广州','深圳'];
  const fields={
    major:['专业',Object.keys(C.MAJORS)],
    type:['院校类型',['985','211','双一流','普通本科','未标注']],
    city:['城市',[...pinnedCities.filter(v=>cities.includes(v)),...cities.filter(v=>!pinnedCities.includes(v))]],
    year:['年份',years],
    category:['更多',C.CATEGORIES.filter(v=>!quickCategories.includes(v))]
  };
  const optionLabel=(key,value)=>key==='type'?typeNames[value]||value:value;
  const terms=q=>q.toLowerCase().split(/\s+/).filter(Boolean);
  const accepts=(values,value)=>!values.length||values.includes(value);
  const matchesSchool=(s,f)=>accepts(f.type,schoolType(s))&&accepts(f.city,s?.city);
  function noticePredicate(f){
    const words=terms(f.q);
    return n=>{
      if(!matchesSchool(schoolByName(n.school),f))return false;
      if(f.category.length&&!f.category.some(v=>v==='博士招生'
        ?/博士|直博|硕博连读/.test(n.title)&&!/博士后/.test(n.title)
        :C.noticeCategory(n)===v||n.collectionTypes?.includes(v)))return false;
      if(f.year.length&&!f.year.some(year=>C.newsMatches(n,{year})))return false;
      if(f.major.length&&!f.major.some(major=>C.newsMatches(n,{major})))return false;
      return words.every(q=>C.newsMatches(n,{q}));
    };
  }

  const magnifier='<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6.2"/><path d="m13 13 5 5"/></svg>';
  const down='<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2.5 4.5 3.5 3.4 3.5-3.4"/></svg>';
  function filterHeader(scope,count){
    const f=filters[scope],lib=scope==='library';
    const keys=lib?['type','city']:['major','type','city','year'];
    const placeholder=lib?'搜索院校/机构':'搜索院校、学院、专业或通知';
    const searchBox=`<form class="sf-search" role="search">
      <button type="submit" class="sf-icon" aria-label="搜索${lib?'院校':'通知'}">${magnifier}</button>
      <input name="q" type="search" enterkeyhint="search" autocomplete="off" aria-label="${placeholder}" placeholder="${placeholder}" value="${E(f.q)}" maxlength="100">
      <button type="button" data-action="clear-query" aria-label="清除搜索" ${f.q?'':'hidden'}>×</button>
      ${lib?'':'<button type="submit" class="sf-go">搜索</button>'}
    </form>`;
    const trigger=key=>{
      const [label,options]=fields[key],num=f[key].filter(v=>options.includes(v)).length;
      return `<button class="sf-trigger" data-key="${key}" aria-expanded="false" aria-controls="sf-${key}" aria-label="${label}${num?'，已选 '+num+' 项':''}">${label}<b ${num?'':'hidden'}>${num}</b>${down}</button>`;
    };
    const tags=[...keys,...(lib?[]:['category'])].flatMap(key=>f[key].map((v,i)=>
      `<button data-remove="${key}" data-index="${i}" aria-label="移除${E(optionLabel(key,v))}">${E(optionLabel(key,v))} <span aria-hidden="true">×</span></button>`));
    return `<section class="sf ${lib?'sf-library':'sf-news'}" data-scope="${scope}" aria-label="${lib?'院校库':'招生通知'}筛选">
      ${lib?'':searchBox}
      <div class="sf-controls">${keys.map(trigger).join('')}${lib?searchBox:''}</div>
      <div class="sf-panels">${keys.map(key=>`<div id="sf-${key}" class="sf-panel" hidden></div>`).join('')}</div>
      ${tags.length?`<div class="sf-tags">${tags.join('')}<button data-action="clear"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2 4h12M6 2h4M4 4l.7 10h6.6L12 4M7 7v4m2-4v4"/></svg>清空</button></div>`:''}
      ${lib?'':`<div class="sf-categories" role="group" aria-label="通知类别">
        ${['全部',...quickCategories].map((v,i)=>{
          const on=i?f.category.includes(v):!f.category.length;
          return `<button data-category="${v}" aria-pressed="${on}">${v}${on&&i?'<span aria-hidden="true">✓</span>':''}</button>`;
        }).join('')}${trigger('category')}
      </div><div id="sf-category" class="sf-panel" hidden></div>
      <div class="sf-total" role="status">共 ${count.toLocaleString('zh-CN')} 条${tags.length||f.q?'相关':''}通知</div>`}
    </section>`;
  }
  function panelContents(key,selected){
    const [label,choices]=fields[key],hint=key==='category'?'通知类别':label;
    return `<label class="sf-find">${magnifier}<input type="search" aria-label="搜索${hint}" placeholder="搜索${hint}" autocomplete="off"></label>
      <div class="sf-options" role="group" aria-label="${hint}选项">
        ${['',...choices].map(v=>`<label><input type="checkbox" value="${E(v)}" ${(v?selected.includes(v):!selected.length)?'checked':''}>${E(optionLabel(key,v)||'全部')}</label>`).join('')}
        <div class="sf-none" hidden>没有匹配项</div>
      </div>
      <div class="sf-actions"><button data-action="reset">重置</button><button data-action="apply">确定</button></div>`;
  }
  const panelSelection=panel=>Array.from(panel.querySelectorAll('input:checked'),el=>el.value).filter(Boolean);
  function setFilterCount(panel,count){
    const button=panel.closest('.sf').querySelector(`[aria-controls="${panel.id}"]`);
    const badge=button.querySelector('b');
    badge.hidden=!count;
    badge.textContent=count;
    const label=fields[button.dataset.key][0];
    button.setAttribute('aria-label',count?label+'，已选 '+count+' 项':label);
  }
  function updatePanel(panel){
    const count=panelSelection(panel).length;
    setFilterCount(panel,count);
    panel.querySelector('input[value=""]').checked=!count;
    panel.querySelector('[data-action="apply"]').textContent=count?'确定 ('+count+')':'确定';
  }
  function closePanel(panel){
    panel.hidden=true;
    const root=panel.closest('.sf'),key=panel.id.slice(3);
    setFilterCount(panel,filters[root.dataset.scope][key].filter(v=>fields[key][1].includes(v)).length);
    root.querySelector(`[aria-controls="${panel.id}"]`).setAttribute('aria-expanded','false');
    panel.replaceChildren();
  }
  function togglePanel(root,button){
    const key=button.dataset.key, panel=root.querySelector('#sf-'+key);
    if(!panel.hidden)return closePanel(panel);
    if(root.dataset.scope==='news')root.querySelectorAll('.sf-panel:not([hidden])').forEach(closePanel);
    panel.innerHTML=panelContents(key,filters[root.dataset.scope][key].filter(v=>fields[key][1].includes(v)));
    panel.hidden=false;
    button.setAttribute('aria-expanded','true');
    updatePanel(panel);
  }
  function applyPanel(root,panel){
    const scope=root.dataset.scope,key=panel.id.slice(3),f=filters[scope];
    f.q=root.querySelector('[name="q"]').value.trim();
    const other=root.querySelector('.sf-panel:not([hidden]):not(#'+panel.id+')');
    f[key]=[...f[key].filter(v=>!fields[key][1].includes(v)),...panelSelection(panel)];
    render();
    // 院校库允许两个面板同时打开，保留另一列还未确认的勾选。
    if(other){
      const next=document.getElementById(other.id);
      next.closest('.sf').querySelector('[aria-controls="'+other.id+'"]').setAttribute('aria-expanded','true');
      next.replaceWith(other);
      updatePanel(other);
    }
  }
  document.addEventListener('input',event=>{
    const input=event.target,root=input.closest('.sf');
    if(!root||input.type!=='search')return;
    if(input.name==='q'){
      root.querySelector('[data-action="clear-query"]').hidden=!input.value;
      return;
    }
    const panel=input.closest('.sf-panel'),word=input.value.trim().toLowerCase();
    const labels=[...panel.querySelectorAll('.sf-options label')];
    labels.forEach((el,i)=>el.hidden=!!word&&(!i||!el.textContent.toLowerCase().includes(word)));
    panel.querySelector('.sf-none').hidden=labels.some(el=>!el.hidden);
  });
  document.addEventListener('change',event=>{
    const input=event.target,panel=input.closest('.sf-panel');
    if(!panel||input.type!=='checkbox')return;
    if(!input.value)panel.querySelectorAll('input:checked').forEach(el=>el.checked=false);
    updatePanel(panel);
  });
  document.addEventListener('submit',event=>{
    if(!event.target.matches('.sf-search'))return;
    event.preventDefault();
    filters[event.target.closest('.sf').dataset.scope].q=event.target.elements.q.value.trim();
    render();
  });
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    const root=event.target.closest('.sf');
    if(!root)return;
    const panel=event.target.closest('.sf-panel')||root.querySelector('.sf-panel:not([hidden])');
    if(panel){
      event.preventDefault();
      closePanel(panel);
      root.querySelector('[aria-controls="'+panel.id+'"]').focus();
    }
  });
  document.addEventListener('click',event=>{
    const root=event.target.closest('.sf');
    if(!root){
      document.querySelectorAll('.sf-panel:not([hidden])').forEach(closePanel);
      return;
    }
    const button=event.target.closest('button');
    if(!button||(button.type==='submit'&&button.form))return;
    const scope=root.dataset.scope,f=filters[scope],panel=button.closest('.sf-panel');
    const {key,remove,index,category,action}=button.dataset;
    if(key)return togglePanel(root,button);
    if(action==='apply')return applyPanel(root,panel);
    if(action==='reset'){
      panel.querySelectorAll('input:checked').forEach(el=>el.checked=false);
      const search=panel.querySelector('input[type="search"]');
      search.value='';
      search.dispatchEvent(new Event('input',{bubbles:true}));
      return updatePanel(panel);
    }
    f.q=root.querySelector('[name="q"]').value.trim();
    if(action==='clear-query')f.q='';
    else if(action==='clear')return v9Reset(scope);
    else if(remove)f[remove].splice(Number(index),1);
    else if(category){
      if(category==='全部')f.category=[];
      else if(f.category.includes(category))f.category=f.category.filter(v=>v!==category);
      else f.category.push(category);
    }else return;
    render();
  });
  function search(scope,value,placeholder){return `<form class="v9-search" onsubmit="v9Search(event,'${scope}')"><input name="q" aria-label="${placeholder}" type="search" value="${E(value)}" placeholder="${placeholder}" oninput="v9KeepQuery('${scope}',this.value)" maxlength="100"><button type="submit">搜索</button></form>`;}
  function empty(title,detail,button='重置筛选',handler='v9Reset(\'news\')'){return `<div class="v9-empty"><b>${E(title)}</b><p>${E(detail)}</p><button type="button" onclick="${handler}">${E(button)}</button></div>`;}
  function schoolTabs(active){return `<nav class="v9-section-tabs" aria-label="院校资讯栏目">${[['notices','招生通知'],['library','院校库'],['experience','经验社区']].map(([key,label])=>`<button type="button" aria-current="${active===key?'page':'false'}" class="${active===key?'active':''}" onclick="v9SchoolTab('${key}')">${label}</button>`).join('')}</nav>`;}
  function categoryBadge(n){const category=C.noticeCategory(n);return `<span class="v10-category ${C.categoryTone(category)}">${E(category)}</span>`;}
  const news=()=>M.notices||[];
  const sourceUnavailable=n=>window.TL_NEWS_ARTICLES?.items?.[n.id]?.httpStatus===404;
  const noticeYear=n=>n.informationYears?.length?Math.max(...n.informationYears):Number(String(n.publishedAt).slice(0,4))||0;
  const noticeOrder=(a,b)=>(Number(sourceUnavailable(a))-Number(sourceUnavailable(b)))||((a.days??Infinity)-(b.days??Infinity))||(noticeYear(b)-noticeYear(a))||String(b.publishedAt||b.deadline||'').localeCompare(String(a.publishedAt||a.deadline||''));
  // 截止时间按北京时间解释。只给日期时，次日零点才算过期。
  const dayMs=86400000, chinaOffset=8*3600000;
  const chinaDay=ms=>Math.floor((ms+chinaOffset)/dayMs);
  function deadlineInfo(n){
    const raw=String(n.deadline||'').trim();
    const match=/^(\d{4}-\d{2}-\d{2})(?:[T ]([01]\d|2[0-3]):([0-5]\d))?$/.exec(raw);
    if(!match)return {label:'截止时间未公布',closed:n.expiredUpstream};
    const start=Date.parse(match[1]+'T00:00:00Z');
    if(!Number.isFinite(start)||new Date(start).toISOString().slice(0,10)!==match[1]){
      return {label:'截止时间待确认',closed:n.expiredUpstream};
    }
    const time=match[2]?(Number(match[2])*60+Number(match[3]))*60000:dayMs;
    return {label:'截止 '+raw.replace('T',' '),closed:n.expiredUpstream,day:start/dayMs,end:start-chinaOffset+time};
  }
  function deadlineState(info,now){
    if(info.closed||now>=info.end)return {status:'已截止',tone:'closed'};
    if(!info.end)return {status:'',tone:'unknown'};
    const days=info.day-chinaDay(now);
    return {
      status:'正在进行',
      tone:days<=3?'urgent':days<=14?'soon':'open',
      text:days===0?'今天截止':days===1?'明天截止':days+' 天后截止'
    };
  }
  const clockIcon='<svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="8" cy="8" r="6.25"/><path d="M8 4.5V8l2.5 1.5"/></svg>';
  function noticeTiming(n){
    const info=deadlineInfo(n),state=deadlineState(info,Date.now());
    const countdown=state.text?`<span class="tl-countdown" data-tone="${state.tone}" data-end="${info.end}" data-day="${info.day}">${clockIcon}<b>${state.text}</b></span>`:'';
    const status=state.status?`<span class="tl-deadline-state" data-closed="${state.tone==='closed'}">${state.status}</span>`:'';
    const footer=`<div class="tl-deadline-row"><span class="tl-deadline-date">${E(info.label)}</span>${status}</div>`;
    return {countdown,footer};
  }
  // 只刷新仍在倒计时的标签，保留滚动位置、表单输入和焦点。
  function refreshDeadlines(){
    const now=Date.now();
    document.querySelectorAll('.tl-countdown[data-end]').forEach(badge=>{
      const state=deadlineState({end:Number(badge.dataset.end),day:Number(badge.dataset.day)},now);
      if(!state.text){
        const status=badge.closest('.v9-news,.v10-notice-detail').querySelector('.tl-deadline-state');
        status.dataset.closed='true';
        status.textContent=state.status;
        badge.remove();
      }else if(badge.querySelector('b').textContent!==state.text){
        badge.dataset.tone=state.tone;
        badge.querySelector('b').textContent=state.text;
      }
    });
  }
  let deadlineTimer;
  function syncDeadlines(){
    clearTimeout(deadlineTimer);
    if(document.hidden)return;
    refreshDeadlines();
    deadlineTimer=setTimeout(syncDeadlines,60000-Date.now()%60000+25);
  }
  document.addEventListener('visibilitychange',syncDeadlines);
  window.addEventListener('pageshow',syncDeadlines);
  syncDeadlines();
  function newsCard(n){
    const s=schoolByName(n.school);
    const year=noticeYear(n);
    const yearLabel=year?`${year} 年度`:'年度未标注';
    const {countdown,footer}=noticeTiming(n);
    const saved=isSchoolSaved(n.id);
    return `<article class="v9-news">
      <button type="button" class="v9-news-open" onclick="v9OpenNotice('${E(n.id)}')">
        <div class="v9-news-meta">
          ${categoryBadge(n)}${countdown}
          <time>${E(yearLabel)}</time>
        </div>
        <h2>${E(n.title)}</h2>
        <div class="v10-school-line">
          <span class="v10-school-dot">${E(String(n.school||'院').slice(0,1))}</span>
          <span>${E(n.school||'院校信息待补充')}</span>
          <small>${E(schoolMeta(s))}</small>
        </div>
        ${footer}
      </button>
      <button type="button" class="v9-notice-save${saved?' is-saved':''}" onclick="toggleSchoolFavorite('${E(n.id)}')" aria-label="${saved?'取消收藏通知':'收藏通知'}" aria-pressed="${saved?'true':'false'}" title="${saved?'已收藏':'收藏通知'}">${saved?'♥':'♡'}</button>
    </article>`;
  }
  function noticesPage(){
    const f=filters.news,key=JSON.stringify(f);
    if(key!==newsCacheKey){newsCacheKey=key;newsLimit=40;newsCache=news().filter(noticePredicate(f));newsCache.sort(noticeOrder);}
    const list=newsCache;
    return schoolTabs('notices')+`<div class="page v9-page"><div class="v9-heading"><h1>招生通知</h1><span>${news().length} 条</span></div>${filterHeader('news',list.length)}
      ${list.length?list.slice(0,newsLimit).map(newsCard).join(''):empty('暂无符合条件的通知','换个条件试试，或清空关键词。')}
      ${list.length>newsLimit?`<button class="v11-load-more" onclick="v9MoreNews()">加载更多 <span>已显示 ${newsLimit} / ${list.length}</span></button>`:''}
      <p class="v9-footnote">开源通知按合集年度筛选；其他公告按发布日期筛选。倒计时按北京时间和收录的截止时间计算，实际报名时间以院校原文为准。</p>${credits()}</div>`;
  }
  function libraryPage(){
    const f=filters.library,words=terms(f.q);
    const list=schools.filter(s=>matchesSchool(s,f)&&words.every(q=>s.name.toLowerCase().includes(q)));
    const key=JSON.stringify(f);if(key!==libraryKey){libraryLimit=40;libraryKey=key;}
    return schoolTabs('library')+`<div class="page v9-page"><div class="v9-heading"><h1>院校库</h1><span>${list.length} 个院校与机构</span></div>${filterHeader('library',list.length)}
      ${list.length?list.slice(0,libraryLimit).map(s=>`<button class="v9-university" onclick="v9OpenUniversity('${s.id}')"><span class="v9-school-mark">${E(s.name.slice(0,1))}</span><span class="v9-grow"><b>${E(s.name)}</b><small>${E(schoolMeta(s))}</small><span class="v9-library-caption">${s.colleges.length?s.colleges.length+' 个已整理学院 · ':''}${s.noticeCount||0} 条招生通知</span></span><span class="v9-arrow">›</span></button>`).join(''):empty('暂无符合条件的院校','调整院校类型或城市。','重置筛选',"v9Reset('library')")}
      ${list.length>libraryLimit?`<button class="v11-load-more" onclick="v9MoreLibrary()">加载更多 <span>已显示 ${libraryLimit} / ${list.length}</span></button>`:''}
      <p class="v9-footnote">城市依教育部学校所在地整理，多校区以学校官网为准。其他院校信息请以官网为准。</p>${credits()}</div>`;
  }
  const experienceCover=item=>{
    const text=[item.title,item.direction,(item.tags||[]).join(' ')].join(' ');
    if(/夏令营|活动|入营/.test(text))return 'summer-camp';
    if(/面试/.test(text))return 'interview';
    if(/材料|简历|个人陈述|证明/.test(item.title))return 'materials-desk';
    if(/科研|实验|竞赛|论文/.test(text))return 'research-lab';
    if(/材料|简历|个人陈述|证明/.test(text))return 'materials-desk';
    if(/讲座|经验分享|流程/.test(text))return 'experience-talk';
    return 'campus-gate';
  };
  const experienceCategories=['全部','材料准备','夏令营','预推免','面试经验','科研竞赛'];
  function experienceFeedPage(){
    if(window.TongluCommunity?.renderFeed)return schoolTabs('experience')+window.TongluCommunity.renderFeed();
    const all=window.__TLV6?.getExperienceCases?.()||[];
    const q=experienceQuery.trim().toLowerCase();
    const list=all.filter(item=>{
      const hay=[item.title,item.direction,item.stage,item.q,item.a,...(item.tags||[])].join(' ').toLowerCase();
      const category=experienceCategory==='全部'||(experienceCategory==='材料准备'?/材料|简历|证明|个人陈述/.test(hay):experienceCategory==='夏令营'?/夏令营|入营/.test(hay):experienceCategory==='预推免'?/预推免|推免|申请前/.test(hay):experienceCategory==='面试经验'?/面试/.test(hay):/科研|竞赛|论文|实验/.test(hay));
      return category&&(!q||hay.includes(q));
    });
    const cards=list.map(item=>{
      const cover=experienceCover(item),opened=experienceOpen===item.id;
      const badge=item.sourceUrl?'官方整理':'准备建议';
      const source=item.sourceUrl?link(item.sourceUrl,'查看官方来源'):'';
      const detail=opened?`<div class="v9-exp-detail"><b>内容摘要</b><p>${E(item.a||item.q||'请结合目标院校当年要求核对。')}</p><small>${E(item.source||'通用准备建议，请结合自身经历使用。')}</small>${source}</div>`:'';
      return `<article class="v9-exp-card ${opened?'is-open':''}"><button type="button" class="v9-exp-open" aria-expanded="${opened}" data-id="${E(item.id)}" onclick="v9ToggleExperience(this.dataset.id)"><span class="v9-exp-image"><img src="assets/experience-covers/${cover}.webp" alt="${E(item.direction||'保研经验')}主题配图" loading="lazy"><span class="v9-exp-badge">${badge}</span></span><span class="v9-exp-copy"><b>${E(item.title)}</b><small>${E(item.direction||item.stage||'保研经验')}</small></span></button>${detail}</article>`;
    }).join('');
    return schoolTabs('experience')+`<div class="page v9-page v9-experience-page"><form class="v9-exp-search" onsubmit="v9SearchExperience(event)"><span aria-hidden="true">⌕</span><input name="q" type="search" maxlength="80" value="${E(experienceQuery)}" placeholder="搜索保研经验、夏令营、面试" aria-label="搜索保研经验"><button type="submit" aria-label="搜索">搜索</button></form><nav class="v9-exp-filters" aria-label="经验分类">${experienceCategories.map(category=>`<button type="button" class="${experienceCategory===category?'active':''}" aria-pressed="${experienceCategory===category}" onclick="v9ExperienceCategory('${category}')">${category}</button>`).join('')}</nav><div class="v9-exp-results"><b>${q?'搜索结果':'精选经验'}</b><span>${list.length} 条</span></div>${list.length?`<div class="v9-exp-grid">${cards}</div>`:`<div class="v9-empty"><b>暂时没有找到相关经验</b><p>试试其他关键词或切换分类。</p><button type="button" onclick="v9ResetExperience()">查看全部经验</button></div>`}<p class="v9-footnote">${all.some(item=>item.sourceUrl)?'历史批次仅供参考。':'当前展示示例和通用准备建议。'}具体申请条件以目标院校当年官方通知为准。</p></div>`;
  }
  function universityPage(id,collegeId){
    const s=schools.find(s=>s.id===id);if(!s)return empty('未找到院校','请返回院校库重新选择。','返回院校库',"v9SchoolTab('library')");
    const q=programmeQuery.trim().toLowerCase();
    const colleges=s.colleges.filter(c=>(!collegeId||c.id===collegeId)&&(!q||c.name.toLowerCase().includes(q)||c.programs.some(p=>(p.name+p.code).toLowerCase().includes(q))));
    const related=news().filter(n=>n.school===s.name&&(!q||(n.title+' '+n.college).toLowerCase().includes(q)));
    return schoolTabs('library')+`<div class="page v9-page"><button class="v9-back-link" onclick="v9SchoolTab('library')">‹ 院校库</button><div class="v9-university-title"><span class="v9-school-mark">${E(s.name.slice(0,1))}</span><div><h1>${E(s.name)}</h1><p>${E(schoolMeta(s))}</p></div></div>
      ${search('programme',programmeQuery,'搜索学院或专业')}${s.colleges.length?`<div class="v9-subheading"><h2>${collegeId?'学院专业':'学院情况'}</h2>${collegeId?`<button onclick="v9OpenUniversity('${s.id}')">全部学院</button>`:''}</div>`:''}
      ${colleges.length?colleges.map(c=>`<section class="v9-college"><div class="v9-college-head"><h3>${E(c.name)}</h3>${!collegeId?`<button onclick="v9OpenCollege('${s.id}','${c.id}')">查看学院 ›</button>`:''}</div><p>${E(c.summary)}</p>
        <div class="v9-program-list">${c.programs.filter(p=>!q||c.name.toLowerCase().includes(q)||(p.name+p.code).toLowerCase().includes(q)).map(p=>`<button onclick="v9OpenMajor('${p.id}')"><span><b>${E(p.name)}</b><small>${E(p.code||'查看匹配服务者与专业参考')}</small></span><span>›</span></button>`).join('')||'<div class="v9-muted">暂未收录专业信息，可先查看学院官网。</div>'}</div><div class="v9-source-link">${link(c.sourceUrl,'学院资料来源')}</div></section>`).join(''):s.colleges.length?empty('暂无匹配的学院或专业','可以尝试更短的关键词。','清空搜索',"v9ClearProgrammeQuery()"):''}
      <div class="v9-subheading"><h2>该校招生通知 · ${related.length}</h2><button onclick="v9UniversityNotices('${s.id}')">查看全部 ›</button></div>${related.slice(0,8).map(newsCard).join('')||'<p class="v9-muted">暂无匹配的通知，可尝试其他学院或专业关键词。</p>'}</div>`;
  }
  function programmeInfo(id){for(const school of schools)for(const college of school.colleges){const programme=college.programs.find(p=>p.id===id);if(programme)return {school,college,programme};}return null;}
  function safeAvatarUrl(value){
    if(typeof value!=='string'||value.length>350000)return '';
    if(/^assets\/(?:market|avatars)\/[a-zA-Z0-9_-]+\.(?:png|webp|jpg|jpeg)$/.test(value))return value;
    if(/^https:\/\/[a-zA-Z0-9.-]+(?::443)?\/[^\s"'<>\\]+$/.test(value))return value;
    if(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value))return value;
    return '';
  }
  function majorDisciplines(college,programme){
    const text=[college?.name,programme?.name].filter(Boolean).join(' ');
    const list=[];
    if(/计算机|软件|人工智能|网络空间|信息安全|数据科学|大数据|网安/.test(text))list.push('计算机类');
    if(/电气|电子|通信|自动化|控制|机械|车辆|能源|动力|材料|航空|航天|水利|土木|农业工程|仪器|测绘|化工|工程/.test(text)){
      list.push('工科/机械');
      if(/电气|电子|通信|信息|自动化|控制/.test(text)&&!list.includes('计算机类'))list.push('计算机类');
    }
    if(/金融|经济|管理|会计|工商|贸易|财政|商学|MBA|经管/.test(text))list.push('经管类');
    if(/数学|统计|物理|力学|运筹/.test(text))list.push('数理统计');
    if(/新闻|传播|法学|法律|文学|历史|教育|语言|英语|心理|社会|公管|政治|哲学|马克思/.test(text))list.push('人文社科');
    return list;
  }
  function matchMajorProviders(school,college,programme,excludeIds){
    const marketProviders=window.TongluMarket?.providers?.({includeAll:true})||[];
    if(!marketProviders.length)return {matched:[],fallback:[]};
    const targets=majorDisciplines(college,programme);
    const progName=String(programme?.name||''),schoolName=String(school?.name||'');
    const scored=marketProviders
      .filter(p=>p&&!excludeIds.has(p.id))
      .map(p=>{
        const hay=[p.school,p.major,p.destination,p.discipline,...(p.disciplines||[]),p.specialty,p.competitiveness,p.bio].filter(Boolean).join(' ');
        let score=0,matchLabel='';
        if(schoolName&&p.school===schoolName){score+=5;matchLabel='同校背景 · 可咨询';}
        if(progName&&p.major&&(p.major.includes(progName)||progName.includes(p.major))){score+=5;matchLabel=matchLabel||'同专业方向 · 可咨询';}
        const dList=Array.isArray(p.disciplines)&&p.disciplines.length?p.disciplines:[p.discipline].filter(Boolean);
        if(targets.length){
          const primaryHit=dList.includes(targets[0]);
          const secondaryHit=targets.slice(1).some(d=>dList.includes(d));
          if(primaryHit){score+=4;matchLabel=matchLabel||`匹配${targets[0]} · 可咨询`;}
          else if(secondaryHit){score+=2;matchLabel=matchLabel||`相近学科 · 可咨询`;}
        }
        if(score===0&&targets.some(d=>hay.includes(d.replace('类','')))){score+=2;matchLabel='相关方向 · 可咨询';}
        const bonus=(p.accepting?1:0)+(p.verification?.status==='verified'||p.verifications?.postgrad?.status==='verified'?0.5:0);
        return {provider:p,score,total:score+bonus,matchLabel};
      })
      .sort((a,b)=>b.total-a.total);
    const matched=scored.filter(x=>x.score>0).slice(0,4);
    const fallback=matched.length?[]:scored.slice(0,3).map(x=>({...x,matchLabel:'平台规划师 · 跨方向备选'}));
    return {matched,fallback};
  }
  function pinnedCard(provider,label,isMarket){
    const avatarSrc=safeAvatarUrl(provider.avatarUrl);
    const pixelCls=avatarSrc&&avatarSrc.includes('assets/avatars/pixel-')?' class="tl-pixel-img"':'';
    const verified=provider.verified===true||provider.verification?.status==='verified'||provider.verifications?.postgrad?.status==='verified'||provider.verifications?.identity?.status==='verified';
    const sub=provider.competitiveness||provider.brief||[provider.major,provider.specialty].filter(Boolean).join(' · ')||'同路平台服务者';
    const meta=[provider.teachingYears?'辅导 '+provider.teachingYears:'',provider.avgReplyTime||'',provider.minPrice!==null&&provider.minPrice!==undefined?'参考 ¥'+provider.minPrice+' 起':''].filter(Boolean).join(' · ');
    const openDetail=isMarket?`go('#/providerDetail/${encodeURIComponent(provider.id)}')`:`v9OpenProvider('${E(provider.id)}',true)`;
    const openChat=isMarket?`tlConsultProvider('${E(provider.id)}')`:`startTongluConsult('${E(provider.id)}')`;
    const accepting=isMarket?provider.accepting!==false:true;
    const id=E(provider.id);
    const saved=Array.isArray(T.savedMentors)&&T.savedMentors.includes(provider.id);
    const tags=isMarket ? [provider.businessLines?.includes('postgrad')?'保研辅导':provider.businessLines?.includes('competition')?'竞赛辅导':'专业辅导'] : (provider.tags||[]).slice(0,2);
    const service=Array.isArray(provider.services)?provider.services[0]:null;
    const price=Number(service?.price);
    const priceText=Number.isFinite(price)&&price>0?`参考 ¥${price} 起`:'价格以服务方案为准';

    return `<article class="v9-provider-card">
      <div class="v9-provider-topline">
        <span class="v9-provider-label">${E(label||'专业相关服务者')}</span>
        <div class="v9-provider-tools">
          ${isMarket?`<span class="v9-pin-status ${accepting?'is-open':'is-paused'}">${accepting?'可接单':'暂停接单'}</span>`:''}
          ${verified?'<span class="v9-provider-verified">✓ 平台已核验</span>':''}
          <button type="button" class="v9-provider-favorite${saved?' is-saved':''}" onclick="toggleMentorFavorite('${id}')" aria-pressed="${saved?'true':'false'}" aria-label="${saved?'取消收藏':'收藏'}${E(provider.name)}">
            <span aria-hidden="true">${saved?'♥':'♡'}</span><span>${saved?'已收藏':'收藏'}</span>
          </button>
        </div>
      </div>
      <div class="v9-provider-main">
        <span class="v9-avatar v9-provider-avatar"><span>${E((provider.name||'服').slice(0,1))}</span>${avatarSrc?`<img${pixelCls} src="${E(avatarSrc)}" alt="" loading="lazy" data-market-media>`:''}</span>
        <div class="v9-provider-info">
          <div class="v9-provider-name-row"><b>${E(provider.name)}</b>${tags.map(tag=>`<span class="v9-provider-tag">${E(tag)}</span>`).join('')}</div>
          <p class="v9-provider-brief">${E(sub)}</p>
          ${service?.name?`<p class="v9-provider-service">${E(service.name)}${service.desc?` · ${E(service.desc)}`:''}</p>`:''}
          <p class="v9-provider-meta">${E(meta||priceText)}</p>
        </div>
      </div>
      <div class="v9-provider-actions">
        <button type="button" class="v9-provider-profile" onclick="${openDetail}">查看主页</button>
        <button type="button" class="v9-provider-consult" ${accepting?'':'disabled'} onclick="${openChat}">${accepting?'发起咨询':'暂不接单'}</button>
      </div>
    </article>`;
  }
  function majorPage(id){
    const info=programmeInfo(id);if(!info)return empty('未找到专业','请返回院校库重新选择。','返回院校库',"v9SchoolTab('library')");
    const {school,college,programme}=info;
    const available=[...new Set(D.admissions.filter(r=>r.programId===id).map(r=>String(r.year)))].sort().reverse();
    const year=rosterYear||available[0]||years[0];
    const partition=C.partitionAdmissions(D.admissions,D.providerAdmissions||[],M.providers,id,year);
    const matchedProviders=[...new Map(partition.pins.map(x=>x.provider).filter(Boolean).map(provider=>[provider.id,provider])).values()];
    const officialRows=[...partition.pins.map(x=>({...x.record,pinned:true,provider:x.provider})),...partition.others];
    const schoolSources=news().filter(n=>n.school===school.name&&n.category==='名单公示'&&/拟录取.*名单|录取名单/.test(n.title)&&!/问题|统计|调档/.test(n.title));
    const pinIds=new Set(partition.pins.map(x=>x.provider.id));
    const {matched,fallback}=matchMajorProviders(school,college,programme,pinIds);
    const directCards=[
      ...matchedProviders.map(provider=>pinnedCard(provider,'平台入驻辅导员 · 置顶',false)),
      ...matched.map(({provider,matchLabel})=>pinnedCard(provider,matchLabel,true)),
      ...fallback.map(({provider,matchLabel})=>pinnedCard(provider,matchLabel,true))
    ];
    const providerNote=partition.pins.length
      ?'已优先置顶本专业已核验授权的平台辅导员，并展示相关学科方向的可咨询服务者。'
      :matched.length
        ?`按学科方向推荐，不代表该专业录取经历。`
        :'暂未有该细分专业直属服务者入驻，以下展示可提供通用申请规划的服务者，也可直接发布需求等待匹配。';
    const roster=`<section class="v9-roster-card">
      <div class="v9-roster-heading"><div><span class="v9-roster-icon">▤</span><h2>往年录取公示参考</h2><span class="v9-roster-count">${E(year)} 级 · ${officialRows.length} 条</span></div><span class="v9-roster-note">${officialRows.length?'官方公示整理':''}</span></div>
      <div class="v9-roster-toolbar"><label for="v9-roster-year">选择公示年份</label><select id="v9-roster-year" aria-label="录取年份" onchange="v9RosterYear(this.value)">${[...new Set([...years,...available])].sort().reverse().map(y=>`<option${y===year?' selected':''}>${y}</option>`).join('')}</select></div>
      ${officialRows.length?`<div class="v9-roster-table"><div class="v9-roster-row v9-roster-head"><span>姓名（脱敏）</span><span>类型</span><span>状态</span></div>${officialRows.map(r=>`<div class="v9-roster-row${r.pinned?' is-pinned':''}"><span>${E(r.name)}${r.pinned?' · 平台辅导员':''}</span><span>${E(r.degree)}</span><span>${E(r.status)}</span></div>`).join('')}</div>
      <div class="v9-source-link">${link(officialRows[0].sourceUrl,'查看该专业公示原表')}</div>`:
        `<div class="v9-empty"><b>${E(year)} 年暂未收录名单</b><p>暂无可展示的个人记录，先查看学校官方公示。</p></div>${schoolSources.map(n=>`<div class="v9-official-link">${link(n.url,n.title)}</div>`).join('')}`}
    </section>`;
    return schoolTabs('library')+`<div class="page v9-page v9-major-page">
      <button class="v9-back-link" onclick="v9OpenUniversity('${school.id}')">‹ ${E(school.name)}</button>
      <div class="v9-major-intro">
        <p class="v9-eyebrow">${E(college.name)}</p>
        <div class="v9-heading v9-major-heading"><h1>${E(programme.name)}</h1><span>${E(programme.code)}</span></div>
      </div>
      <section class="v9-matched-section">
        <div class="v9-matched-heading"><div><span class="v9-matched-icon">◎</span><h2>匹配服务者</h2><span class="v9-matched-count">(${directCards.length})</span></div><button type="button" onclick="go('#/providers')">逛同路集市 ›</button></div>
        <p class="v9-major-provider-note">${E(providerNote)}</p>
        ${directCards.length?directCards.join(''):`<div class="v9-empty"><b>当前暂无该方向入驻服务者</b><p>平台坚持真实供给，不虚构服务者。你可以前往同路集市筛选或发布你的专属需求。</p><button type="button" onclick="go('#/providers')">去同路集市看看 ›</button></div>`}
      </section>
      ${roster}
      <div class="v9-source-link">${link(programme.sourceUrl,'专业资料来源')}</div>
    </div>`;
  }
  PAGES.school=function(){
    const p=parts(),mode=p[1]||S.schoolView||'notices';
    if(mode==='library')return libraryPage();
    if(mode==='experience')return experienceFeedPage();
    if(mode==='university')return universityPage(p[2]);
    if(mode==='college')return universityPage(p[2],p[3]);
    if(mode==='major')return majorPage(p[2],p[3]==='preview');
    if(mode==='saved')return `<div class="page tl-page v9-page"><button class="v9-back-link" onclick="go('#/me')">‹ 我的</button>${schoolSavedView()}</div>`;
    if(mode==='records')return `<div class="page tl-page v9-page"><button class="v9-back-link" onclick="go('#/me')">‹ 我的</button>${schoolRecordsView()}</div>`;
    return noticesPage();
  };
  PAGES.noticeDetail=function(){
    const n=news().find(n=>n.id===S.currentNoticeId);
    if(!n)return empty('未找到通知','请返回招生通知重新选择。','招生通知',"v9SchoolTab('notices')");
    const {countdown,footer}=noticeTiming(n);
    const original=window.tlOriginalNotice?.(n);
    const originalUrl=safeUrl(n.url);
    const meta=window.TL_NEWS_ARTICLES?.items?.[n.id];
    const unavailable=!originalUrl?'暂未提供原文链接，请稍后重试或前往院校官网查询。':meta?.status==='verification-required'?'原站需要访问验证，暂时无法转载正文。':meta?.status==='access-restricted'?'原站限制访问，暂时无法转载正文。':meta?.status==='login-required'?'原站需要登录后查看正文。':meta?.status==='source-removed'?'原站通知已移除，暂时无法读取正文。':sourceUnavailable(n)?'学校原网页暂时无法打开，请稍后重试。':'原站正文暂时无法读取。';
    return `<div class="page v9-page v10-notice-detail"><button class="v9-back-link" onclick="v9SchoolTab('notices')">‹ 招生通知</button><div class="v10-detail-category">${categoryBadge(n)}<span>${E(n.school)}</span></div><h1 class="v9-notice-title">${E(n.title)}</h1><p class="v9-eyebrow">${E(n.sourceLabel||n.school)}</p><div class="v9-notice-dates"><span>发布 ${E(n.publishedText||n.publishedAt||'未标注')}</span>${countdown}</div>${footer}
      ${original||`<p class="v12-body-unavailable">${E(unavailable)}${originalUrl?'可点击下方按钮查看。':''}</p>`}
      <footer class="v10-original-footer">${originalUrl?link(originalUrl,'查看官网'):'<button type="button" disabled>暂无原文链接</button>'}</footer>
      </div>`;
  };
  // 商品列表与详情统一由 market-ui.js 使用共享 SKU 渲染。
  const baseHome=PAGES.home;
  PAGES.home=function(){const html=baseHome();if(!noticeContext||T.role!=='student')return html;
    return html.replace('<form class="tl-v3-form"',`<div class="v9-context"><span>已引用：${E(noticeContext.title)}</span><button type="button" onclick="v9ClearNoticeContext()" aria-label="清除引用通知">×</button></div><form class="tl-v3-form"`);
  };
  const previousActionbar=actionbar;
  actionbar=function(name){
    if(name==='noticeDetail')return news().some(n=>n.id===S.currentNoticeId)?`<button type="button" class="v12-position-button" onclick="v9AskNotice(null,'${E(S.currentNoticeId)}')">帮我定位</button>`:'';
    if(name==='providers')return '';
    return previousActionbar(name);
  };
  const previousBack=back;
  back=function(){const p=parts();if(p[0]==='provider'&&providerReturn){const path=providerReturn;providerReturn='';go(path);return;}
    if(p[0]==='school'&&['university','college','major'].includes(p[1])){if(p[1]==='college'){v9OpenUniversity(p[2]);return;}if(p[1]==='major'){const info=programmeInfo(p[2]);if(info){v9OpenCollege(info.school.id,info.college.id);return;}}v9SchoolTab('library');return;}previousBack();};
  window.v9SchoolTab=function(key){if(!['notices','library','experience'].includes(key))key='notices';S.schoolView=key;programmeQuery='';route('school/'+key);};
  window.v9SearchExperience=function(event){event.preventDefault();experienceQuery=String(event.target.elements.q.value||'').trim().slice(0,80);experienceOpen='';render();};
  window.v9ExperienceCategory=function(category){if(!experienceCategories.includes(category))return;experienceCategory=category;experienceOpen='';render();};
  window.v9ToggleExperience=function(id){
    const app=document.getElementById('app'),top=app.scrollTop;
    experienceOpen=experienceOpen===id?'':id;
    render();
    app.scrollTop=top;
    const button=Array.from(app.querySelectorAll('.v9-exp-open')).find(el=>el.dataset.id===id);
    button?.focus({preventScroll:true});
    button?.closest('.v9-exp-card')?.scrollIntoView({block:'nearest'});
  };
  window.v9ResetExperience=function(){experienceQuery='';experienceCategory='全部';experienceOpen='';render();};
  window.v9Reset=function(scope){
    newsLimit=40;libraryLimit=40;
    if(scope==='providers')window.tlMarketReset?.();
    else filters[scope==='library'?'library':'news']=initialFilters();
    render();
  };
  function showMore(kind){const app=document.getElementById('app'),scroll=app.scrollTop;if(kind==='news')newsLimit+=40;else libraryLimit+=40;render();document.getElementById('app').scrollTop=scroll;}
  window.v9MoreNews=function(){showMore('news');};
  window.v9MoreLibrary=function(){showMore('library');};
  window.v9KeepQuery=function(scope,value){if(scope==='programme')programmeQuery=value;else if(filters[scope])filters[scope].q=value;};
  window.v9Search=function(event,scope){event.preventDefault();v9KeepQuery(scope,event.target.elements.q.value);render();};
  window.v9ClearProgrammeQuery=function(){programmeQuery='';render();};
  window.v9OpenUniversity=function(id){programmeQuery='';route('school/university/'+id);};
  window.v9OpenCollege=function(id,college){programmeQuery='';route('school/college/'+id+'/'+college);};
  window.v9OpenMajor=function(id){rosterYear='';route('school/major/'+id);};
  window.v9PreviewMajor=function(id){route('school/major/'+id);};
  window.v9RosterYear=function(year){rosterYear=year;render();};
  window.v9UniversityNotices=function(id){const s=schools.find(s=>s.id===id);if(!s)return;filters.news={...initialFilters(),q:s.name};v9SchoolTab('notices');};
  window.v9OpenNotice=function(id){S.currentNoticeId=id;const url=new URL(location.href);url.searchParams.set('notice',id);history.replaceState(null,'',url.pathname+url.search+url.hash);route('noticeDetail');};
  window.v9OpenProvider=function(id,fromProgramme){providerReturn=fromProgramme?location.hash:'';v4Open(id);};
  window.v9AllProviders=function(){S.providerView='all';render();};
  window.v9ClearNoticeContext=function(){noticeContext=null;render();};
  window.v9AskNotice=function(event,id){event?.preventDefault();if(T.role!=='student'){toast('请使用学生身份进行个人定位');return;}const n=news().find(n=>n.id===id);if(!n)return;
    const question='结合我的背景，帮我判断这条通知是否适合我，并梳理申请条件、材料和截止时间';noticeContext={id,title:n.title,url:n.url};
    window.addEventListener('hashchange',()=>window.tlStartNotice(question,{title:n.title,summary:n.summary,url:n.url}),{once:true});route('home');
  };
  NAV.providers={title:'同路集市'};
  NAV.school={title:'院校资讯'};
  render();
})();
