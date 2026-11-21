export type NotificationEventType =
  | "PR_SUBMITTED"
  | "PR_APPROVED"
  | "PR_REJECTED"
  | "PO_SUBMITTED_FOR_APPROVAL"
  | "PO_APPROVED"
  | "PO_REJECTED"
  | "PO_REMINDER"
  | "ORDER_PLACED"
  | "GOODS_RECEIVED"
  | "PAYMENT_COMPLETED"
  | "QA_COMPLETED"
  | "QA_REJECTED"
  | "ENGRAVING_COMPLETED"
  | "MASTER_INWARD_COMPLETED"
  | "TEST_EMAIL";

export type DeliveryStatus = "PENDING" | "SENT" | "FAILED" | "RETRYING" | "SKIPPED";

export interface EmailPayload {
  to: string | string[];
  cc?: string | string[];
  subject: string;
  html: string;
  text: string;
  metadata?: Record<string, any>;
}

export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface EmailProvider {
  name: string;
  sendEmail(payload: EmailPayload): Promise<SendEmailResult>;
}

export interface NotificationEventRow {
  id: number;
  event_type: NotificationEventType;
  entity_type: "PR" | "PO" | "GRN" | "QA" | "ENGRAVING" | "SYSTEM";
  entity_id: string;
  idempotency_key: string;
  payload: Record<string, any>;
  status: "PENDING" | "PROCESSED" | "FAILED";
  created_at: string;
  processed_at?: string | null;
}

export interface NotificationDeliveryRow {
  id: number;
  event_id: number;
  idempotency_key: string;
  recipient_email: string;
  recipient_role?: string | null;
  cc_emails: string[];
  subject: string;
  status: DeliveryStatus;
  attempt_count: number;
  max_attempts: number;
  next_attempt_at: string | null;
  last_attempt_at: string | null;
  sent_at: string | null;
  provider_message_id?: string | null;
  last_error?: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationSettingsRow {
  event_type: NotificationEventType;
  enabled: boolean;
  primary_roles: string[];
  specific_recipients: string[];
  cc_recipients: string[];
  description?: string;
  updated_by?: string;
  updated_at: string;
}
