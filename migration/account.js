'use strict';
var accountToken=sessionStorage.getItem('tex.viagens.session')||'';
function accountStatus(message){document.getElementById('account-status').textContent=message;}
async function supabaseRequest(path,options){
  var request=Object.assign({},options),headers=Object.assign({'Content-Type':'application/json',apikey:supabaseConfig.key},request.headers);
  if(accountToken)headers.Authorization='Bearer '+accountToken;
  request.headers=headers;
  var response=await fetch(supabaseConfig.url+path,request);
  var body=await response.text(),result=body?JSON.parse(body):null;
  if(response.status===401){accountToken='';sessionStorage.removeItem('tex.viagens.session');throw Error('Entre novamente para sincronizar.');}
  if(!response.ok)throw Error(response.status===409?'Já existe uma versão na conta. Abra a cópia salva antes de alterar.': 'A consulta falhou. Confira o acesso e tente novamente.');
  return result;
}
var account=document.createElement('details');
account.className='quote-form';
account.innerHTML='<summary>Minha conta</summary><form><label>E-mail<input name="email" required type="email" autocomplete="username"></label><label>Senha<input name="password" required type="password" autocomplete="current-password"></label><button>Entrar</button> <button type="button" class="logout">Sair</button></form><p id="account-status" role="status"></p>';
document.querySelector('main').before(account);
accountStatus(accountToken?'Sessão neste dispositivo.':'Entre para sincronizar seus roteiros.');
account.querySelector('form').onsubmit=async function(e){
  e.preventDefault();
  try{
    var login=await supabaseRequest('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:this.elements.email.value.trim(),password:this.elements.password.value})});
    accountToken=login.access_token;sessionStorage.setItem('tex.viagens.session',accountToken);this.reset();accountStatus('Conta conectada.');
  }catch(err){accountStatus(err.message);}
};
account.querySelector('.logout').onclick=async function(){
  try{if(accountToken)await supabaseRequest('/auth/v1/logout?scope=local',{method:'POST'});}
  finally{accountToken='';sessionStorage.removeItem('tex.viagens.session');accountStatus('Sessão encerrada. Viagens locais continuam neste navegador.');}
};
cloudRequest=async function(path,options){
  if(!accountToken){account.open=true;account.scrollIntoView();throw Error('Entre em Minha conta para sincronizar.');}
  var table='/rest/v1/tex_viagens_trips',id=path.slice(1),filter='?id=eq.'+encodeURIComponent(id);
  if(!id)return supabaseRequest(table+'?select=id,title:trip->>title');
  if(!options){var rows=await supabaseRequest(table+filter+'&select=trip,revision');if(!rows.length)throw Error('Projeto não encontrado.');return rows[0];}
  var payload=JSON.parse(options.body),updating=!!payload.revision;
  var result=await supabaseRequest(table+(updating?filter+'&revision=eq.'+encodeURIComponent(payload.revision)+'&select=revision':'?select=revision'),{method:updating?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(updating?{trip:payload.trip}:{id:id,trip:payload.trip})});
  if(!result.length)throw Error('A versão mudou. Abra a cópia salva antes de alterar.');
  return result[0];
};
// This deployment enables only the independent, device-local assistant.
services=async function(){return {prices:false,openai:false,claude:false};};
