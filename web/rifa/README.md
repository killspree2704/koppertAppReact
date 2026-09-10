# Rifa — página web con folios de boleto y códigos QR

Página estática (HTML + CSS + JS, sin build ni servidor) para repartir boletos
de rifa: el participante entra escaneando un QR, escribe un número —o deja que
la página lo elija al azar— y recibe su **folio** con un QR propio.

## Qué hace

- **Entrada por QR**: `qr-acceso.png` / `qr-acceso.svg` apuntan a la URL donde
  publiques la página. La propia página también muestra su QR de acceso en
  pantalla, calculado en vivo desde la URL en la que está abierta.
- **Número → folio**: cualquier entero del rango configurado (por defecto 1–1000)
  se convierte en un folio con formato `PREFIJO-SERIE-NNNN`, por ejemplo
  `KPR-2026-0734`. Botón «Aleatorio» para que la página escoja un número libre.
- **Boleto**: tarjeta imprimible con folio, número, participante, fecha y un QR
  que contiene la URL de verificación del folio (`?folio=KPR-2026-0734`).
- **Verificación**: escanear el QR de un boleto abre la página en modo consulta y
  dice si ese folio está registrado y a nombre de quién.
- **Panel** (`?admin=1`): lista de boletos, exportación a CSV y sorteo del ganador
  entre los boletos registrados.

## Archivos

| Archivo | Para qué |
| --- | --- |
| `index.html` | Estructura de las cuatro vistas (registro, boleto, verificación, panel). |
| `estilos.css` | Estilos, incluido el modo impresión del boleto. |
| `config.js` | **Lo único que hay que editar**: nombre, premio, fecha, rango de folios, prefijo. |
| `app.js` | Lógica: folios, aleatorio, almacenamiento, QR, vistas. |
| `vendor/qrcode.js` | [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) de Kazuhiko Arase (MIT). Genera los QR sin conexión. |
| `tools/generar-qr.mjs` | Script de Node que crea `qr-acceso.png` y `qr-acceso.svg` para la URL que le pases. |
| `tools/construir-una-sola-pagina.mjs` | Empaqueta todo en un solo HTML (`rifa-una-sola-pagina.html`). |
| `rifa-una-sola-pagina.html` | Salida del empaquetador: la página completa en un archivo, sin dependencias. |

## Versión ya publicada

La página está publicada como Artifact de claude.ai en:

```
https://claude.ai/code/artifact/23b19614-4725-42cd-a558-baadf7ac1a14
```

`qr-acceso.png` y `qr-acceso.svg` (en esta carpeta) apuntan a esa URL. Ojo: los
Artifacts nacen **privados**; para que otras personas puedan abrirla hay que
compartirla desde el menú *Share* de la página. Si prefieres una URL pública sin
depender de eso, publica esta carpeta en un hosting propio y regenera el QR con
el comando de abajo.

## Publicar

Es una página estática: sirve la carpeta `web/rifa/` en cualquier hosting
(GitHub Pages, Netlify, Vercel, un bucket, un servidor propio).

```bash
# Prueba local
cd web/rifa && python3 -m http.server 8080     # http://localhost:8080

# QR de acceso apuntando a la URL pública real
node web/rifa/tools/generar-qr.mjs "https://tu-dominio.com/rifa/"
```

El script escribe `qr-acceso.svg` (vectorial, para imprimir a cualquier tamaño)
y `qr-acceso.png` (396×396 px, para compartir). Vuelve a ejecutarlo cada vez que
cambie la URL.

Si abres `index.html` con doble clic (`file://`), el navegador no conoce ninguna
URL pública: llena `urlBase` en `config.js` para que el QR del boleto siga
apuntando a la verificación en línea.

## Configurar la rifa

Edita `config.js`:

```js
window.RIFA_CONFIG = {
  nombre: 'Rifa Koppert',
  premio: 'Pantalla 55"',
  precioBoleto: '$100 MXN',
  fechaSorteo: '2026-12-15',
  organizador: 'Koppert',
  folioMin: 1,
  folioMax: 1000,     // el relleno del folio se ajusta solo (1000 → 0734)
  prefijo: 'KPR',
  serie: '2026',
  urlBase: '',        // solo si abres la página desde file://
};
```

## Límite importante: el registro es por dispositivo

No hay backend. Los boletos se guardan en el `localStorage` del navegador que
los generó, así que:

- dos personas en teléfonos distintos **pueden tomar el mismo número**;
- el panel y la verificación sólo ven los boletos de ese mismo dispositivo;
- borrar los datos del navegador borra el registro.

Sirve tal cual para una rifa pequeña donde una sola persona (con un solo
dispositivo, en un puesto o mostrador) va registrando a los participantes, y
para imprimir boletos. Para una rifa abierta al público hace falta un backend
que reserve el folio de forma central; el proyecto ya tiene Supabase disponible
y bastaría con sustituir `leerBoletos()` / `guardarBoletos()` en `app.js` por
una tabla `boletos` con índice único en `numero`.
