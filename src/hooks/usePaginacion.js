import { useState } from 'react'

/**
 * Paginación EN EL CLIENTE de una lista ya filtrada y ordenada. Se usa con
 * components/ui/Paginacion:
 *
 *   const paginacion = usePaginacion(visibles, 10)
 *   paginacion.deLaPagina.map(…)
 *   <Paginacion pagina={paginacion.pagina} totalPaginas={paginacion.totalPaginas} onCambiar={paginacion.irA} />
 *
 * Si la lista se achica (un filtro, un borrado), la página se ajusta sola a la última que existe.
 * Al cambiar un filtro conviene llamar a `reiniciar()` para volver a la primera.
 */
export function usePaginacion(lista, porPagina = 10) {
  const [pagina, setPagina] = useState(1)
  const totalPaginas = Math.max(1, Math.ceil(lista.length / porPagina))
  const actual = Math.min(pagina, totalPaginas)

  return {
    pagina: actual,
    totalPaginas,
    deLaPagina: lista.slice((actual - 1) * porPagina, actual * porPagina),
    irA: setPagina,
    reiniciar: () => setPagina(1),
  }
}
