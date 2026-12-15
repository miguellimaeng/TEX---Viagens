'use strict';
function diaryPhoto(src) {
  return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src||'') ? '<img alt="Foto da chegada" src="'+src+'">' : '';
}
function arrivalTime(trip, date) {
  var zone = cities[trip.city].tz || (trip.city === 'lisboa' ? 'Europe/Lisbon' : trip.city === 'salvador' ? 'America/Bahia' : 'America/Sao_Paulo');
  return new Date(date).toLocaleString('pt-BR',{timeZone:zone});
}
function diaryDocument(trip, selected, photos, times) {
  var stops=trip.stops.map(function(name){return '<li>'+html(name)+'</li>';}).join('');
  var records=selected.map(function(r){
    return '<section><h3>'+html(r.place)+'</h3>'+(times?'<p>'+html(arrivalTime(trip,r.date))+'</p>':'')+
      (photos?diaryPhoto(r.photo):'')+'</section>';
  }).join('');
  return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+html(trip.title)+'</title><style>body{font:17px system-ui,sans-serif;color:#183930;max-width:680px;margin:auto;padding:24px}li,section{padding:8px}img{max-width:100%;border-radius:10px}</style><main><small>TEX VIAGENS</small><h1>'+html(trip.title)+'</h1><p>'+html(cities[trip.city].city)+'</p><h2>Roteiro</h2><ol>'+stops+'</ol>'+(records?'<h2>Diário de chegada</h2>'+records:'')+'</main></html>';
}
function mountDiary(trip) {
  var root=document.getElementById('diary'), records=trip.diary || (trip.diary=[]);
  root.innerHTML='<h2>Diário de chegada</h2>'+(trip.stops.length?'<form class="capture"><label>Parada<select name="place">'+trip.stops.map(function(s){return '<option>'+html(s)+'</option>';}).join('')+'</select></label><label>Foto da chegada<input type="file" accept="image/*" name="photo" required></label><button class="btn">Registrar chegada</button></form>':'<p>Adicione uma parada para registrar a chegada.</p>')+'<div class="entries"></div><details class="share"><summary>Compartilhar roteiro</summary><p>Escolha quais registros incluir no arquivo.</p><div class="choices"></div><label><input type="checkbox" name="photos"> Incluir fotos</label><label><input type="checkbox" name="times"> Incluir datas e horários</label><button type="button" class="send" hidden>Compartilhar pelo aparelho</button> <button class="download">Baixar roteiro para compartilhar</button></details>';
  function refresh(){
    root.querySelector('.entries').innerHTML=records.map(function(r){return '<figure>'+diaryPhoto(r.photo)+'<figcaption>'+html(r.place)+' · '+html(arrivalTime(trip,r.date))+'</figcaption></figure>';}).reverse().join('');
    root.querySelector('.choices').innerHTML=records.map(function(r,i){return '<label><input type="checkbox" value="'+i+'"> '+html(r.place)+' · '+html(arrivalTime(trip,r.date))+'</label>';}).join('');
  }
  refresh();
  var form=root.querySelector('.capture');
  if(form)form.onsubmit=function(e){
    e.preventDefault();
    var file=form.elements.photo.files[0];if(!file)return;
    var stopId=trip.stopIds[form.elements.place.selectedIndex],place=form.elements.place.value,date=new Date().toISOString(),button=form.querySelector('button');
    button.disabled=true;
    var url=URL.createObjectURL(file),img=new Image();
    function finish(){URL.revokeObjectURL(url);button.disabled=false;}
    img.onerror=function(){finish();notify('Foto incompatível. Escolha uma imagem JPEG ou PNG.');};
    img.onload=function(){
      try{
        var ratio=Math.min(1,800/Math.max(img.width,img.height)),canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
        var r={stopId:stopId,place:place,date:date,photo:canvas.toDataURL('image/jpeg',.72)};
        records.push(r);
        if(!persist()){records.pop();notify('Sem espaço para salvar a foto neste navegador.');return;}
        form.reset();refresh();mountTravelMode(trip);notify('Chegada registrada.');
      }catch(err){notify('Não foi possível registrar esta foto.');}finally{finish();}
    };img.src=url;
  };
  function selectedEntries(){
    return Array.from(root.querySelectorAll('.choices input:checked'),function(input){return records[Number(input.value)];});
  }
  var send=root.querySelector('.send');
  send.hidden=typeof navigator.share!=='function';
  send.onclick=async function(){
    var selected=selectedEntries(),photos=root.querySelector('[name=photos]').checked,times=root.querySelector('[name=times]').checked;
    send.disabled=true;
    try{
      var payload=diarySharePayload(trip,selected,photos,times);
      if(payload.files&&(!navigator.canShare||!navigator.canShare(payload))){
        notify('Para incluir as fotos neste aparelho, use Baixar roteiro para compartilhar.');return;
      }
      await navigator.share(payload);
    }catch(error){
      if(error.name!=='AbortError')notify('Compartilhamento indisponível. Use Baixar roteiro para compartilhar.');
    }finally{send.disabled=false;}
  };
  root.querySelector('.download').onclick=function(){
    var doc=diaryDocument(trip,selectedEntries(),root.querySelector('[name=photos]').checked,root.querySelector('[name=times]').checked);
    var url=URL.createObjectURL(new Blob([doc],{type:'text/html;charset=utf-8'}));
    var link=document.createElement('a');link.href=url;link.download='TEX-Viagens-roteiro.html';document.body.appendChild(link);link.click();link.remove();setTimeout(function(){URL.revokeObjectURL(url);},60000);
  };
}
function diarySharePayload(trip,selected,photos,times){
  var lines=[trip.title,cities[trip.city].city,'', 'Roteiro'];
  trip.stops.forEach(function(stop,i){lines.push((i+1)+'. '+stop);});
  var files=[];
  if(selected.length)lines.push('', 'Diário de chegada');
  selected.forEach(function(entry){
    var label=entry.place;
    if(times)label+=' · '+arrivalTime(trip,entry.date);
    if(photos&&entry.photo){
      if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(entry.photo))throw Error('Foto incompatível');
      var bytes=Uint8Array.from(atob(entry.photo.slice(entry.photo.indexOf(',')+1)),function(c){return c.charCodeAt(0);});
      var name='chegada-'+(files.length+1)+'.jpg';
      files.push(new File([bytes],name,{type:'image/jpeg'}));
      label+=' · '+name;
    }
    lines.push(label);
  });
  var payload={title:trip.title,text:lines.join('\n')};
  if(files.length)payload.files=files;
  return payload;
}
