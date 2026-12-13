# mitagi-app

MITAGI — Academia de Matemáticas Universitarias  
Mg. Miguel Ángel Tarazona Giraldo

## Descripción breve

Sistema web para la gestión académica de matemáticas universitarias, desarrollado con **Express**, base de datos **SQLite** en modo **WAL**, generación de reportes con **ExcelJS** y capacidad **PWA** para funcionamiento sin conexión (offline).

## Stack tecnológico

- [Express](https://expressjs.com/) — Servidor web y API REST.
- [SQLite](https://www.sqlite.org/) — Base de datos embebida con modo WAL activado.
- [ExcelJS](https://github.com/exceljs/exceljs) — Lectura y escritura de archivos Excel.
- **PWA** — Progressive Web App con servicio de trabajo para uso offline.

## Instalación local

Clona el repositorio o descarga los archivos del proyecto y ejecuta:

```bash
cp .env.example .env
npm install
npm run init-db
npm start
```

La aplicación quedará disponible en `http://localhost:3002`.

## Inicialización de repositorio independiente

Si deseas iniciar un nuevo repositorio Git desde cero dentro del proyecto:

```bash
git init
git add .
git commit -m "chore: commit inicial de mitagi-app"
```

## Despliegue en Oracle Cloud

### Información del servidor

| Campo | Valor |
|-------|-------|
| IP pública | `132.145.219.162` |
| Ruta de despliegue | `/var/www/mitagi-app` |
| Puerto aplicación | `3002` |
| Gestor de procesos | PM2 |
| Proxy inverso | Nginx |

### Pasos de despliegue

1. Accede al servidor por SSH:

   ```bash
   ssh usuario@132.145.219.162
   ```

2. Crea la carpeta de despliegue y transfiere los archivos:

   ```bash
   sudo mkdir -p /var/www/mitagi-app
   sudo chown -R $USER:$USER /var/www/mitagi-app
   # Sube el contenido del proyecto a /var/www/mitagi-app (scp, rsync o git clone)
   ```

3. Configura variables de entorno:

   ```bash
   cd /var/www/mitagi-app
   cp .env.example .env
   # Edita .env con los valores de producción
   ```

4. Instala dependencias e inicializa la base de datos:

   ```bash
   npm install --production
   npm run init-db
   ```

5. Inicia la aplicación con PM2:

   ```bash
   pm2 start npm --name "mitagi-app" -- start
   pm2 save
   pm2 startup
   ```

6. Configura Nginx como proxy inverso. Crea o edita el archivo de sitio:

   ```bash
   sudo nano /etc/nginx/sites-available/mitagi-app
   ```

   Contenido sugerido:

   ```nginx
   server {
       listen 80;
       server_name 132.145.219.162;

       location / {
           proxy_pass http://localhost:3002;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

7. Habilita el sitio y recarga Nginx:

   ```bash
   sudo ln -s /etc/nginx/sites-available/mitagi-app /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl reload nginx
   ```

La aplicación estará expuesta públicamente a través de `http://132.145.219.162`, redirigiendo internamente al puerto `3002` gestionado por PM2.

---

Desarrollado por Mg. Miguel Ángel Tarazona Giraldo — MITAGI Academia de Matemáticas Universitarias.
