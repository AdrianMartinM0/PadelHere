---
id: backlog
type: doc
title: Backlog e Identificadores de Tareas
---
# Backlog — PadelHere

Índice ligero de épicas e historias. Para iniciar una sesión nueva basta con indicar el **ID** (ej. `CORE-001`).

## Épica `CORE` — Cierre de Migración a Supabase (Prioridad Actual)

| ID | Historia | Estado | Rama sugerida | Archivos clave |
| :--- | :--- | :--- | :--- | :--- |
| `CORE-001` | Resultados de partido (`proponerResultado`, `confirmarResultado`) + RLS/tests | `pendiente` | `feat/core-001-resultados` | `partidos.service.ts`, `apiClient.ts`, `MisPartidos.tsx` |
| `CORE-002` | Chat y mensajes no leídos (`/chat/user/`, `unread_count`, `mark-read`) + RLS/tests | `pendiente` | `feat/core-002-chat` | `chat.service.ts`, `apiClient.ts`, `Chats.tsx`, `ChatPanel.tsx` |
| `CORE-003` | Higiene (`*.bak`, `seed_temp.cjs`, deps duplicadas) + base Supabase CLI local | `pendiente` | `chore/core-003-higiene` | `supabase/`, `package.json`, `front/src/components/principales/` |

## Épicas Futuras (`ROADMAP.md`)

*(Se desglosarán en historias `XXX-001`, `XXX-002`... al terminar `CORE`)*

| ID Épica | Nombre | Estado |
| :--- | :--- | :--- |
| `RBAC-000` | Roles y Permisos Granulares (Superadmin, Admin Club, Jugador) | `pendiente` |
| `REC-000` | Reservas Recurrentes | `pendiente` |
| `TOR-000` | Torneos y Competiciones | `pendiente` |
| `PAY-000` | Pasarela de Pagos | `pendiente` |
| `STAT-000` | Estadísticas y Analíticas | `pendiente` |
