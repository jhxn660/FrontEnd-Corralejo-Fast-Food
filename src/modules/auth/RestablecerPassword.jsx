import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { authApi } from '../../api/auth.api'
import { useAvisos } from '../../context/AvisosContext'

import CampoTexto from './CampoTexto'
import FormularioAuth from './FormularioAuth'
import ReglasPassword from './ReglasPassword'
import { esPasswordValida, hayErrores, validarRestablecimiento } from './validaciones'

const VACIO = { password: '', confirmacion: '' }

// El token del enlace son 64 caracteres hexadecimales (lo genera el backend)
const FORMATO_TOKEN = /^[a-f\d]{64}$/i

/**
 * Pantalla del enlace del correo de recuperación (/restablecer/:token). No exige sesión: el
 * token del enlace es la prueba de que la persona controla el correo de la cuenta.
 * POST /auth/reset-password/:token { password, confirmPassword } y, si sale bien, al login.
 * Un enlace usado, vencido o alterado → el backend responde 400 y se ofrece pedir otro.
 */
export default function RestablecerPassword() {
  const { token = '' } = useParams()
  const navegar = useNavigate()
  const avisos = useAvisos()
  const [valores, setValores] = useState(VACIO)
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const [enlaceInvalido, setEnlaceInvalido] = useState(() => !FORMATO_TOKEN.test(token))

  const actualizar = (campo) => (evento) => {
    setValores((previos) => ({ ...previos, [campo]: evento.target.value }))
    setErrores((previos) => ({ ...previos, [campo]: null }))
  }

  const enviar = async (evento) => {
    evento.preventDefault()

    const encontrados = validarRestablecimiento(valores)
    if (hayErrores(encontrados)) {
      setErrores(encontrados)
      return
    }

    setEnviando(true)
    try {
      await authApi.resetPassword(token, { password: valores.password, confirmPassword: valores.confirmacion })
    } catch (err) {
      setEnviando(false)
      // Con un enlace que ya no sirve no hay nada que corregir en el formulario: se pide otro
      if (err.response?.status === 400 && /enlace/i.test(err.message)) setEnlaceInvalido(true)
      else avisos.fallo('No se pudo cambiar la contraseña', err)
      return
    }

    avisos.exito('Contraseña actualizada', 'Ya puedes iniciar sesión con tu nueva contraseña.')
    navegar('/login', { replace: true })
  }

  const pie = (
    <Link to="/login" className="align-baseline">
      Volver a iniciar sesión
    </Link>
  )

  if (enlaceInvalido) {
    return (
      <FormularioAuth
        titulo="Enlace no válido"
        accion="Pedir un enlace nuevo"
        onSubmit={(evento) => {
          evento.preventDefault()
          navegar('/recuperar')
        }}
        pie={pie}
      >
        <div className="alert alert-warning small mb-0" role="alert">
          <i className="fa-solid fa-link-slash me-2" />
          Este enlace no es válido, ya se usó o venció (dura 15 minutos). Pide uno nuevo.
        </div>
      </FormularioAuth>
    )
  }

  return (
    <FormularioAuth
      titulo="Nueva contraseña"
      accion={enviando ? 'Guardando…' : 'Guardar contraseña'}
      accionDeshabilitada={enviando}
      onSubmit={enviar}
      pie={pie}
    >
      <CampoTexto
        id="password"
        etiqueta="Contraseña nueva"
        type="password"
        autoComplete="new-password"
        placeholder="********"
        value={valores.password}
        error={errores.password}
        onChange={actualizar('password')}
      >
        {!esPasswordValida(valores.password) && <ReglasPassword password={valores.password} />}
      </CampoTexto>
      <CampoTexto
        id="confirmacion"
        etiqueta="Confirmar contraseña"
        type="password"
        autoComplete="new-password"
        placeholder="********"
        value={valores.confirmacion}
        error={errores.confirmacion}
        onChange={actualizar('confirmacion')}
      />
    </FormularioAuth>
  )
}
