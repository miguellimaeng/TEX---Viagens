'use strict';
var destinationIdeas={
 florianopolis:['Mercado Público','Santo Antônio de Lisboa','Ribeirão da Ilha','Sequência de camarão'],
 rio:['Praça Mauá','Santa Teresa','Confeitaria Colombo','Feijoada'],
 salvador:['Terreiro de Jesus','Mercado Modelo','Rio Vermelho','Acarajé'],
 lisboa:['Praça do Comércio','Mercado da Ribeira','Belém','Pastéis de nata']
};
function mountDestinationTools(trip){
  var area=document.getElementById('destination-tools'),city=cities[trip.city],plan=trip.plan||{};
  var abroad=city.country!=='Brasil',places=destinationIdeas[trip.city]||[];
  area.innerHTML='<details class="quote-form"><summary>Datas, viajantes e origem</summary><form class="trip-settings"><label>Origem<input name="origin" maxlength="120"></label><div class="finance"><label>Ida<input type="date" name="start"></label><label>Volta<input type="date" name="end"></label></div><label>Viajantes<input type="number" min="1" max="99" name="people" required></label><button>Salvar planejamento</button></form></details>'+
  (places.length?'<details class="quote-form"><summary>Passeios e gastronomia</summary><p>Especialidade local: '+html(places[3])+'.</p>'+places.slice(0,3).map(function(p,i){return '<button type="button" class="add-place" value="'+i+'">Incluir '+html(p)+'</button>';}) .join(' ')+'</details>':'')+
  '<details class="quote-form wiki-ideas"><summary>Lugares para visitar perto do centro</summary><p class="note">Lugares com artigo na Wikipédia em português a até 10 km do centro, do mais próximo ao mais distante. Ao incluir, a parada já entra com a localização no mapa.</p><button type="button" class="btn find-wiki">Buscar sugestões</button><div class="wiki-results" role="status"></div></details>'+
  '<details class="quote-form"><summary>Documentos e embarque</summary><p>'+ (abroad?'Confira os requisitos conforme seu passaporte, permanência e eventuais conexões.':'Consulte as orientações de embarque doméstico para os viajantes do projeto.')+'</p><p>'+ (abroad?'Prepare sua lista com nacionalidade, validade do passaporte, duração e motivo da viagem. Requisitos individuais ainda aguardam verificação.':'Para adultos brasileiros em voos domésticos, a ANAC orienta apresentar documento oficial de identificação com foto. Menores e estrangeiros têm condições específicas.')+'</p><label>Minha lista de documentos<textarea maxlength="1800" rows="3"></textarea></label><button class="save-doc">Salvar lista</button></details>'+
  '<button type="button" class="go-fares">Ver cotações no app</button>';
  area.querySelector('.go-fares').onclick=function(){document.getElementById('passagens').scrollIntoView({block:'start'});};
  var f=area.querySelector('form'),x=f.elements;
  x.origin.value=plan.origin||'';x.start.value=plan.start||'';x.end.value=plan.end||'';x.people.value=plan.people||1;
  f.onsubmit=function(e){e.preventDefault();if(x.start.value&&x.end.value&&x.end.value<x.start.value){notify('A volta deve ser posterior ou igual à ida.');return;}trip.plan=plan={origin:x.origin.value.trim(),start:x.start.value,end:x.end.value,people:Number(x.people.value)};if(persist())notify('Planejamento salvo.');mountPlanning(trip);};
  Array.prototype.forEach.call(area.querySelectorAll('.add-place'),function(b){b.onclick=function(){trip.stops.push(places[Number(b.value)]);persist();editor(trip.id);notify('Parada adicionada.');};});
  var wiki=area.querySelector('.find-wiki'),wikiOut=area.querySelector('.wiki-results');
  wiki.onclick=async function(){
    var center=worldPlaces.get(trip.city)||(routePlaces[trip.city]&&[0,0,0,routePlaces[trip.city][0][0],routePlaces[trip.city][0][1]]);
    if(!center){wikiOut.textContent='Localização do destino indisponível.';return;}
    wiki.disabled=true;wikiOut.textContent='Consultando a Wikipédia…';
    try{
      var u=new URL('https://pt.wikipedia.org/w/api.php');
      [['action','query'],['generator','geosearch'],['ggscoord',center[3]+'|'+center[4]],['ggsradius','10000'],['ggslimit','30'],['prop','coordinates|description|pageimages'],['piprop','thumbnail'],['pithumbsize','160'],['format','json'],['origin','*']].forEach(function(p){u.searchParams.set(p[0],p[1]);});
      var r=await fetch(u.href);if(!r.ok)throw Error();var d=await r.json();
      var pages=Object.values((d.query||{}).pages||{}).filter(function(p){return p.coordinates&&p.coordinates[0]&&!/^(Lista|Rua|Avenida|Estação|Paróquia)\b/i.test(p.title);});
      pages.sort(function(a,b){return (a.index||0)-(b.index||0);});
      wikiOut.textContent=pages.length?'':'Nenhum lugar com artigo encontrado perto do centro.';
      pages.slice(0,15).forEach(function(p){
        var row=document.createElement('div');row.className='wiki-row';
        var c=p.coordinates[0],url='https://pt.wikipedia.org/wiki/'+encodeURIComponent(p.title.replace(/ /g,'_'));
        row.innerHTML=(p.thumbnail?'<img src="'+html(p.thumbnail.source)+'" alt="" loading="lazy">':'<span class="wiki-ph"></span>')+'<span><b>'+html(p.title)+'</b>'+(p.description?'<small>'+html(p.description)+'</small>':'')+'<a href="'+html(url)+'" target="_blank" rel="noopener">Ver na Wikipédia</a></span><button type="button">Incluir</button>';
        var add=row.querySelector('button');
        if(trip.stops.indexOf(p.title)>=0){add.disabled=true;add.textContent='No roteiro';}
        add.onclick=function(){trip.stops.push(p.title);trip.stopLocations=trip.stopLocations||{};trip.stopLocations['place:'+p.title]=[c.lat,c.lon];persist();editor(trip.id);notify('Parada adicionada: '+p.title);};
        wikiOut.appendChild(row);
      });
      var src=document.createElement('p');src.className='note';src.textContent='Fonte: Wikipédia (pt), conteúdo livre. Confira horários e ingressos no site de cada lugar.';wikiOut.appendChild(src);
    }catch(e){wikiOut.textContent='Não foi possível consultar a Wikipédia agora.';}
    finally{wiki.disabled=false;}
  };
  var notes=area.querySelector('textarea');notes.value=trip.documentNotes||'';
  area.querySelector('.save-doc').onclick=function(){trip.documentNotes=notes.value.trim();if(persist())notify('Lista salva.');};
}
function mountDayPlan(trip){
  var area=document.getElementById('days');
  if(!trip.stops.length)return;
  var days=trip.days||(trip.days={});
  area.innerHTML='<details class="quote-form"><summary>Organizar dias e plano B</summary><p>Marque as reservas com hora fixa. O plano B adia em um dia as paradas flexíveis ainda pendentes do dia escolhido.</p><div class="day-items"></div><label>Dia a reorganizar<input type="number" min="1" max="364" value="1"></label><button class="preview-plan">Prévia do plano B</button><div class="proposal"></div></details>';
  function row(stop,i){var id=trip.stopIds[i],d=days[id]||{};return '<div class="day-stop"><strong>'+html(stop)+'</strong><label>Dia<input type="number" min="1" max="365" value="'+(Number(d.day)||1)+'"></label><label>Reserva com hora fixa<input type="time" value="'+html(d.time||'')+'"></label></div>';}
  function render(){area.querySelector('.day-items').innerHTML=trip.stops.map(row).join('');}
  render();
  var proposal=area.querySelector('.proposal');
  area.querySelector('.day-items').onchange=function(e){
    var group=e.target.closest('.day-stop'),i=Array.prototype.indexOf.call(group.parentNode.children,group),fields=group.querySelectorAll('input');
    if(!fields[0].checkValidity()||!fields[0].value){render();return;}
    days[trip.stopIds[i]]={day:Number(fields[0].value),time:fields[1].value};proposal.innerHTML='';persist();
  };
  area.querySelector('.preview-plan').onclick=function(){
    var input=area.querySelector('details > label input'),day=Number(input.value);
    if(!day||!input.checkValidity())return;
    var visited=(trip.diary||[]).map(function(r){return r.stopId;});
    var ids=trip.stopIds.filter(function(id){var d=days[id]||{};return (d.day||1)===day&&!d.time&&visited.indexOf(id)<0;});
    proposal.textContent=ids.length?'Mover para o dia '+(day+1)+': '+ids.map(function(id){return trip.stops[trip.stopIds.indexOf(id)];}).join(', '):'Nenhuma parada flexível pendente neste dia.';
    if(ids.length){var b=document.createElement('button');b.textContent='Aplicar mudanças';b.onclick=function(){ids.forEach(function(id){days[id]={day:day+1,time:''};});var pairs=trip.stopIds.map(function(id,i){return {id:id,stop:trip.stops[i],i:i};});pairs.sort(function(a,b){return ((days[a.id]||{}).day||1)-((days[b.id]||{}).day||1)||a.i-b.i;});trip.stopIds=pairs.map(function(p){return p.id;});trip.stops=pairs.map(function(p){return p.stop;});persist();editor(trip.id);};proposal.appendChild(b);}
  };
}
