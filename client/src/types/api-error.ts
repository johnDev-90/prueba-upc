export interface FieldError {
  field: string;
  messages: string[];
}

/** Cuerpo de error uniforme de la API. */
export interface ApiErrorBody {
  statusCode: number;
  error: string;
  message: string;
  errors?: FieldError[];
  errorId?: string;
}
