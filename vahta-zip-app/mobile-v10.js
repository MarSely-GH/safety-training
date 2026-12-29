/* ВАХТА · мобильная версия 10. Использует существующее расчётное ядро. */
(function () {
  'use strict';
  if (typeof S === 'undefined' || typeof render !== 'function' || typeof calcYear !== 'function' || typeof Yr !== 'function') return;
  const app = document.getElementById('app');
  if (!app) return;
  const tabs = ['home', 'schedule', 'money', 'road', 'settings'];
  const labels = {home:'Сводка',schedule:'График',money:'Деньги',road:'Дорога',settings:'Ещё'};
  const icons = {home:'⌂',schedule:'▦',money:'₽',road:'✈',settings:'⚙'};
  const dateLabels = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  const codeLabels = {'В':'Свободно','Вв':'Выходной на вахте','12':'Дневная 12 ч','9':'Дневная 9 ч','4н':'Ночная 4 ч','12н':'Ночная 12 ч','8н':'Ночная 8 ч','Пр':'Прилёт','От':'Отлёт','О':'Отпуск'};
  const codeColors = {'В':'empty','Вв':'off','12':'day','9':'day','4н':'night','12н':'night','8н':'night','Пр':'road','От':'road','О':'vac'};
  const allCodes = ['В','Вв','12','9','4н','12н','8н','Пр','От','О'];
  const q = id=>document.getElementById(id);
  const fmt=(n,prec=0)=>Number(n||0).toLocaleString('ru-RU',{minimumFractionDigits:prec,maximumFractionDigits:prec})+' ₽';
  const iso=(y,m,d)=>String(y)+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
  const prettyDate=s=>{let z=String(s).split('-');return z.length===3?z[2]+'.'+z[1]+'.'+z[0]:s;};
  const escape=s=>String(s==null?'':s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const dim=(y,m)=>new Date(y,m+1,0).getDate();
  const Y=()=>Number(S.cur);
  const guardMonth=m=>Math.min(11,Math.max(0,Number(m)||0));
  const currentDate=()=>{const d=new Date();return iso(d.getFullYear(),d.getMonth(),d.getDate());};
  let active='home'; try{active=localStorage.getItem('vahta.ui.tab')||'home';}catch(e){}
  if(!tabs.includes(active))active='home';
  let month=guardMonth(S.sel==null?new Date().getMonth():S.sel);
  let tripStore=[];try{const t=JSON.parse(localStorage.getItem('vahta.trips.v1')||'[]');tripStore=Array.isArray(t)?t:[];}catch(e){}
  const history=[];
  function persist(){save();}
  function saveTrips(){try{localStorage.setItem('vahta.trips.v1',JSON.stringify(tripStore));}catch(e){}}
  function grid(y=Y()){return Yr(y).grids;}
  function codes(y=Y()){return grid(y).flatMap((m,mi)=>m.slice(0,dim(y,mi)).map((code,i)=>({y,m:mi,d:i+1,code:code||'В'})));}
  function counts(y=Y()){
    const c={work:0,night:0,road:0,vac:0,off:0,blank:0};
    codes(y).forEach(o=>{
      if(['12','9','4н','12н','8н'].includes(o.code)){c.work++;if(o.code.includes('н'))c.night++;}
      else if(o.code==='Вв')c.off++;
      else if(['Пр','От'].includes(o.code))c.road++;
      else if(o.code==='О')c.vac++;
      else c.blank++;
    });
    return c;
  }
  function payoutRows(){
    let map=new Map();
    (payments()||[]).forEach(p=>{
      const k=iso(p.y,p.m,p.d);
      if(!map.has(k))map.set(k,{key:k,sum:0,items:[]});
      const row=map.get(k);row.sum+=Number(p.sum)||0;row.items.push({name:p.txt,sum:Number(p.sum)||0});
    });
    return Array.from(map.values()).sort((a,b)=>a.key.localeCompare(b.key));
  }
  function yearPayouts(y=Y()){
    return payoutRows().filter(x=>x.key>=y+'-01-01'&&x.key<=(y+1)+'-01-31');
  }
  function quickPayouts(){
    const today=currentDate(),selected=Y();
    return yearPayouts(selected).filter(r=>r.key>=today).slice(0,5);
  }
  function auroraInner(text,details,cls=''){
    return '<div class="aurora '+cls+'"><div class="aurora-stars"></div><div class="aurora-wave"></div><div class="aurora-ridge"></div><div class="aurora-content">'+text+details+'</div></div>';
  }
  function lineChart(y=Y()){
    const mm=calcYear(y),g=grid(y);
    return mm.map((r,mi)=>{
      const n=dim(y,mi);
      const seg=g[mi].slice(0,n).map(code=>'<span class="seg '+(codeColors[code]||'empty')+'" title="'+escape(codeLabels[code]||'Свободно')+'"></span>').join('');
      const isOpen=mi===month?' on':'';
      return '<button type="button" class="yearbar'+isOpen+'" data-u10-month="'+mi+'" aria-label="'+MONTHS[mi]+', '+r.hours+' часов"><span class="yname">'+MONTHS[mi].slice(0,3).toUpperCase()+'</span><span class="bar-track">'+seg+'</span><span class="yhours">'+(r.hours?r.hours+' ч':'—')+'</span></button>';
    }).join('');
  }
  function balance(){
    const c=counts(),total=dim(Y(),11)===31?(new Date(Y()+1,0,1)-new Date(Y(),0,1))/86400000:365;
    const count=c.work+c.road+c.off+c.vac;
    const used=Math.round(count/total*100);
    return auroraInner('<div class="aurora-heading"><span>Баланс года</span><small>'+Y()+' · '+total+' дней</small></div>'+
      '<div class="count-grid"><div><strong>'+c.work+'</strong><span>Рабочих смен</span></div><div><strong>'+c.night+'</strong><span>Ночных смен</span></div><div><strong>'+c.road+'</strong><span>Дней дороги</span></div><div><strong>'+c.vac+'</strong><span>Отпуск</span></div></div>',
      '<div class="progress-shell"><div class="progress-used" style="width:'+used+'%"></div></div>'+
      '<div class="aurora-legend"><span><i class="dot dot-day"></i>Работа</span><span><i class="dot dot-road"></i>Дорога</span><span><i class="dot dot-vac"></i>Отпуск</span><span><i class="dot dot-blank"></i>Не отмечено '+c.blank+'</span></div>'+
      '<p class="aurora-note">Дни без отметок считаются свободными / ещё не заполненными.</p>','year-aurora');
  }
  function home(){
    const mm=calcYear(Y()),yrs=counts(),today=currentDate(),near=quickPayouts();
    const yTotal=mm.reduce((a,m)=>a+(Number(m.net)||0),0);
    const hTotal=mm.reduce((a,m)=>a+(Number(m.hours)||0),0);
    const next=near[0];
    const hero=auroraInner(
      '<div class="hero-eyebrow">ВАХТА · '+Y()+'</div><h1>Всё под контролем</h1>'+
      '<div class="hero-caption">'+(next?'Ближайшее поступление · '+prettyDate(next.key):'Прогноз будущих выплат')+'</div>'+
      '<div class="hero-money">'+(next?fmt(next.sum,2):'—')+'</div>',
      '<div class="hero-foot">'+(next?escape(next.items.map(p=>p.name).join(' + ')):'Заполни будущие смены в графике — увидишь даты выплат.')+'</div>',
      'home-aurora');
    const pay=near.map(r=>'<div class="payout"><div class="payout-date">'+prettyDate(r.key)+'</div><div class="payout-center"><strong>'+escape(r.items.map(x=>x.name).join(' + '))+'</strong><small>Всего поступит на карту</small></div><b>'+fmt(r.sum,2)+'</b></div>').join('')||'<p class="muted">Заполни график: поступления появятся здесь.</p>';
    return '<div id="u10Home">'+hero+
      '<div class="highlights"><div><small>Год на руки</small><strong>'+fmt(yTotal)+'</strong></div><div><small>Рабочих часов</small><strong>'+hTotal+' ч</strong></div><div><small>Рабочих смен</small><strong>'+yrs.work+'</strong></div></div>'+
      '<section class="u-panel"><div class="u-section-title"><h2>Ближайшие поступления</h2><button data-u10-switch="money">Все выплаты ›</button></div>'+pay+'</section>'+
      '<section class="u-panel"><div class="u-section-title"><h2>Мой год</h2><button data-u10-switch="schedule">Изменить график ›</button></div>'+lineChart()+'</section>'+
      '<section class="u-panel"><div class="u-section-title"><h2>Заработок по месяцам</h2></div>'+
      mm.map((m,i)=>'<button class="monthly-earn" data-u10-paymonth="'+i+'"><span>'+MONTHS[i]+'<small>'+m.hours+' рабочих ч · '+m.nightH+' ночных</small></span><b>'+(m.accrued?fmt(m.net):'—')+'</b></button>').join('')+
      '<p class="muted">Это заработок за месяц. Деньги могут прийти в следующем месяце. Суммы прогнозные, а не гарантия бухгалтерии.</p></section></div>';
  }
  function calendar(){
    const y=Y(),m=month,mm=calcYear(y)[m],g=grid(y)[m],D=dim(y,m);
    const begin=(new Date(y,m,1).getDay()+6)%7;
    let cells=dateLabels.map(d=>'<span class="weekday">'+d+'</span>').join('');
    cells+='<span class="filler" style="grid-column:span '+(begin||7)+';'+(begin?'':'display:none;')+'"></span>';
    const now=currentDate();
    for(let d=1;d<=D;d++){
      const code=g[d-1]||'В';
      const type=codeColors[code]||'empty';
      const today=iso(y,m,d)===now?' today':'';
      const desc=code==='Пр'?'✈ Пр':code==='От'?'✈ От':code==='О'?'Отп':code==='В'?'':code;
      cells+='<button type="button" class="daycell '+type+today+'" data-u10-day="'+d+'" title="'+escape(codeLabels[code]||code)+'"><span class="dayno">'+d+'</span><span class="daycode">'+desc+'</span></button>';
    }
    const brush='<div class="brush-v10">'+allCodes.map(c=>'<button type="button" class="brush-code '+(codeColors[c]||'empty')+(S.brush===c?' chosen':'')+'" data-u10-brush="'+escape(c)+'" title="'+escape(codeLabels[c])+'">'+c+'</button>').join('')+'</div>';
    const stat='<div class="calstats"><span><b>'+mm.hours+'</b> ч работы</span><span><b>'+mm.nightH+'</b> ночных</span><span><b>'+mm.onDays+'</b> дней на вахте</span></div>';
    const calendarHeading='<div class="calendar-banner"><span class="mini">МОЙ ГРАФИК · '+y+'</span><div class="calhead"><button data-u10-monthstep="-1" aria-label="Предыдущий месяц">‹</button><strong>'+MONTHS[m]+' '+y+'</strong><button data-u10-monthstep="1" aria-label="Следующий месяц">›</button></div><div>'+mm.workDays+' рабочих дней · '+mm.hours+' часов</div></div>';
    return '<section class="u-panel calendar-panel">'+calendarHeading+stat+
      '<div class="u-section-title"><h2>Выбери тип дня</h2><small>затем нажми дату</small></div>'+brush+
      '<div class="monthgrid">'+cells+'</div>'+
      '<div class="range-actions"><button data-u10-undo="1" type="button">↶ Отменить</button><details><summary>Заполнить несколько дней</summary><div class="range-form"><label>С <input id="u10RangeA" inputmode="numeric" type="number" min="1" max="'+D+'" value="1"></label><label>По <input id="u10RangeB" inputmode="numeric" type="number" min="1" max="'+D+'" value="'+D+'"></label><button type="button" data-u10-fill="1">Применить '+escape(S.brush)+'</button></div></details></div>'+
      '<p class="muted">12н — ночная 12-часовая смена с 8 часами ночной доплаты. 4н — 2 ночных часа; 8н — 6 ночных. Код «В» одновременно обозначает свободный и пока не заполненный день.</p>'+
      '<div class="calendar-pay"><span>Прогноз за '+MONTHS[m].toLowerCase()+'</span><strong>'+fmt(mm.net,2)+'</strong><button type="button" data-u10-paymonth="'+m+'">Подробнее о деньгах ›</button></div></section>';
  }
  function schedule(){
    return '<div id="u10Schedule">'+balance()+
      '<section class="u-panel"><div class="u-section-title"><h2>График на '+Y()+' год</h2><small>Выбери месяц</small></div>'+
      '<div class="strip-legend"><span class="key day"></span>День <span class="key night"></span>Ночь <span class="key road"></span>Дорога <span class="key vac"></span>Отпуск</div>'+
      '<div class="yearbars">'+lineChart()+'</div></section>'+calendar()+'</div>';
  }
  function payouts(){
    const rows=yearPayouts();
    const list=rows.map(r=>'<div class="payout payout-large"><div class="payout-date">'+prettyDate(r.key)+'</div><div class="payout-center">'+r.items.map(x=>'<span>'+escape(x.name)+'</span>').join('')+'</div><b>'+fmt(r.sum,2)+'</b></div>').join('');
    return '<section class="u-panel" id="u10Money"><div class="u-section-title"><h2>Выплаты по датам</h2><small>Аванс · зарплата · отпускные</small></div>'+
      (list||'<p class="muted">Выплат пока нет — внеси график работы.</p>')+
      '<p class="muted">При совпадении дат все начисления показаны одной суммой. Это прогноз; отпускные и аванс требуют проверки по расчётке.</p></section>';
  }
  function reconcile(){
    const y=Number(S.selY||S.cur),m=guardMonth(S.sel),calc=calcYear(y)[m].net;
    let saved='';try{saved=localStorage.getItem('vahta.actual.'+y+'-'+m)||'';}catch(e){}
    const fact=Number(saved.replace(',','.'));
    return '<section class="u-panel" id="u10Review"><div class="u-section-title"><h2>Сверка с расчёткой</h2></div>'+
      '<p class="muted">'+MONTHS[m]+' '+y+'. Введи итог «на руки» за весь расчётный месяц, включая уже выплаченный аванс.</p>'+
      '<input type="number" inputmode="decimal" step="0.01" data-u10-actual="'+y+'-'+m+'" value="'+escape(saved)+'" placeholder="Факт на руки, ₽">'+
      (saved!==''&&Number.isFinite(fact)?'<p class="muted"><b>Наш прогноз: '+fmt(calc,2)+'</b><br>По расчётке: '+fmt(fact,2)+'<br>Расхождение: '+fmt(calc-fact,2)+'</p>':'')+'</section>';
  }
  function money(){
    return '<div id="u10MoneyWrap">'+payouts()+'</div>';
  }
  function tripRows(){
    return tripStore.slice().sort((a,b)=>(a.date||'').localeCompare(b.date||'')).map((r,i)=>{
      const idx=tripStore.indexOf(r);
      return '<div class="tripcard"><div class="trip-top"><span>✈ '+prettyDate(r.date)+' · '+escape(r.time||'Время не указано')+'</span><button data-u10-tripdelete="'+idx+'" aria-label="Удалить рейс">×</button></div><div class="trip-city">'+escape(r.from||'Пункт отправления')+' <span>→</span> '+escape(r.to||'Пункт назначения')+'</div><small>'+escape(r.number||'Рейс не указан')+'</small></div>';
    }).join('');
  }
  function road(){
    const marked=codes().filter(o=>['Пр','От'].includes(o.code));
    const planned=marked.map(x=>'<div class="road-day"><span>'+prettyDate(iso(x.y,x.m,x.d))+'</span><b>'+(x.code==='Пр'?'✈ Прилёт':'✈ Отлёт')+'</b></div>').join('');
    return '<div id="u10Road">'+auroraInner('<div class="hero-eyebrow">МОЯ ДОРОГА · '+Y()+'</div><h1>Скоро домой</h1><div class="hero-caption">Даты дороги из твоего рабочего графика</div>',
      '<div class="hero-foot">Время вылета и номера рейсов можно указать вручную. Приложение не получает онлайн-расписание авиакомпаний.</div>','road-aurora')+
      '<section class="u-panel"><div class="u-section-title"><h2>Дни дороги по графику</h2><small>Пр / От</small></div>'+(planned||'<p class="muted">В графике пока нет дней с кодами «Пр» или «От».</p>')+'</section>'+
      '<section class="u-panel"><div class="u-section-title"><h2>Мои рейсы и билеты</h2><small>сохраняются на телефоне</small></div>'+tripRows()+
      '<details class="trip-editor" id="u10TripEditor"><summary>+ Добавить рейс</summary><div class="trip-form"><label>Дата <input type="date" id="u10TripDate"></label><label>Время <input type="time" id="u10TripTime"></label><label>Откуда <input type="text" id="u10TripFrom" placeholder="Например, Новый Уренгой"></label><label>Куда <input type="text" id="u10TripTo" placeholder="Например, Тюмень"></label><label>Рейс <input type="text" id="u10TripNumber" placeholder="ГЗП 269"></label><button type="button" data-u10-tripadd="1">Сохранить рейс</button></div></details></section></div>';
  }
  function backup(){
    return '<section class="u-panel" id="u10Backup"><div class="u-section-title"><h2>Сохранение данных</h2></div><p class="muted">График и оклады хранятся в браузере. Скачай резервную копию, чтобы данные не пропали при очистке браузера или смене телефона.</p><div class="backup-actions"><button data-u10-backup="export">↓ Скачать копию</button><button data-u10-backup="import">↑ Восстановить</button></div><input id="u10BackupFile" type="file" accept=".json,application/json" hidden></section>';
  }
  function classify(node){
    if(node.tagName==='HEADER')return 'header';
    if(node.classList.contains('pbtns')||node.classList.contains('panel'))return 'settings';
    const h=node.querySelector?.(':scope > .shead > h2')?.textContent.trim()||'';
    if(h==='Оклад')return 'oklad';
    if(h==='Выплаты')return 'payouts';
    if(h==='График')return 'calendar';
    if(h==='Произвольный период')return 'period';
    if(h.startsWith('Листок'))return 'payslip';
    if(h.startsWith('Весь '))return 'year';
    if(h==='Отпускные')return 'vacation';
    return 'other';
  }
  function mount(){
    let nav=q('u10Nav');
    if(!nav){nav=document.createElement('nav');nav.id='u10Nav';nav.setAttribute('aria-label','Разделы');document.body.appendChild(nav);}
    nav.innerHTML=tabs.map(t=>'<button data-u10-tab="'+t+'" type="button"'+(active===t?' aria-current="page"':'')+'><span class="tab-icon" aria-hidden="true">'+icons[t]+'</span><span>'+labels[t]+'</span></button>').join('');
    ['u10Top','u10Home','u10Schedule','u10MoneyWrap','u10Road','u10Backup','u10Review'].forEach(id=>{const old=q(id);if(old)old.remove();});
    const top=document.createElement('div');top.id='u10Top';
    top.innerHTML='<div class="brand"><span class="brand-mark">✳</span><strong>ВАХТА</strong><small>'+labels[active]+'</small></div>'+
      '<div class="yearpicker"><button data-u10-year="-1" aria-label="Предыдущий год">‹</button><b>'+Y()+'</b><button data-u10-year="1" aria-label="Следующий год">›</button></div>';
    app.insertBefore(top,app.firstChild);
    let block=null,markup='';
    if(active==='home'){block='u10Home';markup=home();}
    else if(active==='schedule'){block='u10Schedule';markup=schedule();}
    else if(active==='money'){block='u10MoneyWrap';markup=money();}
    else if(active==='road'){block='u10Road';markup=road();}
    if(block){
      const shell=document.createElement('div');shell.innerHTML=markup;
      const el=shell.firstElementChild;
      if(el)top.insertAdjacentElement('afterend',el);
    }
    const original=[...app.children];
    for(const el of original){
      if(['u10Top','u10Home','u10Schedule','u10MoneyWrap','u10Road'].includes(el.id))continue;
      const role=classify(el);
      el.style.display=(active==='money'&&['payslip','year','vacation'].includes(role))||(active==='settings'&&['oklad','settings'].includes(role))?'':'none';
    }
    if(active==='money'){
      const leaf=original.find(x=>classify(x)==='payslip');
      if(leaf){const holder=document.createElement('div');holder.innerHTML=reconcile();leaf.appendChild(holder.firstElementChild);}
    }
    if(active==='settings'){
      const holder=document.createElement('div');holder.innerHTML=backup();const x=holder.firstElementChild;if(x)app.appendChild(x);
    }
  }
  function changeTab(k){if(!tabs.includes(k))return;active=k;try{localStorage.setItem('vahta.ui.tab',k);}catch(e){}mount();window.scrollTo(0,0);}
  function changeYear(offset){const y=Y()+Number(offset);if(y<2024||y>2045)return;S.cur=y;Yr(y);S.selY=y;S.sel=month;S.start=Math.min(month,9);persist();render();}
  function pickMonth(m){month=guardMonth(m);S.sel=month;S.selY=Y();S.start=Math.min(month,9);if(active==='home')active='schedule';try{localStorage.setItem('vahta.ui.tab',active);}catch(e){}persist();render();window.scrollTo(0,0);}
  function paintDay(d){
    d=Number(d);const r=grid()[month],old=r[d-1],next=S.brush||'12';
    if(old===next)return;
    history.push({y:Y(),m:month,d,old});if(history.length>100)history.shift();
    r[d-1]=next;persist();render();
  }
  function applyRange(){
    const a=Number(q('u10RangeA')?.value||1),b=Number(q('u10RangeB')?.value||0);
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b>dim(Y(),month)||a>b){alert('Проверь начало и конец диапазона.');return;}
    const old=[];
    for(let d=a;d<=b;d++){const r=grid()[month];if(r[d-1]!==S.brush){old.push({d,old:r[d-1]});r[d-1]=S.brush;}}
    if(old.length)history.push({y:Y(),m:month,batch:old});
    persist();render();
  }
  function undo(){
    const t=history.pop();if(!t)return;
    const r=grid(t.y)[t.m];
    if(t.batch)t.batch.forEach(x=>r[x.d-1]=x.old);
    else r[t.d-1]=t.old;
    S.cur=t.y;month=t.m;persist();render();
  }
  function clearDateError(v){return /^\d{4}-\d{2}-\d{2}$/.test(v);}
  const originalRender=render;
  render=function(){originalRender();mount();};
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-u10-tab],[data-u10-year],[data-u10-month],[data-u10-brush],[data-u10-day],[data-u10-monthstep],[data-u10-paymonth],[data-u10-fill],[data-u10-undo],[data-u10-switch],[data-u10-tripdelete],[data-u10-tripadd],[data-u10-backup]');
    if(!b)return;
    if(b.dataset.u10Tab){changeTab(b.dataset.u10Tab);return;}
    if(b.hasAttribute('data-u10-year')){changeYear(b.dataset.u10Year);return;}
    if(b.hasAttribute('data-u10-month')){pickMonth(b.dataset.u10Month);return;}
    if(b.hasAttribute('data-u10-brush')){S.brush=b.dataset.u10Brush;persist();render();return;}
    if(b.hasAttribute('data-u10-day')){paintDay(b.dataset.u10Day);return;}
    if(b.hasAttribute('data-u10-monthstep')){let m=month+Number(b.dataset.u10Monthstep);if(m<0){if(Y()>2024){S.cur--;Yr(S.cur);m=11;}else m=0;}else if(m>11){if(Y()<2045){S.cur++;Yr(S.cur);m=0;}else m=11;}month=m;pickMonth(m);return;}
    if(b.hasAttribute('data-u10-paymonth')){S.sel=guardMonth(b.dataset.u10Paymonth);S.selY=Y();S.start=Math.min(S.sel,9);persist();changeTab('money');render();return;}
    if(b.hasAttribute('data-u10-fill')){applyRange();return;}
    if(b.hasAttribute('data-u10-undo')){undo();return;}
    if(b.dataset.u10Switch){changeTab(b.dataset.u10Switch);return;}
    if(b.hasAttribute('data-u10-tripdelete')){const i=Number(b.dataset.u10Tripdelete);if(i>=0&&i<tripStore.length&&confirm('Удалить этот рейс?')){tripStore.splice(i,1);saveTrips();render();}return;}
    if(b.hasAttribute('data-u10-tripadd')){
      const date=q('u10TripDate')?.value||'';
      if(!clearDateError(date)){alert('Укажи дату рейса.');return;}
      tripStore.push({date,time:q('u10TripTime')?.value||'',from:q('u10TripFrom')?.value||'',to:q('u10TripTo')?.value||'',number:q('u10TripNumber')?.value||''});
      saveTrips();render();return;
    }
    if(b.dataset.u10Backup==='export'){
      const blob=new Blob([JSON.stringify({type:'vahta-backup',savedAt:new Date().toISOString(),state:S,trips:tripStore},null,2)],{type:'application/json'});
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='vahta-'+Y()+'-backup.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);return;
    }
    if(b.dataset.u10Backup==='import'){q('u10BackupFile')?.click();}
  });
  document.addEventListener('change',async e=>{
    const field=e.target;
    if(field.hasAttribute('data-u10-actual')){
      const key='vahta.actual.'+field.dataset.u10Actual;
      try{if(field.value)localStorage.setItem(key,field.value);else localStorage.removeItem(key);}catch(err){}
      render();return;
    }
    if(field.id==='u10BackupFile'&&field.files?.[0]){
      try{
        const pack=JSON.parse(await field.files[0].text());
        if(pack.type!=='vahta-backup'||pack.state?.v!==5||!pack.state.years)throw Error('Неподходящий файл резервной копии.');
        if(!confirm('Заменить график и настройки данными из резервной копии?'))return;
        S=pack.state;tripStore=Array.isArray(pack.trips)?pack.trips:[];saveTrips();persist();render();
      }catch(err){alert('Не удалось восстановить: '+String(err.message||err));}
    }
  });
  mount();
})();