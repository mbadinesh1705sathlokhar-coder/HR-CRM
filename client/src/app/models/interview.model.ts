export type InterviewPlatform = 'Microsoft Teams' | 'Google Meet' | 'Zoom' | 'In-Person';
export type InterviewStatus = 'Scheduled' | 'Completed' | 'Cancelled';

export interface Interview {
  id?: number;
  candidateId?: number | null;
  candidateName: string;
  candidateEmail: string;
  position: string;
  platform: InterviewPlatform;
  meetingLink?: string;
  interviewDate: string;
  interviewTime: string;
  duration: string;
  notes?: string | null;
  status: InterviewStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface InterviewResponse {
  success: boolean;
  count?: number;
  data: Interview[];
}

export interface SingleInterviewResponse {
  success: boolean;
  message?: string;
  data: Interview;
}
