'use strict';
var availableServices;
async function services(){
  if(!availableServices)availableServices=serviceRequest('/api/services').catch(function(){availableServices=null;return {};});
  return availableServices;
}
async function serviceRequest(path,body){
  var options=body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{};
  var response=await fetch(path,options);
  var result=await response.json();
  if(!response.ok)throw Error(result.error||'Consulta indisponível.');
  return result;
}
async function mountPriceSearch(root,trip,refresh){
  var holder=root.querySelector('.live-prices');
  if(!(await services()).prices){
    mountFareCalendar(holder,trip,refresh);
    mountHotels(holder,trip,refresh);
    return;
  }
  holder.innerHTML='<details><summary>Buscar preços atualizados</summary><label>Aeroporto de origem (código de 3 letras)<input maxlength="3" placeholder="Ex.: FLN"></label><p>Usa as datas salvas em Planejamento. Passagens são consultadas para um adulto e hotéis para a quantidade de adultos do projeto.</p><button type="button">Passagens</button> <button type="button">Hotéis</button><div class="price-results" role="status"></div></details>';
  var results=holder.querySelector('.price-results'),generation=0;
  holder.querySelectorAll('button').forEach(function(button,index){
    button.onclick=async function(){
      var seq=++generation,plan=trip.plan||{},kind=index?'Hospedagem':'Passagem',origin=holder.querySelector('input').value.trim().toUpperCase();
      results.textContent='Consultando ofertas…';
      try{
        var found=await serviceRequest('/api/prices',{kind:kind,city:trip.city,start:plan.start,end:plan.end,people:plan.people||1,origin:origin});
        if(seq!==generation)return;
        results.textContent=found.offers.length?'Fonte: Google '+(index?'Hotéis':'Voos')+' · '+new Date(found.date).toLocaleString('pt-BR'):'Nenhuma oferta retornada para esta consulta.';
        found.offers.forEach(function(offer){
          var row=document.createElement('p');row.textContent=offer.name+' · '+money(offer.amount)+' '+found.unit+' ';
          if(found.canBudget){
            var save=document.createElement('button');save.textContent='Guardar cotação';save.onclick=function(){
              var q={kind:kind,provider:offer.name+' · Google '+(index?'Hotéis':'Voos')+' · '+[plan.start,plan.end].filter(Boolean).join(' a '),date:found.date,cents:Math.round(offer.amount*100),selected:false};
              trip.quotes.push(q);if(!persist()){trip.quotes.pop();return;}save.disabled=true;save.textContent='Salva';refresh();
            };row.appendChild(save);
          }
          results.appendChild(row);
        });
      }catch(error){if(seq===generation)results.textContent=error.message;}
    };
  });
}
async function mountRemoteAssistant(area,trip,context){
  var flags=await services(),buttons=area.querySelector('.remote-assistants'),answer=area.querySelector('.answer');
  ['openai','claude'].filter(function(key){return flags[key];}).forEach(function(key){
    var button=document.createElement('button');button.type='button';button.textContent='Enviar pergunta e resumo para '+(key==='openai'?'OpenAI':'Claude');
    button.onclick=async function(){
      if(!area.querySelector('.question').value.trim()){answer.textContent='Digite uma pergunta.';return;}
      button.disabled=true;answer.textContent='Consultando…';
      var question=area.querySelector('.question').value.trim();
      try{answer.textContent=(await serviceRequest('/api/assistant',{provider:key,context:context()})).answer;area.lastConsultation={question:question,answer:answer.textContent};}
      catch(error){answer.textContent=error.message;}finally{button.disabled=false;}
    };buttons.appendChild(button);
  });
  var save=area.querySelector('.keep-answer'),history=area.querySelector('.past-answers');
  function render(){history.textContent='';(trip.consultations||[]).forEach(function(c){var p=document.createElement('p');p.textContent=c.question+' — '+c.answer;history.appendChild(p);});}
  save.onclick=function(){
    var question=area.querySelector('.question').value.trim(),entry=area.lastConsultation;
    if(!entry||entry.question!==question||entry.answer!==answer.textContent){notify('Consulte o assistente antes de guardar a resposta.');return;}
    var list=trip.consultations||(trip.consultations=[]);if(list.includes(entry))return;list.push(entry);if(!persist()){list.pop();return;}render();notify('Consulta salva.');
  };render();
}

var amenityPt={'Free Wi-Fi':'Wi-Fi grátis','Wi-Fi':'Wi-Fi','Free breakfast':'Café da manhã grátis','Breakfast':'Café da manhã','Free parking':'Estacionamento grátis','Parking':'Estacionamento','Paid parking':'Estacionamento pago','Outdoor pool':'Piscina externa','Indoor pool':'Piscina coberta','Pool':'Piscina','Air conditioning':'Ar-condicionado','Beach access':'Acesso à praia','Bar':'Bar','Restaurant':'Restaurante','Pet-friendly':'Aceita animais','Kitchen in some rooms':'Cozinha em alguns quartos','Kitchen':'Cozinha','Fitness centre':'Academia','Fitness center':'Academia','Spa':'Spa','Airport shuttle':'Traslado do aeroporto','Room service':'Serviço de quarto','Laundry service':'Lavanderia','Accessible':'Acessível','Hot tub':'Banheira de hidromassagem','Business centre':'Centro de negócios','Kid-friendly':'Bom para crianças','Smoke-free property':'Proibido fumar'};
var amenityExtra={'Private bath':'Banheiro privativo','Parking ($)':'Estacionamento pago','Free parking':'Estacionamento grátis','Pet-friendly':'Aceita animais','Kitchen':'Cozinha','Kitchen in some rooms':'Cozinha em alguns quartos','Smoke-free property':'Proibido fumar','Room service':'Serviço de quarto','Accessible':'Acessível','Airport shuttle':'Transfer do aeroporto','Full-service laundry':'Lavanderia','Laundry':'Lavanderia','Fitness centre':'Academia','Fitness center':'Academia','Spa':'Spa','Hot tub':'Banheira de hidromassagem','Beach access':'Acesso à praia','Child-friendly':'Bom para crianças','Business centre':'Centro de negócios','Business center':'Centro de negócios','Wheelchair accessible':'Acessível para cadeira de rodas'};
var hotelTypePt={'hotel':'Hotel','vacation rental':'Casa de temporada','hostel':'Albergue','apartment':'Apartamento','guest house':'Pousada','bed and breakfast':'Pousada com café','resort':'Resort','motel':'Motel','inn':'Pousada'};
function ptAmenity(a){return amenityPt[a]||amenityExtra[a]||a;}
function ptHotelType(t){var k=String(t||'').toLowerCase();return hotelTypePt[k]||(k?k.charAt(0).toUpperCase()+k.slice(1):'');}
function ptRating(r){var n=Number(r);return Number.isFinite(n)?n.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1}):String(r);}
function mountHotels(holder,trip,refresh){
  var section=document.createElement('section');
  section.className='quote-form hotel-search';
  section.innerHTML='<h3>Hotéis em '+html(cities[trip.city].city)+'</h3><p class="note">Usa as datas e a quantidade de adultos de “Datas, viajantes e origem”. Preços do Google Hotéis.</p><button type="button" class="btn">Consultar hotéis</button><p class="hotel-status" role="status"></p><div class="hotel-results"></div>';
  holder.appendChild(section);
  var button=section.querySelector('button'),status=section.querySelector('.hotel-status'),output=section.querySelector('.hotel-results');
  function headers(){var h={'Content-Type':'application/json'};if(typeof accountToken!=='undefined'&&accountToken)h.Authorization='Bearer '+accountToken;return h;}
  function body(plan,token){return JSON.stringify({city:trip.city,place:cities[trip.city].city+', '+cities[trip.city].country,start:plan.start,end:plan.end,people:Number(plan.people)||1,token:token});}
  function stamp(d){return new Date(d).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});}
  function saveQuote(btn,name,totalCents,plan,data,extra){
    var key='hotel|'+name+'|'+(extra||'')+'|'+plan.start+'|'+plan.end+'|'+totalCents;
    if((trip.quotes||[]).some(function(q){return q.quoteKey===key;})){btn.disabled=true;btn.textContent='Cotação guardada';return;}
    btn.onclick=function(){
      trip.quotes.push({kind:'Hospedagem',provider:name+' · '+data.nights+(data.nights>1?' noites':' noite')+' · '+dateLabel(plan.start)+' a '+dateLabel(plan.end)+(extra?' · '+extra:'')+' · Google Hotéis',
        cents:totalCents,nights:data.nights,people:Number(plan.people)||1,url:'',source:'Google Hotéis',date:data.observed,selected:false,quoteKey:key});
      if(!persist()){trip.quotes.pop();return;}btn.disabled=true;btn.textContent='Cotação guardada';refresh();
    };
  }
  button.onclick=async function(){
    var plan=trip.plan||{};
    if(!plan.start||!plan.end||plan.end<=plan.start){status.textContent='Informe entrada e saída em “Datas, viajantes e origem”.';return;}
    button.disabled=true;status.textContent='Consultando o Google Hotéis…';output.textContent='';
    try{
      var response=await fetch('/api/hoteis',{method:'POST',headers:headers(),body:body(plan)});
      var data=await response.json();
      if(!response.ok)throw Error(searchError(response.status,data.error));
      if(!data.offers.length)output.appendChild(outsideLinks(hotelLinks(cities[trip.city],plan)));
      status.textContent=data.offers.length?data.offers.length+' hospedagens · '+data.nights+(data.nights>1?' noites':' noite')+' · '+data.people+(data.people>1?' adultos':' adulto')+' · Google Hotéis · consulta em '+stamp(data.observed):'Nenhuma hospedagem retornada para estas datas.';
      data.offers.forEach(function(o){
        var el=document.createElement('article');el.className='offer hotel';
        var meta=[ptHotelType(o.type),o.stars?o.stars+(o.stars>1?' estrelas':' estrela'):'',o.rating?'nota '+ptRating(o.rating)+(o.reviews?' ('+o.reviews.toLocaleString('pt-BR')+' avaliações)':''):''].filter(Boolean).join(' · ');
        el.innerHTML='<small>'+html(meta||'Hospedagem')+'</small><h3>'+html(o.name)+'</h3>'+
          '<strong>'+money(o.totalCents/100)+' pela estadia</strong>'+
          '<p>'+money(o.perNightCents/100)+' por noite · '+data.nights+(data.nights>1?' noites':' noite')+'</p>'+
          '<p class="note">'+(o.estimated?'Total estimado: diária × noites (a fonte não informou o total). ':'')+(o.beforeTaxesCents&&o.beforeTaxesCents!==o.totalCents?'Sem impostos e taxas: '+money(o.beforeTaxesCents/100)+'. ':'Impostos e taxas incluídos quando informados pela fonte. ')+'</p>'+
          (o.amenities.length?'<p class="note">'+html(o.amenities.map(ptAmenity).join(' · '))+'</p>':'')+
          '<div class="row"><button type="button" class="save">Guardar cotação</button>'+(o.token?'<button type="button" class="vendors">Comparar vendedores</button>':'')+'</div><div class="vendor-list"></div>';
        saveQuote(el.querySelector('.save'),o.name,o.totalCents,plan,data);
        var v=el.querySelector('.vendors');
        if(v)v.onclick=async function(){
          var list=el.querySelector('.vendor-list');v.disabled=true;list.textContent='Consultando vendedores…';
          try{
            var r=await fetch('/api/hoteis',{method:'POST',headers:headers(),body:body(plan,o.token)});var d=await r.json();
            if(!r.ok)throw Error(d.error||'Consulta indisponível.');
            list.textContent=d.vendors.length?'':'O Google Hotéis não listou vendedores para este hotel.';
            d.vendors.forEach(function(x){
              var row=document.createElement('div');row.className='vendor';
              row.innerHTML='<span><b>'+html(x.source)+'</b>'+(x.official?' · site oficial':'')+'<br>'+money(x.totalCents/100)+' pela estadia'+(x.estimated?' (estimado)':'')+(x.beforeTaxesCents&&x.beforeTaxesCents!==x.totalCents?' · sem taxas '+money(x.beforeTaxesCents/100):'')+'</span><button type="button">Guardar</button>';
              saveQuote(row.querySelector('button'),o.name,x.totalCents,plan,d,x.source);list.appendChild(row);
            });
          }catch(err){list.textContent=err.message;v.disabled=false;}
        };
        output.appendChild(el);
      });
    }catch(error){status.textContent=error instanceof TypeError||error instanceof SyntaxError?'Sem resposta da busca. Verifique a internet e tente novamente.':error.message;output.textContent='';output.appendChild(outsideLinks(hotelLinks(cities[trip.city],plan)));}finally{button.disabled=false;}
  };
}
