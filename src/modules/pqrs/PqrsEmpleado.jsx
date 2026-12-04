import GestionPqrs from './GestionPqrs'

/**
 * «Gestión de PQRS» del EMPLEADO: la misma pantalla que la administración, solo de consulta.
 * Responder o eliminar es de administración; el backend no se lo permite al empleado.
 */
export default function PqrsEmpleado() {
  return <GestionPqrs />
}
