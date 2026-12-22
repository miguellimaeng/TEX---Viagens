'use strict';
function ensureStopIds(trip){
  if(!Array.isArray(trip.stopIds))trip.stopIds=[];
  while(trip.stopIds.length<trip.stops.length){
    trip.stopIds.push(Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
  }
}
function nextStopIndex(trip){
  var arrived={};
  (trip.diary||[]).forEach(function(record){if(record.stopId)arrived[record.stopId]=true;});
  return trip.stopIds.findIndex(function(id){return !arrived[id];});
}
function mountTravelMode(trip){
  var box=document.getElementById('travel-mode');
  if(!box||current!==trip)return;
  ensureStopIds(trip);
  if(!trip.stops.length){box.hidden=true;return;}
  box.hidden=false;
  var index=nextStopIndex(trip);
  box.innerHTML=index<0?'<h2>Roteiro concluído</h2><p>Todas as paradas têm registro de chegada.</p>':
    '<small>Modo viagem · Parada '+(index+1)+' de '+trip.stops.length+'</small><h2>'+html(trip.stops[index])+'</h2><p>Próxima parada</p><div class="row">'+
    (index>0?'<button type="button" class="view-leg">Ver trecho no mapa</button>':'')+
    '<button type="button" class="btn arrived">Cheguei</button><button type="button" class="with-photo">Registrar com foto</button></div>';
  var spend=document.createElement('button');
  spend.type='button';spend.textContent='Registrar gasto';
  var extra=document.createElement('div');extra.className='row';box.appendChild(extra);
  extra.appendChild(spend);
  var download=document.createElement('button');
  download.type='button';download.textContent='Baixar guia offline';
  download.onclick=function(){downloadGuide(trip);};
  extra.appendChild(download);
  spend.onclick=function(){
    var details=openInTrip('gastos','#expenses details','center');
    details.open=true;
    var select=details.querySelector('[name=stop]');
    select.value=index<0?'':trip.stopIds[index];
    details.querySelector('[name=description]').focus();
  };
  if(index<0)return;
  var route=box.querySelector('.view-leg');
  if(route)route.onclick=function(){showTab('roteiro');document.querySelector('#legs [data-leg="'+(index-1)+'"]').click();};
  box.querySelector('.with-photo').onclick=function(){
    var form=document.querySelector('#diary .capture');
    form.elements.place.selectedIndex=index;
    form.scrollIntoView({block:'center'});
    form.elements.photo.click();
  };
  box.querySelector('.arrived').onclick=function(){
    var records=trip.diary||(trip.diary=[]);
    records.push({stopId:trip.stopIds[index],place:trip.stops[index],date:new Date().toISOString()});
    if(!persist()){records.pop();return;}
    mountDiary(trip);mountTravelMode(trip);
    notify('Chegada registrada.');
  };
}
