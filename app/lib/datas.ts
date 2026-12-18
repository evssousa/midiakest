const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", ...o });
const dia = fmt({ day: "2-digit", month: "2-digit", year: "numeric" });
const completo = fmt({ dateStyle: "long", timeStyle: "short" });

/** Datas sempre no horário de Brasília. */
export const data = (iso: string) => dia.format(new Date(iso));
export const dataHora = (iso: string) => completo.format(new Date(iso));
