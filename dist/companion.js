'use strict';
var ocrLibrary;
function loadOcr(){
  if(!ocrLibrary)ocrLibrary=new Promise(function(resolve,reject){
    var script=document.createElement('script');
    script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    script.onload=function(){resolve(window.Tesseract);};
    script.onerror=function(){ocrLibrary=null;reject(Error('Não foi possível carregar a leitura de imagem.'));};
    document.head.appendChild(script);
  });
  return ocrLibrary;
}
function mountCompanion(trip){
  var area=document.getElementById('companion');
  area.innerHTML='<h2>Tradutor</h2><details class="quote-form"><summary>Traduzir texto ou foto</summary><label>Idioma do original<select name="from"></select></label><label>Traduzir para<select name="to"></select></label><label>Fotografar ou escolher imagem<input class="ocr-file" type="file" accept="image/*" capture="environment"></label><img class="ocr-preview" hidden alt="Imagem selecionada"><label>Texto original<textarea class="original" rows="3" maxlength="3000"></textarea></label><p class="note">A leitura da imagem ocorre no aparelho. A tradução local depende do suporte do navegador.</p><button class="translate">Traduzir no aparelho</button><button type="button" class="online">Traduzir online com MyMemory</button><p class="note">A tradução online envia o texto digitado ou extraído da foto ao MyMemory.</p><p class="translated" role="status"></p><button class="save-translation" hidden>Guardar tradução no guia</button></details>'+
    '<h2>Assistente da viagem</h2><details class="quote-form"><summary>Consultar meu projeto</summary><label>Pergunta<textarea class="question" rows="2" placeholder="Como organizar minhas paradas?"></textarea></label><button class="ask">Consultar IA do navegador</button><div class="remote-assistants"></div><p class="answer" role="status"></p><button class="keep-answer">Guardar resposta no projeto</button><div class="past-answers"></div><button class="copy-context">Copiar pergunta e resumo para outro assistente</button></details>';
  var source=area.querySelector('select'),original=area.querySelector('.original'),output=area.querySelector('.translated'),save=area.querySelector('.save-translation'),rev=0;
  var target=area.querySelector('[name=to]');
  var langNames=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['pt'],{type:'language'}):null;
  var localLang=cities[trip.city].lang||'pt';
  var codes=Array.from(new Set(translationCodes.concat(localLang||'en'))).filter(Boolean);
  codes.map(function(code){return [code,langNames?langNames.of(code):code];}).filter(function(row,i,all){return (row[1]!==row[0]||row[0]===localLang)&&all.findIndex(function(x){return x[1]===row[1];})===i;}).map(function(row){return [row[0],row[1].charAt(0).toUpperCase()+row[1].slice(1)];}).sort(function(a,b){return a[1].localeCompare(b[1]);}).forEach(function(row){
    source.add(new Option(row[1],row[0]));target.add(new Option(row[1],row[0]));
  });
  source.value=localLang||'en';target.value=source.value==='pt'?'en':'pt';
  target.onchange=invalidate;
  function invalidate(){rev++;save.hidden=true;output.textContent='';}
  original.oninput=invalidate;source.onchange=invalidate;
  area.querySelector('.ocr-file').onchange=async function(){
    var file=this.files[0];invalidate();if(!file)return;
    if(file.size>15000000){output.textContent='Escolha uma imagem de até 15 MB.';return;}
    var seq=rev,preview=area.querySelector('.ocr-preview'),url=URL.createObjectURL(file);
    preview.onload=preview.onerror=function(){URL.revokeObjectURL(url);};preview.src=url;preview.hidden=false;
    var worker;original.value='';output.textContent='Lendo a imagem…';
    try{
      if(!ocrModels[source.value]){output.textContent='Leitura de imagem indisponível neste idioma. Digite o texto para traduzir.';return;}var lib=await loadOcr();worker=await lib.createWorker(ocrModels[source.value]);
      var result=await worker.recognize(file);if(seq!==rev)return;
      original.value=result.data.text.trim();output.textContent=original.value?'Confira o texto e toque em Traduzir.':'Nenhum texto reconhecido.';
    }catch(e){if(seq===rev)output.textContent='Leitura indisponível. Você pode digitar o texto.';}finally{if(worker)await worker.terminate();}
  };
  area.querySelector('.translate').onclick=async function(){
    invalidate();var seq=rev,txt=original.value.trim(),translator;
    if(!txt){output.textContent='Digite o texto ou escolha uma foto.';return;}
    var lang=source.value;
    if(lang===target.value){output.textContent=txt;save.hidden=source.value!=='pt'&&target.value!=='pt';return;}
    var known=target.value==='pt'&&['en','fr','es'].includes(lang)&&phraseBook.find(function(p){return p[({en:3,es:4,fr:5})[lang]].toLowerCase()===txt.toLowerCase();});
    try{
      if(known){output.textContent=known[1];save.hidden=source.value!=='pt'&&target.value!=='pt';return;}
      if(!window.Translator)throw Error();
      output.textContent='Preparando tradução…';translator=await window.Translator.create({sourceLanguage:lang,targetLanguage:target.value});
      var result=await translator.translate(txt);if(seq===rev){output.textContent=result;save.hidden=source.value!=='pt'&&target.value!=='pt';}
    }catch(e){if(seq===rev)output.textContent='Tradução automática indisponível para este idioma neste navegador. O catálogo de frases funciona abaixo.';}finally{if(translator)translator.destroy();}
  };
  area.querySelector('.online').onclick=async function(){
    invalidate();var seq=rev,txt=original.value.trim(),from=source.value,to=target.value;
    if(!txt){output.textContent='Digite o texto ou escolha uma foto.';return;}
    if(from===to){output.textContent=txt;save.hidden=source.value!=='pt'&&target.value!=='pt';return;}
    if(new Blob([txt]).size>500){output.textContent='Divida o texto em trechos de até 500 bytes para a tradução online.';return;}
    output.textContent='Traduzindo…';
    try{
      var url=new URL('https://api.mymemory.translated.net/get');url.searchParams.set('q',txt);url.searchParams.set('langpair',from+'|'+to);
      var response=await fetch(url.href,{credentials:'omit',referrerPolicy:'no-referrer'});var data=await response.json();
      if(seq!==rev)return;
      if(Number(data.responseStatus)===429||/YOU USED ALL AVAILABLE FREE TRANSLATIONS/i.test(String((data.responseData||{}).translatedText||''))){var q=Error('quota');q.quota=true;throw q;}
      if(!response.ok||Number(data.responseStatus)!==200||!data.responseData||!data.responseData.translatedText)throw Error();
      output.textContent=data.responseData.translatedText;save.hidden=source.value!=='pt'&&target.value!=='pt';
    }catch(e){if(seq===rev)output.textContent=e&&e.quota?'O serviço gratuito de tradução atingiu o limite de hoje nesta rede. Use “Traduzir no aparelho”, as frases prontas abaixo ou tente de novo amanhã (ou em outra rede, como os dados do celular).':'Tradução online indisponível para este par agora. Tente a tradução no aparelho.';}
  };
  save.onclick=function(){
    var entry={lang:source.value==='pt'?target.value:source.value,pt:source.value==='pt'?original.value:output.textContent,text:source.value==='pt'?output.textContent:original.value,from:source.value,to:target.value};
    trip.phrases=trip.phrases||[];trip.phrases.push(entry);
    if(!persist()){trip.phrases.pop();return;}mountPhrases(trip);save.hidden=true;notify('Tradução salva.');
  };
  function context(){return 'Viagem: '+cities[trip.city].city+'\nRoteiro: '+trip.stops.join(' → ')+'\nMeta: '+money(trip.goal)+'\nCotações manuais: '+(trip.quotes||[]).map(function(q){return q.provider+' '+money(q.cents/100);}).join(', ')+'\nGastos registrados: '+money(spentCents(trip)/100)+'\nPergunta: '+area.querySelector('.question').value.trim();}
  var answer=area.querySelector('.answer');
  area.querySelector('.copy-context').onclick=async function(){var txt=context();try{await navigator.clipboard.writeText(txt);notify('Resumo copiado.');}catch(e){answer.textContent=txt;}};
  area.querySelector('.ask').onclick=async function(){
    var session;if(!area.querySelector('.question').value.trim()){answer.textContent='Escreva uma pergunta.';return;}
    var question=area.querySelector('.question').value.trim();this.disabled=true;
    try{
      if(!window.LanguageModel)throw Error();
      answer.textContent='Preparando o assistente…';session=await window.LanguageModel.create();
      answer.textContent=await session.prompt('Responda em português usando o projeto abaixo. Indique os dados ausentes e não invente preços ou horários.\n'+context());area.lastConsultation={question:question,answer:answer.textContent};
    }catch(e){answer.textContent='IA local indisponível neste navegador. Você pode copiar a pergunta com o resumo para usar na sua conta do ChatGPT ou Claude.';}finally{if(session)session.destroy();this.disabled=false;}
  };
  mountRemoteAssistant(area,trip,context);
}
