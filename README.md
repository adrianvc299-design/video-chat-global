# 📹 RanTok - Despliegue en GitHub

Sigue estos pasos para conectar tu proyecto con el repositorio de la imagen (`video-chat-global`).

### 1️⃣ Conectar con el Repositorio
Copia y pega esto en tu terminal para configurar el destino:

```bash
git remote add origin https://github.com/adrianvc299-design/video-chat-global.git
```

### 2️⃣ Subir el Código (Rápido)
Copia y pega este comando completo. Gracias al nuevo archivo `.gitignore`, ahora subirá en segundos:

```bash
git add . && git commit -m "Sincronización Inicial" && git branch -M main && git push -u origin main --force
```

### 3️⃣ Variables en Vercel
Asegúrate de configurar estas variables en el panel de Vercel antes de darle a **Deploy**:
- `GEMINI_API_KEY`
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
