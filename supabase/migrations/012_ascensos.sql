-- Migración 012: camino de ascenso (requisitos por cinta y marcas por alumno)
-- Idempotente: se puede ejecutar más de una vez.

alter table public.alumno add column if not exists fecha_cinta date;

create table if not exists public.cinta_elemento (
  id uuid primary key default gen_random_uuid(),
  escuela_id uuid not null references public.escuela (id) on delete cascade,
  cinta text not null check (cinta in ('blanca', 'amarilla', 'azul', 'verde', 'roja', 'violeta')),
  nombre text not null check (length(trim(nombre)) > 0),
  orden int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_cinta_elemento_orden on public.cinta_elemento (escuela_id, cinta, orden);
create unique index if not exists uq_cinta_elemento_nombre
  on public.cinta_elemento (escuela_id, cinta, lower(trim(nombre)));

create table if not exists public.alumno_elemento (
  id uuid primary key default gen_random_uuid(),
  escuela_id uuid not null references public.escuela (id) on delete cascade,
  alumno_id uuid not null references public.alumno (id) on delete cascade,
  elemento_id uuid not null references public.cinta_elemento (id) on delete cascade,
  marcado_por uuid references public.usuario (id) on delete set null,
  fecha date not null default current_date,
  created_at timestamptz not null default now(),
  unique (alumno_id, elemento_id)
);
create index if not exists idx_alumno_elemento_escuela on public.alumno_elemento (escuela_id);
create index if not exists idx_alumno_elemento_alumno on public.alumno_elemento (alumno_id);

alter table public.cinta_elemento enable row level security;
alter table public.alumno_elemento enable row level security;

-- Los padres no tienen política: su portal lee con service-role.
drop policy if exists "cinta_elemento_admin" on public.cinta_elemento;
create policy "cinta_elemento_admin" on public.cinta_elemento
  for all using (
    public.usuario_es_admin() and escuela_id = public.usuario_escuela_id()
  )
  with check (
    public.usuario_es_admin() and escuela_id = public.usuario_escuela_id()
  );

drop policy if exists "cinta_elemento_staff_read" on public.cinta_elemento;
create policy "cinta_elemento_staff_read" on public.cinta_elemento
  for select using (
    public.usuario_es_staff() and escuela_id = public.usuario_escuela_id()
  );

drop policy if exists "alumno_elemento_staff" on public.alumno_elemento;
create policy "alumno_elemento_staff" on public.alumno_elemento
  for all using (
    public.usuario_es_staff() and escuela_id = public.usuario_escuela_id()
  )
  with check (
    public.usuario_es_staff()
    and escuela_id = public.usuario_escuela_id()
    and exists (
      select 1 from public.alumno a
      where a.id = alumno_elemento.alumno_id and a.escuela_id = alumno_elemento.escuela_id
    )
    and exists (
      select 1 from public.cinta_elemento e
      where e.id = alumno_elemento.elemento_id and e.escuela_id = alumno_elemento.escuela_id
    )
  );

-- Fecha de la cinta actual a partir de la última evaluación aprobada que la otorgó.
update public.alumno a
set fecha_cinta = (
  select max(e.fecha) from public.evaluacion e
  where e.alumno_id = a.id
    and e.escuela_id = a.escuela_id
    and e.resultado = 'apto'
    and lower(trim(e.nueva_cinta)) = lower(trim(a.nivel_cinta))
)
where a.fecha_cinta is null
  and trim(a.nivel_cinta) <> '';

notify pgrst, 'reload schema';
