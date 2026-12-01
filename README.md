# Ruta Solidaria — Portal de solicitudes

Módulo independiente del panel administrativo. Contiene HTML, CSS y JavaScript modular con Supabase JS v2.

## Estructura
- `index.html`: portal público con registro guiado de cuatro pasos y seguimiento.
- `styles.css`: diseño responsive.
- `app.js`: validaciones, wizard, envío y consulta.
- `supabase-config.js`: URL y publishable key del proyecto.
- `database/schema.sql`: tablas, índices, cálculo de prioridad, RLS y RPC pública limitada.

## Puesta en marcha
1. En Supabase, abre SQL Editor.
2. Ejecuta el contenido completo de `database/schema.sql`.
3. Verifica que las tablas `solicitudes` y `solicitud_seguimientos` existan.
4. Sirve la carpeta con Live Server o un servidor estático. No abras el HTML directamente como `file://`, porque usa módulos ES.
5. Prueba un registro con datos ficticios y luego consulta el código generado.

## Seguridad
- La clave `sb_publishable_...` es una clave pública diseñada para el cliente; nunca se debe usar una `service_role`.
- RLS permite insertar solicitudes con consentimiento, pero no permite leer la tabla públicamente.
- El seguimiento utiliza la función `consultar_solicitud`, que devuelve estado, prioridad y novedades visibles; no devuelve DNI, teléfono, correo ni dirección.
- Para producción aún se necesita protección anti-spam/rate limiting, controles de abuso, validación del proceso de consentimiento y políticas administrativas autenticadas.
- Los criterios de puntaje son orientativos; la decisión final debe ser revisada por personal autorizado y no puede basarse únicamente en el puntaje.

## Nota sobre el conteo familiar
Los contadores de menores, adultos mayores y movilidad reducida representan grupos que pueden superponerse. Cada contador se valida individualmente para que no exceda el total de integrantes; una persona puede estar en más de una categoría. El puntaje inicial considera la presencia de cada grupo, no suma puntos por cada persona de ese grupo. Estos parámetros deben ser revisados y aprobados por la organización.
