const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config();
const mongoose = require('mongoose');

let mongodInstance = null;

const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI;

    if (mongoUri && mongoUri.trim() !== '') {
      console.log(`[DB] Attempting connection to MongoDB at: ${mongoUri.replace(/:([^:@]{4})[^:@]*@/, ':****@')}`);
      const conn = await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 5000,
      });
      console.log(`[DB] MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    } else {
      console.log('[DB] No MONGODB_URI specified in environment. Starting embedded MongoDB (mongodb-memory-server)...');
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongodInstance = await MongoMemoryServer.create();
      const inMemoryUri = mongodInstance.getUri();
      console.log(`[DB] Embedded MongoDB running at: ${inMemoryUri}`);
      const conn = await mongoose.connect(inMemoryUri);
      console.log(`[DB] Connected to embedded in-memory database.`);
      return conn;
    }
  } catch (error) {
    console.error(`[DB Error] Primary connection failed: ${error.message}`);
    
    // Fallback to in-memory server if primary connection (e.g. local 27017) timed out
    if (!mongodInstance) {
      try {
        console.log('[DB] Attempting automatic fallback to embedded in-memory MongoDB...');
        const { MongoMemoryServer } = require('mongodb-memory-server');
        mongodInstance = await MongoMemoryServer.create();
        const fallbackUri = mongodInstance.getUri();
        const conn = await mongoose.connect(fallbackUri);
        console.log(`[DB] Successfully connected to fallback in-memory MongoDB: ${fallbackUri}`);
        return conn;
      } catch (fallbackErr) {
        console.error(`[DB Error] Fallback also failed: ${fallbackErr.message}`);
        throw fallbackErr;
      }
    }
    throw error;
  }
};

const disconnectDB = async () => {
  await mongoose.disconnect();
  if (mongodInstance) {
    await mongodInstance.stop();
  }
};

module.exports = { connectDB, disconnectDB };

