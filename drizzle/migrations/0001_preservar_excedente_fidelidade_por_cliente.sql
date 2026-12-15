ALTER TABLE public.clientes ADD COLUMN fidelidade_preservar_excedente boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.resgatar_fidelidade_cliente(cli_id integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
    UPDATE public.clientes
    SET reservas_concluidas = CASE WHEN fidelidade_preservar_excedente THEN reservas_concluidas - 10 ELSE 0 END,
        pontos_fidelidade = CASE WHEN fidelidade_preservar_excedente THEN (reservas_concluidas - 10) * 10 ELSE 0 END
    WHERE id = cli_id AND reservas_concluidas >= 10;
    RETURN FOUND;
END;
$function$;