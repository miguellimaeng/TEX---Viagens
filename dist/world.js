'use strict';
var aliases={Tokyo:'Tóquio',London:'Londres',Munich:'Munique',Rome:'Roma',Beijing:'Pequim',Seoul:'Seul',Moscow:'Moscou',Athens:'Atenas','New York City':'Nova York',Cairo:'Cairo',CapeTown:'Cidade do Cabo',Vienna:'Viena',Berlin:'Berlim',MexicoCity:'Cidade do México',Shanghai:'Xangai'};
var regionNames={},worldPlaces=new Map(),worldIndex=[];
var regionDisplay=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['pt-BR'],{type:'region'}):null;
Object.keys(worldData.regions).forEach(function(code){regionNames[code]=regionDisplay?regionDisplay.of(code):worldData.regions[code][0];});
function worldNorm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();}
function worldName(p){return aliases[p[1]]||aliases[p[1].replace(/ /g,'')]||p[1];}
worldData.places.forEach(function(p){worldPlaces.set('g'+p[0],p);worldIndex.push(worldNorm([worldName(p),p[1],regionNames[p[2]],p[2]].join(' ')));});
function localCity(id){
  if(Object.hasOwn(cities,id))return cities[id];
  var p=worldPlaces.get(id);if(!p)return null;
  var country=p[2],info=worldData.regions[country];
  routePlaces[id]=[[p[3],p[4]]];
  return cities[id]={city:worldName(p),country:regionNames[country],iso:country,lang:info[1],tz:p[5],zone:p[5],flag:String.fromCodePoint.apply(null,country.split('').map(function(c){return c.charCodeAt(0)+127397;})),route:'Centro da cidade',stops:[worldName(p)]};
}
function nearbyPlace(lat,lon){
  var best,score=Infinity,cos=Math.cos(lat*Math.PI/180);
  worldData.places.forEach(function(p){var dx=((p[4]-lon+540)%360)-180,dist=Math.pow(dx*cos,2)+Math.pow(p[3]-lat,2);if(dist<score){best=p;score=dist;}});
  return best;
}
function openWorldMap(host,center){
  host.textContent='';var box=document.createElement('div');box.style.height='360px';box.setAttribute('aria-label','Mapa mundial de destinos');host.appendChild(box);
  var map=L.map(box).setView(center||[18,0],center?10:2);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map);
  function pin(p){
    var button=document.createElement('button');button.textContent='Planejar viagem a '+worldName(p);
    button.onclick=function(){var id='g'+p[0];localCity(id);destination(id);focusCountry(id);};
    L.popup().setLatLng([p[3],p[4]]).setContent(button).openOn(map);
  }
  map.on('click',function(e){pin(nearbyPlace(e.latlng.lat,e.latlng.lng));});
}
var priorAirportCodes=new Set(airports.map(function(a){return a[0];}));
worldData.airports.forEach(function(a){if(!priorAirportCodes.has(a[0])){airports.push([a[0],a[1]||regionNames[a[3]]||a[3],a[2]+' · '+a[3],'iata-'+a[0]]);priorAirportCodes.add(a[0]);}});
function nearestAirport(id){
  var p=worldPlaces.get(id);if(!p)return null;
  var best,score=Infinity;
  worldData.airports.forEach(function(a){if(!a[6])return;var dx=((a[5]-p[4]+540)%360)-180,d=Math.pow(dx*Math.cos(p[3]*Math.PI/180),2)+Math.pow(a[4]-p[3],2);if(d<score){score=d;best=a;}});
  return best&&airports.find(function(a){return a[0]===best[0];});
}

var ocrModels={"af": "afr", "am": "amh", "ar": "ara", "as": "asm", "az": "aze", "be": "bel", "bn": "ben", "bo": "bod", "bs": "bos", "bg": "bul", "ca": "cat", "cs": "ces", "cy": "cym", "da": "dan", "de": "deu", "dz": "dzo", "el": "ell", "en": "eng", "eo": "epo", "et": "est", "eu": "eus", "fa": "fas", "fi": "fin", "fr": "fra", "fy": "fry", "gd": "gla", "ga": "gle", "gl": "glg", "gu": "guj", "ht": "hat", "he": "heb", "hi": "hin", "hr": "hrv", "hu": "hun", "hy": "hye", "iu": "iku", "id": "ind", "is": "isl", "it": "ita", "jv": "jav", "ja": "jpn", "kn": "kan", "ka": "kat", "kk": "kaz", "km": "khm", "ky": "kir", "ko": "kor", "ku": "kur", "lo": "lao", "la": "lat", "lv": "lav", "lt": "lit", "ml": "mal", "mr": "mar", "mk": "mkd", "mt": "mlt", "mn": "mon", "mi": "mri", "ms": "msa", "my": "mya", "ne": "nep", "nl": "nld", "no": "nor", "or": "ori", "pa": "pan", "pl": "pol", "pt": "por", "ps": "pus", "ro": "ron", "ru": "rus", "sa": "san", "si": "sin", "sk": "slk", "sl": "slv", "sd": "snd", "es": "spa", "sq": "sqi", "sr": "srp", "su": "sun", "sw": "swa", "sv": "swe", "ta": "tam", "tt": "tat", "te": "tel", "tg": "tgk", "th": "tha", "ti": "tir", "to": "ton", "tr": "tur", "ug": "uig", "uk": "ukr", "ur": "urd", "uz": "uzb", "vi": "vie", "yi": "yid", "yo": "yor", "zh": "chi_sim"};
var translationCodes=["aa", "ab", "ae", "af", "ak", "am", "an", "ar", "as", "av", "ay", "az", "ba", "be", "bg", "bh", "bi", "bm", "bn", "bo", "br", "bs", "ca", "ce", "ch", "co", "cr", "cs", "cu", "cv", "cy", "da", "de", "dv", "dz", "ee", "el", "en", "eo", "es", "et", "eu", "fa", "ff", "fi", "fj", "fo", "fr", "fy", "ga", "gd", "gl", "gn", "gu", "gv", "ha", "he", "hi", "ho", "hr", "ht", "hu", "hy", "hz", "ia", "id", "ie", "ig", "ii", "ik", "io", "is", "it", "iu", "ja", "jv", "ka", "kg", "ki", "kj", "kk", "kl", "km", "kn", "ko", "kr", "ks", "ku", "kv", "kw", "ky", "la", "lb", "lg", "li", "ln", "lo", "lt", "lu", "lv", "mg", "mh", "mi", "mk", "ml", "mn", "mr", "ms", "mt", "my", "na", "nb", "nd", "ne", "ng", "nl", "nn", "no", "nr", "nv", "ny", "oc", "oj", "om", "or", "os", "pa", "pi", "pl", "ps", "pt", "qu", "rm", "rn", "ro", "ru", "rw", "sa", "sc", "sd", "se", "sg", "si", "sk", "sl", "sm", "sn", "so", "sq", "sr", "ss", "st", "su", "sv", "sw", "ta", "te", "tg", "th", "ti", "tk", "tl", "tn", "to", "tr", "ts", "tt", "tw", "ty", "ug", "uk", "ur", "uz", "ve", "vi", "vo", "wa", "wo", "xh", "yi", "yo", "za", "zh", "zu"];
function restorePlace(trip){
  var p=trip.geo;
  if(!worldPlaces.has(trip.city)&&Array.isArray(p)&&p.length===6&&('g'+p[0]===trip.city)&&/^[0-9]+$/.test(p[0])&&typeof p[1]==='string'&&p[1].length<=160&&worldData.regions[p[2]]&&Number.isFinite(p[3])&&Number.isFinite(p[4])&&typeof p[5]==='string'){
    try{new Intl.DateTimeFormat('pt',{timeZone:p[5]});worldPlaces.set(trip.city,p);}catch(e){}
  }
  return localCity(trip.city);
}
async function morePlaces(term,box,button){
  button.disabled=true;button.textContent='Buscando localidades…';
  try{
    var url=new URL('https://geocoding-api.open-meteo.com/v1/search');url.searchParams.set('name',term);url.searchParams.set('language','pt');url.searchParams.set('count','30');
    var response=await fetch(url.href);if(!response.ok)throw Error();
    var data=await response.json();if(!box.contains(button))return;
    var found=0;
    (data.results||[]).forEach(function(r){
      var id='g'+r.id,p=[String(r.id),r.name,r.country_code,r.latitude,r.longitude,r.timezone||'UTC'];
      if(!restorePlace({city:id,geo:p})||box.querySelector('[data-action="city:'+id+'"]'))return;
      box.insertAdjacentHTML('beforeend',card(id,cities[id].city,[r.admin1,cities[id].country].filter(Boolean).join(' · '),'city:'+id));found++;
    });
    button.textContent=found?'Busca concluída':'Nenhuma outra localidade encontrada.';
  }catch(e){button.disabled=false;button.textContent='Tentar nova busca mundial';}
}
