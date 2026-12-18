import { Routes } from '@angular/router';
import { CandidateListComponent } from './components/candidate-list/candidate-list';
import { TemplateListComponent } from './components/template-list/template-list';
import { InterviewListComponent } from './components/interview-list/interview-list';
import { MasterListComponent } from './components/master-list/master-list';
import { ReportListComponent } from './components/report-list/report-list';
import { DataHistoryComponent } from './components/data-history/data-history';
import { InterestedCandidatesComponent } from './components/interested-candidates/interested-candidates';
import { TodoListComponent } from './components/todo-list/todo-list';
import { EmployeeListComponent } from './components/employee-list/employee-list';
import { LoginComponent } from './components/login/login';
import { authGuard, loginGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [loginGuard], title: 'Sathlokhar | Sign In' },
  { path: '', redirectTo: 'candidates', pathMatch: 'full' },
  {
    path: 'candidates',
    component: CandidateListComponent,
    canActivate: [authGuard],
    data: { section: 'candidates' },
    title: 'Sathlokhar | Candidates Pipeline'
  },
  {
    path: 'interested-candidates',
    component: InterestedCandidatesComponent,
    canActivate: [authGuard],
    data: { section: 'interestedCandidates' },
    title: 'Sathlokhar | Interested Candidates'
  },
  {
    path: 'data-history',
    component: DataHistoryComponent,
    canActivate: [authGuard],
    data: { section: 'dataHistory' },
    title: 'Sathlokhar | Data History'
  },
  {
    path: 'templates',
    component: TemplateListComponent,
    canActivate: [authGuard],
    data: { section: 'templates' },
    title: 'Sathlokhar | Email Templates'
  },
  {
    path: 'interviews',
    component: InterviewListComponent,
    canActivate: [authGuard],
    data: { section: 'interviews' },
    title: 'Sathlokhar | Meets'
  },
  {
    path: 'add-list',
    component: MasterListComponent,
    canActivate: [authGuard],
    data: { section: 'addList' },
    title: 'Sathlokhar | Add List & Master Options'
  },
  {
    path: 'report',
    component: ReportListComponent,
    canActivate: [authGuard],
    data: { section: 'report' },
    title: 'Sathlokhar | Report'
  },
  {
    path: 'todo-list',
    component: TodoListComponent,
    canActivate: [authGuard],
    data: { section: 'todoList' },
    title: 'Sathlokhar | To-Do List'
  },
  {
    path: 'employees',
    component: EmployeeListComponent,
    canActivate: [authGuard],
    data: { section: 'employees' },
    title: 'Sathlokhar | Employees'
  },
  { path: '**', redirectTo: 'candidates' }
];
