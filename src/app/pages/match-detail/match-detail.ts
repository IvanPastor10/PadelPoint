import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatchService } from '../../services/match';
import { AuthService } from '../../services/auth';
import { Match, MatchStatus, Players } from '../../models/match.model';
import { DatePipe, NgIf, CommonModule, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';

type SlotKey = 'pairA1' | 'pairA2' | 'pairB1' | 'pairB2';

@Component({
  selector: 'app-match-detail',
  templateUrl: './match-detail.html',
  styleUrls: ['./match-detail.css'],
  standalone: true,
  imports: [CommonModule, NgIf, NgFor, DatePipe, RouterLink, FormsModule],
})
export class MatchDetailComponent implements OnInit {
  private matchService = inject(MatchService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  match?: Match;

  loading = true;
  deleting = false;
  saving = false;
  error = '';

  user = this.auth.getUser() ?? '';
  canManage = false;

  joinName = this.user;
  joinSlot: SlotKey | '' = '';

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.loading = true;
    this.error = '';

    this.matchService.getMatch(id).subscribe({
      next: (m) => {
        this.match = m;
        this.loading = false;

        this.user = this.auth.getUser() ?? '';
        this.canManage = !!m && !!this.user && m.createdBy === this.user;

        this.joinName = this.user;
        this.joinSlot = (this.availableSlots()[0]?.key ?? '') as any;
      },
      error: (e) => {
        this.loading = false;
        this.error = (e as any)?.message ?? 'Error cargando el partido';
      },
    });
  }

  availableSlots(): { key: SlotKey; label: string }[] {
    if (!this.match) return [];
    const p = this.match.players;

    const slots: { key: SlotKey; label: string; value?: string }[] = [
      { key: 'pairA1', label: 'Pareja A1', value: p.pairA1 },
      { key: 'pairA2', label: 'Pareja A2', value: p.pairA2 },
      { key: 'pairB1', label: 'Rival B1', value: p.pairB1 },
      { key: 'pairB2', label: 'Rival B2', value: p.pairB2 },
    ];

    return slots
      .filter(s => !s.value || String(s.value).trim() === '')
      .map(({ key, label }) => ({ key, label }));
  }

  isMe(name?: string): boolean {
    const u = (this.auth.getUser() ?? '').trim().toLowerCase();
    const n = (name ?? '').trim().toLowerCase();
    return !!u && !!n && u === n;
  }

  private userAlreadyInMatch(userName: string): boolean {
    if (!this.match) return false;
    const u = userName.trim().toLowerCase();
    const p = this.match.players;

    const all = [p.host, p.pairA1, p.pairA2, p.pairB1, p.pairB2]
      .filter(Boolean)
      .map(x => String(x).trim().toLowerCase());

    return all.includes(u);
  }

  setStatus(newStatus: MatchStatus): void {
    if (!this.match || this.saving) return;
    if (!this.canManage) {
      this.error = 'Solo el creador puede cambiar el estado.';
      return;
    }

    const updated: Match = { ...this.match, status: newStatus };

    this.saving = true;
    this.error = '';

    this.matchService.updateMatch(updated).subscribe({
      next: (m) => {
        this.match = m;
        this.saving = false;
      },
      error: (e) => {
        this.error = (e as any)?.message ?? 'Error actualizando estado';
        this.saving = false;
      },
    });
  }

  join(): void {
    if (!this.match || this.saving) return;

    const user = this.auth.getUser();
    if (!user) {
      this.router.navigate(['/login']);
      return;
    }

    const name = this.joinName.trim();
    if (!name) {
      this.error = 'Escribe tu nombre para unirte.';
      return;
    }

    if (this.match.status === 'CANCELLED' || this.match.status === 'FINISHED') {
      this.error = 'No puedes unirte a un partido cancelado o finalizado.';
      return;
    }

    if (this.userAlreadyInMatch(name)) {
      this.error = 'Ya estás apuntado en este partido.';
      return;
    }

    const slots = this.availableSlots();
    if (slots.length === 0) {
      this.error = 'No hay huecos libres.';
      return;
    }

    const slotKey = (this.joinSlot || slots[0].key) as SlotKey;
    const current = (this.match.players as any)[slotKey];
    if (current && String(current).trim() !== '') {
      this.error = 'Ese hueco ya está ocupado. Elige otro.';
      return;
    }

    const players: Players = { ...this.match.players, [slotKey]: name };

    const updated: Match = {
      ...this.match,
      players,
      status: this.computeStatusAfterJoin(players, this.match.status),
    };

    this.saving = true;
    this.error = '';

    this.matchService.updateMatch(updated).subscribe({
      next: (m) => {
        this.match = m;
        this.joinSlot = (this.availableSlots()[0]?.key ?? '') as any;
        this.saving = false;
      },
      error: (e) => {
        this.error = (e as any)?.message ?? 'Error al unirte';
        this.saving = false;
      },
    });
  }

  private computeStatusAfterJoin(players: Players, current: MatchStatus): MatchStatus {
    if (current === 'CANCELLED' || current === 'FINISHED') return current;

    const filled =
      !!players.host &&
      !!players.pairA1 &&
      !!players.pairA2 &&
      !!players.pairB1 &&
      !!players.pairB2;

    return filled ? 'FULL' : 'OPEN';
  }

  remove(): void {
    if (!this.match || this.deleting) return;
    if (!this.canManage) {
      this.error = 'Solo el creador puede eliminar el partido.';
      return;
    }

    const ok = confirm('¿Seguro que quieres eliminar este partido?');
    if (!ok) return;

    this.deleting = true;
    this.error = '';

    this.matchService.deleteMatch(this.match.id).subscribe({
      next: (success) => {
        if (!success) {
          this.error = 'No se pudo eliminar el partido';
          this.deleting = false;
          return;
        }
        this.router.navigate(['/matches']);
      },
      error: (e) => {
        this.error = (e as any)?.message ?? 'Error eliminando el partido';
        this.deleting = false;
      },
    });
  }

  statusLabel(status: MatchStatus) {
    switch (status) {
      case 'OPEN':
        return 'Abierto';
      case 'FULL':
        return 'Completo';
      case 'CANCELLED':
        return 'Cancelado';
      case 'FINISHED':
        return 'Finalizado';
      default:
        return status;
    }
  }
}
