# InventarioLelosBakery

Inventario web de insumos de pastelería, adaptable a celulares y computadores.

## Inicio en Windows
1. Instala Node.js 18 o más nuevo.
2. En esta carpeta ejecuta `npm install` una sola vez.
3. Haz doble clic en `Iniciar-Inventario.bat`. La aplicación se abrirá en `http://localhost:3000` y el servidor seguirá activo aunque cierres VS Code.
4. Para detener el servidor, cierra la ventana minimizada **InventarioLelosBakery - servidor**.

Al abrirla, escribe cualquier nombre y usa la contraseña `12345`. El nombre aparecerá arriba a la derecha. El servidor valida la contraseña con bcrypt. El iniciador de Windows configura esa clave para el uso local.

Si apagas el computador, la app local se detiene; vuelve a abrir el iniciador para usarla. Para que esté disponible aunque el computador esté apagado, publícala en un servicio de hosting con almacenamiento persistente. En el hosting, inicia con `npm start` para mantener el ingreso activo; `npm run start:open` inicia el modo abierto sin contraseña.

## Datos y respaldos
En Windows, los datos se guardan en `%LOCALAPPDATA%\InventarioLelosBakery\data\db.json`, fuera de la carpeta de la app. Así se conservan al cerrar VS Code o reemplazar los archivos de la aplicación. Al iniciar, esta versión migra datos desde la carpeta local `data` y desde la versión anterior si está en la carpeta vecina. Antes de cada cambio guarda una copia previa en `db.json.bak`.

En otros sistemas, los datos se guardan en `data/db.json` junto a la aplicación. Si alojas la app en internet, define `INVENTORY_DATA_DIR` en un disco persistente del servicio.

## Publicar como página web
GitHub puede guardar el ZIP como un archivo, pero no lo descomprime ni ejecuta. Descarga y extrae el ZIP en tu computador, crea un repositorio en GitHub y sube los archivos y carpetas que contiene (por ejemplo, con GitHub Desktop).

Esta aplicación necesita Node.js y su servidor Express, así que GitHub Pages no puede ejecutarla. Para publicarla desde GitHub, conecta el repositorio a un servicio para aplicaciones Node como Render y configura:
- Comando de construcción: `npm install`
- Comando de inicio: `npm start`
- Variable secreta `APP_PASSWORD`: `12345`
- Disco persistente montado en `/var/data` y variable `INVENTORY_DATA_DIR=/var/data`

El disco persistente de Render requiere un servicio de pago; los servicios gratuitos no conservan el archivo del inventario cuando se reinician. Consulta [la documentación de discos persistentes de Render](https://render.com/docs/disks) antes de publicar.

## Funciones
- Productos, entradas y salidas de inventario.
- Edición de un producto desde su ventana de detalle.
- Alerta **Por reponer** cuando el stock es igual o menor al mínimo configurado.
- Saludo: “Hola Maria Alejandra”.
