
(function () {
  "use strict";

  var inputTitulo = document.getElementById("titulo");
  var inputSubtitulo = document.getElementById("subtitulo");
  var selectCategoria = document.getElementById("categoria");
  var slugText = document.getElementById("slug-text");
  var tituloCounter = document.getElementById("titulo-counter");
  var subtituloCounter = document.getElementById("subtitulo-counter");
  var wordCountEl = document.getElementById("word-count");
  var readTimeEl = document.getElementById("read-time");
  var mensajeEstado = document.getElementById("mensaje-estado");

  var tabUpload = document.getElementById("tab-upload");
  var tabUrl = document.getElementById("tab-url");
  var modeUpload = document.getElementById("media-mode-upload");
  var modeUrl = document.getElementById("media-mode-url");
  var dropzone = document.getElementById("dropzone");
  var inputImagenFile = document.getElementById("imagen-file");
  var inputImagenUrl = document.getElementById("imagen-url-input");
  var previewWrapper = document.getElementById("preview-wrapper");
  var previewImgElement = document.getElementById("preview-img-element");
  var previewVideoElement = document.getElementById("preview-video-element");
  var tipoPortadaUrl = document.getElementById("tipo-portada-url");
  var btnQuitarImagen = document.getElementById("btn-quitar-imagen");

  var optPublicado = document.getElementById("opt-publicado");
  var optBorrador = document.getElementById("opt-borrador");
  var estadoActual = "publicado";

  var archivoImagenSeleccionado = null;
  var urlImagenIngresada = "";
  var tipoPortada = "img";
  var urlTemporalPortada = "";
  var subiendoMultimedia = false;

  var params = new URLSearchParams(window.location.search);
  var noticiaId = params.get("id");
  var noticiaOriginal = null;
  var editorId = null;
  var nombreAutor = "";
  var panelNoticias = "Panel-de-admin.html?seccion=noticias";

  var BlockEmbed = Quill.import("blots/block/embed");
  class VideoNoticia extends BlockEmbed {
    static create(valor) {
      var nodo = super.create();
      var url = window.NoticiaMedia.urlSegura(valor, "video");
      if (url) nodo.setAttribute("src", url);
      nodo.controls = true;
      nodo.preload = "metadata";
      nodo.playsInline = true;
      return nodo;
    }

    static value(nodo) {
      return nodo.getAttribute("src") || "";
    }
  }
  VideoNoticia.blotName = "video-noticia";
  VideoNoticia.tagName = "VIDEO";
  Quill.register(VideoNoticia);

  class VideoIncrustado extends BlockEmbed {
    static create(valor) {
      var nodo = super.create();
      var url = window.NoticiaMedia.urlVideoIncrustado(valor);
      if (url) window.NoticiaMedia.configurarVideoIncrustado(nodo, url);
      return nodo;
    }

    static value(nodo) {
      return nodo.getAttribute("data-video-url") || nodo.getAttribute("src") || "";
    }
  }
  VideoIncrustado.blotName = "video-incrustado";
  VideoIncrustado.tagName = "IFRAME";
  VideoIncrustado.className = "ql-video-incrustado";
  Quill.register(VideoIncrustado);

  var editor = new Quill("#editor-contenido", {
    theme: "snow",
    placeholder: "Escribe aquí la crónica, detalles del partido, declaraciones o análisis deportivo...",
    modules: {
      toolbar: [
        [{ header: [2, 3, false] }],
        ["bold", "italic", "underline", "strike"],
        ["blockquote"],
        [{ list: "ordered" }, { list: "bullet" }],
        ["link", "clean"]
      ]
    }
  });

  var ultimaSeleccion = null;
  editor.on("selection-change", function (rango) {
    if (rango) ultimaSeleccion = rango.index;
  });

  function posicionDeInsercion() {
    return Math.min(editor.getSelection()?.index ?? ultimaSeleccion ?? editor.getLength() - 1, editor.getLength() - 1);
  }

  var Delta = Quill.import("delta");
  editor.clipboard.addMatcher("VIDEO", function (nodo) {
    var url = window.NoticiaMedia.urlSegura(nodo.getAttribute("src"), "video");
    var incrustado = window.NoticiaMedia.urlVideoIncrustado(url);
    if (incrustado) return new Delta().insert({ "video-incrustado": incrustado });
    return url ? new Delta().insert({ "video-noticia": url }) : new Delta();
  });

  editor.clipboard.addMatcher("IFRAME", function (nodo) {
    var url = window.NoticiaMedia.urlVideoIncrustado(nodo.getAttribute("data-video-url") || nodo.getAttribute("src"));
    return url ? new Delta().insert({ "video-incrustado": url }) : new Delta();
  });

  var videosInsertados = document.getElementById("videos-insertados");

  function prepararParrafoDebajo(indice, origen) {
    var siguiente = indice + 1;
    if (typeof editor.getContents(siguiente, 1).ops[0]?.insert !== "string") {
      editor.insertText(siguiente, "\n", origen);
    }
    return Math.min(siguiente, editor.getLength() - 1);
  }

  function insertarVideoEnTexto(posicion, formato, url, origen) {
    var selector = "video, iframe.ql-video-incrustado";
    var existentes = new Set(editor.root.querySelectorAll(selector));
    editor.insertEmbed(posicion, formato, url, origen);
    var nuevo = Array.from(editor.root.querySelectorAll(selector)).find(function (nodo) {
      return !existentes.has(nodo);
    });
    var blot = nuevo && Quill.find(nuevo);
    return blot ? prepararParrafoDebajo(editor.getIndex(blot), origen) : posicionDeInsercion();
  }

  function actualizarListaVideos() {
    var posicion = 0;
    var numero = 0;
    videosInsertados.replaceChildren();
    editor.getContents().ops.forEach(function (op) {
      var valor = op.insert;
      var esVideo = valor?.["video-noticia"] || valor?.["video-incrustado"];
      if (esVideo) {
        numero++;
        var inicio = posicion;
        var fila = document.createElement("li");
        var quitar = document.createElement("button");
        quitar.type = "button";
        quitar.className = "btn btn-ghost btn-sm";
        quitar.textContent = "Quitar video " + numero;
        quitar.addEventListener("click", function () {
          if (subiendoMultimedia) return;
          editor.deleteText(inicio, 1, "user");
          editor.setSelection(Math.min(inicio, editor.getLength() - 1));
        });
        var escribir = document.createElement("button");
        escribir.type = "button";
        escribir.className = "btn btn-ghost btn-sm";
        escribir.textContent = "Escribir debajo del video " + numero;
        escribir.addEventListener("click", function () {
          if (subiendoMultimedia) return;
          editor.setSelection(prepararParrafoDebajo(inicio, "user"));
        });
        fila.appendChild(escribir);
        if (valor["video-incrustado"]) {
          var ver = document.createElement("a");
          ver.className = "btn btn-ghost btn-sm";
          ver.href = window.NoticiaMedia.enlaceParaVerVideo(esVideo);
          ver.target = "_blank";
          ver.rel = "noopener noreferrer";
          ver.textContent = "Abrir video " + numero;
          fila.appendChild(ver);
        }
        fila.appendChild(quitar);
        videosInsertados.appendChild(fila);
      }
      posicion += typeof valor === "string" ? valor.length : 1;
    });
  }

  editor.root.addEventListener("error", function (evento) {
    if (evento.target.tagName !== "VIDEO") return;
    document.getElementById("estado-video-redaccion").textContent =
      "No se pudo reproducir un video. Prueba con un archivo MP4, WebM u Ogg o con un enlace de YouTube o Vimeo.";
  }, true);

  editor.on("text-change", function () {
    var text = editor.getText().trim();
    var words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    var minutes = Math.max(1, Math.ceil(words / 200));

    if (wordCountEl) wordCountEl.textContent = words + (words === 1 ? " palabra" : " palabras");
    if (readTimeEl) readTimeEl.textContent = minutes + " min de lectura estimada";
    if (!Array.from(editor.root.querySelectorAll("video")).some(function (video) { return video.error; })) {
      document.getElementById("estado-video-redaccion").textContent = "";
    }
    actualizarListaVideos();
  });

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

  function generarSlug(texto) {
    if (!texto) return "";
    var base = texto
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");

    var rand = Math.floor(1000 + Math.random() * 9000);
    return (base.slice(0, 70) || "noticia") + "-" + rand;
  }

  function actualizarSlug() {
    if (noticiaId && noticiaOriginal && noticiaOriginal.slug) {
      return;
    }
    var titulo = inputTitulo.value.trim();
    if (!titulo) {
      slugText.textContent = "...";
      return;
    }
    var slugGenerado = generarSlug(titulo);
    slugText.textContent = slugGenerado;
  }

  inputTitulo.addEventListener("input", function () {
    var len = inputTitulo.value.length;
    tituloCounter.textContent = len + " / 120";
    actualizarSlug();
  });

  inputSubtitulo.addEventListener("input", function () {
    var len = inputSubtitulo.value.length;
    subtituloCounter.textContent = len + " / 220";
  });

  function setEstado(nuevoEstado) {
    estadoActual = nuevoEstado;
    if (nuevoEstado === "publicado") {
      optPublicado.classList.add("active");
      optBorrador.classList.remove("active");
    } else {
      optBorrador.classList.add("active");
      optPublicado.classList.remove("active");
    }
  }

  optPublicado.addEventListener("click", function () { setEstado("publicado"); });
  optBorrador.addEventListener("click", function () { setEstado("borrador"); });

  async function cargarCategorias(selectIdToSelect) {
    if (!window.supabase) {
      console.warn("Cliente Supabase no disponible");
      return;
    }

    try {
      var { data, error } = await window.supabase
        .from("categorias")
        .select("id, nombre")
        .order("nombre", { ascending: true });

      if (error) throw error;

      selectCategoria.innerHTML = '<option value="" disabled selected>Selecciona una categoría deportiva</option>';

      if (!data || data.length === 0) {
        selectCategoria.innerHTML = '<option value="" disabled selected>No hay categorías disponibles</option>';
        return;
      }

      data.forEach(function (cat) {
        var opt = document.createElement("option");
        opt.value = cat.id;
        opt.textContent = cat.nombre;
        if (selectIdToSelect && Number(selectIdToSelect) === Number(cat.id)) {
          opt.selected = true;
        }
        selectCategoria.appendChild(opt);
      });
    } catch (err) {
      console.error("Error al cargar categorías:", err);
      selectCategoria.innerHTML = '<option value="" disabled selected>Error al cargar categorías</option>';
      showToast("Categorías", "No se pudieron cargar las categorías. Inténtalo de nuevo.", "error");
    }
  }

  var modalCatRapida = document.getElementById("modalNuevaCatRapida");
  var btnNuevaCatRapida = document.getElementById("btn-nueva-cat-rapida");
  var btnCerrarCatRapida = document.getElementById("btn-cerrar-cat-rapida");
  var btnCancelarCatRapida = document.getElementById("btn-cancelar-cat-rapida");
  var formCatRapida = document.getElementById("formCatRapida");
  var inputNuevaCat = document.getElementById("nuevaCatRapidaInput");
  var errorCatRapida = document.getElementById("catRapidaError");
  var btnGuardarCatRapida = document.getElementById("btn-guardar-cat-rapida");

  function abrirModalCatRapida() {
    inputNuevaCat.value = "";
    errorCatRapida.style.display = "none";
    modalCatRapida.classList.add("open");
    setTimeout(function () { inputNuevaCat.focus(); }, 100);
  }

  function cerrarModalCatRapida() {
    modalCatRapida.classList.remove("open");
  }

  if (btnNuevaCatRapida) btnNuevaCatRapida.addEventListener("click", abrirModalCatRapida);
  if (btnCerrarCatRapida) btnCerrarCatRapida.addEventListener("click", cerrarModalCatRapida);
  if (btnCancelarCatRapida) btnCancelarCatRapida.addEventListener("click", cerrarModalCatRapida);

  if (formCatRapida) {
    formCatRapida.addEventListener("submit", async function (e) {
      e.preventDefault();
      var nombre = inputNuevaCat.value.trim();
      if (!nombre) return;

      btnGuardarCatRapida.disabled = true;
      btnGuardarCatRapida.textContent = "Creando...";

      try {
        var { data, error } = await window.supabase
          .from("categorias")
          .insert([{ nombre: nombre }])
          .select();

        if (error) throw error;

        var nuevaCatId = data && data[0] ? data[0].id : null;
        showToast("Categoría Creada", 'Se agregó "' + nombre + '".', "success");
        cerrarModalCatRapida();
        await cargarCategorias(nuevaCatId);
      } catch (err) {
        console.error("Error al crear categoría rápida:", err);
        var msg = "No se pudo crear la categoría. Inténtalo de nuevo.";
        if (err.code === "42501") {
          msg = "Tu cuenta necesita permisos de administrador para crear categorías.";
        } else if (err.code === "23505") {
          msg = "Ya existe una categoría con ese nombre.";
        }
        errorCatRapida.textContent = msg;
        errorCatRapida.style.display = "block";
      } finally {
        btnGuardarCatRapida.disabled = false;
        btnGuardarCatRapida.textContent = "Crear y Seleccionar";
      }
    });
  }

  tabUpload.addEventListener("click", function () {
    tabUpload.classList.add("active");
    tabUrl.classList.remove("active");
    modeUpload.style.display = "block";
    modeUrl.style.display = "none";
  });

  tabUrl.addEventListener("click", function () {
    tabUrl.classList.add("active");
    tabUpload.classList.remove("active");
    modeUpload.style.display = "none";
    modeUrl.style.display = "block";
  });

  dropzone.addEventListener("click", function () {
    inputImagenFile.click();
  });

  dropzone.addEventListener("dragover", function (e) {
    e.preventDefault();
    dropzone.style.borderColor = "var(--accent)";
    dropzone.style.background = "var(--accent-soft)";
  });

  dropzone.addEventListener("dragleave", function () {
    dropzone.style.borderColor = "";
    dropzone.style.background = "";
  });

  dropzone.addEventListener("drop", function (e) {
    e.preventDefault();
    dropzone.style.borderColor = "";
    dropzone.style.background = "";
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      procesarArchivoImagen(e.dataTransfer.files[0]);
    }
  });

  inputImagenFile.addEventListener("change", function () {
    if (inputImagenFile.files && inputImagenFile.files[0]) {
      procesarArchivoImagen(inputImagenFile.files[0]);
    }
  });

  inputImagenUrl.addEventListener("input", actualizarPortadaPorUrl);
  tipoPortadaUrl.addEventListener("change", actualizarPortadaPorUrl);

  var bytesPorMB = 1000000;
  var limiteMultimedia = 50 * bytesPorMB;
  var formatoTamano = new Intl.NumberFormat("es-DO", { maximumFractionDigits: 2 });

  function tamanoEnMB(bytes) {
    if (bytes < 10000) return formatoTamano.format(bytes / 1000) + " KB";
    return formatoTamano.format(bytes / bytesPorMB) + " MB";
  }

  async function cargarLimiteMultimedia() {
    try {
      var { data, error } = await window.supabase.storage.getBucket("imagenes");
      if (error) throw error;
      var limiteArchivos = Number(data?.file_size_limit);
      if (Number.isFinite(limiteArchivos) && limiteArchivos > 0) {
        limiteMultimedia = Math.min(limiteMultimedia, limiteArchivos);
      }
      document.querySelectorAll("[data-limite-multimedia]").forEach(function (aviso) {
        aviso.textContent = "Máximo de subida del editor: " + tamanoEnMB(limiteMultimedia) + " por archivo.";
      });
    } catch (error) {
      console.warn("No se pudo consultar el límite del almacenamiento:", error);
    }
  }

  function mensajeArchivoGrande(archivo) {
    return archivo.name + " pesa " + tamanoEnMB(archivo.size) +
      ". El editor admite hasta " + tamanoEnMB(limiteMultimedia) + " por archivo. Reduce su tamaño o usa un enlace directo.";
  }

  function errorDeTamano(error) {
    return [error.status, error.statusCode].some(function (valor) { return String(valor) === "413"; }) ||
      ["EntityTooLarge", "PayloadTooLarge"].includes(error.code || error.error) ||
      /exceed.*maxim.*siz|payload too large/i.test(error.message || "");
  }

  function errorDeConexion(error) {
    return /failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(error?.message || "");
  }

  var formatosArchivo = new Map([
    ["image/jpeg", "jpg"], ["image/png", "png"], ["image/gif", "gif"],
    ["image/webp", "webp"], ["image/avif", "avif"],
    ["video/mp4", "mp4"], ["video/webm", "webm"], ["video/ogg", "ogv"]
  ]);

  function mostrarPortada(url) {
    previewWrapper.style.display = url ? "block" : "none";
    previewImgElement.hidden = !url || tipoPortada !== "img";
    previewVideoElement.hidden = !url || tipoPortada !== "video";
    previewVideoElement.pause();
    [previewImgElement, previewVideoElement].forEach(function (elemento) {
      if (elemento.hidden) elemento.removeAttribute("src");
      else elemento.src = url;
    });
  }

  function actualizarPortadaPorUrl() {
    tipoPortada = tipoPortadaUrl.value;
    archivoImagenSeleccionado = null;
    liberarPortadaTemporal();
    urlImagenIngresada = window.NoticiaMedia.urlSegura(inputImagenUrl.value.trim(), tipoPortada);
    mostrarPortada(urlImagenIngresada);
  }

  function liberarPortadaTemporal() {
    if (urlTemporalPortada) URL.revokeObjectURL(urlTemporalPortada);
    urlTemporalPortada = "";
  }

  function procesarArchivoImagen(file) {
    if (!formatosArchivo.has(file.type)) {
      showToast("Archivo no válido", "Selecciona una foto o un video en uno de los formatos indicados.", "error");
      return;
    }
    if (file.size > limiteMultimedia) {
      inputImagenFile.value = "";
      showToast("Archivo demasiado grande", mensajeArchivoGrande(file), "error");
      return;
    }
    archivoImagenSeleccionado = file;
    tipoPortada = file.type.startsWith("video/") ? "video" : "img";
    urlImagenIngresada = "";
    inputImagenUrl.value = "";
    liberarPortadaTemporal();
    urlTemporalPortada = URL.createObjectURL(file);
    mostrarPortada(urlTemporalPortada);
  }

  btnQuitarImagen.addEventListener("click", function () {
    archivoImagenSeleccionado = null;
    urlImagenIngresada = "";
    inputImagenFile.value = "";
    inputImagenUrl.value = "";
    liberarPortadaTemporal();
    mostrarPortada("");
  });

  async function subirMultimedia(archivo) {
    var extension = formatosArchivo.get(archivo.type);
    if (!extension) throw new Error("Formato no compatible: " + archivo.name);
    if (archivo.size > limiteMultimedia) {
      throw Object.assign(new Error(mensajeArchivoGrande(archivo)), { code: "LIMITE_MULTIMEDIA" });
    }
    var nombre = Date.now() + "-" + Math.random().toString(36).slice(2, 10) + "." + extension;
    var ruta = editorId ? editorId + "/" + nombre : nombre;
    var bucket = window.supabase.storage.from("imagenes");
    var opciones = { cacheControl: "3600", upsert: false };
    var error;
    for (var intento = 0; intento < 2; intento++) {
      try {
        ({ error } = await bucket.upload(ruta, archivo, opciones));
      } catch (fallo) {
        error = fallo;
      }

      if (!error) break;
      if (intento === 1 && (String(error.statusCode ?? error.status) === "409" || error.code === "Duplicate")) {
        // El primer intento pudo guardar el archivo antes de perder la respuesta.
        error = null;
        break;
      }
      if (!errorDeConexion(error)) break;
    }

    if (error && errorDeConexion(error)) {
      console.warn("Error de conexión al subir el archivo:", error);
      throw Object.assign(new Error("Se interrumpió la conexión al subir " + archivo.name +
        ". Vuelve a intentarlo o usa un enlace directo al archivo."), { code: "CONEXION_MULTIMEDIA" });
    }
    if (error && errorDeTamano(error)) {
      throw Object.assign(new Error(archivo.name + " pesa " + tamanoEnMB(archivo.size) +
        " y supera el tamaño que admite el servicio. Reduce su tamaño o usa un enlace directo."), { code: "LIMITE_MULTIMEDIA" });
    }
    if (error) throw error;
    return bucket.getPublicUrl(ruta).data.publicUrl;
  }

  var archivosCuerpo = document.getElementById("archivos-cuerpo");
  var estadoMultimedia = document.getElementById("estado-multimedia");
  var posicionMultimedia = 0;
  var tipoMultimedia = "img";

  function elegirArchivos(tipo) {
    if (subiendoMultimedia) return;
    posicionMultimedia = posicionDeInsercion();
    tipoMultimedia = tipo;
    var prefijo = tipo === "video" ? "video/" : "image/";
    archivosCuerpo.accept = Array.from(formatosArchivo.keys()).filter(function (formato) {
      return formato.startsWith(prefijo);
    }).join(",");
    archivosCuerpo.click();
  }

  document.getElementById("insertar-fotos").addEventListener("click", function () { elegirArchivos("img"); });
  document.getElementById("insertar-videos").addEventListener("click", function () { elegirArchivos("video"); });
  function insertarMultimediaPorEnlace(tipo) {
    if (subiendoMultimedia) return;
    var posicion = posicionDeInsercion();
    var instrucciones = tipo === "video"
      ? "Pega un enlace de YouTube, Vimeo o a un archivo MP4, WebM u Ogg."
      : "Pega un enlace directo a una imagen o un GIF.";
    var entrada = window.prompt(instrucciones);
    if (entrada === null) return;
    var url = window.NoticiaMedia.urlSegura(entrada.trim(), tipo);
    if (!url) {
      showToast("Enlace no válido", instrucciones, "error");
      return;
    }
    var incrustado = tipo === "video" ? window.NoticiaMedia.urlVideoIncrustado(url) : "";
    var formato = tipo === "img" ? "image" : incrustado ? "video-incrustado" : "video-noticia";
    if (tipo === "img") {
      editor.insertEmbed(posicion, formato, url, "user");
    } else {
      editor.setSelection(insertarVideoEnTexto(posicion, formato, incrustado || url, "user"));
    }
  }

  document.getElementById("insertar-imagen-url").addEventListener("click", function () { insertarMultimediaPorEnlace("img"); });
  document.getElementById("insertar-video-url").addEventListener("click", function () { insertarMultimediaPorEnlace("video"); });

  archivosCuerpo.addEventListener("change", async function () {
    var archivos = Array.from(archivosCuerpo.files);
    archivosCuerpo.value = "";
    if (!archivos.length || subiendoMultimedia) return;
    var prefijo = tipoMultimedia === "video" ? "video/" : "image/";
    if (archivos.some(function (archivo) {
      return !archivo.type.startsWith(prefijo) || !formatosArchivo.has(archivo.type);
    })) {
      showToast("Archivo no válido", "Selecciona archivos del tipo indicado.", "error");
      return;
    }
    var archivoGrande = archivos.find(function (archivo) { return archivo.size > limiteMultimedia; });
    if (archivoGrande) {
      showToast("Archivo demasiado grande", mensajeArchivoGrande(archivoGrande), "error");
      return;
    }
    subiendoMultimedia = true;
    editor.disable();
    estadoMultimedia.textContent = "Subiendo archivos…";
    try {
      for (var archivo of archivos) {
        var url = await subirMultimedia(archivo);
        if (tipoMultimedia === "video") {
          posicionMultimedia = insertarVideoEnTexto(posicionMultimedia, "video-noticia", url, "api");
        } else {
          var longitudAntes = editor.getLength();
          editor.insertEmbed(posicionMultimedia, "image", url);
          posicionMultimedia += editor.getLength() - longitudAntes;
        }
      }
      estadoMultimedia.textContent = "Archivos insertados.";
    } catch (error) {
      estadoMultimedia.textContent = "";
      console.error("Error al subir archivos al cuerpo de la noticia:", error);
      showToast("No se pudo subir un archivo", ["LIMITE_MULTIMEDIA", "CONEXION_MULTIMEDIA"].includes(error.code)
        ? error.message : "Revisa el formato y el tamaño del archivo e inténtalo de nuevo.", "error");
    } finally {
      subiendoMultimedia = false;
      editor.enable();
      if (tipoMultimedia === "video") editor.setSelection(posicionMultimedia);
    }
  });

  var modalPreview = document.getElementById("modalPreview");
  var btnVistaPrevia = document.getElementById("btn-vista-previa");
  var btnCerrarPreview = document.getElementById("btn-cerrar-preview");
  var btnCerrarPreview2 = document.getElementById("btn-cerrar-preview-2");
  var btnPublicarDesdePreview = document.getElementById("btn-publicar-desde-preview");

  function abrirVistaPrevia() {
    var titulo = inputTitulo.value.trim() || "Título de la noticia";
    var subtitulo = inputSubtitulo.value.trim() || "Bajada de la noticia";
    var catTexto = selectCategoria.options[selectCategoria.selectedIndex] ? selectCategoria.options[selectCategoria.selectedIndex].text : "DEPORTE";
    var contenido = editor.root.innerHTML;

    document.getElementById("pv-titulo").textContent = titulo;
    document.getElementById("pv-subtitulo").textContent = subtitulo;
    document.getElementById("pv-categoria").textContent = catTexto;

    var hoy = new Date();
    var opciones = { day: "numeric", month: "long", year: "numeric" };
    document.getElementById("pv-fecha").textContent = hoy.toLocaleDateString("es-DO", opciones);

    var imgPv = document.getElementById("pv-imagen");
    var videoPv = document.getElementById("pv-video");
    [ [imgPv, previewImgElement], [videoPv, previewVideoElement] ].forEach(function (par) {
      par[0].hidden = par[1].hidden;
      if (par[0].hidden) par[0].removeAttribute("src");
      else par[0].src = par[1].src;
    });

    document.getElementById("pv-contenido").innerHTML =
      editor.getText().trim().length === 0 && !editor.root.querySelector("img, video, iframe.ql-video-incrustado")
        ? "<p><i>(Aún no has redactado el cuerpo de la noticia)</i></p>"
        : window.NoticiaMedia.prepararContenido(contenido);

    modalPreview.classList.add("open");
  }

  function cerrarVistaPrevia() {
    modalPreview.querySelectorAll("video").forEach(function (video) { video.pause(); });
    document.getElementById("pv-contenido").replaceChildren();
    modalPreview.classList.remove("open");
  }

  if (btnVistaPrevia) btnVistaPrevia.addEventListener("click", abrirVistaPrevia);
  if (btnCerrarPreview) btnCerrarPreview.addEventListener("click", cerrarVistaPrevia);
  if (btnCerrarPreview2) btnCerrarPreview2.addEventListener("click", cerrarVistaPrevia);
  if (btnPublicarDesdePreview) {
    btnPublicarDesdePreview.addEventListener("click", function () {
      cerrarVistaPrevia();
      guardarNoticia("publicado");
    });
  }

  async function guardarNoticia(estado) {
    if (subiendoMultimedia) {
      showToast("Subiendo archivos", "Espera a que se inserten los archivos antes de guardar.", "info");
      return;
    }
    if (inputImagenUrl.value.trim() && !urlImagenIngresada) {
      showToast("Portada no válida", "Pega un enlace válido para la portada.", "error");
      return;
    }
    if (!noticiaId && (nombreAutor.length < 2 || nombreAutor.length > 40)) {
      showToast("Completa tu perfil", "Guarda tu nombre público desde Mi perfil para firmar la noticia.", "error");
      return;
    }
    var titulo = inputTitulo.value.trim();
    var subtitulo = inputSubtitulo.value.trim();
    var categoriaId = selectCategoria.value;
    var contenidoHtml = editor.root.innerHTML.trim();
    var contenidoVacio = editor.getText().trim().length === 0 && !editor.root.querySelector("img, video, iframe.ql-video-incrustado");
    var checkDestacada = document.getElementById("es-destacada");
    var esDestacada = editorId
      ? Boolean(noticiaOriginal?.es_destacada)
      : Boolean(checkDestacada?.checked);

    if (!titulo) {
      showToast("Campo requerido", "Por favor ingresa un título para la noticia.", "error");
      inputTitulo.focus();
      return;
    }

    if (!subtitulo) {
      showToast("Campo requerido", "Por favor ingresa un subtítulo o bajada.", "error");
      inputSubtitulo.focus();
      return;
    }

    if (!categoriaId) {
      showToast("Campo requerido", "Por favor selecciona una categoría deportiva.", "error");
      selectCategoria.focus();
      return;
    }

    if (contenidoVacio) {
      showToast("Campo requerido", "El cuerpo de la noticia no puede estar vacío.", "error");
      editor.focus();
      return;
    }

    var btnPub = document.getElementById("btn-publicar");
    var btnPubMobile = document.getElementById("btn-publicar-mobile");
    var btnPubSide = document.getElementById("btn-sidebar-publicar");
    var btnBorr = document.getElementById("btn-borrador");
    var btnBorrSide = document.getElementById("btn-sidebar-borrador");

    [btnPub, btnPubMobile, btnPubSide, btnBorr, btnBorrSide].forEach(function (b) {
      if (b) b.disabled = true;
    });

    if (mensajeEstado) {
      mensajeEstado.textContent = "Guardando…";
      mensajeEstado.style.color = "var(--text)";
    }

    try {
      var yaDestacada = noticiaOriginal && noticiaOriginal.es_destacada && noticiaOriginal.estado === "publicado";
      if (esDestacada && estado === "publicado" && !yaDestacada) {
        var consultaDestacadas = window.supabase.from("noticias").select("id")
          .eq("es_destacada", true).eq("estado", "publicado");
        if (noticiaId) consultaDestacadas = consultaDestacadas.neq("id", noticiaId);
        var resultadoDestacadas = await consultaDestacadas.limit(5);
        if (resultadoDestacadas.error) throw resultadoDestacadas.error;
        if ((resultadoDestacadas.data || []).length >= 5) {
          throw Object.assign(new Error("Límite de noticias destacadas"), { code: "LIMITE_DESTACADAS" });
        }
      }
      var tipoPortadaGuardada = tipoPortada;
      var portadaUrl = urlImagenIngresada;
      if (archivoImagenSeleccionado) {
        portadaUrl = await subirMultimedia(archivoImagenSeleccionado);
        urlImagenIngresada = portadaUrl;
        archivoImagenSeleccionado = null;
      }

      var slug = slugText.textContent !== "..." ? slugText.textContent : generarSlug(titulo);

      var payload = {
        titulo: titulo,
        subtitulo: subtitulo,
        categoria_id: parseInt(categoriaId, 10),
        contenido: contenidoHtml,
        imagen_url: tipoPortadaGuardada === "img" ? portadaUrl : "",
        portada_video_url: tipoPortadaGuardada === "video" ? portadaUrl || null : null,
        slug: slug,
        estado: estado,
        publicado_en: estado === "publicado" ? new Date().toISOString() : null,
        es_destacada: esDestacada
      };

      if (noticiaId) {
        if (estado === "publicado" && noticiaOriginal && noticiaOriginal.publicado_en) {
          payload.publicado_en = noticiaOriginal.publicado_en;
        }

        var { data, error } = await window.supabase
          .from("noticias")
          .update(payload)
          .eq("id", noticiaId)
          .select("id")
          .single();

        if (error) throw error;

        var mensajeExito = "Cambios guardados correctamente.";
        showToast("Éxito", mensajeExito, "success");

        if (mensajeEstado) {
          mensajeEstado.textContent = mensajeExito + " Redirigiendo...";
          mensajeEstado.style.color = "var(--success)";
        }

        setTimeout(function () {
          window.location.href = panelNoticias;
        }, 1200);

      } else {
        var { data, error } = await window.supabase
          .from("noticias")
          .insert([payload])
          .select();

        if (error) throw error;

        var mensajeExito = estado === "publicado"
          ? "¡Noticia publicada con éxito!"
          : "Borrador guardado correctamente.";

        showToast("Éxito", mensajeExito, "success");

        if (mensajeEstado) {
          mensajeEstado.textContent = mensajeExito + " Redirigiendo...";
          mensajeEstado.style.color = "var(--success)";
        }

        setTimeout(function () {
          window.location.href = panelNoticias + "&creada=1";
        }, 1200);
      }

    } catch (err) {
      console.error("Error al guardar noticia:", err);
      var msg = "No se pudo guardar la noticia. Inténtalo de nuevo.";

      if (["LIMITE_MULTIMEDIA", "CONEXION_MULTIMEDIA"].includes(err.code)) {
        msg = err.message;
      } else if (errorDeConexion(err)) {
        msg = "Se interrumpió la conexión al guardar. Vuelve a intentarlo.";
      } else if (err.code === "42501") {
        msg = "Tu cuenta no tiene permiso para guardar esta noticia.";
      } else if (err.code === "LIMITE_DESTACADAS") {
        msg = "Ya hay cinco noticias destacadas. Quita una para destacar esta noticia.";
      } else if (err.code === "23514" && !noticiaId) {
        msg = "Revisa que tu nombre público esté guardado en Mi perfil.";
      } else if (err.code === "23505") {
        msg = "Ya existe una noticia con un título similar. Intenta cambiarlo.";
      }

      showToast("Error al guardar", msg, "error");

      if (mensajeEstado) {
        mensajeEstado.textContent = "Error: " + msg;
        mensajeEstado.style.color = "var(--danger)";
      }

      [btnPub, btnPubMobile, btnPubSide, btnBorr, btnBorrSide].forEach(function (b) {
        if (b) b.disabled = false;
      });


    }
    


  }

  document.getElementById("btn-publicar").addEventListener("click", function () { guardarNoticia("publicado"); });
  document.getElementById("btn-sidebar-publicar").addEventListener("click", function () { guardarNoticia("publicado"); });
  var btnPubMob = document.getElementById("btn-publicar-mobile");
  if (btnPubMob) btnPubMob.addEventListener("click", function () { guardarNoticia("publicado"); });

  document.getElementById("btn-borrador").addEventListener("click", function () { guardarNoticia("borrador"); });
  document.getElementById("btn-sidebar-borrador").addEventListener("click", function () { guardarNoticia("borrador"); });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      cerrarVistaPrevia();
      cerrarModalCatRapida();
    }
  });

  async function verificarAccesoAdmin() {
    if (!window.supabase) {
      window.location.replace("latinos-en-pelota.html");
      return false;
    }
    try {
      var { data, error } = await window.supabase.auth.getSession();
      var session = data ? data.session : null;
      var rol = session?.user?.app_metadata?.role;

      if (error || !["admin", "editor"].includes(rol)) {
        window.location.replace("latinos-en-pelota.html");
        return false;
      }

      var appEl = document.getElementById("crearNoticiaApp");
      if (appEl) appEl.style.display = "";

      var user = session.user;
      nombreAutor = user.user_metadata?.nombre?.trim() || user.user_metadata?.full_name?.trim() || "";
      if (!noticiaId && (nombreAutor.length < 2 || nombreAutor.length > 40)) {
        document.getElementById("aviso-nombre-autor").hidden = false;
      }
      if (rol === "editor") {
        editorId = user.id;
        panelNoticias = "Panel-de-editor.html?seccion=noticias";
        document.querySelectorAll('a[href^="Panel-de-admin.html"]').forEach(function (enlace) {
          if (enlace.href.includes("seccion=categorias")) {
            enlace.style.display = "none";
          } else {
            enlace.href = panelNoticias;
          }
        });
        document.getElementById("panel-destacada").style.display = "none";
        document.getElementById("btn-nueva-cat-rapida").style.display = "none";
      }
      var email = user.email || "";
      var userName = nombreAutor || (email ? (email.split("@")[0].charAt(0).toUpperCase() + email.split("@")[0].slice(1)) : "Administrador");

      var nameEl = document.getElementById("cn-userNameDisplay");
      var emailEl = document.getElementById("cn-userEmailDisplay");
      var avatarEl = document.getElementById("cn-userAvatar");

      if (nameEl) nameEl.textContent = userName;
      if (emailEl) emailEl.textContent = email;
      if (avatarEl) avatarEl.textContent = email ? email.slice(0, 2).toUpperCase() : "AD";

      return true;
    } catch (e) {
      console.warn("No se pudo validar sesión:", e);
      window.location.replace("latinos-en-pelota.html");
      return false;
    }
  }

  document.getElementById("btn-cancelar").addEventListener("click", function () {
    window.location.href = panelNoticias;
  });

  var cnBtnLogout = document.getElementById("cn-btnLogout");
  if (cnBtnLogout) {
    cnBtnLogout.addEventListener("click", async function () {
      if (confirm("¿Deseas cerrar tu sesión de administrador?")) {
        await window.supabase.auth.signOut();
        window.location.href = "Panel-de-admin.html";
      }
    });
  }

  async function cargarNoticiaParaEdicion(id) {
    var idNum = parseInt(id, 10);
    if (isNaN(idNum) || idNum <= 0 || String(idNum) !== String(id).trim()) {
      showToast("Error", "El ID de la noticia no es válido.", "error");
      setTimeout(function () {
        window.location.href = panelNoticias;
      }, 1500);
      return;
    }

    try {
      var { data, error } = await window.supabase
        .from("noticias")
        .select("*")
        .eq("id", idNum)
        .maybeSingle();

      if (error) throw error;

      if (!data || (editorId && data.autor_id !== editorId)) {
        showToast("No disponible", "La noticia no está disponible para edición.", "error");
        setTimeout(function () {
          window.location.href = panelNoticias;
        }, 1500);
        return;
      }

      noticiaOriginal = data;
      var checkDestacadaEdicion = document.getElementById("es-destacada");
      if (checkDestacadaEdicion) checkDestacadaEdicion.checked = Boolean(data.es_destacada);

      document.title = "Editar Noticia — Latinos en Pelota";

      var pageTitle = document.getElementById("page-title");
      if (pageTitle) pageTitle.textContent = "Editar Noticia";

      var pageSubtitle = document.getElementById("page-subtitle");
      if (pageSubtitle) pageSubtitle.textContent = "Modifica los datos y contenido de la noticia.";

      var breadcrumbActual = document.getElementById("breadcrumb-actual");
      if (breadcrumbActual) breadcrumbActual.textContent = "Editar Noticia";

      var mobileTitle = document.getElementById("mobile-title");
      if (mobileTitle) mobileTitle.textContent = "Editar Noticia";

      var btnPubLabel = document.getElementById("btn-publicar-label");
      if (btnPubLabel) btnPubLabel.textContent = "Guardar cambios";

      var btnSidePub = document.getElementById("btn-sidebar-publicar");
      if (btnSidePub) btnSidePub.textContent = "Guardar cambios";

      var btnMobPub = document.getElementById("btn-publicar-mobile");
      if (btnMobPub) btnMobPub.textContent = "Guardar cambios";

      inputTitulo.value = data.titulo || "";
      tituloCounter.textContent = inputTitulo.value.length + " / 120";
      slugText.textContent = data.slug || "...";

      inputSubtitulo.value = data.subtitulo || "";
      subtituloCounter.textContent = inputSubtitulo.value.length + " / 220";

      setEstado(data.estado === "borrador" ? "borrador" : "publicado");

      await cargarCategorias(data.categoria_id);

      if (data.portada_video_url || data.imagen_url) {
        tipoPortada = data.portada_video_url ? "video" : "img";
        tipoPortadaUrl.value = tipoPortada;
        urlImagenIngresada = window.NoticiaMedia.urlSegura(data.portada_video_url || data.imagen_url, tipoPortada);
        inputImagenUrl.value = urlImagenIngresada;
        mostrarPortada(urlImagenIngresada);
      }

      if (data.contenido) {
        editor.clipboard.dangerouslyPasteHTML(window.NoticiaMedia.prepararContenido(data.contenido, true));
        var text = editor.getText().trim();
        var words = text ? text.split(/\s+/).filter(Boolean).length : 0;
        var minutes = Math.max(1, Math.ceil(words / 200));
        if (wordCountEl) wordCountEl.textContent = words + (words === 1 ? " palabra" : " palabras");
        if (readTimeEl) readTimeEl.textContent = minutes + " min de lectura estimada";
      }

    } catch (err) {
      console.error("Error al cargar noticia para edición:", err);
      showToast("Error", "No se pudo cargar la noticia. Inténtalo de nuevo.", "error");
      setTimeout(function () {
        window.location.href = panelNoticias;
      }, 1500);
    }
  }

  async function init() {
    var esAdmin = await verificarAccesoAdmin();
    if (!esAdmin) return;
    cargarLimiteMultimedia();

    if (noticiaId) {
      cargarNoticiaParaEdicion(noticiaId);
    } else {
      cargarCategorias();
    }
  }

  init();

})();