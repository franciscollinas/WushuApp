export type Categoria = "infantil" | "juvenil" | "adulto";
export type EstadoAlumno = "prospecto" | "activo" | "inactivo";
export type EstadoPago = "pagado" | "parcial" | "pendiente" | "vencido";
export type ModalidadPago = "mensual" | "semanal" | "becado";
export type AccesoManual = "auto" | "activo" | "suspendido";

export type PlanEscuela = "basico" | "pro";

export interface EscuelaRow {
  id: string;
  nombre: string;
  slug: string;
  plan: PlanEscuela;
  activa: boolean;
  created_at: string;
}

export interface GrupoRow {
  id: string;
  escuela_id: string;
  nombre: string;
  categoria_edad: string;
  dias: string;
  hora_inicio: string;
  hora_fin: string;
  entrenador: string;
  dia_limite_pago: number;
  created_at: string;
}

export interface AlumnoRow {
  id: string;
  escuela_id: string;
  nombre: string;
  fecha_nacimiento: string | null;
  categoria: Categoria;
  nivel_cinta: string;
  fecha_ingreso: string | null;
  estado: EstadoAlumno;
  grupo_id: string | null;
  padre_nombre: string | null;
  padre_telefono: string | null;
  padre_email: string | null;
  codigo_inscripcion: string | null;
  modalidad_pago: ModalidadPago;
  acceso_manual: AccesoManual;
  documento: string | null;
  genero: string | null;
  peso_kg: number | null;
  notas: string | null;
  foto_url: string | null;
  // Migración 012: se consulta aparte, no viene en las consultas habituales.
  fecha_cinta?: string | null;
  created_at: string;
}

export interface SesionRow {
  id: string;
  escuela_id: string;
  grupo_id: string;
  fecha: string;
  tema: string;
  entrenador: string;
  created_at: string;
}

export interface AsistenciaRow {
  id: string;
  escuela_id: string;
  sesion_id: string;
  alumno_id: string;
  presente: boolean;
}

export interface PagoRow {
  id: string;
  escuela_id: string;
  alumno_id: string;
  mes: string;
  monto: number;
  estado: EstadoPago;
  fecha_pago: string | null;
  fecha_vencimiento: string;
  monto_pagado: number;
  metodo_pago: string | null;
  observaciones: string | null;
  comprobante_numero: number | null;
  created_at: string;
}

export interface AsistenciaConAlumno extends AsistenciaRow {
  alumno: AlumnoRow | null;
}

export interface SesionConAsistencia extends SesionRow {
  asistencia: AsistenciaConAlumno[];
}

export interface AbonoResumen {
  id: string;
  monto: number;
  fecha_pago: string;
  metodo_pago: string | null;
  observaciones: string | null;
  comprobante_numero: number | null;
}

export interface PagoConAlumno extends PagoRow {
  alumno: AlumnoRow | null;
  abonos: AbonoResumen[];
}

export interface GrupoConAlumnos extends GrupoRow {
  alumnos: AlumnoRow[];
}

export interface AlumnoConFaltas {
  alumno_id: string;
  faltas: number;
  alumno: Pick<AlumnoRow, "id" | "nombre" | "grupo_id"> | undefined;
}

export interface CriterioEval {
  nombre: string;
  nota: number;
}

export type ResultadoEval = "apto" | "no_apto";

export interface EvaluacionRow {
  id: string;
  escuela_id: string;
  alumno_id: string;
  fecha: string;
  tipo: string;
  tecnica_json: CriterioEval[];
  fisico_json: CriterioEval[];
  actitud_json: CriterioEval[];
  resultado: ResultadoEval;
  nueva_cinta: string | null;
  observaciones: string | null;
  created_at: string;
}

export interface EjercicioRow {
  id: string;
  escuela_id: string;
  nombre: string;
  categoria: string;
  dificultad: string;
  descripcion: string | null;
  duracion: string | null;
  nivel_cinta: string | null;
  media_url: string | null;
  created_at: string;
}

export interface EventoRow {
  id: string;
  escuela_id: string;
  nombre: string;
  fecha: string;
  tipo: string;
  lugar: string | null;
  descripcion: string | null;
  created_at: string;
}

export interface EvaluacionConAlumno extends EvaluacionRow {
  alumno: AlumnoRow | null;
}

export type RolUsuario = "admin" | "entrenador" | "padre";

export interface UsuarioRow {
  id: string;
  escuela_id: string;
  email: string;
  rol: RolUsuario;
  username: string | null;
  created_at: string;
}

export interface AlumnoPadreRow {
  id: string;
  escuela_id: string;
  alumno_id: string;
  usuario_id: string;
  created_at: string;
}

export interface DeudaRow {
  id: string;
  escuela_id: string;
  nombre: string;
  descripcion: string | null;
  fecha_creacion: string;
  created_at: string;
}

export type EstadoDeudaAlumno = "pendiente" | "parcial" | "pagado";

export interface DeudaAlumnoRow {
  id: string;
  escuela_id: string;
  deuda_id: string;
  alumno_id: string;
  monto_total: number;
  monto_pagado: number;
  estado: EstadoDeudaAlumno;
  created_at: string;
}

export interface DeudaAlumnoPagoRow {
  id: string;
  escuela_id: string;
  deuda_alumno_id: string;
  monto: number;
  fecha: string;
  nota: string | null;
  created_at: string;
}

export interface DeudaConTotales extends DeudaRow {
  total_asignado: number;
  total_pagado: number;
  total_favor: number;
  alumnos_count: number;
}

export interface DeudaAlumnoConDetalle extends DeudaAlumnoRow {
  alumno: AlumnoRow;
  deuda?: DeudaRow;
  pagos?: DeudaAlumnoPagoRow[];
}

export interface CintaElementoRow {
  id: string;
  escuela_id: string;
  cinta: string;
  nombre: string;
  orden: number;
  created_at: string;
}

export interface AlumnoElementoRow {
  id: string;
  escuela_id: string;
  alumno_id: string;
  elemento_id: string;
  marcado_por: string | null;
  fecha: string;
  created_at: string;
}
