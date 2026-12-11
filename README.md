# Latinos en Pelota

<p align="center">
  <img src="assets/Logo%20latinos%20.png" alt="Logotipo de Latinos en Pelota" width="260"/>
</p>

<p align="center">
  <em>"El deporte latino, a otro nivel"</em>
</p>

<p align="center">
  <img alt="Licencia: propietaria" src="https://img.shields.io/badge/licencia-propietaria-red">
</p>

---

## Sobre el proyecto

**Latinos en Pelota** es un portal web de periodismo deportivo de alto rendimiento y una plataforma de gestión de contenidos (CMS) dedicada a cubrir atletismo, béisbol, fútbol, baloncesto y más de América Latina.

La plataforma está diseñada para ofrecer a los aficionados noticias en tiempo real, titulares de última hora, artículos con contenido multimedia y funciones interactivas de comunidad, mientras dota a periodistas y administradores de un sistema de gestión de contenidos completo para controlar todo el ciclo de publicación sin necesidad de un mantenimiento de servidores complejo.

**Sitio en producción:** [https://latinosenpelota.com](https://latinosenpelota.com)

### Capacidades principales

#### Portal público de noticias
- **Noticia principal destacada**: Destaca las principales noticias de última hora y las historias más importantes en la portada.
- **Categorización deportiva dinámica**: Filtra artículos por categorías (béisbol, fútbol, baloncesto, atletismo, etc.).
- **Búsqueda avanzada y filtro por fecha**: Filtrado rápido en el cliente por fecha de publicación (últimos 7 días, mes actual, meses anteriores) y búsqueda de texto en tiempo real.
- **Lector de artículos dedicado**: Experiencia de lectura limpia con fecha de publicación, tiempo estimado de lectura, autor, número de visitas, contenido multimedia enriquecido y enlaces para compartir en redes sociales.
- **Participación interactiva de la comunidad**: Los usuarios registrados pueden dejar comentarios, participar en debates y dar «me gusta» a los comentarios.
- **Motor dinámico de banners publicitarios**: Gestión integrada de espacios publicitarios horizontales y laterales para apoyar la monetización.
- **Privacidad y consentimiento de cookies**: Política de privacidad integrada y banner configurable de consentimiento de cookies.

#### Panel de administración (CMS)
- **Autenticación basada en roles**: Autenticación segura mediante Supabase Auth (inicio de sesión, registro, confirmación por correo y recuperación de contraseña).
- **Panel de análisis en tiempo real**: Tarjetas de resumen con artículos publicados, visitas totales, categorías activas y comentarios pendientes.
- **Creación y edición de noticias**:
  - Editor de texto enriquecido WYSIWYG con **Quill.js** para historias formateadas, citas, enlaces multimedia y listas.
  - Carga de imagen de portada con almacenamiento en la nube y manejo de respaldo.
  - Alternancia entre borrador y publicado y asignación de noticia destacada.
- **Gestión de categorías**: Crear, personalizar acentos de color, actualizar slugs y eliminar categorías deportivas.
- **Sistema de moderación de comentarios**: Flujo de moderación en tiempo real para aprobar, filtrar o eliminar comentarios enviados por lectores.
- **Gestión de publicidad**: Administrar banners de patrocinadores, enlaces externos de redirección y ubicaciones segmentadas.
- **Administración de usuarios**: Monitoreo administrativo de usuarios registrados, roles y perfiles.

## Interfaces del sistema

El portal está compuesto por interfaces públicas y paneles protegidos por Supabase Auth y RLS. Todas las rutas son relativas al dominio de producción [https://latinosenpelota.com](https://latinosenpelota.com).

| Interfaz | Archivo / ruta | Acceso | Propósito |
|---|---|---|---|
| Entrada | `index.html` (`/`) | Público | Redirige al portal de noticias. |
| Portal público | `latinos-en-pelota.html` | Público | Portada con noticia destacada, categorías, búsqueda, filtro por fecha y anuncios. |
| Noticia | `noticia.html?slug=...` o `noticia.html?id=...` | Público | Lectura del artículo, contenido multimedia, comentarios, respuestas, me gusta y anuncios laterales. |
| Mi perfil | `mi-perfil.html` | Usuarios autenticados | Cambiar el nombre público y la contraseña de la cuenta. |
| Acceso y registro | `Panel-de-admin.html` sin sesión | Público | Iniciar sesión, crear una cuenta y recuperar el acceso. |
| Panel de Administración | `Panel-de-admin.html` con el rol `admin` | Administrador | Resumen, noticias, categorías, comentarios, publicidad, usuarios y tráfico. |
| Panel de Edición | `Panel-de-editor.html` con el rol `editor` | Editor | Mis noticias y moderación de los comentarios de sus propios artículos. |
| Editor de noticias | `crear-noticia.html` y `crear-noticia.html?id=...` | Administrador y editor | Crear o editar artículos con Quill, portada multimedia, borradores y publicación. |
| Recuperación de contraseña | `recuperar-contrasena.html` | Público | Solicitar un enlace de restablecimiento y definir una nueva contraseña. |
| Política de privacidad | `politica-de-privacidad.html` | Público | Información sobre privacidad, cookies y consentimiento. |

`correo-confirmacion.html` es la plantilla HTML del correo de confirmación de cuenta; no es una pantalla navegable del portal.

### Acceso por rol

| Rol | Interfaces permitidas |
|---|---|
| `anónimo` | Portal, noticia, privacidad, recuperación de contraseña y acceso/registro. |
| `usuario` | Todo lo anterior más Mi perfil, comentarios, respuestas y me gusta. |
| `editor` | Portal público, Panel de Edición y redacción/edición de sus propios artículos. No accede a categorías, publicidad, usuarios ni al panel de administración. Tampoco puede destacar noticias ni cambiar la autoría. |
| `admin` | Todas las interfaces, incluido el Panel de Administración y la asignación de roles. |

La protección real de los datos y permisos se aplica en Supabase mediante autenticación, funciones RPC y políticas RLS; las redirecciones del frontend son solo una capa de experiencia de usuario.

---

## Herramientas y tecnologías utilizadas

### Desarrollo frontend
- **HTML5**: Marcado semántico y accesible optimizado para la indexación en buscadores y el tamaño de ventana adaptable.
- **CSS3**: Sistema de diseño personalizado con variables CSS, diseños fluidos y adaptables mediante CSS Grid y Flexbox, y temas visuales deportivos personalizados.
- **JavaScript vanilla (ES6+)**: Programación moderna y ligera del lado del cliente, sin el peso de un framework, para garantizar tiempos de carga rápidos y alto rendimiento.
- **[Quill.js v2](https://quilljs.com/)**: Editor de texto enriquecido WYSIWYG moderno para la creación de noticias y la publicación con formato.
- **Google Fonts (Inter)**: Tipografía centrada en la legibilidad en dispositivos de escritorio y móviles.

### Backend como servicio (BaaS) y nube
- **[Supabase](https://supabase.com/)**: Alternativa de código abierto a Firebase que impulsa toda la infraestructura del backend:
  - **Base de datos PostgreSQL**: Base de datos relacional que almacena noticias, categorías, comentarios, me gusta de comentarios, anuncios y perfiles del sistema.
  - **Supabase Auth**: Autenticación segura de usuarios basada en JWT, gestión de roles, recuperación de contraseña y verificación por correo.
  - **Supabase Storage**: Almacenamiento de objetos en la nube (en el bucket `imagenes`) para fotos de portada de noticias y recursos publicitarios.
  - **Seguridad a nivel de fila (RLS)**: Políticas de control de acceso a nivel de base de datos para que los usuarios públicos solo puedan leer contenido publicado, mientras que los administradores tienen permisos de escritura y edición.
  - **Supabase JS Client v2**: SDK de navegador distribuido por CDN que se comunica de forma segura mediante APIs RESTful sobre HTTPS.

---

## Arquitectura del sistema

Latinos en Pelota sigue una **arquitectura Jamstack sin servidor / cliente desacoplado y BaaS**. Los recursos web estáticos se sirven directamente al navegador, mientras que todas las operaciones dinámicas de datos, los flujos de autenticación y el almacenamiento multimedia se delegan directamente a servicios en la nube mediante Supabase.

### Diagrama de arquitectura

```mermaid
flowchart TD
    subgraph ClientLayer["Cliente frontend (navegador)"]
        direction TB
        subgraph PublicPortal["Portal público de noticias"]
            P_Home["Portada (latinos-en-pelota.html)"]
            P_Article["Vista de artículo (noticia.html)"]
            P_Search["Motor de búsqueda y filtros (buscador.js)"]
            P_Comments["Comentarios y me gusta interactivos (noticias.js)"]
        end

        subgraph AdminPanel["CMS / Portal de administración"]
            A_Login["Pantallas de autenticación (Panel-de-admin.html)"]
            A_Dash["Panel y analítica (admin.js)"]
            A_Editor["Editor WYSIWYG Quill (crear-noticia.html)"]
            A_Mod["Motor de moderación y publicidad"]
        end
    end

    subgraph SupabasePlatform["Supabase Backend como servicio (BaaS)"]
        direction TB
        S_Auth["Supabase Auth (JWT y roles)"]
        S_DB[("Base de datos PostgreSQL
        - noticias
        - categorias
        - comentarios y me gusta
        - anuncios")]
        S_Storage["Supabase Storage (bucket: imagenes)"]
        S_RLS["Seguridad a nivel de fila (RLS)"]
    end

    PublicPortal -- "Obtiene noticias publicadas, categorías y anuncios" --> S_DB
    PublicPortal -- "Envía comentarios / reacciona" --> S_DB
    PublicPortal -- "Obtiene multimedia de portada" --> S_Storage

    AdminPanel -- "Inicio de sesión / tokens de autenticación" --> S_Auth
    AdminPanel -- "CRUD de artículos, categorías y moderación" --> S_RLS --> S_DB
    AdminPanel -- "Sube fotos de portada" --> S_Storage
```

### Aspectos destacados de la arquitectura
1. **Cliente y servidor desacoplados**: Los archivos HTML, CSS y JavaScript del frontend están completamente desacoplados de los servidores backend. Se pueden desplegar en cualquier CDN estático (GitHub Pages, Vercel, Netlify, Cloudflare Pages, S3).
2. **Seguridad directa con la base de datos**: Gracias a la seguridad a nivel de fila (RLS) de Supabase, los clientes ejecutan consultas directamente contra Postgres sin exponer credenciales de la base de datos; las lecturas de artículos publicados están disponibles públicamente, mientras que las operaciones de escritura requieren credenciales de administrador autenticado.
3. **Entrega optimizada de recursos**: Los recursos estáticos de la interfaz y los logotipos se cargan localmente o mediante CDN rápidas, mientras que las imágenes pesadas de los artículos se alojan y entregan mediante almacenamiento de objetos.

---

## Estructura del proyecto

```plaintext
latinos-en-pelota-1/
├── assets/
│   ├── .gitkeep
│   ├── Logo latinos .png              # Logotipo oficial y favicon
│   └── logo-simbolo.png               # Logotipo horizontal para el portal y el CMS
├── css/
│   ├── admin.css                      # Panel del CMS y espacio de redacción
│   ├── extras.css                     # Extras comunes de modales, utilidades y diseño
│   ├── style.css                      # Sistema de diseño global y diseño del portal público
│   └── tema-estetico.css              # Tratamiento visual mejorado para páginas públicas
├── js/
│   ├── admin.js                       # Lógica del panel de administración, CRUD y moderación
│   ├── buscador.js                    # Búsqueda del portal, pestañas de categorías, estado de cuenta y anuncios
│   ├── consentimiento.js              # Banner de cookies y gestión del consentimiento
│   ├── crear-noticia.js               # Lógica del editor de artículos, carga de imágenes y Quill
│   ├── media-noticias.js              # Renderizado seguro de imágenes, videos y contenido enriquecido
│   ├── noticias.js                    # Renderizador de la página de noticia, comentarios, me gusta y banners
│   ├── perfil.js                      # Gestión del perfil y cambio de contraseña
│   ├── privacidad.js                  # Lógica de la pestaña y navegación de privacidad
│   ├── recuperar-contrasena.js        # Flujo de restablecimiento y recuperación de contraseña
│   └── supabase-config.js             # Inicialización del cliente Supabase y fecha de cabecera
├── correo-confirmacion.html           # Plantilla de confirmación de correo
├── crear-noticia.html                 # Editor de noticias e interfaz de redacción
├── index.html                         # Punto de entrada que redirige al portal principal
├── latinos-en-pelota.html             # Portal público principal y feed de noticias
├── mi-perfil.html                     # Configuración del perfil y cambio de contraseña
├── noticia.html                       # Página de lectura de una noticia individual
├── Panel-de-admin.html                # Panel de administración del CMS y autenticación
├── Panel-de-editor.html               # Panel de edición del CMS
├── politica-de-privacidad.html        # Página de política de privacidad y cookies
├── recuperar-contrasena.html          # Interfaz de solicitud de recuperación de contraseña
├── supabase/
│   └── migrations/                    # Scripts locales de BD (ignorados por Git)
└── README.md                          # Documentación del proyecto
```

---

## Primeros pasos

### Requisitos previos
Para ejecutar o previsualizar este proyecto localmente solo necesitas un navegador web moderno y un servidor HTTP local.

### Configuración local
1. **Clona el repositorio**:
   ```bash
   git clone https://github.com/your-username/latinos-en-pelota-1.git
   cd latinos-en-pelota-1
   ```

2. **Inicia un servidor estático local**:
   Como los navegadores modernos aplican restricciones CORS a los módulos ES y a las solicitudes de scripts desde `file://`, sirve el proyecto con un servidor local:
   - **Con VS Code**: Abre la carpeta y pulsa **"Go Live"** con la extensión *Live Server*.
   - **Con Python 3**:
     ```bash
     python -m http.server 8000
     ```
   - **Con Node.js (`npx`)**:
     ```bash
     npx serve .
     ```

3. **Accede a la aplicación**:
   - **Portal público**: Abre [http://localhost:8000/index.html](http://localhost:8000/index.html) (o `latinos-en-pelota.html`).
   - **CMS de administración**: Abre [http://localhost:8000/Panel-de-admin.html](http://localhost:8000/Panel-de-admin.html).

---

## Configuración y backend

La aplicación se comunica con un proyecto de Supabase definido en [js/supabase-config.js](./js/supabase-config.js):

```javascript
const SUPABASE_URL = 'https://<your-project>.supabase.co';
const SUPABASE_ANON_KEY = '<your-anon-key>';
```

### Migraciones locales de Supabase

La carpeta `supabase/migrations/` se mantiene en el entorno local y está excluida de Git mediante la regla `supabase/` en `.gitignore`. Los scripts no forman parte del repositorio ni del despliegue estático y **no se ejecutan automáticamente** al publicar el frontend.

Para aplicar un cambio de base de datos, ejecuta el archivo correspondiente en el **SQL Editor** de Supabase o usa la CLI (`supabase db push`) desde tu copia local. Conserva una copia de seguridad de los scripts fuera del repositorio si necesitas mantener su historial.

### Inicio de sesión con Google

Para habilitar el botón «Continuar con Google», activa Google en **Supabase → Authentication → Sign In / Providers** y configura el Client ID y el Client Secret de Google. En Google Cloud, registra como URI de redirección autorizada la URL de callback que muestra Supabase (`https://<project-ref>.supabase.co/auth/v1/callback`). En Supabase, añade la dirección del sitio y la ruta `Panel-de-admin.html` a las URL de redirección permitidas, incluyendo las variantes locales usadas durante el desarrollo. Tras autorizar, Supabase proporciona la foto de perfil de Google en los metadatos de la cuenta cuando está disponible; el formulario de comentarios la muestra automáticamente.

### Requisitos del esquema de la base de datos
Para un despliegue personalizado, asegúrate de que tu instancia de Supabase contenga los siguientes recursos:
- **Tablas**:
  - `noticias`: Almacena artículos (`id`, `slug`, `titulo`, `subtitulo`, `contenido`, `categoria_id`, `autor_id`, `autor`, `imagen_url`, `portada_video_url`, `es_destacada`, `estado`, `publicado_en`).
  - `categorias`: Categorías deportivas (`id`, `nombre`, `slug`, `color`).
  - `comentarios`: Comentarios de lectores (`id`, `noticia_id`, `user_id`, `autor`, `contenido`, `estado`, `created_at`, `parent_id`).
  - `comentario_likes`: Reacciones de usuarios (`id`, `comentario_id`, `user_id`, `created_at`).
  - `anuncios`: Banners publicitarios (`id`, `titulo`, `enlace_url`, `imagen_url`, `ubicacion`, `activo`).
- **Vistas**:
  - `noticias_publicadas`: Vista filtrada de artículos publicados con relaciones de categoría.
  - `categorias_con_conteo_noticias`: Vista agregada para el conteo de artículos por categoría.
- **Almacenamiento**:
  - Nombre del bucket: `imagenes` (bucket público configurado para subir imágenes).

---

## Licencia y atribución

Este repositorio es **propietario**. El código fuente se publica únicamente para visualización, demostración y portafolio; no se concede permiso de copia, modificación, distribución ni uso comercial. Consulta el archivo [LICENSE](./LICENSE).

El sistema fue desarrollado por **Lusiany Miguelina Castillo**, **Adelin Vidal Mercedes**, **Robert David Zorrilla** y **Katherine Rashel Ramírez** para su titular, **Manuel Castro**.

El nombre, logotipo, artículos, fotografías y demás contenido editorial de **Latinos en Pelota** son © 2026 y quedan reservados. No forman parte del código fuente.

## Rol de editor y autoría

Aplica la migración local `supabase/migrations/20261129000100_editores_y_autoria.sql` en Supabase antes de publicar el frontend. La migración usa la tabla `public.noticias`, el bucket `imagenes` y la función administrativa `public.listar_usuarios()` existentes.

En **Panel de Administración → Usuarios**, un administrador puede dar o quitar el rol de editor. La cuenta debe renovar su sesión para que el cambio aparezca en el panel. Un editor puede leer noticias públicas y gestionar sus propios borradores y publicaciones. La firma se toma del nombre de su perfil al crear la noticia. Las noticias anteriores a la migración conservan la firma «Redacción» hasta que se les asigne un autor.

El **Panel de Edición** permite ver noticias públicas, editar noticias propias y gestionar los comentarios de sus noticias. Aplica después la migración local `supabase/migrations/20261129000200_moderacion_editores.sql` para habilitar estas funciones. Ejecuta `database/migrations/20261206000100_comentarios_publicacion_directa.sql` en el SQL Editor de Supabase para permitir la publicación automática de comentarios y guardar la URL HTTPS de la foto de perfil junto a cada comentario. La migración también publica los comentarios pendientes existentes; los rechazados permanecen ocultos. Administradores y editores todavía pueden rechazar comentarios publicados desde el panel.

## Cambio de contraseña

Los usuarios autenticados pueden cambiar su contraseña desde **Mi perfil** (`mi-perfil.html#cambio-contrasena`). El formulario solicita la contraseña actual para verificar la identidad antes de actualizarla y, al finalizar, cierra las demás sesiones activas.

Las cuentas creadas únicamente con Google no muestran el formulario porque la contraseña se gestiona desde Google. Si el proyecto habilita el cambio seguro de contraseña en Supabase, el flujo sigue funcionando porque vuelve a autenticar al usuario antes del cambio.

No requiere migración de base de datos.

## Fotos y videos en noticias

Aplica la migración local `supabase/migrations/20261129000600_multimedia_noticias.sql` antes de publicar el frontend. La portada admite una foto o un video. Desde la redacción se pueden insertar varios archivos dentro del texto. Para videos por URL, usa un enlace directo a un archivo MP4, WebM u Ogg. Las subidas usan el bucket público `imagenes` y sus límites de tamaño.

## Noticias destacadas

Aplica la migración local `supabase/migrations/20261204000100_destacadas_auto_rotacion.sql` antes de publicar el frontend. El portal mantiene como máximo cinco noticias destacadas publicadas. Al destacar una nueva, la más antigua se desmarca automáticamente y sigue visible como noticia normal en la portada. La rotación se aplica en la base de datos, por lo que también funciona si la noticia se marca desde el panel o directamente por API.
