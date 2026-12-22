// "Escreva para…": o e-mail da agência quando ele existe (SITE.email) ou, sem ele, a mensagem pelo próprio site.
import { Link } from "~/components/Elo";
import { SITE } from "~/lib/site";

export function FalarCom() {
  if (SITE.email)
    return (
      <a href={`mailto:${SITE.email}`} className="ligacao break-all">
        {SITE.email}
      </a>
    );
  return (
    <Link to="/ajuda#pessoa" className="ligacao">
      a nossa equipe pelo site
    </Link>
  );
}
