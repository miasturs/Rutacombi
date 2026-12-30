# RutaCombi V2.3 · Planificador comunitario

Aplicación web progresiva para publicar, revisar y consultar rutas comunitarias. Incluye autenticación Supabase, PostgreSQL con RLS, mapa Leaflet/OpenStreetMap, geolocalización local, búsqueda de destinos y planificador multimodal experimental.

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
