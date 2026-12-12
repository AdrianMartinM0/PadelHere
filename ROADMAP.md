# Roadmap Oficial de Desarrollo — PadelHere

## 0. Cierre Migración Supabase (docs/backlog.md)
- [ ] **CORE-002:** Chat y mensajes no leídos (`chat.service.ts`, `apiClient.ts`, RLS y tests Vitest).
- [ ] **CORE-003:** Higiene del repo (`*.bak`, `seed_temp.cjs`, dependencias duplicadas) y base Supabase CLI.

## 1. Torneos y Competiciones
- [ ] **Fase 1.1 (Supabase Core):** Migración SQL + RLS (`torneos`, `torneo_parejas`, `torneo_partidos`) y `front/src/supabase/torneos.service.ts` (CRUD, inscripción, generación de cuadros y resultados) + tests Vitest.
- [ ] **Fase 1.2 (Frontend UI — Baja prioridad / Pospuesta):** Pantallas de listado, inscripción y cuadros en `front/src/components/`.

## 2. Reservas Recurrentes
- [ ] **Fase 2.1 (Supabase Core):** Migración SQL + RLS (`reservas_recurrentes`) y `front/src/supabase/reservas.service.ts` (lógica semanal, solapamientos y excepciones/festivos) + tests Vitest.
- [ ] **Fase 2.2 (Frontend UI — Baja prioridad / Pospuesta):** Interfaz de reservas fijas para clubes y socios.

## 3. Pasarela de Pagos
- [ ] **Fase 3.1 (Core Agnóstico):** Patrón Strategy `IPaymentProcessor` + flujo manual/Stripe en Supabase y servicios.
- [ ] **Fase 3.2 (Frontend UI — Pospuesta):** Checkout y gestión de pagos.

## 4. Estadísticas y Analíticas
- [ ] **Fase 4.1 (Supabase Core):** Vistas/RPC de ocupación de pistas, franjas horarias e ingresos.
- [ ] **Fase 4.2 (Frontend UI — Pospuesta):** Dashboard de métricas para clubes.

## 5. Roles y Permisos Granulares (RBAC)
- [ ] **Fase 5.1 (Supabase Core):** Políticas RLS y roles granulares (`superadmin`, `club_admin`, `player`).
- [ ] **Fase 5.2 (Frontend UI — Pospuesta):** Guardas de rutas y permisos en UI.
