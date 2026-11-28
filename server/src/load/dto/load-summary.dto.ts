export class LoadIssueDto {
  /** Número de línea en el archivo (la línea 1 es el encabezado). */
  line!: number;
  reason!: string;
}

/** Registros que la carga creó y los que ya estaban (no se modifican). */
export class LoadCountDto {
  created!: number;
  existing!: number;
}

export class LoadSummaryDto {
  file!: string;
  rows!: {
    /** Filas de datos (sin el encabezado). */
    total: number;
    valid: number;
    rejected: number;
  };
  categories!: LoadCountDto;
  subCategories!: LoadCountDto;
  products!: LoadCountDto;
  users!: LoadCountDto;
  /** Filas no cargadas (inválidas o duplicadas); también quedan en load_rejection. */
  rejected!: LoadIssueDto[];
  /** Filas cargadas con alguna observación. */
  warnings!: LoadIssueDto[];
}

export class LoadRejectionResponseDto {
  id!: number;
  lineNumber!: number;
  rawRow!: string;
  reason!: string;
  /** YYYY-MM-DDTHH:mm:ssZ (UTC) */
  createdAt!: string;
}
