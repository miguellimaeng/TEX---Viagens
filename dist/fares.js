'use strict';
// Published calendar fares consulted on the date below, amounts per person in BRL.
var fareArchiveDate='2026-12-14';
var archiveRows=[
 ['Azul','GIG','FLN','2026-12-17','',1189.81],['Azul','GIG','FLN','2026-12-21','',1074.20],['Azul','GIG','FLN','2027-01-01','',717.80],['GOL','RIO','FLN','2027-02-26','',256.72],
 ['Azul','CGH','FLN','2026-12-18','',2712.19],['Azul','SAO','FLN','2026-12-19','',2111.75],
 ['Azul','SAO','GIG','2026-12-16','',1082.34],['Azul','SAO','SSA','2026-12-17','',3486.23],['Azul','SAO','SSA','2026-12-21','',2632.43],['GOL','RIO','SSA','2027-03-31','',329.81],
 ['Azul','GRU','LIS','2026-12-17','2027-01-07',21211.93],['Azul','SAO','LIS','2026-12-21','2027-01-01',9566.70]
];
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
function mountFareCalendar(holder,trip,refresh){
  var plan=trip.plan||{},version=0,rows=[],status='';
  var form=document.createElement('form');form.className='quote-form';
  form.innerHTML='<h3>Buscar passagens</h3><label>Aeroporto de origem<input name="origin" list="fare-airports" autocomplete="off" required placeholder="Cidade, aeroporto ou sigla"></label><label>Aeroporto de destino<input name="arrival" list="fare-airports" autocomplete="off" required placeholder="Cidade, aeroporto ou sigla"></label><datalist id="fare-airports"></datalist><div class="finance"><label>Filtrar ida<input type="date" name="outbound"></label><label>Filtrar volta<input type="date" name="inbound"></label></div><button>Atualizar tarifas</button> <button type="button" class="all-dates">Todas as datas</button><p class="source-note"></p><div class="fare-results" aria-live="polite"></div>';
  holder.appendChild(form);
  var fields=form.elements,output=form.querySelector('.fare-results'),note=form.querySelector('.source-note');
  var choices=form.querySelector('datalist');
  function suggestions(value){
    var term=airportText(value);choices.textContent='';
    airports.filter(function(a){return !term||airportText(airportLabel(a)+' '+(aliases[a[1]]||aliases[a[1].replace(/ /g,'')]||'')).includes(term);}).slice(0,35).forEach(function(a){choices.appendChild(new Option(airportLabel(a),airportLabel(a)));});
  }
  suggestions('');
  var destination=airports.find(function(a){return a[3]===trip.city;})||nearestAirport(trip.city);
  var preferred=selectedAirport(plan.origin||'')||selectedAirport(trip.city==='florianopolis'?'RIO':'SAO');
  fields.origin.value=airportLabel(preferred);
  fields.arrival.value=destination?airportLabel(destination):'';
  var from=preferred,to=destination;
  fields.outbound.value=plan.start||'';fields.inbound.value=plan.end||'';
  function archive(){return archiveRows.filter(function(r){return airportMatches(from[0],r[1])&&airportMatches(to[0],r[2]);}).map(function(r){return {airline:r[0],from:r[1],to:r[2],start:r[3],end:r[4],amount:r[5],observed:fareArchiveDate};});}
  function render(){
    output.textContent='';note.textContent=status;
    var today=new Date().toLocaleDateString('sv-SE');
    var matches=rows.filter(function(r){return r.start>=today&&(!fields.outbound.value||r.start===fields.outbound.value)&&(!fields.inbound.value||r.end===fields.inbound.value);}).sort(function(a,b){return a.amount-b.amount;});
    if(!matches.length){output.textContent=status.indexOf('Valores publicados')===0||status.indexOf('Atualização indisponível')===0?'Nenhuma tarifa encontrada para estes aeroportos e datas.':'';return;}
    matches.forEach(function(r){
      var card=document.createElement('article');card.className='offer';
      var date=dateLabel(r.start)+(r.end?' a '+dateLabel(r.end):' · só ida'),people=Number((trip.plan||{}).people)||1;
      var label=r.airline+' · '+r.from+' → '+r.to+' · '+date;
      var title=document.createElement('h3');title.textContent=label;card.appendChild(title);
      var price=document.createElement('strong');price.textContent='A partir de '+money(r.amount)+' por pessoa';card.appendChild(price);
      var info=document.createElement('p');info.textContent='Consulta à fonte em '+dateLabel(r.observed)+'. Disponibilidade e bagagem podem variar.'+(people>1?' Estimativa para '+people+' pessoas: '+money(people*r.amount)+'.':'');card.appendChild(info);
      var save=document.createElement('button');save.type='button';save.textContent='Guardar no orçamento';save.onclick=function(){
        var q={kind:'Passagem',provider:label+' · referência para '+people+' pessoa(s)',cents:Math.round(r.amount*100)*people,date:r.observed+'T12:00:00Z',selected:false};
        trip.quotes.push(q);if(!persist()){trip.quotes.pop();return;}refresh();save.disabled=true;save.textContent='Cotação guardada';
      };card.appendChild(save);output.appendChild(card);
    });
  }
  async function update(){
    var seq=++version;from=selectedAirport(fields.origin.value);to=selectedAirport(fields.arrival.value);
    if(!from||!to||from[3]===to[3]){rows=[];status='Selecione aeroportos de origem e destino em cidades diferentes.';render();return;}
    rows=archive();status='Consultando o calendário da companhia…';render();
    try{
      if(from[3].startsWith('iata-')||to[3].startsWith('iata-')){
        if(!fields.outbound.value){status='Escolha a data de ida para consultar este trecho internacional.';render();return;}
        if(typeof accountToken==='undefined'||!accountToken){status='Entre em Minha conta para consultar voos internacionais.';render();return;}
        var flight=await fetch('/api/voos',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+accountToken},body:JSON.stringify({from:from[0],to:to[0],start:fields.outbound.value,end:fields.inbound.value})});
        var result=await flight.json();if(seq!==version)return;
        if(!flight.ok){status=result.error||'Consulta internacional indisponível.';render();return;}
        rows=result.offers;status='Valores publicados · Google Voos. Confira as condições com a companhia.';render();return;
      }
      var response=await fetch('/api/tarifas?origin='+originGroup(from[0])+'&city='+to[3]);
      if(!response.ok)throw Error();var data=await response.json();if(seq!==version)return;
      rows=rows.filter(function(r){return r.airline!=='Azul';}).concat(data.offers.filter(function(r){return airportMatches(from[0],r.from)&&airportMatches(to[0],r.to);}).map(function(r){r.observed=data.observed;return r;}));
      status='Valores publicados pelas companhias. Consulte a data em cada oferta.';
    }catch(e){if(seq!==version)return;status='Atualização indisponível. Exibindo as referências registradas para o trecho.';}render();
  }
  fields.origin.oninput=fields.arrival.oninput=function(){suggestions(this.value);++version;rows=[];status='Escolha o aeroporto e atualize as tarifas.';render();};
  fields.origin.onchange=fields.arrival.onchange=update;fields.outbound.onchange=fields.inbound.onchange=render;
  form.onsubmit=function(e){e.preventDefault();update();};form.querySelector('.all-dates').onclick=function(){fields.outbound.value=fields.inbound.value='';render();};
  update();
}
