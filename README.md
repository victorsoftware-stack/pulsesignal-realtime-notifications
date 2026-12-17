# PulseSignal — Real-Time Notification Hub

Sistema completo de notificaciones en tiempo real **100% Open Source y Free-Tier**, construido con **Next.js (App Router)**, **TypeScript estricto**, **Tailwind CSS**, **Drizzle ORM** y **Neon Serverless PostgreSQL**, desplegado en **Vercel**.

## Características principales

- **Tiempo real resiliente (SSE + Cursor):** Streaming HTTP vía *Server-Sent Events* (`/api/notifications/stream`) con reconexión automática por *backoff* exponencial y recuperación de eventos perdidos por cursor (`since` / `Last-Event-ID`).
- **Multi-canal:** Bandeja in-app en vivo (campana con contador dinámico, pila de *toasts* y filtros), **Web Push API** nativo (`public/sw.js` + claves VAPID) y **Webhooks salientes** firmados con `HMAC-SHA256`.
- **Motor de despacho e idempotencia:** Envío individual, por canal/tema o difusión global (*broadcast*), soporte de plantillas reutilizables ES/EN (`{{variables}}`), clave `idempotencyKey` única y programación de envíos.
- **Control de fatiga:** Preferencias por categoría y canal, horario silencioso (*Quiet Hours*) con zona horaria y bypass para alertas críticas/urgentes.
- **Seguridad OWASP Top 10:**
  - Prevención de XSS en entradas, plantillas y validación estricta de URLs CTA.
  - Protección **anti-SSRF** en Webhooks salientes (solo HTTPS público, bloqueo de IPs privadas, loopback y metadatos internos).
  - Control de acceso **RBAC** (`admin`, `operator`, `developer`, `recipient`) y protección **anti-IDOR** en bandeja y stream.
  - Contraseñas hasheadas con `bcryptjs`, API Keys hasheadas con `SHA-256`, cookies `HttpOnly`/`SameSite=Lax` y cabeceras HTTP endurecidas (`CSP`, `HSTS`, `X-Frame-Options`).
- **UI/UX:** Fondo sutil temático de ondas/señales, modo diurno y nocturno (*Light / Dark Mode*), multi-idioma (**ES / EN**) y diseño 100% responsive.

## Cuentas Demo (Seed)

Contraseña común para pruebas: `PulseDemo2026!`

- `admin@pulsesignal.dev` — Administrador
- `operator@pulsesignal.dev` — Operador / Emisor
- `developer@pulsesignal.dev` — Desarrollador (API Keys & Webhooks)
- `user@pulsesignal.dev` — Usuario Receptor

## Desarrollo local

1. Copia `.env.example` a `.env.local` y configura `DATABASE_URL`, `DIRECT_URL` y `AUTH_SECRET`.
2. Instala dependencias y aplica el esquema:
   ```bash
   npm install --legacy-peer-deps
   npm run db:push
   npm run db:seed
   ```
3. Inicia el servidor:
   ```bash
   npm run dev
   ```

## Pruebas y CI/CD

- `npm run type-check` — Verificación estricta de TypeScript
- `npm run lint` — ESLint
- `npm run test:unit` — Pruebas unitarias de seguridad OWASP y *Quiet Hours*
- `npm run test:integration` — Pruebas de integración contra PostgreSQL
- `npm run test:e2e` — Pruebas funcionales y de entrega en tiempo real con Playwright
