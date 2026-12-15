import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { Home } from './features/home/home';

export const routes: Routes = [
  { path: '', component: Home },
  {
    path: 'biblioteca',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/biblioteca/biblioteca').then(m => m.Biblioteca)
  },
  {
    path: 'biblioteca/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/libro-detalle/libro-detalle').then(m => m.LibroDetalle)
  },
  {
    path: 'perfil',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/perfil/perfil').then(m => m.Perfil)
  },
  {
    path: 'compartido/:id',
    loadComponent: () =>
      import('./features/libro-compartido/libro-compartido').then(m => m.LibroCompartido)
  },
  { path: '**', redirectTo: '' }
];