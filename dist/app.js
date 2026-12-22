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
function norm(s){return s.toLowerCase().replace(/[óôõ]/g,'o').replace(/[áâã]/g,'a').replace(/í/g,'i')}
function money(v){return 'R$ '+Number(v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}
var timeout;
function notify(msg){var n=document.getElementById('notice');n.textContent=msg;clearTimeout(timeout);timeout=setTimeout(function(){n.textContent=''},3500)}
function persist(){if(current)current.updatedAt=new Date().toISOString();try{localStorage.setItem(key,JSON.stringify(trips));if(typeof scheduleSync==='function')scheduleSync();return true}catch(e){notify('Armazenamento indisponível. Alterações apenas nesta sessão.');return false}}
function setView(v){view=v;document.body.className=v==='editor'||v==='saved'?'editing':'';document.getElementById('saved').className=v==='saved'||v==='editor'?'active':'';document.getElementById('explore').className=v==='home'||v==='city'?'active':''}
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
function listings(){
 var term=norm(query.value.trim());
 var ids=Object.keys(cities).filter(function(k){return !worldPlaces.has(k);}).filter(function(k){var c=cities[k];return term?norm(c.city+' '+c.country).indexOf(term)>=0:c.country===country});
 var matches=[];
 var normalized=worldNorm(query.value);
 for(var i=0;i<worldIndex.length;i++){
   var p=worldData.places[i];
   if(normalized?worldIndex[i].includes(normalized):regionNames[p[2]]===country){
     if(!ids.some(function(id){return worldNorm(cities[id].city)===worldNorm(worldName(p))&&cities[id].country===regionNames[p[2]];}))matches.push(p);
     if(matches.length===30)break;
   }
 }
 matches.forEach(function(p){var id='g'+p[0];localCity(id);ids.push(id);});
 document.getElementById('region').textContent=term?'Resultados para “'+query.value.trim()+'”':'Destinos em '+country;
 document.getElementById('results').innerHTML=ids.map(function(k){var c=cities[k];var ap=airportHint(k);return card(k,c.city,[term?c.country:'',ap?'Aeroporto '+ap:''].filter(Boolean).join(' · '),'city:'+k)}).join('')||'<p>Nenhum destino encontrado.</p>';
 if(term.length>=2){var box=document.getElementById('results'),button=document.createElement('button');button.textContent='Buscar mais localidades no mundo';button.onclick=function(){morePlaces(query.value.trim(),box,button);};box.appendChild(button);}

}
function home(){setView('home');panel.innerHTML='<h1>Escolha um destino</h1><p class="region" id="region"></p><button id="world-map-toggle" class="ghost">Explorar mapa mundial</button><div id="world-map"></div><p class="sub">Busque uma cidade ou país, ou escolha um ponto no mapa.</p><div id="results"></div>';document.getElementById('world-map-toggle').onclick=function(){openWorldMap(document.getElementById('world-map'));this.hidden=true;};listings();updateHero()}
var selectedIso='BR';
function chooseIso(iso){selectedIso=iso;country=regionNames[iso]||country;query.value='';home();if(typeof focusIso==='function')focusIso(iso)}
function chooseCountry(id){country=cities[id].country;selectedIso=isoOf(cities[id])||selectedIso;query.value='';home();focusCountry(id)}
query.oninput=function(){if(view!=='home')home();else listings()};
function back(label,action){return '<button class="back" data-action="'+action+'">‹ &nbsp;'+label+'</button>'}
function destination(id){setView('city');var c=localCity(id);panel.innerHTML=back('Explorar','home')+'<h1>'+html(c.city)+'</h1><p>'+c.flag+' '+c.country+' · '+html(c.zone)+'</p>'+image(id,'hero')+'<div id="destination-map"></div>'+'<h2>Criar viagem</h2><form id="newtrip"><label>Nome do projeto<input required maxlength="100" name="title" value="Viagem a '+html(c.city)+'"></label><p class="note">Você pode começar sem datas e montar o roteiro depois.</p><button class="btn">Criar e abrir projeto</button></form>';if(worldPlaces.has(id))openWorldMap(document.getElementById('destination-map'),routePlaces[id][0]);document.getElementById('newtrip').onsubmit=function(e){e.preventDefault();var name=this.elements.title.value.trim();if(!name)return;var trip={id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),city:id,geo:worldPlaces.get(id),title:name,stops:[],goal:0,funds:0,updatedAt:new Date().toISOString()};trips.push(trip);persist();updateHero();editor(trip.id)}}
function saved(){setView('saved');panel.innerHTML='<h1>Minhas viagens</h1><p class="sub">'+(typeof accountUser!=='undefined'&&accountUser?'Suas viagens ficam na sua conta e abrem em qualquer aparelho.':'Projetos salvos neste navegador.')+'</p>'+(liveTrips().length?liveTrips().reverse().map(function(t){return card(t.city,t.title,cities[t.city].city+' · '+t.stops.length+' paradas','edit:'+t.id)}).join(''):'<p>Seu primeiro projeto começa com um destino.</p>')+'<button data-action="home" class="btn">Explorar destinos</button><section id="cloud-list"><div class="cloud-results"></div></section><section id="backup"></section>';mountCloudList();mountBackup()}
function editor(id){current=trips.filter(function(t){return t.id===id&&!t.deleted})[0];if(!current)return saved();setView('editor');var c=cities[current.city];panel.innerHTML=back('Minhas viagens','saved')+'<h1>'+html(current.title)+'</h1><p>'+c.flag+' '+html(c.city)+' · '+html(c.country)+'</p><div id="destination-tools"></div><section id="travel-mode"></section><h2>Meu roteiro</h2>'+(!current.stops.length?'<p class="note">Comece com uma sugestão ou adicione sua primeira parada.</p><button data-action="suggest">'+html(c.route)+' · Usar sugestão</button>':'')+'<div id="stops"></div><form id="add" class="row"><input name="place" aria-label="Nome da parada" placeholder="Nome da parada" required maxlength="120"><button>Adicionar</button></form><div id="days"></div><section id="approve"></section><section id="companion"></section><section id="phrases"></section><div id="diary"></div><div id="planning"></div><section id="expenses"></section><h2>Meta da viagem</h2><form id="budget"><div class="finance"><label>Meta (R$)<input name="goal" type="number" min="0" step=".01" required value="'+Number(current.goal||0)+'"></label><label>Já guardado (R$)<input name="funds" type="number" min="0" step=".01" required value="'+Number(current.funds||0)+'"></label></div><div class="row"><button>Salvar valores</button><span id="balance"></span></div></form><section id="offline-status"></section><div id="cloud-save"></div><div class="danger-zone"><button type="button" class="delete-trip" data-action="deltrip">Excluir viagem</button></div>';ensureStopIds(current);mountTravelMode(current);showStops();mountDiary(current);mountPlanning(current);mountCloudSave(current);mountExpenses(current);mountPhrases(current);mountCompanion(current);mountDestinationTools(current);mountDayPlan(current);mountApproval(current);mountOfflineStatus(current);balance();document.getElementById('add').onsubmit=function(e){e.preventDefault();var val=this.elements.place.value.trim();if(!val)return;current.stops.push(val);persist();editor(id);document.getElementById('add').elements.place.focus()};document.getElementById('budget').onsubmit=function(e){e.preventDefault();current.goal=Number(this.elements.goal.value);current.funds=Number(this.elements.funds.value);if(persist())notify('Meta atualizada');balance();showExpenseBalance(current)}}
function balance(){document.getElementById('balance').textContent=current.goal?'Faltam '+money(Math.max(0,current.goal-current.funds)):''}
function showStops(){document.getElementById('stops').innerHTML=current.stops.map(function(s,i){return '<div class="line"><span>'+Number(i+1)+'. '+html(s)+'</span>'+[['up','↑','Subir'],['down','↓','Descer'],['remove','×','Remover']].map(function(a){var disabled=a[0]==='up'&&i===0||a[0]==='down'&&i===current.stops.length-1;return '<button aria-label="'+a[2]+' '+html(s)+'" data-action="'+a[0]+':'+i+'" '+(disabled?'disabled':'')+'>'+a[1]+'</button>'}).join('')+'</div>'}).join('')}
panel.onclick=function(e){var el=e.target;while(el&&el!==panel&&!el.getAttribute('data-action'))el=el.parentNode;if(!el||el===panel)return;var cmd=el.getAttribute('data-action').split(':'),a=cmd[0],v=cmd[1];if(a==='city'){destination(v);focusCountry(v)}else if(a==='home'){query.value='';home()}else if(a==='edit')editor(v);else if(a==='saved')saved();else if(a==='deltrip')deleteTrip(current);else if(a==='suggest'){current.stops=cities[current.city].stops.slice();persist();editor(current.id)}else if(current){var i=Number(v);if(a==='remove'){current.stops.splice(i,1);current.stopIds.splice(i,1);}else{var j=i+(a==='up'?-1:1);if(j<0||j>=current.stops.length)return;var uid=current.stopIds[i];current.stopIds[i]=current.stopIds[j];current.stopIds[j]=uid;var t=current.stops[i];current.stops[i]=current.stops[j];current.stops[j]=t}persist();editor(current.id)}};
document.getElementById('explore').onclick=function(){query.value='';home()};document.getElementById('saved').onclick=saved;document.querySelector('.brand').onclick=function(e){e.preventDefault();home()};home();if(typeof afterAppStart==='function')afterAppStart();
