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
initMap=function(){
  base.initMap();if(!mapInstance)return;
  places.filter(p=>p.lat!=null).forEach(p=>L.circleMarker([p.lat,p.lng],{radius:6,color:"#fff",weight:2,fillColor:"#0F172A",fillOpacity:.9}).addTo(mapInstance)
    .bindPopup(`${p.imagen?`<img src="${esc(p.imagen)}" width="200" alt="">`:""}<b>${esc(p.nombre)}</b><br>${esc(p.descripcion_corta)}<br><button class="btn primary" data-go="${esc(p.id)}">Cómo llegar</button>`));
  mapInstance.on("popupopen",e=>{const b=e.popup.getElement().querySelector("[data-go]");if(b)b.onclick=()=>{const p=places.find(x=>x.id===b.dataset.go);mapInstance.closePopup();setDestination(p,p.nombre);planTrip()}});
  // Pulsación larga en celular (clic derecho en computadora)
  mapInstance.on("contextmenu",e=>{setDestination(e.latlng,"Punto elegido");planTrip()});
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
async function editPlace(id){
  const p=places.find(x=>x.id===id)||{},data={};
  for(const [key,label] of [["nombre","Nombre"],["categoria","Categoría"],["descripcion_corta","Descripción"],["direccion","Dirección"]]){
    const v=prompt(label,p[key]??"");if(v===null)return;data[key]=v.trim();
  }
  const c=prompt("Coordenadas: latitud, longitud",p.lat!=null?`${p.lat}, ${p.lng}`:"");if(c===null)return;
  const [lat,lng]=c.split(",").map(Number);
  if(!data.nombre||(c.trim()&&!(Number.isFinite(lat)&&Number.isFinite(lng))))return toast("Revisa el nombre y las coordenadas");
  Object.assign(data,{lat:c.trim()?lat:null,lng:c.trim()?lng:null});
  done(await(id?sb.from("places").update(data).eq("id",id):sb.from("places").insert({id:crypto.randomUUID(),...data})).select("id"));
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
