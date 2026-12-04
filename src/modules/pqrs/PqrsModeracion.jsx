import GestionPqrs from './GestionPqrs'

/**
 * «Gestión de PQRS» de la ADMINISTRACIÓN: la misma pantalla que el empleado, más responder y
 * eliminar (solo ADMIN_ROLES en el backend).
 */
export default function PqrsModeracion() {
  return <GestionPqrs moderar />
}
