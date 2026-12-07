import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { usePeticion } from '../../hooks/usePeticion'
import { useSincronizar } from '../../hooks/useSincronizar'

import { menuApi } from './api'

const ORDENES = {
  '': () => 0,
  asc: (a, b) => a.precio - b.precio,
  desc: (a, b) => b.precio - a.precio,
}

/**
 * Carta del restaurante para cualquier rol.
 *
 * @param {boolean} editable  el administrador recibe además las escrituras.
 *
 * El hook no sabe nada de permisos: `editable` solo decide si se piden las
 * categorías inhabilitadas. Quién es editable lo decide config/navegacion.jsx.
 */
export function useMenu({ editable = false } = {}) {
  const [categorias, setCategorias] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [orden, setOrden] = useState('')
  const abortoActual = useRef(null)
  const cargaVisible = useRef(false)

  /**
   * Pide la carta al backend. Tres modos:
   * - 'visible':      primera carga o botón "Actualizar". Muestra el spinner.
   * - 'sincronizar':  otro rol o pestaña cambió la carta. Sin spinner ni error en pantalla, y
   *                   no interrumpe una carga visible en curso (si no, el spinner no se apagaba).
   * - 'trasEscribir': después de guardar (activar/desactivar un plato, editarlo…). SIN spinner:
   *                   la lista sigue en pantalla mientras llegan los datos nuevos. Con el spinner
   *                   la lista desaparecía, la página se encogía y el scroll volvía al principio.
   */
  const pedir = useCallback(
    async ({ modo }) => {
      const silencioso = modo !== 'visible'
      if (modo === 'sincronizar' && cargaVisible.current) return

      // Una recarga cancela la anterior: sin esto, dos recargas seguidas pueden
      // resolverse en orden inverso y dejar en pantalla la respuesta vieja.
      abortoActual.current?.abort('recarga')
      const controlador = new AbortController()
      abortoActual.current = controlador

      if (!silencioso) {
        cargaVisible.current = true
        setCargando(true)
        setError(null)
      }
      try {
        const { categorias: datos } = await menuApi.listarCategorias({
          soloDisponibles: !editable,
          senal: controlador.signal,
        })
        setCategorias(datos)
      } catch (err) {
        // Tras escribir sí se avisa: el cambio se guardó, pero la carta en pantalla puede estar vieja
        if (err?.name !== 'AbortError' && modo !== 'sincronizar') setError(err)
      } finally {
        if (abortoActual.current === controlador && !silencioso) {
          cargaVisible.current = false
          setCargando(false)
        }
      }
    },
    [editable]
  )

  const cargar = useCallback(() => pedir({ modo: 'visible' }), [pedir])
  const refrescar = useCallback(() => pedir({ modo: 'sincronizar' }), [pedir])
  const recargarSinSpinner = useCallback(() => pedir({ modo: 'trasEscribir' }), [pedir])

  useEffect(() => {
    cargar()
    return () => abortoActual.current?.abort('desmontaje')
  }, [cargar])

  useSincronizar(refrescar)

  // Fuera del modo editable la ruta pública ya recorta lo inhabilitado; este filtro es un
  // segundo seguro.
  const visibles = useMemo(() => {
    const texto = busqueda.toLowerCase().trim()
    const comparar = ORDENES[orden] ?? ORDENES['']

    const coincideCategoria = (categoria) => categoria.nombre.toLowerCase().includes(texto)
    const coincidePlato = (plato) =>
      `${plato.nombre} ${plato.descripcion ?? ''}`.toLowerCase().includes(texto)

    return categorias
      .filter((c) => editable || c.disponible)
      .map((c) => {
        // Al buscar se recortan también los platos, no solo las categorías: una
        // búsqueda de "pollo" que devuelve la categoría entera con sus nueve
        // platos no ha filtrado nada. Si lo que coincide es el nombre de la
        // categoría, se muestra completa: ahí la intención es verla toda.
        const productos =
          !texto || coincideCategoria(c) ? c.productos : c.productos.filter(coincidePlato)
        return { ...c, productos: [...productos].sort(comparar) }
      })
      .filter((c) => !texto || coincideCategoria(c) || c.productos.length > 0)
  }, [categorias, busqueda, orden, editable])

  // Tras cada escritura se recarga el recurso completo: es más lento que
  // parchear el array local, pero nunca queda inconsistente con la API.
  // Se recarga sin spinner para que la página se quede donde estaba.
  const trasEscribir = useCallback(
    async (promesa) => {
      const datos = await promesa
      await recargarSinSpinner()
      return datos
    },
    [recargarSinSpinner]
  )

  const guardar = usePeticion(
    useCallback(
      (categoria) =>
        trasEscribir(
          categoria.id
            ? menuApi.actualizarCategoria(categoria.id, categoria)
            : menuApi.crearCategoria(categoria)
        ),
      [trasEscribir]
    )
  )

  const eliminar = usePeticion(
    useCallback((id) => trasEscribir(menuApi.eliminarCategoria(id)), [trasEscribir])
  )

  const alternarEstado = usePeticion(
    useCallback(
      (categoria) =>
        trasEscribir(
          menuApi.cambiarEstadoCategoria(
            categoria.id,
            categoria.disponible ? 'Inhabilitado' : 'Disponible'
          )
        ),
      [trasEscribir]
    )
  )

  return {
    categorias: visibles,
    // Las categorías tal como llegaron, sin filtrar ni ordenar. Toda edición
    // parte de aquí: `visibles` recorta los platos al buscar y los reordena por
    // precio, y guardar esa versión borraría los platos que la búsqueda
    // ocultaba y cambiaría el orden de la carta.
    todas: categorias,
    cargando,
    error: error ?? guardar.error ?? eliminar.error ?? alternarEstado.error,
    recargar: cargar,
    // Para quien escribe por su cuenta (p. ej. los combos en Menu.jsx): recarga sin spinner
    recargarSinSpinner,
    busqueda,
    setBusqueda,
    orden,
    setOrden,
    guardar: guardar.ejecutar,
    eliminar: eliminar.ejecutar,
    alternarEstado: alternarEstado.ejecutar,
    escribiendo: guardar.enviando || eliminar.enviando || alternarEstado.enviando,
  }
}
