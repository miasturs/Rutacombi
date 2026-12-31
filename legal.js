// Políticas de RutaCombi. Revisa que coincidan con cómo operas la app.
(()=>{
const L=window.RUTACOMBI_LEGAL||{},n=L.responsable||"(nombre pendiente)",d=L.domicilio||"(domicilio pendiente)",c=L.correo||"(correo pendiente)";
const sec=a=>a.map(([h,p])=>`<h4>${h}</h4><p>${p}</p>`).join("");
const T={
privacidad:["Privacidad",`<h3>Aviso de privacidad</h3><p>Actualizado: 31 de diciembre de 2026</p>`+sec([
["Responsable",`${n}, con domicilio en ${d}, responsable de RutaCombi. Contacto: ${c}.`],
["Datos que tratamos","Correo y nombre visible (o los que comparta Google al entrar con tu cuenta), contraseña gestionada por Supabase, tu ubicación si la permites, las rutas y paradas que traces, tus publicaciones, comentarios, votos y créditos. No pedimos datos sensibles."],
["Para qué","Necesarias: crear tu cuenta, mostrar rutas cercanas, grabar trayectos, revisar y publicar aportaciones y asignar créditos. No vendemos tus datos ni los usamos para publicidad."],
["Servicios de terceros","Supabase (cuentas y base de datos); OpenFreeMap y OpenStreetMap (mapas); Nominatim (recibe lo que buscas); Valhalla (recibe coordenadas para calcular recorridos a pie); GitHub Pages, jsDelivr y unpkg (alojamiento y librerías). Pueden recibir tu dirección IP y algunos operan fuera de México."],
["Qué es público","Las rutas aprobadas, publicaciones y comentarios se muestran con tu nombre visible. No incluyas datos personales en ellos."],
["En tu dispositivo","El navegador guarda tu sesión, alguna ubicación reciente y archivos de la app. Puedes borrarlos desde sus ajustes."],
["Limitar el uso y derechos ARCO",`Puedes negar o quitar el permiso de ubicación. Para acceder, rectificar, cancelar u oponerte al uso de tus datos, revocar tu consentimiento o eliminar tu cuenta, escribe a ${c} con tu correo registrado y tu solicitud. Es gratuito; respondemos en un máximo de 20 días hábiles y, si procede, lo aplicamos en los 15 siguientes.`],
["Cambios","Publicaremos cualquier cambio en esta misma sección, con su fecha."]])],
terminos:["Términos",`<h3>Términos de uso</h3>`+sec([
["Información comunitaria","Las rutas, paradas y tiempos son aproximados y no son información oficial. Confírmalos antes de viajar."],
["Uso seguro","No uses la app mientras conduces y cuida tu teléfono al usarlo en la calle."],
["Tus aportaciones","Comparte solo contenido verdadero y respetuoso, que tengas derecho a publicar. Autorizas mostrarlo en RutaCombi. Podemos moderarlo, ocultarlo o suspender cuentas que abusen."],
["Créditos","Son un reconocimiento dentro de la app; no son dinero."]])],
seguridad:["Seguridad",`<h3>Política de seguridad</h3>`+sec([
["Protección","La app se sirve por HTTPS, las cuentas se gestionan con Supabase Auth y una política de contenido limita a qué servidores puede conectarse. Ningún sistema es infalible."],
["Tu cuenta","Usa una contraseña única, no la compartas y cierra sesión en equipos ajenos."],
["Incidentes",`Reporta fallas o accesos indebidos a ${c}. Si una vulneración afecta de forma significativa tus derechos, te avisaremos.`]])]};
document.addEventListener("click",e=>{const b=e.target.closest("[data-legal]");if(!b)return;
let m=document.querySelector(".legal");if(!m){m=document.createElement("div");m.className="legal";document.body.append(m);m.onclick=ev=>{if(ev.target===m||ev.target.closest("[data-close]"))m.remove()}}
const k=b.dataset.legal;m.innerHTML=`<div role="dialog" aria-modal="true"><nav>${Object.entries(T).map(([id,t])=>`<button data-legal="${id}" class="${id===k?"on":""}">${t[0]}</button>`).join("")}<button data-close>Cerrar</button></nav><article>${T[k][1]}</article></div>`});
})();
