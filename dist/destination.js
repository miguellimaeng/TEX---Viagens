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
  var datesArea=document.getElementById('trip-dates'),docsArea=document.getElementById('documents');
  datesArea.innerHTML='<details class="quote-form"><summary>Datas, viajantes e origem<small class="dates-now"></small></summary><form class="trip-settings"><div class="finance"><label>Ida<input type="date" name="start"></label><label>Volta<input type="date" name="end"></label></div><div class="finance"><label>Viajantes<input type="number" min="1" max="99" name="people" required></label><label>Saindo de<input name="origin" maxlength="120" placeholder="Sua cidade"></label></div><button class="btn">Salvar</button></form></details>';
  area.innerHTML=(places.length?'<details class="quote-form"><summary>Passeios e gastronomia</summary><p>Especialidade local: '+html(places[3])+'.</p>'+places.slice(0,3).map(function(p,i){return '<button type="button" class="add-place" value="'+i+'">Incluir '+html(p)+'</button>';}) .join(' ')+'</details>':'')+
  '<details class="quote-form wiki-ideas"><summary>Lugares para visitar perto do centro</summary><p class="note">Passeios conhecidos a até 10 km do centro, segundo a Wikipédia. Ao incluir, a parada já entra com a localização no mapa.</p><button type="button" class="btn find-wiki">Buscar sugestões</button><div class="wiki-results" role="status"></div></details>';
  docsArea.innerHTML='<details class="quote-form"><summary>Documentos e embarque</summary><p>'+ (abroad?'Confira os requisitos conforme seu passaporte, permanência e eventuais conexões.':'Consulte as orientações de embarque doméstico para os viajantes.')+'</p><p>'+ (abroad?'Prepare sua lista com nacionalidade, validade do passaporte, duração e motivo da viagem. O app não verifica os requisitos do seu caso.':'Para adultos brasileiros em voos domésticos, a ANAC orienta apresentar documento oficial de identificação com foto. Menores e estrangeiros têm condições específicas.')+'</p><label>Minha lista de documentos<textarea maxlength="1800" rows="3"></textarea></label><button class="save-doc">Salvar lista</button></details>';
  var f=datesArea.querySelector('form'),x=f.elements;
  function dayLabel(v){return new Date(v+'T12:00:00').toLocaleDateString('pt-BR',{day:'numeric',month:'short'}).replace('.','');}
  function showDates(){datesArea.querySelector('.dates-now').textContent=plan.start?dayLabel(plan.start)+(plan.end?' a '+dayLabel(plan.end):'')+' · '+(plan.people||1)+((plan.people||1)>1?' viajantes':' viajante')+(plan.origin?' · saindo de '+plan.origin:''):'Toque para preencher: usamos na busca de voos e hotéis';}
  showDates();
  x.origin.value=plan.origin||'';x.start.value=plan.start||'';x.end.value=plan.end||'';x.people.value=plan.people||1;
  f.onsubmit=function(e){e.preventDefault();if(x.start.value&&x.end.value&&x.end.value<x.start.value){notify('A volta deve ser posterior ou igual à ida.');return;}trip.plan=plan={origin:x.origin.value.trim(),start:x.start.value,end:x.end.value,people:Number(x.people.value)};if(persist())notify('Datas salvas.');showDates();datesArea.querySelector('details').open=false;mountPlanning(trip);};
  Array.prototype.forEach.call(area.querySelectorAll('.add-place'),function(b){b.onclick=function(){trip.stops.push(places[Number(b.value)]);persist();editor(trip.id);notify('Parada adicionada.');};});
  var wiki=area.querySelector('.find-wiki'),wikiOut=area.querySelector('.wiki-results');
  wiki.onclick=async function(){
    var center=worldPlaces.get(trip.city)||(routePlaces[trip.city]&&[0,0,0,routePlaces[trip.city][0][0],routePlaces[trip.city][0][1]]);
    if(!center){wikiOut.textContent='Localização do destino indisponível.';return;}
    wiki.disabled=true;wikiOut.textContent='Consultando a Wikipédia…';
    try{
      var found=await wikiNearby(center[3],center[4],wikiLanguages(city));
      wikiOut.textContent=found.length?'':'Nenhum lugar com artigo encontrado a até 10 km do centro, em português, no idioma local ou em inglês.';
      found.slice(0,18).forEach(function(p){
        var row=document.createElement('div');row.className='wiki-row';
        row.innerHTML=(p.thumb?'<img src="'+html(p.thumb)+'" alt="" loading="lazy">':'<span class="wiki-ph"></span>')+'<span><b>'+html(p.title)+'</b>'+(p.description?'<small>'+html(p.description)+'</small>':'')+'<small class="wiki-src">'+html(p.km<1?Math.round(p.km*1000)+' m':p.km.toFixed(1).replace('.',',')+' km')+' do centro · Wikipédia '+html(p.langName)+'</small><a href="'+html(p.url)+'" target="_blank" rel="noopener">Ver na Wikipédia</a></span><button type="button">Incluir</button>';
        var add=row.querySelector('button');
        if(trip.stops.indexOf(p.title)>=0){add.disabled=true;add.textContent='No roteiro';}
        add.onclick=function(){trip.stops.push(p.title);trip.stopLocations=trip.stopLocations||{};trip.stopLocations['place:'+p.title]=[p.lat,p.lon];persist();editor(trip.id);notify('Parada adicionada: '+p.title);};
        wikiOut.appendChild(row);
      });
      if(found.length){var src=document.createElement('p');src.className='note';src.textContent='Fonte: Wikipédia e Wikidata, conteúdo livre. Primeiro os passeios mais conhecidos da cidade (pelo número de idiomas com artigo), depois os demais lugares perto do centro. Confira horários e ingressos no site de cada lugar.';wikiOut.appendChild(src);}
    }catch(e){wikiOut.textContent='Não foi possível consultar a Wikipédia agora.';}
    finally{wiki.disabled=false;}
  };
  var notes=docsArea.querySelector('textarea');notes.value=trip.documentNotes||'';
  docsArea.querySelector('.save-doc').onclick=function(){trip.documentNotes=notes.value.trim();if(persist())notify('Lista salva.');};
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

// Wikipédia: português, idioma do país e inglês; junta os mesmos lugares e prioriza passeios.
var WIKI_NAMES={pt:'em português',en:'em inglês',es:'em espanhol',fr:'em francês',it:'em italiano',de:'em alemão',ja:'em japonês',zh:'em chinês',ko:'em coreano',ru:'em russo',ar:'em árabe',nl:'em holandês',el:'em grego',tr:'em turco',th:'em tailandês',he:'em hebraico',pl:'em polonês',cs:'em tcheco',sv:'em sueco'};
function wikiLanguages(city){var local=String(city.lang||'').toLowerCase().split(/[-_,]/)[0];return ['pt',local,'en'].filter(function(l,i,a){return /^[a-z]{2,3}$/.test(l)&&a.indexOf(l)===i;});}
var WIKI_SKIP=/^(agência|agencia|agency|ministério|ministerio|ministry|secretaria|atp|wta|copa|campeonato|torneio|torneo|festival|lista|rua|avenida|travessa|estrada|rodovia|calle|carrera|avenue|street|road|estação|estacion|estación|station|paróquia|parroquia|bairro|barrio|comuna|localidad|distrito|freguesia|escola|colegio|universidad|universidade|hospital|clínica|aeroporto|aeropuerto|airport)\b/i;
var WIKI_SKIP_DESC=/\b(região especial|special ward|cidade n[ao]|cidade d[aeo]|city in|city of|town in|village in|vila n[ao]|bairro|barrio|locality|localidade?s?|comuna|corregimiento|municipality|munic[ií]pio|ward|borough|suburb|arrondissement|stadtteil|quartier|subdivis|sector de|setor de|unidad de planeamiento|upz|neighbou?rhood|district|distrito|localidade|localidad|estação|estación|station|rua|calle|street|avenida|escola|colegio|school|universi|hospital|empresa|company|clube|club|político|politician|futebolista|footballer|edifício residencial|agency|agência|agencia|entidade|entity|government|governo|gobierno|congress|congresso|chamber|câmara|cámara|department|departamento administrativo|riots?|revolta|revuelta|protest|tournament|torneio|torneo|país extinto|former country|battle|batalha|batalla|bank|banco|newspaper|jornal|periódico|band|banda|team|equipe|equipo|airline|companhia aérea|rede de|chain|tv channel|canal de televisão|radio station|emissora)\b/i;
var WIKI_SKIP_PAREN=/\((estación|estação|station|metro|metrô|transmilenio|bairro|barrio|localidad|neighbou?rhood|distrito|district|comuna|parroquia|freguesia)\)/i;
var WIKI_SKIP_CJK=/(会社|銀行|ホテル|百貨店|鉄道|組合|企業|団体|駅|大学|学校|病院|政党|放送|新聞|区$|市$|町$|村$|公司|银行|酒店|车站|회사|은행|호텔|역$)/;
var WIKI_SIGHT_CJK=/(寺|神社|神宮|公園|博物館|美術館|城|庭園|塔|タワー|宮|橋|市場|動物園|水族館|劇場|寺院|广场|故宫|博物馆|公园|궁|사찰|공원|박물관|미술관)/;
var WIKI_SKIP_KIND=/^(city|adm1st|adm2nd|adm3rd|country|event|railwaystation|airport|edu)/;
var WIKI_SIGHT=/\b(museu|museo|museum|igreja|iglesia|church|catedral|cathedral|basílica|basilica|capela|capilla|templo|temple|santuário|santuario|shrine|praça|plaza|square|parque|park|jardim|jard[ií]n|garden|mirante|mirador|viewpoint|teatro|theat|castelo|castillo|castle|palácio|palacio|palace|mercado|market|monumento|monument|torre|tower|ponte|puente|bridge|praia|playa|beach|forte|fuerte|fort|centro histórico|old town|zool|aquário|acuario|aquarium|galeria|galería|gallery|biblioteca|library|capitólio|capitolio|capitol|estádio|estadio|stadium|convento|monastery|mosteiro|monasterio|ruínas|ruinas|ruins|cerro|morro|hill|lago|lake|cachoeira|cascada|waterfall|landmark)\b/i;
// Passeios famosos num raio de 10 km, pelo Wikidata: só tipos de lugar turísticos, ordenados pelo
// número de idiomas com artigo (quanto mais, mais conhecido). Em cidades densas a busca por
// proximidade da Wikipédia só alcança ~1 km; esta consulta cobre a cidade inteira.
var SIGHT_TYPES=['Q570116','Q33506','Q207694','Q16970','Q2977','Q44539','Q845945','Q5393308','Q160742','Q44613','Q32815','Q34627','Q22698','Q174782','Q4989906','Q12518','Q1440300','Q23413','Q16560','Q839954','Q1107656','Q167346','Q43501','Q2281788','Q24354','Q153562','Q12280','Q57821','Q1081138','Q5003624','Q179700','Q132510','Q40080','Q34038','Q35509','Q15243209','Q697295','Q108325','Q56242215','Q1370598','Q24398318','Q17350442','Q3329412','Q1060829','Q2319498','Q1785071','Q811165'];
async function wikidataSights(lat,lon,langs){
  var labelLangs=['pt','en'].concat(langs.filter(function(l){return l!=='pt'&&l!=='en';})).join(',');
  var q='SELECT ?item ?label ?desc ?coord ?links ?pt ?en ?img WHERE { SERVICE wikibase:around { ?item wdt:P625 ?coord . bd:serviceParam wikibase:center "Point('+Number(lon)+' '+Number(lat)+')"^^geo:wktLiteral . bd:serviceParam wikibase:radius "10" . } '+
    '?item wdt:P31 ?t . VALUES ?t { '+SIGHT_TYPES.map(function(x){return 'wd:'+x;}).join(' ')+' } ?item wikibase:sitelinks ?links . FILTER(?links >= 8) '+
    'OPTIONAL { ?pt schema:about ?item ; schema:isPartOf <https://pt.wikipedia.org/> } OPTIONAL { ?en schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> } OPTIONAL { ?item wdt:P18 ?img } '+
    'SERVICE wikibase:label { bd:serviceParam wikibase:language "'+labelLangs+'". ?item rdfs:label ?label . ?item schema:description ?desc } } ORDER BY DESC(?links) LIMIT 40';
  var ctl=typeof AbortController==='function'?new AbortController():null,timer=setTimeout(function(){if(ctl)ctl.abort();},9000);
  try{
    var r=await fetch('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(q),{headers:{Accept:'application/sparql-results+json'},signal:ctl?ctl.signal:undefined});
    if(!r.ok)return [];var rows=((await r.json()).results||{}).bindings||[];
  }catch(e){return [];}finally{clearTimeout(timer);}
  var seen={};
  return rows.map(function(b){
    var m=/Point\(([-\d.]+) ([-\d.]+)\)/.exec((b.coord||{}).value||'');if(!m)return null;
    var id=(b.item||{}).value;if(seen[id])return null;seen[id]=true;
    var plat=Number(m[2]),plon=Number(m[1]),url=(b.pt||b.en||{}).value||id,useLang=b.pt?'pt':(b.en?'en':'');
    var label=(b.label||{}).value||'';if(!label||/^Q\d+$/.test(label))return null;
    return {title:label,original:label,lang:useLang||'pt',langName:useLang?WIKI_NAMES[useLang]:'no Wikidata',description:(b.desc||{}).value||'',rawDesc:(b.desc||{}).value||'',
      url:url,lat:plat,lon:plon,km:distanceKm(lat,lon,plat,plon),kind:'landmark',sight:true,famous:Number((b.links||{}).value)||0,
      thumb:b.img&&b.img.value?b.img.value.replace(/^http:/,'https:')+'?width=120':''};
  }).filter(Boolean);
}
async function wikiNearby(lat,lon,langs){
  var famousPromise=wikidataSights(lat,lon,langs);
  var results=await Promise.all(langs.map(async function(lang){
    var u=new URL('https://'+lang+'.wikipedia.org/w/api.php');
    [['action','query'],['generator','geosearch'],['ggscoord',lat+'|'+lon],['ggsradius','10000'],['ggslimit','150'],['prop','coordinates|description|pageimages|langlinks'],['codistancefrompoint',lat+'|'+lon],['coprop','type'],['piprop','thumbnail'],['pithumbsize','160'],['lllang','pt'],['lllimit','1'],['format','json'],['origin','*']].forEach(function(p){u.searchParams.set(p[0],p[1]);});
    try{var r=await fetch(u.href);if(!r.ok)return [];var d=await r.json();}catch(e){return [];}
    return Object.values((d.query||{}).pages||{}).filter(function(p){return p.coordinates&&p.coordinates[0];}).map(function(p){
      var pt=lang!=='pt'&&p.langlinks&&p.langlinks[0]&&p.langlinks[0]['*'],c=p.coordinates[0];
      var title=pt||p.title,useLang=pt?'pt':lang;
      return {title:title,original:p.title,lang:useLang,langName:WIKI_NAMES[useLang]||('('+useLang+')'),description:useLang===lang?(p.description||''):'',rawDesc:p.description||'',
        url:'https://'+useLang+'.wikipedia.org/wiki/'+encodeURIComponent(title.replace(/ /g,'_')),lat:c.lat,lon:c.lon,km:(c.dist||0)/1000,kind:String(c.type||'').toLowerCase(),thumb:p.thumbnail&&p.thumbnail.source};
    });
  }));
  var famous=await famousPromise;
  var all=[],seen={};
  famous.forEach(function(p){if(WIKI_SKIP_DESC.test(p.description)||WIKI_SKIP.test(p.title))return;var key=p.title.toLowerCase();if(seen[key])return;seen[key]=true;all.push(p);});
  results.forEach(function(list){list.forEach(function(p){
    var key=p.title.toLowerCase();
    if(seen[key]||all.some(function(q){var d=q.famous?0.0015:0.0003;return Math.abs(q.lat-p.lat)<d&&Math.abs(q.lon-p.lon)<d;}))return;
    if(WIKI_SKIP_CJK.test(p.original)||WIKI_SKIP_CJK.test(p.rawDesc)||WIKI_SKIP.test(p.title)||WIKI_SKIP.test(p.original)||WIKI_SKIP_PAREN.test(p.title)||WIKI_SKIP_PAREN.test(p.original)||WIKI_SKIP_DESC.test(p.description)||WIKI_SKIP_DESC.test(p.rawDesc)||WIKI_SKIP_KIND.test(p.kind)||p.km<0.05&&!WIKI_SIGHT.test(p.title))return;
    var sightText=p.title+' '+p.original+' '+p.rawDesc;p.sight=WIKI_SIGHT.test(sightText)||WIKI_SIGHT_CJK.test(sightText);
    // Artigo só no idioma local (sem versão em português ou inglês): entra apenas se for passeio.
    if(p.lang!=='pt'&&p.lang!=='en'&&!p.sight)return;
    seen[key]=true;all.push(p);
  });});
  return all.sort(function(a,b){return ((b.famous||0)>0)-((a.famous||0)>0)||(b.famous||0)-(a.famous||0)||(b.sight-a.sight)||(a.km-b.km);});
}
