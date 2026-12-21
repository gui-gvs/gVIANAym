/**
 * Formas das respostas da API de conta e sessões. Compartilhadas entre
 * servidor e interface (AGENTS §7): a interface não importa de `modules/`.
 */

export interface AccountView {
  id: string;
  fullName: string;
  username: string;
  email: string;
  emailVerified: boolean;
  birthDate: string;
  cpfMasked: string;
  status: "active" | "pending_deletion";
  deletionRequestedAt: string | null;
  deletionDeadline: string | null;
  roles: string[];
  notificationsEnabled: boolean;
  accessibility: Record<string, boolean>;
}

export interface SessionView {
  id: string;
  createdAt: string;
  expiresAt: string;
  userAgent: string | null;
  current: boolean;
}

export interface SessionsView {
  sessions: SessionView[];
}

/** Mensagem da caixa de entrada simulada (modo demo, ADR-0014). */
export interface DemoMessageView {
  id: string;
  subject: string;
  body: string;
  createdAt: string;
}

export interface DemoMailboxView {
  messages: DemoMessageView[];
}
