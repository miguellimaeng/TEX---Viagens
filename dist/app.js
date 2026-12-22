'use strict';
var cities={
 florianopolis:{city:'Florianópolis',country:'Brasil',flag:'🇧🇷',zone:'América do Sul',route:'Centro histórico',stops:['Mercado Público','Praça XV de Novembro','Catedral Metropolitana']},
 rio:{city:'Rio de Janeiro',country:'Brasil',flag:'🇧🇷',zone:'América do Sul',route:'Praça Mauá e arredores',stops:['Praça Mauá','Museu do Amanhã','Boulevard Olímpico']},
 salvador:{city:'Salvador',country:'Brasil',flag:'🇧🇷',zone:'América do Sul',route:'Centro histórico',stops:['Praça da Sé','Terreiro de Jesus','Largo do Pelourinho']},
 lisboa:{city:'Lisboa',country:'Portugal',flag:'🇵🇹',zone:'Europa',route:'Um passeio pela Baixa',stops:['Praça do Comércio','Rua Augusta','Praça do Rossio']}
};
var panel=document.getElementById('panel'),trips=[],key=typeof tripStorageKey==='function'?tripStorageKey():'tex-viagens.v1',current=null,view='home';
try{var records=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(records)) trips=records.filter(function(t){return t&&restorePlace(t)&&Array.isArray(t.stops)})}catch(e){}
function html(v){return String(v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function money(v){return 'R$ '+Number(v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}
var timeout;
function notify(msg){var n=document.getElementById('notice');n.textContent=msg;clearTimeout(timeout);timeout=setTimeout(function(){n.textContent=''},3500)}
function persist(){if(current)current.updatedAt=new Date().toISOString();try{localStorage.setItem(key,JSON.stringify(trips));if(typeof scheduleSync==='function')scheduleSync();return true}catch(e){notify('Armazenamento indisponível. Alterações apenas nesta sessão.');return false}}
function setView(v){var moved=v!==view;view=v;document.body.className=v==='editor'||v==='saved'?'editing'+(v==='editor'?' in-trip':''):v==='city'?'choosing':'';document.getElementById('saved').className=v==='saved'||v==='editor'?'active':'';document.getElementById('explore').className=v==='home'||v==='city'?'active':'';if(moved)window.scrollTo(0,0)}
function image(id,cls){if(worldPlaces.has(id))return '';return '<img class="'+cls+'" src="assets/'+id+'.jpg" alt="">'}
var FLAG_CDN='assets/flags/';
function isoOf(c){return c&&(c.iso||({'Brasil':'BR','Portugal':'PT'})[c.country])||'';}
function flagImg(iso,emoji){iso=String(iso||'').toLowerCase();if(!/^[a-z]{2}$/.test(iso))return '<span class="flag-emoji">'+html(emoji||'🌍')+'</span>';return '<img src="'+FLAG_CDN+iso+'.svg" alt="" loading="lazy" onerror="this.outerHTML=\'<span class=flag-emoji>'+html(emoji||'')+'</span>\'">';}
function onAccount(){return typeof accountUser!=='undefined'&&!!accountUser;}
function deleteTrip(t){
  if(!t||!window.confirm('Excluir a viagem “'+t.title+'”? '+(onAccount()?'Ela sai deste aparelho e dos outros aparelhos da sua conta.':'Ela sai deste aparelho e não pode ser recuperada sem um backup.')))return;
  var synced=!!t.cloudRevision||(typeof LOGIN_REQUIRED!=='undefined'&&LOGIN_REQUIRED);
  if(synced){var keep={id:t.id,city:t.city,title:t.title,stops:[],deleted:true,updatedAt:new Date().toISOString(),cloudRevision:t.cloudRevision,syncedAt:t.syncedAt};trips[trips.indexOf(t)]=keep;}
  else trips.splice(trips.indexOf(t),1);
  current=null;try{localStorage.setItem(key,JSON.stringify(trips));}catch(e){}
  if(typeof scheduleSync==='function')scheduleSync();
  if(typeof updateHero==='function')updateHero();saved();notify('Viagem excluída.');
}
function liveTrips(){return trips.filter(function(t){return !t.deleted;});}
function tripsTo(id){return liveTrips().filter(function(t){return t.city===id;}).length;}
function airportHint(id){var a=airports.find(function(x){return x[3]===id;})||(worldPlaces.has(id)&&nearestAirport(id));return a?a[0]:'';}
function card(id,title,subtitle,action){
  var c=cities[id]||{},isTrip=action.indexOf('edit:')===0,mine=isTrip?0:tripsTo(id);
  var badge=mine?'<em class="live"><i></i>'+mine+(mine>1?' viagens suas':' viagem sua')+'</em>':'';
  return '<button class="card" data-action="'+action+'"><span class="flagc">'+flagImg(isoOf(c),c.flag)+'</span><span class="cardtext"><strong>'+html(title)+badge+'</strong><small>'+html(subtitle)+'</small></span><span class="cta">'+(isTrip?'Abrir':'Planejar')+'<b aria-hidden="true">›</b></span></button>'}
function updateHero(){var n=document.getElementById('place-count');if(!n)return;n.textContent=worldData.places.length.toLocaleString('pt-BR');var t=document.getElementById('trip-count'),live=liveTrips().length;if(t)t.textContent=live?live+(live>1?' viagens ':' viagem ')+(onAccount()?'na sua conta':'neste aparelho'):worldData.airports.length.toLocaleString('pt-BR')+' aeroportos';}
var country='Brasil';
var query=document.getElementById('query');
var PAGE=12,shown=PAGE,searchRun=0,searchTimer=0,extraIds=[];
function baseCities(){return Object.keys(cities).filter(function(k){return !worldPlaces.has(k);});}
function placeSubtitle(id,withCountry){
  var c=cities[id],p=worldPlaces.get(id),ap=airportHint(id),region=p?placeRegion[p[0]]:'';
  return [region,withCountry||!region?c.country:'',ap?'Aeroporto '+ap:''].filter(Boolean).join(' · ');
}
// Resultados da base guardada no aparelho (funciona sem internet), do mais parecido para o menos parecido.
function localMatches(text){
  var tokens=searchTokens(text),found=[],base=baseCities(),taken={};
  if(!tokens.length)base=base.filter(function(k){return cities[k].country===country;});
  base.forEach(function(k,i){
    var c=cities[k],name=' '+searchTokens(c.city).join(' '),s=tokens.length?matchScore(name,name+' '+searchTokens(c.country).join(' '),tokens):0;
    taken[worldNorm(c.city+'|'+c.country)]=s>=0?1:k;
    if(s>=0)found.push([s,-10+i,i,k]);
  });
  worldData.places.forEach(function(p,i){
    var s=tokens.length?matchScore(worldNames[i],worldIndex[i],tokens):regionNames[p[2]]===country?0:-1;
    if(s>0&&worldOriginals[i])s=Math.min(s,matchScore(worldOriginals[i],worldIndex[i],tokens));
    if(s<0)return;
    var key=worldNorm(worldName(p)+'|'+regionNames[p[2]]),mine=taken[key];
    // Cidade com página própria (Lisboa) também é achada pelo nome estrangeiro (Lisbon), sem repetir.
    if(mine){if(mine!==1&&tokens.length){found.push([s,-1,i,mine]);taken[key]=1;}return;}
    found.push([s,p[0] in popularRank?popularRank[p[0]]:999,i,'g'+p[0]]);
  });
  // Em nomes iguais vale a cidade maior; nos parecidos, primeiro os destinos de férias.
  found.sort(function(a,b){return a[0]-b[0]||a[1]-b[1]||a[2]-b[2];});
  return found.map(function(f){return f[3];});
}
function drawResults(ids,searching){
  var box=document.getElementById('results');if(!box)return;
  ids.slice(0,shown).forEach(localCity);
  box.innerHTML=ids.slice(0,shown).map(function(k){return card(k,cities[k].city,placeSubtitle(k,searching),'city:'+k);}).join('')+
    (ids.length>shown?'<button type="button" class="ghost more-places">Ver mais destinos</button>':'');
  var more=box.querySelector('.more-places');if(more)more.onclick=function(){shown+=20;drawResults(ids,searching);};
}
function listings(){
  var text=query.value.trim(),run=++searchRun,status=document.getElementById('search-status');
  clearTimeout(searchTimer);shown=PAGE;status.textContent='';
  document.body.classList.toggle('searching',!!text);
  document.getElementById('home-title').textContent=text?'Resultados':'Para onde vamos?';
  document.getElementById('region').textContent=text?'Busca por “'+text+'”':country==='Brasil'?'Destinos populares no Brasil':'Destinos em '+country;
  var ids=localMatches(text);drawResults(ids,!!text);
  if(text.length<3){if(text&&!ids.length)status.textContent='Continue digitando o nome do destino.';return;}
  status.textContent=ids.length?'Procurando também praias e vilas…':'Procurando “'+text+'”…';
  searchTimer=setTimeout(function(){searchOnline(text,run,ids);},350);
}
async function searchOnline(text,run,ids){
  var status=document.getElementById('search-status'),found;
  function stale(){return run!==searchRun||!document.body.contains(status);}
  try{found=await onlinePlaces(text);}
  catch(e){
    if(stale())return;
    status.textContent=ids.length?'Sem conexão com a busca completa: mostrando os destinos guardados no app. ':'Não foi possível procurar “'+text+'” agora. Confira a internet. ';
    var again=document.createElement('button');again.type='button';again.className='link-btn';again.textContent='Tentar de novo';again.onclick=listings;status.appendChild(again);return;
  }
  if(stale())return;
  var names={};baseCities().forEach(function(k){names[worldNorm(cities[k].city+'|'+cities[k].country)]=1;});
  var fresh=found.filter(function(id){return ids.indexOf(id)<0&&!names[worldNorm(cities[id].city+'|'+cities[id].country)];});
  // Os que têm exatamente o nome digitado sobem; o restante entra depois do que já estava na tela.
  var wanted=searchTokens(text).join(' '),same=function(id){return searchTokens(localCity(id).city).join(' ')===wanted;};
  var top=ids.filter(same).concat(fresh.filter(same)),rest=ids.slice(0,PAGE).concat(fresh,ids.slice(PAGE)).filter(function(id){return top.indexOf(id)<0;});
  var all=top.concat(rest);drawResults(all,true);
  status.textContent=all.length?'':'Não encontramos “'+text+'”. Confira a escrita ou busque a cidade mais próxima.';
}
function home(keep){
  if(keep!==true)query.value='';
  setView('home');
  panel.innerHTML='<div class="home-head"><h1 id="home-title"></h1><button id="world-map-toggle" class="ghost">Ver no mapa</button></div><p class="region" id="region"></p><div id="world-map"></div><div id="results"></div><p class="note" id="search-status" role="status"></p>';
  document.getElementById('world-map-toggle').onclick=function(){openWorldMap(document.getElementById('world-map'));this.hidden=true;};
  listings();updateHero();
}
var selectedIso='BR';
function chooseIso(iso){selectedIso=iso;country=regionNames[iso]||country;home();if(typeof focusIso==='function')focusIso(iso)}
function chooseCountry(id){country=cities[id].country;selectedIso=isoOf(cities[id])||selectedIso;home();focusCountry(id)}
query.oninput=function(){if(view!=='home')home(true);else listings()};
function back(label,action){return '<button class="back" data-action="'+action+'">‹ &nbsp;'+label+'</button>'}
function destination(id){setView('city');var c=localCity(id);panel.innerHTML=back(query.value.trim()?'Resultados':'Explorar','results')+'<h1>'+html(c.city)+'</h1><p>'+c.flag+' '+html(placeSubtitle(id,true))+'</p>'+image(id,'hero')+'<form id="newtrip"><label>Nome da viagem<input required maxlength="100" name="title" value="Viagem a '+html(c.city)+'"></label><p class="note">Você pode começar sem datas e montar o roteiro depois.</p><button class="btn">Criar viagem</button></form><div id="destination-map"></div>';if(worldPlaces.has(id))openWorldMap(document.getElementById('destination-map'),routePlaces[id][0]);document.getElementById('newtrip').onsubmit=function(e){e.preventDefault();var name=this.elements.title.value.trim();if(!name)return;var trip={id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),city:id,geo:worldPlaces.get(id),title:name,stops:[],goal:0,funds:0,updatedAt:new Date().toISOString()};trips.push(trip);persist();updateHero();query.value='';editor(trip.id)}}
function saved(){query.value='';setView('saved');panel.innerHTML='<h1>Minhas viagens</h1><p class="sub">'+(typeof accountUser!=='undefined'&&accountUser?'Suas viagens ficam na sua conta e abrem em qualquer aparelho.':'Viagens salvas neste aparelho.')+'</p>'+(liveTrips().length?liveTrips().reverse().map(function(t){return card(t.city,t.title,cities[t.city].city+' · '+t.stops.length+' paradas','edit:'+t.id)}).join(''):'<p>Sua primeira viagem começa com um destino.</p>')+'<button data-action="home" class="btn">Explorar destinos</button><section id="cloud-list"><div class="cloud-results"></div></section><section id="backup"></section>';mountCloudList();mountBackup()}
// Abas da viagem: um assunto por vez. A aba aberta continua a mesma quando a tela é redesenhada.
var TRIP_TABS=[['roteiro','Roteiro'],['reservas','Reservas'],['gastos','Gastos'],['naviagem','Na viagem']],tripTab={trip:'',name:'roteiro'};
function showTab(name,focus){
  var before=tripTab.name;tripTab.name=name;
  TRIP_TABS.forEach(function(t){
    var tab=document.getElementById('tab-'+t[0]),pane=document.getElementById('pane-'+t[0]),on=t[0]===name;if(!tab)return;
    tab.setAttribute('aria-selected',String(on));tab.tabIndex=on?0:-1;pane.hidden=!on;if(on&&focus)tab.focus();
  });
  // Um mapa montado com a aba fechada fica sem tamanho: refaz ao abrir.
  if(name==='roteiro'&&before!==name&&current)mountApproval(current);
}
function openInTrip(name,selector,block){showTab(name);var el=document.querySelector(selector);if(el)el.scrollIntoView({block:block||'start'});return el;}
function bindTabs(){
  var bar=panel.querySelector('.trip-tabs');
  bar.onclick=function(e){var name=e.target.getAttribute('data-tab');if(!name)return;showTab(name);if(bar.getBoundingClientRect().top<=0)bar.parentNode.scrollIntoView({block:'start'});};
  bar.onkeydown=function(e){
    var i=TRIP_TABS.findIndex(function(t){return t[0]===tripTab.name;}),n=TRIP_TABS.length;
    var to={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1}[e.key];if(to===undefined)return;
    e.preventDefault();showTab(TRIP_TABS[to][0],true);
  };
}
function editor(id){
  current=trips.filter(function(t){return t.id===id&&!t.deleted})[0];if(!current)return saved();
  setView('editor');var c=cities[current.city];
  if(tripTab.trip!==id)tripTab={trip:id,name:'roteiro'};
  var panes={
    roteiro:'<h2>Meu roteiro</h2>'+(!current.stops.length?'<p class="note">Escreva os lugares que quer visitar, na ordem do passeio.</p>':'')+'<div id="stops"></div><form id="add" class="row"><input name="place" aria-label="Nome da parada" placeholder="Ex.: Mercado Público" required maxlength="120"><button class="btn">Adicionar</button></form>'+(!current.stops.length&&c.stops.length>1?'<button data-action="suggest">Usar roteiro sugerido: '+html(c.route)+'</button>':'')+'<div id="destination-tools"></div><div id="days"></div><section id="legs"></section><section id="approve"></section>',
    reservas:'<div id="planning"></div>',
    gastos:'<section id="expenses"></section><h2>Meta da viagem</h2><form id="budget"><div class="finance"><label>Meta (R$)<input name="goal" type="number" min="0" step=".01" required value="'+Number(current.goal||0)+'"></label><label>Já guardado (R$)<input name="funds" type="number" min="0" step=".01" required value="'+Number(current.funds||0)+'"></label></div><div class="row"><button>Salvar valores</button><span id="balance"></span></div></form>',
    naviagem:'<section id="travel-mode"></section><h2>Ajuda no destino</h2><section id="companion"></section><section id="phrases"></section><section id="documents"></section><div id="diary"></div><section id="offline-status"></section>'
  };
  panel.innerHTML=back('Minhas viagens','saved')+'<h1>'+html(current.title)+'</h1><p class="region">'+c.flag+' '+html(placeSubtitle(current.city,true))+'</p><div id="trip-dates"></div>'+
    '<div class="trip-body"><div class="trip-tabs" role="tablist" aria-label="Partes da viagem">'+TRIP_TABS.map(function(t){return '<button type="button" role="tab" id="tab-'+t[0]+'" data-tab="'+t[0]+'" aria-controls="pane-'+t[0]+'">'+t[1]+'</button>';}).join('')+'</div>'+
    TRIP_TABS.map(function(t){return '<div class="pane" role="tabpanel" id="pane-'+t[0]+'" aria-labelledby="tab-'+t[0]+'">'+panes[t[0]]+'</div>';}).join('')+'</div>'+
    '<div class="danger-zone"><div id="cloud-save"></div><button type="button" class="delete-trip" data-action="deltrip">Excluir viagem</button></div>';
  bindTabs();showTab(tripTab.name);
  ensureStopIds(current);mountTravelMode(current);showStops();mountDiary(current);mountPlanning(current);mountCloudSave(current);mountExpenses(current);mountPhrases(current);mountCompanion(current);mountDestinationTools(current);mountDayPlan(current);mountApproval(current);mountOfflineStatus(current);balance();document.getElementById('add').onsubmit=function(e){e.preventDefault();var val=this.elements.place.value.trim();if(!val)return;current.stops.push(val);persist();editor(id);document.getElementById('add').elements.place.focus()};document.getElementById('budget').onsubmit=function(e){e.preventDefault();current.goal=Number(this.elements.goal.value);current.funds=Number(this.elements.funds.value);if(persist())notify('Meta atualizada');balance();showExpenseBalance(current)}}
function balance(){document.getElementById('balance').textContent=current.goal?'Faltam '+money(Math.max(0,current.goal-current.funds)):''}
function showStops(){document.getElementById('stops').innerHTML=current.stops.map(function(s,i){return '<div class="line"><span>'+Number(i+1)+'. '+html(s)+'</span>'+[['up','↑','Subir'],['down','↓','Descer'],['remove','×','Remover']].map(function(a){var disabled=a[0]==='up'&&i===0||a[0]==='down'&&i===current.stops.length-1;return '<button aria-label="'+a[2]+' '+html(s)+'" data-action="'+a[0]+':'+i+'" '+(disabled?'disabled':'')+'>'+a[1]+'</button>'}).join('')+'</div>'}).join('')}
panel.onclick=function(e){var el=e.target;while(el&&el!==panel&&!el.getAttribute('data-action'))el=el.parentNode;if(!el||el===panel)return;var cmd=el.getAttribute('data-action').split(':'),a=cmd[0],v=cmd[1];if(a==='city'){destination(v);focusCountry(v)}else if(a==='home')home();else if(a==='results')home(true);else if(a==='edit')editor(v);else if(a==='saved')saved();else if(a==='deltrip')deleteTrip(current);else if(a==='suggest'){current.stops=cities[current.city].stops.slice();persist();editor(current.id)}else if(current){var i=Number(v);if(a==='remove'){current.stops.splice(i,1);current.stopIds.splice(i,1);}else{var j=i+(a==='up'?-1:1);if(j<0||j>=current.stops.length)return;var uid=current.stopIds[i];current.stopIds[i]=current.stopIds[j];current.stopIds[j]=uid;var t=current.stops[i];current.stops[i]=current.stops[j];current.stops[j]=t}persist();editor(current.id)}};
document.getElementById('explore').onclick=function(){home()};document.getElementById('saved').onclick=saved;document.querySelector('.brand').onclick=function(e){e.preventDefault();home()};home();if(typeof afterAppStart==='function')afterAppStart();
