'use strict';
// "Aprovar roteiro": localiza as paradas, calcula os percursos de cada dia,
// mostra o mapa geral e prepara links para Google Maps e Apple Mapas.
var DAY_COLORS=['#1f8a4c','#2563eb','#d97706','#9333ea','#dc2626','#0891b2','#65a30d','#db2777'];
function approvalSignature(trip){
  return JSON.stringify(trip.stops.map(function(name,i){
    var id=trip.stopIds[i],d=(trip.days||{})[id]||{};
    return [name,Number(d.day)||1,i<trip.stops.length-1?savedMode(trip,i):'',stopPoint(trip,name)];
  }));
}
function dayGroups(trip){
  var groups={};
  trip.stops.forEach(function(name,i){var d=Number(((trip.days||{})[trip.stopIds[i]]||{}).day)||1;(groups[d]=groups[d]||[]).push(i);});
  return Object.keys(groups).map(Number).sort(function(a,b){return a-b;}).map(function(d){return {day:d,stops:groups[d]};});
}
function wait(ms){return new Promise(function(r){setTimeout(r,ms);});}
function placeBox(trip){
  var p=worldPlaces.get(trip.city),c=p?[p[3],p[4]]:(routePlaces[trip.city]||[])[0];
  return c?[c[1]-0.35,c[0]+0.3,c[1]+0.35,c[0]-0.3]:null; // oeste, norte, leste, sul
}
function placeCenter(trip){var b=placeBox(trip);return b?[(b[1]+b[3])/2,(b[0]+b[2])/2]:null;}
function nearTrip(trip,list){
  var c=placeCenter(trip);
  return list.filter(function(x){return Number.isFinite(x.point[0])&&Number.isFinite(x.point[1])&&(!c||distanceKm(c[0],c[1],x.point[0],x.point[1])<=40);});
}
async function geoNominatim(trip,name){
  var box=placeBox(trip),u=new URL('https://nominatim.openstreetmap.org/search');
  u.searchParams.set('q',name);u.searchParams.set('format','jsonv2');u.searchParams.set('limit','4');u.searchParams.set('accept-language','pt-BR');
  if(box){u.searchParams.set('viewbox',box.join(','));u.searchParams.set('bounded','1');}
  var r=await fetch(u.href,{headers:{Accept:'application/json'}});if(!r.ok)throw Error('geocode');
  return (await r.json()).map(function(x){return {name:x.display_name,point:[Number(x.lat),Number(x.lon)],source:'OpenStreetMap'};});
}
async function geoPhoton(trip,name){
  var box=placeBox(trip),u=new URL('https://photon.komoot.io/api/');
  u.searchParams.set('q',name);u.searchParams.set('limit','4');
  if(box)u.searchParams.set('bbox',[box[0],box[3],box[2],box[1]].join(','));
  var r=await fetch(u.href);if(!r.ok)throw Error('photon');
  return ((await r.json()).features||[]).map(function(f){var p=f.properties||{},c=(f.geometry||{}).coordinates||[];
    return {name:[p.name,p.street,p.city,p.country].filter(Boolean).join(', '),point:[Number(c[1]),Number(c[0])],source:'OpenStreetMap'};});
}
async function geoWikipedia(trip,name){
  var city=cities[trip.city]||{},langs=typeof wikiLanguages==='function'?wikiLanguages(city):['pt','en'],out=[];
  for(var i=0;i<langs.length&&out.length<4;i++){
    var u=new URL('https://'+langs[i]+'.wikipedia.org/w/api.php');
    [['action','query'],['format','json'],['origin','*'],['generator','search'],['gsrsearch',name+' '+(city.city||'')],['gsrlimit','6'],['prop','coordinates'],['colimit','max']].forEach(function(q){u.searchParams.set(q[0],q[1]);});
    try{var r=await fetch(u.href);if(!r.ok)continue;var pages=((await r.json()).query||{}).pages||{};}catch(e){continue;}
    Object.keys(pages).map(function(k){return pages[k];}).sort(function(a,b){return (a.index||0)-(b.index||0);}).forEach(function(pg){
      var c=(pg.coordinates||[])[0];if(c)out.push({name:pg.title+' · Wikipédia',point:[Number(c.lat),Number(c.lon)],source:'Wikipédia'});
    });
    out=nearTrip(trip,out);
  }
  return out;
}
async function geocodeStop(trip,name){
  var tries=[geoNominatim,geoPhoton,geoWikipedia];
  for(var i=0;i<tries.length;i++){
    try{var hits=nearTrip(trip,await tries[i](trip,name));if(hits.length)return hits;}catch(e){}
  }
  return [];
}
async function routeLeg(trip,i){
  var mode=savedMode(trip,i),a=stopPoint(trip,trip.stops[i]),b=stopPoint(trip,trip.stops[i+1]);
  if(!a||!b)return {mode:mode,missing:true};
  if(routeModes[mode].transit)return {mode:mode,transit:true,meters:0,seconds:0,coords:[[a[1],a[0]],[b[1],b[0]]]};
  var have=storedPath(trip,i,mode);
  if(have)return {mode:mode,meters:have.meters,seconds:have.seconds,coords:have.coords};
  var r=await fetch(roadRouteUrl(mode,[a,b]));if(!r.ok)throw Error('rota');
  var data=await r.json(),route=data.routes&&data.routes[0];
  if(data.code!=='Ok'||!route||!route.geometry)throw Error('rota');
  savePath(trip,legKey(trip.stops,i)+':'+mode,[a,b],route);
  return {mode:mode,meters:route.distance,seconds:route.duration,coords:route.geometry.coordinates};
}
function km(m){return m<1000?Math.round(m)+' m':(m/1000).toFixed(1).replace('.',',')+' km';}
function hours(s){var m=Math.max(1,Math.round(s/60));return m<60?m+' min':Math.floor(m/60)+'h'+(m%60?String(m%60).padStart(2,'0'):'');}
function mapsLinks(points,mode){
  var ll=points.map(function(p){return p[0].toFixed(6)+','+p[1].toFixed(6);});
  var g='https://www.google.com/maps/dir/?api=1&origin='+ll[0]+'&destination='+ll[ll.length-1]+(ll.length>2?'&waypoints='+encodeURIComponent(ll.slice(1,-1).join('|')):'')+'&travelmode='+({foot:'walking',bike:'bicycling',bus:'transit',rail:'transit'}[mode]||'driving');
  var a='https://maps.apple.com/?saddr='+ll[0]+'&daddr='+ll.slice(1).join('+to:')+'&dirflg='+({foot:'w',bus:'r',rail:'r'}[mode]||'d');
  return {google:g,apple:a};
}
function mountApproval(trip){
  var box=document.getElementById('approve');if(!box)return;
  if(trip.stops.length<2){box.innerHTML='';return;}
  var approved=trip.approved&&trip.approved.signature===approvalSignature(trip);
  box.innerHTML='<h2>Mapa da viagem</h2>'+
    (trip.approved&&!approved?'<p class="approve-warn">O roteiro mudou depois da aprovação. Aprove de novo para atualizar mapa, percursos e links.</p>':'')+
    (approved?'<p class="note">Roteiro aprovado em '+html(new Date(trip.approved.at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}))+'.</p>':'<p class="note">Ao aprovar, o app localiza as paradas, calcula os percursos de cada dia e monta o mapa geral com links para navegar.</p>')+
    '<button type="button" class="btn approve-btn">'+(approved?'Recalcular roteiro':trip.approved?'Aprovar de novo':'Aprovar roteiro')+'</button><p class="approve-status" role="status"></p><div class="trip-map"></div><div class="approve-days"></div>';
  box.querySelector('.approve-btn').onclick=function(){approveTrip(trip,box);};
  if(approved)drawApproval(trip,box,trip.approved.legs||[]);
}
async function approveTrip(trip,box){
  var status=box.querySelector('.approve-status'),btn=box.querySelector('.approve-btn');btn.disabled=true;
  var found=[],missing=[];
  try{
    // 1. Paradas sem localização: procura no mapa perto do destino (1 consulta por segundo, regra do OpenStreetMap).
    var todo=trip.stops.filter(function(n,i,a){return !stopPoint(trip,n)&&a.indexOf(n)===i;});
    for(var k=0;k<todo.length;k++){
      status.textContent='Localizando “'+todo[k]+'” ('+(k+1)+' de '+todo.length+')…';
      try{var hits=await geocodeStop(trip,todo[k]);}catch(e){hits=[];}
      if(hits.length){trip.stopLocations=trip.stopLocations||{};trip.stopLocations['place:'+todo[k]]=hits[0].point;found.push({stop:todo[k],hits:hits});}else missing.push(todo[k]);
      if(k<todo.length-1)await wait(1100);
    }
    // 2. Percursos de cada trecho dentro do mesmo dia.
    var groups=dayGroups(trip),legs=[];
    for(var g=0;g<groups.length;g++){
      var idx=groups[g].stops;
      for(var j=0;j<idx.length-1;j++){
        if(idx[j+1]!==idx[j]+1)continue; // trechos só entre paradas seguidas do roteiro
        status.textContent='Calculando percursos do dia '+groups[g].day+'…';
        try{var leg=await routeLeg(trip,idx[j]);}catch(e){leg={mode:savedMode(trip,idx[j]),failed:true};}
        leg.index=idx[j];leg.day=groups[g].day;legs.push(leg);
        await wait(250);
      }
    }
    trip.approved={at:new Date().toISOString(),signature:approvalSignature(trip),legs:legs.map(function(l){return {index:l.index,day:l.day,mode:l.mode,meters:l.meters||0,seconds:l.seconds||0,transit:!!l.transit,missing:!!l.missing,failed:!!l.failed};})};
    persist();
    status.textContent='';
    mountApproval(trip);
    var newBox=document.getElementById('approve'),msg=newBox.querySelector('.approve-status');
    msg.innerHTML=(found.length?'Localizadas automaticamente: '+found.map(function(f){return '<button type="button" class="link-btn" data-stop="'+html(f.stop)+'">'+html(f.stop)+'</button>';}).join(', ')+'. Toque para conferir. ':'')+
      (missing.length?'<b>Não encontradas:</b> '+html(missing.join(', '))+'. Abra o trecho em “Percursos do roteiro” e use “Ajustar pontos no mapa”.':'');
    Array.prototype.forEach.call(msg.querySelectorAll('[data-stop]'),function(b){b.onclick=function(){chooseLocation(trip,found.find(function(f){return f.stop===b.getAttribute('data-stop');}),msg);};});
    if(typeof mountOfflineStatus==='function')mountOfflineStatus(trip);
  }catch(e){status.textContent='Não foi possível aprovar agora. Verifique a internet e tente de novo.';}
  finally{btn.disabled=false;}
}
function chooseLocation(trip,f,holder){
  var list=document.createElement('div');list.className='choose-place';
  list.innerHTML='<p><b>“'+html(f.stop)+'”</b>: é este aqui?</p>'+f.hits.map(function(h,i){return '<button type="button" data-i="'+i+'">'+html(h.name)+'</button>';}).join('');
  holder.appendChild(list);
  list.onclick=function(e){var i=e.target.getAttribute('data-i');if(i===null)return;trip.stopLocations['place:'+f.stop]=f.hits[Number(i)].point;delete trip.approved;persist();editor(trip.id);notify('Local atualizado. Aprove o roteiro de novo.');document.getElementById('approve').scrollIntoView({block:'start'});};
}
function drawApproval(trip,box,legs){
  var mapEl=box.querySelector('.trip-map'),list=box.querySelector('.approve-days');
  mapEl.style.height='380px';
  var map=L.map(mapEl,{scrollWheelZoom:false});
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
  var bounds=[],markers={},groups=dayGroups(trip);
  groups.forEach(function(g,gi){
    var color=DAY_COLORS[gi%DAY_COLORS.length];
    g.stops.forEach(function(i){
      var p=stopPoint(trip,trip.stops[i]);if(!p)return;bounds.push(p);
      markers[i]=L.marker(p,{icon:L.divIcon({className:'stop-pin',html:'<span style="background:'+color+'">'+(i+1)+'</span>',iconSize:[28,28],iconAnchor:[14,14]})}).addTo(map).bindTooltip((i+1)+'. '+trip.stops[i]);
    });
  });
  legs.forEach(function(l){
    var gi=groups.findIndex(function(g){return g.day===l.day;}),color=DAY_COLORS[gi%DAY_COLORS.length];
    var path=storedPath(trip,l.index,l.mode),a=stopPoint(trip,trip.stops[l.index]),b=stopPoint(trip,trip.stops[l.index+1]);
    if(path)L.polyline(path.coords.map(function(c){return [c[1],c[0]];}),{color:color,weight:5,opacity:.85}).addTo(map);
    else if(a&&b)L.polyline([a,b],{color:color,weight:3,dashArray:'6 8',opacity:.8}).addTo(map);
  });
  if(bounds.length)map.fitBounds(bounds,{padding:[30,30],maxZoom:16});else map.setView([0,0],2);
  list.innerHTML=groups.map(function(g,gi){
    var color=DAY_COLORS[gi%DAY_COLORS.length],dayLegs=legs.filter(function(l){return l.day===g.day;});
    var meters=dayLegs.reduce(function(t,l){return t+(l.meters||0);},0),secs=dayLegs.reduce(function(t,l){return t+(l.seconds||0);},0);
    var walk=dayLegs.filter(function(l){return l.mode==='foot';}).reduce(function(t,l){return t+(l.meters||0);},0);
    var points=g.stops.map(function(i){return stopPoint(trip,trip.stops[i]);}).filter(Boolean);
    var modes=dayLegs.map(function(l){return l.mode;}),main=modes.sort(function(a,b){return modes.filter(function(m){return m===b;}).length-modes.filter(function(m){return m===a;}).length;})[0]||'foot';
    var links=points.length>1?mapsLinks(points,main):null;
    var warn=walk>12000?'Dia puxado: '+km(walk)+' a pé. Considere dividir ou usar transporte.':secs>5*3600?'Dia puxado: mais de 5 horas de deslocamento.':'';
    var pending=dayLegs.filter(function(l){return l.transit;}).length,bad=dayLegs.filter(function(l){return l.missing||l.failed;}).length;
    return '<section class="day-card"><h3><i style="background:'+color+'"></i>Dia '+g.day+'</h3>'+
      '<p class="note">'+g.stops.length+(g.stops.length>1?' paradas':' parada')+(meters?' · '+km(meters)+' · cerca de '+hours(secs)+' de deslocamento':'')+(pending?' · '+pending+' trecho(s) de transporte público: veja as linhas em “Percursos do roteiro”':'')+(bad?' · '+bad+' trecho(s) sem percurso':'')+'</p>'+
      (warn?'<p class="approve-warn">'+html(warn)+'</p>':'')+
      '<ol class="day-stops">'+g.stops.map(function(i){return '<li value="'+(i+1)+'"><button type="button" class="link-btn" data-focus="'+i+'">'+html(trip.stops[i])+'</button></li>';}).join('')+'</ol>'+
      (links?'<div class="row"><a class="nav-link" href="'+html(links.google)+'" target="_blank" rel="noopener">Abrir no Google Maps</a><a class="nav-link" href="'+html(links.apple)+'" target="_blank" rel="noopener">Abrir no Apple Mapas</a></div>':'')+'</section>';
  }).join('');
  list.onclick=function(e){var i=e.target.getAttribute('data-focus');if(i===null||!markers[i])return;map.setView(markers[i].getLatLng(),16);markers[i].openTooltip();mapEl.scrollIntoView({block:'center'});};
}
