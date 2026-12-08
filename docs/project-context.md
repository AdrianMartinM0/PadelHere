---
id: project-context
type: doc
title: Contexto Técnico (Actualizado)
---
# Contexto técnico de PadelHere

Fuente de verdad ligera para sesiones de desarrollo. Mantener conciso.

## 1. Stack Activo Verificado

### Frontend (`front/`)
- **Framework:** React `18.3.1` + TypeScript `~5.6.2`
- **Tooling:** Vite `6.0.5` + Vitest `3.0.5`
- **Estilos e UI:** Tailwind CSS `4.1.3` (`@tailwindcss/vite`), Lucide React, Recharts
- **Enrutamiento:** React Router DOM `7.5.0`
- **Backend / Datos / Auth:** Supabase nativo (`@supabase/supabase-js` `2.119.0`)
- **Observabilidad:** Sentry React `10.71.0`

### Backend Legacy (`api/`)
- **Estado:** **Inactivo / Legacy** (FastAPI + MongoDB). Ningún archivo en `front/src/` apunta ya a la API Python ni a `padelhere.onrender.com`. No modificar salvo decisión explícita de reactivación o eliminación.

---

## 2. Mapa de Módulos (`front/src/`)

- `supabase/client.ts`: Cliente Supabase (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
- `supabase/*.service.ts`: Servicios nativos (`auth`, `chat`, `clubs`, `partidos`, `reservas`).
- `api/apiClient.ts`: Enrutador de compatibilidad hacia servicios Supabase (`WS_URL = ""`).
- `context/AuthContext.tsx`: Sesión Supabase (`getSession` / `onAuthStateChange`), perfil (`profiles`), distinción `user` vs `club` (`is_club`).
- `services/pistasService.ts`, `hooks/useFormHooks.ts`, `hooks/useReservasSocket.ts`.
- `components/`: `Inicio`, `OAuth2`, `Profile`, `footer`, `formsIni`, `header`, `principales`.
- `__tests__/app.test.tsx`: Smoke test actual (1 test).

---

## 3. Comandos de Verificación

- **Build (TS + Vite):** `npm --prefix front run build`
- **Tests:** `npm --prefix front test -- --run`
- **Lint:** `npm --prefix front run lint`

---

## 4. Deuda / Pendientes Observados

- **Fallbacks en `apiClient.ts`:** Endpoints aún simulados/vacíos pendientes de completar en servicios Supabase (`proponerResultado`, `confirmarResultado`, `/chat/user/`, `unread_count`, `mark-read`).
- **Dependencia duplicada:** `@supabase/supabase-js` aparece en `package.json` raíz y en `front/package.json`.
- **Cobertura de tests:** Solo 1 smoke test en `front/src/__tests__/app.test.tsx`.
- **Dependencias antiguas no bloqueantes:** `emailjs-com` (legacy), `react` 18, `vite` 6 (congeladas por ahora bajo Opción A).

---

## 5. Convenciones de Trabajo

- **Doble perfil:** Toda funcionalidad de Auth/negocio debe contemplar `user` (jugador) y `club` (`is_club === true`).
- **Metodología:** 1 historia pequeña y autocontenida por sesión. El asistente implementa y verifica; el usuario decide y supervisa.
