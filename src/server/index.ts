/**
 * Crik - Server Entry Point
 * ASCII Art MMO - Game Server
 */

import { NETWORK } from '../shared/constants/index.js';
import { GameServer } from './game-server.js';

const server = new GameServer();
server.start(NETWORK.WS_PORT);

// Graceful shutdown
const shutdown = () => {
  console.log('\n[Server] Shutting down...');
  server.stop();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
