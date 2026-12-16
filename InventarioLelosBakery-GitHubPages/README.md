# Inventario Lelos Bakery — GitHub Pages

## Publicar
1. Extrae todos los archivos de este ZIP.
2. Crea un repositorio en GitHub y sube `index.html` y `lelo-logo.png` en la raíz.
3. En el repositorio abre **Settings → Pages**.
4. En **Build and deployment**, selecciona **Deploy from a branch**, elige la rama `main` y la carpeta `/(root)`, y guarda.
5. Espera a que GitHub Pages publique el sitio. La dirección aparecerá en **Settings → Pages**.

## Datos y acceso
- El inventario se guarda en `localStorage` del navegador. Se mantiene en ese mismo navegador, pero no se comparte con otros dispositivos o personas. Si borras los datos del navegador, se borra también el inventario.
- El acceso acepta cualquier nombre y la contraseña `12345`.
- Como GitHub Pages no tiene servidor, la contraseña está en el JavaScript visible del sitio; funciona como una pantalla de entrada, no como seguridad para proteger información. No uses esta versión para datos privados.
- Para compartir el mismo inventario entre varios dispositivos se necesita un servidor o una base de datos externa.