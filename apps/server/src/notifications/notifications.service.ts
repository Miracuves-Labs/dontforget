import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import http2 from 'node:http2';
import { sign } from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.service';

/**
 * APNs JWT provider token. Reusable until ~5 min before the documented 1-hour
 * expiry. Regenerated lazily on first send of each server lifetime and on
 * expiry, so misconfigured deployments (no key set) still boot.
 */
interface ApnsProviderToken {
  jwt: string;
  expiresAt: number; // epoch ms
}

interface PushDevice {
  // Prisma returns pushToken as `string | null` even when we filter nulls in
  // the WHERE; the runtime guard in sendPush rejects null before dispatch.
  pushToken: string | null;
  platform: string | null;
}

interface ApnsConfig {
  readonly teamId: string;
  readonly keyId: string;
  readonly privateKey: string; // PEM-encoded .p8 contents
  readonly bundleId: string;
  /** Use the production gateway unless explicitly overridden for dev certs. */
  readonly useSandbox: boolean;
}

const APNS_HOST_BY_MODE = {
  production: 'api.push.apple.com',
  sandbox: 'api.sandbox.push.apple.com',
} as const;

const APNS_JWT_TTL_MS = 50 * 60 * 1000; // 50 min — refresh before 60-min ceiling

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly pushEnabled: boolean;
  private readonly fcmServerKey: string | undefined;
  private readonly apnsConfig: ApnsConfig | null;
  private apnsToken: ApnsProviderToken | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.pushEnabled = config.get<string>('PUSH_ENABLED') === 'true';
    this.fcmServerKey = config.get<string>('FCM_SERVER_KEY');
    this.apnsConfig = this.resolveApnsConfig(config);
  }

  async sendPush(userId: string, title: string, body: string): Promise<void> {
    let devices: PushDevice[];
    try {
      devices = await this.prisma.device.findMany({
        where: { userId, pushToken: { not: null } },
        select: { pushToken: true, platform: true },
      });
    } catch (err) {
      this.logger.error(`Failed to fetch devices for user ${userId}`, err);
      return;
    }

    const validDevices = devices.filter(
      (d): d is PushDevice & { pushToken: string } => d.pushToken !== null,
    );

    await Promise.allSettled(
      validDevices.map((d) => this.sendToDevice(d.pushToken, d.platform, title, body)),
    );
  }

  private async sendToDevice(
    pushToken: string,
    platform: string | null,
    title: string,
    body: string,
  ): Promise<void> {
    try {
      if (platform === 'ios') {
        await this.sendApns(pushToken, title, body);
      } else {
        await this.sendFcm(pushToken, title, body);
      }
    } catch (err) {
      this.logger.error(`Push failed for token ${pushToken}`, err);
    }
  }

  private async sendApns(pushToken: string, title: string, body: string): Promise<void> {
    const config = this.apnsConfig;
    if (!config) {
      // Not configured — log once so ops can spot misconfigurations, but never
      // crash the call site (sync, notifications, etc. depend on this).
      this.logger.warn(
        `APNS not configured (APNS_TEAM_ID/APNS_KEY_ID/APNS_PRIVATE_KEY missing). ` +
          `Dropping push to ${pushToken}: ${title} - ${body}`,
      );
      return;
    }

    const host = config.useSandbox ? APNS_HOST_BY_MODE.sandbox : APNS_HOST_BY_MODE.production;
    const path = `/3/device/${pushToken}`;
    const jwt = this.currentApnsJwt(config);

    const payload = JSON.stringify({
      aps: {
        alert: { title, body },
        'mutable-content': 1,
        sound: 'default',
      },
    });

    // Promise.withResolvers landed in TS 5.4 lib.es2024.promise.d.ts; this
    // project targets ES2017. Emulate the executor form on the http2 stream
    // since http2 is event-driven and cannot be cleanly awaited otherwise.
    return new Promise<void>((resolve, reject) => {
      const client = http2.connect(`https://${host}`);
      const request = client.request({
        ':method': 'POST',
        ':path': path,
        'apns-topic': config.bundleId,
        'apns-push-type': 'alert',
        authorization: `bearer ${jwt}`,
        'content-type': 'application/json',
      });
      request.write(payload);
      request.end();

      let responseBody = '';
      request.setEncoding('utf8');
      request.on('data', (chunk: string) => {
        responseBody += chunk;
      });
      request.on('response', (headers) => {
        const status = headers[':status'];
        client.close();
        if (status !== undefined && status >= 200 && status < 300) {
          resolve();
        } else {
          reject(
            new Error(`APNS rejected ${pushToken}: HTTP ${status} ${responseBody}`),
          );
        }
      });
      request.on('error', (err) => {
        client.close();
        reject(err);
      });
      // http2 client socket errors (DNS, TLS) surface here, not on the request.
      client.on('error', (err) => {
        reject(new Error(`APNS transport error: ${err.message}`));
      });
    });
  }

  private async sendFcm(pushToken: string, title: string, body: string): Promise<void> {
    if (!this.pushEnabled || !this.fcmServerKey) {
      this.logger.debug(`Would send FCM push to ${pushToken}: ${title} - ${body}`);
      return;
    }

    const response = await fetch('https://fcm.googleapis.com/fcm/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `key=${this.fcmServerKey}`,
      },
      body: JSON.stringify({ to: pushToken, notification: { title, body } }),
    });

    if (!response.ok) {
      const text = await response.text();
      this.logger.error(`FCM error for ${pushToken}: ${response.status} ${text}`);
    }
  }

  /**
   * Resolve the APNS configuration from env. Returns null when any required
   * value is missing so the rest of the service stays callable in dev.
   */
  private resolveApnsConfig(config: ConfigService): ApnsConfig | null {
    const teamId = config.get<string>('APNS_TEAM_ID');
    const keyId = config.get<string>('APNS_KEY_ID');
    const privateKey = config.get<string>('APNS_PRIVATE_KEY');
    const bundleId = config.get<string>('APNS_BUNDLE_ID') ?? 'com.dontforget.app';
    const useSandbox = config.get<string>('APNS_USE_SANDBOX') === 'true';

    if (!teamId || !keyId || !privateKey) {
      return null;
    }

    return { teamId, keyId, privateKey, bundleId, useSandbox };
  }

  private currentApnsJwt(config: ApnsConfig): string {
    const now = Date.now();
    if (this.apnsToken && this.apnsToken.expiresAt > now) {
      return this.apnsToken.jwt;
    }

    const jwt = sign(
      { iss: config.teamId, iat: Math.floor(now / 1000) },
      config.privateKey,
      { algorithm: 'ES256', keyid: config.keyId },
    );

    this.apnsToken = { jwt, expiresAt: now + APNS_JWT_TTL_MS };
    return jwt;
  }
}
