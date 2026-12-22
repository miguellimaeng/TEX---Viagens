'use strict';
var aliases={Tokyo:'Tóquio',London:'Londres',Munich:'Munique',Rome:'Roma',Beijing:'Pequim',Seoul:'Seul',Moscow:'Moscou',Athens:'Atenas','New York City':'Nova York',Cairo:'Cairo',CapeTown:'Cidade do Cabo',Vienna:'Viena',Berlin:'Berlim',MexicoCity:'Cidade do México',Shanghai:'Xangai'};
var regionNames={},worldPlaces=new Map(),worldIndex=[];
var regionDisplay=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['pt-BR'],{type:'region'}):null;
Object.keys(worldData.regions).forEach(function(code){regionNames[code]=regionDisplay?regionDisplay.of(code):worldData.regions[code][0];});
function worldNorm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();}
// Nomes em português das cidades mais procuradas (a base mundial traz o nome em inglês).
var ptNames={3176959:'Florença',3164603:'Veneza',3173435:'Milão',3172394:'Nápoles',3165524:'Turim',3181928:'Bolonha',3176219:'Gênova',2759794:'Amsterdã',2800866:'Bruxelas',2803138:'Antuérpia',2800931:'Bruges',3067696:'Praga',3054643:'Budapeste',3117735:'Madri',2510911:'Sevilha',2995469:'Marselha',2973783:'Estrasburgo',2660646:'Genebra',2657896:'Zurique',2661604:'Basileia',2661552:'Berna',2659811:'Lucerna',745044:'Istambul',2618425:'Copenhague',756135:'Varsóvia',2673730:'Estocolmo',658225:'Helsinque',2886242:'Colônia',2911298:'Hamburgo',2861650:'Nuremberg',2766824:'Salzburgo',2650225:'Edimburgo',2267057:'Lisboa',683506:'Bucareste',498817:'São Petersburgo',281184:'Jerusalém',2542997:'Marraquexe',1609350:'Bangcoc',1880252:'Singapura',1857910:'Quioto',1261481:'Nova Délhi',1581130:'Hanói',1566083:'Ho Chi Minh',993800:'Joanesburgo',4560349:'Filadélfia',4335045:'Nova Orleans',3441575:'Montevidéu',3439389:'Assunção',3530597:'Cidade do México',3369157:'Cidade do Cabo',7647007:'Bariloche',5391959:'São Francisco'};
function worldName(p){return ptNames[p[0]]||aliases[p[1]]||aliases[p[1].replace(/ /g,'')]||p[1];}
// Destinos turísticos pequenos (vilas, praias e distritos) que não entram na base de cidades com mais de 15 mil habitantes.
// Identificador, coordenadas e fuso: GeoNames, consultados pelo Open-Meteo.
var smallPlaces=[
 ['3391388','Porto de Galinhas','BR',-8.50479,-35.00609,'America/Recife'],
 ['6317136','Fernando de Noronha','BR',-3.84028,-32.41083,'America/Noronha'],
 ['3397384','Jericoacoara','BR',-2.80023,-40.51638,'America/Fortaleza'],
 ['3446229','Trancoso','BR',-16.59458,-39.10848,'America/Bahia'],
 ['8063716','Morro de São Paulo','BR',-13.3796,-38.9122,'America/Bahia'],
 ['3392017','Pipa','BR',-6.23033,-35.04635,'America/Fortaleza'],
 ['3456243','Arraial d’Ajuda','BR',-16.48484,-39.08526,'America/Bahia'],
 ['3467048','Caraíva','BR',-16.80806,-39.14778,'America/Bahia'],
 ['7281773','Praia do Forte','BR',-12.57739,-38.0072,'America/Bahia'],
 ['3388267','São Miguel dos Milagres','BR',-9.26556,-35.37306,'America/Maceio'],
 ['3397629','Japaratinga','BR',-9.08833,-35.25833,'America/Maceio'],
 ['3388307','São Miguel do Gostoso','BR',-5.12279,-35.63684,'America/Fortaleza'],
 ['3403325','Canoa Quebrada','BR',-4.52423,-37.70581,'America/Fortaleza'],
 ['3407874','Alter do Chão','BR',-2.50361,-54.9525,'America/Santarem'],
 ['3458651','Lençóis','BR',-12.56306,-41.39,'America/Bahia'],
 ['3472441','Alto Paraíso de Goiás','BR',-14.13628,-47.52166,'America/Sao_Paulo'],
 ['3446420','Tiradentes','BR',-21.11028,-44.17806,'America/Sao_Paulo'],
 ['3467241','Capitólio','BR',-20.61528,-46.05,'America/Sao_Paulo'],
 ['8556211','Praia do Rosa','BR',-28.12696,-48.65149,'America/Sao_Paulo'],
 ['252919','Santorini','GR',36.40572,25.45682,'Europe/Athens'],
 ['3871781','San Pedro de Atacama','CL',-22.9111,-68.20113,'America/Santiago']
];
// Estado/município (diferencia cidades de mesmo nome) e outros jeitos de escrever.
var placeRegion={3391388:'Ipojuca, Pernambuco',6317136:'Pernambuco',3397384:'Ceará',3446229:'Porto Seguro, Bahia',8063716:'Bahia',3392017:'Tibau do Sul, Rio Grande do Norte',3456243:'Porto Seguro, Bahia',3467048:'Porto Seguro, Bahia',7281773:'Mata de São João, Bahia',3388267:'Alagoas',3397629:'Alagoas',3388307:'Rio Grande do Norte',3403325:'Aracati, Ceará',3407874:'Santarém, Pará',3458651:'Chapada Diamantina, Bahia',3472441:'Chapada dos Veadeiros, Goiás',3446420:'Minas Gerais',3467241:'Minas Gerais',8556211:'Imbituba, Santa Catarina',252919:'Cíclades',3871781:'Antofagasta',
 3462284:'Rio Grande do Sul',3467530:'Rio Grande do Sul',3463030:'Paraná',3395981:'Alagoas',3394023:'Rio Grande do Norte',3399415:'Ceará',3390760:'Pernambuco',3471487:'Rio de Janeiro',3455036:'Rio de Janeiro',3472177:'Rio de Janeiro',3471451:'Rio de Janeiro',3468615:'Rio de Janeiro',3454031:'Rio de Janeiro',3467684:'São Paulo',3461425:'São Paulo',3445847:'São Paulo',3452640:'Bahia',3460940:'Bahia',3469294:'Mato Grosso do Sul',3395458:'Alagoas',3406196:'Lençóis Maranhenses, Maranhão',3466307:'Mato Grosso',3455671:'Minas Gerais',3471039:'Santa Catarina',3477430:'Santa Catarina',3462549:'Santa Catarina',3468100:'Goiás',3453512:'Goiás'};
var placeWords={3397384:'jeri jijoca',3392017:'praia tibau',3456243:'dajuda',8063716:'ilha tinhare cairu',6317136:'noronha ilha',3471487:'buzios',3458651:'chapada diamantina',3472441:'chapada veadeiros',3406196:'lencois maranhenses',252919:'santorine ilha thira',7647007:'sao carlos',5391959:'san francisco',3461425:'ilha bela',3407874:'alter chao',8556211:'rosa'};
// Destinos de férias mostrados primeiro na tela inicial.
var popularBrazil=['3391388','3462284','6317136','3463030','3397384','3395981','3452640','3471487','3394023','3446229','3399415','3390760','3455036','3469294','3395458','8063716','3392017','3472177','3467684','3406196','3458651','3456243','3471451','3460940','3461425','3445847','3471039','3477430','3467530','3455671','3446420','3388267','3397629','3407874','3472441','3466307','3403325','3388307','7281773','3467048','3467241','3453512','3468100','3454031','3468615','3462549','8556211'];
var popularRank={};popularBrazil.concat('252919','3871781','7647007').forEach(function(id,i){popularRank[id]=i;});
var worldNames=[],worldOriginals=[];
var smallWords={de:1,da:1,do:1,das:1,dos:1,d:1,e:1};
function searchWords(s){return worldNorm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);}
// Ignora acentos e “de/da/do”: “porto galinhas” encontra Porto de Galinhas.
function searchTokens(s){var all=searchWords(s),main=all.filter(function(w){return !smallWords[w];});return main.length?main:all;}
function indexPlace(p){
  worldPlaces.set('g'+p[0],p);
  worldNames.push(' '+searchTokens(worldName(p)).join(' '));
  worldOriginals.push(worldName(p)===p[1]?'':' '+searchTokens(p[1]).join(' '));
  worldIndex.push(' '+searchTokens([worldName(p),p[1],placeWords[p[0]]||'',placeRegion[p[0]]||'',regionNames[p[2]],p[2]].join(' ')).join(' '));
}
(function(){
  var known=new Set(worldData.places.map(function(p){return String(p[0]);}));
  smallPlaces.forEach(function(p){if(!known.has(p[0]))worldData.places.push(p);});
  worldData.places.forEach(indexPlace);
})();
function hasTokens(text,tokens){return tokens.every(function(t){return text.indexOf(' '+t)>=0;});}
// Quanto menor, melhor: nome igual, nome que começa igual, nome que contém, só estado/país.
function matchScore(name,full,tokens){
  if(!hasTokens(full,tokens))return -1;
  var joined=' '+tokens.join(' ');
  if(name===joined)return 0;
  if(name.indexOf(joined+' ')===0)return 1;
  if(name.indexOf(joined)===0)return 2;
  return hasTokens(name,tokens)?3:4;
}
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
// Busca na internet as localidades pequenas (praias, vilas, distritos) que não estão na base guardada.
async function fetchPlaces(term){
  var url=new URL('https://geocoding-api.open-meteo.com/v1/search');url.searchParams.set('name',term);url.searchParams.set('language','pt');url.searchParams.set('count','30');
  var stop=new AbortController(),timer=setTimeout(function(){stop.abort();},9000);
  try{var response=await fetch(url.href,{signal:stop.signal});if(!response.ok)throw Error();return (await response.json()).results||[];}
  finally{clearTimeout(timer);}
}
async function onlinePlaces(term){
  var rows=await fetchPlaces(term);
  // “Praia da Pipa”, “Ilha de Boipeba”: tenta também só o nome.
  var short=term.replace(/^\s*(praia|ilha|vila|cidade)\s+(d[aeo]s?\s+)?/i,'').trim();
  if(!rows.length&&short!==term.trim()&&short.length>2)rows=await fetchPlaces(short);
  var ids=[];
  rows.forEach(function(r){
    // Só lugares habitados, ilhas e praias: sem aeroportos, rios ou divisões administrativas.
    if(!/^(PPL|ISL|BCH)/.test(r.feature_code||'')||/^PPL[QW]$/.test(r.feature_code))return;
    var id='g'+r.id;
    if(!restorePlace({city:id,geo:[String(r.id),r.name,r.country_code,r.latitude,r.longitude,r.timezone||'UTC']}))return;
    if(!placeRegion[r.id]){
      var city=r.admin2&&worldNorm(r.admin2).replace(/^municipio (de |do |da )?/,'')!==worldNorm(r.name)&&r.country_code==='BR'?r.admin2:'';
      placeRegion[r.id]=[city,r.admin1].filter(Boolean).join(', ');
    }
    if(ids.indexOf(id)<0)ids.push(id);
  });
  return ids;
}
