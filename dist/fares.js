'use strict';
var airports=[
  ['RIO','Rio de Janeiro','Todos os aeroportos','rio'],['GIG','Rio de Janeiro','Galeão','rio'],['SDU','Rio de Janeiro','Santos Dumont','rio'],
  ['SAO','São Paulo','Todos os aeroportos','sao'],['CGH','São Paulo','Congonhas','sao'],['GRU','São Paulo','Guarulhos','sao'],['VCP','Campinas','Viracopos','sao'],
  ['FLN','Florianópolis','Hercílio Luz','florianopolis'],['SSA','Salvador','Deputado Luís Eduardo Magalhães','salvador'],
  ['LIS','Lisboa','Humberto Delgado','lisboa'],['CNF','Belo Horizonte','Confins','confins'],
  ['BSB','Brasília','Presidente Juscelino Kubitschek','brasilia'],['CWB','Curitiba','Afonso Pena','curitiba'],
  ['POA','Porto Alegre','Salgado Filho','portoalegre']
];
function airportLabel(a){return a[0]+' · '+a[1]+' · '+a[2];}
function airportText(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();}
function selectedAirport(value){
  var term=airportText(value);
  if(!term)return null;
  return airports.find(function(a){return [a[0],airportLabel(a),a[1],a[2],aliases[a[1]]||''].some(function(label){return airportText(label)===term;});});
}
function originGroup(code){return ({GIG:'RIO',SDU:'RIO',GRU:'SAO',CGH:'SAO',VCP:'SAO'})[code]||code;}
function airportMatches(choice,code){return choice===code||choice===originGroup(code);}
function dateLabel(date){return date.split('-').reverse().join('/');}
var cityAirports={RIO:['GIG','SDU'],SAO:['GRU','CGH','VCP']};
function distanceKm(lat1,lon1,lat2,lon2){var r=Math.PI/180,dl=(lat2-lat1)*r,dn=(lon2-lon1)*r,x=Math.sin(dl/2)*Math.sin(dl/2)+Math.cos(lat1*r)*Math.cos(lat2*r)*Math.sin(dn/2)*Math.sin(dn/2);return 12742*Math.asin(Math.sqrt(x));}
// Aeroportos comerciais a até 65 km do centro da cidade, do mais próximo ao mais distante.
function nearbyAirportCodes(p,km){
  var out=[];
  worldData.airports.forEach(function(a){if(!a[6]||/heli|seaplane|station|air base|base a[eé]rea/i.test(a[2]||''))return;var d=distanceKm(p[3],p[4],a[4],a[5]);if(d<=(km||65))out.push([d,a[0]]);});
  return out.sort(function(x,y){return x[0]-y[0];}).slice(0,4).map(function(x){return x[1];});
}
function cityGroupLabel(name,codes){return codes.join(',')+' · '+name+' · Todos os aeroportos';}
function groupsFor(term){
  var t=worldNorm(term),found=[];if(t.length<3)return found;
  for(var i=0;i<worldData.places.length&&found.length<3;i++){
    var p=worldData.places[i];if(worldNorm(worldName(p)).indexOf(t)!==0&&worldNorm(p[1]).indexOf(t)!==0)continue;
    var codes=nearbyAirportCodes(p);if(codes.length>1&&!found.some(function(l){return l.indexOf(codes.join(',')+' ·')===0;}))found.push(cityGroupLabel(worldName(p),codes));
  }
  return found;
}
function chooseAirports(value){
  var m=String(value||'').match(/^([A-Z]{3}(?:,[A-Z]{3})+) · (.+) · Todos os aeroportos$/);
  if(m)return {codes:m[1].split(','),label:value,city:m[2]};
  var a=selectedAirport(value);if(!a)return null;
  return {codes:cityAirports[a[0]]||[a[0]],label:airportLabel(a),city:a[1],place:a[3]};
}
function shortTime(t){if(!t)return '';var p=String(t).split(' ');return dateLabel(p[0]).slice(0,5)+(p[1]?' '+p[1]:'');}
function duration(min){if(!min)return '';var h=Math.floor(min/60),m=min%60;return (h?h+'h':'')+(m?String(m).padStart(h?2:1,'0')+(h?'':'min'):'');}
function mountFareCalendar(holder,trip,refresh){
  var plan=trip.plan||{},version=0;
  var form=document.createElement('form');form.className='quote-form fare-search';
  form.innerHTML='<h3>Buscar passagens</h3><p class="note">Preços do Google Voos para os viajantes informados. Confira as condições na companhia antes de comprar.</p>'+
    '<label>Origem<input name="origin" list="fare-airports" autocomplete="off" required placeholder="Cidade, aeroporto ou sigla"></label>'+
    '<label>Destino<input name="arrival" list="fare-airports" autocomplete="off" required placeholder="Cidade, aeroporto ou sigla"></label><datalist id="fare-airports"></datalist>'+
    '<div class="finance"><label>Ida<input type="date" name="outbound" required></label><label>Volta (opcional)<input type="date" name="inbound"></label></div>'+
    '<label>Viajantes (adultos)<input type="number" name="adults" min="1" max="9" required></label>'+
    '<button class="btn">Buscar passagens</button><p class="source-note" role="status"></p><div class="fare-results" aria-live="polite"></div>';
  holder.appendChild(form);
  var f=form.elements,output=form.querySelector('.fare-results'),note=form.querySelector('.source-note'),choices=form.querySelector('datalist');
  function suggestions(value){
    var term=airportText(value);choices.textContent='';var shown=0;
    groupsFor(value).forEach(function(label){choices.appendChild(new Option(label,label));shown++;});
    airports.filter(function(a){return !term||airportText(airportLabel(a)+' '+(aliases[a[1]]||aliases[a[1].replace(/ /g,'')]||'')).includes(term);}).slice(0,40-shown).forEach(function(a){choices.appendChild(new Option(airportLabel(a),airportLabel(a)));});
  }
  suggestions('');
  var city=cities[trip.city],place=worldPlaces.get(trip.city),near=place?nearbyAirportCodes(place):[];
  var destination=near.length>1?cityGroupLabel(city.city,near):(function(a){return a?airportLabel(a):'';})(airports.find(function(a){return a[3]===trip.city;})||nearestAirport(trip.city));
  var origin=chooseAirports(plan.origin||'')||chooseAirports(trip.city==='rio'?'SAO':'RIO');
  f.origin.value=origin?origin.label:'';f.arrival.value=destination;
  f.outbound.value=plan.start||'';f.inbound.value=plan.end||'';f.adults.value=Number(plan.people)||1;
  f.origin.oninput=f.arrival.oninput=function(){suggestions(this.value);};
  function card(o,data){
    var people=data.adults,el=document.createElement('article');el.className='offer fare';
    var route=o.from+' '+shortTime(o.departure).slice(6)+' → '+o.to+' '+shortTime(o.arrival).slice(6);
    var stops=o.stops?o.stops+(o.stops>1?' conexões':' conexão')+(o.layovers.length?' ('+o.layovers.join(', ')+')':''):'Direto';
    el.innerHTML='<small>'+html(data.roundTrip?'Ida e volta · ida em '+shortTime(o.departure).slice(0,5):'Só ida · '+shortTime(o.departure).slice(0,5))+(o.kind==='best'?' · melhor opção no Google':'')+'</small>'+
      '<h3>'+html(o.airline||'Companhia não informada')+'</h3><p class="fare-route">'+html(route)+' · '+html(stops)+(o.minutes?' · '+html(duration(o.minutes)):'')+'</p>'+
      '<p class="fare-airports">'+html((o.fromName||o.from)+' → '+(o.toName||o.to))+'</p>'+
      '<strong>'+money(o.perPersonCents/100)+' por pessoa</strong>'+(people>1?'<p>Total para '+people+' pessoas: <b>'+money(o.totalCents/100)+'</b> (valor do grupo informado pelo Google Voos)</p>':'')+
      (o.baggage.length?'<p class="note">Bagagem: '+html(o.baggage.join(' · '))+'</p>':'<p class="bag-warn"><b>Bagagem não incluída na informação.</b> O preço pode valer só para bagagem de mão. '+(o.airline?'<a href="https://www.google.com/search?q='+encodeURIComponent('franquia de bagagem '+o.airline.split(' + ')[0]+' '+o.from+' '+o.to)+'" target="_blank" rel="noopener">Ver regras de bagagem da '+html(o.airline.split(' + ')[0])+'</a>':'Confira na companhia antes de comprar.')+'</p>')+
      '<p class="note">Fonte: '+html(data.source)+' · consulta em '+html(new Date(data.observed).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}))+(o.flightNumbers.length?' · voo '+html(o.flightNumbers.join(', ')):'')+'</p>';
    var save=document.createElement('button');save.type='button';save.textContent='Guardar no orçamento';
    var already=(trip.quotes||[]).some(function(q){return q.fareKey===data.key+o.flightNumbers.join()+o.totalCents;});
    if(already){save.disabled=true;save.textContent='Cotação guardada';}
    save.onclick=function(){
      var q={kind:'Passagem',provider:(o.airline||'Voo')+' · '+o.from+' → '+o.to+' · '+(data.roundTrip?'ida e volta':'só ida')+' · '+people+' pessoa(s) · Google Voos',
        cents:o.totalCents,perPersonCents:o.perPersonCents,people:people,url:data.link||'',source:data.source,date:data.observed,selected:false,fareKey:data.key+o.flightNumbers.join()+o.totalCents};
      trip.quotes.push(q);if(!persist()){trip.quotes.pop();return;}refresh();save.disabled=true;save.textContent='Cotação guardada';
    };
    var row=document.createElement('div');row.className='row';row.appendChild(save);el.appendChild(row);
    return el;
  }
  form.onsubmit=async function(e){
    e.preventDefault();
    var from=chooseAirports(f.origin.value),to=chooseAirports(f.arrival.value),seq=++version,adults=Number(f.adults.value);
    output.textContent='';
    if(!from||!to){note.textContent='Escolha origem e destino na lista de sugestões.';return;}
    if(from.codes.some(function(c){return to.codes.indexOf(c)>=0;})){note.textContent='Origem e destino precisam ser diferentes.';return;}
    if(!f.outbound.value){note.textContent='Informe a data de ida.';return;}
    if(f.inbound.value&&f.inbound.value<f.outbound.value){note.textContent='A volta deve ser depois da ida.';return;}
    if(!(adults>=1&&adults<=9)){note.textContent='Informe de 1 a 9 viajantes.';return;}
    trip.plan=Object.assign({},trip.plan||{},{start:f.outbound.value,end:f.inbound.value,people:adults});persist();
    var button=form.querySelector('.btn');button.disabled=true;note.textContent='Consultando o Google Voos…';
    try{
      var headers={'Content-Type':'application/json'};if(typeof accountToken!=='undefined'&&accountToken)headers.Authorization='Bearer '+accountToken;
      var response=await fetch('/api/voos',{method:'POST',headers:headers,body:JSON.stringify({from:from.codes.join(','),to:to.codes.join(','),start:f.outbound.value,end:f.inbound.value,adults:adults})});
      var data=await response.json();if(seq!==version)return;
      if(!response.ok)throw Error(searchError(response.status,data.error));
      data.key=from.codes.join()+to.codes.join()+f.outbound.value+f.inbound.value+adults;
      note.textContent=data.offers.length?data.offers.length+' ofertas · Google Voos · '+from.codes.join('/')+' → '+to.codes.join('/'):'Nenhum voo encontrado para essas datas.';
      data.offers.forEach(function(o){output.appendChild(card(o,data));});
      if(!data.offers.length)output.appendChild(outsideLinks(flightLinks(from,to,f.outbound.value,f.inbound.value),'confira lá o número de viajantes'+(f.inbound.value?' e compare também o preço de ida e volta juntas.':'.')));
    }catch(err){if(seq===version){note.textContent=err instanceof TypeError||err instanceof SyntaxError?'Sem resposta da busca. Verifique a internet e tente novamente.':err.message;output.textContent='';output.appendChild(outsideLinks(flightLinks(from,to,f.outbound.value,f.inbound.value),'confira lá o número de viajantes'+(f.inbound.value?' e compare também o preço de ida e volta juntas.':'.')));}}
    finally{button.disabled=false;}
  };
}
