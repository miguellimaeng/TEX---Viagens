'use strict';

var routePlaces = {
  florianopolis: [[-27.5971,-48.5520],[-27.5971,-48.5493],[-27.5967,-48.5493]],
  rio: [[-22.8950,-43.1801],[-22.8942,-43.1795],[-22.8938,-43.1846]],
  salvador: [[-12.9739,-38.5121],[-12.9722,-38.5100],[-12.9709,-38.5091]],
  lisboa: [[38.7078,-9.1365],[38.7112,-9.1375],[38.7139,-9.1393]]
};

var routeModes = {
  foot: {label:'A pé', description:'a pé'},
  bike: {label:'Bicicleta', description:'de bicicleta'},
  car: {label:'Carro', description:'de carro'},
  motorcycle: {label:'Moto', description:'de moto'},
  bus: {label:'Ônibus', transit:true},
  rail: {label:'Trem/metrô', transit:true}
};
function roadRouteUrl(mode, points){
  if(mode==='motorcycle'){
    var request={
      locations:points.map(function(point){return {lat:point[0],lon:point[1]};}),
      costing:'motorcycle',format:'osrm',shape_format:'geojson',units:'kilometers'
    };
    return 'https://valhalla1.openstreetmap.de/route?json='+encodeURIComponent(JSON.stringify(request));
  }
  var path=points.map(function(p){return p[1]+','+p[0];}).join(';');
  return 'https://routing.openstreetmap.de/routed-'+mode+'/route/v1/driving/'+path+'?overview=full&geometries=geojson';
}
function legKey(stops,index) {
  var pair=JSON.stringify(stops.slice(index,index+2)), occurrence=0;
  for(var i=0;i<index;i++){
    if(JSON.stringify(stops.slice(i,i+2))===pair)occurrence++;
  }
  return pair+'#'+occurrence;
}
function savedMode(trip,index){
  var mode=trip.transport && trip.transport[legKey(trip.stops,index)];
  return Object.prototype.hasOwnProperty.call(routeModes,mode)?mode:'foot';
}
function bindRouteMap(root,trip,city) {
  var view=root.querySelector('#leg-view'), list=root.querySelector('.walks');
  var map, layers, status, manual, generation=0, endpoints, labels, mode, currentKey;
  var center=routePlaces[trip.city][0];
  var overrides=trip.stopLocations || {};
  function valid(g){return g===generation && document.body.contains(view);}
  function coords(name){
    var key='place:'+name, index=city.stops.indexOf(name);
    if(Object.prototype.hasOwnProperty.call(overrides,key))return overrides[key];
    return index<0?null:routePlaces[trip.city][index];
  }
  function mark(){
    layers.clearLayers();
    endpoints.forEach(function(point,i){
      if(point)L.circleMarker(point,{radius:8,color:'#fff',weight:3,fillColor:i?'#bb532b':'#08675a',fillOpacity:1})
        .addTo(layers).bindTooltip(i?'Chegada':'Partida',{permanent:true,direction:'top'});
    });
  }
  function calculate(){
    var g=++generation;
    map.off('click');
    mark();
    var transit=routeModes[mode].transit;
    view.querySelector('.retry').hidden=!!transit;
    view.querySelector('.boarding').innerHTML='';
    if(mode==='motorcycle'||mode==='car')showRideChoice();
    if(!endpoints[0]||!endpoints[1]){
      var slot=endpoints[0]?1:0;
      status.textContent='Localize “'+labels[slot]+'” e toque no mapa para marcar '+(slot?'a chegada.':'a partida.');
      map.on('click',function(e){
        var point=[e.latlng.lat,e.latlng.lng];
        overrides['place:'+labels[slot]]=point;trip.stopLocations=overrides;
        persist();endpoints[slot]=point;calculate();
      });return;
    }
    map.fitBounds(endpoints,{padding:[34,34],maxZoom:17});
    if(transit){
      showTransit();
      return;
    }
    status.textContent='Calculando o percurso '+routeModes[mode].description+'…';
    var xhr=new XMLHttpRequest();
    xhr.open('GET',roadRouteUrl(mode,endpoints));
    xhr.timeout=12000;
    function fail(){if(valid(g))status.textContent='Percurso indisponível. Confira as paradas ou tente calcular novamente.';}
    xhr.onload=function(){
      if(!valid(g))return;
      var data;
      try{data=JSON.parse(xhr.responseText);}catch(error){fail();return;}
      var route=data.routes && data.routes[0];
      if(xhr.status!==200||data.code!=='Ok'||!route||!route.geometry||!route.geometry.coordinates||route.geometry.coordinates.length<2){fail();return;}
      var line=L.geoJSON(route.geometry,{style:{color:'#096e63',weight:5,opacity:.9}}).addTo(layers);
      savePath(trip,currentKey+':'+mode,endpoints,route);
      line.bringToBack();map.fitBounds(line.getBounds(),{padding:[38,38],maxZoom:17});
      status.textContent=(route.distance<1000?Math.round(route.distance)+' m':(route.distance/1000).toFixed(1).replace('.',',')+' km')+' · cerca de '+Math.max(1,Math.round(route.duration/60))+' min '+routeModes[mode].description;
    };
    xhr.onerror=fail;xhr.ontimeout=fail;xhr.send();
  }
  function showRideChoice(){
    var area=view.querySelector('.boarding');
    var key=currentKey+':'+mode;
    var choice=(trip.rideChoices||{})[key]||'private';
    area.innerHTML='<fieldset class="mode-buttons"><legend>Tipo de viagem</legend><button type="button" value="private">Particular</button><button type="button" value="app">Por aplicativo</button></fieldset><p class="note"></p>';
    var buttons=area.querySelectorAll('button');
    function render(){
      for(var i=0;i<buttons.length;i++)buttons[i].setAttribute('aria-pressed',buttons[i].value===choice);
      area.querySelector('p').textContent=choice==='app'?'Planejamento da corrida. Ainda não há operadora com autorização verificada no catálogo para este embarque.':'';
    }
    for(var i=0;i<buttons.length;i++)buttons[i].onclick=function(){
      choice=this.value;
      if(!trip.rideChoices)trip.rideChoices={};
      trip.rideChoices[key]=choice;
      persist();render();
    };
    render();
  }
  function showTransit(){
    var area=view.querySelector('.boarding');
    var key=currentKey+':'+mode;
    var entries=(trip.transitPoints||{})[key]||[null,null];
    var points=endpoints.slice();
    ['Embarque','Desembarque'].forEach(function(label,i){
      if(entries[i]){
        var item=entries[i];
        points.push(item.point);
        L.circleMarker(item.point,{color:'#83460b',radius:7}).addTo(layers)
          .bindTooltip(label+': '+html(item.name));
      }
      var section=document.createElement('section');
      var heading=document.createElement('strong');
      heading.textContent=label+(entries[i]?' · '+entries[i].name:'');
      section.appendChild(heading);
      var results=document.createElement('div');
      function action(title,handler){
        var button=document.createElement('button');
        button.type='button';button.textContent=title;button.onclick=handler;
        section.appendChild(button);
      }
      function save(name,point){
        entries[i]={name:name,point:point};
        if(!trip.transitPoints)trip.transitPoints={};
        trip.transitPoints[key]=entries;
        persist();calculate();
      }
      action('Buscar nas proximidades',function(){
        var g=generation;
        results.textContent='Buscando locais próximos…';
        var near='(around:1000,'+endpoints[i].join(',')+')';
        var filters=mode==='bus'?['[highway=bus_stop]','[amenity=bus_station]']:['[railway~"^(station|halt|subway_entrance|tram_stop)$"]'];
        var query='[out:json][timeout:10];('+filters.map(function(f){return 'nwr'+f+near+';';}).join('')+');out center 40;';
        var xhr=new XMLHttpRequest();
        xhr.open('GET','https://overpass-api.de/api/interpreter?data='+encodeURIComponent(query));
        xhr.timeout=15000;
        function fail(){if(valid(g))results.textContent='Busca indisponível. Você pode marcar o local no mapa.';}
        xhr.onerror=fail;xhr.ontimeout=fail;
        xhr.onload=function(){
          if(!valid(g))return;
          if(xhr.status!==200){fail();return;}
          var data;
          try{data=JSON.parse(xhr.responseText);}catch(err){fail();return;}
          var options=(data.elements||[]).map(function(el){
            var loc=el.center||el;
            if(!Number.isFinite(loc.lat)||!Number.isFinite(loc.lon))return null;
            var at=[loc.lat,loc.lon];
            return {name:(el.tags||{}).name||(mode==='bus'?'Ponto de ônibus':'Estação ou entrada'),point:at,distance:map.distance(endpoints[i],at)};
          }).filter(Boolean).sort(function(a,b){return a.distance-b.distance;}).slice(0,5);
          results.textContent=options.length?'Distância em linha reta':'Nenhum local encontrado em 1 km.';
          options.forEach(function(o){
            var b=document.createElement('button');b.type='button';
            b.textContent=o.name+' · '+Math.round(o.distance)+' m';
            b.onclick=function(){save(o.name,o.point);};results.appendChild(b);
          });
        };
        xhr.send();
      });
      action('Marcar no mapa',function(){
        ++generation;
        status.textContent='Toque no mapa para marcar '+label.toLowerCase()+'.';
        map.off('click').once('click',function(e){save('Ponto marcado',[e.latlng.lat,e.latlng.lng]);});
      });
      section.appendChild(results);area.appendChild(section);
    });
    map.fitBounds(points,{padding:[36,36],maxZoom:17});
    status.textContent='Escolha os pontos do trecho. A busca mostra locais próximos; confirme a linha e o sentido com a operadora.';
  }
  function open(index){
    ++generation;
    if(map)map.remove();
    labels=[trip.stops[index],trip.stops[index+1]];
    endpoints=labels.map(coords);
    mode=savedMode(trip,index);currentKey=legKey(trip.stops,index);
    view.innerHTML='<h3>'+html(labels.join(' → '))+'</h3><fieldset class="mode-buttons"><legend>Transporte deste trecho</legend>'+Object.keys(routeModes).map(function(id){return '<button type="button" data-mode="'+id+'" aria-pressed="'+(id===mode)+'">'+routeModes[id].label+'</button>';}).join('')+'</fieldset><p class="leg-status" role="status"></p><div class="street-map" aria-label="Mapa do trecho"></div><div class="boarding"></div><small class="tile-error" role="status"></small><div class="row"><button type="button" class="retry">Recalcular</button><button type="button" class="adjust">Ajustar pontos no mapa</button></div>';
    status=view.querySelector('.leg-status');manual=view.querySelector('.adjust');
    map=L.map(view.querySelector('.street-map'),{scrollWheelZoom:false}).setView(endpoints[0]||endpoints[1]||center,15);
    var tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(map);
    tiles.on('tileerror',function(){view.querySelector('.tile-error').textContent='Falha ao carregar parte do mapa. Verifique a conexão.';});
    layers=L.featureGroup().addTo(map);
    manual.onclick=function(){endpoints=[null,null];calculate();};
    view.querySelector('.retry').onclick=function(){calculate();};
    view.querySelector('.mode-buttons').onclick=function(e){
      var choice=e.target.getAttribute('data-mode');
      if(!choice||choice===mode)return;
      mode=choice;
      var buttons=this.querySelectorAll('button');
      for(var i=0;i<buttons.length;i++)buttons[i].setAttribute('aria-pressed',buttons[i].getAttribute('data-mode')===mode);
      if(!trip.transport)trip.transport={};
      trip.transport[legKey(trip.stops,index)]=mode;
      persist();
      list.querySelector('[data-leg="'+index+'"] small').textContent=routeModes[mode].label;
      calculate();
    };
    calculate();
    view.scrollIntoView({block:'nearest'});
  }
  list.onclick=function(e){
    var button=e.target.closest('button[data-leg]');
    var index=button && button.getAttribute('data-leg');
    if(index!==null)open(Number(index));
  };
}
