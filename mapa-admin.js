// Lugares, Transbús, edición por administrador y recomendación al mantener presionado
let places=[],editing=null;
const json=u=>fetch(u).then(r=>r.json());
const norm=s=>String(s||"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();
const base={loadData,initMap,renderRecommendations,searchDestination,adminPage,bindPage,submitRoute,go};

loadData=async function(){
  await base.loadData();
  const [p,t]=await Promise.all([sb.from("places").select("*").order("nombre"),sb.from("transbus_routes").select("*").order("codigo")]);
  places=p.error?(await json("data/lugares.json")).map(x=>({...x,imagen:x.imagen?.replace("imagenes/","assets/lugares/")})):p.data;
  const tb=t.error?await json("data/transbus.json"):t.data;
  cachedRoutes=cachedRoutes.concat(tb.map(r=>({id:r.id,codigo:r.codigo,name:`${r.codigo} ${r.nombre}`,transport_type:"Transbús",color:r.color||"#0B6E4F",points:r.points||[],status:"approved",author_name:"Transbús (por verificar)",transbus:true})));
};
renderRecommendations=function(){const all=cachedRoutes;cachedRoutes=all.filter(r=>validPoints(r).length>1);base.renderRecommendations();cachedRoutes=all};

function setDestination(p,label){
  destinationPosition={lat:+p.lat,lng:+p.lng};destinationLabel=label;plannedTrip=null;clearPlannedLayers();
  if(destinationMarker)mapInstance.removeLayer(destinationMarker);
  destinationMarker=L.marker([+p.lat,+p.lng],{icon:pin("#E11D48")}).addTo(mapInstance);
}
// ---- Pines y ficha de lugar ----
const PI_PLACE={museo:"M4 9l8-5 8 5M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18",estadio:"M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16M7 6q5 6 0 12M17 6q-5 6 0 12",parque:"M12 3l6 9h-3l4 5H5l4-5H6zM12 17v4",mercado:"M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0",iglesia:"M12 3v6M9 6h6M6 21v-9l6-3 6 3v9z",universidad:"M2 9l10-5 10 5-10 5zM6 11v5q6 4 12 0v-5",terminal:"M6 4h12v13H6zM6 11h12M8 20v-3M16 20v-3",punto_referencia:"M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8"};
const PLACE_CATS=["museo","parque","naturaleza","zoologico","estadio","mercado","centro_comercial","iglesia","universidad","terminal","plaza","centro_historico","centro_cultural","malecon","mirador","punto_referencia"];
const ALIAS={naturaleza:"parque",zoologico:"parque",centro_comercial:"mercado",centro_cultural:"museo"};
const svg=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const placeSvg=c=>svg(PI_PLACE[ALIAS[c]||c]||PI_PLACE.punto_referencia);
const catName=c=>({zoologico:"Zoológico",centro_historico:"Centro histórico",malecon:"Malecón"})[c]||(c||"lugar").replace(/_/g," ").replace(/^./,x=>x.toUpperCase());
const placeIcon=c=>L.divIcon({className:"place-pin",html:`<i></i><b>${placeSvg(c)}</b>`,iconSize:[34,44],iconAnchor:[17,40]});
const savedPlaces=()=>{try{return JSON.parse(localStorage.getItem("rc_saved"))||[]}catch(_){return[]}};
const routesAt=p=>cachedRoutes.filter(r=>r.status==="approved"&&(p.rutas?.length?p.rutas.includes(String(r.id)):validPoints(r).length>1&&lineDistance({lat:+p.lat,lng:+p.lng},validPoints(r))<=300));

function closePlace(){
  document.querySelectorAll(".place-card.open").forEach(c=>{c.classList.remove("open");c.parentElement.classList.remove("place-open");setTimeout(()=>c.remove(),320)});
  document.querySelectorAll(".place-pin.sel").forEach(e=>e.classList.remove("sel"));
}
function openPlace(p,m){
  closePlace();
  const wrap=mapInstance.getContainer().parentElement,c=document.createElement("section"),cat=catName(p.categoria);
  const fotos=p.fotos?.length?p.fotos:p.imagen?[p.imagen]:[];
  c.className="place-card";
  c.innerHTML=`<div class="pc-grab"></div><div class="place-media">${fotos.length?`<div class="place-photos">${fotos.map(u=>`<img src="${esc(u)}" alt="${esc(p.nombre)}">`).join("")}</div>`:`<div class="place-ph">${placeSvg(p.categoria)}</div>`}<button data-a="close" aria-label="Cerrar">✕</button><span>${placeSvg(p.categoria)}${esc(cat)}</span></div><h2>${esc(p.nombre)}</h2><small>${esc([cat,p.direccion?.split(",")[1]?.trim()].filter(Boolean).join(" • "))}</small><p>${esc(p.descripcion_corta||"")}</p>${p.direccion?`<address>📍 ${esc(p.direccion)}</address>`:""}<div class="place-actions"><button class="btn primary" data-a="go">Cómo llegar</button><button class="btn" data-a="routes">${I(PI.bus)}Rutas que pasan</button><button class="btn${savedPlaces().includes(p.id)?" on":""}" data-a="save" aria-label="Guardar">${svg("M6 4h12v16l-6-4-6 4z")}</button><button class="btn" data-a="share" aria-label="Compartir">${I(PI.share)}</button></div><div class="place-routes" hidden></div>`;
  c.onclick=e=>{
    const b=e.target.closest("button");if(!b)return;const a=b.dataset.a;
    if(a==="close")closePlace();
    else if(a==="go"){closePlace();setDestination(p,p.nombre);planTrip()}
    else if(a==="save"){const s=savedPlaces(),on=!s.includes(p.id);try{localStorage.setItem("rc_saved",JSON.stringify(on?[...s,p.id]:s.filter(x=>x!==p.id)))}catch(_){}b.classList.toggle("on",on);toast(on?"Lugar guardado":"Quitado de guardados")}
    else if(a==="share"){const t=`${p.nombre} – https://www.google.com/maps?q=${p.lat},${p.lng}`;navigator.share?navigator.share({text:t}).catch(()=>{}):navigator.clipboard?.writeText(t).then(()=>toast("Copiado"))}
    else if(a==="routes"){const box=c.querySelector(".place-routes");box.hidden=!box.hidden;box.innerHTML=routesAt(p).map(r=>`<button data-r="${esc(r.id)}">${I(PI.bus)}${esc(r.name)}</button>`).join("")||"<p>Aún no hay rutas registradas aquí.</p>";if(!box.hidden)box.scrollIntoView({behavior:"smooth",block:"nearest"})}
    else if(b.dataset.r){const r=cachedRoutes.find(x=>String(x.id)===b.dataset.r),pts=validPoints(r);if(pts.length<2)return toast("Ruta sin recorrido trazado");closePlace();clearPlannedLayers();const line=L.polyline(pts.map(q=>[q.lat,q.lng]),{color:r.color,weight:6}).addTo(mapInstance);plannedLayers.push(line);mapInstance.fitBounds(line.getBounds().pad(.2))}
  };
  let y=null;c.onpointerdown=e=>y=e.target.closest(".pc-grab")?e.clientY:null;c.onpointerup=e=>{if(y!==null&&e.clientY-y>40)closePlace()};
  c.ontouchstart=e=>e.stopPropagation();
  wrap.append(c);wrap.classList.add("place-open");m.getElement().classList.add("sel");
  mapInstance.panInside(m.getLatLng(),{paddingTopLeft:[40,170],paddingBottomRight:[40,Math.min(c.offsetHeight+100,mapInstance.getSize().y-220)]});
  c.offsetHeight;requestAnimationFrame(()=>c.classList.add("open"));
}
initMap=function(){
  base.initMap();if(!mapInstance)return;
  places.filter(p=>p.lat!=null).forEach(p=>{const m=L.marker([+p.lat,+p.lng],{icon:placeIcon(p.categoria),title:p.nombre}).addTo(mapInstance);m.on("click",()=>openPlace(p,m))});
  mapInstance.on("click",closePlace);
  // Pulsación larga en celular (clic derecho en computadora)
  mapInstance.on("contextmenu",e=>{closePlace();setDestination(e.latlng,"Punto elegido");planTrip()});
};
searchDestination=async function(){
  const q=norm($("#destinationInput")?.value),p=q&&places.find(x=>x.lat!=null&&[x.nombre,...(x.aliases||[])].some(a=>norm(a).includes(q)));
  if(!p)return base.searchDestination();
  setDestination(p,p.nombre);planTrip();
};

const getPosition=()=>userPosition?Promise.resolve():new Promise((ok,no)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(r=>{updatePosition(r);ok()},e=>no(geoError(e)),{enableHighAccuracy:true,timeout:15000}):no("Tu dispositivo no tiene GPS"));
const slice=(pts,i,j)=>{const s=pts.slice(Math.min(i,j),Math.max(i,j)+1);return i>j?s.reverse():s};
const length=s=>s.slice(1).reduce((t,p,k)=>t+distanceMeters(s[k],p),0);
function lineDistance(p,pts){
  const k=Math.cos(p.lat*Math.PI/180)*111320,X=q=>[(q.lng-p.lng)*k,(q.lat-p.lat)*110540];
  return Math.min(...pts.slice(1).map((q,i)=>{const a=X(pts[i]),b=X(q),dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dy)/(dx*dx+dy*dy||1)));return Math.hypot(a[0]+t*dx,a[1]+t*dy)}));
}

planTrip=async function(){
  if(!destinationPosition)return toast("Mantén presionado el mapa o busca un destino");
  try{await getPosition()}catch(e){return toast(e)}
  const from=userPosition,to=destinationPosition;
  const routes=cachedRoutes.filter(r=>r.status==="approved").map(r=>({...r,pts:validPoints(r)})).filter(r=>r.pts.length>1);
  const nodes=routes.flatMap(r=>r.pts.map((p,i)=>({r,p,i})).filter(n=>n.p.isStop));
  // Dijkstra: caminar pesa 4 veces más y cada transbordo penaliza
  const cost=nodes.map(n=>distanceMeters(from,n.p)*4),prev=[],seen=new Set();
  while(seen.size<nodes.length){
    let u=-1;cost.forEach((c,i)=>{if(!seen.has(i)&&(u<0||c<cost[u]))u=i});seen.add(u);
    const a=nodes[u];
    nodes.forEach((b,v)=>{
      if(seen.has(v))return;let w;
      if(a.r===b.r){if(Math.abs(u-v)!==1)return;w=length(slice(a.r.pts,a.i,b.i))}
      else{const d=distanceMeters(a.p,b.p);if(d>300)return;w=d*4+1000}
      if(cost[u]+w<cost[v]){cost[v]=cost[u]+w;prev[v]=u}
    });
  }
  let end,score=Infinity;nodes.forEach((n,i)=>{const s=cost[i]+distanceMeters(n.p,to)*4;if(s<score){score=s;end=i}});
  const legs=[];
  for(let i=end;i!==undefined;i=prev[i]){const n=nodes[i];if(legs[0]?.r===n.r)legs[0].a=n;else legs.unshift({r:n.r,a:n,b:n})}
  let rides=legs.filter(l=>l.a!==l.b);
  const walked=rides.reduce((t,l,i)=>t+distanceMeters(i?rides[i-1].b.p:from,l.a.p),0)+(rides.length?distanceMeters(rides.at(-1).b.p,to):0);
  if(walked>=distanceMeters(from,to))rides=[];
  const stops=[from,...rides.flatMap(l=>[l.a.p,l.b.p]),to],walks=[];
  for(let i=0;i<stops.length;i+=2)walks.push(await pedestrianLeg(stops[i],stops[i+1]));
  if(to!==destinationPosition)return; // eligió otro punto mientras se calculaba

  const step=(n,t,s)=>`<div class="trip-step"><span class="step-number">${n}</span><div><b>${t}</b><small>${s}</small></div></div>`;
  const walk=(n,t,w)=>step(n,t,`${fmtDistance(w.distance)} a pie${w.source==="street"?"":" (línea recta aproximada)"}`);
  const near=routes.map(r=>({r,d:lineDistance(to,r.pts)})).sort((a,b)=>a.d-b.d)[0];
  const stop=nodes.map(n=>({n,d:distanceMeters(from,n.p)})).sort((a,b)=>a.d-b.d)[0];
  let html=near?step("★",`Pasa más cerca: ${esc(near.r.name)}`,`A ${fmtDistance(near.d)} del punto elegido`):"";
  if(stop)html+=step("●",`Tu parada más cercana: ${esc(stop.n.p.name)}`,`${fmtDistance(stop.d)} · ${esc(stop.n.r.name)}`);
  if(rides.length){
    const n=rides.length-1;
    html+=`<div class="trip-summary"><b>${n?`${n} transbordo${n>1?"s":""}`:"Ruta directa, sin transbordos"}</b></div>`;
    rides.forEach((l,i)=>html+=walk("🚶",`Camina a ${esc(l.a.p.name)}`,walks[i])+step(i+1,`Toma ${esc(l.r.name)}`,`Baja en ${esc(l.b.p.name)}`));
    html+=walk("🚶","Camina a tu destino",walks.at(-1));
  }else html+=`<div class="notice">${routes.length?"Te conviene ir caminando.":"Aún no hay rutas con recorrido trazado."}</div>`+walk("🚶","Camina a tu destino",walks[0]);
  plannedTrip={html,walks,rides};renderTripPlan();drawPlannedTrip();$("#mapSheet")?.snapTo?.(1);
};
renderTripPlan=function(){const o=$("#tripPlan");if(o&&plannedTrip)o.innerHTML=plannedTrip.html};
drawPlannedTrip=function(){
  if(!mapInstance||!plannedTrip)return;clearPlannedLayers();
  const draw=(c,o)=>plannedLayers.push(L.polyline(c,{weight:6,...o}).addTo(mapInstance));
  plannedTrip.rides.forEach(l=>draw(slice(l.r.pts,l.a.i,l.b.i).map(p=>[p.lat,p.lng]),{color:l.r.color}));
  plannedTrip.walks.forEach(w=>draw(w.coords,{color:"#0F172A",dashArray:"1 11",lineCap:"round"}));
  mapInstance.fitBounds(L.latLngBounds(plannedLayers.flatMap(x=>x.getLatLngs())).pad(.2));
};

// ---- Administrador ----
adminPage=function(){
  const row=(title,sub,k,id)=>`<div class="card row between"><div><b>${esc(title)}</b><div class="tiny muted">${esc(sub)}</div></div><div><button class="btn small" data-adm="${k}|${esc(id)}">Editar</button><button class="btn danger small" data-rm="${k}|${esc(id)}">Borrar</button></div></div>`;
  return base.adminPage()+`<h3>Editar rutas</h3><div class="feed">${cachedRoutes.filter(r=>r.status!=="pending").map(r=>row(r.name,validPoints(r).length>1?"Trazada":"Sin recorrido",r.transbus?"t":"r",r.id)).join("")}</div><h3>Lugares</h3><button class="btn primary wide" data-adm="p|">+ Agregar lugar</button><div class="feed">${places.map(p=>row(p.nombre,p.categoria,"p",p.id)).join("")}</div>`;
};
const done=async({data,error})=>{
  if(error)return err(error);
  if(!data||data.length===0)return toast("Sin permiso o falta ejecutar el SQL nuevo");
  editing=null;draft=[];draftName="";await refresh("admin");toast("Cambios guardados");
};
async function uploadPhoto(file){
  const img=await createImageBitmap(file),s=Math.min(1,1200/Math.max(img.width,img.height));
  const c=Object.assign(document.createElement("canvas"),{width:img.width*s,height:img.height*s});
  c.getContext("2d").drawImage(img,0,0,c.width,c.height);
  const blob=await new Promise(ok=>c.toBlob(ok,"image/jpeg",.82)),path=crypto.randomUUID()+".jpg",store=sb.storage.from("lugares");
  const{error}=await store.upload(path,blob,{contentType:"image/jpeg"});if(error)throw error;
  return store.getPublicUrl(path).data.publicUrl;
}
function editPlace(id){
  const p=places.find(x=>x.id===id)||{},fotos=p.fotos?.length?[...p.fotos]:p.imagen?[p.imagen]:[],v=$("#view");let idx=0;
  const field=(label,name,val,extra="")=>`<label>${label}<input name="${name}" value="${esc(String(val??""))}" ${extra}></label>`;
  window.scrollTo(0,0);
  v.innerHTML=`<div class="edit-head"><button type="button" data-back aria-label="Volver">←</button><h2>${id?"Editar":"Agregar"} lugar</h2></div><form class="card place-form">${field("Nombre del lugar","nombre",p.nombre,"required")}<label>Categoría<select name="categoria">${[...new Set([...PLACE_CATS,p.categoria].filter(Boolean))].map(c=>`<option value="${esc(c)}"${c===p.categoria?" selected":""}>${esc(catName(c))}</option>`).join("")}</select></label>${field("Dirección / Ubicación","direccion",p.direccion)}<label>Descripción<textarea name="descripcion_corta" rows="3">${esc(p.descripcion_corta||"")}</textarea></label><b>Coordenadas</b><div class="two">${field("Latitud","lat",p.lat,'type="number" step="any"')}${field("Longitud","lng",p.lng,'type="number" step="any"')}</div><b>Fotos del lugar</b><div class="thumbs"></div><input type="file" accept="image/*" hidden><b>Rutas que pasan por aquí</b><details class="multi"><summary></summary>${cachedRoutes.filter(r=>r.status==="approved").map(r=>`<label><input type="checkbox" value="${esc(r.id)}" data-s="${esc(r.codigo||r.name)}"${p.rutas?.includes(String(r.id))?" checked":""}>${esc(r.name)}</label>`).join("")}</details><button class="btn primary wide">Guardar cambios</button><button type="button" class="btn wide" data-back>Cancelar</button></form>`;
  const form=v.querySelector("form"),thumbs=form.querySelector(".thumbs"),file=form.querySelector("[type=file]"),multi=form.querySelector(".multi");
  const picked=()=>[...multi.querySelectorAll(":checked")];
  const chips=()=>multi.querySelector("summary").innerHTML=picked().map(i=>`<span>${esc(i.dataset.s)}</span>`).join("")||"Selecciona rutas";
  const paint=()=>thumbs.innerHTML=fotos.map((u,i)=>`<div><img src="${esc(u)}" alt=""><button type="button" data-ed="${i}" aria-label="Cambiar foto">✎</button><button type="button" data-x="${i}" aria-label="Quitar foto">✕</button></div>`).join("")+`<button type="button" class="add" data-ed="">＋ Agregar foto</button>`;
  chips();paint();multi.onchange=chips;
  v.querySelectorAll("[data-back]").forEach(b=>b.onclick=()=>renderPage());
  thumbs.onclick=e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.x!==undefined){fotos.splice(+b.dataset.x,1);return paint()}idx=b.dataset.ed===""?fotos.length:+b.dataset.ed;file.click()};
  file.onchange=async()=>{if(!file.files[0])return;toast("Subiendo foto…");try{fotos[idx]=await uploadPhoto(file.files[0]);paint();toast("Foto lista")}catch(e){toast("No se pudo subir: "+e.message)}file.value=""};
  form.onsubmit=async e=>{
    e.preventDefault();const d=Object.fromEntries(new FormData(form)),lat=d.lat===""?null:+d.lat,lng=d.lng===""?null:+d.lng;
    if(!d.nombre.trim()||(lat===null)!==(lng===null))return toast("Revisa el nombre y las coordenadas");
    Object.assign(d,{lat,lng,fotos,imagen:fotos[0]||"",rutas:picked().map(i=>i.value)});
    done(await(id?sb.from("places").update(d).eq("id",id):sb.from("places").insert({id:crypto.randomUUID(),...d})).select("id"));
  };
}
function editRoute(kind,id){
  const r=cachedRoutes.find(x=>x.id===id);editing={kind,id,type:r.transport_type,codigo:r.codigo};
  draft=validPoints(r);draftName=r.name;selectedColor=r.color;go("builder");
}
async function removeItem(kind,id){
  if(!confirm("¿Borrar definitivamente?"))return;
  done(await(kind==="r"?sb.rpc("admin_delete_route",{target:id}):sb.from(kind==="t"?"transbus_routes":"places").delete().eq("id",id).select("id")));
}
bindPage=function(){
  base.bindPage();
  document.querySelectorAll("[data-adm]").forEach(b=>b.onclick=()=>{const [k,id]=b.dataset.adm.split("|");k==="p"?editPlace(id):editRoute(k,id)});
  document.querySelectorAll("[data-rm]").forEach(b=>b.onclick=()=>removeItem(...b.dataset.rm.split("|")));
  if(page==="builder"&&editing){$("#routeName").value=draftName;const s=$("#routeType");if(s)s.value=editing.type;const btn=$("#submitRoute");if(btn)btn.textContent="Guardar cambios"}
};
go=function(p,dir){if(p!=="builder"&&editing){editing=null;draft=[];draftName=""}base.go(p,dir)};
submitRoute=async function(){
  if(!editing)return base.submitRoute();
  const name=$("#routeName").value.trim();
  if(!name||draft.filter(p=>p.isStop!==false).length<2)return toast("Escribe el nombre y agrega al menos dos paradas");
  const points=draft.map((p,i)=>({...p,order:i}));
  done(await(editing.kind==="t"
    ?sb.from("transbus_routes").update({nombre:name.replace(editing.codigo+" ",""),points,color:selectedColor}).eq("id",editing.id).select("id")
    :sb.rpc("admin_update_route",{target:editing.id,p_name:name,p_type:$("#routeType").value||editing.type,p_color:selectedColor,p_points:points})));
};
start();
