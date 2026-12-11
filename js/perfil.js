(function () {
  "use strict";

  const formPerfil = document.getElementById("formPerfil");
  const nombre = document.getElementById("nombrePerfil");
  const guardarPerfil = document.getElementById("guardarPerfil");
  const estadoPerfil = document.getElementById("estadoPerfil");
  const volver = document.getElementById("volverPerfil");

  const formContrasena = document.getElementById("formContrasena");
  const contrasenaActual = document.getElementById("contrasenaActual");
  const nuevaContrasena = document.getElementById("nuevaContrasenaPerfil");
  const confirmarContrasena = document.getElementById("confirmarContrasenaPerfil");
  const guardarContrasena = document.getElementById("guardarContrasena");
  const estadoContrasena = document.getElementById("estadoContrasena");
  const avisoCuentaExterna = document.getElementById("avisoCuentaExterna");
  const enlaceCuentaExterna = document.getElementById("enlaceCuentaExterna");
  const cambioContrasenaAyuda = document.getElementById("cambio-contrasena-ayuda");
  const mostrarContrasenas = document.getElementById("mostrarContrasenas");

  const auth = window.supabase?.auth;
  let usuarioActual = null;

  function pintarEstado(elemento, mensaje, tipo) {
    if (!elemento) return;
    elemento.textContent = mensaje || "";
    if (tipo) elemento.dataset.state = tipo;
    else elemento.removeAttribute("data-state");
  }

  function camposContrasena(habilitados) {
    [contrasenaActual, nuevaContrasena, confirmarContrasena].forEach(function (campo) {
      if (campo) campo.disabled = !habilitados;
    });
    if (guardarContrasena) guardarContrasena.disabled = !habilitados;
  }

  function aplicarVisibilidadContrasenas(mostrar) {
    [contrasenaActual, nuevaContrasena, confirmarContrasena].forEach(function (campo) {
      if (campo) campo.type = mostrar ? "text" : "password";
    });
  }

  function identidadesDe(user) {
    return Array.isArray(user?.identities) ? user.identities : [];
  }

  function tieneContrasenaLocal(user) {
    const identidades = identidadesDe(user);
    if (identidades.length) {
      return identidades.some(function (identidad) {
        return identidad.provider === "email";
      });
    }

    const proveedor = user?.app_metadata?.provider;
    const proveedores = user?.app_metadata?.providers;
    return proveedor === "email" || (Array.isArray(proveedores) && proveedores.includes("email"));
  }

  function describirProveedor(user) {
    const identidades = identidadesDe(user);
    const externa = identidades.find(function (identidad) {
      return identidad.provider && identidad.provider !== "email";
    });
    const proveedor = externa?.provider || user?.app_metadata?.provider || "";
    return proveedor === "google" ? "Google" : (proveedor || "el proveedor externo");
  }

  function mostrarSoloAviso(mensaje, enlace) {
    if (formContrasena) formContrasena.hidden = true;
    if (cambioContrasenaAyuda) cambioContrasenaAyuda.hidden = true;
    if (avisoCuentaExterna) {
      avisoCuentaExterna.hidden = false;
      avisoCuentaExterna.textContent = mensaje;
    }
    if (enlaceCuentaExterna) {
      const mostrarEnlace = Boolean(enlace);
      enlaceCuentaExterna.hidden = !mostrarEnlace;
      enlaceCuentaExterna.style.display = mostrarEnlace ? "inline-flex" : "none";
      if (mostrarEnlace) enlaceCuentaExterna.href = enlace;
    }
    camposContrasena(false);
    pintarEstado(estadoContrasena, "");
  }

  function mostrarFormularioContrasena() {
    if (formContrasena) formContrasena.hidden = false;
    if (cambioContrasenaAyuda) cambioContrasenaAyuda.hidden = false;
    if (avisoCuentaExterna) avisoCuentaExterna.hidden = true;
    if (enlaceCuentaExterna) {
      enlaceCuentaExterna.hidden = true;
      enlaceCuentaExterna.style.display = "none";
    }
    camposContrasena(true);
    pintarEstado(estadoContrasena, "");
  }

  function configurarCuenta(user) {
    usuarioActual = user;

    if (!user) {
      mostrarSoloAviso("Inicia sesión para cambiar tu contraseña.");
      return;
    }

    if (!user.email) {
      mostrarSoloAviso("Esta cuenta no tiene un correo asociado para cambiar la contraseña.");
      return;
    }

    if (!tieneContrasenaLocal(user)) {
      const proveedor = describirProveedor(user);
      mostrarSoloAviso(
        "Tu cuenta inicia sesión con " + proveedor + ". La contraseña se gestiona desde ese proveedor.",
        proveedor === "Google" ? "https://myaccount.google.com/security" : null
      );
      return;
    }

    mostrarFormularioContrasena();
  }

  function esErrorDeRed(error) {
    return /failed to fetch|networkerror|network request failed|load failed|fetch failed/i
      .test(error?.message || "");
  }

  function mensajeErrorContrasena(error) {
    const codigo = error?.code || "";

    if (codigo === "invalid_credentials") return "La contraseña actual no es correcta.";
    if (codigo === "same_password") return "La nueva contraseña debe ser diferente de la actual.";
    if (codigo === "weak_password") return "La nueva contraseña no cumple los requisitos mínimos.";
    if (codigo === "reauthentication_needed") return "Por protección, vuelve a iniciar sesión y prueba de nuevo.";
    if (codigo === "email_not_confirmed") return "Confirma tu correo antes de cambiar la contraseña.";
    if (codigo === "mfa_required" || codigo === "insufficient_aal") {
      return "Tu cuenta requiere verificación en dos pasos. Vuelve a iniciar sesión para cambiar la contraseña.";
    }
    if (codigo === "over_request_rate_limit" || codigo === "too_many_requests") {
      return "Demasiados intentos. Espera unos minutos y vuelve a intentarlo.";
    }
    if (codigo === "sin_sesion") return "Tu sesión expiró. Vuelve a iniciar sesión.";
    if (esErrorDeRed(error)) return "No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.";

    return "No se pudo cambiar la contraseña. Inténtalo de nuevo.";
  }

  if (formPerfil) {
    formPerfil.addEventListener("submit", async function (event) {
      event.preventDefault();

      if (!auth) {
        pintarEstado(estadoPerfil, "El servicio de inicio de sesión no está disponible.", "error");
        return;
      }

      const nombrePublico = nombre.value.trim();
      if (nombrePublico.length < 2 || nombrePublico.length > 40) {
        pintarEstado(estadoPerfil, "Escribe un nombre de 2 a 40 caracteres.", "error");
        nombre.focus();
        return;
      }

      guardarPerfil.disabled = nombre.disabled = true;
      pintarEstado(estadoPerfil, "Guardando…");

      try {
        const { error } = await auth.updateUser({ data: { nombre: nombrePublico } });
        if (error) throw error;
        nombre.value = nombrePublico;
        pintarEstado(estadoPerfil, "Nombre guardado.", "success");
      } catch (error) {
        console.error("Error al guardar el perfil:", error);
        pintarEstado(
          estadoPerfil,
          esErrorDeRed(error)
            ? "No se pudo conectar. Revisa tu conexión e inténtalo de nuevo."
            : "No se pudo guardar el nombre. Inténtalo de nuevo.",
          "error"
        );
      } finally {
        guardarPerfil.disabled = nombre.disabled = false;
      }
    });
  }

  if (formContrasena) {
    formContrasena.addEventListener("submit", async function (event) {
      event.preventDefault();

      if (!auth) {
        pintarEstado(estadoContrasena, "El servicio de inicio de sesión no está disponible.", "error");
        return;
      }

      if (!usuarioActual) {
        pintarEstado(estadoContrasena, "Tu sesión expiró. Vuelve a iniciar sesión.", "error");
        return;
      }

      const actual = contrasenaActual.value;
      const nueva = nuevaContrasena.value;
      const confirmar = confirmarContrasena.value;

      if (!actual || !nueva || !confirmar) {
        pintarEstado(estadoContrasena, "Completa los tres campos de contraseña.", "error");
        return;
      }

      if (nueva.length < 6) {
        pintarEstado(estadoContrasena, "La nueva contraseña debe tener al menos 6 caracteres.", "error");
        nuevaContrasena.focus();
        return;
      }

      if (nueva !== confirmar) {
        pintarEstado(estadoContrasena, "Las contraseñas nuevas no coinciden.", "error");
        confirmarContrasena.focus();
        return;
      }

      if (nueva === actual) {
        pintarEstado(estadoContrasena, "La nueva contraseña debe ser diferente de la actual.", "error");
        nuevaContrasena.focus();
        return;
      }

      camposContrasena(false);
      pintarEstado(estadoContrasena, "Verificando contraseña actual…");

      try {
        const { data, error } = await auth.getSession();
        if (error) throw error;

        const user = data.session?.user;
        if (!user?.email) {
          throw Object.assign(new Error("Sesión no válida"), { code: "sin_sesion" });
        }

        const { data: sesionVerificada, error: errorActual } = await auth.signInWithPassword({
          email: user.email,
          password: actual
        });
        if (errorActual) throw errorActual;

        if (sesionVerificada?.user) usuarioActual = sesionVerificada.user;

        pintarEstado(estadoContrasena, "Guardando nueva contraseña…");

        const { error: errorCambio } = await auth.updateUser({ password: nueva });
        if (errorCambio) throw errorCambio;

        formContrasena.reset();
        if (mostrarContrasenas) mostrarContrasenas.checked = false;
        aplicarVisibilidadContrasenas(false);
        pintarEstado(estadoContrasena, "Contraseña actualizada correctamente.", "success");

        try {
          const { error: errorOtrasSesiones } = await auth.signOut({ scope: "others" });
          if (errorOtrasSesiones) {
            console.warn("No se pudieron cerrar las demás sesiones:", errorOtrasSesiones);
          }
        } catch (errorOtrasSesiones) {
          console.warn("No se pudieron cerrar las demás sesiones:", errorOtrasSesiones);
        }
      } catch (error) {
        console.error("Error al cambiar la contraseña:", error);
        pintarEstado(estadoContrasena, mensajeErrorContrasena(error), "error");
      } finally {
        camposContrasena(true);
      }
    });
  }

  if (mostrarContrasenas) {
    mostrarContrasenas.addEventListener("change", function () {
      aplicarVisibilidadContrasenas(mostrarContrasenas.checked);
    });
  }

  async function cargarPerfil() {
    try {
      if (!auth) throw new Error("Servicio de inicio de sesión no disponible");

      const { data, error } = await auth.getSession();
      if (error) throw error;

      const user = data.session?.user;
      if (!user) {
        volver.href = "Panel-de-admin.html";
        volver.textContent = "Iniciar sesión";
        pintarEstado(estadoPerfil, "Inicia sesión para cambiar tu nombre o tu contraseña.");
        nombre.disabled = true;
        guardarPerfil.disabled = true;
        configurarCuenta(null);
        return;
      }

      nombre.value = user.user_metadata?.nombre?.trim() || user.user_metadata?.full_name?.trim() || "";
      nombre.disabled = false;
      guardarPerfil.disabled = false;
      pintarEstado(estadoPerfil, "");
      configurarCuenta(user);

      const paneles = { admin: "Panel-de-admin.html", editor: "Panel-de-editor.html" };
      const panel = paneles[user.app_metadata?.role];
      if (panel) {
        volver.href = panel;
        volver.textContent = "Volver a mi panel";
      }
    } catch (error) {
      console.error("Error al cargar el perfil:", error);
      pintarEstado(
        estadoPerfil,
        "No se pudo cargar tu perfil. Recarga la página para volver a intentarlo.",
        "error"
      );
      nombre.disabled = true;
      guardarPerfil.disabled = true;
      mostrarSoloAviso("No se pudo cargar el formulario para cambiar la contraseña. Recarga la página para volver a intentarlo.");
    }
  }

  cargarPerfil();
})();
