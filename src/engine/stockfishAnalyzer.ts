import { Chess, Color } from 'chess.js';
import { AnalyzedMove } from '../types/chess';
import {
  classifyMoveChessCom,
  classifyMoveFromScores,
  getBookOpeningName,
} from './moveAnalyzer';

export type AnalysisDepthPreset = 20 | 30 | 50;

export interface AnalysisProgress {
  depth: number;
  seldepth: number;
  evalWhiteCp: number;
  phase: 'best' | 'played';
}

export interface StockfishAnalyzeParams {
  fenBefore: string;
  playedSan: string;
  moverColor: Color;
  ply: number;
  moveNumber: number;
  targetDepth: number;
  maxTimeMs: number;
  onProgress?: (progress: AnalysisProgress) => void;
}

interface PvEntry {
  moveUci: string;
  moverCp: number;
  depth: number;
  seldepth: number;
  isBound: boolean;
  isMate: boolean;
}

interface UciSearchResult {
  pv1: PvEntry | null;
  pv2: PvEntry | null;
  depth: number;
  seldepth: number;
  aborted: boolean;
}

function uciScoreToMoverCp(type: 'cp' | 'mate', value: number): number {
  if (type === 'cp') return value;
  if (value > 0) return 100000 - value * 100;
  if (value < 0) return -100000 + Math.abs(value) * 100;
  return 0;
}

function parseUciInfoLine(line: string): {
  depth: number;
  seldepth: number;
  multipv: number;
  moverCp: number;
  isMate: boolean;
  isBound: boolean;
  moveUci: string;
} | null {
  if (!line.startsWith('info ') || !line.includes(' pv ')) return null;
  const depthMatch = line.match(/\bdepth (\d+)/);
  const selMatch = line.match(/\bseldepth (\d+)/);
  const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/);
  const pvMatch = line.match(/\bpv ([a-h][1-8][a-h][1-8][qrbn]?)/);
  if (!depthMatch || !scoreMatch || !pvMatch) return null;

  const multipvMatch = line.match(/\bmultipv (\d+)/);
  const isBound = /\b(lowerbound|upperbound)\b/.test(line);
  const scoreType = scoreMatch[1] as 'cp' | 'mate';
  const scoreVal = Number(scoreMatch[2]);

  return {
    depth: Number(depthMatch[1]),
    seldepth: selMatch ? Number(selMatch[1]) : Number(depthMatch[1]),
    multipv: multipvMatch ? Number(multipvMatch[1]) : 1,
    moverCp: uciScoreToMoverCp(scoreType, scoreVal),
    isMate: scoreType === 'mate',
    isBound,
    moveUci: pvMatch[1],
  };
}

class StockfishUciClient {
  private worker: Worker | null = null;
  private initPromise: Promise<boolean> | null = null;
  private isAvailable = true;
  private activeToken = 0;
  private lineHandler: ((line: string) => void) | null = null;
  private queue: Promise<void> = Promise.resolve();
  private stopActiveFn: (() => void) | null = null;

  private ensureReady(): Promise<boolean> {
    if (!this.isAvailable) return Promise.resolve(false);
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise<boolean>((resolve) => {
      try {
        const worker = new Worker('/stockfish/stockfish-19-lite-single.js');
        let stage: 'uci' | 'ready' | 'done' = 'uci';

        const timeout = window.setTimeout(() => {
          if (stage !== 'done') {
            this.isAvailable = false;
            try {
              worker.terminate();
            } catch {
              // ignore
            }
            this.worker = null;
            resolve(false);
          }
        }, 12000);

        worker.onerror = () => {
          window.clearTimeout(timeout);
          this.isAvailable = false;
          this.worker = null;
          resolve(false);
        };

        worker.onmessage = (e: MessageEvent<string>) => {
          const line = typeof e.data === 'string' ? e.data.trim() : '';
          if (!line) return;

          if (stage === 'uci' && line === 'uciok') {
            stage = 'ready';
            worker.postMessage('setoption name Hash value 48');
            worker.postMessage('setoption name MultiPV value 2');
            worker.postMessage('isready');
            return;
          }
          if (stage === 'ready' && line === 'readyok') {
            stage = 'done';
            window.clearTimeout(timeout);
            this.worker = worker;
            resolve(true);
            return;
          }

          if (this.lineHandler) {
            this.lineHandler(line);
          }
        };

        worker.postMessage('uci');
      } catch {
        this.isAvailable = false;
        this.worker = null;
        resolve(false);
      }
    });

    return this.initPromise;
  }

  public cancelCurrent(): number {
    this.activeToken++;
    if (this.stopActiveFn) {
      this.stopActiveFn();
    }
    return this.activeToken;
  }

  public getCurrentToken(): number {
    return this.activeToken;
  }

  private runUciSearch(params: {
    fen: string;
    multiPv: number;
    targetDepth: number;
    maxTimeMs: number;
    searchMove?: string;
    token: number;
    earlyStopCheck?: (pv1: PvEntry | null, pv2: PvEntry | null) => boolean;
    onInfo?: (pv1: PvEntry | null, depth: number, seldepth: number) => void;
  }): Promise<UciSearchResult> {
    return new Promise((resolve) => {
      const worker = this.worker;
      if (!worker || params.token !== this.activeToken) {
        resolve({ pv1: null, pv2: null, depth: 0, seldepth: 0, aborted: true });
        return;
      }

      let pv1: PvEntry | null = null;
      let pv2: PvEntry | null = null;
      let maxDepth = 0;
      let maxSeldepth = 0;
      let stopped = false;
      let finished = false;
      let timerId: number | null = null;
      let hardFailTimerId: number | null = null;

      const triggerStop = () => {
        if (stopped || finished) return;
        stopped = true;
        try {
          worker.postMessage('stop');
        } catch {
          // ignore
        }
        hardFailTimerId = window.setTimeout(() => {
          if (!finished) {
            finished = true;
            this.lineHandler = null;
            this.stopActiveFn = null;
            resolve({
              pv1,
              pv2,
              depth: maxDepth,
              seldepth: maxSeldepth,
              aborted: params.token !== this.activeToken,
            });
          }
        }, 700);
      };

      this.stopActiveFn = triggerStop;

      const finish = () => {
        if (finished) return;
        finished = true;
        if (timerId !== null) window.clearTimeout(timerId);
        if (hardFailTimerId !== null) window.clearTimeout(hardFailTimerId);
        this.lineHandler = null;
        this.stopActiveFn = null;
        resolve({
          pv1,
          pv2,
          depth: maxDepth,
          seldepth: maxSeldepth,
          aborted: params.token !== this.activeToken,
        });
      };

      let readySent = false;
      this.lineHandler = (line: string) => {
        if (!readySent && line === 'readyok') {
          readySent = true;
          if (params.token !== this.activeToken) {
            finish();
            return;
          }
          worker.postMessage(`position fen ${params.fen}`);
          const goCmd = params.searchMove
            ? `go depth ${params.targetDepth} searchmoves ${params.searchMove}`
            : `go depth ${params.targetDepth}`;
          worker.postMessage(goCmd);
          timerId = window.setTimeout(triggerStop, params.maxTimeMs);
          return;
        }

        if (!readySent) return;

        if (line.startsWith('bestmove')) {
          finish();
          return;
        }

        const parsed = parseUciInfoLine(line);
        if (!parsed) return;

        if (parsed.depth > maxDepth) maxDepth = parsed.depth;
        if (parsed.seldepth > maxSeldepth) maxSeldepth = parsed.seldepth;

        const entry: PvEntry = {
          moveUci: parsed.moveUci,
          moverCp: parsed.moverCp,
          depth: parsed.depth,
          seldepth: parsed.seldepth,
          isBound: parsed.isBound,
          isMate: parsed.isMate,
        };

        if (parsed.multipv === 1) {
          if (!parsed.isBound || !pv1 || parsed.depth > pv1.depth) {
            pv1 = entry;
          }
          if (params.onInfo) {
            params.onInfo(pv1, maxDepth, maxSeldepth);
          }
        } else if (parsed.multipv === 2) {
          if (!parsed.isBound || !pv2 || parsed.depth > pv2.depth) {
            pv2 = entry;
          }
        }

        if (
          !stopped &&
          params.earlyStopCheck &&
          params.earlyStopCheck(pv1, pv2)
        ) {
          triggerStop();
        }
      };

      worker.postMessage(`setoption name MultiPV value ${params.multiPv}`);
      worker.postMessage('isready');
    });
  }

  public analyzeMove(params: StockfishAnalyzeParams): Promise<AnalyzedMove | null> {
    const token = this.cancelCurrent();

    const task = this.queue.then(async (): Promise<AnalyzedMove | null> => {
      if (token !== this.activeToken) return null;

      const ready = await this.ensureReady();
      if (!ready || !this.worker) {
        return classifyMoveChessCom({
          fenBefore: params.fenBefore,
          playedSan: params.playedSan,
          moverColor: params.moverColor,
          ply: params.ply,
          moveNumber: params.moveNumber,
          maxTimeMs: Math.min(1200, params.maxTimeMs),
        });
      }
      if (token !== this.activeToken) return null;

      const beforeChess = new Chess(params.fenBefore);
      const legalMoves = beforeChess.moves({ verbose: true });
      const afterChess = new Chess(params.fenBefore);
      const playedMoveObj = afterChess.move(params.playedSan);
      if (!playedMoveObj) {
        throw new Error(`Invalid SAN move "${params.playedSan}"`);
      }

      const playedUci = `${playedMoveObj.from}${playedMoveObj.to}${playedMoveObj.promotion ?? ''}`;
      const toWhiteCp = (moverCp: number) =>
        params.moverColor === 'w' ? moverCp : -moverCp;

      // Instant checkmate on board
      if (afterChess.isCheckmate()) {
        return classifyMoveFromScores({
          fenBefore: params.fenBefore,
          playedSan: params.playedSan,
          moverColor: params.moverColor,
          ply: params.ply,
          moveNumber: params.moveNumber,
          bestFrom: playedMoveObj.from,
          bestTo: playedMoveObj.to,
          bestPromo: playedMoveObj.promotion,
          bestMoverCp: 99900,
          secondBestMoverCp: null,
          playedMoverCp: 99900,
          legalMoveCount: legalMoves.length,
          depth: 1,
          seldepth: 1,
        });
      }

      // Fast eval for Book or Forced moves
      const isForced = legalMoves.length === 1;
      const isBook = Boolean(getBookOpeningName(params.fenBefore, params.playedSan));
      if (isForced || isBook) {
        const quick = await this.runUciSearch({
          fen: params.fenBefore,
          multiPv: 1,
          targetDepth: 14,
          maxTimeMs: 320,
          searchMove: isBook ? playedUci : undefined,
          token,
        });
        if (token !== this.activeToken) return null;
        const cp = quick.pv1?.moverCp ?? 15;
        return classifyMoveFromScores({
          fenBefore: params.fenBefore,
          playedSan: params.playedSan,
          moverColor: params.moverColor,
          ply: params.ply,
          moveNumber: params.moveNumber,
          bestFrom: playedMoveObj.from,
          bestTo: playedMoveObj.to,
          bestPromo: playedMoveObj.promotion,
          bestMoverCp: cp,
          secondBestMoverCp: null,
          playedMoverCp: cp,
          legalMoveCount: legalMoves.length,
          depth: quick.depth || 14,
          seldepth: quick.seldepth || 14,
        });
      }

      // Phase 1: Search fenBefore with MultiPV 2 (best + 2nd best)
      const phase1Budget = Math.max(400, Math.round(params.maxTimeMs * 0.65));
      const phase2Budget = Math.max(300, Math.round(params.maxTimeMs * 0.35));

      const p1 = await this.runUciSearch({
        fen: params.fenBefore,
        multiPv: legalMoves.length > 1 ? 2 : 1,
        targetDepth: params.targetDepth,
        maxTimeMs: phase1Budget,
        token,
        earlyStopCheck: (pv1, pv2) => {
          if (!pv1 || pv1.depth < 14) return false;
          // If pv1 is a forced mate and played move IS pv1 (or pv2 is settled & not mate), stop early
          if (
            pv1.isMate &&
            pv1.moverCp > 50000 &&
            pv1.moveUci === playedUci &&
            (!pv2 || pv2.depth >= 12)
          ) {
            return true;
          }
          return false;
        },
        onInfo: (pv1, depth, seldepth) => {
          if (params.onProgress && pv1) {
            params.onProgress({
              depth,
              seldepth,
              evalWhiteCp: toWhiteCp(pv1.moverCp),
              phase: 'best',
            });
          }
        },
      });

      if (token !== this.activeToken || !p1.pv1) return null;

      const bestUci = p1.pv1.moveUci;
      const bestFrom = bestUci.slice(0, 2);
      const bestTo = bestUci.slice(2, 4);
      const bestPromo = bestUci.length > 4 ? bestUci[4] : undefined;
      const bestMoverCp = p1.pv1.moverCp;
      const secondBestMoverCp = p1.pv2 ? p1.pv2.moverCp : null;

      let playedMoverCp: number;
      let finalDepth = p1.depth;
      let finalSeldepth = p1.seldepth;

      if (playedUci === bestUci) {
        playedMoverCp = bestMoverCp;
      } else if (p1.pv2 && playedUci === p1.pv2.moveUci) {
        playedMoverCp = p1.pv2.moverCp;
      } else {
        // Phase 2: Evaluate the exact played move using warm TT + searchmoves
        const p2 = await this.runUciSearch({
          fen: params.fenBefore,
          multiPv: 1,
          targetDepth: params.targetDepth,
          maxTimeMs: phase2Budget,
          searchMove: playedUci,
          token,
          onInfo: (pv1, depth, seldepth) => {
            if (params.onProgress && pv1) {
              params.onProgress({
                depth,
                seldepth,
                evalWhiteCp: toWhiteCp(pv1.moverCp),
                phase: 'played',
              });
            }
          },
        });
        if (token !== this.activeToken) return null;
        playedMoverCp = p2.pv1 ? p2.pv1.moverCp : bestMoverCp;
        finalDepth = Math.min(finalDepth, p2.depth || finalDepth);
        finalSeldepth = Math.max(finalSeldepth, p2.seldepth || finalSeldepth);
      }

      return classifyMoveFromScores({
        fenBefore: params.fenBefore,
        playedSan: params.playedSan,
        moverColor: params.moverColor,
        ply: params.ply,
        moveNumber: params.moveNumber,
        bestFrom,
        bestTo,
        bestPromo,
        bestMoverCp,
        secondBestMoverCp,
        playedMoverCp,
        legalMoveCount: legalMoves.length,
        depth: finalDepth,
        seldepth: finalSeldepth,
      });
    });

    this.queue = task.then(
      () => undefined,
      () => undefined
    );

    return task;
  }
}

export const stockfishAnalyzer = new StockfishUciClient();
