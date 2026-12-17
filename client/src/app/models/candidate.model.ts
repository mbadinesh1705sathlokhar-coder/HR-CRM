export type CandidateStatus = 'Applied' | 'Screening' | 'Interview' | 'Selected' | 'Rejected' | string;

export interface Candidate {
  id?: number;
  fullName: string;
  email?: string | null;
  phone: string;
  location?: string | null;
  expectedSalary?: string | null;
  skills: string;
  experience: number;
  qualification?: string | null;
  source?: string | null;
  jobPosition: string;
  status: CandidateStatus;
  remarks?: string | null;
  resumeData?: string | null;
  resumeName?: string | null;
  isFavourite?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CandidateListResponse {
  success: boolean;
  currentPage: number;
  totalPages: number;
  totalCandidates: number;
  data: Candidate[];
}

export interface CandidateSingleResponse {
  success: boolean;
  data: Candidate;
  message?: string;
}

export interface CandidateQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: CandidateStatus | string;
  sort?: 'newest' | 'oldest' | 'experience_high' | 'experience_low';
  startDate?: string;
  endDate?: string;
  isFavourite?: boolean;
  jobPosition?: string;
  source?: string;
}

export interface PipelineStats {
  total: number;
  applied: number;
  screening: number;
  interview: number;
  selected: number;
  rejected: number;
}

export interface MonthlyHistoryItem {
  year: number;
  month: number;
  monthKey: string;
  fileName: string;
  monthLabel: string;
  startDate: string;
  endDate: string;
  dateRange: string;
  total: number;
  applied: number;
  screening: number;
  interview: number;
  selected: number;
  rejected: number;
}

export interface MonthlyHistoryResponse {
  success: boolean;
  count: number;
  data: MonthlyHistoryItem[];
}
