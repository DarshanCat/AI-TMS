import { EmailPayload, EmailProvider, SendEmailResult } from "./types";

// ============================================================================
// 1. GMAIL API PROVIDER (OAuth 2.0 via Native Node.js fetch)
// ============================================================================
class GmailApiProvider implements EmailProvider {
  name = "gmail-api";
  private clientId: string;
  private clientSecret: string;
  private refreshToken: string;
  private senderEmail: string;
  private fromName: string;
  private replyTo?: string;

  private cachedAccessToken: string | null = null;
  private tokenExpiresAt: number = 0;

  constructor() {
    this.clientId = process.env.GMAIL_CLIENT_ID || "";
    this.clientSecret = process.env.GMAIL_CLIENT_SECRET || "";
    this.refreshToken = process.env.GMAIL_REFRESH_TOKEN || "";
    this.senderEmail = process.env.GMAIL_SENDER_EMAIL || "";
    this.fromName = process.env.TMS_NOTIFICATION_FROM_NAME || "VSPL AI-TMS";
    this.replyTo = process.env.TMS_NOTIFICATION_REPLY_TO;
  }

  isConfigured(): boolean {
    return !!(this.clientId && this.clientSecret && this.refreshToken && this.senderEmail);
  }

  private async getAccessToken(): Promise<string> {
    const now = Date.now();
    if (this.cachedAccessToken && this.tokenExpiresAt > now + 60000) {
      return this.cachedAccessToken;
    }

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: this.refreshToken,
        grant_type: "refresh_token",
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(`Gmail OAuth token exchange failed: ${tokenData.error_description || tokenData.error || tokenRes.statusText}`);
    }

    this.cachedAccessToken = tokenData.access_token as string;
    this.tokenExpiresAt = now + (tokenData.expires_in || 3600) * 1000;
    return this.cachedAccessToken;
  }

  private buildRfc2822Message(payload: EmailPayload): string {
    const boundary = "====_TMS_BOUNDARY_" + Date.now() + "_====";
    const toHeader = Array.isArray(payload.to) ? payload.to.join(", ") : payload.to;
    const ccHeader = payload.cc ? (Array.isArray(payload.cc) ? payload.cc.join(", ") : payload.cc) : "";

    const headers: string[] = [
      `From: =?UTF-8?B?${Buffer.from(this.fromName).toString("base64")}?= <${this.senderEmail}>`,
      `To: ${toHeader}`,
      `Subject: =?UTF-8?B?${Buffer.from(payload.subject).toString("base64")}?=`,
      `MIME-Version: 1.0`,
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${Date.now()}.${Math.random().toString(36).substring(2)}@tms.vijayspheroidals.in>`,
    ];

    if (ccHeader) {
      headers.push(`Cc: ${ccHeader}`);
    }
    if (this.replyTo) {
      headers.push(`Reply-To: ${this.replyTo}`);
    }

    headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"\r\n`);

    const bodyParts = [
      `--${boundary}`,
      `Content-Type: text/plain; charset=UTF-8`,
      `Content-Transfer-Encoding: base64\r\n`,
      Buffer.from(payload.text).toString("base64"),
      `--${boundary}`,
      `Content-Type: text/html; charset=UTF-8`,
      `Content-Transfer-Encoding: base64\r\n`,
      Buffer.from(payload.html).toString("base64"),
      `--${boundary}--`,
    ];

    return headers.join("\r\n") + "\r\n" + bodyParts.join("\r\n");
  }

  async sendEmail(payload: EmailPayload): Promise<SendEmailResult> {
    if (!this.isConfigured()) {
      return {
        success: false,
        error: "Gmail API is not fully configured (missing CLIENT_ID, CLIENT_SECRET, REFRESH_TOKEN, or SENDER_EMAIL).",
      };
    }

    try {
      const accessToken = await this.getAccessToken();
      const rfc2822 = this.buildRfc2822Message(payload);
      const rawBase64Url = Buffer.from(rfc2822).toString("base64url");

      const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ raw: rawBase64Url }),
      });

      const data = await res.json();
      if (!res.ok) {
        const errMsg = data.error?.message || `Gmail API returned ${res.status}`;
        return { success: false, error: errMsg };
      }

      return {
        success: true,
        messageId: data.id,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || "Failed to send message via Gmail API",
      };
    }
  }
}

// ============================================================================
// 2. MOCK EMAIL PROVIDER (For Testing, Disabled Mode & Local Development)
// ============================================================================
export class MockEmailProvider implements EmailProvider {
  name = "mock";
  public sentMessages: EmailPayload[] = [];

  async sendEmail(payload: EmailPayload): Promise<SendEmailResult> {
    this.sentMessages.push(payload);
    return {
      success: true,
      messageId: `mock-msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    };
  }

  clear(): void {
    this.sentMessages = [];
  }
}

// ============================================================================
// 3. PROVIDER FACTORY
// ============================================================================
let activeProvider: EmailProvider | null = null;

export function getEmailProvider(): EmailProvider {
  if (activeProvider) {
    return activeProvider;
  }

  const providerType = (process.env.TMS_EMAIL_PROVIDER || process.env.EMAIL_PROVIDER || "mock").toLowerCase();
  if (providerType === "gmail") {
    activeProvider = new GmailApiProvider();
  } else {
    activeProvider = new MockEmailProvider();
  }

  return activeProvider;
}

export function setTestEmailProvider(provider: EmailProvider | null): void {
  activeProvider = provider;
}
