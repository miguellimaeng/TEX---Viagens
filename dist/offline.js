'use strict';
function stopPoint(trip,name){
  var manual=(trip.stopLocations||{})['place:'+name];
  var index=cities[trip.city].stops.indexOf(name);
  return manual || (index>=0?routePlaces[trip.city][index]:null);
}
function storedPath(trip,index,mode){
  var key=legKey(trip.stops,index)+':'+mode;
  var path=(trip.offlinePaths||{})[key];
  var points=trip.stops.slice(index,index+2).map(function(name){return stopPoint(trip,name);});
  return path && JSON.stringify(points)===path.endpoints ? path : null;
}
function savePath(trip,key,points,route){
  var coords=route.geometry.coordinates;
  var stride=Math.max(1,Math.ceil(coords.length/500));
  var path={endpoints:JSON.stringify(points),meters:route.distance,seconds:route.duration,
    coords:coords.filter(function(_,i){return i%stride===0 || i===coords.length-1;})};
  if(!trip.offlinePaths)trip.offlinePaths={};
  var old=trip.offlinePaths[key];trip.offlinePaths[key]=path;
  if(!persist()){if(old)trip.offlinePaths[key]=old;else delete trip.offlinePaths[key];}
}
function pathImage(coords){
  var aspect=Math.cos(coords[0][1]*Math.PI/180);
  var points=coords.map(function(p){return [p[0]*aspect,-p[1]];});
  var xs=points.map(function(p){return p[0];}),ys=points.map(function(p){return p[1];});
  var left=Math.min.apply(null,xs),top=Math.min.apply(null,ys);
  var scale=Math.min(300/Math.max(0.000001,Math.max.apply(null,xs)-left),130/Math.max(0.000001,Math.max.apply(null,ys)-top));
  var line=points.map(function(p){return [Math.round(20+(p[0]-left)*scale),Math.round(20+(p[1]-top)*scale)];});
  function pin(p,letter){return '<circle cx="'+p[0]+'" cy="'+p[1]+'" r="10" fill="#174e45"/><text x="'+p[0]+'" y="'+(p[1]+4)+'" text-anchor="middle" fill="white" font-size="11">'+letter+'</text>';}
  return '<svg viewBox="0 0 340 170" role="img" aria-label="Traçado esquemático da partida A até a chegada B"><polyline fill="none" stroke="#118777" stroke-width="4" points="'+line.join(' ')+'"/>'+pin(line[0],'A')+pin(line[line.length-1],'B')+'</svg>';
}
function offlineGuide(trip,now){
  function position(p){return p?' · '+Number(p[0]).toFixed(5)+', '+Number(p[1]).toFixed(5):'';}
  var stops=trip.stops.map(function(name,i){
    var info=(trip.days||{})[(trip.stopIds||[])[i]]||{};
    var part='<article><small>Dia '+(Number(info.day)||1)+' '+html(info.time||'')+'</small><h2>'+String(i+1)+'. '+html(name)+'</h2><small>'+html(position(stopPoint(trip,name)).replace(/^ · /,''))+'</small>';
    if(i<trip.stops.length-1){
      var mode=savedMode(trip,i),key=legKey(trip.stops,i)+':'+mode;
      part+='<p>'+html(routeModes[mode].label)+' até '+html(trip.stops[i+1])+'</p>';
      if(routeModes[mode].transit){
        var pins=(trip.transitPoints||{})[key]||[];
        var saved=(trip.transitPlans||{})[key];
        if(saved)part+='<p><b>'+html(saved.summary)+' · cerca de '+saved.minutes+' min</b></p><ol>'+saved.steps.map(function(t){return '<li>'+html(t)+'</li>';}).join('')+'</ol>';
        else ['Embarque','Desembarque'].forEach(function(label,j){var pin=pins[j];part+='<p>'+label+' · '+(pin?html(pin.name)+html(position(pin.point)):'Ponto pendente')+'</p>';});
      }else{
        var path=storedPath(trip,i,mode);
        part+=path?pathImage(path.coords)+'<p>Traçado esquemático · '+Math.round(path.meters)+' m · '+Math.max(1,Math.round(path.seconds/60))+' min</p>':'<p>Traçado ainda não salvo. Consulte este trecho com internet antes de baixar novamente.</p>';
      }
    }
    return part+'</article>';
  }).join('');
  return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+html(trip.title)+'</title><style>body{font:17px system-ui,sans-serif;color:#193732;max-width:700px;margin:auto;padding:22px}article{border-top:1px solid #ccdad6;padding:8px 0}h2{font-size:1.22rem}svg{width:100%;max-height:220px;background:#eff5f1;border-radius:10px}</style><main><small>TEX VIAGENS · GUIA OFFLINE</small><h1>'+html(trip.title)+'</h1><p>'+html(cities[trip.city].city)+' · Gerado em '+html(arrivalTime(trip,now))+'</p>'+stops+(trip.documentNotes?'<h2>Lista de documentos</h2><p>'+html(trip.documentNotes)+'</p>':'')+offlinePhrases(trip)+'</main></html>';
}
function downloadGuide(trip){
  var file=new Blob([offlineGuide(trip,new Date().toISOString())],{type:'text/html;charset=utf-8'});
  var url=URL.createObjectURL(file),link=document.createElement('a');
  link.href=url;link.download='TEX-Guia-'+trip.city+'.html';document.body.appendChild(link);link.click();link.remove();
  setTimeout(function(){URL.revokeObjectURL(url);},60000);
}
// Mostra o que esta viagem já tem guardado para usar sem internet.
async function mountOfflineStatus(trip){
  var box=document.getElementById('offline-status');if(!box)return;
  var legs=Math.max(0,trip.stops.length-1),paths=0,phrases=(trip.phrases||[]).length,app=false,tiles=0;
  for(var i=0;i<legs;i++){var mode=savedMode(trip,i);if(routeModes[mode].transit?((trip.transitPoints||{})[legKey(trip.stops,i)+':'+mode]||[]).some(Boolean):storedPath(trip,i,mode))paths++;}
  try{if('caches' in window){var keys=await caches.keys();app=keys.some(function(k){return k.indexOf('tex-app-')===0;});if(keys.indexOf('tex-mapas')>=0)tiles=(await (await caches.open('tex-mapas')).keys()).length;}}catch(e){}
  if(!document.body.contains(box))return;
  function item(ok,text){return '<li class="'+(ok?'ok':'pending')+'">'+(ok?'✓ ':'○ ')+text+'</li>';}
  box.innerHTML='<h2>Sem internet</h2><ul class="offline-list">'+
    item(app,app?'App guardado neste aparelho':'App ainda não guardado: abra uma vez com internet')+
    item(legs&&paths===legs,legs?paths+' de '+legs+' trechos do roteiro com percurso salvo':'Adicione paradas para salvar percursos')+
    item(tiles>0,tiles?tiles.toLocaleString('pt-BR')+' partes de mapa guardadas (as áreas que você já abriu)':'Nenhum mapa guardado ainda')+
    item(phrases>0,phrases?phrases+(phrases>1?' frases salvas':' frase salva')+' no guia':'Nenhuma frase salva no guia')+
    '</ul><p class="note">Antes de viajar, abra com internet cada trecho do roteiro e o mapa do destino: eles ficam guardados. O botão “Baixar guia offline” reúne roteiro, percursos e frases num arquivo.</p>';
}
