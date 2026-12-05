import { Routes } from '@angular/router';
import { CandidateListComponent } from './components/candidate-list/candidate-list';
import { TemplateListComponent } from './components/template-list/template-list';
import { InterviewListComponent } from './components/interview-list/interview-list';
import { MasterListComponent } from './components/master-list/master-list';
import { WhatsAppChatComponent } from './components/whatsapp-chat/whatsapp-chat';
import { ReportListComponent } from './components/report-list/report-list';
import { DataHistoryComponent } from './components/data-history/data-history';
import { InterestedCandidatesComponent } from './components/interested-candidates/interested-candidates';
import { TodoListComponent } from './components/todo-list/todo-list';

export const routes: Routes = [
  { path: '', redirectTo: 'candidates', pathMatch: 'full' },
  { path: 'candidates', component: CandidateListComponent, title: 'RecruitPro | Candidates Pipeline' },
  { path: 'interested-candidates', component: InterestedCandidatesComponent, title: 'RecruitPro | Interested Candidates' },
  { path: 'data-history', component: DataHistoryComponent, title: 'RecruitPro | Data History' },
  { path: 'templates', component: TemplateListComponent, title: 'RecruitPro | Email Templates' },
  { path: 'interviews', component: InterviewListComponent, title: 'RecruitPro | Interview Schedules' },
  { path: 'add-list', component: MasterListComponent, title: 'RecruitPro | Add List & Master Options' },
  { path: 'whatsapp', component: WhatsAppChatComponent, title: 'RecruitPro | WhatsApp' },
  { path: 'report', component: ReportListComponent, title: 'Report' },
  { path: 'todo-list', component: TodoListComponent, title: 'RecruitPro | To-Do List' },
  { path: '**', redirectTo: 'candidates' }
];
