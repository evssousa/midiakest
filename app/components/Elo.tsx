// Links internos do site: a troca de página acontece com o corte inclinado da logo (View Transitions, em app.css).
// Navegador sem suporte troca de página normalmente.
import { Link as L, NavLink as N, type LinkProps, type NavLinkProps } from "react-router";

export const Link = (p: LinkProps) => <L viewTransition {...p} />;
export const NavLink = (p: NavLinkProps) => <N viewTransition {...p} />;
