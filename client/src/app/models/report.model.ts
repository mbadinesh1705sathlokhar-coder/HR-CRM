export interface Report {
  id?: number;
  description: string;
  count: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReportListResponse {
  success: boolean;
  count: number;
  data: Report[];
}

export interface ReportSingleResponse {
  success: boolean;
  message?: string;
  data: Report;
}

export interface ReportNote {
  id?: number;
  note: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReportNoteListResponse {
  success: boolean;
  count: number;
  data: ReportNote[];
}

export interface ReportNoteSingleResponse {
  success: boolean;
  message?: string;
  data: ReportNote;
}
