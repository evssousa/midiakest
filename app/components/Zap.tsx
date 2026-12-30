/** `claro`: em destaque, sobre fundo escuro. Abre o WhatsApp do cliente com a mensagem escrita. `endereco` vem de lib/zap.ts. */
export const BotaoZap = ({ endereco, children, claro, className = "" }: { endereco: string; children: string; claro?: boolean; className?: string }) => (
  <a href={endereco} target="_blank" rel="noreferrer" className={`btn ${claro ? "" : "btn-linha"} ${className}`}>
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-none stroke-current stroke-2" aria-hidden="true">
      <path d="M12 3.5a8.4 8.4 0 0 0-7.2 12.7L3.6 20.4l4.3-1.1A8.4 8.4 0 1 0 12 3.5ZM9 8.5c0 3.6 2.9 6.5 6.5 6.5" />
    </svg>
    {children}
  </a>
);
