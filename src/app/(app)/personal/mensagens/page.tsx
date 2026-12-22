import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { ChatPanel } from "@/ui/patterns/messaging/chat-panel";

export default function TrainerMessagesPage() {
  return (
    <PageShell
      title="Mensagens"
      description="Converse com os alunos que têm vínculo ativo com você."
      wide
    >
      <ChatPanel mode="trainer" />
    </PageShell>
  );
}
