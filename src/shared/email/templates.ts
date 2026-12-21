import type { VerificationPurpose } from "@/shared/security/tokens";
import type { OutgoingMessage } from "@/shared/email/mailer";

/**
 * Mensagens de verificação em português. O código aparece no texto do e-mail,
 * que é o único canal permitido para entregá-lo (ADR-0008).
 */

const subjects: Record<VerificationPurpose, string> = {
  email: "Confirme seu e-mail no gVIANAym",
  password_reset: "Código para redefinir sua senha no gVIANAym",
  email_change: "Confirme o novo e-mail da sua conta gVIANAym",
};

const intros: Record<VerificationPurpose, string> = {
  email: "Use o código abaixo para confirmar seu e-mail:",
  password_reset: "Use o código abaixo para redefinir sua senha:",
  email_change: "Use o código abaixo para confirmar este endereço na sua conta:",
};

export function verificationMessage(
  purpose: VerificationPurpose,
  to: string,
  code: string,
): OutgoingMessage {
  return {
    to,
    subject: subjects[purpose],
    text: [
      intros[purpose],
      "",
      code,
      "",
      "O código vale por 10 minutos. Se você não fez esta solicitação, ignore este e-mail.",
    ].join("\n"),
  };
}
