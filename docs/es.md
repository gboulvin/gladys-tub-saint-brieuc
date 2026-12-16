# TUB Saint-Brieuc

Los próximos autobuses de su parada de la red TUB (Saint-Brieuc Armor Agglomération) en Gladys.

La integración lee los **horarios teóricos** que la red publica como datos abiertos (archivo GTFS). No conoce retrasos ni supresiones: el flujo en tiempo real de la red no está documentado. Solo acceso a la nube, sin cuenta ni clave de API. Funciona en Francia.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **TUB Saint-Brieuc** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** de la integración:

- **Nombre de la parada**: el nombre de su parada como en los horarios TUB, por ejemplo `Gare Centre`. Mayúsculas y acentos no importan. Se vigilan todos los andenes con este nombre.
- **Línea (opcional)**: seguir una sola línea (`B`, `teo`...). Vacío significa todas las líneas.
- **Aviso antes del autobús (min)**: plazo del disparador «Autobús cerca» (5 por defecto).
- **Salidas mostradas**: número de salidas que muestran el dispositivo y el widget (5 por defecto).

Haga clic en **Probar la parada y los horarios**: la integración indica el próximo autobús, o propone nombres de parada parecidos si no encuentra la suya. Se sigue una sola parada por instalación.

Los horarios (1,3 MB) se descargan una vez al día y se guardan en el volumen de datos de la integración. Si la descarga falla, se usa el archivo anterior.

## Uso

El dispositivo **TUB - nombre de la parada** aparece en la pestaña Descubrimiento. Añádalo y úselo en sus paneles y escenas:

- **Próximo autobús**: minutos hasta la próxima salida (actualizado cada minuto);
- **Próximas salidas**: la lista, por ejemplo `08:00 B → Langueux Poste (5 min)`.

## Escenas y paneles

- **Disparador «Autobús cerca»**: se activa una vez por autobús cuando sale dentro del plazo de aviso. Filtro opcional: la línea. Variables: `line`, `destination`, `minutes`, `time`.
- **Acción «Obtener el próximo autobús»**: lee la próxima salida, opcionalmente de una línea. Salidas: `found`, `minutes`, `line`, `destination`, `time`.
- **Acción «Actualizar los horarios»**: vuelve a descargar los horarios de la red. Salida: `departures`.
- **Widget «Próximos autobuses»**: minutos para el próximo autobús, lista de las próximas salidas y un botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-tub-saint-brieuc/issues).
