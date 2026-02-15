# 📹 RanTok - Solución de Despliegue

La aplicación no se ejecutaba porque el repositorio en GitHub estaba vacío. Esto ocurre porque Git intentaba subir archivos pesados sin un `.gitignore`.

### 1️⃣ Subir Código (Solución Definitiva)
Copia y pega este comando en tu terminal para limpiar la memoria de Git y subir solo lo necesario:

```bash
git rm -r --cached . && git add . && git commit -m "🚀 App Lista" && git push -u origin main --force
```

### 2️⃣ Comprobar en Vercel
Una vez ejecutado el comando:
1. Ve a tu proyecto en Vercel.
2. Verás que ahora **sí detecta los archivos**.
3. Asegúrate de que el **Root Directory** sea `./`.
4. En **Environment Variables**, revisa que no falte ninguna letra en los nombres (ej. `AUTH_DOMAIN` completo).

### 3️⃣ Ejecución
Dale a **Redeploy** y la app se ejecutará automáticamente.
