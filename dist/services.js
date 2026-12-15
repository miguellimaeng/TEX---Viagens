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

function mountHotels(holder,trip,refresh){
  var section=document.createElement('section');
  section.className='quote-form';
  section.innerHTML='<h3>Hotéis em '+html(cities[trip.city].city)+'</h3><p>Use as datas e a quantidade de adultos salvas no planejamento.</p><button type="button">Consultar hotéis</button><div role="status"></div>';
  holder.appendChild(section);
  var button=section.querySelector('button'),output=section.querySelector('[role=status]');
  button.onclick=async function(){
    var plan=trip.plan||{};
    if(!plan.start||!plan.end||plan.end<=plan.start){output.textContent='Informe entrada e saída em Datas, viajantes e origem.';return;}
    button.disabled=true;output.textContent='Consultando hospedagens…';
    try{
      var headers={'Content-Type':'application/json'};
      if(typeof accountToken!=='undefined'&&accountToken)headers.Authorization='Bearer '+accountToken;
      var response=await fetch('/api/hoteis',{method:'POST',headers:headers,body:JSON.stringify({city:trip.city,place:cities[trip.city].city+", "+cities[trip.city].country,start:plan.start,end:plan.end,people:Number(plan.people)||1})});
      var data=await response.json();
      if(!response.ok)throw Error(data.error||'Consulta indisponível.');
      output.textContent=data.offers.length?'Google Hotéis · valor total pela estadia':'Nenhuma oferta retornada para estas datas.';
      data.offers.forEach(function(offer){
        var row=document.createElement('article'),save=document.createElement('button');
        row.className='offer';row.textContent=offer.name+' · '+money(offer.amount)+' ';
        save.type='button';save.textContent='Guardar cotação';
        save.onclick=function(){
          trip.quotes.push({kind:'Hospedagem',provider:offer.name+' · '+plan.start+' a '+plan.end,cents:Math.round(offer.amount*100),date:new Date().toISOString(),selected:false});
          if(!persist()){trip.quotes.pop();return;}save.disabled=true;save.textContent='Salva';refresh();
        };
        row.appendChild(save);output.appendChild(row);
      });
    }catch(error){output.textContent=error.message;}finally{button.disabled=false;}
  };
}
