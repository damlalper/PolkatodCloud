import { WebSocket, WebSocketServer } from 'ws';
import { Server as HttpServer } from 'http';
import { WebSocketMessage } from '../types';
import logger from '../config/logger';

export class WebSocketService {
  private wss: WebSocketServer | null = null;
  private clients: Set<WebSocket> = new Set();

  initialize(server: HttpServer): void {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws: WebSocket) => {
      logger.info('New WebSocket client connected');
      this.clients.add(ws);

      ws.on('message', (message: string) => {
        try {
          const data = JSON.parse(message.toString());
          this.handleClientMessage(ws, data);
        } catch (error) {
          logger.error('Error parsing WebSocket message:', error);
        }
      });

      ws.on('close', () => {
        logger.info('WebSocket client disconnected');
        this.clients.delete(ws);
      });

      ws.on('error', (error) => {
        logger.error('WebSocket error:', error);
        this.clients.delete(ws);
      });

      // Send initial connection success message
      ws.send(JSON.stringify({ type: 'connection', status: 'connected' }));
    });

    logger.info('WebSocket server initialized');
  }

  private handleClientMessage(ws: WebSocket, data: any): void {
    // Handle client requests (e.g., subscribe to specific nodes)
    if (data.type === 'subscribe' && data.nodeId) {
      logger.info(`Client subscribed to node: ${data.nodeId}`);
      // Store subscription info (in a production system)
    }
  }

  broadcast(message: WebSocketMessage): void {
    const messageStr = JSON.stringify(message);

    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(messageStr);
        } catch (error) {
          logger.error('Error sending message to WebSocket client:', error);
        }
      }
    });
  }

  sendToClient(ws: WebSocket, message: WebSocketMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(message));
      } catch (error) {
        logger.error('Error sending message to specific client:', error);
      }
    }
  }

  getClientCount(): number {
    return this.clients.size;
  }

  close(): void {
    this.clients.forEach((client) => {
      client.close();
    });
    this.clients.clear();

    if (this.wss) {
      this.wss.close();
      logger.info('WebSocket server closed');
    }
  }
}

export default new WebSocketService();
