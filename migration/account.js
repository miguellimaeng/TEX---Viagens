'use strict';
// Conta, tela de login e sincronização automática com o Supabase.
// Carregado antes de planning.js, world.js e app.js (ver migration/build.mjs).
// Login: ligado no site oficial (produção) e desligado nas versões de teste, que já são protegidas pela Vercel.
var LOGIN_REQUIRED=!!(typeof supabaseConfig!=='undefined'&&supabaseConfig.loginRequired);
var AUTH_KEY='tex.viagens.auth', LEGACY_TRIPS='tex-viagens.v1';
var accountToken='', accountUser=null, authStore=null, authSession=null;
var syncTimer=null, syncRunning=false, syncAgain=false, syncState={status:'idle',at:null,error:''};

function storageArea(name){try{var s=window[name];s.setItem('tex.test','1');s.removeItem('tex.test');return s;}catch(e){return null;}}
function readAuth(){
  var stores=[storageArea('localStorage'),storageArea('sessionStorage')];
  for(var i=0;i<stores.length;i++){
    var s=stores[i];if(!s)continue;
    try{var data=JSON.parse(s.getItem(AUTH_KEY)||'null');
      if(data&&data.access_token&&data.refresh_token&&data.user&&data.user.id)return {store:s,data:data};
    }catch(e){}
  }
  return null;
}
function writeAuth(data,remember){
  var local=storageArea('localStorage'),session=storageArea('sessionStorage');
  if(local)local.removeItem(AUTH_KEY);if(session)session.removeItem(AUTH_KEY);
  authStore=remember?local:session;authSession=data;
  if(authStore)authStore.setItem(AUTH_KEY,JSON.stringify(data));
  accountToken=data.access_token;accountUser=data.user;
}
function clearAuth(){
  [storageArea('localStorage'),storageArea('sessionStorage')].forEach(function(s){if(s)s.removeItem(AUTH_KEY);});
  try{sessionStorage.removeItem('tex.viagens.session');}catch(e){}
  accountToken='';accountUser=null;authSession=null;authStore=null;
}
function sessionFrom(result){
  return {access_token:result.access_token,refresh_token:result.refresh_token,
    expires_at:result.expires_at||Math.floor(Date.now()/1000)+(result.expires_in||3600),
    user:{id:result.user.id,email:result.user.email}};
}
// Chave das viagens neste aparelho, separada por conta.
function tripStorageKey(){if(!LOGIN_REQUIRED)return LEGACY_TRIPS;return accountUser?LEGACY_TRIPS+':'+accountUser.id:'tex-viagens.visitante';}

function AuthError(kind,message){var e=Error(message);e.kind=kind;return e;}
async function rawSupabase(path,options){
  var request=Object.assign({},options||{});
  request.headers=Object.assign({'Content-Type':'application/json',apikey:supabaseConfig.key},request.headers);
  var response;
  try{response=await fetch(supabaseConfig.url+path,request);}
  catch(e){throw AuthError('network','Sem conexão com o servidor. Verifique a internet e tente novamente.');}
  var body=await response.text(),result=null;
  try{result=body?JSON.parse(body):null;}catch(e){}
  return {response:response,result:result};
}
function loginMessage(status,result){
  var code=(result&&(result.error_code||result.error||result.code))||'',text=(result&&(result.msg||result.error_description||result.message))||'';
  if(code==='invalid_credentials'||code==='invalid_grant'||/invalid login credentials/i.test(text))return 'E-mail ou senha incorretos. Confira e tente novamente.';
  if(code==='email_not_confirmed'||/email not confirmed/i.test(text))return 'Confirme seu e-mail pelo link enviado antes de entrar.';
  if(status===429||code==='over_request_rate_limit')return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.';
  if(status>=500)return 'O serviço de contas está indisponível agora. Tente novamente em instantes.';
  return 'Não foi possível entrar. Confira os dados e tente novamente.';
}
var refreshing=null;
async function refreshSession(){
  if(!authSession)throw AuthError('expired','Sua sessão expirou. Entre novamente.');
  if(!refreshing)refreshing=(async function(){
    var out=await rawSupabase('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:authSession.refresh_token})});
    if(!out.response.ok){
      if(out.response.status>=500)throw AuthError('network','O serviço de contas está indisponível agora. Tente novamente em instantes.');
      expireSession();throw AuthError('expired','Sua sessão expirou. Entre novamente.');
    }
    writeAuth(sessionFrom(out.result),authStore===storageArea('localStorage'));
  })().finally(function(){refreshing=null;});
  return refreshing;
}
async function supabaseRequest(path,options,retried){
  if(!authSession)throw AuthError('expired','Entre na sua conta para sincronizar.');
  if(authSession.expires_at*1000-Date.now()<60000)await refreshSession();
  var request=Object.assign({},options||{});
  request.headers=Object.assign({Authorization:'Bearer '+accountToken},request.headers);
  var out=await rawSupabase(path,request);
  if(out.response.status===401&&!retried){await refreshSession();return supabaseRequest(path,options,true);}
  if(out.response.status===401){expireSession();throw AuthError('expired','Sua sessão expirou. Entre novamente.');}
  if(!out.response.ok){var e=AuthError('http',out.response.status===409?'Já existe uma versão na conta.':'A sincronização falhou. Tente novamente.');e.status=out.response.status;throw e;}
  return out.result;
}

// ---------- Tela de login ----------
function loginScreen(message){
  var old=document.getElementById('login');if(old)old.remove();
  document.body.classList.add('locked');
  var theme=document.querySelector('meta[name=theme-color]');if(theme)theme.content='#eef1ef';
  var box=document.createElement('section');box.id='login';box.setAttribute('aria-label','Entrar no TEX Viagens');
  var remembered=storageArea('localStorage')&&storageArea('localStorage').getItem('tex.viagens.lastEmail')||'';
  box.innerHTML='<div class="login-card"><p class="login-brand">TEX <span>Viagens</span></p>'+
    '<h1>Boas-vindas de volta</h1><p class="login-sub">Entre para continuar planejando suas viagens.</p>'+
    '<form novalidate><label>E-mail<input name="email" type="email" autocomplete="username" inputmode="email" autocapitalize="off" spellcheck="false" required placeholder="voce@email.com"></label>'+
    '<label>Senha<span class="pass"><input name="password" type="password" autocomplete="current-password" required placeholder="Sua senha"><button type="button" class="show-pass" aria-label="Mostrar senha" aria-pressed="false">Mostrar</button></span></label>'+
    '<label class="remember"><input type="checkbox" name="remember" checked> Lembrar neste aparelho</label>'+
    '<p class="login-error" role="alert"></p><button class="login-submit">Entrar</button></form>'+
    '<div class="google-area" hidden><p class="login-or"><span>ou</span></p><button type="button" class="google-btn">'+GOOGLE_G+'<span>Entrar com Google</span></button></div>'+
    '<p class="login-foot">Seus roteiros ficam na sua conta e abrem em qualquer aparelho.</p></div>';
  document.body.appendChild(box);
  var form=box.querySelector('form'),f=form.elements,error=box.querySelector('.login-error'),submit=box.querySelector('.login-submit');
  if(remembered)f.email.value=remembered;
  error.textContent=message||'';
  (remembered?f.password:f.email).focus();
  box.querySelector('.show-pass').onclick=function(){var show=f.password.type==='password';f.password.type=show?'text':'password';this.textContent=show?'Ocultar':'Mostrar';this.setAttribute('aria-pressed',show);this.setAttribute('aria-label',show?'Ocultar senha':'Mostrar senha');};
  var googleArea=box.querySelector('.google-area');
  googleEnabled().then(function(on){if(on)googleArea.hidden=false;});
  box.querySelector('.google-btn').onclick=function(){
    try{sessionStorage.setItem('tex.viagens.oauthRemember',f.remember.checked?'1':'0');}catch(x){}
    this.disabled=true;this.querySelector('span').textContent='Abrindo o Google…';
    location.href=supabaseConfig.url+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(location.origin+location.pathname);
  };
  form.onsubmit=async function(e){
    e.preventDefault();
    var email=f.email.value.trim(),password=f.password.value;
    if(!email||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){error.textContent='Informe um e-mail válido.';f.email.focus();return;}
    if(!password){error.textContent='Informe sua senha.';f.password.focus();return;}
    submit.disabled=true;submit.textContent='Entrando…';error.textContent='';
    try{
      var out=await rawSupabase('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:email,password:password})});
      if(!out.response.ok||!out.result||!out.result.access_token)throw AuthError('login',loginMessage(out.response.status,out.result));
      writeAuth(sessionFrom(out.result),f.remember.checked);
      try{localStorage.setItem('tex.viagens.lastEmail',f.remember.checked?email:'');}catch(x){}
      try{sessionStorage.setItem('tex.viagens.afterLogin','1');}catch(x){}
      location.reload();
    }catch(err){
      error.textContent=err.message;submit.disabled=false;submit.textContent='Entrar';
      if(err.kind==='login'){f.password.value='';f.password.focus();}
    }
  };
}
// ---------- Entrar com Google ----------
var GOOGLE_G='<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
// O botão só aparece quando o Google está ligado no Supabase.
async function googleEnabled(){
  try{var out=await rawSupabase('/auth/v1/settings');return !!(out.response.ok&&out.result&&out.result.external&&out.result.external.google);}catch(e){return false;}
}
// Volta do Google: os tokens chegam no endereço (#access_token=…). Guarda a sessão e limpa o endereço.
function oauthReturn(){
  var raw=(location.hash||'').replace(/^#/,'');
  if(!/(^|&)(access_token|error)=/.test(raw)){
    var q=(location.search||'').replace(/^\?/,'');
    if(/(^|&)error=/.test(q))raw=q;else return null;
  }
  var params={};raw.split('&').forEach(function(kv){var i=kv.indexOf('=');if(i>0)params[decodeURIComponent(kv.slice(0,i))]=decodeURIComponent(kv.slice(i+1).replace(/\+/g,' '));});
  try{history.replaceState(null,'',location.pathname);}catch(e){location.hash='';}
  return params;
}
async function finishGoogle(params){
  if(params.error||!params.access_token||!params.refresh_token){
    var msg=params.error==='access_denied'?'Entrada com Google cancelada.':'Não foi possível entrar com o Google. Tente novamente.';
    loginScreen(msg);return;
  }
  loginScreen();
  var card=document.querySelector('#login .login-sub');if(card)card.textContent='Entrando com Google…';
  try{
    var out=await rawSupabase('/auth/v1/user',{headers:{Authorization:'Bearer '+params.access_token}});
    if(!out.response.ok||!out.result||!out.result.id)throw Error('user');
    var remember=true;try{remember=sessionStorage.getItem('tex.viagens.oauthRemember')!=='0';sessionStorage.removeItem('tex.viagens.oauthRemember');}catch(e){}
    writeAuth({access_token:params.access_token,refresh_token:params.refresh_token,
      expires_at:Number(params.expires_at)||Math.floor(Date.now()/1000)+(Number(params.expires_in)||3600),
      user:{id:out.result.id,email:out.result.email}},remember);
    try{localStorage.setItem('tex.viagens.lastEmail',remember?out.result.email||'':'');}catch(e){}
    try{sessionStorage.setItem('tex.viagens.afterLogin','1');}catch(e){}
    location.reload();
  }catch(e){loginScreen(e&&e.kind==='network'?e.message:'Não foi possível entrar com o Google. Tente novamente.');}
}
function expireSession(){
  clearAuth();
  loginScreen('Sua sessão expirou. Entre novamente para continuar.');
}
async function logout(){
  if(!confirm('Sair da conta neste aparelho? Suas viagens continuam salvas na conta.'))return;
  try{if(syncTimer){clearTimeout(syncTimer);await syncAll();}}catch(e){}
  try{if(authSession)await rawSupabase('/auth/v1/logout?scope=local',{method:'POST',headers:{Authorization:'Bearer '+accountToken}});}catch(e){}
  clearAuth();location.hash='';location.reload();
}

// ---------- Sincronização automática ----------
function stripLocal(t){var c=JSON.parse(JSON.stringify(t));delete c.cloudRevision;delete c.syncedAt;return c;}
function newer(a,b){return String(a||'')>String(b||'');}
function scheduleSync(){
  if(!LOGIN_REQUIRED||!accountUser)return;
  syncState.status='pending';showSyncState();
  clearTimeout(syncTimer);syncTimer=setTimeout(function(){syncTimer=null;syncAll();},1200);
}
async function pushTrip(t){
  var payload=stripLocal(t),filter='?id=eq.'+encodeURIComponent(t.id);
  if(t.cloudRevision){
    var rows=await supabaseRequest('/rest/v1/tex_viagens_trips'+filter+'&revision=eq.'+encodeURIComponent(t.cloudRevision)+'&select=revision',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({trip:payload})});
    if(rows.length){t.cloudRevision=rows[0].revision;t.syncedAt=t.updatedAt;return;}
  }else{
    try{
      var created=await supabaseRequest('/rest/v1/tex_viagens_trips?select=revision',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({id:t.id,trip:payload})});
      t.cloudRevision=created[0].revision;t.syncedAt=t.updatedAt;return;
    }catch(e){if(e.status!==409)throw e;}
  }
  // Outra cópia foi gravada antes: vale a alteração mais recente.
  var remote=await supabaseRequest('/rest/v1/tex_viagens_trips'+filter+'&select=trip,revision');
  if(!remote.length){delete t.cloudRevision;return pushTrip(t);}
  if(newer(remote[0].trip.updatedAt,t.updatedAt)){replaceLocal(remote[0].trip,remote[0].revision);return;}
  var forced=await supabaseRequest('/rest/v1/tex_viagens_trips'+filter+'&revision=eq.'+encodeURIComponent(remote[0].revision)+'&select=revision',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({trip:payload})});
  if(forced.length){t.cloudRevision=forced[0].revision;t.syncedAt=t.updatedAt;}
}
function replaceLocal(remoteTrip,revision){
  if(!restorePlace(remoteTrip)||!Array.isArray(remoteTrip.stops))return false;
  remoteTrip.cloudRevision=revision;remoteTrip.syncedAt=remoteTrip.updatedAt;
  var i=trips.findIndex(function(v){return v.id===remoteTrip.id;});
  if(i>=0)trips[i]=remoteTrip;else trips.push(remoteTrip);
  return true;
}
async function pullTrips(){
  var rows=await supabaseRequest('/rest/v1/tex_viagens_trips?select=id,trip,revision');
  var changed=false;
  rows.forEach(function(row){
    var local=trips.find(function(v){return v.id===row.id;});
    if(!local){changed=replaceLocal(row.trip,row.revision)||changed;return;}
    if(local.cloudRevision===row.revision)return;
    var localDirty=newer(local.updatedAt,local.syncedAt);
    if(!localDirty||newer(row.trip.updatedAt,local.updatedAt))changed=replaceLocal(row.trip,row.revision)||changed;
  });
  return changed;
}
async function syncAll(options){
  if(!accountUser)return;
  if(syncRunning){syncAgain=true;return;}
  syncRunning=true;syncState.status='syncing';showSyncState();
  try{
    var changed=false;
    if(options&&options.pull)changed=await pullTrips();
    var dirty=trips.filter(function(t){return !t.cloudRevision||newer(t.updatedAt,t.syncedAt);});
    for(var i=0;i<dirty.length;i++){if(!dirty[i].updatedAt)dirty[i].updatedAt=new Date().toISOString();await pushTrip(dirty[i]);}
    saveTripsQuietly();
    syncState={status:'ok',at:new Date(),error:''};
    if(changed&&options&&options.onChange)options.onChange();
  }catch(e){
    syncState={status:e.kind==='network'?'offline':'error',at:syncState.at,error:e.message};
  }finally{
    syncRunning=false;showSyncState();
    if(syncAgain){syncAgain=false;scheduleSync();}
  }
}
function saveTripsQuietly(){try{localStorage.setItem(tripStorageKey(),JSON.stringify(trips));}catch(e){}}
function syncLabel(){
  if(!accountUser)return '';
  if(syncState.status==='syncing')return 'Sincronizando com sua conta…';
  if(syncState.status==='pending')return 'Alterações salvas neste aparelho · enviando para a conta…';
  if(syncState.status==='offline')return 'Sem internet · as alterações ficam neste aparelho e sobem quando a conexão voltar.';
  if(syncState.status==='error')return syncState.error;
  if(syncState.at)return 'Sincronizado com sua conta às '+syncState.at.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  return '';
}
function showSyncState(){
  Array.prototype.forEach.call(document.querySelectorAll('.sync-state'),function(el){el.textContent=syncLabel();el.dataset.state=syncState.status;});
}
window.addEventListener('online',function(){if(accountUser)syncAll({pull:true});});
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'&&accountUser&&!syncRunning)syncAll({pull:true,onChange:refreshView});});
function refreshView(){if(view==='editor'&&current){var still=trips.find(function(t){return t.id===current.id;});if(still)editor(still.id);}else if(view==='saved')saved();}

// Substituem os botões manuais de cloud.js.
function mountCloudSave(trip){
  var area=document.getElementById('cloud-save');if(!area)return;
  if(!LOGIN_REQUIRED){area.innerHTML='<p class="note">Salvo neste aparelho. O login e a sincronização estão desligados durante os testes.</p>';return;}
  area.innerHTML='<p class="sync-state note" role="status"></p>';showSyncState();
}
function mountCloudList(){
  var area=document.getElementById('cloud-list');if(!area)return;
  if(!LOGIN_REQUIRED){area.innerHTML='';return;}
  area.innerHTML='<p class="sync-state note" role="status"></p><div class="legacy-import"></div>';showSyncState();
  var legacy=legacyTrips();
  if(legacy.length){
    var box=area.querySelector('.legacy-import');
    box.innerHTML='<div class="offer"><h3>Viagens antigas neste aparelho</h3><p>Encontramos '+legacy.length+' viagem(ns) salvas aqui antes do login: '+html(legacy.map(function(t){return t.title;}).join(', '))+'.</p><div class="row"><button type="button" class="btn import-legacy">Trazer para minha conta</button></div></div>';
    box.querySelector('.import-legacy').onclick=function(){importLegacy();};
  }
}
function legacyTrips(){
  try{var list=JSON.parse(localStorage.getItem(LEGACY_TRIPS)||'[]');return Array.isArray(list)?list.filter(function(t){return t&&t.id&&Array.isArray(t.stops)&&restorePlace(t);}):[];}catch(e){return [];}
}
function importLegacy(){
  var legacy=legacyTrips(),added=0;
  legacy.forEach(function(t){
    if(trips.some(function(v){return v.id===t.id;}))return;
    delete t.cloudRevision;t.updatedAt=t.updatedAt||new Date().toISOString();trips.push(t);added++;
  });
  try{localStorage.setItem(LEGACY_TRIPS+'.backup',localStorage.getItem(LEGACY_TRIPS));localStorage.removeItem(LEGACY_TRIPS);}catch(e){}
  persist();notify(added?added+' viagem(ns) trazida(s) para sua conta.':'Essas viagens já estavam na sua conta.');saved();
}

// ---------- Inicialização ----------
(function(){
  if(!LOGIN_REQUIRED){document.documentElement.classList.remove('auth-gate');document.body.classList.remove('locked');return;}
  var back=oauthReturn();
  if(back){finishGoogle(back);return;}
  var saved=readAuth();
  if(saved){authStore=saved.store;authSession=saved.data;accountToken=saved.data.access_token;accountUser=saved.data.user;}
  var nav=document.querySelector('header nav');
  if(accountUser&&nav){
    var who=document.createElement('button');who.type='button';who.className='account-chip';who.title=accountUser.email;who.textContent='Sair';who.setAttribute('aria-label','Sair da conta '+accountUser.email);
    who.onclick=logout;nav.appendChild(who);
  }
  if(!accountUser)loginScreen();
  else document.body.classList.remove('locked');
})();
function afterAppStart(){
  if(!LOGIN_REQUIRED||!accountUser)return;
  var first=false;try{first=sessionStorage.getItem('tex.viagens.afterLogin')==='1';sessionStorage.removeItem('tex.viagens.afterLogin');}catch(e){}
  if(first||!location.hash||location.hash==='#viagens')saved();
  syncAll({pull:true,onChange:refreshView});
}
// Este deploy habilita apenas o assistente local do aparelho.
services=async function(){return {prices:false,openai:false,claude:false};};
