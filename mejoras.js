// Panel admin en tarjetas, perfiles, autocompletado y puntos en el mapa

// ---- Admin ----
const admState={open:{},all:{}};
const AI={f:"M3 6h6l2 2h10v11H3z",r:"M4 20l4-1 11-11-3-3L5 16zM14 7l3 3",p:"M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12zM12 7a2 2 0 1 0 0 4a2 2 0 0 0 0-4",u:"M9 4a3 3 0 1 0 0 6a3 3 0 0 0 0-6M3 20c0-8 12-8 12 0M16 5a3 3 0 0 1 0 6M17 14q4 1 4 6",v:"M5 12l4 4L19 6",s:"M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M16 16l4 4"};
const acRow=(title,sub,btns,tag="")=>`<div class="ac-row" data-tag="${esc(tag)}"><div><b>${esc(title)}</b><small>${esc(sub)}</small></div><div class="ac-act">${btns}</div></div>`;
const editDel=(k,id)=>`<button data-adm="${k}|${esc(id)}">Editar</button><button class="red" data-rm="${k}|${esc(id)}">Borrar</button>`;
function acCard(k,title,count,unit,rows,hint,extra=""){
  return `<section class="ac${admState.open[k]?" open":""}" data-k="${k}"><button type="button" class="ac-h">${svg(AI[k])}<b>${title}</b><span class="ac-n">${k==="f"?count:`${count} ${unit}`}</span><em></em></button><div class="ac-tools"><label class="ac-s">${svg(AI.s)}<input type="search" placeholder="${hint}" aria-label="${hint}"></label>${extra}</div><p class="ac-off">● Oculto · <span>${count} ${unit}</span></p><div class="ac-wrap"><div><div class="ac-body">${rows}</div><button type="button" class="ac-more"></button></div></div></section>`;
}
adminPage=function(){
  const pend=base.adminPage().split("<h3>Publicaciones")[0].replace("<h3>Rutas por aprobar e implementar</h3>","");
  const routes=cachedRoutes.filter(r=>r.status!=="pending"),n=cachedRoutes.length-routes.length;
  admState.open.v??=n>0;
  const posts=cachedPosts.map(p=>acRow(p.title||p.body,`${p.author_name} · ${p.category}`,p.status==="hidden"?"<button disabled>Oculta</button>":`<button data-hide="${esc(p.id)}">Ocultar</button>`,p.status==="hidden"?"Ocultas":p.category)).join("");
  const filter=`<select class="ac-f" aria-label="Mostrar"><option value="">Mostrar</option>${["Reporte","Tránsito","Pregunta","Sugerencia","Nueva ruta","Ocultas"].map(x=>`<option>${x}</option>`).join("")}</select>`;
  return `<div class="adm">${acCard("f","Publicaciones",cachedPosts.length,"publicaciones",posts,"Buscar publicación…",filter)}${acCard("r","Editar rutas",routes.length,"rutas",routes.map(r=>acRow(r.name,validPoints(r).length<2?"Sin recorrido":r.status==="approved"?"Activo":"Rechazada",editDel(r.transbus?"t":"r",r.id))).join(""),"Buscar ruta…")}${acCard("p","Lugares",places.length,"lugares",places.map(p=>acRow(p.nombre,catName(p.categoria),editDel("p",p.id))).join(""),"Buscar lugar…",'<button type="button" class="ac-add" data-adm="p|">＋ Agregar lugar</button>')}${acCard("u","Usuarios","…","usuarios","","Buscar usuario…")}${acCard("v","Por aprobar",n,"rutas",pend,"Buscar propuesta…")}</div>`;
};
function paint(s){
  const k=s.dataset.k,q=norm(s.querySelector("input").value),f=s.querySelector("select")?.value||"";
  const rows=[...s.querySelectorAll(".ac-row,.admin-card")],hit=rows.filter(r=>norm(r.textContent).includes(q)&&(!f||r.dataset.tag===f));
  const all=q||f||admState.all[k]||k==="v"; // los mini mapas no se ocultan
  rows.forEach(r=>r.hidden=!hit.includes(r)||(!all&&hit.indexOf(r)>2));
  const m=s.querySelector(".ac-more");m.hidden=!!(q||f)||k==="v"||hit.length<=3;
  m.innerHTML=admState.all[k]?"<span>▲ Mostrar menos</span>":`<span>▼ Desplegar todo (${hit.length-3} más)</span><span>Ver todo (${hit.length}) ⌄</span>`;
}
const setOpen=(s,v)=>{admState.open[s.dataset.k]=v;s.classList.toggle("open",v)};
function adminInit(){
  document.querySelectorAll(".ac").forEach(s=>{
    s.querySelector(".ac-h").onclick=()=>setOpen(s,!s.classList.contains("open"));
    s.querySelector(".ac-s input").oninput=()=>{setOpen(s,true);paint(s)};
    const f=s.querySelector("select");if(f)f.onchange=()=>{setOpen(s,true);paint(s)};
    s.querySelector(".ac-more").onclick=()=>{admState.all[s.dataset.k]=!admState.all[s.dataset.k];paint(s)};
    paint(s);
  });
}
loadUsers=async function(){
  if(page!=="admin"||profile?.role!=="admin")return;
  const{data,error}=await sb.rpc("admin_list_users");if(error)return err(error);
  const s=$('.ac[data-k="u"]');if(!s)return;
  s.querySelector(".ac-body").innerHTML=data.map(u=>acRow(u.display_name,u.role==="admin"?"Administrador":u.blocked?"Bloqueado":"Usuario",u.role==="admin"?"":`<button type="button" class="${u.blocked?"":"red"}" data-block="${esc(u.id)}" data-name="${esc(u.display_name)}" data-value="${!u.blocked}">${u.blocked?"Desbloquear":"Bloquear"}</button>`)).join("");
  s.querySelector(".ac-n").textContent=s.querySelector(".ac-off span").textContent=`${data.length} usuarios`;
  paint(s);
};

// ---- Perfil al tocar al autor de una publicación ----
document.addEventListener("click",async e=>{
  const top=e.target.closest(".post .post-top");
  if(!top||e.target.closest(".post-menu"))return;
  const id=top.parentElement.querySelector("[data-comments]")?.dataset.comments,post=cachedPosts.find(x=>String(x.id)===id);
  if(!post)return;
  // La base solo entrega el perfil completo al propio usuario y al administrador
  const u=sb&&currentUser?(await sb.from("profiles").select("display_name,role,credits,blocked,created_at").eq("id",post.user_id).maybeSingle()).data:null;
  const name=u?.display_name||post.author_name,posts=cachedPosts.filter(x=>x.user_id===post.user_id&&x.status!=="hidden"),routes=cachedRoutes.filter(r=>r.user_id===post.user_id&&r.status==="approved");
  const info=u?`<p>${u.role==="admin"?"Administrador":u.blocked?"Bloqueado":"Activo"} · ${+u.credits||0} créditos<br><small>Miembro desde ${new Date(u.created_at).toLocaleDateString("es-MX")}</small></p>`:"";
  openSheet(`<div class="post-top"><div class="mini-avatar">${esc(initials(name))}</div><h2>${esc(name)}</h2></div>${info}<h3>Publicaciones (${posts.length})</h3>${posts.map(x=>`<p><small>${esc(x.category)}</small><br>${esc(x.body)}</p>`).join("")}<h3>Rutas aprobadas (${routes.length})</h3>${routes.map(r=>`<p>${esc(r.name)}</p>`).join("")}`);
});

// ---- Fijar mi ubicación o mi destino ----
const PIN_SVG=`<svg viewBox="0 0 48 60" width="52" height="64"><path d="M24 2C12 2 3 11 3 23c0 15 21 35 21 35s21-20 21-35C45 11 36 2 24 2z" fill="#0b9e6e"/><circle cx="24" cy="17" r="7" fill="#fff"/><path d="M12 35c1-7 6-10 12-10s11 3 12 10z" fill="#fff"/></svg>`;
function pickOnMap(kind){
  if(!mapInstance||$(".pick"))return;
  closePlace();hideSuggest();
  const map=mapInstance,wrap=map.getContainer().parentElement,me=kind==="origin",ui=document.createElement("div");
  ui.className="pick";
  ui.innerHTML=`<div class="pick-top"><button data-a="no" aria-label="Volver">←</button><div><b>${me?"Fijar mi ubicación":"Fijar mi destino"}</b><small>Arrastra el mapa para indicar ${me?"dónde estás":"a dónde vas"}</small><span>📍 Marcando ${me?"origen":"destino"}</span></div></div><div class="pick-pin"><div class="pick-tip"><b>📍 ${me?"Estás aquí":"Tu destino"}</b><small>Mueve el mapa para ajustar</small></div><i></i><div class="pick-mark">${PIN_SVG}</div></div><div class="pick-fabs"><button data-a="gps" aria-label="Usar GPS">${IC.target}</button><button data-a="back" aria-label="Volver a mi punto">📍</button></div><div class="pick-card"><div class="pick-title"><b>${me?"¿Dónde te encuentras ahora?":"¿A dónde quieres ir?"}</b><span class="pick-badge">📍 MANUAL</span></div><button class="pick-addr" data-a="edit"><span>Buscando dirección…</span><em>✎</em></button><small>Mueve el mapa hasta situar el marcador en ${me?"tu posición actual":"tu destino"}.</small><button class="btn primary wide" data-a="ok">Confirmar ${me?"ubicación actual":"destino"}</button>${me?'<button class="pick-gps" data-a="gps">🛰️ Usar GPS actual</button>':""}</div>`;
  wrap.append(ui);wrap.classList.add("picking");map.invalidateSize();map.off("contextmenu");
  const q=s=>ui.querySelector(s),pinEl=q(".pick-pin"),card=q(".pick-card"),top=q(".pick-top"),label=q(".pick-addr span"),badge=q(".pick-badge");
  const Y=Math.round((top.offsetTop+top.offsetHeight+card.offsetTop)/2)+40;
  pinEl.style.top=Y+"px";q(".pick-fabs").style.top=card.offsetTop-116+"px";
  const spot=()=>map.containerPointToLatLng([map.getSize().x/2,Y]);
  const put=ll=>{map.setView(ll,Math.max(map.getZoom(),16),{animate:false});map.panBy([0,map.getSize().y/2-Y],{animate:false})};
  let timer,seq=0,acc=10;
  async function address(){
    const n=++seq,c=spot();let t=`${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`;
    try{const a=(await(await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=es&lat=${c.lat}&lon=${c.lng}`)).json()).address;
      t=[[a.road,a.house_number].filter(Boolean).join(" "),a.neighbourhood||a.suburb,a.city||a.town||a.village,a.state].filter(Boolean).join(", ")||t}catch(_){}
    if(n===seq&&ui.isConnected)label.textContent=t;
  }
  const lift=()=>pinEl.classList.add("up"),drop=()=>{pinEl.classList.remove("up");clearTimeout(timer);timer=setTimeout(address,900)};
  const manual=()=>{badge.textContent="📍 MANUAL";acc=10};
  const hold=e=>{closePlace();setDestination(e.latlng,"Punto elegido");planTrip()};
  put(userPosition?[userPosition.lat,userPosition.lng]:map.getCenter());
  map.on("movestart",lift).on("moveend",drop).on("dragstart",manual);drop();
  const end=()=>{clearTimeout(timer);map.off("movestart",lift).off("moveend",drop).off("dragstart",manual);map.on("contextmenu",hold);ui.remove();wrap.classList.remove("picking");map.invalidateSize()};
  const actions={
    no:end,
    back:()=>put(userPosition?[userPosition.lat,userPosition.lng]:TABASCO_CENTER),
    gps:()=>navigator.geolocation?.getCurrentPosition(r=>{if(!ui.isConnected)return;put([r.coords.latitude,r.coords.longitude]);acc=r.coords.accuracy;badge.textContent="🛰️ GPS"},e=>toast(geoError(e)),{enableHighAccuracy:true,timeout:15000}),
    edit:async()=>{
      const text=prompt("Escribe una dirección o lugar");if(!text?.trim())return;
      const p=places.find(x=>x.lat!=null&&norm(x.nombre).includes(norm(text)));
      if(p)return put([+p.lat,+p.lng]);
      try{const[r]=await(await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=mx&q=${encodeURIComponent(text+", Tabasco")}`)).json();
        if(!r)return toast("No encontré esa dirección");if(ui.isConnected)put([+r.lat,+r.lon])}catch(_){toast("No se pudo buscar la dirección")}
    },
    ok:()=>{
      const c=spot(),text=label.textContent;pinEl.classList.add("done");q('[data-a="ok"]').disabled=true;
      setTimeout(()=>{
        if(!ui.isConnected)return;end();
        if(me){
          stopLocationWatch();userPosition={lat:c.lat,lng:c.lng,accuracy:acc};drawUserPosition();map.setView(c,16);renderRecommendations();
          const s=$("#locationStatus");if(s)s.textContent="Estás en: "+text;
          toast("Ubicación establecida");if(destinationPosition)planTrip();
        }else{setDestination(c,"Punto elegido");const i=$("#destinationInput");if(i)i.value="Punto elegido";planTrip()}
      },450);
    }
  };
  ui.onclick=e=>{const b=e.target.closest("[data-a]");if(b)actions[b.dataset.a]()};
}

// ---- Buscador con sugerencias ----
const PIN_LINE=AI.p;
function hideSuggest(){$("#suggest")?.remove();$(".float-top")?.classList.remove("open");$(".map-wrap")?.classList.remove("searching")}
function showSuggest(input){
  hideSuggest();
  const float=input.closest(".float-top"),q=norm(input.value),box=document.createElement("div");box.id="suggest";
  float.classList.add("open");float.parentElement.classList.add("searching");
  const rank=p=>{const n=norm(p.nombre);return n.startsWith(q)?0:n.includes(q)?1:norm([...(p.aliases||[]),p.categoria,p.direccion].join(" ")).includes(q)?2:9};
  const found=q?places.filter(p=>p.lat!=null&&rank(p)<9).sort((a,b)=>rank(a)-rank(b)).slice(0,5):[];
  const item=(d,title,sub,run,cls="")=>{
    const b=document.createElement("button");b.type="button";b.className=cls;
    b.innerHTML=`<i>${svg(d)}</i><span><b>${esc(title)}</b><small>${esc(sub)}</small></span>${cls?"<em>›</em>":""}`;
    b.onclick=()=>{hideSuggest();input.blur();run()};box.append(b);
  };
  item(PIN_LINE,"Elegir ubicación en el mapa","Toca para marcar tu destino en el mapa",()=>pickOnMap("destination"),"sg-map");
  found.forEach(p=>item(["museo","centro_historico","centro_cultural"].includes(p.categoria)?PI_PLACE.museo:PIN_LINE,p.nombre,p.direccion||catName(p.categoria),()=>{input.value=p.nombre;setDestination(p,p.nombre);mapInstance.setView([+p.lat,+p.lng],16);planTrip()}));
  if(q)item(AI.s,`Buscar “${input.value.trim()}”`,"En todo el mapa",()=>searchDestination());
  float.append(box);
}
["input","focusin"].forEach(t=>document.addEventListener(t,e=>{if(e.target.id==="destinationInput")showSuggest(e.target)}));
document.addEventListener("click",e=>{if(!e.target.closest(".float-top"))hideSuggest()});
document.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key==="Escape")hideSuggest()});

// ---- Cambio de nombre cada 50 días ----
async function nameCard(){
  if(!currentUser||!sb)return;
  const{data,error}=await sb.from("profiles").select("name_changed_at").eq("id",currentUser.id).maybeSingle();
  if(error||page!=="profile"||$("#nameCard"))return;
  const next=data?.name_changed_at?new Date(Date.parse(data.name_changed_at)+50*864e5):0,wait=next>Date.now();
  const card=document.createElement("section");card.id="nameCard";card.className="card";
  card.innerHTML=`<h3>Nombre de usuario</h3><p class="tiny muted">${wait?`Podrás cambiarlo otra vez el ${next.toLocaleDateString("es-MX",{day:"numeric",month:"long",year:"numeric"})}.`:"Puedes cambiarlo una vez cada 50 días."}</p><input maxlength="30" autocomplete="off" aria-label="Nuevo nombre de usuario" placeholder="Nuevo nombre"${wait?" disabled":""}><p class="tiny" aria-live="polite"></p><button type="button" class="btn primary wide" disabled>Guardar nombre</button>`;
  const out=$("#logout");out?out.before(card):$("#view").append(card);
  const input=card.querySelector("input"),state=card.querySelector("[aria-live]"),save=card.querySelector("button");
  const MSG={libre:"✅ Disponible",ocupado:"❌ Ese nombre no está disponible",invalido:"Usa de 3 a 30 letras, números, espacios, punto o guion",espera:"Aún no cumples los 50 días",bloqueado:"Tu cuenta está bloqueada"};
  let timer,seq=0;
  input.oninput=()=>{
    clearTimeout(timer);const n=input.value.trim(),mine=++seq;save.disabled=true;state.textContent="";
    if(!n||n===profile.display_name)return;
    state.textContent="Comprobando…";
    timer=setTimeout(async()=>{const r=await sb.rpc("check_username",{p_name:n});if(mine!==seq)return;state.textContent=r.error?"No se pudo comprobar":MSG[r.data];save.disabled=r.data!=="libre"},450);
  };
  save.onclick=async()=>{
    const n=input.value.trim();if(!confirm(`¿Cambiar tu nombre a “${n}”? No podrás cambiarlo en 50 días.`))return;
    save.disabled=true;const r=await sb.rpc("change_username",{p_name:n});
    if(r.error)return err(r.error);
    if(r.data!=="ok")return state.textContent=MSG[r.data]||"No se pudo cambiar";
    profile.display_name=n;toast("Nombre actualizado");await refresh("profile");
  };
}

const bindBase=bindPage;
bindPage=function(){
  bindBase();if(page==="admin")adminInit();if(page==="profile")nameCard();
  const bar=page==="map"&&$(".float-top .searchbar");
  if(bar){
    const input=bar.querySelector("input"),mk=(cls,label,text,fn)=>{const b=Object.assign(document.createElement("button"),{type:"button",className:cls,textContent:text,onclick:fn});b.setAttribute("aria-label",label);return b};
    bar.prepend(mk("sb-back","Cerrar búsqueda","←",()=>{hideSuggest();input.blur()}));
    input.after(mk("sb-x","Borrar texto","✕",()=>{input.value="";input.focus();showSuggest(input)}));
  }
  const chips=page==="map"&&$(".float-top .chips");
  if(chips){const b=Object.assign(document.createElement("button"),{type:"button",textContent:"📌 Estoy aquí",className:"chip-here"});b.onclick=()=>pickOnMap("origin");chips.prepend(b)}
};
start();
