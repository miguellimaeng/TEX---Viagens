'use strict';
var phraseLanguages={
  'pt-PT':'Português de Portugal','en-US':'Inglês','es-ES':'Espanhol','fr-FR':'Francês','ja':'Japonês','ar':'Árabe','zh':'Chinês','ko':'Coreano','it':'Italiano','de':'Alemão'
};
var phraseColumns=['pt-PT','en-US','es-ES','fr-FR','ja','ar','zh','ko','it','de'];
var phraseAlias={pt:'pt-PT',en:'en-US',es:'es-ES',fr:'fr-FR'};
function phraseKey(lang){var l=String(lang||'');return phraseAlias[l]||phraseAlias[l.split(/[-_]/)[0]]||(phraseColumns.indexOf(l.split(/[-_]/)[0])>=0?l.split(/[-_]/)[0]:l);}
var phraseBook=[
  ['Transporte','Onde fica a estação?','Onde fica a estação?','Where is the station?','¿Dónde está la estación?','Où se trouve la gare ?',"駅はどこですか？","أين المحطة؟","车站在哪里？","역이 어디에 있어요?","Dov'è la stazione?","Wo ist der Bahnhof?"],
  ['Transporte','Este ônibus vai para o centro?','Este autocarro vai para o centro?','Does this bus go downtown?','¿Este autobús va al centro?','Ce bus va-t-il au centre-ville ?',"このバスは中心街に行きますか？","هل تذهب هذه الحافلة إلى وسط المدينة؟","这辆公交车去市中心吗？","이 버스 시내로 가요?","Questo autobus va in centro?","Fährt dieser Bus ins Zentrum?"],
  ['Hospedagem','Tenho uma reserva.','Tenho uma reserva.','I have a reservation.','Tengo una reserva.','J’ai une réservation.',"予約しています。","لدي حجز.","我有预订。","예약했어요.","Ho una prenotazione.","Ich habe eine Reservierung."],
  ['Hospedagem','Posso deixar minha bagagem aqui?','Posso deixar aqui a minha bagagem?','Can I leave my luggage here?','¿Puedo dejar aquí mi equipaje?','Puis-je laisser mes bagages ici ?',"荷物を預かってもらえますか？","هل يمكنني ترك أمتعتي هنا؟","我可以把行李放在这里吗？","짐을 여기에 맡겨도 될까요?","Posso lasciare qui il mio bagaglio?","Kann ich mein Gepäck hier lassen?"],
  ['Restaurante','A conta, por favor.','A conta, por favor.','The bill, please.','La cuenta, por favor.','L’addition, s’il vous plaît.',"お会計をお願いします。","الحساب من فضلك.","请结账。","계산서 주세요.","Il conto, per favore.","Die Rechnung, bitte."],
  ['Restaurante','O que acompanha este prato?','Qual é o acompanhamento deste prato?','What comes with this dish?','¿Qué guarnición lleva este plato?','Quel est l’accompagnement de ce plat ?',"この料理には何が付いていますか？","ماذا يأتي مع هذا الطبق؟","这道菜配什么？","이 요리에는 뭐가 같이 나와요?","Cosa accompagna questo piatto?","Was ist bei diesem Gericht dabei?"]
];
function offlinePhrases(trip){
  var saved=trip.phrases||[];
  return saved.length?'<section><h2>Frases salvas</h2>'+saved.map(function(p){
    return '<article><small>'+html(phraseLanguages[p.lang]||p.lang)+'</small><p>'+html(p.pt)+'</p><strong>'+html(p.text)+'</strong></article>';
  }).join('')+'</section>':'';
}
function mountPhrases(trip){
  var box=document.getElementById('phrases'), saved=trip.phrases||(trip.phrases=[]);
  var languages=Object.keys(phraseLanguages);translationCodes.forEach(function(code){if(!languages.includes(code)&&!phraseAlias[code]&&!phraseLanguages[code])languages.push(code);});saved.forEach(function(p){if(!languages.includes(p.lang))languages.push(p.lang);});var labels=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['pt'],{type:'language'}):null;if(labels)languages=languages.filter(function(l,i){var name=labels.of(l);return phraseLanguages[l]||saved.some(function(p){return p.lang===l;})||(name!==l&&languages.findIndex(function(x){return labels.of(x)===name;})===i);});
  box.innerHTML='<h2>Frases de viagem</h2><details class="quote-form"><summary>Consultar frases</summary><label>Idioma<select class="phrase-language">'+languages.map(function(l){return '<option value="'+l+'">'+html(phraseLanguages[l]||(function(n){return n.charAt(0).toLocaleUpperCase('pt-BR')+n.slice(1);})(labels?labels.of(l):l))+'</option>';}).join('')+'</select></label><div class="phrase-list"></div><form><h3>Minha frase</h3><label>Em português<input name="pt" maxlength="260" required></label><label>No idioma selecionado<input name="translated" maxlength="260" required></label><button>Salvar minha frase</button></form></details>';
  var language=box.querySelector('select'), list=box.querySelector('.phrase-list'), form=box.querySelector('form');
  language.value=phraseKey(trip.phraseLanguage||(cities[trip.city].lang||(trip.city==='lisboa'?'pt-PT':'en-US')));if(!language.value)language.value='en-US';
  function rows(){
    var lang=language.value,col=2+phraseColumns.indexOf(phraseKey(lang));
    var items=(col>=2?phraseBook.filter(function(p){return p[col];}):[]).map(function(p){return {lang:lang,pt:p[1],text:p[col],category:p[0]};});
    saved.forEach(function(p){if(phraseKey(p.lang)===phraseKey(lang)&&!items.some(function(x){return same(x,p);}))items.push(p);});
    return items;
  }
  function same(a,b){return phraseKey(a.lang)===phraseKey(b.lang)&&a.pt===b.pt&&a.text===b.text;}
  function render(){
    list.innerHTML=rows().map(function(p,i){
      var isSaved=saved.some(function(s){return same(s,p);});
      return '<article class="offer"><small>'+html(p.category||'Minha frase')+'</small><p>'+html(p.pt)+'</p><h3 dir="auto" lang="'+language.value+'">'+html(p.text)+'</h3><div class="row">'+
        ('speechSynthesis' in window?'<button type="button" data-hear="'+i+'">Ouvir</button>':'')+
        '<button type="button" data-save="'+i+'" aria-pressed="'+isSaved+'">'+(isSaved?'Retirar do guia':'Salvar no guia')+'</button></div></article>';
    }).join('');
  }
  language.onchange=function(){trip.phraseLanguage=language.value;persist();render();};
  list.onclick=function(e){
    var h=e.target.getAttribute('data-hear'),s=e.target.getAttribute('data-save');
    if(h!==null){
      var phrase=rows()[Number(h)],voice=new SpeechSynthesisUtterance(phrase.text);
      voice.lang=phrase.lang;
      voice.onerror=function(event){if(event.error!=='interrupted'&&event.error!=='canceled')notify('Pronúncia indisponível neste aparelho.');};
      window.speechSynthesis.cancel();window.speechSynthesis.speak(voice);
    }
    if(s!==null){
      var choice=rows()[Number(s)],index=saved.findIndex(function(p){return same(p,choice);});
      if(index<0)saved.push(choice);else saved.splice(index,1);
      if(!persist()){if(index<0)saved.pop();else saved.splice(index,0,choice);}
      render();
    }
  };
  form.onsubmit=function(e){
    e.preventDefault();
    var p={lang:language.value,pt:form.elements.pt.value.trim(),text:form.elements.translated.value.trim()};
    if(!p.pt||!p.text)return;
    if(!saved.some(function(x){return same(x,p);})){saved.push(p);if(!persist()){saved.pop();return;}}
    form.reset();render();notify('Frase salva no guia.');
  };
  render();
}
