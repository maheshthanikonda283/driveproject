import { Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';

export interface LiveEvent {
  id: string;
  type:
    | 'MES_PRODUCTION_UPDATE'
    | 'QUALITY_ALERT'
    | 'INVENTORY_CHANGE'
    | 'SHIPMENT_UPDATE'
    | 'PROJECT_RISK_UPDATE'
    | 'RMA_UPDATE'
    | 'DOCUMENT_APPROVAL'
    | 'CONNECTOR_SYNC'
    | 'NOTIFICATION';
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  isLive: boolean;
  customerId?: string | null;
  siteId?: string | null;
  payload: Record<string, unknown>;
  timestamp: string;
}

class EventBus {
  private wss: WebSocketServer | null = null;
  private sseClients: Set<Response> = new Set();
  private recentEvents: LiveEvent[] = [];

  attachWebSocketServer(wss: WebSocketServer) {
    this.wss = wss;
    wss.on('connection', (ws) => {
      ws.send(
        JSON.stringify({
          type: 'CONNECTED',
          timestamp: new Date().toISOString(),
          recentEvents: this.recentEvents.slice(0, 15),
        })
      );
    });
  }

  addSseClient(res: Response) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ type: 'CONNECTED', timestamp: new Date().toISOString() })}\n\n`);
    this.sseClients.add(res);
    res.on('close', () => {
      this.sseClients.delete(res);
    });
  }

  emit(event: LiveEvent) {
    this.recentEvents.unshift(event);
    if (this.recentEvents.length > 50) {
      this.recentEvents.pop();
    }

    const serialized = JSON.stringify(event);

    if (this.wss) {
      this.wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(serialized);
        }
      });
    }

    this.sseClients.forEach((res) => {
      res.write(`data: ${serialized}\n\n`);
    });
  }

  getRecentEvents(): LiveEvent[] {
    return this.recentEvents;
  }
}

export const eventBus = new EventBus();
