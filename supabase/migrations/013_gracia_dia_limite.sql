-- El día límite todavía es de gracia: el mes en curso se exige desde el día siguiente.
create or replace function public.alumno_al_dia(p_alumno uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  a record;
  v_hoy date := (now() at time zone 'America/Bogota')::date;
  v_dia int := extract(day from (now() at time zone 'America/Bogota'))::int;
  v_limite int;
  v_mes_ref text;
  v_mes_ingreso text;
  v_monto numeric;
  v_pagado numeric;
  v_estado text;
  v_cuotas int;
begin
  select al.modalidad_pago, al.acceso_manual, al.fecha_ingreso, al.created_at, al.grupo_id
    into a
    from public.alumno al where al.id = p_alumno;
  if not found then return false; end if;

  if a.acceso_manual = 'activo' then return true; end if;
  if a.acceso_manual = 'suspendido' then return false; end if;
  if a.modalidad_pago = 'becado' then return true; end if;

  select g.dia_limite_pago into v_limite from public.grupo g where g.id = a.grupo_id;
  v_limite := coalesce(v_limite, 5);

  if v_dia > v_limite then
    v_mes_ref := to_char(v_hoy, 'YYYY-MM');
  else
    v_mes_ref := to_char(v_hoy - interval '1 month', 'YYYY-MM');
  end if;

  v_mes_ingreso := to_char(coalesce(a.fecha_ingreso, a.created_at::date), 'YYYY-MM');
  if v_mes_ingreso > v_mes_ref then return true; end if;

  select p.monto, p.monto_pagado, p.estado into v_monto, v_pagado, v_estado
    from public.pago p
    where p.alumno_id = p_alumno and p.mes = v_mes_ref;
  if not found then return false; end if;
  if v_estado = 'pagado' then return true; end if;

  if a.modalidad_pago = 'semanal' and v_monto > 0 then
    if v_mes_ref = to_char(v_hoy, 'YYYY-MM') then
      v_cuotas := least(4, ceil(v_dia / 7.0)::int);
    else
      v_cuotas := 4;
    end if;
    return coalesce(v_pagado, 0) >= v_monto * v_cuotas / 4.0;
  end if;

  return false;
end;
$$;
