/**
 * The teacher's WhatsApp number, for sending sentence answers: digits only, with the
 * country code and without the leading 0 (050-123-4567 → "972501234567").
 * Empty: WhatsApp opens and asks which chat to send to.
 */
export const TEACHER_WHATSAPP = "";

/** A link that opens WhatsApp with `text` ready to send to the teacher */
export const whatsappUrl = (text: string, phone = TEACHER_WHATSAPP) =>
  `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
