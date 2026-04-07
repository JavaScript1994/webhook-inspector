# ◈ Webhook Inspector

Inspector universal de webhooks — monitorea cualquier integración en tiempo real, sin base de datos.

## Características

- **Multi-fuente**: cada integración tiene su propio endpoint dinámico (`/api/webhook/{source}`)
- **Sin base de datos**: los eventos se almacenan en memoria del servidor
- **Dashboard en tiempo real**: polling cada 2.5s con árbol JSON interactivo
- **Filtro por fuente**: visualiza todos los eventos o filtra por integración
- **Tabs**: Body / Headers / Query params por cada evento
- **Copia rápida**: copia el JSON o la URL del endpoint con un click

## Endpoints

| Método | URL | Descripción |
|--------|-----|-------------|
| `POST` | `/api/webhook/{source}` | Recibe eventos. `{source}` puede ser cualquier nombre: `buk`, `validador`, `stripe`, etc. |
| `GET`  | `/api/events` | Lista todos los eventos |
| `GET`  | `/api/events?source=buk` | Lista eventos de una fuente específica |
| `DELETE` | `/api/events` | Limpia todos los eventos |
| `DELETE` | `/api/events?source=buk` | Limpia solo los eventos de una fuente |

## Deploy en Vercel

### 1. Subir a GitHub

```bash
git init
git add .
git commit -m "feat: webhook inspector"
gh repo create webhook-inspector --public --push --source=.
```

### 2. Importar en Vercel

1. Ir a [vercel.com/new](https://vercel.com/new)
2. Seleccionar el repo `webhook-inspector`
3. Click **Deploy** (Next.js se detecta automáticamente)

### 3. Configurar en tus integraciones

Una vez desplegado, la URL base será `https://TU-APP.vercel.app`. Configura cada integración con su endpoint correspondiente:

- **Buk**: `https://TU-APP.vercel.app/api/webhook/buk`
- **Validador**: `https://TU-APP.vercel.app/api/webhook/validador`
- **Stripe**: `https://TU-APP.vercel.app/api/webhook/stripe`
- **Cualquier otro**: `https://TU-APP.vercel.app/api/webhook/nombre-libre`

## Desarrollo local

```bash
npm install
npm run dev
# → http://localhost:3000
```

### Prueba con curl

```bash
# Simular un evento de Buk
curl -X POST http://localhost:3000/api/webhook/buk \
  -H "Content-Type: application/json" \
  -H "x-buk-event: employee.created" \
  -d '{"event":"employee.created","data":{"id":1,"name":"Luis"}}'

# Simular tu validador
curl -X POST http://localhost:3000/api/webhook/validador \
  -H "Content-Type: application/json" \
  -d '{"status":"ok","result":{"valid":true,"score":0.98}}'
```

## ⚠️ Nota sobre persistencia

En Vercel (serverless), los eventos viven en memoria del proceso. Se resetean en cold starts, lo cual es perfecto para inspección y debugging. Si necesitas persistencia entre sesiones, se puede agregar Vercel KV (Redis gratuito) sin cambios en la interfaz.
