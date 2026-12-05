export type TodoStatus = 'New' | 'Pending' | 'Notify' | 'Done' | 'Rejected';

export const TODO_STATUSES: TodoStatus[] = ['New', 'Pending', 'Notify', 'Done', 'Rejected'];

export interface TodoItem {
  id?: number;
  description: string;
  status: TodoStatus;
  notifyDate?: string | null; // YYYY-MM-DD
  notifyTime?: string | null; // HH:mm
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
