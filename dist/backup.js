'use strict';
// Links diretos quando a busca de preços dentro do app não está disponível,
// e cópia de segurança das viagens em arquivo (importante enquanto o login está desligado).
function outsideLinks(items,note){
  var box=document.createElement('div');box.className='outside-links';
  var p=document.createElement('p');p.className='note';p.textContent='Continue no site do buscador:'+(note?' '+note:'');box.appendChild(p);
  var row=document.createElement('div');row.className='row';box.appendChild(row);
  items.forEach(function(item){var a=document.createElement('a');a.className='btn outside';a.target='_blank';a.rel='noopener';a.href=item[1];a.textContent=item[0]+' ↗';row.appendChild(a);});
  return box;
}
// O Google Voos só preenche tudo sozinho com um trecho por link; por isso ida e volta são separados.
function flightLinks(from,to,start,end){
  function leg(a,b,date){return 'https://www.google.com/travel/flights?hl=pt-BR&curr=BRL&q='+encodeURIComponent('Flights to '+b.codes[0]+' from '+a.codes[0]+' on '+date+' oneway');}
  var list=[['Google Voos'+(end?' · ida':''),leg(from,to,start)]];
  if(end)list.push(['Google Voos · volta',leg(to,from,end)]);
  return list;
}
function hotelLinks(city,plan){
  var name=city.city+', '+city.country,people=Number(plan.people)||1;
  return [['Booking','https://www.booking.com/searchresults.pt-br.html?ss='+encodeURIComponent(name)+'&checkin='+encodeURIComponent(plan.start)+'&checkout='+encodeURIComponent(plan.end)+'&group_adults='+people+'&no_rooms=1'],
    ['Google Hotéis','https://www.google.com/travel/search?hl=pt-BR&q='+encodeURIComponent('hotéis em '+name)]];
}
// Mensagem do erro da busca. Sem login ligado, "Entre na sua conta" não teria como ser seguido.
function searchError(status,message){
  if(status===401&&!(typeof LOGIN_REQUIRED!=='undefined'&&LOGIN_REQUIRED))return 'Os preços dentro do app estão pausados enquanto o login está desligado.';
  return message||'Busca indisponível. Tente novamente.';
}

var BACKUP_APP='tex-viagens',BACKUP_MAX=20*1024*1024;
function backupText(){
  var list=liveTrips().map(function(t){var c=JSON.parse(JSON.stringify(t));delete c.cloudRevision;delete c.syncedAt;return c;});
  return JSON.stringify({app:BACKUP_APP,version:1,exportedAt:new Date().toISOString(),trips:list});
}
function downloadBackup(){
  var url=URL.createObjectURL(new Blob([backupText()],{type:'application/json'})),a=document.createElement('a');
  a.href=url;a.download='TEX-Viagens-backup-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(url);},60000);
}
function validBackupTrip(t){
  return !!t&&typeof t==='object'&&typeof t.id==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(t.id)&&typeof t.city==='string'&&
    typeof t.title==='string'&&!!t.title.trim()&&Array.isArray(t.stops)&&t.stops.every(function(s){return typeof s==='string';})&&!t.deleted&&!!restorePlace(t);
}
// Junta o arquivo com as viagens deste aparelho; na mesma viagem vale a alteração mais recente.
function restoreBackup(text){
  var data;try{data=JSON.parse(text);}catch(e){throw Error('Este arquivo não é um backup do TEX Viagens.');}
  if(!data||data.app!==BACKUP_APP||!Array.isArray(data.trips))throw Error('Este arquivo não é um backup do TEX Viagens.');
  var before=trips.slice(),out={added:0,updated:0,kept:0,skipped:0};
  data.trips.forEach(function(t){
    if(!validBackupTrip(t)){out.skipped++;return;}
    delete t.cloudRevision;delete t.syncedAt;
    var i=trips.findIndex(function(v){return v.id===t.id;});
    if(i<0){trips.push(t);out.added++;return;}
    if(trips[i].deleted||String(t.updatedAt||'')>String(trips[i].updatedAt||'')){
      t.cloudRevision=trips[i].cloudRevision;if(trips[i].deleted)t.updatedAt=new Date().toISOString();
      trips[i]=t;out.updated++;
    }else out.kept++;
  });
  current=null;
  if(!persist()){trips=before;throw Error('Não foi possível salvar neste aparelho. Nada foi alterado.');}
  return out;
}
function mountBackup(){
  var area=document.getElementById('backup');if(!area)return;
  var has=liveTrips().length>0;
  area.innerHTML='<h2>Cópia de segurança</h2><p class="note">Guarde suas viagens em um arquivo para não perdê-las ao limpar o navegador, ou para levá-las a outro aparelho. O arquivo contém seus roteiros, gastos e anotações.</p><div class="row"><button type="button" class="backup-save"'+(has?'':' disabled')+'>Baixar backup</button><button type="button" class="backup-open">Restaurar backup</button><input type="file" accept=".json,application/json" hidden aria-label="Arquivo de backup"></div><p class="backup-status note" role="status"></p>';
  var input=area.querySelector('input'),status=area.querySelector('.backup-status');
  area.querySelector('.backup-save').onclick=downloadBackup;
  area.querySelector('.backup-open').onclick=function(){input.click();};
  input.onchange=function(){
    var file=input.files[0];input.value='';if(!file)return;
    if(file.size>BACKUP_MAX){status.textContent='Arquivo grande demais para ser um backup do TEX Viagens.';return;}
    var reader=new FileReader();
    reader.onerror=function(){status.textContent='Não foi possível ler o arquivo.';};
    reader.onload=function(){
      try{
        var r=restoreBackup(String(reader.result)),parts=[];
        if(r.added)parts.push(r.added+(r.added>1?' viagens adicionadas':' viagem adicionada'));
        if(r.updated)parts.push(r.updated+(r.updated>1?' atualizadas':' atualizada'));
        if(r.kept)parts.push(r.kept+' já em dia neste aparelho');
        if(r.skipped)parts.push(r.skipped+' ignorada(s) por estarem incompletas');
        updateHero();saved();document.querySelector('.backup-status').textContent=parts.length?'Backup restaurado: '+parts.join(', ')+'.':'O arquivo não tem viagens.';
      }catch(e){status.textContent=e.message;}
    };
    reader.readAsText(file);
  };
}
