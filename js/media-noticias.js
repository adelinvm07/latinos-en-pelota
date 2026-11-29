window.NoticiaMedia = (function () {
  "use strict";

  function urlSegura(valor, tipo) {
    if (!valor) return "";
    if (tipo === "img" && /^data:image\/(?:png|jpeg|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(valor)) return valor;
    try {
      var url = new URL(valor, document.baseURI);
      var protocolos = tipo === "enlace" ? ["http:", "https:", "mailto:", "tel:"] : ["http:", "https:"];
      return protocolos.includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }

  function urlVideoIncrustado(valor) {
    var segura = urlSegura(valor, "video");
    if (!segura) return "";
    var url = new URL(segura);
    var host = url.hostname.toLowerCase();
    var partes = url.pathname.split("/").filter(Boolean);
    var id;

    if (host === "youtu.be") {
      id = partes[0];
    } else if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)) {
      id = partes[0] === "watch" ? url.searchParams.get("v")
        : ["embed", "shorts", "live"].includes(partes[0]) ? partes[1] : "";
    } else if (host === "www.youtube-nocookie.com" && partes[0] === "embed") {
      id = partes[1];
    }
    if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) {
      return "https://www.youtube-nocookie.com/embed/" + id;
    }

    id = host === "player.vimeo.com" && partes[0] === "video" ? partes[1]
      : ["vimeo.com", "www.vimeo.com"].includes(host) ? partes[0] : "";
    return id && /^\d+$/.test(id) ? "https://player.vimeo.com/video/" + id : "";
  }

  function enlaceParaVerVideo(url) {
    var incrustado = urlVideoIncrustado(url);
    if (!incrustado) return "";
    var id = incrustado.split("/").pop();
    return incrustado.startsWith("https://www.youtube-nocookie.com/")
      ? "https://www.youtube.com/watch?v=" + id : "https://vimeo.com/" + id;
  }

  function configurarVideoIncrustado(nodo, url) {
    nodo.setAttribute("data-video-url", url);
    if (window.location.protocol === "file:" && url.startsWith("https://www.youtube-nocookie.com/")) {
      var id = url.split("/").pop();
      var miniatura = "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg";
      nodo.srcdoc = '<!doctype html><html lang="es"><head><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
        'html,body{height:100%;margin:0;background:#111827}' +
        'a{position:relative;display:grid;height:100%;place-items:center;color:white;text-decoration:none}' +
        'img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
        'span{position:relative;padding:.35em .65em;border-radius:.25em;background:#b91c1c;font:700 clamp(14px,5vw,24px) system-ui}' +
        '</style></head><body><a target="_blank" rel="noopener noreferrer" href="' +
        enlaceParaVerVideo(url) + '"><img src="' + miniatura + '" alt=""><span>▶ Ver en YouTube</span></a></body></html>';
    } else {
      nodo.src = url;
    }
    nodo.title = "Reproductor de video";
    nodo.loading = "lazy";
    nodo.referrerPolicy = "strict-origin-when-cross-origin";
    nodo.allow = "encrypted-media; picture-in-picture; fullscreen";
    nodo.allowFullscreen = true;
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function prepararContenido(contenido) {
    var texto = contenido || "";
    if (!/<\/?[a-z][\s\S]*>/i.test(texto)) {
      return texto.split(/\n{2,}/).map(function (p) {
        return "<p>" + escapeHtml(p).replace(/\n/g, "<br>") + "</p>";
      }).join("");
    }

    // Reconstruir el formato editorial sin trasladar atributos activos al portal.
    var etiquetas = new Set([
      "p", "br", "div", "span", "h1", "h2", "h3", "h4", "h5", "h6",
      "b", "strong", "i", "em", "u", "s", "del", "blockquote", "ol", "ul", "li",
      "a", "hr", "figure", "figcaption", "img", "video", "iframe", "pre", "code"
    ]);
    var omitir = new Set(["script", "style", "object", "embed", "template"]);
    var entrada = document.createElement("template");
    var salida = document.createElement("div");
    entrada.innerHTML = texto;

    function agregarVideoIncrustado(destino, url) {
      var reproductor = document.createElement("iframe");
      configurarVideoIncrustado(reproductor, url);
      destino.appendChild(reproductor);
    }

    function copiar(nodo, destino) {
      if (nodo.nodeType === Node.TEXT_NODE) {
        destino.appendChild(document.createTextNode(nodo.textContent));
        return;
      }
      if (nodo.nodeType !== Node.ELEMENT_NODE ||
          nodo.namespaceURI !== "http://www.w3.org/1999/xhtml" ||
          omitir.has(nodo.localName)) return;

      var tag = nodo.localName;
      if (tag === "video") {
        var enlaceIncrustado = urlVideoIncrustado(nodo.getAttribute("src"));
        if (enlaceIncrustado) {
          agregarVideoIncrustado(destino, enlaceIncrustado);
          return;
        }
      }
      var elemento = etiquetas.has(tag) ? document.createElement(tag) : destino;
      if (tag === "iframe") {
        var incrustado = urlVideoIncrustado(nodo.getAttribute("data-video-url") || nodo.getAttribute("src"));
        if (incrustado) agregarVideoIncrustado(destino, incrustado);
        return;
      }
      if (tag === "a" || tag === "img" || tag === "video") {
        var atributo = tag === "a" ? "href" : "src";
        var url = urlSegura(nodo.getAttribute(atributo), tag === "a" ? "enlace" : tag);
        if (url) elemento.setAttribute(atributo, url);
        if (tag === "img") elemento.alt = nodo.getAttribute("alt") || "";
        if (tag === "video") {
          if (!url) return;
          elemento.controls = true;
          elemento.preload = "metadata";
          elemento.playsInline = true;
        }
      }
      var tipoLista = nodo.getAttribute("data-list");
      if (tag === "li" && ["ordered", "bullet"].includes(tipoLista)) {
        elemento.setAttribute("data-list", tipoLista);
      }
      nodo.childNodes.forEach(function (hijo) { copiar(hijo, elemento); });
      if (elemento !== destino) destino.appendChild(elemento);
    }

    entrada.content.childNodes.forEach(function (nodo) { copiar(nodo, salida); });
    return salida.innerHTML;
  }

  return { urlSegura, prepararContenido, urlVideoIncrustado, configurarVideoIncrustado, enlaceParaVerVideo };
})();
