# Latinos en Pelota

<p align="center">
  <img src="assets/Logo%20latinos%20.png" alt="Latinos en Pelota Logo" width="260"/>
</p>

<p align="center">
  <em>"El deporte latino, a otro nivel" — Latin American sports journalism at the next level.</em>
</p>

---

## 📖 About The Project

**Latinos en Pelota** is a high-performance sports journalism web portal and content management platform dedicated to covering Latin American athletics, baseball, soccer, basketball, and more. 

The platform is designed to provide sports fans with real-time news updates, breaking headlines, rich media articles, and interactive community features, while equipping journalists and site administrators with a full-featured content management system (CMS) to manage the entire publication lifecycle without needing complex server maintenance.

**Production site:** [https://latinosenpelota.com](https://latinosenpelota.com)

### Key Capabilities

#### 🌐 Public News Portal
- **Featured Hero Story**: Prominently highlights primary breaking news and top stories on the front page.
- **Dynamic Sports Categorization**: Filter articles seamlessly across categories (e.g., Baseball, Football, Basketball, Track & Field).
- **Advanced Search & Date Filtering**: Quick client-side filtering by publication date (last 7 days, current month, past months) and real-time text query search.
- **Dedicated Article Reader**: Clean reading experience displaying publish date, estimated reading time, author, view counts, rich multimedia content, and social sharing links.
- **Interactive Community Engagement**: Registered users can leave comments, participate in discussions, and like community commentary.
- **Dynamic Ad Banner Engine**: Built-in horizontal and lateral ad slot management to support monetization.
- **Privacy & Cookie Consent**: Fully integrated privacy policy and customizable cookie consent management banner.

#### ⚙️ Administrative Control Panel (CMS)
- **Role-Based Authentication**: Secure authentication via Supabase Auth (Sign-in, registration, email confirmation, password recovery).
- **Real-Time Analytics Dashboard**: Overview cards showing published articles, total page views, active categories, and pending comments.
- **News Article Authoring & Editing**:
  - WYSIWYG rich text editor powered by **Quill.js** for formatted stories, blockquotes, media links, and lists.
  - Image cover upload with cloud storage and fallback handling.
  - Draft vs. Published status toggling and Hero story assignment.
- **Category Management**: Create, customize color accents, update slugs, and delete sports categories.
- **Comment Moderation System**: Real-time moderation pipeline to approve, filter, or delete comments submitted by readers.
- **Ad Management**: Manage sponsor banners, external redirect links, and targeted placements.
- **User Administration**: Administrative monitoring of registered users, roles, and profiles.

## 🖥️ System Interfaces

The portal consists of public interfaces and panels protected by Supabase Auth and RLS. All routes are relative to the production domain [https://latinosenpelota.com](https://latinosenpelota.com).

| Interface | File / route | Access | Purpose |
|---|---|---|---|
| Entry point | `index.html` (`/`) | Public | Redirects to the news portal. |
| Public portal | `latinos-en-pelota.html` | Public | Home page with featured hero, categories, search, date filter, and ads. |
| Article | `noticia.html?slug=...` or `noticia.html?id=...` | Public | Article reading, multimedia, comments, replies, likes, and sidebar ads. |
| My profile | `mi-perfil.html` | Authenticated users | Change the public display name used in bylines and comments. |
| Sign-in and registration | `Panel-de-admin.html` without a session | Public | Sign in, create an account, and recover access. |
| Admin Panel | `Panel-de-admin.html` with the `admin` role | Administrator | Overview, news, categories, comments, advertising, users, and traffic. |
| Editor Panel | `Panel-de-editor.html` with the `editor` role | Editor | My news and moderation of comments on their own articles. |
| News editor | `crear-noticia.html` and `crear-noticia.html?id=...` | Administrator and editor | Create or edit articles with Quill, cover media, multimedia, drafts, and publishing. |
| Password recovery | `recuperar-contrasena.html` | Public | Request a reset link and set a new password. |
| Privacy policy | `politica-de-privacidad.html` | Public | Privacy, cookie, and consent information. |

`correo-confirmacion.html` is the HTML template for the account confirmation email; it is not a navigable portal screen.

### Access by Role

| Role | Allowed interfaces |
|---|---|
| `anonymous` | Portal, article, privacy, password recovery, and sign-in/registration. |
| `user` | Everything above plus My profile, comments, replies, and likes. |
| `editor` | Public portal, Editor Panel, and writing/editing their own articles. No access to categories, advertising, users, or the admin panel. They also cannot feature articles or change authorship. |
| `admin` | All interfaces, including the Admin Panel and role assignment. |

Actual data and permission enforcement happens in Supabase through authentication, RPC functions, and RLS policies; frontend redirects are only a user-experience layer.

---

## 🛠️ Tools & Technologies Used

### Frontend
- **HTML5**: Semantic, accessible markup optimized for search engine indexing and responsive viewport sizing.
- **CSS3**: Custom design system using CSS variables, fluid responsive layouts via CSS Grid and Flexbox, and custom sports styling themes.
- **Vanilla JavaScript (ES6+)**: Lightweight, modern client-side scripting without heavy framework overhead, ensuring fast load times and high performance.
- **[Quill.js v2](https://quilljs.com/)**: Modern WYSIWYG rich text editor for news article creation and formatted publishing.
- **Google Fonts (Inter)**: Typography focused on readability across desktop and mobile devices.

### Backend-as-a-Service (BaaS) & Cloud
- **[Supabase](https://supabase.com/)**: Open-source Firebase alternative powering the entire backend infrastructure:
  - **PostgreSQL Database**: Relational database storing news, categories, comments, comment likes, ads, and system profiles.
  - **Supabase Auth**: Secure JWT-based user authentication, role management, password recovery, and email verification.
  - **Supabase Storage**: Object cloud storage (in the `imagenes` bucket) for news cover photos and advertising assets.
  - **Row-Level Security (RLS)**: Enforces database-level access control policies so public users can only read published content while admin users have write/edit access.
  - **Supabase JS Client v2**: CDN-delivered browser SDK communicating securely over RESTful HTTPS APIs.

---

## 🏛️ System Architecture

Latinos en Pelota follows a **Serverless Jamstack / Decoupled Client-BaaS Architecture**. Static web assets are served directly to the browser, while all dynamic data operations, authentication flows, and media storage are delegated directly to cloud services via Supabase.

### Architectural Diagram

```mermaid
flowchart TD
    subgraph ClientLayer["Frontend Client (Browser)"]
        direction TB
        subgraph PublicPortal["Public News Portal"]
            P_Home["Home Page (latinos-en-pelota.html)"]
            P_Article["Article View (noticia.html)"]
            P_Search["Search & Filter Engine (buscador.js)"]
            P_Comments["Interactive Comments & Likes (noticias.js)"]
        end

        subgraph AdminPanel["CMS / Admin Portal"]
            A_Login["Auth Screens (Panel-de-admin.html)"]
            A_Dash["Dashboard & Analytics (admin.js)"]
            A_Editor["Quill WYSIWYG Editor (crear-noticia.html)"]
            A_Mod["Moderation & Ad Engine"]
        end
    end

    subgraph SupabasePlatform["Supabase Backend-as-a-Service (BaaS)"]
        direction TB
        S_Auth["Supabase Auth (JWT & Roles)"]
        S_DB[("PostgreSQL Database
        - noticias
        - categorias
        - comentarios & likes
        - anuncios")]
        S_Storage["Supabase Storage (Bucket: imagenes)"]
        S_RLS["Row Level Security (RLS)"]
    end

    PublicPortal -- "Fetch Published News, Categories & Ads" --> S_DB
    PublicPortal -- "Submit Comments / React" --> S_DB
    PublicPortal -- "Fetch Cover Media" --> S_Storage

    AdminPanel -- "Sign-In / Auth Tokens" --> S_Auth
    AdminPanel -- "CRUD Articles, Categories & Moderate" --> S_RLS --> S_DB
    AdminPanel -- "Upload Cover Photos" --> S_Storage
```

### Architecture Highlights
1. **Decoupled Client & Server**: Front-end HTML/CSS/JS files are completely decoupled from backend servers. They can be deployed to any static CDN host (GitHub Pages, Vercel, Netlify, Cloudflare Pages, S3).
2. **Direct-to-Database Security**: Utilizing Supabase's Row-Level Security (RLS), clients securely execute queries directly against Postgres without exposing database credentials; read operations on published articles are publicly available, while mutation operations require authenticated admin credentials.
3. **Optimized Asset Delivery**: Static UI assets and logos load locally or via fast CDNs, while media-heavy article images are hosted and delivered via object storage.

---

## 📂 Project Directory Structure

```plaintext
latinos-en-pelota-1/
├── assets/
│   ├── .gitkeep
│   ├── Logo latinos .png              # Official project logo and favicon
│   └── logo-simbolo.png               # Horizontal logo for the portal and CMS
├── css/
│   ├── admin.css                      # CMS panel and news drafting workspace
│   ├── extras.css                     # Common modal, utility, and layout extras
│   ├── style.css                      # Global design system and public portal layout
│   └── tema-estetico.css              # Enhanced visual treatment for public pages
├── js/
│   ├── admin.js                       # Admin dashboard logic, CRUD operations, moderation
│   ├── buscador.js                    # Portal search, category tabs, account state, and ad layout
│   ├── consentimiento.js              # Cookie banner and user consent handler
│   ├── crear-noticia.js               # Article editor logic, image upload, Quill integration
│   ├── media-noticias.js              # Safe rendering of article images, video, and rich content
│   ├── noticias.js                    # Article page renderer, comments, likes, ad banners
│   ├── perfil.js                      # Public profile name management
│   ├── privacidad.js                  # Privacy policy tab and navigation logic
│   ├── recuperar-contrasena.js        # Password reset and recovery flow
│   └── supabase-config.js             # Supabase client initialization & header date script
├── correo-confirmacion.html           # Email confirmation landing screen
├── crear-noticia.html                 # News editor and article authoring interface
├── index.html                         # Entry point redirecting to main news feed
├── latinos-en-pelota.html             # Main public portal and news feed
├── mi-perfil.html                     # Public profile settings
├── noticia.html                       # Individual news story viewing page
├── Panel-de-admin.html                # CMS admin dashboard & authentication view
├── Panel-de-editor.html               # CMS editor dashboard
├── politica-de-privacidad.html        # Privacy policy & cookie terms page
├── recuperar-contrasena.html          # Password recovery request interface
├── supabase/
│   └── migrations/                    # Local DB scripts (ignored by Git)
└── README.md                          # Project documentation
```

---

## 🚀 Getting Started

### Prerequisites
To run or preview this project locally, all you need is a modern web browser and a local HTTP server.

### Local Setup
1. **Clone the repository**:
   ```bash
   git clone https://github.com/your-username/latinos-en-pelota-1.git
   cd latinos-en-pelota-1
   ```

2. **Launch a local static server**:
   Because modern browsers enforce CORS restrictions on ES modules and script requests from `file://`, serve the project using a local server:
   - **Using VS Code**: Open the folder and click **"Go Live"** using the *Live Server* extension.
   - **Using Python 3**:
     ```bash
     python -m http.server 8000
     ```
   - **Using Node.js (`npx`)**:
     ```bash
     npx serve .
     ```

3. **Access the application**:
   - **Public Portal**: Open [http://localhost:8000/index.html](http://localhost:8000/index.html) (or `latinos-en-pelota.html`)
   - **Admin CMS**: Open [http://localhost:8000/Panel-de-admin.html](http://localhost:8000/Panel-de-admin.html)

---

## ⚙️ Configuration & Backend Setup

The application communicates with a Supabase project defined in [js/supabase-config.js](./js/supabase-config.js):

```javascript
const SUPABASE_URL = 'https://<your-project>.supabase.co';
const SUPABASE_ANON_KEY = '<your-anon-key>';
```

### Local Supabase Migrations

The `supabase/migrations/` folder is kept in the local environment and is excluded from Git by the `supabase/` rule in `.gitignore`. The scripts are not part of the repository or the static deployment and **are not executed automatically** when the frontend is published.

To apply a database change, run the corresponding file in the Supabase **SQL Editor** or use the CLI (`supabase db push`) from your local copy. Keep a backup of the scripts outside the repository if you need to preserve their history.

### Database Schema Requirements
For a custom deployment, ensure your Supabase instance contains the following resources:
- **Tables**:
  - `noticias`: Stores articles (`id`, `slug`, `titulo`, `subtitulo`, `contenido`, `categoria_id`, `autor_id`, `autor`, `imagen_url`, `portada_video_url`, `es_destacada`, `estado`, `publicado_en`).
  - `categorias`: Sports categories (`id`, `nombre`, `slug`, `color`).
  - `comentarios`: Reader comments (`id`, `noticia_id`, `user_id`, `autor`, `contenido`, `estado`, `created_at`, `parent_id`).
  - `comentario_likes`: User reactions (`id`, `comentario_id`, `user_id`, `created_at`).
  - `anuncios`: Advertising banners (`id`, `titulo`, `enlace_url`, `imagen_url`, `ubicacion`, `activo`).
- **Views**:
  - `noticias_publicadas`: Filtered view of published articles with category relationships.
  - `categorias_con_conteo_noticias`: Aggregate view for category article counts.
- **Storage**:
  - Bucket name: `imagenes` (Public bucket configured for image uploads).

---

## 📄 License & Attribution

This project is developed for sports journalism and editorial operations under the **Latinos en Pelota** brand. All rights reserved © 2026.

## Editor Role and Authorship

Apply the local migration `supabase/migrations/20261129000100_editores_y_autoria.sql` in Supabase before publishing the frontend. The migration uses the existing `public.noticias` table, `imagenes` bucket, and administrative `public.listar_usuarios()` function.

In **Admin Panel → Users**, an administrator can grant or revoke the editor role. The account must refresh its session for the change to appear in the panel. An editor can read public news and manage their own drafts and publications. The byline is taken from the profile name when the article is created. Articles created before the migration keep the “Redacción” (Newsroom) byline until an author is assigned.

The **Editor Panel** allows users to view public news, edit their own articles, and moderate their comments. Then apply the local migration `supabase/migrations/20261129000200_moderacion_editores.sql` to enable moderation. New comments are published after approval. Rejecting a comment hides it and allows it to be approved later.

## Photos and Videos in Articles

Apply the local migration `supabase/migrations/20261129000600_multimedia_noticias.sql` before publishing the frontend. The cover supports a photo or a video. Several files can be inserted into the article body from the editor. For videos by URL, use a direct link to an MP4, WebM, or Ogg file. Uploads use the public `imagenes` bucket and its size limits.

## Featured Articles

Apply the local migration `supabase/migrations/20261204000100_destacadas_auto_rotacion.sql` before publishing the frontend. The portal keeps a maximum of five published featured articles. When a new article is featured, the oldest one is automatically unfeatured and remains visible as a regular article on the home page. Rotation is enforced in the database, so it also works if the article is featured from the panel or directly through the API.
