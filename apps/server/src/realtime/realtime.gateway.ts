import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

// Minimal socket typings that avoid a hard dependency on socket.io types
// at module resolution time while remaining accurate for our usage.
interface IoSocket {
  id: string;
  handshake: { auth: Record<string, unknown> };
  data: Record<string, unknown>;
  disconnect(): void;
  join(room: string): void;
}

interface IoServer {
  to(room: string): { emit(event: string, payload: unknown): void };
}

@Injectable()
@WebSocketGateway({
  cors: {
    origin: (process.env.CORS_ORIGINS ?? 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001').split(','),
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  private server!: IoServer;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(private readonly jwtService: JwtService) {}

  async handleConnection(socket: IoSocket): Promise<void> {
    try {
      const token = socket.handshake.auth?.['token'] as string | undefined;
      if (!token) {
        socket.disconnect();
        return;
      }

      const payload = await this.jwtService.verifyAsync<{ sub: string }>(token);
      socket.data['userId'] = payload.sub;
      socket.join(`user:${payload.sub}`);
      this.logger.log(`Client connected: ${socket.id} (user: ${payload.sub})`);
    } catch {
      this.logger.warn(`Unauthorized connection attempt: ${socket.id}`);
      socket.disconnect();
    }
  }

  handleDisconnect(socket: IoSocket): void {
    this.logger.log(`Client disconnected: ${socket.id}`);
  }

  broadcastToUser(userId: string, event: string, payload: unknown): void {
    this.server.to(`user:${userId}`).emit(event, payload);
  }
}
