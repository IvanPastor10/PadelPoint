import { Component, inject } from '@angular/core';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CommonModule, NgIf } from '@angular/common';
import { MatchService } from '../../services/match';
import { AuthService } from '../../services/auth';
import { Match, MatchStatus, MatchLevel } from '../../models/match.model';

@Component({
  selector: 'app-match-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, NgIf, CommonModule],
  templateUrl: './match-form.html',
  styleUrls: ['./match-form.css'],
})
export class MatchFormComponent {
  private fb = inject(FormBuilder);
  private matchService = inject(MatchService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  form: FormGroup;

  saving = false;
  error = '';

  isEdit = false;
  matchId?: number;

  // Hacemos PUBLIC esto para poder usarlo si hiciera falta en template (sin errores)
  currentUser = this.auth.getUser() ?? '';

  constructor() {
    this.form = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(4)]],
      club: ['', Validators.required],

      //Opcionales (para que "solo con obligatorios" funcione)
      city: [''],
      court: [''],

      level: [3, Validators.required],
      dateTime: ['', Validators.required],

      // Host: por defecto usuario actual
      host: [this.currentUser, Validators.required],

      // pareja A1: por defecto usuario actual y NO editable al crear
      pairA1: [this.currentUser, Validators.required],

      pairA2: [''],
      pairB1: [''],
      pairB2: [''],
      notes: [''],
    });
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');

    // CREACIÓN
    if (!idParam) {
      // En creación, bloqueamos A1 para que no lo pueda cambiar nadie
      this.form.get('pairA1')?.disable({ emitEvent: false });
      return;
    }

    // EDICIÓN
    this.isEdit = true;
    this.matchId = Number(idParam);

    this.matchService.getMatch(this.matchId).subscribe((m) => {
      if (!m) {
        this.error = 'No se encontró el partido a editar';
        return;
      }

      const user = this.auth.getUser();
      if (!user || m.createdBy !== user) {
        this.error = 'No tienes permiso para editar este partido (solo el creador).';
        this.form.disable();
        return;
      }

      const dt = new Date(m.dateTime);
      const pad = (n: number) => String(n).padStart(2, '0');
      const dtLocal =
        `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}` +
        `T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;

      this.form.patchValue({
        title: m.title,
        club: m.club,
        city: m.city,
        court: m.court,
        level: m.level,
        dateTime: dtLocal,
        host: m.players.host,
        pairA1: m.players.pairA1 ?? user,
        pairA2: m.players.pairA2 ?? '',
        pairB1: m.players.pairB1 ?? '',
        pairB2: m.players.pairB2 ?? '',
        notes: m.notes ?? '',
      });

      
      this.form.get('pairA1')?.enable({ emitEvent: false });
    });
  }

  submit(): void {
    if (this.form.disabled) return;

   
    const v = this.form.getRawValue();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error = 'Revisa los campos obligatorios.';
      return;
    }

    this.saving = true;
    this.error = '';

    const user = this.auth.getUser();
    if (!user) {
      this.router.navigate(['/login']);
      return;
    }

    //validación fecha no pasada
    const matchDate = new Date(v.dateTime);
    if (matchDate < new Date()) {
      this.error = 'No puedes crear un partido en el pasado';
      this.saving = false;
      return;
    }

    //siempre fuerzo que el creador sea A1
    const forcedA1 = user;

    if (!this.isEdit) {
      const newMatch: Omit<Match, 'id'> = {
        title: v.title,
        club: v.club,
        city: v.city ?? '',
        court: v.court ?? '',
        level: v.level as MatchLevel,
        dateTime: matchDate.toISOString(),
        status: 'OPEN' as MatchStatus,
        players: {
          host: v.host,
          pairA1: forcedA1,
          pairA2: v.pairA2,
          pairB1: v.pairB1,
          pairB2: v.pairB2,
        },
        notes: v.notes,
        createdBy: user,
        createdAt: new Date().toISOString(),
      };

      this.matchService.createMatch(newMatch).subscribe({
        next: (created) => this.router.navigate(['/matches', created.id]),
        error: (e) => {
          this.error = (e as any)?.message ?? 'Error creando el partido';
          this.saving = false;
        },
      });

      return;
    }

    const id = this.matchId!;
    this.matchService.getMatch(id).subscribe((existing) => {
      if (!existing) {
        this.error = 'No se encontró el partido a editar';
        this.saving = false;
        return;
      }

      if (existing.createdBy !== user) {
        this.error = 'No tienes permiso para editar este partido (solo el creador).';
        this.saving = false;
        return;
      }

      const updated: Match = {
        ...existing,
        title: v.title,
        club: v.club,
        city: v.city ?? '',
        court: v.court ?? '',
        level: v.level as MatchLevel,
        dateTime: matchDate.toISOString(),
        players: {
          host: v.host,
          pairA1: v.pairA1 || forcedA1,
          pairA2: v.pairA2,
          pairB1: v.pairB1,
          pairB2: v.pairB2,
        },
        notes: v.notes,
      };

      this.matchService.updateMatch(updated).subscribe({
        next: () => this.router.navigate(['/matches', id]),
        error: (e) => {
          this.error = (e as any)?.message ?? 'Error actualizando el partido';
          this.saving = false;
        },
      });
    });
  }
}
