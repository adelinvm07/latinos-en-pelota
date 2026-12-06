
(function () {
  "use strict";

  var state = {
    section: "resumen",
    noticiasQuery: "",
    noticiasCategoria: "todas",
    noticiasEstado: "todos",
    noticiasPage: 1,
    noticiasTotal: 0,
    comentariosTab: "aprobado",
    comentariosQuery: "",
    comentariosTotal: null,
    editingCatId: null,
    deletingCatId: null,
    editingAnuncioId: null,
    isRegisterMode: false
  };

  var PAGE_SIZE = 8;
  var categorias = [];
  var noticias = [];
  var anuncios = [];
  var adminId = null;
  var esEditor = document.body.dataset.panel === "editor";
  var usuariosOcupado = false;

  var catPalette = [
    "var(--accent)",
    "var(--blue)",
    "var(--gold)",
    "var(--purple)",
    "var(--teal)",
    "var(--pink)",
    "#e67e22",
    "#2ecc71"
  ];

  var comentarios = [];
  var versionCargaComentarios = 0;
  var errorCargaComentarios = "";

  function showToast(title, message, type) {
    type = type || "info";
    var container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      document.body.appendChild(container);
    }

    var toast = document.createElement("div");
    toast.className = "toast toast--" + type;
    toast.innerHTML =
      '<div class="toast-content">' +
      '<div class="toast-title">' + escapeHtml(title) + '</div>' +
      '<div class="toast-msg">' + escapeHtml(message) + '</div>' +
      '</div>' +
      '<button class="modal-close" style="font-size:16px;">&times;</button>';

    var closeBtn = toast.querySelector(".modal-close");
    closeBtn.addEventListener("click", function () {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(10px)";
      setTimeout(function () { toast.remove(); }, 200);
    });

    container.appendChild(toast);

    setTimeout(function () {
      if (toast.parentElement) {
        toast.style.opacity = "0";
        toast.style.transform = "translateY(10px)";
        setTimeout(function () { toast.remove(); }, 200);
      }
    }, 4500);
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function fmt(num) {
    return Number(num || 0).toLocaleString("es-DO");
  }

  function fechaCorta(iso) {
    if (!iso) return "—";
    var meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.getDate() + " " + meses[d.getMonth()] + " " + d.getFullYear();
  }

  async function verificarSesion() {
    var loginScreen = document.getElementById("adminLoginScreen");
    if (!window.supabase?.auth) {
      if (esEditor) {
        window.location.replace("Panel-de-admin.html");
      } else if (loginScreen) {
        loginScreen.style.display = "flex";
        var aviso = document.getElementById("loginErrorMsg");
        aviso.textContent = "No se pudo cargar el servicio de inicio de sesión. Recarga la página para volver a intentarlo.";
        aviso.style.display = "block";
      }
      return false;
    }

    try {
      var { data, error } = await window.supabase.auth.getSession();
      if (error) throw error;

      var appContainer = document.getElementById("adminAppContainer");
      var btnAdminPublico = document.getElementById("btnPanelAdmin");
      var session = data ? data.session : null;

      if (!session) {
        if (esEditor) window.location.replace("Panel-de-admin.html");
        if (btnAdminPublico) btnAdminPublico.style.display = "none";
        if (appContainer) appContainer.style.display = "none";
        if (loginScreen) loginScreen.style.display = "flex";
        return false;
      }

      var { data: actualizada, error: errorRenovacion } = await window.supabase.auth.refreshSession();
      if (errorRenovacion) throw errorRenovacion;
      var user = actualizada.session?.user;
      var rol = user?.app_metadata?.role;
      if (rol === "editor" && !esEditor) {
        window.location.replace("Panel-de-editor.html" + window.location.search);
        return false;
      }
      if (rol === "admin" && esEditor) {
        window.location.replace("Panel-de-admin.html" + window.location.search);
        return false;
      }
      if (rol !== (esEditor ? "editor" : "admin")) {
        if (btnAdminPublico) btnAdminPublico.style.display = "none";
        window.location.replace("/");
        return false;
      }

      if (btnAdminPublico) btnAdminPublico.style.display = "inline-block";
      if (loginScreen) loginScreen.style.display = "none";
      if (appContainer) appContainer.style.display = "";

      adminId = user.id;
      var email = user.email || "";
      var userName = user.user_metadata?.nombre?.trim() || user.user_metadata?.full_name?.trim() || (email ? (email.split("@")[0].charAt(0).toUpperCase() + email.split("@")[0].slice(1)) : "Administrador");

      var nameEl = document.getElementById("userNameDisplay");
      var emailEl = document.getElementById("userEmailDisplay");
      var avatarEl = document.getElementById("userAvatar");

      if (nameEl) nameEl.textContent = userName;
      if (emailEl) emailEl.textContent = email;
      if (avatarEl) avatarEl.textContent = email ? email.slice(0, 2).toUpperCase() : "AD";

      return true;
    } catch (err) {
      console.warn("Error al verificar sesión:", err);
      if (loginScreen) loginScreen.style.display = "flex";
      return false;
    }
  }

  function configurarLogin() {
    var form = document.getElementById("adminLoginForm");
    var emailInput = document.getElementById("loginEmail");
    var passInput = document.getElementById("loginPassword");
    var errorEl = document.getElementById("loginErrorMsg");
    var btnSubmit = document.getElementById("btnLoginSubmit");
    var btnGoogle = document.getElementById("btnGoogleLogin");

    var btnRegistro = document.getElementById("btnRegistro");
    var aviso = document.getElementById("registroAviso");

    if (btnGoogle) {
      btnGoogle.addEventListener("click", async function () {
        errorEl.style.display = "none";
        aviso.hidden = true;
        btnGoogle.disabled = true;
        btnGoogle.textContent = "Conectando con Google...";

        try {
          var { error } = await window.supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
              redirectTo: new URL("Panel-de-admin.html", window.location.href).href,
              queryParams: { prompt: "select_account" }
            }
          });
          if (error) throw error;
        } catch (err) {
          console.error("Error al iniciar sesión con Google:", err);
          errorEl.textContent = "No se pudo iniciar con Google. Verifica que Google esté habilitado en Supabase y que la URL de retorno esté permitida.";
          errorEl.style.display = "block";
          btnGoogle.disabled = false;
          btnGoogle.textContent = "Continuar con Google";
        }
      });
    }

    if (form) {
      var registrar = false;
      var nombreGrupo = document.getElementById("registroNombreGrupo");
      var nombreInput = document.getElementById("registroNombre");

      btnRegistro.addEventListener("click", function () {
        registrar = !registrar;
        nombreGrupo.hidden = !registrar;
        nombreInput.required = registrar;
        passInput.autocomplete = registrar ? "new-password" : "current-password";
        btnSubmit.textContent = registrar ? "Crear cuenta" : "Iniciar sesión";
        btnRegistro.textContent = registrar ? "Volver al inicio de sesión" : "Crear cuenta";
        errorEl.style.display = "none";
        aviso.hidden = true;
        if (registrar) nombreInput.focus();
      });

      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        var nombre = nombreInput.value.trim();
        var email = emailInput.value.trim();
        var pass = passInput.value;

        errorEl.style.display = "none";
        aviso.hidden = true;

        if (!email || !pass) return;

        if (registrar && (nombre.length < 2 || nombre.length > 40)) {
          errorEl.textContent = "Escribe un nombre público o nombre de usuario de 2 a 40 caracteres.";
          errorEl.style.display = "block";
          return;
        }

        if (registrar && pass.length < 6) {
          errorEl.textContent = "Usa una contraseña de al menos 6 caracteres.";
          errorEl.style.display = "block";
          return;
        }

        var botonActivo = btnSubmit;
        var textoOriginal = botonActivo.textContent;
        btnSubmit.disabled = true;
        btnRegistro.disabled = true;
        botonActivo.textContent = registrar ? "Creando cuenta..." : "Verificando...";

        try {
          var auth = window.supabase.auth;
          var credenciales = { email: email, password: pass };
          var { data, error } = registrar
            ? await auth.signUp({
              ...credenciales,
              options: {
                data: { nombre: nombre },
                emailRedirectTo: new URL("/", window.location.href).href
              }
            })
            : await auth.signInWithPassword(credenciales);

          if (error) throw error;

          if (registrar && !data.session) {
            aviso.textContent = "Revisa tu correo para confirmar tu cuenta. Si ya tienes una cuenta, inicia sesión.";
            aviso.hidden = false;
            return;
          }

          if (data.session.user.app_metadata?.role === "editor") {
            window.location.replace("Panel-de-editor.html");
          } else if (data.session.user.app_metadata?.role === "admin") {
            window.location.reload();
          } else {
            window.location.replace("/");
          }
        } catch (err) {
          console.error("Error de autenticación:", err);
          var mensajes = {
            invalid_credentials: "El correo o la contraseña son incorrectos.",
            user_already_exists: "Este correo ya está registrado. Inicia sesión.",
            email_exists: "Este correo ya está registrado. Inicia sesión.",
            email_not_confirmed: "Confirma tu correo antes de iniciar sesión.",
            weak_password: "La contraseña es demasiado corta o no cumple los requisitos de seguridad."
          };
          errorEl.textContent = mensajes[err.code] || (registrar
            ? "No se pudo crear la cuenta. Inténtalo de nuevo."
            : "No se pudo iniciar sesión. Inténtalo de nuevo.");
          errorEl.style.display = "block";
        } finally {
          btnSubmit.disabled = false;
          btnRegistro.disabled = false;
          botonActivo.textContent = textoOriginal;
        }
      });
    }

    var btnLogout = document.getElementById("btnLogout");
    if (btnLogout) {
      btnLogout.addEventListener("click", async function () {
        if (confirm("¿Deseas cerrar tu sesión de administrador?")) {
          await window.supabase.auth.signOut();
          window.location.reload();
        }
      });
    }
  }

  async function cargarCategoriasDesdeSupabase() {
    if (!window.supabase) return;

    try {
      var { data, error } = await window.supabase
        .from("categorias_con_conteo_noticias")
        .select("id, nombre, total_noticias")
        .order("nombre", { ascending: true });

      if (error) throw error;

      categorias = (data || []).map(function (cat, idx) {
        return {
          id: cat.id,
          nombre: cat.nombre,
          count: Number(cat.total_noticias),
          color: catPalette[idx % catPalette.length]
        };
      });

      renderCategorias();
      populateCategoriaFilter();
      updateNavBadges();
      renderResumenStats();
    } catch (err) {
      console.error("Error al cargar categorías:", err);
      showToast("Categorías", "No se pudieron cargar las categorías. Inténtalo de nuevo.", "error");
    }
  }

  async function cargarNoticiasDesdeSupabase() {
    if (!window.supabase) return;

    try {
      if (esEditor && !adminId) return;
      var consulta = window.supabase
        .from("noticias")
        .select("id, slug, titulo, subtitulo, estado, publicado_en, es_destacada, categoria_id, autor_id, autor, categorias(id, nombre)");
      if (esEditor) consulta = consulta.eq("autor_id", adminId);
      var { data, error } = await consulta.order("id", { ascending: false });

      if (error) throw error;

      noticias = (data || []).map(function (item) {
        var catNombre = item.categorias && item.categorias.nombre
          ? item.categorias.nombre
          : (categorias.find(function (c) { return c.id === item.categoria_id; }) || {}).nombre || "Sin categoría";

        return {
          id: item.id,
          titulo: item.titulo,
          autor: item.autor || "Redacción",
          autorId: item.autor_id,
          subtitulo: item.subtitulo || "",
          categoria: catNombre,
          categoria_id: item.categoria_id,
          esDestacada: Boolean(item.es_destacada),
          estado: item.estado === "publicado" ? "Publicado" : "Borrador",
          fecha: item.publicado_en ? item.publicado_en.split("T")[0] : "",
          slug: item.slug
        };
      });

      state.noticiasTotal = noticias.length;
      renderNoticias();
      updateNavBadges();
      renderResumenStats();
    } catch (err) {
      console.error("Error al cargar noticias:", err);
    }
  }

  window.abrirModalNuevaCategoria = function () {
    state.editingCatId = null;
    document.getElementById("modalCatTitulo").textContent = "Nueva Categoría";
    document.getElementById("catNombreInput").value = "";
    document.getElementById("catErrorMsg").style.display = "none";
    document.getElementById("modalCategoria").classList.add("open");
    setTimeout(function () {
      document.getElementById("catNombreInput").focus();
    }, 100);
  };

  window.abrirModalEditarCategoria = function (id) {
    var cat = categorias.find(function (c) { return c.id === id; });
    if (!cat) return;

    state.editingCatId = id;
    document.getElementById("modalCatTitulo").textContent = "Editar Categoría";
    document.getElementById("catNombreInput").value = cat.nombre;
    document.getElementById("catErrorMsg").style.display = "none";
    document.getElementById("modalCategoria").classList.add("open");
    setTimeout(function () {
      document.getElementById("catNombreInput").focus();
    }, 100);
  };

  window.cerrarModalCategoria = function () {
    document.getElementById("modalCategoria").classList.remove("open");
    state.editingCatId = null;
  };

  async function guardarCategoria() {
    var input = document.getElementById("catNombreInput");
    var nombre = input.value.trim();
    var errorEl = document.getElementById("catErrorMsg");
    var btn = document.getElementById("btnGuardarCat");

    if (!nombre) {
      errorEl.textContent = "El nombre de la categoría es obligatorio.";
      errorEl.style.display = "block";
      input.focus();
      return;
    }

    btn.disabled = true;
    btn.textContent = "Guardando...";

    try {
      if (state.editingCatId) {
        var { error } = await window.supabase
          .from("categorias")
          .update({ nombre: nombre })
          .eq("id", state.editingCatId);

        if (error) throw error;
        showToast("Éxito", 'Categoría "' + nombre + '" actualizada.', "success");
      } else {
        var { error: insertError } = await window.supabase
          .from("categorias")
          .insert([{ nombre: nombre }]);

        if (insertError) throw insertError;
        showToast("Éxito", 'Categoría "' + nombre + '" creada.', "success");
      }

      cerrarModalCategoria();
      await cargarCategoriasDesdeSupabase();
      await cargarNoticiasDesdeSupabase();
    } catch (err) {
      console.error("Error al guardar categoría:", err);
      var msg = "No se pudo guardar la categoría. Inténtalo de nuevo.";
      if (err.code === "42501") {
        msg = "Solo usuarios administradores autenticados pueden modificar categorías.";
      } else if (err.code === "23505") {
        msg = "Ya existe una categoría con ese nombre.";
      }
      errorEl.textContent = msg;
      errorEl.style.display = "block";
      showToast("Error al guardar", msg, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar Categoría";
    }
  }

  window.solicitarEliminarCategoria = function (id) {
    var cat = categorias.find(function (c) { return c.id === id; });
    if (!cat) return;

    state.deletingCatId = id;
    document.getElementById("delCatNombre").textContent = cat.nombre;
    document.getElementById("delCatCountWarning").textContent =
      cat.count > 0
        ? "Atención: Esta categoría tiene " + cat.count + " noticia(s) vinculada(s). Quedarán sin categoría asignada."
        : "No hay noticias vinculadas a esta categoría.";

    document.getElementById("modalEliminarCat").classList.add("open");
  };

  window.cerrarModalEliminarCat = function () {
    document.getElementById("modalEliminarCat").classList.remove("open");
    state.deletingCatId = null;
  };

  async function confirmarEliminarCategoria() {
    if (!state.deletingCatId) return;

    var btn = document.getElementById("btnConfirmDelCat");
    btn.disabled = true;
    btn.textContent = "Eliminando...";

    try {
      var { error } = await window.supabase
        .from("categorias")
        .delete()
        .eq("id", state.deletingCatId);

      if (error) throw error;

      showToast("Éxito", "Categoría eliminada.", "success");
      cerrarModalEliminarCat();
      await cargarCategoriasDesdeSupabase();
      await cargarNoticiasDesdeSupabase();
    } catch (err) {
      console.error("Error al eliminar categoría:", err);
      var msg = "No se pudo eliminar la categoría. Inténtalo de nuevo.";
      showToast("Error al eliminar", msg, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Sí, Eliminar";
    }
  }

  function renderResumenStats() {
    var statNoticias = document.getElementById("statNoticias");
    var statComentarios = document.getElementById("statComentarios");

    if (statNoticias) statNoticias.textContent = fmt(state.noticiasTotal);
    if (statComentarios) statComentarios.textContent = contadorComentarios();
  }

  var MAX_COBERTURA = 5; // se muestran las 4 categorías con más noticias y el resto como "Otras"

  // Método del mayor resto: los porcentajes enteros suman exactamente 100
  function repartirPorcentajes(conteos, total) {
    var base = conteos.map(function (c) { return Math.floor((c / total) * 100); });
    var resto = 100 - base.reduce(function (s, x) { return s + x; }, 0);
    conteos
      .map(function (c, i) { return { i: i, frac: (c / total) * 100 - base[i] }; })
      .sort(function (x, y) { return y.frac - x.frac; })
      .slice(0, resto)
      .forEach(function (x) { base[x.i] += 1; });
    return base;
  }

  function colorDeCategoria(nombre, posicion) {
    var cat = categorias.find(function (c) { return c.nombre === nombre; });
    return cat ? cat.color : catPalette[posicion % catPalette.length];
  }

  function renderCobertura() {
    var legend = document.getElementById("coberturaLegend");
    var bar = document.getElementById("coberturaBar");
    var sub = document.getElementById("coberturaSub");
    if (!legend) return;

    var publicadas = noticias.filter(function (n) {
      return String(n.estado).toLowerCase() === "publicado";
    });

    if (publicadas.length === 0) {
      if (bar) bar.innerHTML = "";
      if (sub) sub.textContent = "Distribución temática";
      legend.innerHTML = '<div class="meta-muted" style="font-size:13px;">Aún no hay noticias publicadas.</div>';
      return;
    }

    var mapa = {};
    publicadas.forEach(function (n) {
      var nombre = n.categoria || "Sin categoría";
      mapa[nombre] = (mapa[nombre] || 0) + 1;
    });

    var filas = Object.keys(mapa)
      .map(function (nombre) { return { nombre: nombre, count: mapa[nombre] }; })
      .sort(function (x, y) { return y.count - x.count || x.nombre.localeCompare(y.nombre, "es"); });

    if (filas.length > MAX_COBERTURA) {
      var otras = filas.slice(MAX_COBERTURA - 1).reduce(function (s, f) { return s + f.count; }, 0);
      filas = filas.slice(0, MAX_COBERTURA - 1);
      filas.push({ nombre: "Otras", count: otras, color: "var(--text-muted)" });
    }

    var total = publicadas.length;
    var porcentajes = repartirPorcentajes(filas.map(function (f) { return f.count; }), total);

    filas.forEach(function (f, i) {
      f.color = f.color || colorDeCategoria(f.nombre, i);
      f.pct = porcentajes[i];
      f.etiqueta = f.count + (f.count === 1 ? " noticia" : " noticias");
    });

    if (sub) sub.textContent = "Distribución temática · " + total + (total === 1 ? " noticia publicada" : " noticias publicadas");

    if (bar) {
      bar.innerHTML = filas.map(function (f) {
        return '<span title="' + escapeHtml(f.nombre) + ': ' + f.etiqueta + '" style="width:' +
          ((f.count / total) * 100) + '%;background:' + f.color + ';"></span>';
      }).join("");
    }

    legend.innerHTML = filas.map(function (f) {
      return '<div class="donut-legend-row" title="' + f.etiqueta + '">' +
        '<div class="donut-legend-left"><span class="dot" style="background:' + f.color + '"></span>' +
        escapeHtml(f.nombre) + '</div><b>' + f.pct + '%</b></div>';
    }).join("");
  }


  function renderCategorias() {
    var grid = document.getElementById("categoriasGrid");
    if (!grid) return;

    var totalNoticias = state.noticiasTotal || 1;

    if (categorias.length === 0) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column: 1 / -1;">' +
        '<div class="empty-state-icon">🏷️</div>' +
        '<h3>No hay categorías creadas aún</h3>' +
        '<p>Crea tu primera categoría para organizar las noticias del portal deportivo.</p>' +
        '</div>';
      return;
    }

    grid.innerHTML = categorias.map(function (cat) {
      var pct = Math.round((cat.count / totalNoticias) * 100);
      return (
        '<div class="cat-card" style="border-top-color:' + cat.color + '">' +
        '<div class="cat-card-top">' +
        '<h4>' + escapeHtml(cat.nombre) + '</h4>' +
        '<span class="pill pill--muted" style="font-size:11px;">ID: ' + cat.id + '</span>' +
        '</div>' +
        '<div class="cat-count"><b>' + fmt(cat.count) + '</b> noticias asignadas</div>' +
        '<div class="cat-share">' + pct + '% del total de noticias</div>' +
        '<div class="cat-progress"><div class="cat-progress-fill" style="width:' + Math.min(100, Math.max(4, pct)) + '%; background:' + cat.color + '"></div></div>' +
        '<div class="cat-card-actions">' +
        '<button class="btn-text" onclick="abrirModalEditarCategoria(' + cat.id + ')">Editar</button>' +
        '<button class="btn-text danger" onclick="solicitarEliminarCategoria(' + cat.id + ')">Eliminar</button>' +
        '</div>' +
        '</div>'
      );
    }).join("");
  }

  function populateCategoriaFilter() {
    var sel = document.getElementById("filtroCategoria");
    if (!sel) return;
    var current = sel.value;
    sel.innerHTML = '<option value="todas">Todas las categorías</option>' +
      categorias.map(function (cat) {
        return '<option value="' + escapeHtml(cat.nombre) + '">' + escapeHtml(cat.nombre) + '</option>';
      }).join("");
    sel.value = current || "todas";
  }

  function filteredNoticias() {
    var q = state.noticiasQuery.trim().toLowerCase();
    return noticias.filter(function (item) {
      if (state.noticiasCategoria !== "todas" && item.categoria !== state.noticiasCategoria) return false;
      if (state.noticiasEstado !== "todos" && item.estado.toLowerCase() !== state.noticiasEstado.toLowerCase()) return false;
      if (q && item.titulo.toLowerCase().indexOf(q) === -1 && item.categoria.toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }

  function renderNoticias() {
    var list = filteredNoticias();
    var totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (state.noticiasPage > totalPages) state.noticiasPage = totalPages;
    var start = (state.noticiasPage - 1) * PAGE_SIZE;
    var pageItems = list.slice(start, start + PAGE_SIZE);

    var body = document.getElementById("noticiasBody");
    if (!body) return;

    if (pageItems.length === 0) {
      body.innerHTML =
        '<tr><td colspan="7"><div class="empty-state">' +
        '<div class="empty-state-icon">📰</div>' +
        '<h3>No se encontraron noticias</h3>' +
        '<p>' + (noticias.length === 0 ? "Aún no hay noticias." : "No hay noticias que coincidan con el filtro actual.") + '</p>' +
        '</div></td></tr>';
    } else {
      body.innerHTML = pageItems.map(function (item) {
        var isPub = item.estado.toLowerCase() === "publicado";
        var pillClass = isPub ? "pill--success" : "pill--muted";
        var toggleLabel = isPub ? "Pasar a Borrador" : "Publicar";
        var acciones = '<a href="crear-noticia.html?id=' + item.id + '" class="btn-text">Editar</a>' +
          '<button class="btn-text" data-toggle-noticia="' + item.id + '">' + toggleLabel + '</button>';
        if (esEditor && isPub) acciones += '<a href="noticia.html?id=' + item.id + '" class="btn-text">Ver noticia</a>';
        if (!esEditor) acciones += '<button class="btn-text danger" data-delete-noticia="' + item.id + '">Eliminar</button>';

        return "<tr>" +
          '<td class="title-cell">' +
  '<div style="font-weight:700;color:var(--text);font-size:14px;">' + escapeHtml(item.titulo) + '</div>' +
  (item.subtitulo ? '<div style="font-size:12.5px;color:var(--text-muted);margin-top:3px;line-height:1.3;">' + escapeHtml(item.subtitulo) + '</div>' : '') +
          '</td>' +
          '<td><span class="pill pill--accent">' + escapeHtml(item.categoria) + '</span></td>' +
          '<td><span class="pill ' + pillClass + '">' + escapeHtml(item.estado) + '</span></td>' +
          '<td>' + (item.esDestacada
            ? '<span class="admin-destacada" title="' + (isPub ? 'Destacada; se muestran las cinco más recientes' : 'Se mostrará al publicarse; se mantienen las cinco más recientes') + '"><span aria-hidden="true">★</span> Destacada</span>'
            : '<span class="meta-muted" aria-label="No destacada">—</span>') + '</td>' +
          '<td class="meta-muted">' + escapeHtml(item.autor) + '</td>' +
          '<td class="meta-muted">' + fechaCorta(item.fecha) + '</td>' +
          '<td>' +
          '<div style="display:flex;gap:8px;justify-content:flex-end;align-items:center;">' +
          acciones +
          '</div>' +
          '</td>' +
          "</tr>";
      }).join("");
    }

    var countEl = document.getElementById("noticiasCount");
    if (countEl) {
      countEl.textContent =
        list.length === 0
          ? "0 resultados"
          : "Mostrando " + (start + 1) + "–" + Math.min(start + PAGE_SIZE, list.length) + " de " + list.length;
    }

    var prevBtn = document.getElementById("noticiasPrev");
    var nextBtn = document.getElementById("noticiasNext");
    if (prevBtn) prevBtn.disabled = state.noticiasPage <= 1;
    if (nextBtn) nextBtn.disabled = state.noticiasPage >= totalPages;
  }

  async function toggleEstadoNoticia(id) {
    var item = noticias.find(function (n) { return n.id === id; });
    if (!item || (esEditor && item.autorId !== adminId)) return;

    var nuevoEstado = item.estado.toLowerCase() === "publicado" ? "borrador" : "publicado";
    try {
      var { error } = await window.supabase
        .from("noticias")
        .update({
          estado: nuevoEstado,
          publicado_en: nuevoEstado === "publicado" ? new Date().toISOString() : null
        })
        .eq("id", id)
        .select("id")
        .single();

      if (error) throw error;

      showToast("Actualizado", 'Estado de la noticia cambiado a "' + nuevoEstado + '".', "success");
      await cargarNoticiasDesdeSupabase();
    } catch (err) {
      console.error("Error al actualizar noticia:", err);
      showToast("Error", "No se pudo cambiar el estado de la noticia.", "error");
    }
  }

  async function eliminarNoticia(id) {
    var item = noticias.find(function (n) { return n.id === id; });
    if (!item || esEditor) return;

    if (!confirm('¿Estás seguro de eliminar la noticia "' + item.titulo + '"? Esta acción no se puede deshacer.')) {
      return;
    }

    try {
      var { error } = await window.supabase
        .from("noticias")
        .delete()
        .eq("id", id);

      if (error) throw error;

      showToast("Eliminado", "Noticia eliminada correctamente.", "success");
      await cargarNoticiasDesdeSupabase();
      await cargarCategoriasDesdeSupabase();
    } catch (err) {
      console.error("Error al eliminar noticia:", err);
      showToast("Error", "No se pudo eliminar la noticia.", "error");
    }
  }

  async function cargarComentariosDesdeSupabase() {
    if (!window.supabase) return;
    var version = ++versionCargaComentarios;
    try {
      var { data, error } = esEditor
        ? await window.supabase.rpc("listar_comentarios_editor")
        : await window.supabase.from("comentarios").select("*, noticias(titulo)");
      if (version !== versionCargaComentarios) return;
      if (error) throw error;

      errorCargaComentarios = "";
      comentarios = (data || []).map(function (c) {
        return {
          id: c.id,
          autor: c.autor,
          texto: c.contenido,
          articulo: c.articulo || c.noticias?.titulo || "Noticia #" + c.noticia_id,
          fecha: c.created_at || c.creado_en || "",
          estado: c.rechazado ? "rechazado" : c.estado || "aprobado"
        };
      });
      comentarios.sort(function (a, b) { return new Date(b.fecha || 0) - new Date(a.fecha || 0); });
      state.comentariosTotal = comentarios.length;
      updateNavBadges();
      renderResumenStats();
      renderComentarios();
    } catch (err) {
      if (version !== versionCargaComentarios) return;
      state.comentariosTotal = null;
      updateNavBadges();
      renderResumenStats();
      console.warn("Error al cargar comentarios en panel:", err);
      if (esEditor) {
        var faltaModeracion = ["PGRST202", "42883"].includes(err.code);
        errorCargaComentarios = faltaModeracion
          ? "La moderación aún no está disponible. Contacta a un administrador."
          : "No se pudieron cargar los comentarios. Inténtalo de nuevo.";
        renderComentarios();
      } else {
        showToast("Error", "No se pudieron cargar los comentarios.", "error");
      }
    }
  }

  window.rechazarComentario = async function (id) {
    try {
      var { error } = esEditor
        ? await window.supabase.rpc("moderar_comentario_editor", { p_id: id, p_aprobar: false })
        : await window.supabase.from("comentarios").update({ rechazado: true }).eq("id", id).select("id").single();
      if (error) throw error;
      showToast("Rechazado", "El comentario queda oculto del portal.", "success");
      await cargarComentariosDesdeSupabase();
    } catch (err) {
      console.error("Error al rechazar el comentario:", err);
      showToast("Error", "No se pudo rechazar el comentario.", "error");
    }
  };

  window.eliminarComentarioAdmin = async function (id) {
    if (esEditor) return;
    if (!confirm("¿Deseas eliminar este comentario?")) return;
    try {
      var { error } = await window.supabase
        .from("comentarios")
        .delete()
        .eq("id", id);

      if (error) throw error;

      showToast("Eliminado", "Comentario eliminado correctamente.", "success");
      await cargarComentariosDesdeSupabase();
    } catch (e) {
      console.error("Error al eliminar el comentario:", e);
      showToast("Error", "No se pudo eliminar el comentario.", "error");
    }
  };

  function renderComentarios() {
    var list = document.getElementById("comentariosList");
    if (!list) return;
    var query = state.comentariosQuery.trim().toLowerCase();
    var etiquetas = { aprobado: "Publicados", rechazado: "Rechazados" };
    document.querySelectorAll(".tab-btn").forEach(function (btn) {
      var tab = btn.dataset.tab;
      btn.classList.toggle("active", tab === state.comentariosTab);
      var total = comentarios.filter(function (c) { return c.estado === tab; }).length;
      btn.textContent = errorCargaComentarios ? etiquetas[tab] : etiquetas[tab] + " (" + total + ")";
    });
    if (errorCargaComentarios) {
      list.innerHTML = '<div class="empty-state"><p role="status">' + escapeHtml(errorCargaComentarios) +
        '</p><button type="button" class="btn btn-ghost" data-reintentar-comentarios>Reintentar</button></div>';
      list.querySelector("[data-reintentar-comentarios]").addEventListener("click", cargarComentariosDesdeSupabase);
      return;
    }
    var filtrados = comentarios.filter(function (c) {
      if (c.estado !== state.comentariosTab) return false;
      return !query || [c.autor, c.texto, c.articulo].some(function (v) { return (v || "").toLowerCase().indexOf(query) !== -1; });
    });
    if (!filtrados.length) {
      var mensaje = query ? "Ningún comentario coincide con la búsqueda." : comentarios.length ? "Todavía no hay comentarios " + etiquetas[state.comentariosTab].toLowerCase() + "." : "Aún no hay comentarios.";
      list.innerHTML = '<div class="empty-state"><p>' + mensaje + '</p></div>';
      return;
    }
    list.innerHTML = filtrados.map(function (item) {
      var acciones = "";
      if (item.estado !== "rechazado") {
        acciones += '<button class="btn btn-danger btn-sm" onclick="rechazarComentario(' + item.id + ')">Rechazar</button>';
      }
      if (!esEditor) {
        acciones += '<button class="btn btn-danger btn-sm" onclick="eliminarComentarioAdmin(' + item.id + ')">Eliminar</button>';
      }
      return '<div class="panel" style="margin-bottom:12px;"><div style="display:flex;justify-content:space-between;margin-bottom:6px;"><strong>' + escapeHtml(item.autor) + '</strong><span class="meta-muted" style="font-size:12px;">' + fechaCorta(item.fecha) + '</span></div><p style="font-size:14px;color:var(--text);margin-bottom:8px;overflow-wrap:anywhere;">' + escapeHtml(item.texto).replace(/\n/g, "<br>") + '</p><div style="font-size:12px;color:var(--text-muted);">En: <i>' + escapeHtml(item.articulo) + '</i></div><div style="display:flex;gap:8px;margin-top:12px;">' + acciones + '</div></div>';
    }).join("");
  }

  function contadorComentarios() {
    return state.comentariosTotal === null ? "—" : fmt(state.comentariosTotal);
  }

  function updateNavBadges() {
    var bNoti = document.getElementById("badgeNoticias");
    var bCat = document.getElementById("badgeCategorias");
    var bCom = document.getElementById("badgeComentarios");
    var bAnun = document.getElementById("badgeAnuncios");

    if (bNoti) bNoti.textContent = fmt(state.noticiasTotal);
    if (bCat) bCat.textContent = fmt(categorias.length);
    if (bCom) bCom.textContent = contadorComentarios();
    if (bAnun) bAnun.textContent = fmt(anuncios.length);
  }

  var sectionMeta = {
    resumen: { title: "Resumen del sitio", subtitle: "Panel de control general", search: "Buscar noticias...", action: "Nueva noticia" },
    noticias: { title: "Gestión de Noticias", subtitle: "Publicaciones", search: "Buscar noticia por título...", action: "Nueva noticia" },
    categorias: { title: "Gestión de Categorías", subtitle: "Organiza las secciones deportivas", search: "Buscar categoría...", action: "Nueva categoría" },
    comentarios: { title: "Comentarios", subtitle: "Comentarios publicados automáticamente", search: "Buscar comentario...", action: null },
    anuncios: { title: "Gestión de Publicidad", subtitle: "Banners y espacios patrocinados", search: "Buscar anuncio...", action: "Nuevo anuncio" },
    "sobre-nosotros": { title: "Sobre nosotros", subtitle: "Edita el apartado institucional de la web", search: "Buscar...", action: null },
    usuarios: { title: "Usuarios", subtitle: "Administra los permisos de las cuentas", search: "Buscar por correo...", action: null },
    trafico: { title: "Tráfico del sitio", subtitle: "Estadísticas y analítica", search: "Buscar...", action: null }
  };

  function setSection(name) {
    if (esEditor && name !== "comentarios") name = "noticias";
    state.section = name;
    document.querySelectorAll(".nav-item").forEach(function (item) {
      item.classList.toggle("active", item.dataset.section === name);
    });
    document.querySelectorAll(".section").forEach(function (sec) {
      sec.classList.toggle("active", sec.dataset.view === name);
    });

    var meta = sectionMeta[name] || { title: name, subtitle: "", search: "Buscar...", action: null };
    var pageTitle = document.getElementById("pageTitle");
    var pageSub = document.getElementById("pageSubtitle");
    var searchInput = document.getElementById("searchInput");
    var actionBtn = document.getElementById("primaryAction");

    if (pageTitle) pageTitle.textContent = esEditor && name === "noticias" ? "Mis noticias" : meta.title;
    if (pageSub) {
      pageSub.textContent =
        name === "noticias" ? (esEditor ? "Tus borradores y publicaciones" : fmt(state.noticiasTotal) + " noticias en total") :
        name === "categorias" ? fmt(categorias.length) + " categorías activas" :
        name === "anuncios" ? fmt(anuncios.length) + " anuncios configurados" :
        meta.subtitle;
    }
    if (searchInput) {
      searchInput.placeholder = meta.search;
      searchInput.value = "";
    }

    if (actionBtn) {
      if (name === "categorias") {
        actionBtn.style.display = "inline-flex";
        actionBtn.textContent = "+ Nueva categoría";
        actionBtn.removeAttribute("href");
        actionBtn.onclick = function (e) {
          e.preventDefault();
          window.abrirModalNuevaCategoria();
        };
      } else if (name === "anuncios") {
        actionBtn.style.display = "inline-flex";
        actionBtn.textContent = "+ Nuevo anuncio";
        actionBtn.removeAttribute("href");
        actionBtn.onclick = function (e) {
          e.preventDefault();
          window.abrirModalNuevoAnuncio();
        };
      } else if (name === "noticias" || name === "resumen") {
        actionBtn.style.display = "inline-flex";
        actionBtn.textContent = "+ Nueva noticia";
        actionBtn.setAttribute("href", "crear-noticia.html");
        actionBtn.onclick = null;
      } else {
        actionBtn.style.display = "none";
      }
    }

    if (name === "resumen") { renderResumenStats(); renderCobertura(); }
    if (name === "noticias") { state.noticiasQuery = ""; renderNoticias(); }
    if (name === "categorias") renderCategorias();
    if (name === "comentarios") {
      state.comentariosQuery = "";
      renderComentarios();
      cargarComentariosDesdeSupabase();
    }
    if (name === "anuncios") renderAnuncios();
    if (name === "sobre-nosotros" && !esEditor) cargarSobreNosotrosDesdeSupabase();
    if (name === "usuarios") cargarUsuarios();

    var sidebar = document.getElementById("sidebar");
    if (sidebar) sidebar.classList.remove("open");
  }

  function filtrarUsuarios(query) {
    var busqueda = document.getElementById("searchInput");
    var filtro = document.getElementById("filtroRolUsuarios");
    var rol = filtro ? filtro.value : "todos";
    var texto = typeof query === "string" ? query : (busqueda ? busqueda.value : "");
    texto = texto.toLowerCase().trim();
    var filas = document.querySelectorAll("#usuariosBody tr");
    var visibles = 0;
    filas.forEach(function (fila) {
      var coincideCorreo = fila.cells[0].textContent.toLowerCase().includes(texto);
      var coincideRol = rol === "todos" || fila.dataset.rol === rol;
      fila.hidden = !coincideCorreo || !coincideRol;
      if (!fila.hidden) visibles++;
    });
    var aviso = document.getElementById("usuariosAviso");
    if (aviso) aviso.textContent = !filas.length ? "No hay usuarios registrados."
      : !visibles ? "No hay usuarios que coincidan con los filtros."
      : "Mostrando " + visibles + " de " + filas.length + " usuarios.";
  }

  function ordenarUsuarios() {
    var body = document.getElementById("usuariosBody");
    var orden = document.getElementById("ordenUsuarios").value;
    var alfabetico = new Intl.Collator("es", { sensitivity: "base" });
    Array.from(body.rows).sort(function (a, b) {
      if (orden === "creacion") {
        var diferencia = Number(b.dataset.creado) - Number(a.dataset.creado);
        if (diferencia) return diferencia;
      }
      if (orden !== "creacion") {
        var comparacionRol = alfabetico.compare(a.cells[1].textContent, b.cells[1].textContent);
        if (comparacionRol) return orden === "descendente" ? -comparacionRol : comparacionRol;
      }
      return alfabetico.compare(a.cells[0].textContent, b.cells[0].textContent);
    }).forEach(function (fila) { body.appendChild(fila); });
  }

  async function cargarUsuarios() {
    if (!adminId || esEditor || usuariosOcupado) return;

    var body = document.getElementById("usuariosBody");
    var aviso = document.getElementById("usuariosAviso");
    usuariosOcupado = true;
    body.textContent = "";
    aviso.textContent = "Cargando usuarios...";

    try {
      var resultado = await window.supabase.rpc("listar_usuarios_con_fecha");
      var orden = document.getElementById("ordenUsuarios");
      var opcionCreacion = orden.querySelector('option[value="creacion"]');
      if (resultado.error?.code === "PGRST202" || resultado.error?.code === "42883") {
        opcionCreacion.disabled = true;
        if (orden.value === "creacion") orden.value = "ascendente";
        resultado = await window.supabase.rpc("listar_usuarios_con_editores");
      } else if (!resultado.error) {
        opcionCreacion.disabled = false;
      }
      if (resultado.error) throw resultado.error;

      resultado.data.forEach(function (usuario) {
        var fila = body.insertRow();
        fila.dataset.creado = Date.parse(usuario.creado_en) || 0;
        fila.dataset.rol = usuario.rol === "owner" ? "owner" : ["admin", "editor"].includes(usuario.rol) ? usuario.rol : "user";
        fila.insertCell().textContent = usuario.email || usuario.id;
        var rol = fila.insertCell();
        if (usuario.rol === "owner") {
          rol.textContent = "Propietario";
          fila.insertCell().textContent = "Rol protegido";
          return;
        }

        rol.textContent = { admin: "Administrador", editor: "Editor" }[usuario.rol] || "Usuario";
        var boton = document.createElement("button");
        var esAdmin = usuario.rol === "admin";
        boton.type = "button";
        boton.className = esAdmin ? "btn-text danger" : "btn-text";
        boton.textContent = esAdmin ? "Quitar administrador" : "Dar administrador";
        boton.addEventListener("click", function () {
          cambiarRolUsuario(usuario, boton, esAdmin ? "user" : "admin");
        });
        var acciones = fila.insertCell();
        acciones.appendChild(boton);
        if (!esAdmin) {
          var botonEditor = document.createElement("button");
          var esEditorActual = usuario.rol === "editor";
          botonEditor.type = "button";
          botonEditor.className = "btn-text";
          botonEditor.textContent = esEditorActual ? "Quitar editor" : "Dar editor";
          botonEditor.addEventListener("click", function () {
            cambiarRolUsuario(usuario, botonEditor, esEditorActual ? "user" : "editor");
          });
          acciones.appendChild(botonEditor);
        }
      });

      ordenarUsuarios();
      filtrarUsuarios(state.section === "usuarios" ? undefined : "");
    } catch (err) {
      console.error("Error al cargar usuarios:", err);
      aviso.textContent = "No se pudieron cargar los usuarios.";
    } finally {
      usuariosOcupado = false;
    }
  }

  async function cambiarRolUsuario(usuario, boton, rol) {
    if (esEditor || usuariosOcupado || usuario.rol === "owner") return;

    var nuevoRol = { admin: "Administrador", editor: "Editor", user: "Usuario" }[rol];
    if (!confirm("¿Cambiar el rol de " + (usuario.email || usuario.id) + " a " + nuevoRol + "?")) return;

    usuariosOcupado = true;
    boton.disabled = true;

    try {
      var rpc = rol === "editor" || (rol === "user" && usuario.rol === "editor")
        ? "cambiar_rol_editor" : "cambiar_rol_usuario";
      var { data: sesionActual, error: errorSesion } = await window.supabase.auth.refreshSession();
      if (errorSesion) throw errorSesion;
      if (sesionActual?.session?.user?.app_metadata?.role !== "admin") {
        showToast("Sesión de administrador", "Vuelve a iniciar sesión como administrador.", "error");
        return;
      }

      var { error } = await window.supabase.rpc(rpc, {
        p_usuario_id: usuario.id,
        p_rol: rol
      });
      if (error) throw error;

      if (usuario.id === adminId && rol === "user") {
        adminId = null;
        document.getElementById("adminAppContainer").style.display = "none";
        try {
          var salida = await window.supabase.auth.signOut({ scope: "local" });
          if (salida.error) throw salida.error;
        } catch (err) {
          console.error("Error al cerrar la sesión:", err);
          alert("Tu rol cambió. Cierra sesión y vuelve a entrar para actualizar tus permisos.");
        }
        window.location.replace("/");
        return;
      }

      showToast("Rol actualizado", "La cuenta debe recargar el sitio para actualizar sus permisos.", "success");
    } catch (err) {
      console.error("Error al cambiar el rol:", err);
      showToast("Error", err.code === "42501" ? "No tienes permiso para cambiar el rol de esta cuenta." : "No se pudo cambiar el rol. Inténtalo de nuevo.", "error");
      return;
    } finally {
      usuariosOcupado = false;
      boton.disabled = false;
    }

    await cargarUsuarios();
  }

  async function cargarAnunciosDesdeSupabase() {
    if (!window.supabase) return;
    try {
      var { data, error } = await window.supabase
        .from("anuncios")
        .select("*")
        .order("id", { ascending: true });

      if (error) throw error;
      anuncios = data || [];
      updateNavBadges();
      renderAnuncios();
    } catch (err) {
      console.error("Error al cargar anuncios:", err);
    }
  }

  function renderAnuncios() {
    var body = document.getElementById("anunciosBody");
    if (!body) return;

    if (anuncios.length === 0) {
      body.innerHTML =
        '<tr><td colspan="6"><div class="empty-state">' +
        '<div class="empty-state-icon">📢</div>' +
        '<h3>No hay anuncios registrados</h3>' +
        '<p>Crea tu primer anuncio para monetizar el portal de noticias.</p>' +
        '</div></td></tr>';
      return;
    }

    body.innerHTML = anuncios.map(function (ad) {
      var estadoBadge = ad.activo
        ? '<span class="pill pill--success">Activo</span>'
        : '<span class="pill pill--muted">Inactivo</span>';
      var toggleLabel = ad.activo ? "Pausar" : "Activar";

      return "<tr>" +
        '<td style="width:70px;"><img src="' + escapeHtml(ad.imagen_url) + '" alt="' + escapeHtml(ad.titulo) + '" style="width:60px;height:40px;object-fit:cover;border-radius:4px;background:#000;" onerror="this.src=\'assets/Logo latinos .png\'"></td>' +
        '<td style="font-weight:700;">' + escapeHtml(ad.titulo) + '</td>' +
        '<td><span class="pill pill--accent">' + escapeHtml(ad.ubicacion || "sidebar") + '</span></td>' +
        '<td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><a href="' + escapeHtml(ad.enlace_url) + '" target="_blank" rel="noopener noreferrer" style="color:var(--blue);font-size:12.5px;">' + escapeHtml(ad.enlace_url) + '</a></td>' +
        '<td>' + estadoBadge + '</td>' +
        '<td>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;">' +
        '<button class="btn-text" onclick="toggleEstadoAnuncio(' + ad.id + ')">' + toggleLabel + '</button>' +
        '<button class="btn-text" onclick="abrirModalEditarAnuncio(' + ad.id + ')">Editar</button>' +
        '<button class="btn-text danger" onclick="eliminarAnuncio(' + ad.id + ')">Eliminar</button>' +
        '</div>' +
        '</td>' +
        "</tr>";
    }).join("");
  }

  window.abrirModalNuevoAnuncio = function () {
    state.editingAnuncioId = null;
    document.getElementById("modalAnuncioTitulo").textContent = "Nuevo Anuncio";
    document.getElementById("anuncioTituloInput").value = "";
    document.getElementById("anuncioImagenInput").value = "";
    document.getElementById("anuncioEnlaceInput").value = "";
    document.getElementById("anuncioUbicacionInput").value = "sidebar";
    document.getElementById("anuncioActivoInput").checked = true;
    document.getElementById("anuncioErrorMsg").style.display = "none";
    document.getElementById("modalAnuncio").classList.add("open");
    setTimeout(function () { document.getElementById("anuncioTituloInput").focus(); }, 100);
  };

  window.abrirModalEditarAnuncio = function (id) {
    var ad = anuncios.find(function (a) { return a.id === id; });
    if (!ad) return;

    state.editingAnuncioId = id;
    document.getElementById("modalAnuncioTitulo").textContent = "Editar Anuncio";
    document.getElementById("anuncioTituloInput").value = ad.titulo || "";
    document.getElementById("anuncioImagenInput").value = ad.imagen_url || "";
    document.getElementById("anuncioEnlaceInput").value = ad.enlace_url || "";
    document.getElementById("anuncioUbicacionInput").value = ad.ubicacion || "sidebar";
    document.getElementById("anuncioActivoInput").checked = !!ad.activo;
    document.getElementById("anuncioErrorMsg").style.display = "none";
    document.getElementById("modalAnuncio").classList.add("open");
  };

  window.cerrarModalAnuncio = function () {
    document.getElementById("modalAnuncio").classList.remove("open");
    state.editingAnuncioId = null;
  };

  async function guardarAnuncio() {
    var titulo = document.getElementById("anuncioTituloInput").value.trim();
    var imagen = document.getElementById("anuncioImagenInput").value.trim();
    var enlace = document.getElementById("anuncioEnlaceInput").value.trim();
    var ubicacion = document.getElementById("anuncioUbicacionInput").value;
    var activo = document.getElementById("anuncioActivoInput").checked;
    var errorEl = document.getElementById("anuncioErrorMsg");
    var btn = document.getElementById("btnGuardarAnuncio");

    if (!titulo || !imagen || !enlace) {
      errorEl.textContent = "Todos los campos son obligatorios.";
      errorEl.style.display = "block";
      return;
    }

    btn.disabled = true;
    btn.textContent = "Guardando...";

    try {
      var payload = {
        titulo: titulo,
        imagen_url: imagen,
        enlace_url: enlace,
        ubicacion: ubicacion,
        activo: activo
      };

      if (state.editingAnuncioId) {
        var { error } = await window.supabase
          .from("anuncios")
          .update(payload)
          .eq("id", state.editingAnuncioId);
        if (error) throw error;
        showToast("Éxito", "Anuncio actualizado correctamente.", "success");
      } else {
        var { error: insErr } = await window.supabase
          .from("anuncios")
          .insert([payload]);
        if (insErr) throw insErr;
        showToast("Éxito", "Anuncio creado correctamente.", "success");
      }

      cerrarModalAnuncio();
      await cargarAnunciosDesdeSupabase();
    } catch (err) {
      console.error("Error al guardar anuncio:", err);
      errorEl.textContent = "No se pudo guardar el anuncio. Inténtalo de nuevo.";
      errorEl.style.display = "block";

    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar Anuncio";
    }
  }

  window.toggleEstadoAnuncio = async function (id) {
    var ad = anuncios.find(function (a) { return a.id === id; });
    if (!ad) return;

    try {
      var { error } = await window.supabase
        .from("anuncios")
        .update({ activo: !ad.activo })
        .eq("id", id);

      if (error) throw error;
      showToast("Actualizado", "Estado del anuncio modificado.", "success");
      await cargarAnunciosDesdeSupabase();
    } catch (e) {
      console.error("Error al actualizar anuncio:", e);
      showToast("Error", "No se pudo cambiar el estado del anuncio.", "error");
    }
  };

  window.eliminarAnuncio = async function (id) {
    var ad = anuncios.find(function (a) { return a.id === id; });
    if (!ad) return;
    if (!confirm('¿Deseas eliminar el anuncio "' + ad.titulo + '"?')) return;

    try {
      var { error } = await window.supabase
        .from("anuncios")
        .delete()
        .eq("id", id);

      if (error) throw error;
      showToast("Eliminado", "Anuncio eliminado correctamente.", "success");
      await cargarAnunciosDesdeSupabase();
    } catch (e) {
      console.error("Error al eliminar anuncio:", e);
      showToast("Error", "No se pudo eliminar el anuncio.", "error");
    }
  };

  function actualizarInfoSobreNosotros(iso) {
    var infoEl = document.getElementById("sobreActualizadoInfo");
    if (!infoEl) return;
    if (!iso) {
      infoEl.textContent = "";
      return;
    }
    var fecha = new Date(iso);
    infoEl.textContent = isNaN(fecha.getTime())
      ? ""
      : "Última actualización: " + fecha.toLocaleDateString("es-DO", { day: "numeric", month: "long", year: "numeric" });
  }

  async function cargarSobreNosotrosDesdeSupabase() {
    if (esEditor || !window.supabase) return;

    var tituloInput = document.getElementById("sobreTituloInput");
    var subtituloInput = document.getElementById("sobreSubtituloInput");
    var contenidoInput = document.getElementById("sobreContenidoInput");
    var misionInput = document.getElementById("sobreMisionInput");
    var visionInput = document.getElementById("sobreVisionInput");
    var errorEl = document.getElementById("sobreErrorMsg");
    if (!tituloInput || !contenidoInput) return;

    if (errorEl) errorEl.style.display = "none";

    try {
      var { data, error } = await window.supabase
        .from("sobre_nosotros")
        .select("titulo, subtitulo, contenido, mision, vision, actualizado_en")
        .eq("id", 1)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        tituloInput.value = data.titulo || "Sobre nosotros";
        if (subtituloInput) subtituloInput.value = data.subtitulo || "";
        contenidoInput.value = data.contenido || "";
        if (misionInput) misionInput.value = data.mision || "";
        if (visionInput) visionInput.value = data.vision || "";
        actualizarInfoSobreNosotros(data.actualizado_en);
      } else {
        tituloInput.value = "Sobre nosotros";
        if (subtituloInput) subtituloInput.value = "";
        contenidoInput.value = "";
        if (misionInput) misionInput.value = "";
        if (visionInput) visionInput.value = "";
        actualizarInfoSobreNosotros(null);
      }
    } catch (err) {
      console.error("Error al cargar Sobre nosotros:", err);
      if (errorEl) {
        var faltaTabla = err.code === "PGRST205" || err.code === "42P01";
        errorEl.textContent = faltaTabla
          ? "La tabla sobre_nosotros aún no existe en Supabase. Aplica la migración SQL correspondiente."
          : "No se pudo cargar el contenido de Sobre nosotros.";
        errorEl.style.display = "block";
      }
    }
  }

  async function guardarSobreNosotros() {
    if (esEditor || !window.supabase) return;

    var tituloInput = document.getElementById("sobreTituloInput");
    var subtituloInput = document.getElementById("sobreSubtituloInput");
    var contenidoInput = document.getElementById("sobreContenidoInput");
    var misionInput = document.getElementById("sobreMisionInput");
    var visionInput = document.getElementById("sobreVisionInput");
    var errorEl = document.getElementById("sobreErrorMsg");
    var btn = document.getElementById("btnGuardarSobreNosotros");

    if (!tituloInput || !contenidoInput || !btn) return;

    var titulo = tituloInput.value.trim();
    var subtitulo = subtituloInput ? subtituloInput.value.trim() : "";
    var contenido = contenidoInput.value.trim();
    var mision = misionInput ? misionInput.value.trim() : "";
    var vision = visionInput ? visionInput.value.trim() : "";

    if (errorEl) errorEl.style.display = "none";

    if (!titulo || !contenido) {
      if (errorEl) {
        errorEl.textContent = "El título y la descripción principal son obligatorios.";
        errorEl.style.display = "block";
      }
      return;
    }

    btn.disabled = true;
    btn.textContent = "Guardando...";

    try {
      var { data: sesionActual, error: errorSesion } = await window.supabase.auth.refreshSession();
      if (errorSesion) throw errorSesion;
      if (sesionActual?.session?.user?.app_metadata?.role !== "admin") {
        throw { code: "42501" };
      }

      var { data, error } = await window.supabase
        .from("sobre_nosotros")
        .upsert({
          id: 1,
          titulo: titulo,
          subtitulo: subtitulo,
          contenido: contenido,
          mision: mision,
          vision: vision
        }, { onConflict: "id" })
        .select("actualizado_en")
        .single();

      if (error) throw error;

      actualizarInfoSobreNosotros(data ? data.actualizado_en : new Date().toISOString());
      showToast("Éxito", "Apartado Sobre nosotros actualizado correctamente.", "success");
    } catch (err) {
      console.error("Error al guardar Sobre nosotros:", err);
      var msg = "No se pudo guardar el apartado Sobre nosotros.";
      if (err.code === "42501") {
        msg = "Solo los administradores pueden modificar el apartado Sobre nosotros.";
      } else if (err.code === "PGRST205" || err.code === "42P01") {
        msg = "La tabla sobre_nosotros aún no existe en Supabase. Aplica la migración SQL correspondiente.";
      }
      if (errorEl) {
        errorEl.textContent = msg;
        errorEl.style.display = "block";
      }
      showToast("Error", msg, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar cambios";
    }
  }

  document.addEventListener("DOMContentLoaded", async function () {
    configurarLogin();
    window.addEventListener("preferencias-cookies", renderAnuncios);
    var haySesion = await verificarSesion();

    document.querySelectorAll(".nav-item").forEach(function (item) {
      item.addEventListener("click", function () {
        if (item.dataset.section) setSection(item.dataset.section);
      });
    });

    var menuToggle = document.getElementById("menuToggle");
    if (menuToggle) {
      menuToggle.addEventListener("click", function () {
        var sb = document.getElementById("sidebar");
        if (sb) sb.classList.toggle("open");
      });
    }

    var searchInput = document.getElementById("searchInput");
    if (searchInput) {
      searchInput.addEventListener("input", function (e) {
        var q = e.target.value.toLowerCase().trim();
        if (state.section === "noticias") {
          state.noticiasQuery = q;
          state.noticiasPage = 1;
          renderNoticias();
        } else if (state.section === "comentarios") {
          state.comentariosQuery = q;
          renderComentarios();
        } else if (state.section === "usuarios") {
          filtrarUsuarios(q);
        } else if (state.section === "categorias") {
          document.querySelectorAll("#categoriasGrid .cat-card").forEach(function (card, i) {
            if (!categorias[i]) return;
            var match = categorias[i].nombre.toLowerCase().indexOf(q) !== -1;
            card.style.display = q && !match ? "none" : "";
          });
        }
      });
    }

    var filtroCat = document.getElementById("filtroCategoria");
    if (filtroCat) {
      filtroCat.addEventListener("change", function (e) {
        state.noticiasCategoria = e.target.value;
        state.noticiasPage = 1;
        renderNoticias();
      });
    }

    document.getElementById("ordenUsuarios")?.addEventListener("change", ordenarUsuarios);

    var filtroRolUsuarios = document.getElementById("filtroRolUsuarios");
    if (filtroRolUsuarios) {
      filtroRolUsuarios.addEventListener("change", function () { filtrarUsuarios(); });
    }

    var filtroEst = document.getElementById("filtroEstado");
    if (filtroEst) {
      filtroEst.addEventListener("change", function (e) {
        state.noticiasEstado = e.target.value;
        state.noticiasPage = 1;
        renderNoticias();
      });
    }

    document.querySelectorAll(".tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.comentariosTab = btn.dataset.tab;
        renderComentarios();
      });
    });

    var prevBtn = document.getElementById("noticiasPrev");
    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        if (state.noticiasPage > 1) { state.noticiasPage--; renderNoticias(); }
      });
    }

    var nextBtn = document.getElementById("noticiasNext");
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        state.noticiasPage++;
        renderNoticias();
      });
    }

    var notiBody = document.getElementById("noticiasBody");
    if (notiBody) {
      notiBody.addEventListener("click", function (e) {
        var toggleId = e.target.getAttribute("data-toggle-noticia");
        var deleteId = e.target.getAttribute("data-delete-noticia");
        if (toggleId) toggleEstadoNoticia(Number(toggleId));
        if (deleteId) eliminarNoticia(Number(deleteId));
      });
    }

    var formCat = document.getElementById("formCategoria");
    if (formCat) {
      formCat.addEventListener("submit", function (e) {
        e.preventDefault();
        guardarCategoria();
      });
    }

    var btnConfirmDel = document.getElementById("btnConfirmDelCat");
    if (btnConfirmDel) {
      btnConfirmDel.addEventListener("click", confirmarEliminarCategoria);
    }

    var formAnun = document.getElementById("formAnuncio");
    if (formAnun) {
      formAnun.addEventListener("submit", function (e) {
        e.preventDefault();
        guardarAnuncio();
      });
    }

    var formSobre = document.getElementById("formSobreNosotros");
    if (formSobre && !esEditor) {
      formSobre.addEventListener("submit", function (e) {
        e.preventDefault();
        guardarSobreNosotros();
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !esEditor) {
        cerrarModalCategoria();
        cerrarModalEliminarCat();
        cerrarModalAnuncio();
      }
    });

    var params = new URLSearchParams(window.location.search);
    if (haySesion) {
      cargarCategoriasDesdeSupabase();
      cargarNoticiasDesdeSupabase();
      if (params.get("seccion") !== "comentarios") cargarComentariosDesdeSupabase();
      if (!esEditor) cargarAnunciosDesdeSupabase();
    }

    if (haySesion && (esEditor || params.get("seccion"))) {
      setSection(params.get("seccion"));
    }
    if (params.get("creada") === "1") {
      showToast("¡Excelente!", "La noticia ha sido registrada correctamente.", "success");
    }
  });

})();

  /* ==========================================
   LÓGICA DE VISITAS Y GRÁFICOS (Panel Admin)
   ========================================== */

   function obtenerClienteSupabase() {
  return window.supabaseClient || null;
}

function dibujarVisitas(valores, etiquetas) {
  const X0 = 20, X1 = 580, Y_TOP = 20, Y_BASE = 230;
  const mayor = Math.max(...valores, 1);
  const paso = Math.pow(10, Math.floor(Math.log10(mayor)));
  const max = Math.max(Math.ceil(mayor / paso) * paso, 3);
  const x = i => X0 + (i * (X1 - X0)) / (valores.length - 1);
  const y = v => Y_BASE - (v / max) * (Y_BASE - Y_TOP);
  const fmt = v => (v >= 1000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0) + 'k' : String(v));

  let grid = '';
  for (let i = 0; i <= 3; i++) {
    const v = (max / 3) * (3 - i), yy = y(v);
    grid += '<line x1="' + X0 + '" y1="' + yy + '" x2="' + X1 + '" y2="' + yy + '" stroke="var(--border)" stroke-width="1"/>' +
            '<text x="0" y="' + (yy + 4) + '" font-size="11" fill="var(--text-muted)">' + fmt(Math.round(v)) + '</text>';
  }
  document.getElementById('chartGrid').innerHTML = grid;

  const linea = 'M' + valores.map((v, i) => x(i) + ',' + y(v)).join(' L');
  document.getElementById('chartLine').setAttribute('d', linea);
  document.getElementById('chartArea').setAttribute('d', linea + ' L' + X1 + ',' + Y_BASE + ' L' + X0 + ',' + Y_BASE + ' Z');
  document.getElementById('chartMeses').innerHTML = etiquetas.map((t, i) =>
    '<text x="' + x(i) + '" y="248" font-size="10" text-anchor="middle" fill="var(--text-muted)">' + t + '</text>').join('');
}

async function cargarVisitas() {
  const cli = obtenerClienteSupabase();
  if (!cli) return console.warn('cargarVisitas: no se encontró window.supabaseClient');
  const [r1, r2] = await Promise.all([cli.rpc('visitas_mensuales'), cli.rpc('visitas_hoy_ayer')]);
  if (r1.error || r2.error) return console.error('cargarVisitas:', r1.error || r2.error);

  const hoy = Number(r2.data[0].hoy), ayer = Number(r2.data[0].ayer);
  document.getElementById('statVisitantes').textContent = hoy.toLocaleString('en-US');
  const delta = ayer ? Math.round(((hoy - ayer) / ayer) * 100) : null;
  document.getElementById('statVisitantesDelta').textContent =
    delta === null ? 'Sin datos de ayer' : (delta >= 0 ? '+' : '') + delta + '% vs. ayer';

  dibujarVisitas(
    r1.data.map(m => Number(m.total)),
    r1.data.map(m => new Date(m.mes + 'T00:00').toLocaleDateString('es', { month: 'short' }))
  );
}

async function verificarYcargarVisitas() {
  const cli = obtenerClienteSupabase();
  if (!cli || !cli.auth) return;
  const { data } = await cli.auth.getSession();
  if (data && data.session && data.session.user && data.session.user.app_metadata && data.session.user.app_metadata.role === 'admin') {
    cargarVisitas();
  }
}

verificarYcargarVisitas();
const _cliVisitas = obtenerClienteSupabase();
if (_cliVisitas && _cliVisitas.auth) _cliVisitas.auth.onAuthStateChange((evento, sesion) => {
  if ((evento === 'SIGNED_IN' || evento === 'INITIAL_SESSION') && sesion && sesion.user && sesion.user.app_metadata && sesion.user.app_metadata.role === 'admin') {
    cargarVisitas();
  }
});