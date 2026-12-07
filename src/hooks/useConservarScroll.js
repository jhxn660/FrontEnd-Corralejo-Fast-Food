import { useEffect, useRef } from 'react'

/**
 * Conserva la posición del scroll de una pantalla al recargar la página (F5).
 *
 * El navegador intenta devolver el scroll por su cuenta, pero lo hace ANTES de que lleguen los
 * datos del backend: la página aún está vacía (solo el spinner) y termina arriba. Aquí se guarda
 * la posición en sessionStorage mientras se navega y se devuelve UNA vez, cuando `listo` es true
 * (los datos ya están pintados y la página tiene su altura real).
 *
 * sessionStorage y no localStorage: la posición vale para esta pestaña y se olvida al cerrarla.
 *
 * @param {string} clave  identifica la pantalla (p. ej. 'menu-gestion')
 * @param {boolean} listo true cuando el contenido ya está en pantalla
 */
export function useConservarScroll(clave, listo) {
  const restaurado = useRef(false)
  const claveGuardada = `scroll:${clave}`

  // Guardar mientras se mueve (como mucho una vez por fotograma)
  useEffect(() => {
    let pendiente = null
    const guardar = () => {
      if (pendiente) return
      pendiente = requestAnimationFrame(() => {
        pendiente = null
        // Antes de restaurar no se guarda: el 0 de la página vacía borraría la posición buena
        if (restaurado.current) sessionStorage.setItem(claveGuardada, String(Math.round(window.scrollY)))
      })
    }
    window.addEventListener('scroll', guardar, { passive: true })
    return () => {
      window.removeEventListener('scroll', guardar)
      if (pendiente) cancelAnimationFrame(pendiente)
    }
  }, [claveGuardada])

  // Restaurar una sola vez, cuando el contenido ya tiene su altura
  useEffect(() => {
    if (!listo || restaurado.current) return
    restaurado.current = true
    const y = Number(sessionStorage.getItem(claveGuardada))
    if (y > 0) requestAnimationFrame(() => window.scrollTo(0, y))
  }, [listo, claveGuardada])
}
