/* Оболочка «Вахта» поверх существующего расчётного ядра. */
(function(){
"use strict";
if(typeof S==="undefined"||typeof render!=="function"||typeof calcYear!=="function")return;
const app=document.getElementById("app");if(!app)return;
const names={home:"Главное",schedule:"График",money:"Деньги",settings:"Настройки"};
const icons={home:"⌂",schedule:"▦",money:"₽",settings:"⚙"};
const months=["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
let tab="home";try{tab=localStorage.getItem("vahta.ui.tab")||"home";}catch(e){}
if(!names[tab])tab="home";
function fmt(n,d){return Number(n||0).toLocaleString("ru-RU",{minimumFractionDigits:d||0,maximumFractionDigits:d||0})+" ₽";}
function esc(v){return String(v).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function iso(y,m,d){return String(y)+"-"+String(m+1).padStart(2,"0")+"-"+String(d).padStart(2,"0");}
function dateText(s){let p=s.split("-");return p[2]+"."+p[1]+"."+p[0];}
function entries(){
  const a={};
  if(typeof payments==="function")(payments()||[]).forEach(function(p){
    let k=iso(p.y,p.m,p.d);
    if(!a[k])a[k]={date:k,sum:0,parts:[]};
    a[k].sum+=Number(p.sum)||0;a[k].parts.push(p.txt);
  });
  return Object.values(a).sort(function(a,b){return a.date.localeCompare(b.date);});
}
function home(){
  const y=Number(S.cur),mm=calcYear(y),now=new Date(),today=iso(now.getFullYear(),now.getMonth(),now.getDate());
  const upcoming=entries().filter(function(p){return p.date>=today;});
  const near=upcoming[0];
  const total=mm.reduce(function(v,m){return v+(m.net||0);},0);
  const hrs=mm.reduce(function(v,m){return v+(m.hours||0);},0);
  const vac=mm.reduce(function(v,m){return v+(m.vacA||0);},0);
  const heading=y>now.getFullYear()?"График на будущее":"Мой прогноз зарплаты";
  let upcomingHtml=upcoming.slice(0,4).map(function(p){
    return '<div class="payitem"><div><div class="date">'+dateText(p.date)+'</div><p>'+esc(p.parts.join(" + "))+'</p></div><b>'+fmt(p.sum,2)+'</b></div>';
  }).join("");
  if(!upcomingHtml)upcomingHtml='<p class="hint">Отметь смены в календаре — здесь появятся будущие поступления.</p>';
  const monthHtml=mm.map(function(m,i){
    return '<button type="button" class="monthrow" data-vahta-month="'+i+'"><span>'+MONTHS[i]+'<small>'+m.hours+' ч работы · '+m.nightH+' ночных · '+m.onDays+' вахтовых дн</small></span><b>'+(m.accrued?fmt(m.net):"—")+'</b></button>';
  }).join("");
  return '<div class="hero-panel"><div class="kicker">ВАХТА · '+y+' ГОД</div><h3>'+heading+'</h3><div class="kicker">'+(near?"Ближайшая выплата · "+dateText(near.date):"Будущие поступления")+'</div><div class="bigmoney">'+(near?fmt(near.sum,2):"—")+'</div><div class="detail">'+(near?esc(near.parts.join(" + ")):"Заполни календарь, чтобы рассчитать поступления.")+'</div></div>'+
  '<div class="stats"><div class="stat"><small>Заработано за год</small><b>'+fmt(total)+'</b></div><div class="stat"><small>Рабочие часы</small><b>'+hrs+' ч</b></div><div class="stat"><small>Отпускные начислено</small><b>'+fmt(vac)+'</b></div></div>'+
  '<div class="panel"><div class="panelhead"><h3>Поступления на карту</h3><small>одной суммой за дату</small></div>'+upcomingHtml+'</div>'+
  '<div class="panel"><div class="panelhead"><h3>По месяцам</h3><small>сумма на руки</small></div>'+monthHtml+'<p class="hint">Сумма заработана за указанный месяц. Выплата может поступить в следующем. Нажми на месяц для подробной расчётки.</p></div>'+
  '<p class="hint">Прогноз основан на твоих настройках. Аванс и отпускные могут отличаться от фактического расчёта бухгалтерии.</p>';
}
function overview(){
  const y=Number(S.cur),mm=calcYear(y);
  return '<section id="vahtaOverview"><div class="shead"><h2>Все 12 месяцев · '+y+'</h2><div class="meta">нажми для перехода</div></div><div class="monthnav">'+mm.map(function(m,i){
    return '<button type="button" data-vahta-schedulemonth="'+i+'"><span>'+MONTHS[i]+'</span><small>'+m.hours+' ч · '+m.nightH+' ночных</small></button>';
  }).join("")+'</div></section>';
}
function reconcile(){
  const y=Number(S.selY||S.cur),m=Number(S.sel),net=calcYear(y)[m].net;
  let val="";try{val=localStorage.getItem("vahta.actual."+y+"-"+m)||"";}catch(e){}
  let num=Number(val.replace(",",".")),has=val!==""&&Number.isFinite(num);
  return '<div id="vahtaReview"><h3>Сверка с расчёткой · '+MONTHS[m]+' '+y+'</h3><p>Введи фактическую сумму «к получению» за расчётный месяц: всю зарплату на руки, включая уже выплаченный аванс и обе карты. Это не изменит прогноз, но покажет точность формулы.</p><label>Факт, ₽</label><input type="number" inputmode="decimal" step="0.01" placeholder="Например, 79663.84" data-vahta-actual="'+y+'-'+m+'" value="'+esc(val)+'">'+(has?'<div class="diff">Прогноз '+fmt(net,2)+' · факт '+fmt(num,2)+' · разница '+fmt(net-num,2)+'</div>':"")+'</div>';
}
function backup(){
  return '<section id="vahtaBackup"><div class="shead"><h2>Резервная копия</h2></div><p>График и оклады сохраняются в браузере телефона. Рекомендуется скачать файл-копию, чтобы не потерять их при очистке данных Chrome или смене устройства.</p><div class="actions"><button type="button" data-vahta-action="export">Скачать график</button><button type="button" data-vahta-action="import">Восстановить</button></div><input type="file" id="vahtaFile" accept=".json,application/json" style="display:none"></section>';
}
function mount(){
  let nav=document.getElementById("vahtaNav");
  if(!nav){
    nav=document.createElement("nav");nav.id="vahtaNav";nav.setAttribute("aria-label","Разделы приложения");
    nav.innerHTML=Object.keys(names).map(function(k){return '<button type="button" data-vahta-tab="'+k+'"><span class="ico">'+icons[k]+'</span><span>'+names[k]+'</span></button>';}).join("");
    document.body.appendChild(nav);
  }
  ["vahtaTop","vahtaHome","vahtaOverview","vahtaReview","vahtaBackup"].forEach(function(id){let p=document.getElementById(id);if(p)p.remove();});
  const top=document.createElement("div");top.id="vahtaTop";
  top.innerHTML='<strong>Вахта · '+names[tab]+'</strong><div class="yrline">'+[Number(S.cur)-1,Number(S.cur),Number(S.cur)+1].map(function(y){return '<button type="button" data-act="year" data-y="'+y+'" class="'+(y==S.cur?"on":"")+'">'+y+'</button>';}).join("")+'</div>';
  app.insertBefore(top,app.firstChild);
  if(tab==="home"){let div=document.createElement("div");div.id="vahtaHome";div.innerHTML=home();top.insertAdjacentElement("afterend",div);}
  if(tab==="schedule"){let d=document.createElement("div");d.innerHTML=overview();top.insertAdjacentElement("afterend",d.firstElementChild);}
  const children=Array.from(app.children);
  children.forEach(function(el){
    if(el.id==="vahtaTop"||el.id==="vahtaHome"||el.id==="vahtaOverview")return;
    let t="other",h=el.querySelector&&el.querySelector(":scope > .shead > h2"),title=h?h.textContent.trim():"";
    if(el.tagName==="HEADER")t="header";
    else if(title==="Оклад")t="oklad";
    else if(title==="Выплаты")t="pays";
    else if(title==="График"||title==="ГРАФИК")t="schedule";
    else if(title==="Произвольный период")t="period";
    else if(title.indexOf("Листок")===0)t="payslip";
    else if(title.indexOf("Весь ")===0)t="year";
    else if(title==="Отпускные")t="vacation";
    else if(el.classList.contains("pbtns")||el.classList.contains("panel"))t="settings";
    let show=tab==="schedule"?t==="schedule":tab==="money"?["pays","period","payslip","year","vacation"].includes(t):tab==="settings"?["oklad","settings"].includes(t):false;
    el.style.display=show?"":"none";
  });
  if(tab==="money"){
    const leaf=children.find(function(el){return el.tagName==="SECTION"&&el.querySelector(".shead h2")?.textContent.trim().indexOf("Листок")===0;});
    if(leaf){let d=document.createElement("div");d.innerHTML=reconcile();leaf.appendChild(d.firstElementChild);}
  }
  if(tab==="settings"){let d=document.createElement("div");d.innerHTML=backup();app.appendChild(d.firstElementChild);}
  nav.querySelectorAll("button").forEach(function(b){b.setAttribute("aria-current",b.dataset.vahtaTab===tab?"page":"false");});
}
const previousRender=render;
render=function(){previousRender();mount();};
document.addEventListener("click",function(e){
  let b=e.target.closest("[data-vahta-tab],[data-vahta-month],[data-vahta-schedulemonth],[data-vahta-action]");if(!b)return;
  if(b.dataset.vahtaTab){
    tab=b.dataset.vahtaTab;try{localStorage.setItem("vahta.ui.tab",tab);}catch(e){}
    mount();window.scrollTo(0,0);
  }else if(b.hasAttribute("data-vahta-schedulemonth")){
    const m=Number(b.dataset.vahtaSchedulemonth);S.start=m;S.sel=m;S.selY=S.cur;
    save();render();window.scrollTo(0,0);
  }else if(b.hasAttribute("data-vahta-month")){
    S.sel=Number(b.dataset.vahtaMonth);S.selY=S.cur;S.start=Math.max(0,Math.min(9,S.sel-1));
    tab="money";try{localStorage.setItem("vahta.ui.tab",tab);}catch(e){}
    save();render();window.scrollTo(0,0);
  }else if(b.dataset.vahtaAction==="export"){
    const blob=new Blob([JSON.stringify({type:"vahta-backup",savedAt:new Date().toISOString(),state:S},null,2)],{type:"application/json"});
    let url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="vahta-"+S.cur+".json";document.body.appendChild(a);a.click();a.remove();
    setTimeout(function(){URL.revokeObjectURL(url);},2000);
  }else if(b.dataset.vahtaAction==="import"){document.getElementById("vahtaFile")?.click();}
});
document.addEventListener("change",async function(e){
  const el=e.target;
  if(el.hasAttribute("data-vahta-actual")){
    const k="vahta.actual."+el.dataset.vahtaActual;try{if(el.value)localStorage.setItem(k,el.value);else localStorage.removeItem(k);}catch(e){}
    mount();
  }else if(el.id==="vahtaFile"&&el.files?.[0]){
    try{
      const d=JSON.parse(await el.files[0].text());
      if(d.type!=="vahta-backup"||d.state?.v!==5||!d.state?.years)throw new Error("Файл не является копией этого калькулятора.");
      if(!confirm("Заменить график и настройки данными из резервной копии?"))return;
      S=d.state;save();render();
    }catch(err){alert("Ошибка восстановления: "+String(err.message||err));}
  }
});
mount();
})();
