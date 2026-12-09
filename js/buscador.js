(function () {
  "use strict";

  var todasLasNoticias = [];
  var categoriaActiva = null;
  var categoriaActivaNombre = "";
  var textoBusqueda = "";
  var filtroFechaActivo = "todas";
  var visitaRegistrada = false;
  var noticiasCargadas = false;

  var contenedorTabs = document.getElementById("contenedor-tabs");
  var inputBusqueda = document.querySelector(".search-box input");
  var formBusqueda = document.querySelector(".search-box");
  var selectFecha = document.getElementById("filtro-fecha");
  var gridNoticias = document.querySelector(".grid");
  var bloqueDestacadas = document.getElementById("destacadas");
  var mosaicoDestacadas = document.getElementById("destacadas-mosaico");

  var IMAGEN_PLACEHOLDER = "https://commons.wikimedia.org/wiki/Special:FilePath/Etihad%20Stadium.jpg";

  // Anuncios ya cargados desde Supabase (mezclados y sin duplicados)
  var anunciosCargados = false;
  var anunciosPortada = [];

  function obtenerClaseTag(categoria) {
    if (!categoria) return "futbol-red";
    var catLower = categoria.toLowerCase();
    if (catLower.includes("fútbol") || catLower.includes("futbol")) return "futbol";
    if (catLower.includes("baloncesto") || catLower.includes("basket")) return "baloncesto";
    if (catLower.includes("atletismo")) return "atletismo";
    return "futbol-red";
  }

  function urlNoticia(item) {
    if (!item) return "noticia.html";
    if (item.slug) return "noticia.html?slug=" + encodeURIComponent(item.slug);
    if (item.id) return "noticia.html?id=" + encodeURIComponent(item.id);
    return "noticia.html";
  }

  function formatearFecha(isoString) {
    if (!isoString) return "Reciente";
    var d = new Date(isoString);
    if (isNaN(d.getTime())) return "Reciente";
    var meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    return d.getDate() + " " + meses[d.getMonth()] + " " + d.getFullYear();
  }

  function renderizarSkeletons() {
    if (!gridNoticias) return;
    var skeletonHtml = '';
    for (var i = 0; i < 6; i++) {
      skeletonHtml +=
        '<div class="skeleton-card">' +
          '<div class="skeleton-box skeleton-media"></div>' +
          '<div class="skeleton-box skeleton-tag"></div>' +
          '<div class="skeleton-box skeleton-title"></div>' +
          '<div class="skeleton-box skeleton-text"></div>' +
          '<div class="skeleton-box skeleton-text short"></div>' +
          '<div class="skeleton-box skeleton-byline"></div>' +
        '</div>';
    }
    gridNoticias.innerHTML = skeletonHtml;
  }

  async function cargarCategorias() {
    if (!contenedorTabs) return;

    var navControlsEl = contenedorTabs.querySelector(".nav-controls");
    var mensaje;

    try {
      var { data, error } = await window.supabase
        .from("categorias")
        .select("id, nombre")
        .order("nombre", { ascending: true });

      if (error) throw error;

      if (data && data.length > 0) {
        data.forEach(function (cat) {
          var tab = document.createElement("a");
          tab.href = "#";
          tab.dataset.categoriaId = cat.id;
          tab.dataset.categoriaNombre = cat.nombre;
          tab.textContent = cat.nombre;
          contenedorTabs.insertBefore(tab, navControlsEl);
        });
      } else {
        mensaje = "No hay categorías disponibles.";
      }
    } catch (err) {
      console.error("Error al cargar categorías dinámicas desde Supabase:", err);
      mensaje = "No se pudieron cargar las categorías.";
    }

    if (mensaje) {
      var aviso = document.createElement("span");
      aviso.setAttribute("role", "status");
      aviso.textContent = mensaje;
      contenedorTabs.insertBefore(aviso, navControlsEl);
    }
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Banner horizontal: la imagen del anuncio se muestra completa y es el enlace
  function htmlBanner(ad, clase) {
    return (
      '<div class="ad-banner' + (clase ? ' ' + clase : '') + '">' +
        '<a href="' + escapeHtml(ad.enlace_url) + '" target="_blank" rel="noopener noreferrer sponsored">' +
          '<span class="ad-banner-etiqueta">PUBLICIDAD</span>' +
          '<img src="' + escapeHtml(ad.imagen_url) + '" alt="' + escapeHtml(ad.titulo) + '" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\'' + IMAGEN_PLACEHOLDER + '\'">' +
        '</a>' +
      '</div>'
    );
  }

  async function cargarNoticias() {
    if (!window.supabase) return;

    // Mostrar diseño de esqueleto en vez de indicador o texto
    renderizarSkeletons();

    try {
      var { data, error } = await window.supabase
        .from("noticias")
        .select("id, slug, titulo, subtitulo, imagen_url, portada_video_url, publicado_en, es_destacada, categoria_id, autor, categorias(nombre)")
        .eq("estado", "publicado")
        .order("publicado_en", { ascending: false });

      if (error) throw error;

      todasLasNoticias = (data || []).map(function (item) {
        return {
          id: item.id,
          slug: item.slug,
          titulo: item.titulo || "Sin título",
          subtitulo: item.subtitulo || "",
          imagen: window.NoticiaMedia.urlSegura(item.imagen_url, "img") || IMAGEN_PLACEHOLDER,
          video: window.NoticiaMedia.urlSegura(item.portada_video_url, "video"),
          categoriaId: item.categoria_id == null ? null : String(item.categoria_id),
          categoria: item.categorias?.nombre ?? "General",
          autor: item.autor || "Redacción",
          fecha: formatearFecha(item.publicado_en),
          rawFecha: item.publicado_en ? new Date(item.publicado_en) : null,
          esDestacada: Boolean(item['es_destacada'])
        };
      });

      noticiasCargadas = true;
      aplicarFiltros();

    } catch (err) {
      console.error("Error cargando noticias desde Supabase:", err);
      if (bloqueDestacadas) bloqueDestacadas.hidden = true;
      if (gridNoticias) {
        gridNoticias.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--red); padding: 40px 0;">No se pudieron cargar las noticias.</p>';
      }
    }
  }

  function aplicarFiltros() {
    if (!gridNoticias) return;

    var now = new Date();
    var normalizarTexto = function (valor) {
      return String(valor || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
    };
    var nombreCategoriaActiva = normalizarTexto(categoriaActivaNombre);

    var noticiasFiltradas = todasLasNoticias.filter(function (noticia) {
      var coincideCategoria = categoriaActiva === null ||
        noticia.categoriaId === categoriaActiva ||
        (nombreCategoriaActiva !== "" && normalizarTexto(noticia.categoria) === nombreCategoriaActiva);

      var term = textoBusqueda.toLowerCase();
      var coincideTexto = !term ||
        noticia.titulo.toLowerCase().includes(term) ||
        noticia.subtitulo.toLowerCase().includes(term) ||
        noticia.categoria.toLowerCase().includes(term);

      var coincideFecha = true;
      if (filtroFechaActivo !== "todas" && noticia.rawFecha) {
        var pub = noticia.rawFecha;
        var diffTime = now - pub;
        var diffDays = diffTime / (1000 * 60 * 60 * 24);
        var monthDiff = (now.getFullYear() - pub.getFullYear()) * 12 + (now.getMonth() - pub.getMonth());

        if (filtroFechaActivo === "reciente") {
          coincideFecha = diffDays >= 0 && diffDays <= 7;
        } else if (filtroFechaActivo === "este_mes") {
          coincideFecha = monthDiff === 0;
        } else if (filtroFechaActivo === "mes_pasado") {
          coincideFecha = monthDiff === 1;
        } else if (filtroFechaActivo === "hace_2_meses") {
          coincideFecha = monthDiff === 2;
        } else if (filtroFechaActivo === "mas_2_meses") {
          coincideFecha = monthDiff > 2;
        }
      }

      return coincideCategoria && coincideTexto && coincideFecha;
    });

    renderizarResultados(noticiasFiltradas);
  }

  function videoTarjeta(url, clase) {
    return '<video class="' + clase + '" muted playsinline preload="metadata" aria-hidden="true" src="' +
      escapeHtml(url) + '"></video>';
  }

  function renderizarAnunciosCategoria() {
    var lateral = document.getElementById("sidebar-anuncios");
    var main = document.querySelector("main.portal-main");
    if (!lateral || !main) return;

    lateral.innerHTML = "";
    if (categoriaActiva === null) return;

    lateral.innerHTML = anunciosPortada.map(htmlBanner).join("");
  }

  function renderizarResultados(lista) {
    if (!gridNoticias) return;

    renderizarAnunciosCategoria();

    var destacadas = lista.filter(function (n) { return n.esDestacada; }).slice(0, 5);
    if (destacadas.length < 5) {
      var idsDestacadasDisponibles = new Set(destacadas.map(function (n) { return n.id; }));
      lista.some(function (noticia) {
        if (idsDestacadasDisponibles.has(noticia.id)) return false;
        destacadas.push(noticia);
        idsDestacadasDisponibles.add(noticia.id);
        return destacadas.length === 5;
      });
    }

    var mostrarHero = categoriaActiva === null && textoBusqueda.length === 0 &&
                      filtroFechaActivo === "todas";
    var mainEl = document.querySelector("main");
    if (mainEl) {
      mainEl.classList.toggle("sin-hero", !mostrarHero);
      mainEl.classList.toggle("filtrada-por-categoria", categoriaActiva !== null);
      mainEl.classList.toggle("filtrada-por-fecha", categoriaActiva === null && filtroFechaActivo !== "todas");
    }
    if (bloqueDestacadas) bloqueDestacadas.hidden = !mostrarHero;

    if (mosaicoDestacadas) {
      mosaicoDestacadas.setAttribute("aria-busy", "false");
      mosaicoDestacadas.dataset.total = String(mostrarHero ? destacadas.length : 0);
      var espaciosMosaico = destacadas.slice();
      while (espaciosMosaico.length < 5) espaciosMosaico.push(null);
      mosaicoDestacadas.innerHTML = mostrarHero ? espaciosMosaico.map(function (n, index) {
        var claseTarjeta = 'destacada-tarjeta' +
          (index === 0 ? ' destacada-principal' : ' destacada-secundaria destacada-secundaria-' + index);
        if (!n) {
          return (
            '<article class="' + claseTarjeta + ' destacada-vacia"' +
              (index === 0
                ? '><div class="destacada-vacia-contenido"><h3>Aún no hay noticias publicadas</h3></div>'
                : ' aria-hidden="true"') +
            '></article>'
          );
        }
        return (
          '<article class="' + claseTarjeta + '">' +
            '<a class="destacada-enlace" href="' + urlNoticia(n) + '">' +
              (n.video ? videoTarjeta(n.video, "destacada-imagen") :
                '<img class="destacada-imagen" src="' + escapeHtml(n.imagen) + '" alt="" loading="' + (index === 0 ? 'eager' : 'lazy') + '" decoding="async" onerror="this.onerror=null;this.src=\'' + IMAGEN_PLACEHOLDER + '\'">') +
              '<div class="destacada-texto">' +
                '<span class="tag ' + obtenerClaseTag(n.categoria) + '">' + escapeHtml(n.categoria.toUpperCase()) + '</span>' +
                '<h3>' + escapeHtml(n.titulo) + '</h3>' +
                (index === 0 && n.subtitulo ? '<p>' + escapeHtml(n.subtitulo) + '</p>' : '') +
                '<span class="destacada-fecha">' + (n.video ? '<span class="portada-video-etiqueta">▶ Video</span>' : "") + escapeHtml(n.autor) + (n.fecha ? ' · ' + escapeHtml(n.fecha) : '') + '</span>' +
              '</div>' +
            '</a>' +
          '</article>'
        );
      }).join("") : "";
    }

    // Hasta 2 banners entre las dos filas de noticias secundarias.
    var ANUNCIOS_EN_MEDIO = 2;
    var anunciosMedio = [];
    if (mosaicoDestacadas) {
      mosaicoDestacadas.classList.remove("con-banner-medio");
      mosaicoDestacadas.style.removeProperty("--banners");
      mosaicoDestacadas.style.removeProperty("--fila-inferior");
    }
    if (mostrarHero && mosaicoDestacadas && anunciosPortada.length) {
      var tarjetaAnclajeAnuncios = mosaicoDestacadas.children[2];
      anunciosMedio = anunciosPortada.slice(0, ANUNCIOS_EN_MEDIO);
      tarjetaAnclajeAnuncios.insertAdjacentHTML("afterend", anunciosMedio.map(function (anuncio, index) {
        return htmlBanner(anuncio, "ad-banner-medio-" + (index + 1));
      }).join(""));
      mosaicoDestacadas.classList.add("con-banner-medio");
      mosaicoDestacadas.style.setProperty("--banners", String(anunciosMedio.length));
      mosaicoDestacadas.style.setProperty("--fila-inferior", String(anunciosMedio.length + 2));
    }
    // Los demás anuncios (si hay) van entre las noticias de la cuadrícula de abajo
    var anunciosGrid = categoriaActiva === null
      ? anunciosPortada.slice(anunciosMedio.length)
      : [];

    var idsDestacadas = new Set(mostrarHero ? destacadas.map(function (n) { return n.id; }) : []);
    var noticiasGrid = lista.filter(function (n) { return !idsDestacadas.has(n.id); });

    if (noticiasGrid.length === 0) {
      if (mostrarHero) {
        // Todas las noticias están en el mosaico: los banners van justo debajo
        gridNoticias.innerHTML = anunciosGrid.map(htmlBanner).join("");
        return;
      }

      var mensaje = todasLasNoticias.length === 0
        ? "Aún no hay noticias publicadas."
        : 'No hay noticias que coincidan con los filtros seleccionados.';

      gridNoticias.innerHTML =
        '<div class="sin-resultados" style="grid-column: 1/-1; text-align: center; padding: 50px 20px; background: #fff; border-radius: 12px; border: 1px solid var(--border-soft); box-shadow: var(--shadow-card);">' +
          '<h3 style="margin: 0 0 8px; font-size: 18px; color: var(--navy);">Sin resultados</h3>' +
          '<p style="margin: 0; font-size: 14px; color: var(--text-muted);">' + mensaje + '</p>' +
        '</div>';
      return;
    }

    if (filtroFechaActivo !== "todas" && categoriaActiva === null) {
      var maxAnunciosFiltrados = Math.max(1, Math.ceil(noticiasGrid.length / 4));
      anunciosGrid = anunciosGrid.slice(0, maxAnunciosFiltrados);
    }

    // Renderizado con retraso de animación en cascada para suavidad (Requisito 3)
    var totalNoticias = noticiasGrid.length;
    var anunciosPendientes = anunciosGrid.slice();
    var posicionesDisponibles = [];
    for (var posicionDisponible = 2; posicionDisponible < totalNoticias; posicionDisponible += 2) {
      posicionesDisponibles.push(posicionDisponible);
    }
    var anunciosIntercalados = Math.min(anunciosPendientes.length, posicionesDisponibles.length);
    var posicionesAnuncios = Object.create(null);
    for (var indiceAnuncio = 0; indiceAnuncio < anunciosIntercalados; indiceAnuncio++) {
      var indicePosicion = anunciosIntercalados === 1
        ? Math.floor((posicionesDisponibles.length - 1) / 2)
        : Math.round(indiceAnuncio * (posicionesDisponibles.length - 1) / (anunciosIntercalados - 1));
      posicionesAnuncios[posicionesDisponibles[indicePosicion]] = true;
    }

    var htmlGrid = noticiasGrid.map(function (item, index) {
      var enlace = urlNoticia(item);
      var delay = (index * 0.05).toFixed(2);
      var tarjeta = (
        '<article class="story" style="animation-delay: ' + delay + 's;">' +
          '<div class="media">' +
            '<a href="' + enlace + '" style="display:block;height:100%">' +
              (item.video ? videoTarjeta(item.video, "") :
                '<img src="' + escapeHtml(item.imagen) + '" alt="' + escapeHtml(item.titulo) + '" onerror="this.src=\'' + IMAGEN_PLACEHOLDER + '\'">') +
            '</a>' +
          '</div>' +
          '<span class="tag ' + obtenerClaseTag(item.categoria) + '">' + escapeHtml(item.categoria.toUpperCase()) + '</span>' +
          '<h3><a href="' + enlace + '">' + escapeHtml(item.titulo) + '</a></h3>' +
          '<p>' + escapeHtml(item.subtitulo) + '</p>' +
          '<div class="byline">' + (item.video ? '<span class="portada-video-etiqueta">▶ Video</span>' : "") + escapeHtml(item.autor) + (item.fecha ? ' · ' + escapeHtml(item.fecha) : '') + '</div>' +
        '</article>'
      );

      // Banner en medio de las noticias (nunca después de la última)
      var posicion = index + 1;
      if (posicionesAnuncios[posicion] && anunciosPendientes.length) {
        tarjeta += htmlBanner(anunciosPendientes.shift());
      }
      return tarjeta;
    }).join("");

    // Los anuncios que no quepan entre las noticias van al final de la cuadrícula.
    htmlGrid += anunciosPendientes.map(htmlBanner).join("");

    gridNoticias.innerHTML = htmlGrid;
  }

  function inicializarEventos() {
    if (formBusqueda) {
      formBusqueda.addEventListener("submit", function (e) {
        e.preventDefault();
      });
    }

    if (inputBusqueda) {
      inputBusqueda.addEventListener("input", function (e) {
        textoBusqueda = e.target.value.trim();
        aplicarFiltros();
      });
    }

    if (selectFecha) {
      selectFecha.addEventListener("change", function (e) {
        filtroFechaActivo = e.target.value;
        aplicarFiltros();
      });
    }

    var tabs = document.querySelectorAll("nav.tabs a");
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function (e) {
        e.preventDefault();
        tabs.forEach(function (t) { t.classList.remove("active"); });
        this.classList.add("active");
        categoriaActiva = this.dataset.categoriaId || null;
        categoriaActivaNombre = this.dataset.categoriaNombre || "";
        aplicarFiltros();
      });
    });
  }

  function barajar(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = a[i];
      a[i] = a[j];
      a[j] = temp;
    }
    return a;
  }

  async function cargarAnuncios() {
    if (!window.supabase) return;
    if (anunciosCargados) return;

    try {
      var { data, error } = await window.supabase
        .from("anuncios")
        .select("id, titulo, imagen_url, enlace_url, ubicacion, activo")
        .eq("activo", true);

      if (error) throw error;

      anunciosCargados = true;
      var anunciosAleatorios = barajar(data || []);
      var vistos = new Set();
      anunciosPortada = anunciosAleatorios.filter(function (ad) {
        if (!ad || vistos.has(ad.id)) return false;
        vistos.add(ad.id);
        return true;
      });

      // Si las noticias ya estaban pintadas, se vuelve a pintar para insertar los banners
      if (noticiasCargadas) aplicarFiltros();

    } catch (e) {
      console.warn("No se pudieron cargar anuncios dinámicos de Supabase:", e);
    }
  }

  function aplicarPreferenciasPortada() {
    cargarAnuncios();

    if (!window.cookiesOpcionales || visitaRegistrada) return;

    try {
      var sid = localStorage.getItem("sid");
      if (!sid) {
        sid = crypto.randomUUID();
        localStorage.setItem("sid", sid);
      }

      visitaRegistrada = true;
      fetch(SUPABASE_URL + "/rest/v1/visitas", {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        },
        body: JSON.stringify({ ruta: location.pathname, sesion_id: sid }),
        keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }

  async function iniciar() {
    if (typeof actualizarFechaCabecera === "function") {
      actualizarFechaCabecera();
    }
    await cargarCategorias();
    inicializarEventos();
    await Promise.all([cargarNoticias(), cargarAnuncios()]);
    // Garantiza que, cargue primero lo que cargue, los anuncios aparezcan en el mosaico
    if (noticiasCargadas) aplicarFiltros();
    window.addEventListener("preferencias-cookies", aplicarPreferenciasPortada);
    aplicarPreferenciasPortada();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }

})();

(function () {
  var fecha = document.getElementById("fecha-hoy");
  if (fecha) {
    fecha.textContent = new Intl.DateTimeFormat("es-DO", {
      weekday: "long", day: "numeric", month: "long", year: "numeric"
    }).format(new Date());
  }
})();

document.addEventListener("DOMContentLoaded", async function () {
  const acceso = document.getElementById("btnPanelAdmin");
  const cerrarSesionHeader = document.getElementById("cerrarSesionHeader");
  const auth = window.supabase?.auth;
  if (!auth || !acceso) return;

  function mostrarCuenta(session) {
    const rol = session?.user?.app_metadata?.role;
    const esEditor = rol === "editor";
    const esAdmin = rol === "admin";
    const destino = esEditor ? "Panel-de-editor.html" : esAdmin ? "Panel-de-admin.html" : session ? "mi-perfil.html" : "Panel-de-admin.html";
    const etiqueta = esEditor ? "Panel editor" : esAdmin ? "Panel Admin" : session ? "Mi perfil" : "Iniciar sesión";

    acceso.href = destino;
    acceso.textContent = etiqueta;
    if (cerrarSesionHeader) {
      cerrarSesionHeader.hidden = !session;
      cerrarSesionHeader.style.display = session ? "inline-block" : "none";
    }
  }

  async function cerrarSesionActual(evento) {
    evento.preventDefault();
    try {
      const { error } = await auth.signOut({ scope: "local" });
      if (error) throw error;
      mostrarCuenta(null);
    } catch (err) {
      console.error("Error al cerrar sesión:", err);
      alert("No se pudo cerrar la sesión. Inténtalo de nuevo.");
    }
  }

  if (cerrarSesionHeader) {
    cerrarSesionHeader.addEventListener("click", cerrarSesionActual);
  }

  auth.onAuthStateChange((_evento, session) => mostrarCuenta(session));
  try {
    const { data, error } = await auth.getSession();
    if (error) throw error;
    let session = data.session;
    if (session) {
      const { data: renovada, error: errorRenovacion } = await auth.refreshSession();
      if (errorRenovacion) throw errorRenovacion;
      session = renovada.session;
    }
    mostrarCuenta(session);
  } catch (err) {
    console.error("Error al verificar la sesión:", err);
  }
});
