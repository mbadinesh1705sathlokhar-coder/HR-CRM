export interface EmailTemplate {
  id?: number;
  position: string;
  templateName: string;
  subject: string;
  description?: string | null;
  content: string;
  imageUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SendEmailPayload {
  toEmail: string;
  candidateName?: string;
  subject: string;
  content: string;
  imageUrl?: string | null;
  position?: string;
  templateId?: number;
}
