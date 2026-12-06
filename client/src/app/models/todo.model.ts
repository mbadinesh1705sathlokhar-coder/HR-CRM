export type TodoStatus = 'New' | 'Pending' | 'Notify' | 'Done';
export type AlarmMode = 'once' | 'loop';

export const TODO_STATUSES: TodoStatus[] = ['New', 'Pending', 'Notify', 'Done'];

export interface TodoItem {
  id?: number;
  description: string;
  status: TodoStatus;
  alarmMode?: AlarmMode;
  notifyDate?: string | null; // YYYY-MM-DD (used when alarmMode === 'once')
  notifyTime?: string | null; // HH:mm
  voiceCommand?: string | null;
  voiceReply?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface TodoListResponse {
  success: boolean;
  data: TodoItem[];
}

export interface TodoSingleResponse {
  success: boolean;
  data: TodoItem;
  message?: string;
}
