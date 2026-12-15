'use strict';
async function cloudRequest(path,options){
  var response=await fetch('/api/trips'+path,options);
  var result=await response.json();
  if(!response.ok)throw Error(result.error||'Falha ao sincronizar.');
  return result;
}
function cloudButton(parent,label,action){
  var button=document.createElement('button');button.type='button';button.textContent=label;
  button.onclick=async function(){
    button.disabled=true;
    try{await action();}catch(e){notify(e.message||'Nuvem indisponível.');}finally{button.disabled=false;}
  };
  parent.appendChild(button);
}
function mountCloudSave(trip){
  var area=document.getElementById('cloud-save');
  cloudButton(area,'Salvar na minha conta',async function(){
    var payload=JSON.parse(JSON.stringify(trip));delete payload.cloudRevision;
    var result=await cloudRequest('/'+encodeURIComponent(trip.id),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({trip:payload,revision:trip.cloudRevision||null})});
    trip.cloudRevision=result.revision;if(persist())notify('Cópia salva na sua conta.');
  });
}
function mountCloudList(){
  var area=document.getElementById('cloud-list');
  cloudButton(area,'Consultar viagens da minha conta',async function(){
    var list=await cloudRequest('');
    var results=area.querySelector('.cloud-results');results.textContent=list.length?'':'Nenhuma viagem na conta.';
    list.forEach(function(item){cloudButton(results,'Abrir '+item.title,async function(){
      var result=await cloudRequest('/'+encodeURIComponent(item.id)), t=result.trip;
      if(!restorePlace(t)||!Array.isArray(t.stops))throw Error('Destino incompatível.');
      var index=trips.findIndex(function(v){return v.id===t.id;});
      if(index>=0&&!confirm('Substituir a cópia deste navegador pela versão da conta?'))return;
      t.cloudRevision=result.revision;
      if(index>=0)trips[index]=t;else trips.push(t);
      persist();editor(t.id);
    });});
  });
}
