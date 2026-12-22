import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { ChatPanel } from "@/ui/patterns/messaging/chat-panel";
import { StudentNotesSection } from "@/ui/patterns/messaging/notes-section";

export default function StudentMessagesPage() {
  return (
    <PageShell
      title="Mensagens"
      description="Converse com seus personais e veja os avisos deles."
      wide
    >
      <div className="flex flex-col gap-8">
        <ChatPanel mode="student" />
        <StudentNotesSection />
      </div>
    </PageShell>
  );
}
