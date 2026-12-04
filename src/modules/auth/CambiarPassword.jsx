import { useState } from 'react'

import { authApi } from '../../api/auth.api'
import { useAvisos } from '../../context/AvisosContext'
import Modal from '../../components/ui/Modal'

import CampoTexto from './CampoTexto'
import ReglasPassword from './ReglasPassword'
import { esPasswordValida, hayErrores, validarCambioPassword } from './validaciones'

const ID_FORMULARIO = 'formulario-cambiar-password'
const VACIO = { actual: '', nueva: '', confirmacion: '' }

/**
 * Cambio de contraseña de quien tiene la sesión abierta (cualquier rol). Lo abre el botón
 * «Contraseña» de la cabecera (Layout).
 *
 * PATCH /auth/change-password { currentPassword, newPassword, confirmPassword }. El backend
 * cierra las demás sesiones de la cuenta y devuelve un token nuevo, que authApi guarda: esta
 * sesión sigue abierta. Una contraseña actual incorrecta es 400 (no 401): no cierra la sesión.
 */
export default function CambiarPassword({ onCerrar }) {
  const avisos = useAvisos()
  const [valores, setValores] = useState(VACIO)
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)

  const actualizar = (campo) => (evento) => {
    setValores((previos) => ({ ...previos, [campo]: evento.target.value }))
    setErrores((previos) => ({ ...previos, [campo]: null }))
  }

  const enviar = async (evento) => {
    evento.preventDefault()

    const encontrados = validarCambioPassword(valores)
    if (hayErrores(encontrados)) {
      setErrores(encontrados)
      return
    }

    setEnviando(true)
    try {
      await authApi.changePassword({
        currentPassword: valores.actual,
        newPassword: valores.nueva,
        confirmPassword: valores.confirmacion,
      })
    } catch (err) {
      setEnviando(false)
      // El backend dice qué campo falló ({ currentPassword } o { newPassword }); si no, aviso general
      const detalle = err.response?.data ?? {}
      if (detalle.currentPassword) setErrores({ actual: detalle.currentPassword })
      else if (detalle.newPassword) setErrores({ nueva: detalle.newPassword })
      else avisos.fallo('No se pudo cambiar la contraseña', err)
      return
    }

    avisos.exito('Contraseña actualizada', 'Las demás sesiones abiertas con tu cuenta se cerraron.')
    onCerrar()
  }

  return (
    <Modal
      titulo="Cambiar contraseña"
      icono="fa-key"
      descripcion="Por seguridad, primero confirma tu contraseña actual."
      cerrarAlPulsarFuera={false}
      onClose={onCerrar}
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </button>
          <button className="btn btn-primary" form={ID_FORMULARIO} type="submit" disabled={enviando}>
            <i className="fa-solid fa-floppy-disk me-2" />
            {enviando ? 'Guardando…' : 'Cambiar contraseña'}
          </button>
        </>
      }
    >
      <form id={ID_FORMULARIO} className="d-grid gap-3" onSubmit={enviar} noValidate>
        <CampoTexto
          id="password-actual"
          etiqueta="Contraseña actual"
          type="password"
          autoComplete="current-password"
          value={valores.actual}
          error={errores.actual}
          onChange={actualizar('actual')}
          disabled={enviando}
        />
        <CampoTexto
          id="password-nueva"
          etiqueta="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          value={valores.nueva}
          error={errores.nueva}
          onChange={actualizar('nueva')}
          disabled={enviando}
        >
          {!esPasswordValida(valores.nueva) && <ReglasPassword password={valores.nueva} />}
        </CampoTexto>
        <CampoTexto
          id="password-confirmacion"
          etiqueta="Confirmar contraseña nueva"
          type="password"
          autoComplete="new-password"
          value={valores.confirmacion}
          error={errores.confirmacion}
          onChange={actualizar('confirmacion')}
          disabled={enviando}
        />
      </form>
    </Modal>
  )
}
