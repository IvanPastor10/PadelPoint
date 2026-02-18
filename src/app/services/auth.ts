import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

const USER_KEY = 'pp_user_v1';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly userSubject = new BehaviorSubject<string | null>(this.readUser());
  user$ = this.userSubject.asObservable();

  getUser(): string | null {
    return this.userSubject.value;
  }

  isLoggedIn(): boolean {
    return !!this.userSubject.value;
  }

  login(name: string): void {
    const clean = (name ?? '').trim();
    if (!clean) return;

    localStorage.setItem(USER_KEY, clean);
    this.userSubject.next(clean);
  }

  logout(): void {
    localStorage.removeItem(USER_KEY);
    this.userSubject.next(null);
  }

  private readUser(): string | null {
    const raw = localStorage.getItem(USER_KEY);
    const clean = (raw ?? '').trim();
    return clean ? clean : null;
  }
}
