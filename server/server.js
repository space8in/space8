const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
require('dotenv').config();
const http = require('http');
const app = require('./app');
const { connectDB } = require('./config/db');
const { autoSeedIfEmpty } = require('./scripts/seed');

const PORT = process.env.SERVER_PORT || process.env.PORT || 5000;

const startServer = async () => {
  try {
    // 1. Connect to Database (Atlas, local, or automatic embedded)
    await connectDB();

    // 2. Auto-seed initial games, resources, admin, business hours if empty
    await autoSeedIfEmpty();

    // 3. Start HTTP server
    const server = http.createServer(app);
    server.listen(PORT, () => {
      console.log(`\n======================================================`);
      console.log(`🎱 BILLIARDS LOUNGE API SERVER STARTED`);
      console.log(`📡 URL: http://localhost:${PORT}`);
      console.log(`⚙️  Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`======================================================\n`);
    });

    // Graceful shutdown handling
    process.on('SIGTERM', () => {
      console.log('SIGTERM signal received: closing HTTP server');
      server.close(() => {
        console.log('HTTP server closed');
      });
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

