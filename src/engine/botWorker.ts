import { chooseBotMove } from './chessBot';
import { classifyMoveChessCom } from './moveAnalyzer';
import { BotEngineConfig } from '../types/chess';

type WorkerRequest =
  | {
      type?: 'botMove';
      requestId: number;
      fen: string;
      config: BotEngineConfig;
    }
  | {
      type: 'analyzeMove';
      requestId: number;
      fenBefore: string;
      playedSan: string;
      moverColor: 'w' | 'b';
      ply: number;
      moveNumber: number;
      maxTimeMs?: number;
    };

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const data = event.data;
  if (data.type === 'analyzeMove') {
    const analysis = classifyMoveChessCom({
      fenBefore: data.fenBefore,
      playedSan: data.playedSan,
      moverColor: data.moverColor,
      ply: data.ply,
      moveNumber: data.moveNumber,
      maxTimeMs: data.maxTimeMs,
    });
    self.postMessage({ type: 'analyzeMove', requestId: data.requestId, analysis });
    return;
  }

  const result = chooseBotMove(data.fen, data.config);
  self.postMessage({ type: 'botMove', requestId: data.requestId, result });
};
