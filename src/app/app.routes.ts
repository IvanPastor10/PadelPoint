import { Routes } from '@angular/router';
import { MatchesListComponent } from './pages/matches-list/matches-list';
import { MatchDetailComponent } from './pages/match-detail/match-detail';
import { MatchFormComponent } from './pages/match-form/match-form';
import { LoginComponent } from './pages/login/login';
import { authGuard } from './auth-guard';

export const routes: Routes = [
  { path: '', redirectTo: 'matches', pathMatch: 'full' },

  // pública
  { path: 'login', component: LoginComponent },

  // privadas
  { path: 'matches', component: MatchesListComponent, canActivate: [authGuard] },
  { path: 'matches/new', component: MatchFormComponent, canActivate: [authGuard] },
  { path: 'matches/:id', component: MatchDetailComponent, canActivate: [authGuard] },
  { path: 'matches/:id/edit', component: MatchFormComponent, canActivate: [authGuard] },

  { path: '**', redirectTo: 'matches' },
];
