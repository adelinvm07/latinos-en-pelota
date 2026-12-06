(function () {
  "use strict";

  var CONTENIDO_POR_DEFECTO = {
    titulo: "Sobre nosotros",
    subtitulo: "",
    contenido:
      "\n\n" +
      "",
    mision: "",
    vision: "",
    actualizado_en: null
  };

  function renderizarParrafos(contenedor, texto) {
    contenedor.textContent = "";
    var bloques = String(texto || "")
      .trim()
      .split(/\r?\n\s*\r?\n/)
      .filter(Boolean);

    bloques.forEach(function (bloque) {
      var p = document.createElement("p");
      var lineas = bloque.split(/\r?\n/);
      lineas.forEach(function (linea, idx) {
        if (idx > 0) p.appendChild(document.createElement("br"));
        p.appendChild(document.createTextNode(linea));
      });
      contenedor.appendChild(p);
    });
  }

  function renderizarSobreNosotros(datos) {
    var registro = datos || CONTENIDO_POR_DEFECTO;
    var tituloEl = document.getElementById("sobreTitulo");
    var subtituloEl = document.getElementById("sobreSubtitulo");
    var cuerpoEl = document.getElementById("sobreCuerpo");
    var bloquesEl = document.getElementById("sobreBloques");
    var misionWrap = document.getElementById("sobreMisionWrap");
    var misionEl = document.getElementById("sobreMision");
    var visionWrap = document.getElementById("sobreVisionWrap");
    var visionEl = document.getElementById("sobreVision");
    var actualizadoEl = document.getElementById("sobreActualizado");

    var titulo = (registro.titulo || CONTENIDO_POR_DEFECTO.titulo).trim();
    var subtitulo = (registro.subtitulo || "").trim();
    var contenido = (registro.contenido || CONTENIDO_POR_DEFECTO.contenido).trim();
    var mision = (registro.mision || "").trim();
    var vision = (registro.vision || "").trim();

    if (tituloEl) tituloEl.textContent = titulo;
    document.title = titulo + " | Latinos en Pelota";

    if (subtituloEl) {
      subtituloEl.textContent = subtitulo;
      subtituloEl.hidden = !subtitulo;
    }

    if (cuerpoEl) {
      renderizarParrafos(cuerpoEl, contenido);
    }

    if (misionWrap && misionEl) {
      misionWrap.hidden = !mision;
      if (mision) renderizarParrafos(misionEl, mision);
    }

    if (visionWrap && visionEl) {
      visionWrap.hidden = !vision;
      if (vision) renderizarParrafos(visionEl, vision);
    }

    if (bloquesEl) {
      bloquesEl.hidden = !mision && !vision;
    }

    if (actualizadoEl) {
      if (registro.actualizado_en) {
        var fecha = new Date(registro.actualizado_en);
        if (!isNaN(fecha.getTime())) {
          actualizadoEl.textContent =
            "Última actualización: " +
            fecha.toLocaleDateString("es-DO", { day: "numeric", month: "long", year: "numeric" });
          actualizadoEl.hidden = false;
          return;
        }
      }
      actualizadoEl.hidden = true;
    }
  }

  async function actualizarBotonAdmin() {
    var btnVolver = document.querySelector(".priv-inicio");
    if (!btnVolver) return;

    btnVolver.textContent = "Volver al inicio";
    btnVolver.href = "/";
    var desdePanel = new URLSearchParams(window.location.search).get("origen") === "panel";
    if (!desdePanel || !window.supabase || !window.supabase.auth) return;

    function aplicarRol(session) {
      var esAdmin = Boolean(
        session &&
        session.user &&
        session.user.app_metadata &&
        session.user.app_metadata.role === "admin"
      );

      if (esAdmin) {
        btnVolver.textContent = "Volver al panel de admin";
        btnVolver.href = "Panel-de-admin.html?seccion=sobre-nosotros";
      } else {
        btnVolver.textContent = "Volver al inicio";
        btnVolver.href = "/";
      }
    }

    try {
      var { data, error } = await window.supabase.auth.getSession();
      if (error) throw error;
      aplicarRol(data ? data.session : null);

      if (window.supabase.auth.onAuthStateChange) {
        window.supabase.auth.onAuthStateChange(function (_event, sesionActual) {
          aplicarRol(sesionActual);
        });
      }
    } catch (e) {
      aplicarRol(null);
      console.warn("No se pudo verificar la sesión en Sobre nosotros:", e);
    }
  }

  async function cargarSobreNosotros() {
    if (!window.supabase) {
      renderizarSobreNosotros(CONTENIDO_POR_DEFECTO);
      return;
    }

    try {
      var { data, error } = await window.supabase
        .from("sobre_nosotros")
        .select("titulo, subtitulo, contenido, mision, vision, actualizado_en")
        .eq("id", 1)
        .maybeSingle();

      if (error) throw error;
      renderizarSobreNosotros(data || CONTENIDO_POR_DEFECTO);
    } catch (err) {
      console.warn("No se pudo cargar Sobre nosotros desde Supabase:", err);
      renderizarSobreNosotros(CONTENIDO_POR_DEFECTO);
    }
  }

  function iniciar() {
    actualizarBotonAdmin();
    cargarSobreNosotros();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
