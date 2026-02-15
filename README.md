# 📹 RanTok Video Chat - Guía de Ejecución

Para ver tu aplicación funcionando, tienes dos opciones:

### 1️⃣ Verla en tu Navegador (Local)
Si estás trabajando en un entorno de desarrollo, tu app se ejecuta normalmente en:
👉 **http://localhost:9002** (o el puerto que te indique tu terminal).

### 2️⃣ Verla en Internet (Vercel)
Si ya has conectado tu repositorio a Vercel, tu link suele ser algo como:
👉 **https://video-chat-global.vercel.app**

---

### 🚀 ¿Cómo subir los cambios ahora mismo?
Si Vercel te dice que el repositorio está vacío o no se ejecuta, copia y pega este comando único en tu terminal y pulsa Enter:

```bash
git add . && git commit -m "🚀 Ejecución RanTok" && git push -u origin main --force
```

### 🛠️ Pasos en Vercel si no carga:
1. Ve al panel de **Vercel**.
2. Selecciona tu proyecto `video-chat-global`.
3. Haz clic en **Deployments**.
4. Selecciona el último y dale a **Redeploy**.
5. ¡Listo! El link que te da Vercel ahí mismo es el que debes usar.

---
*Nota: Asegúrate de que las variables de entorno de Firebase estén configuradas en el panel de Vercel (Settings > Environment Variables) para que el chat funcione.*