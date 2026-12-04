import { useState } from 'react'
import { Link } from 'react-router-dom'

import { authApi } from '../../api/auth.api'
import { useAvisos } from '../../context/AvisosContext'

import CampoTexto from './CampoTexto'
import FormularioAuth from './FormularioAuth'
import { hayErrores, validarRecuperacion } from './validaciones'

/**
 * «Olvidé mi contraseña»: POST /auth/forgot-password con el correo.
 *
 * El backend responde lo mismo exista o no la cuenta (no revela qué correos están registrados),
 * así que aquí tampoco se distingue: se muestra su mensaje y la forma de seguir. Si la cuenta
 * existe, llega un enlace a /restablecer/<token> que vence en 15 minutos.
 */
export default function RecuperarPassword() {
  const avisos = useAvisos()
  const [email, setEmail] = useState('')
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState('')

  const enviar = async (evento) => {
    evento.preventDefault()

    const errores = validarRecuperacion({ email })
    if (hayErrores(errores)) {
      setError(errores.email)
      return
    }

    setEnviando(true)
    try {
      const respuesta = await authApi.forgotPassword(email.trim())
      setEnviado(respuesta.data.msg)
    } catch (err) {
      // 400 (correo mal escrito), 429 (demasiados intentos) o sin conexión: el mensaje del backend
      avisos.fallo('No se pudo enviar el enlace', err)
    } finally {
      setEnviando(false)
    }
  }

  const pie = (
    <>
      ¿La recordaste?{' '}
      <Link to="/login" className="align-baseline">
        Iniciar sesión
      </Link>
    </>
  )

  if (enviado) {
    return (
      <FormularioAuth titulo="Revisa tu correo" accion="Enviar otro enlace" onSubmit={enviar} accionDeshabilitada={enviando} pie={pie}>
        <div className="alert alert-success small mb-0" role="status">
          <i className="fa-solid fa-envelope-circle-check me-2" />
          {enviado}
        </div>
        <p className="small text-secondary mb-0">
          El enlace vence en 15 minutos y solo sirve una vez. Si no llega, revisa el correo escrito ({email.trim()}) y
          vuelve a pedirlo.
        </p>
      </FormularioAuth>
    )
  }

  return (
    <FormularioAuth
      titulo="Recuperar contraseña"
      accion={enviando ? 'Enviando…' : 'Enviar enlace'}
      accionDeshabilitada={enviando}
      onSubmit={enviar}
      pie={pie}
    >
      <p className="small text-secondary mb-0">
        Escribe el correo de tu cuenta y te enviaremos un enlace para crear una contraseña nueva.
      </p>
      <CampoTexto
        id="email"
        etiqueta="Correo electrónico"
        type="email"
        autoComplete="email"
        placeholder="pepito@correo.com"
        value={email}
        error={error}
        onChange={(evento) => {
          setEmail(evento.target.value)
          setError(null)
        }}
      />
    </FormularioAuth>
  )
}
