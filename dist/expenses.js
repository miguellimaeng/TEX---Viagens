'use strict';
function spentCents(trip){
  return (trip.expenses||[]).reduce(function(total,item){return total+item.paidCents;},0);
}
function showExpenseBalance(trip){
  var total=spentCents(trip);
  var remaining=Math.round((trip.goal||0)*100)-total;
  var box=document.querySelector('#expenses .expense-balance');
  box.textContent='Gasto real: '+money(total/100);
  if(trip.goal>0)box.textContent+=(remaining<0?' · Acima da meta: ':' · Saldo da meta: ')+money(Math.abs(remaining)/100);
}
function mountExpenses(trip){
  var root=document.getElementById('expenses');
  var entries=trip.expenses||(trip.expenses=[]);
  root.innerHTML='<h2>Gastos da viagem</h2><p class="expense-balance" aria-live="polite"></p><details class="quote-form"><summary>Registrar gasto</summary><form>'+
    '<label>Descrição<input name="description" required maxlength="100" placeholder="Ex.: Almoço no Centro"></label>'+
    '<label>Parada<select name="stop"><option value="">Gasto geral da viagem</option>'+trip.stops.map(function(name,i){return '<option value="'+html(trip.stopIds[i])+'">'+(i+1)+'. '+html(name)+'</option>';}).join('')+'</select></label>'+
    '<label>Moeda<select name="currency"><option value="BRL">Real (BRL)</option><option value="EUR">Euro (EUR)</option></select></label>'+
    '<label>Valor pago<input name="amount" type="number" min=".01" max="99999999" step=".01" required></label>'+
    '<label class="exchange">Conversão usada (R$ por unidade da moeda)<input name="rate" type="number" min=".000001" max="999" step="any"></label>'+
    '<button class="btn">Salvar gasto</button></form></details><div class="expense-history"></div>';
  var form=root.querySelector('form'), fields=form.elements;
  function currencyChanged(){
    var euro=fields.currency.value!=='BRL';
    root.querySelector('.exchange').hidden=!euro;
    fields.rate.required=euro;
    fields.rate.disabled=!euro;
  }
  var code=cities[trip.city].iso&&worldData.regions[cities[trip.city].iso][2];
  if(code&&code!=='EUR'&&code!=='BRL')fields.currency.add(new Option(code,code));
  fields.currency.value=code||(trip.city==='lisboa'?'EUR':'BRL');
  fields.currency.onchange=currencyChanged;
  currencyChanged();
  function render(){
    showExpenseBalance(trip);
    root.querySelector('.expense-history').innerHTML=entries.map(function(item,i){
      return '<article class="offer"><small>'+html(item.stopName||'Gasto geral')+' · '+html(arrivalTime(trip,item.date))+'</small><h3>'+html(item.description)+'</h3><strong>'+money(item.paidCents/100)+'</strong>'+
      (item.currency!=='BRL'?'<p>'+html(item.currency)+' '+(item.originalCents/100).toFixed(2).replace('.',',')+' · câmbio informado '+html(String(item.rate))+'</p>':'')+
      '<div class="row"><button type="button" data-expense="'+i+'">Excluir gasto</button></div></article>';
    }).reverse().join('');
  }
  form.onsubmit=function(e){
    e.preventDefault();
    var original=Math.round(Number(fields.amount.value)*100);
    var rate=fields.currency.value!=='BRL'?Number(fields.rate.value):1;
    var description=fields.description.value.trim();
    if(!description||!isFinite(original)||!isFinite(rate)||original<=0||rate<=0)return;
    var index=trip.stopIds.indexOf(fields.stop.value);
    entries.push({description:description,currency:fields.currency.value,originalCents:original,rate:rate,
      paidCents:Math.round(original*rate),stopId:fields.stop.value,stopName:index<0?'':trip.stops[index],date:new Date().toISOString()});
    if(!persist()){entries.pop();return;}
    fields.description.value='';fields.amount.value='';root.querySelector('details').open=false;
    render();notify('Gasto registrado.');
  };
  root.querySelector('.expense-history').onclick=function(e){
    var id=e.target.getAttribute('data-expense');
    if(id===null||!window.confirm('Excluir este gasto do total da viagem?'))return;
    var item=entries.splice(Number(id),1)[0];
    if(!persist())entries.splice(Number(id),0,item);
    render();
  };
  render();
}
