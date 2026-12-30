# RutaCombi V2.5 · Rediseño de interfaz

Aplicación web progresiva para publicar, revisar y consultar rutas comunitarias. Esta versión incorpora una actualización visual responsive inspirada en las referencias de diseño: jerarquía más clara, tarjetas refinadas, encabezado azul marino y navegación móvil optimizada. Incluye autenticación Supabase, PostgreSQL con RLS, mapa Leaflet/OpenStreetMap, geolocalización local, búsqueda de destinos y planificador multimodal experimental.

## Actualización de interfaz

Este paquete de actualización no incluye `config.js` intencionalmente: conserva el archivo `config.js` que ya tienes configurado con tu proyecto Supabase. Reemplaza los demás archivos del sitio por los incluidos aquí.

## Configuración y puesta en marcha

Sigue **SUPABASE_SETUP.md**. Debes crear el proyecto Supabase, ejecutar `supabase-schema.sql`, configurar `config.js`, promover una cuenta administradora y publicar el sitio bajo HTTPS.

Para pruebas locales: `python -m http.server 8000` y abre `http://localhost:8000`.

## Planificador de viaje

1. Entra a Mapa y concede permiso para usar tu ubicación.
2. Busca el destino (geocodificación con Nominatim / OpenStreetMap).
3. Pulsa **Planear viaje completo**.
4. La app busca paradas cercanas, calcula una conexión sobre las rutas aprobadas, permite transbordos entre paradas de distintas rutas separadas hasta 300 m y calcula tramos a pie con Valhalla cuando el servicio está disponible.
5. Si Valhalla no responde, muestra una estimación en línea recta claramente identificada como tal.

Las rutas de combi se calculan a partir de los puntos que aporta la comunidad; por ahora se consideran bidireccionales. No se conocen horarios, frecuencias, tarifas, disponibilidad en tiempo real ni el recorrido vial exacto entre paradas. La duración de los tramos de combi es una aproximación, no un horario oficial. Antes de anunciar viajes reales, cada recorrido debe validarse con operadores y usuarios, agregar sentido de circulación, horarios y reglas de servicio.

## Dependencias externas y límites

- Supabase: cuentas, datos y permisos.
- OpenStreetMap: mapa base; Nominatim para búsqueda de lugares. Respeta sus políticas de uso y no lo uses como servicio de geocodificación masiva.
- Valhalla demo: rutas peatonales de mejor esfuerzo. El servidor público no ofrece garantía de disponibilidad ni debe soportar tráfico de producción. Para lanzar a escala, contrata/alberga un motor de rutas y configura su URL.
- GPS: requiere permiso del usuario y HTTPS (localhost sirve para desarrollo). La posición se usa en memoria del navegador y no se guarda en el perfil.
- PWA: la interfaz puede abrir desde caché; ubicación, búsqueda, autenticación, mapas y sincronización requieren conexión.

## Antes de abrir al público

- Reemplaza la clave de Supabase en `config.js` por la clave pública anon/publishable; nunca uses `service_role` en cliente.
- Configura dominio, correo, recuperación de cuenta, backups, alertas, límites de Auth y políticas RLS.
- Verifica que el hosting aplique los encabezados de `_headers`.
- Revisa atribución y política de uso de OpenStreetMap/Nominatim y sustituye servicios demo por proveedores adecuados para el volumen previsto.
- Prueba en Android/iOS y varios navegadores, incluidos permisos de ubicación denegados, GPS impreciso, red lenta y rutas sin conexión.
- Audita SQL/RLS y realiza pruebas con cuentas normales y administradoras.
- No describas las rutas como servicio oficial o garantizado hasta verificarlas con los operadores y autoridades correspondientes.

## Archivos

- `index.html`: entrada web.
- `styles.css`: interfaz responsive.
- `app.js`: aplicación y planificador.
- `config.js`: configuración pública de Supabase.
- `supabase-schema.sql`: esquema, funciones y RLS.
- `sw.js`: caché PWA versionada.
- `manifest.webmanifest`: instalación como app.
- `SUPABASE_SETUP.md`: guía de backend y despliegue.


## Actualización V2.5 — mapa limpio
- Mapa base CARTO Positron: fondo claro, calles y etiquetas con menos ruido visual.
- Recorridos con trazos más finos y suaves.
- Solo se destacan los puntos de inicio y fin de cada recorrido; las paradas intermedias siguen disponibles en la ficha emergente de la ruta.
- El trazador de rutas utiliza el mismo mapa base simplificado.
