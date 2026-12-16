# Mis cuentas · PWA para iPhone

App de ingresos, gastos, presupuestos mensuales y huchas para gastos trimestrales, semestrales o anuales.
Es una web estática: no necesita servidor propio ni base de datos. Funciona sin conexión.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Estructura y metadatos de Apple (standalone, barra de estado, iconos, splash screens) |
| `styles.css` | Diseño mobile-first con áreas seguras (notch, Dynamic Island, barra inferior) |
| `app.js` | Toda la lógica; guarda en IndexedDB con copia en localStorage |
| `sw.js` | Service Worker: guarda la app en caché para que funcione offline |
| `manifest.webmanifest` | Nombre, iconos, colores y modo `standalone` |
| `icons/` | Apple Touch Icon (180 px), iconos 192/512 y versión *maskable* |
| `splash/` | Pantallas de carga para los iPhone actuales, en claro y oscuro |

## Desplegar (cualquier hosting estático con HTTPS)

- **Netlify Drop**: arrastra esta carpeta a https://app.netlify.com/drop y crea una cuenta gratuita para conservar el sitio.
- **GitHub Pages**: sube la carpeta a un repositorio y activa *Settings → Pages → Deploy from a branch → main / root*.
- **Cloudflare Pages** o **Vercel**: proyecto estático, sin comando de build y con esta carpeta como raíz.

Todas las rutas son relativas, así que funciona también en una subcarpeta (`usuario.github.io/mis-cuentas/`).

## Publicar una versión nueva

1. Cambia `VERSION` en `sw.js` (y en `app.js` si quieres que se vea en Ajustes).
2. Vuelve a subir los archivos.
3. Al abrir la app en el iPhone aparecerá «Hay una versión nueva · Actualizar».

## Instalar en el iPhone

Safari → Compartir → **Añadir a pantalla de inicio** (en iOS 26 deja activado «Abrir como app web»).

## Limitaciones de iOS y cómo se resuelven

| Limitación | Solución en la app |
|---|---|
| Los datos de Safari y los de la app instalada están separados | Aviso para instalarla antes de empezar |
| Los datos solo viven en el dispositivo; si borras el icono, se borran | Copia de seguridad en JSON (Ajustes → Guardar copia en Archivos) y restauración |
| iOS puede liberar espacio de webs poco usadas | Se pide almacenamiento persistente; las apps de pantalla de inicio no tienen el límite de 7 días de Safari |
| No hay vibración ni widgets | Animaciones y avisos visuales |
| No hay sincronización entre dispositivos | Exportar e importar la copia; una sincronización real necesitaría un backend (p. ej. Supabase) |
| Notificaciones push solo desde iOS 16.4 y con servidor | No se usan; los recordatorios de huchas se ven al abrir la app |
