import axios from 'axios'

import { notificarCambio } from '../services/sincronizacion'
import { emisionDe, vencimientoDe } from '../utils/jwt'

// URL del backend SIN /api (.env: VITE_API_URL=http://localhost:3000)
const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '')

// Claves de la sesión en localStorage: 'token' (JWT) y 'User' (data del usuario)
const TOKEN_STORAGE_KEY = 'token'
export const USER_STORAGE_KEY = 'User'

function getToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

// Guarda el token, o lo borra si es null
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token)
  else localStorage.removeItem(TOKEN_STORAGE_KEY)
}

// Borra el token y el usuario guardado (cerrar sesión o 401)
export function clearToken() {
  setToken(null)
  localStorage.removeItem(USER_STORAGE_KEY)
}

/** Milisegundos que le quedan al token guardado (0 si no hay token o ya venció). */
export function tiempoRestante() {
  const vence = vencimientoDe(getToken())
  return vence === null ? 0 : Math.max(0, vence - Date.now())
}

// Peticiones que terminan casi juntas (al abrir una pantalla) comparten UNA renovación
const AGRUPAR_RENOVACION_MS = 300

// LECTURAS (GET): un token firmado hace menos de esto no se renueva. Así las recargas que
// provoca una escritura y llegan tarde, la navegación seguida o las otras pestañas (comparten
// el token) no piden un token tras otro. Las ESCRITURAS no miran esto: siempre renuevan.
const RENOVAR_SI_TIENE_MAS_DE_MS = 60 * 1000

/** ¿El token guardado se firmó hace poco? (sin fecha legible se considera que no) */
function tokenReciente() {
  const emitido = emisionDe(getToken())
  return emitido !== null && Date.now() - emitido < RENOVAR_SI_TIENE_MAS_DE_MS
}

// Acciones que registra AuthContext: sesión vencida (401) y pedir un token nuevo
let onUnauthorized = null
let renovador = null
let renovacionProgramada = null
let renovacionEnCurso = null
// Una escritura terminó y aún no hay token pedido después de ella
let escrituraPendiente = false

export const setUnauthorizedHandler = (handler) => { onUnauthorized = handler }
export const setRenovador = (fn) => { renovador = fn }

/**
 * RENOVACIÓN DEL TOKEN tras las peticiones al backend (GET /auth/renew-token, otras 2 horas).
 * - ESCRITURAS (POST, PUT, PATCH, DELETE): siempre renuevan el token.
 * - LECTURAS (GET): renuevan solo si el token tiene más de 1 minuto. Las lecturas que terminan
 *   junto a una escritura (p. ej. recargar el muro tras un "me gusta") van en su misma renovación.
 * - Las peticiones que terminan casi juntas (300 ms) comparten una sola renovación.
 * - Si termina una escritura mientras una renovación está en camino, se pide otra al acabar
 *   (esa renovación pudo salir antes de que la escritura terminara).
 * - Las rutas de /auth no disparan otra renovación (evita un bucle).
 * La sesión vence ~2 h después de la última petición (como mucho 1 minuto antes).
 */
function renovarTrasPeticion(config = {}) {
  if (!getToken() || !renovador) return
  if (String(config.url ?? '').includes('/auth/')) return
  if (String(config.method ?? 'get').toLowerCase() !== 'get') escrituraPendiente = true
  programarRenovacion()
}

function programarRenovacion() {
  clearTimeout(renovacionProgramada)
  renovacionProgramada = setTimeout(() => {
    renovacionProgramada = null
    // Al terminar la renovación en curso se vuelve a mirar (por si quedó una escritura)
    if (!getToken() || !renovador || renovacionEnCurso) return
    if (!escrituraPendiente && tokenReciente()) return
    escrituraPendiente = false
    renovacionEnCurso = renovador()
      .catch(() => null)
      .finally(() => {
        renovacionEnCurso = null
        if (escrituraPendiente) programarRenovacion()
      })
  }, AGRUPAR_RENOVACION_MS)
}

export const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

// El backend lee el token en la cabecera X-Token
apiClient.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.set('X-Token', token)
  return config
})

apiClient.interceptors.response.use(
  (response) => {
    // Toda escritura se anuncia: las demás pantallas y pestañas recargan lo suyo
    if (response.config.method !== 'get') notificarCambio(response.config.url)
    renovarTrasPeticion(response.config)
    return response
  },
  (error) => {
    // 401 con sesión abierta: token vencido o cuenta desactivada. Un login fallido (sin
    // token) también es 401, pero ahí no hay sesión que cerrar.
    if (error.response?.status === 401 && getToken()) {
      clearToken()
      onUnauthorized?.()
    } else if (error.response) {
      // El backend atendió la petición aunque la rechazara (400, 403, 409…): también renueva
      renovarTrasPeticion(error.config)
    }
    // Las pantallas muestran `error.message`: que sea el `msg` del backend ("No alcanzan los
    // insumos…") y no el texto técnico de axios ("Request failed with status code 409").
    error.message = mensajeDeError(error)
    return Promise.reject(error)
  }
)

/** El backend responde { msg, data }: de la respuesta de axios devuelve solo `data`. */
export const datos = async (peticion) => (await peticion).data.data

/** Mensaje legible de un error de axios: el `msg` del backend o uno genérico. */
function mensajeDeError(error) {
  if (!error?.response) return 'No se pudo conectar con el servidor. Inténtalo de nuevo.'
  const cuerpo = error.response.data ?? {}
  // El backend responde { msg }; si no viene, el primer texto del cuerpo; si tampoco, el código
  const primerTexto = Object.values(cuerpo).find((valor) => typeof valor === 'string')
  return cuerpo.msg || primerTexto || `El servidor respondió ${error.response.status}.`
}

// Convierte una ruta de imagen en URL completa (las data: URL se devuelven tal cual)
export function getImageUrl(path) {
  if (!path) return ''
  if (/^(https?:|data:)/.test(path)) return path
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${API_BASE_URL}${normalized}`
}
