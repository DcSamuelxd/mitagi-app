# Auditoría de Seguridad — mitagi-app

**Archivo:** `SECURITY_AUDIT.md`  
**Alcance:** Autenticación, sesiones, base de datos, renderizado dinámico, carga de archivos y aislamiento multiinstitucional  
**Referencia:** OWASP Top 10 2021 y controles de hardening ASVS  
**Estado general:** Controles críticos aplicados ✅

## 1. Resumen ejecutivo

Se aplicó un hardening de seguridad orientado a mitigar los principales vectores OWASP en `mitagi-app`: fallas de autenticación, fuerza bruta, inyección SQL, XSS, validación insegura de archivos y control de acceso entre universidades.

La seguridad se enforcement en el servidor. El frontend no es confiable para validar identidad, rol, universidad ni integridad de datos.

## 2. Controles aplicados

| # | Control | Vector mitigado | OWASP | Estado |
|---|---|---|---|---|
| 1 | Autenticación real con `bcryptjs` y JWT en cookie segura | Robos de sesión, suplantación, escalamiento de roles | A07:2021 | ✅ |
| 2 | `express-rate-limit` en `/api/auth/login` | Fuerza bruta y credential stuffing | A07:2021 | ✅ |
| 3 | Consultas SQL parametrizadas con `better-sqlite3` | Inyección SQL | A03:2021 | ✅ |
| 4 | `escapeHtml()` y `helmet` | XSS y headers inseguros | A03:2021 / A05:2021 | ✅ |
| 5 | Validación estricta de `.xlsx` con `multer` en memoria | Carga maliciosa, DoS, path traversal | A04:2021 / A05:2021 | ✅ |
| 6 | Aislamiento por universidad y `audit_logs` | Broken Access Control, IDOR, fuga entre tenants | A01:2021 | ✅ |

### 2.1. Autenticación real y gestión de sesiones

**Riesgo:** A07:2021 — Identification and Authentication Failures.

- Contraseñas almacenadas únicamente como hashes con `bcryptjs`, con costo `10`.
- Nunca se almacenan contraseñas en texto plano.
- Autenticación mediante JWT firmado.
- El JWT se transmite en una cookie `HttpOnly`, inaccesible para JavaScript del cliente.
- Cookie con `SameSite=Strict`, lo que reduce exposición a CSRF y envío cross-site no intencional.
- Sesión con expiración de **12 horas**, limitando la ventana de uso de un token comprometido.
- El token no se guarda en `localStorage` ni se expone innecesariamente al frontend.
- Rol y universidad se validan en el servidor en cada solicitud protegida.
- No se permite escalamiento de rol desde el cliente: ningún parámetro enviado por el frontend puede elevar privilegios.

**Resultado:** la identidad y los permisos provienen de la sesión validada en backend, no de datos manipulables por el usuario.

### 2.2. Protección contra fuerza bruta

**Riesgo:** A07:2021 — Identification and Authentication Failures.

- Se aplica `express-rate-limit` específicamente al endpoint `POST /api/auth/login`.
- Los intentos repetidos desde una misma fuente son limitados por ventana temporal.
- Al superar el límite, el servidor responde con rechazo temporal antes de procesar nuevos intentos.
- Esto reduce ataques de fuerza bruta, password spraying y credential stuffing.

**Resultado:** el login no queda expuesto a intentos automatizados ilimitados.

### 2.3. Prevención de inyección SQL

**Riesgo:** A03:2021 — Injection.

- **100% de las consultas SQL son parametrizadas.**
- Se utiliza `better-sqlite3` con prepared statements.
- Los valores de usuario se pasan como parámetros (`?`) separados del código SQL.
- No se concatenan entradas del cliente directamente en consultas.
- SQLite se configura con:
  - `journal_mode=WAL` para mayor concurrencia y estabilidad.
  - `foreign_keys=ON` para hacer cumplir integridad referencial.

**Resultado:** entradas maliciosas son tratadas como datos, no como código ejecutable por la base de datos.

### 2.4. Prevención de XSS y headers seguros

**Riesgo:** A03:2021 — Injection / Cross-Site Scripting y A05:2021 — Security Misconfiguration.

- Todo renderizado dinámico pasa por `escapeHtml()`.
- El escape se aplica especialmente a contenido proveniente de Excel y LaTeX antes de insertarlo en HTML/DOM.
- Se neutralizan caracteres peligrosos como `<`, `>`, `&`, `"` y `'`.
- Se utiliza `helmet` para establecer headers de seguridad, incluyendo protecciones contra sniffing, framing indebido y exposición excesiva de información.
- La combinación de escape contextual y headers reduce tanto XSS reflejado como XSS almacenado mediante archivos o contenido importado.

**Resultado:** datos de Excel, LaTeX o cualquier origen externo no pueden inyectar scripts en la aplicación.

### 2.5. Validación estricta de archivos `.xlsx`

**Riesgo:** A04:2021 — Insecure Design y A05:2021 — Security Misconfiguration por carga de archivos.

- Carga procesada con `multer` en memoria (`memoryStorage`).
- Los archivos no se escriben en disco, evitando ejecución accidental y path traversal.
- Tamaño máximo permitido: **5 MB**.
- Validación doble:
  - Extensión `.xlsx`.
  - Mimetype válido de Excel Open XML.
- Archivos que no cumplan extensión, tipo o tamaño son rechazados antes del procesamiento funcional.
- El límite de tamaño reduce riesgo de agotamiento de memoria y denegación de servicio.

**Resultado:** solo se procesan archivos `.xlsx` dentro del tamaño permitido y sin persistencia insegura en el servidor.

### 2.6. Aislamiento por universidad y auditoría

**Riesgo:** A01:2021 — Broken Access Control.

- Aislamiento estricto por universidad: **UNMSM, UNFV y UCV**.
- Cada usuario solo puede acceder a datos de su propia universidad.
- El filtro por universidad se aplica en el servidor, a nivel de autorización y consultas.
- No se confía en `universidad`, `user_id` o rol enviados por el cliente para decidir el acceso.
- Se previenen accesos IDOR y fugas de información entre instituciones.
- Existe `audit_logs` para trazabilidad de acciones sensibles.

`audit_logs` permite reconstruir quién realizó una acción, sobre qué universidad, en qué momento y con qué resultado, fortaleciendo accountability y respuesta ante incidentes.

## 3. Verificación de controles

- [x] Hashing real con `bcryptjs` costo `10`.
- [x] JWT en cookie `HttpOnly`.
- [x] Cookie `SameSite=Strict`.
- [x] Expiración de sesión de 12 horas.
- [x] Validación de rol exclusivamente en servidor.
- [x] Rate limiting en `/api/auth/login`.
- [x] Consultas SQL parametrizadas.
- [x] `better-sqlite3` con WAL y `foreign_keys=ON`.
- [x] `escapeHtml()` en renderizado dinámico Excel/LaTeX.
- [x] Headers de seguridad con `helmet`.
- [x] `.xlsx` limitado a 5 MB con validación de extensión y mimetype.
- [x] Procesamiento con `multer` en memoria.
- [x] Aislamiento por UNMSM, UNFV y UCV.
- [x] Registro de auditoría en `audit_logs`.

## 4. Riesgos residuales y recomendaciones

Los controles anteriores cubren los vectores críticos identificados, pero deben mantenerse como parte del ciclo de seguridad:

- Mantener actualizado `better-sqlite3`, `bcryptjs`, `express`, `multer`, `helmet` y `express-rate-limit`.
- Proteger el secreto de firma JWT mediante variables de entorno y rotarlo si existe sospecha de exposición.
- En producción HTTPS, asegurar cookie con atributo `Secure`.
- Revisar periódicamente `audit_logs` y alertas de múltiples fallos de login.
- Realizar backups seguros y probar restauración considerando archivos WAL.
- Ejecutar pruebas de penetración periódicas antes de despliegues mayores.

## 5. Conclusión

`mitagi-app` cuenta con hardening OWASP aplicado en autenticación, sesiones, fuerza bruta, SQL, XSS, carga de archivos, control de acceso y auditoría.

Los principales riesgos de suplantación, inyección, XSS, carga maliciosa y acceso entre universidades se encuentran mitigados mediante controles server-side verificables.


---
## Actualización 2026-12-14 — Endurecimiento aplicado

| Hallazgo | Estado |
|---|---|
| JWT_SECRET público por defecto | Corregido: se exige uno fuerte o se genera y guarda en `server/data/.jwt_secret` (0600) |
| Contraseñas por defecto en `init-db.js` | Corregido: eliminadas. `npm run reset-credentials` genera claves aleatorias temporales (un solo uso, cambio obligatorio) |
| Sin bloqueo por intentos | Corregido: 5 fallos = bloqueo 15 min por cuenta + rate-limit por IP |
| Sin CSP | Corregido: CSP con helmet (permite Google Identity) |
| Sin protección CSRF | Corregido: toda mutación `/api` exige `X-Requested-With: mitagi` + cookie `sameSite=strict` |
| Rutas sin control de rol | Corregido: `/api/courses`, `/api/export`, escrituras de `/api/academic` solo docente/admin; `student-portal` ahora exige sesión |
| Estudiante podía ver datos de todos | Corregido: `/api/academic/state` filtra al propio alumno |
| Sesión no revocable | Corregido: `requireAuth` consulta la BD en cada petición (cuenta desactivada = acceso cortado) |
| Docente podía crear admins | Corregido: docente solo crea estudiantes |
| 2FA | Docente/admin fuera de Lima: TOTP obligatorio (enrolamiento en el primer ingreso) |
| Auditoría | `audit_logs` registra login, fallos, bloqueos, cambios de clave y altas de usuarios |

**Pendiente (requiere dominio):** HTTPS (certbot) y poner `COOKIE_INSECURE` fuera del `.env`; configurar `GOOGLE_CLIENT_ID`.
**Nginx:** debe enviar `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` para que la detección de Lima use la IP real.
**Riesgo residual:** GeoIP es aproximado (VPN/CGNAT pueden ubicar mal); `npm audit` aún reporta dependencias transitivas (multer 1.x, exceljs).


---

## Carga Masiva de Alumnos por Excel y Credenciales Temporales (`server/routes/student-import.js`)
- **Cifrado en reposo (AES-256-GCM):** Las contraseñas temporales emitidas se almacenan cifradas en `student_credentials.temp_password_enc` usando `aes-256-gcm` con clave derivada por `crypto.scryptSync`. Nunca se guardan contraseñas en texto plano en `audit_logs`.
- **Auto-limpieza al primer cambio:** Al ejecutar `POST /api/auth/change-password`, `must_change_password` pasa a `0` en `users` y `student_credentials.temp_password_enc` se limpia (`''`, `status = 'activa'`). En exportaciones posteriores se muestra `Ya configurada por el alumno`.
- **Aislamiento por universidad:** La importación valida que la columna `universidad` coincida con la universidad del aula destino (`UNMSM`, `UNFV`, `UCV`), rechazando filas de otra universidad.
- **Protección contra Formula Injection:** Al exportar `Credenciales_*.xlsx`, toda celda de texto que inicie con `=`, `+`, `-`, `@`, `\t` o `\r` se escapa con apóstrofe (`'`).
- **Validación de archivos y CSRF:** `multer` en memoria (máximo 5 MB, extensión `.xlsx` y MIME OOXML) + cabecera obligatoria `X-Requested-With: mitagi` en mutaciones `POST`.
