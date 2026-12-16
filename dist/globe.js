'use strict';
var focusCountry,focusIso;
(function(){
 var wrap=document.getElementById('sphere'),canvas=document.getElementById('globe'),ctx=canvas.getContext('2d'),layer=document.getElementById('pins');
 var rad=Math.PI/180,lon=-34,lat=14,zoom=1,texture=null,tw,th,n,frame=0,last=null;
 // Países com bandeira no globo (centro aproximado). Os rótulos aparecem no país escolhido e nos países com viagens.
 var places=[['BR',-10,-52],['PT',39.6,-8],['US',39,-98],['FR',46.6,2.4],['ES',40.3,-3.7],['IT',42.8,12.5],['GB',54,-2],['DE',51,10],['NL',52.1,5.3],['CH',46.8,8.2],['GR',39,22],['TR',39,35],['MA',31.8,-7.1],['EG',26.8,30.8],['ZA',-30.6,22.9],['AE',24,54],['IN',21,78],['TH',15.9,100.9],['CN',35.9,104.2],['JP',36.2,138.3],['AU',-25.3,133.8],['CA',56,-106],['MX',23.6,-102.5],['CO',4.6,-74],['PE',-9.2,-75],['CL',-33.5,-70.6],['AR',-34,-64],['UY',-32.8,-56]].map(function(r){return {iso:r[0],lat:r[1],lng:r[2]};});
 places.forEach(function(p){var name=regionNames[p.iso]||p.iso,b=document.createElement('button');b.className='pin';b.innerHTML='<span class="flag">'+flagImg(p.iso)+'</span><span class="pinname">'+html(name)+'</span>';b.setAttribute('aria-label','Explorar '+name);b.onclick=function(){chooseIso(p.iso);if(window.innerWidth<761)panel.scrollIntoView()};layer.appendChild(b);p.button=b});
 function labeled(iso){return iso===selectedIso||trips.some(function(t){return !t.deleted&&isoOf(cities[t.city])===iso;})||(!trips.some(function(t){return !t.deleted;})&&(iso==='US'||iso==='FR'||iso==='JP'));}
 function refresh(){if(!frame)frame=requestAnimationFrame(draw)}
 function draw(){frame=0;if(!texture)return;
 n=Math.max(230,Math.min(680,Math.round(wrap.clientWidth*(window.devicePixelRatio||1))));if(canvas.width!==n||canvas.height!==n){canvas.width=n;canvas.height=n}
 var half=n/2,r=half*.94*zoom,center=lon*rad,tilt=lat*rad,st=Math.sin(tilt),ct=Math.cos(tilt),img=ctx.createImageData(n,n),out=img.data;
 for(var y=0;y<n;y++){var py=(half-y-.5)/r,py2=py*py;if(py2>1)continue;
 var reach=r*Math.sqrt(1-py2),xmin=Math.max(0,Math.floor(half-reach)),xmax=Math.min(n,Math.ceil(half+reach));
 for(var x=xmin;x<xmax;x++){var px=(x+.5-half)/r,z2=1-py2-px*px;if(z2<0)continue;var z=Math.sqrt(z2),lambda=center+Math.atan2(px,z*ct-py*st),phi=Math.asin(Math.min(1,Math.max(-1,py*ct+z*st)));
 var tx=((Math.floor((lambda/(2*Math.PI)+.5)*tw)%tw)+tw)%tw,ty=Math.min(th-1,Math.max(0,Math.floor((.5-phi/Math.PI)*th))),src=4*(ty*tw+tx),dst=4*(y*n+x),light=.91+.09*z;
 out[dst]=texture[src]*light;out[dst+1]=texture[src+1]*light;out[dst+2]=texture[src+2]*light;out[dst+3]=255}}
 ctx.putImageData(img,0,0);
 places.forEach(function(p){var a=p.lat*rad,d=p.lng*rad-center,ca=Math.cos(a),xx=ca*Math.sin(d),yy=ct*Math.sin(a)-st*ca*Math.cos(d),zz=st*Math.sin(a)+ct*ca*Math.cos(d),u=50+47*zoom*xx,v=50-47*zoom*yy;p.button.hidden=zz<=0||u<1||u>99||v<1||v>99;p.button.style.left=u+'%';p.button.style.top=v+'%';var big=labeled(p.iso);p.button.classList.toggle('big',big);p.button.classList.toggle('active',p.iso===selectedIso);p.button.style.zIndex=big?3:1});
 document.getElementById('coords').textContent=Math.abs(Math.round(lat))+'° '+(lat>=0?'N':'S')+'  ·  '+Math.abs(Math.round(lon))+'° '+(lon>=0?'L':'O')
 }
 function adjust(dx,dy){lon=((lon+dx+540)%360)-180;lat=Math.max(-89,Math.min(89,lat+dy));refresh()}
 function scale(f){zoom=Math.max(.72,Math.min(2.6,zoom*f));refresh()}
 focusCountry=function(id){if(worldPlaces.has(id)){var point=worldPlaces.get(id);lon=point[4];lat=point[3];refresh();return;}focusIso(isoOf(cities[id]));};
 focusIso=function(iso){var p=places.filter(function(x){return x.iso===iso})[0];if(p){lon=p.lng;lat=Math.max(-40,Math.min(50,p.lat));}refresh()};
 wrap.addEventListener('wheel',function(e){
  if(!e.deltaY)return;
  e.preventDefault();
  var pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?wrap.clientHeight:1);
  scale(Math.exp(-Math.max(-220,Math.min(220,pixels))*.0025));
 },{passive:false});
 document.getElementById('reset').onclick=function(){lon=-34;lat=14;zoom=1;refresh()};
 function start(x,y){last=[x,y]}function move(x,y){if(last){adjust((last[0]-x)*.36/zoom,(y-last[1])*.36/zoom);last=[x,y]}}
 canvas.onmousedown=function(e){start(e.clientX,e.clientY)};window.addEventListener('mousemove',function(e){move(e.clientX,e.clientY)});window.addEventListener('mouseup',function(){last=null});
 var pinch=0,tap=null;function gap(t){return Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)}
 canvas.addEventListener('touchstart',function(e){e.preventDefault();tap=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY,Date.now()]:null;if(e.touches.length===2){pinch=gap(e.touches);last=null}else start(e.touches[0].clientX,e.touches[0].clientY)},{passive:false});
 canvas.addEventListener('touchmove',function(e){e.preventDefault();if(tap && (Math.abs(e.touches[0].clientX-tap[0])>7 || Math.abs(e.touches[0].clientY-tap[1])>7)) tap=null;if(e.touches.length===2){var g=gap(e.touches);if(pinch>0)scale(g/pinch);pinch=g}else move(e.touches[0].clientX,e.touches[0].clientY)},{passive:false});
 canvas.addEventListener('touchend',function(e){if(tap && !e.touches.length && Date.now()-tap[2]<350){if(zoom>=2.59)zoom=1;else scale(1.36);refresh()}tap=null;last=null;pinch=0});canvas.addEventListener('touchcancel',function(){tap=null;last=null;pinch=0});
 wrap.onkeydown=function(e){var k=e.key;if(k==='+'||k==='='){e.preventDefault();scale(1.2)}else if(k==='-'){e.preventDefault();scale(1/1.2)}else if(k.indexOf('Arrow')===0){e.preventDefault();adjust(k==='ArrowLeft'?-8:k==='ArrowRight'?8:0,k==='ArrowUp'?8:k==='ArrowDown'?-8:0)}};
 var atlas=new Image();atlas.onload=function(){tw=atlas.width;th=atlas.height;var off=document.createElement('canvas');off.width=tw;off.height=th;var o=off.getContext('2d');o.drawImage(atlas,0,0);texture=o.getImageData(0,0,tw,th).data;refresh()};atlas.src='assets/atlas.png';window.addEventListener('resize',refresh)
})();
