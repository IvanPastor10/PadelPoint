import { Component, inject } from '@angular/core';
import { CommonModule, NgIf, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, NgIf, NgFor, RouterLink],
  templateUrl: './login.html',
  styleUrls: ['./login.css'],
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  name = '';
  error = '';

  quick = ['Iván', 'Ana', 'Mario', 'Laura', 'Sergio', 'Juan', 'Dani', 'Pablo', 'Carlos', 'Hugo'];

  submit(): void {
    const clean = this.name.trim();
    if (!clean) {
      this.error = 'Escribe tu nombre para entrar.';
      return;
    }

    this.auth.login(clean);
    this.router.navigate(['/matches']);
  }

  pick(n: string): void {
    this.name = n;
    this.error = '';
  }
}
