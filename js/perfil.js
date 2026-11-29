(function () {
  "use strict";

  const form = document.getElementById("formPerfil");
  const nombre = document.getElementById("nombrePerfil");
  const guardar = document.getElementById("guardarPerfil");
  const estado = document.getElementById("estadoPerfil");
  const volver = document.getElementById("volverPerfil");
  const auth = window.supabase?.auth;

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const nombrePublico = nombre.value.trim();
    if (nombrePublico.length < 2 || nombrePublico.length > 40) {
      estado.textContent = "Escribe un nombre de 2 a 40 caracteres.";
      return;
    }

    guardar.disabled = nombre.disabled = true;
    estado.textContent = "Guardando…";
    try {
      const { error } = await auth.updateUser({ data: { nombre: nombrePublico } });
      if (error) throw error;
      nombre.value = nombrePublico;
      estado.textContent = "Nombre guardado.";
    } catch (error) {
      console.error("Error al guardar el perfil:", error);
      estado.textContent = "No se pudo guardar el nombre. Inténtalo de nuevo.";
    } finally {
      guardar.disabled = nombre.disabled = false;
    }
  });

  async function cargarPerfil() {
    try {
      if (!auth) throw new Error("Servicio de sesión no disponible");
      const { data, error } = await auth.getSession();
      if (error) throw error;
      const user = data.session?.user;
      if (!user) {
        volver.href = "Panel-de-admin.html";
        volver.textContent = "Iniciar sesión";
        estado.textContent = "Inicia sesión para cambiar tu nombre.";
        return;
      }

      nombre.value = user.user_metadata?.nombre?.trim() || user.user_metadata?.full_name?.trim() || "";
      estado.textContent = "";
      guardar.disabled = nombre.disabled = false;

      const paneles = { admin: "Panel-de-admin.html", editor: "Panel-de-editor.html" };
      const panel = paneles[user.app_metadata?.role];
      if (panel) {
        volver.href = panel;
        volver.textContent = "Volver a mi panel";
      }
    } catch (error) {
      console.error("Error al cargar el perfil:", error);
      estado.textContent = "No se pudo cargar tu perfil. Recarga la página para volver a intentarlo.";
    }
  }

  cargarPerfil();
})();
