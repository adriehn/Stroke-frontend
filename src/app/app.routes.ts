import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { Biblioteca } from './features/biblioteca/biblioteca';
import { Home } from './features/home/home';
import { LibroDetalle } from './features/libro-detalle/libro-detalle';
import { Perfil } from './features/perfil/perfil';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'biblioteca', component: Biblioteca, canActivate: [authGuard] },
  { path: 'biblioteca/:id', component: LibroDetalle, canActivate: [authGuard] },
  { path: 'perfil', component: Perfil, canActivate: [authGuard] },
  { path: '**', redirectTo: '' }
];