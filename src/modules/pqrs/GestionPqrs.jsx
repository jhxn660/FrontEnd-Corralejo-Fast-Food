import { useCallback, useMemo, useState } from 'react'

import { useAvisos } from '../../context/AvisosContext'
import { useConfirmacion } from '../../hooks/useConfirmacion'
import { usePeticion } from '../../hooks/usePeticion'
import { useRecurso } from '../../hooks/useRecurso'
import { fechaCorta } from '../../utils/format'
import ConfirmarEliminacion from '../../components/ui/ConfirmarEliminacion'
import EncabezadoPagina from '../../components/ui/EncabezadoPagina'
import { Cargando, MensajeError, Vacio } from '../../components/ui/Estado'

import { pqrsApi } from './api'
import DetallePqrs from './DetallePqrs'
import { COLOR_ESTADO, ESTADOS, ICONO_ESTADO, NOMBRES_TIPO, colorDe, iconoDe } from './esquema'
import ResponderPqrs from './ResponderPqrs'

const porFecha = (a, b) => new Date(b.fecha) - new Date(a.fecha)

// Igual que el backend (DELETE /api/pqrs/:id): solo se elimina una PQRS resuelta.
const ESTADO_ELIMINABLE = 'Resuelto'

/**
 * «Gestión de PQRS»: la MISMA pantalla para el empleado y la administración (contadores,
 * búsqueda, filtros por estado y tipo, tarjetas y detalle).
 * - `moderar` (administración): además responde y elimina. El backend solo se lo permite a
 *   ADMIN_ROLES; el empleado consulta.
 * Las PQRS son privadas: la respuesta le llega al cliente en «Mis solicitudes»; nunca se publican.
 */
export default function GestionPqrs({ moderar = false }) {
  const cargar = useCallback(async () => (await pqrsApi.listar()).sort(porFecha), [])
  const { datos: solicitudes, cargando, error, recargar } = useRecurso(cargar, [])
  const avisos = useAvisos()

  const [filtroEstado, setFiltroEstado] = useState('Todas')
  const [filtroTipo, setFiltroTipo] = useState('Todos')
  const [busqueda, setBusqueda] = useState('')
  // El id y no el registro: si otro rol lo cambia, el detalle abierto se
  // actualiza con la siguiente sincronización.
  const [detalleId, setDetalleId] = useState(null)
  const [respondiendo, setRespondiendo] = useState(null)
  const detalle = solicitudes.find((registro) => registro.id === detalleId) ?? null

  const visibles = useMemo(() => {
    const texto = busqueda.toLowerCase().trim()
    return solicitudes.filter((registro) => {
      const coincideEstado = filtroEstado === 'Todas' || registro.estado === filtroEstado
      const coincideTipo = filtroTipo === 'Todos' || registro.tipo === filtroTipo
      const coincideTexto =
        !texto ||
        `${registro.nombre ?? ''} ${registro.asunto ?? ''} ${registro.texto ?? ''}`.toLowerCase().includes(texto)
      return coincideEstado && coincideTipo && coincideTexto
    })
  }, [solicitudes, filtroEstado, filtroTipo, busqueda])

  const contadores = useMemo(
    () => [
      { etiqueta: 'Recibidas', valor: solicitudes.length, icono: 'fa-inbox', color: 'secondary' },
      {
        etiqueta: 'Sin responder',
        valor: solicitudes.filter((registro) => !registro.respuesta).length,
        icono: 'fa-envelope',
        color: 'dark',
      },
      ...ESTADOS.map((estado) => ({
        etiqueta: estado,
        valor: solicitudes.filter((registro) => registro.estado === estado).length,
        icono: ICONO_ESTADO[estado],
        color: COLOR_ESTADO[estado],
      })),
    ],
    [solicitudes]
  )

  const respuesta = usePeticion(
    useCallback(
      // Lista blanca: el administrador solo escribe la respuesta y el estado.
      // Aunque `cambios` trajera asunto, texto o tipo, no llegan a la API: lo
      // que envió el cliente no se modifica desde este panel.
      async (registro, { respuesta: textoRespuesta, estado }) => {
        await pqrsApi.responder(registro.id, { respuesta: textoRespuesta, estado })
        await recargar()
      },
      [recargar]
    )
  )

  const eliminacion = useConfirmacion((registro) => pqrsApi.eliminar(registro.id), { alTerminar: recargar })

  const responder = async (cambios) => {
    const { ok, error: fallo } = await respuesta.ejecutar(respondiendo, cambios)
    if (!ok) {
      avisos.fallo('No se pudo enviar la respuesta', fallo)
      return
    }
    avisos.exito('Respuesta enviada', `El cliente ya puede leerla en "${respondiendo.asunto}".`)
    setRespondiendo(null)
  }

  const eliminar = async () => {
    if (await eliminacion.confirmar()) avisos.error('Solicitud eliminada', 'Se borró del buzón.')
  }

  return (
    <>
      <EncabezadoPagina
        titulo="Gestión de PQRS"
        descripcion={
          moderar
            ? 'Consulta, responde o elimina las peticiones, quejas, reclamos y sugerencias de los clientes.'
            : 'Consulta las peticiones, quejas, reclamos y sugerencias que enviaron los clientes.'
        }
      >
        <button className="btn btn-outline-secondary" onClick={recargar} disabled={cargando}>
          <i className="fa-solid fa-rotate me-2" />
          Actualizar
        </button>
      </EncabezadoPagina>

      <MensajeError texto={error} onReintentar={recargar} />

      <div className="row g-3 mb-3">
        {contadores.map(({ etiqueta, valor, icono, color }) => (
          <div className="col-6 col-md-4 col-xl-2" key={etiqueta}>
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body py-3 d-flex align-items-center gap-3">
                <div className="icon-tile icon-tile-sm d-flex align-items-center justify-content-center flex-shrink-0">
                  <i className={`fa-solid ${icono}`} />
                </div>
                <div className="min-width-0">
                  <p className="text-secondary small text-uppercase fw-semibold mb-0 text-truncate">{etiqueta}</p>
                  <p className={`h5 fw-bold mb-0 text-${color}`}>{valor}</p>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="card border-0 shadow-sm mb-3">
        <div className="card-body row g-3 align-items-end">
          <div className="col-12 col-lg-6">
            <label className="form-label" htmlFor="buscar-pqrs">
              Buscar
            </label>
            <div className="input-group">
              <span className="input-group-text bg-white">
                <i className="fa-solid fa-magnifying-glass text-secondary" />
              </span>
              <input
                id="buscar-pqrs"
                className="form-control"
                placeholder="Solicitante, asunto o contenido…"
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
              />
            </div>
          </div>
          <div className="col-6 col-lg-3">
            <label className="form-label" htmlFor="filtro-estado-pqrs">
              Estado
            </label>
            <select
              id="filtro-estado-pqrs"
              className="form-select"
              value={filtroEstado}
              onChange={(evento) => setFiltroEstado(evento.target.value)}
            >
              <option>Todas</option>
              {ESTADOS.map((estado) => (
                <option key={estado}>{estado}</option>
              ))}
            </select>
          </div>
          <div className="col-6 col-lg-3">
            <label className="form-label" htmlFor="filtro-tipo-pqrs">
              Tipo
            </label>
            <select
              id="filtro-tipo-pqrs"
              className="form-select"
              value={filtroTipo}
              onChange={(evento) => setFiltroTipo(evento.target.value)}
            >
              <option>Todos</option>
              {NOMBRES_TIPO.map((tipo) => (
                <option key={tipo}>{tipo}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {cargando && solicitudes.length === 0 && <Cargando texto="Cargando solicitudes…" />}

      {!cargando && visibles.length === 0 && (
        <div className="card border-0 shadow-sm">
          <Vacio texto="No hay solicitudes con esos filtros." icono="fa-clipboard-list" />
        </div>
      )}

      <div className="row g-3">
        {visibles.map((registro) => (
          <div className="col-12 col-xl-6" key={registro.id}>
            <article
              className="card h-100 border-0 shadow-sm cinta-superior"
              style={{ '--color-cinta': colorDe(registro.tipo) }}
            >
              <div className="card-body">
                <div className="d-flex align-items-center gap-3 mb-3">
                  <div
                    className="icon-tile d-flex align-items-center justify-content-center flex-shrink-0"
                    style={{ background: colorDe(registro.tipo) }}
                  >
                    <i className={`fa-solid ${iconoDe(registro.tipo)}`} />
                  </div>
                  <div className="flex-grow-1 min-width-0">
                    <p className="fw-bold mb-0">{registro.tipo}</p>
                    <small className="text-secondary d-block text-truncate">
                      De: {registro.nombre || 'sin identificar'}
                    </small>
                  </div>
                  <span className={`badge bg-${COLOR_ESTADO[registro.estado] ?? 'secondary'} flex-shrink-0`}>
                    <i className={`fa-solid ${ICONO_ESTADO[registro.estado] ?? 'fa-circle'} me-1`} />
                    {registro.estado}
                  </span>
                </div>

                {registro.asunto && <p className="fw-semibold mb-1">{registro.asunto}</p>}
                <p className="text-secondary small mb-0 recorte-3">{registro.texto}</p>
              </div>

              <div className="card-footer bg-transparent d-flex flex-wrap align-items-center gap-2">
                <small className="text-secondary">
                  <i className="fa-regular fa-calendar me-1" />
                  {fechaCorta(registro.fecha)}
                </small>

                <span className={`badge ms-auto ${registro.respuesta ? 'bg-success' : 'bg-warning text-dark'}`}>
                  {registro.respuesta ? 'Respondida' : 'Sin responder'}
                </span>

                <div className="btn-group btn-group-sm">
                  <button
                    className="btn btn-outline-secondary"
                    onClick={() => setDetalleId(registro.id)}
                    aria-label={`Ver ${registro.asunto}`}
                  >
                    <i className="fa-solid fa-eye" />
                  </button>
                  {moderar && (
                    <>
                      <button className="btn btn-outline-primary" onClick={() => setRespondiendo(registro)}>
                        <i className="fa-solid fa-reply me-1" />
                        {registro.respuesta ? 'Editar respuesta' : 'Responder'}
                      </button>
                      {/* Solo se elimina una PQRS resuelta (el backend responde 409 si no) */}
                      <button
                        className="btn btn-outline-danger"
                        onClick={() => eliminacion.pedir(registro)}
                        disabled={registro.estado !== ESTADO_ELIMINABLE}
                        title={
                          registro.estado === ESTADO_ELIMINABLE
                            ? 'Eliminar'
                            : 'Solo se puede eliminar una PQRS resuelta'
                        }
                        aria-label={`Eliminar ${registro.asunto}`}
                      >
                        <i className="fa-solid fa-trash-can" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          </div>
        ))}
      </div>

      {detalle && (
        <DetallePqrs
          pqrs={detalle}
          onResponder={
            moderar
              ? (registro) => {
                  setDetalleId(null)
                  setRespondiendo(registro)
                }
              : undefined
          }
          onCerrar={() => setDetalleId(null)}
        />
      )}

      {moderar && respondiendo && (
        <ResponderPqrs
          pqrs={respondiendo}
          enviando={respuesta.enviando}
          onGuardar={responder}
          onCerrar={() => setRespondiendo(null)}
        />
      )}

      {moderar && eliminacion.objetivo && (
        <ConfirmarEliminacion
          entidad="la solicitud"
          nombre={eliminacion.objetivo.asunto}
          consecuencias={['El cliente dejará de verla en "Mis solicitudes", con su respuesta.']}
          requiereCasilla
          enviando={eliminacion.enviando}
          error={eliminacion.error}
          onConfirmar={eliminar}
          onCancelar={eliminacion.cancelar}
        />
      )}
    </>
  )
}
