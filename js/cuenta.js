document.addEventListener("DOMContentLoaded", async function () {
  const acceso = document.getElementById("btnPanelAdmin");
  const enlaceCuenta = document.getElementById("enlaceCuenta");
  const salidaCuenta = document.getElementById("salidaCuenta");
  const cerrarSesion = document.getElementById("cerrarSesion");
  const auth = window.supabase?.auth;
  if (!auth) return;

  function mostrarCuenta(session) {
    const rol = session?.user?.app_metadata?.role;
    const esEditor = rol === "editor";
    const tienePanel = esEditor || rol === "admin";
    const destino = esEditor ? "Panel-de-editor.html" : "Panel-de-admin.html";
    const etiqueta = esEditor ? "Panel editor" : tienePanel ? "Panel Admin" : "Iniciar sesión";

    acceso.href = enlaceCuenta.href = destino;
    acceso.textContent = enlaceCuenta.textContent = etiqueta;
    acceso.hidden = enlaceCuenta.hidden = Boolean(session) && !tienePanel;
    salidaCuenta.hidden = !session;
  }

  cerrarSesion.addEventListener("click", async function (evento) {
    evento.preventDefault();
    try {
      const { error } = await auth.signOut({ scope: "local" });
      if (error) throw error;
      mostrarCuenta(null);
    } catch (err) {
      console.error("Error al cerrar sesión:", err);
      alert("No se pudo cerrar la sesión. Inténtalo de nuevo.");
    }
  });

  auth.onAuthStateChange((_evento, session) => mostrarCuenta(session));
  try {
    const { data, error } = await auth.getSession();
    if (error) throw error;
    mostrarCuenta(data.session);
  } catch (err) {
    console.error("Error al verificar la sesión:", err);
  }
});
