'use strict';

function sourceLink(value) {
  try {
    var url = new URL(value);
    return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch (error) { return ''; }
}

function quoteTotal(quotes) {
  return quotes.reduce(function(total, quote) {
    return total + (quote.selected ? quote.cents : 0);
  }, 0) / 100;
}

function chooseQuote(quotes, choice) {
  var selected = !choice.selected;
  quotes.forEach(function(quote) {
    if (quote.kind === choice.kind) quote.selected = quote === choice && selected;
  });
}

function mountPlanning(trip) {
  var root = document.getElementById('planning');
  var city = cities[trip.city];
  var quotes = trip.quotes || (trip.quotes = []);
  var links = trip.stops.slice(1).map(function(stop, index) {
    var previous = trip.stops[index];
    return '<li><button type="button" data-leg="'+index+'">'+html(previous)+' → '+html(stop)+'<small>'+routeModes[savedMode(trip,index)].label+'</small></button></li>';
  });
  var legs = document.getElementById('legs');
  legs.innerHTML = links.length ? '<h2>Percursos do roteiro</h2><p class="note">Selecione um trecho para ver o percurso no mapa.</p><ol class="walks">'+links.join('')+'</ol><div id="leg-view"></div>' : '';
  root.innerHTML = '<h2>Passagens e hotéis</h2><p class="note">Compare os preços e marque os que quer usar no orçamento.</p>' +
    '<div id="passagens" class="live-prices"></div><div class="compare"></div><div id="offers"></div><details class="quote-form"><summary>Adicionar cotação manual</summary><form>' +
    '<label>Categoria<select name="kind"><option>Passagem</option><option>Hospedagem</option></select></label>' +
    '<label>Oferta e fornecedor<input name="provider" maxlength="160" placeholder="Ex.: Hotel no Centro · site oficial" required></label>' +
    '<label>Valor total do grupo (R$)<input name="amount" type="number" step=".01" min=".01" max="999999999" required></label>' +
    '<label>Link da oferta (opcional)<input name="url" type="url" placeholder="https://"></label>' +
    '<button class="btn">Salvar cotação</button></form></details><p class="quote-total" id="quote-total"></p>';
  if (links.length) bindRouteMap(legs, trip, city);
  var offers = root.querySelector('#offers');
  function render() {
    var summary=root.querySelector('.compare');summary.textContent='';
    ['Passagem','Hospedagem'].forEach(function(kind){
      var values=quotes.filter(function(q){return q.kind===kind && q.cents>0;}).sort(function(a,b){return a.cents-b.cents;});
      if(values.length<2)return;
      var p=document.createElement('p');p.textContent=kind+' · Menor valor salvo: '+money(values[0].cents/100)+' ('+values[0].provider+'). Diferença para o maior: '+money((values[values.length-1].cents-values[0].cents)/100)+'. Confira as datas e condições de cada oferta.';summary.appendChild(p);
    });
    offers.innerHTML = quotes.map(function(q,index) {
      var url = sourceLink(q.url);
      return '<article class="offer"><small>'+html(q.kind)+' · '+html(new Date(q.date).toLocaleDateString('pt-BR'))+'</small>' +
        '<h3>'+html(q.provider)+'</h3><strong>'+money(q.cents/100)+'</strong><div class="row">' +
        '<button type="button" data-choice="'+index+'" aria-pressed="'+q.selected+'">'+
        (q.selected?'Retirar do orçamento':'Usar no orçamento')+'</button>' +
        (url?'<details><summary>Fonte da cotação</summary><p>'+html(new URL(url).hostname)+'</p></details>':'')+'</div></article>';
    }).join('');
    var chosen=quotes.filter(function(q){return q.selected;}),spent=typeof spentCents==='function'?spentCents(trip)/100:0;
    root.querySelector('#quote-total').innerHTML='<span>Planejado (cotações escolhidas): <b>'+money(quoteTotal(quotes))+'</b></span>'+
      (chosen.length?'<small>'+chosen.map(function(q){return html(q.kind)+' '+money(q.cents/100);}).join(' + ')+'</small>':'<small>Escolha uma passagem e uma hospedagem com “Usar no orçamento”.</small>')+
      '<span>Gasto real registrado: <b>'+money(spent)+'</b></span>'+(trip.goal>0?'<span>Meta: <b>'+money(trip.goal)+'</b> · '+(quoteTotal(quotes)>trip.goal?'planejado acima da meta em '+money(quoteTotal(quotes)-trip.goal):'dentro da meta')+'</span>':'');
  }
  offers.onclick=function(event) {
    var index=event.target.getAttribute('data-choice');
    if(index===null)return;
    chooseQuote(quotes, quotes[Number(index)]);
    persist();
    render();
  };
  var form=root.querySelector('details.quote-form form');
  form.onsubmit=function(event) {
    event.preventDefault();
    var fields=form.elements;
    var provider=fields.provider.value.trim(), raw=fields.url.value.trim();
    if(!provider){notify('Informe o nome da oferta.');return;}
    if(raw && !sourceLink(raw)){notify('Use um link http ou https válido.');return;}
    var cents=Math.round(Number(fields.amount.value)*100);
    if(!(cents>0 && cents<=99999999900))return;
    quotes.push({kind:fields.kind.value,provider:provider,url:sourceLink(raw),cents:cents,
      selected:false,date:new Date().toISOString()});
    persist();form.reset();form.closest('details').open=false;render();
  };
  render();
  mountPriceSearch(root,trip,render);
}
