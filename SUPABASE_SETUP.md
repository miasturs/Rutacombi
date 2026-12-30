# RutaCombi V2

Aplicación web progresiva para rutas comunitarias. Esta versión incorpora autenticación y persistencia con Supabase, políticas RLS, moderación en PostgreSQL, mapa real con Leaflet/OpenStreetMap y trazado mediante coordenadas geográficas.

## 1. Configurar Supabase

1. Crea un proyecto en https://supabase.com/.
2. En **SQL Editor**, ejecuta todo el contenido de `supabase-schema.sql`.
3. En **Project Settings → API**, copia la Project URL y la clave `anon` / `publishable`.
4. Abre `config.js` y sustituye:
   - `https://TU-PROYECTO.supabase.co`
   - `TU_SUPABASE_ANON_O_PUBLISHABLE_KEY`
5. En **Authentication → URL Configuration**, agrega el dominio donde publicarás la app a Site URL y Redirect URLs.
6. Configura confirmación de correo y límites de autenticación en Supabase.

La clave anon/publishable está diseñada para estar en el cliente. **Nunca pongas la clave `service_role` en `config.js`, HTML o JavaScript.** RLS debe permanecer habilitado.

## 2. Crear el primer administrador

1. Registra normalmente tu cuenta desde RutaCombi.
2. Confirma el correo si Supabase lo solicita.
3. En Supabase SQL Editor ejecuta, sustituyendo el correo por el de tu cuenta:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users
  where lower(email) = lower('tu-correo@ejemplo.com')
);
```

La promoción se hace desde el panel SQL de confianza. La app no permite que el usuario se otorgue el rol ni modifique créditos.

## 3. Ejecutar en local

Desde la carpeta del proyecto:

```bash
python -m http.server 8000
```

Abre `http://localhost:8000`. Para autenticación real debes haber configurado Supabase y usar un origen incluido en Redirect URLs. La ubicación funcionará en localhost; en producción publica siempre por HTTPS.

## 4. Publicar

Puedes desplegar la carpeta en un hosting estático compatible (Netlify, Vercel, Cloudflare Pages o similar). El archivo `_headers` incluye una política CSP para plataformas que admiten ese formato. Si tu hosting usa otro mecanismo, configura los encabezados equivalentes.

Después de desplegar:
- Agrega el dominio final a Supabase Auth Redirect URLs.
- Prueba alta, confirmación, inicio/cierre de sesión y recuperación de contraseña.
- Prueba cuentas normales y administrador por separado.
- Mantén RLS activado y revisa logs de Supabase.

## Funciones de esta versión

- Registro, inicio de sesión, cierre de sesión y recuperación de contraseña con Supabase Auth.
- Perfiles asociados al UUID de autenticación; no se usa el nombre como identidad.
- Roles y créditos controlados desde PostgreSQL.
- Rutas con coordenadas reales y puntos guardados por orden.
- Trazador Leaflet: agregar paradas tocando el mapa y mover marcadores.
- Mapa real con OpenStreetMap y geometría individual de cada ruta aprobada.
- Ubicación del dispositivo mediante permiso del navegador, con opción de seguimiento y botón para detenerlo.
- Recomendaciones de rutas ordenadas por distancia a la parada más cercana; búsqueda de destino para comparar la cercanía de las rutas al origen y destino.
- La ubicación se procesa en el navegador y no se guarda en el perfil ni se envía a Supabase.
- Foro con publicaciones, comentarios persistentes y un apoyo por cuenta.
- Panel administrativo con aprobación, solicitud de ajustes, rechazo y ocultación de publicaciones.
- Nota de moderación visible al autor en su perfil.
- Escapado de contenido dinámico y validación de datos.
- PWA con caché versionada del shell.

## Límites y tareas antes de operación pública

- Las rutas son propuestas comunitarias; deben verificarse con operadores y autoridades antes de presentarse como servicio confirmado.
- La geolocalización requiere permiso del usuario y un contexto seguro (HTTPS o localhost). Si no concede permiso, la app sigue mostrando el mapa general.
- Las recomendaciones calculan proximidad en línea recta a las paradas registradas; no equivalen a distancia caminando, tiempo de viaje, ni confirman que la unidad esté operando.
- La búsqueda de destinos consulta Nominatim/OpenStreetMap. Respeta sus políticas de uso y no implementes autocompletado con solicitudes continuas.
- El mapa usa teselas de OpenStreetMap y requiere internet para cartografía. El shell de la PWA puede abrir offline, pero autenticación, sincronización, geocodificación y mapas necesitan conexión.
- La app no rastrea vehículos en vivo, no calcula ETA ni verifica horarios.
- El servicio de teselas de OpenStreetMap tiene política de uso; para tráfico alto contrata un proveedor de teselas o aloja una solución adecuada.
- Configura copias de seguridad, monitoreo, límites de uso y moderación operativa.
- La CSP `_headers` es un ejemplo para hosts que soportan ese archivo; confirma que el hosting la aplica realmente.
- Revisa las políticas SQL con pruebas de seguridad antes de producción.

## Estructura

- `index.html`: entrada y dependencias.
- `styles.css`: sistema visual responsive.
- `app.js`: interfaz y lógica de cliente.
- `config.js`: URL y clave pública de Supabase.
- `supabase-schema.sql`: tablas, triggers, funciones y políticas RLS.
- `sw.js`: service worker versionado.
- `manifest.webmanifest`: instalación PWA.
- `assets/`: logotipo optimizado.


## Planificador multimodal V2.3

En Mapa, pulsa **Usar mi ubicación**, busca un destino y selecciona **Planear viaje completo**. El algoritmo conecta paradas consecutivas de rutas aprobadas, permite transbordos entre paradas de rutas distintas separadas hasta 300 metros y estima los tramos peatonales con Valhalla. Las rutas comunitarias se consideran bidireccionales. La duración de combi es aproximada y no representa frecuencia ni horario real. Los servicios públicos de geocodificación y ruteo son de mejor esfuerzo; antes de un lanzamiento público con usuarios reales, contrata o aloja servicios con capacidad y condiciones de uso adecuadas.
