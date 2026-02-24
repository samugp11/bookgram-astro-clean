# 📚 BookGram — Proyecto Astro

## 🚀 Inicio rápido

```bash
npm install
npm run build    # Genera la carpeta dist/
npm run preview  # Preview local del build
```

## 🌐 Deploy con nginx

Después de `npm run build`, sirve la carpeta `dist/`:

```nginx
server {
    listen 80;
    server_name tudominio.com;
    root /ruta/al/proyecto/bookgram/dist;
    index index.html;

    # Necesario para SPA con rutas hash
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Caché para assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

> ⚠️ **Importante**: Sirve siempre `dist/`, NUNCA la carpeta `src/`.  
> Astro bundlea todo el JS y CSS durante el build, eliminando problemas de MIME type.

## 📁 Estructura

```
src/
├── components/
│   ├── pages/         ← Una página = un componente Astro
│   ├── Navbar.astro
│   ├── ProfileModal.astro  ← Incluye modales de edición y config
│   └── ...
├── data/api.js        ← Datos de libros, usuarios, comunidad
├── layouts/BaseLayout.astro
├── pages/index.astro  ← Página principal + JS inline (bundleado por Astro)
├── scripts/app.js     ← Lógica JS de referencia
└── styles/global.css  ← CSS completo con dark mode
```

## ✨ Funcionalidades

- 📚 **Mi Biblioteca** — Leídos / Leyendo / Pendientes / Favoritos + meta anual
- ✏️ **Editar perfil** — Nombre, bio, avatar, meta de lectura (persiste en localStorage)
- ⚙️ **Configuración** — Tema oscuro, notificaciones, privacidad
- 🌙 **Tema oscuro** — Toggle en navbar, persiste entre sesiones
- 🔍 **Búsqueda** — Ctrl+K o botón de lupa
- 📖 **SPA** — Navegación sin recarga de página
