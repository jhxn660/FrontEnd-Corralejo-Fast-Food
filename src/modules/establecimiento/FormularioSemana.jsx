import { useState } from 'react'

import Modal from '../../components/ui/Modal'

import { DIAS_HORARIO } from './horario'

const ID_FORMULARIO = 'formulario-semana'
const MAXIMO_NOTA = 120

/** Los siete días, con lo guardado en /horarios o, si un día no tiene registro, cerrado. */
const semanaInicial = (registros = []) =>
  DIAS_HORARIO.map((dia) => {
    const registro = registros.find((horario) => horario.dia === dia)
    return {
      dia,
      estaAbierto: registro ? registro.estaAbierto : false,
      horaApertura: registro?.horaApertura || '14:00',
      horaCierre: registro?.horaCierre || '21:30',
      estadoNota: registro?.estadoNota ?? '',
    }
  })

/**
 * HORARIO SEMANAL (/horarios): lo que abre el local cada lunes, martes… Es la base del
 * calendario; una fecha concreta se cambia aparte («Editar este día», /cierres).
 * Un día abierto necesita hora de apertura y de cierre; uno cerrado conserva sus horas para
 * cuando se vuelva a abrir.
 *
 * @param {{ registros: Array, enviando: boolean, onGuardar: (dias) => void, onCerrar }} props
 */
export default function FormularioSemana({ registros, enviando, onGuardar, onCerrar }) {
  const [dias, setDias] = useState(() => semanaInicial(registros))
  const [errores, setErrores] = useState({})

  const cambiar = (dia, cambios) => {
    setDias((previos) => previos.map((fila) => (fila.dia === dia ? { ...fila, ...cambios } : fila)))
    setErrores((previos) => ({ ...previos, [dia]: null }))
  }

  const enviar = (evento) => {
    evento.preventDefault()
    const fallos = {}
    dias.forEach((fila) => {
      if (fila.estaAbierto && (!fila.horaApertura || !fila.horaCierre)) {
        fallos[fila.dia] = 'Indica la hora de apertura y la de cierre.'
      } else if (fila.estaAbierto && fila.horaApertura === fila.horaCierre) {
        fallos[fila.dia] = 'La apertura y el cierre no pueden ser la misma hora.'
      }
    })
    if (Object.keys(fallos).length > 0) {
      setErrores(fallos)
      return
    }
    onGuardar(dias.map((fila) => ({ ...fila, estadoNota: fila.estadoNota.trim() })))
  }

  return (
    <Modal
      titulo="Horario semanal"
      icono="fa-clock"
      descripcion="El horario de cada día de la semana. Una fecha concreta se cambia desde el calendario."
      tamano="modal-lg"
      cerrarAlPulsarFuera={false}
      onClose={onCerrar}
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </button>
          <button className="btn btn-primary" form={ID_FORMULARIO} type="submit" disabled={enviando}>
            <i className="fa-solid fa-floppy-disk me-2" />
            {enviando ? 'Guardando…' : 'Guardar horario'}
          </button>
        </>
      }
    >
      <form id={ID_FORMULARIO} className="d-grid gap-3" onSubmit={enviar} noValidate>
        {dias.map((fila) => {
          const id = `semana-${fila.dia}`
          return (
            <fieldset className="border rounded p-3" key={fila.dia} disabled={enviando}>
              <div className="row g-2 align-items-center">
                <div className="col-12 col-md-3">
                  <div className="form-check form-switch mb-0">
                    <input
                      id={`${id}-abierto`}
                      className="form-check-input"
                      type="checkbox"
                      role="switch"
                      checked={fila.estaAbierto}
                      onChange={(evento) => cambiar(fila.dia, { estaAbierto: evento.target.checked })}
                    />
                    <label className="form-check-label fw-semibold" htmlFor={`${id}-abierto`}>
                      {fila.dia}
                    </label>
                  </div>
                  <small className={fila.estaAbierto ? 'text-success' : 'text-danger'}>
                    {fila.estaAbierto ? 'Abierto' : 'Cerrado'}
                  </small>
                </div>

                <div className="col-6 col-md-2">
                  <label className="form-label small mb-1" htmlFor={`${id}-abre`}>
                    Abre
                  </label>
                  <input
                    id={`${id}-abre`}
                    type="time"
                    className={`form-control form-control-sm ${errores[fila.dia] ? 'is-invalid' : ''}`}
                    value={fila.horaApertura}
                    onChange={(evento) => cambiar(fila.dia, { horaApertura: evento.target.value })}
                    disabled={!fila.estaAbierto}
                  />
                </div>
                <div className="col-6 col-md-2">
                  <label className="form-label small mb-1" htmlFor={`${id}-cierra`}>
                    Cierra
                  </label>
                  <input
                    id={`${id}-cierra`}
                    type="time"
                    className={`form-control form-control-sm ${errores[fila.dia] ? 'is-invalid' : ''}`}
                    value={fila.horaCierre}
                    onChange={(evento) => cambiar(fila.dia, { horaCierre: evento.target.value })}
                    disabled={!fila.estaAbierto}
                  />
                </div>
                <div className="col-12 col-md-5">
                  <label className="form-label small mb-1" htmlFor={`${id}-nota`}>
                    Nota para el cliente (opcional)
                  </label>
                  <input
                    id={`${id}-nota`}
                    className="form-control form-control-sm"
                    maxLength={MAXIMO_NOTA}
                    placeholder="Ej. Domicilios hasta las 9:00 p. m."
                    value={fila.estadoNota}
                    onChange={(evento) => cambiar(fila.dia, { estadoNota: evento.target.value })}
                  />
                </div>

                {errores[fila.dia] && (
                  <div className="col-12 invalid-feedback d-block" role="alert">
                    {errores[fila.dia]}
                  </div>
                )}
              </div>
            </fieldset>
          )
        })}
      </form>
    </Modal>
  )
}
