# Guía Operativa de Despliegue y Rollback — PadelHere

## 1. Configuración de Ramas y Entornos

| **Rama** | **Entorno** | **Servicio API** | **Servicio Web** | **Base de Datos** |
| `develop` | Staging / Pre-producción | Render (Web Service Staging) | Render / Vercel Staging | MongoDB Atlas (`padelhere_staging`) |
| `main` | Producción | Render (Web Service Prod) | Render / Vercel Prod | MongoDB Atlas (`padelhere_prod`) |

## 2. Flujo de Trabajo Detallado (Paso a Paso)

### Fase 1: Desarrollo local y validación previa a la PR

Antes de subir cambios, valida que no haya imports rotos, fallos de tipado o tests caídos en local.

```
# 1. Asegurar que estás en develop actualizado
git checkout develop
git pull origin develop

# 2. Crear rama de funcionalidad o refactor
git checkout -b feature/auditoria-limpieza-ia

# 3. Validar Backend en local (FastAPI)
cd backend
source venv/bin/activate
pytest tests/ -v
# Verificar que el servidor levanta sin errores de importación
uvicorn app.main:app --reload --port 8000
cd ..

# 4. Validar Frontend en local (React)
cd frontend
npm run lint
npm run build
cd ..

# 5. Guardar cambios y subir la rama
git add .
git commit -m "refactor: retirar dependencias y modulos de IA en backend"
git push -u origin feature/auditoria-limpieza-ia

```

### Fase 2: Apertura de Pull Request hacia `develop`

Puedes abrir la PR desde la interfaz web de GitHub o mediante GitHub CLI (`gh`):

```
# Crear PR contra develop
gh pr create --base develop --head feature/auditoria-limpieza-ia \
  --title "refactor: eliminar integracion de IA" \
  --body "Elimina routers, esquemas y clientes de IA conservando el core de partidos y usuarios."

```

* **Validación CI:** Esperar a que los GitHub Actions finalicen en verde (linter, unit tests, build).

* **Merge:** Hacer merge a `develop` (vía squash o merge commit según las políticas del equipo).

### Fase 3: Despliegue y Validación en Staging

Al hacer merge en `develop`, el webhook dispara el despliegue automático en el entorno de Staging.

```
# 1. Comprobar salud del backend en Staging
curl -s -o /dev/null -w "%{http_code}\n" https://api-staging.padelhere.com/health

# 2. Comprobar documentación Swagger y rutas activas
curl -I https://api-staging.padelhere.com/docs

```

*Verificación de éxito:* La respuesta HTTP debe ser `200` y `/docs` debe responder sin errores 500 derivados de dependencias faltantes.

### Fase 4: Pase a Producción (`develop` -> `main`)

Una vez verificadas las pruebas funcionales en Staging:

```
# 1. Sincronizar develop localmente
git checkout develop
git pull origin develop

# 2. Crear PR de release develop -> main
gh pr create --base main --head develop \
  --title "release: v1.1.0 limpieza completa de IA" \
  --body "Promocion validada en Staging lista para despliegue en produccion."

# 3. Tras mergear la PR, sincronizar main y etiquetar versión
git checkout main
git pull origin main

# Etiquetar versión (SemVer)
git tag -a v1.1.0 -m "Release v1.1.0 - Core convencional PadelHere"
git push origin v1.1.0

```

## 3. Protocolo de Rollback (Emergencias en Producción)

### Opción A: Rollback inmediato desde el Panel (Sin tiempo de build)

Si el servicio en producción crashea inmediatamente tras el despliegue:

1. Accede a **Render Dashboard** -> Servicio `padelhere-api`.

2. Dirígete a la pestaña **Events** / **Deploys**.

3. Localiza el último despliegue exitoso previo.

4. Selecciona **Rollback to this deploy**.

*Resultado:* Restaura la imagen o release anterior en segundos mientras se prepara la corrección en Git.

### Opción B: Rollback mediante Git (Historial trazable)

Restaura el estado del código y dispara el pipeline oficial sin reescribir la historia de Git.

#### Paso 1: Identificar el commit defectuoso

```
git checkout main
git pull origin main
git log --oneline -n 5

```

#### Paso 2: Revertir el cambio con `git revert`

```
# Si fue un commit directo o squash merge:
git revert <hash-commit> --no-edit

# Si fue un Merge Commit estándar (conservando las dos ramas):
# Se debe especificar el parent principal (-m 1)
git revert -m 1 <hash-commit> --no-edit

```

#### Paso 3: Publicar el rollback a Producción

```
git push origin main

```

#### Paso 4: Validar estado del servicio en vivo

```
curl -I https://api.padelhere.com/health

```

#### Paso 5: Sincronizar `develop` para evitar divergencias

```
git checkout develop
git pull origin develop
git merge main -m "chore: sync rollback from main"
git push origin develop

```

## 4. Cheat Sheet de Comandos de Diagnóstico y Emergencia

```
# Comprobar código HTTP y tiempo de respuesta
curl -w "\nTiempo total: %{time_total}s | Codigo HTTP: %{http_code}\n" -s -o /dev/null https://api.padelhere.com/health

# Abortar un revert en caso de conflicto
git revert --abort

# Comparar commits entre main y develop
git log main..develop --oneline

# Ver resumen de archivos modificados entre main y develop
git diff main..develop --stat

```