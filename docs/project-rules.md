---
id: project-rules
type: doc
title: Reglas de Trabajo del Proyecto
---
# Reglas de Trabajo — PadelHere

Reglas aprobadas para mantener velocidad, seguridad, consistencia y bajo consumo de sesiones.

## 1. Flujo Git y Ramas
- **`main` (Producción):** Web desplegada. Solo recibe cambios mediante **PR de promote** desde `develop`. Prohibido hacer commits directos.
- **`develop` (Integración / Staging):** Rama base de desarrollo. Toda historia se trabaja en una rama temporal (`feat/...`, `fix/...`, `chore/...`) desde `develop`, entra por **PR a `develop`** y se borra tras el merge.
- **Auto-merge obligatorio:** Toda PR hacia `develop` se crea con **auto-merge activado** (`gh pr merge --auto --merge`) para que se integre automáticamente en cuanto el check requerido (`Frontend (Lint, Tests & Build)`) pase en verde.

## 2. Entorno Supabase y Staging Local
- **Sin 3.er proyecto en Supabase:** Se mantienen los 2 proyectos gratuitos existentes (`prod` y referencia).
- **Staging local:** Pruebas reales contra base de datos mediante **Supabase CLI local** (`supabase start` con Docker) y migraciones SQL/RLS versionadas en `supabase/migrations/`.
- **PRs en CI:** Tests unitarios y de integración en Vitest con mocks deterministas de Supabase (sin depender de red ni de instancias externas).

## 3. CI/CD Rápido (< 7 minutos por diseño)
- Toda PR hacia `develop` o `main` debe ejecutar: `npm run lint`, `npm run test -- --run` y `npm run build` en `front/`.
- Los tests deben ser rápidos, deterministas y sin esperas artificiales (`sleep`/red) para que el pipeline completo termine muy por debajo de los **7 minutos**.

## 4. Estructura de Código y Calidad
- **Capa de datos única:** Todo acceso a Supabase/Auth vive en `front/src/supabase/*.service.ts` (o `apiClient.ts` para compatibilidad). Prohibido llamar a `supabase.from(...)` desde componentes UI.
- **Tipado y doble perfil:** Evitar `any` nuevo; contemplar siempre `user` y `club` (`is_club`).
- **Tests obligatorios:** Toda historia nueva o modificación de servicio debe incluir tests unitarios en Vitest cubriendo éxito y errores.

## 5. Seguridad, Integridad y Consistencia
- **Cero confianza solo en cliente:** Las reglas de autorización e integridad críticas deben respaldarse con políticas **RLS** o funciones **RPC** en Postgres/Supabase.
- **Cero secretos en el repo:** Solo `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en frontend; nunca `service_role` ni `.env` reales.
- **Validación de estado:** Validar precondiciones y transiciones de estado antes de mutar datos.

## 6. Metodología BMAD (Épicas e Historias)
- **Épica:** Funcionalidad u objetivo grande (ej. completar fallbacks Supabase, RBAC, Torneos).
- **Historia:** Unidad pequeña, autocontenida y verificable dentro de una épica (**1 historia = 1 rama temporal + 1 PR a `develop` + 1 sesión**).
- El asistente realiza análisis, arquitectura, implementación y pruebas; el usuario decide, aprueba pasos clave y supervisa.
