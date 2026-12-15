const mongoose = require('mongoose');
const path = require('path');

let memoryServer = null;

const connectDB = async (uri) => {
  const mongoUri = uri || process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is not defined in environment variables');
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 3000,
      driverInfo: { name: 'TaskFlow', version: '1.0.0' },
    });
    if (process.env.NODE_ENV !== 'test') {
      console.log(`MongoDB Connected: ${conn.connection.host}`);
    }
    return conn;
  } catch (err) {
    if (process.env.NODE_ENV === 'development' && mongoUri.includes('127.0.0.1')) {
      console.log('Local MongoDB service not detected. Starting persistent local MongoDB binary...');
      const { MongoMemoryServer } = require('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create({
        binary: { version: '7.0.14' },
        instance: {
          dbPath: path.resolve(__dirname, '../../.mongo-data'),
          storageEngine: 'wiredTiger',
        },
      });
      const fallbackUri = memoryServer.getUri();
      const conn = await mongoose.connect(fallbackUri, {
        driverInfo: { name: 'TaskFlow', version: '1.0.0' },
      });
      console.log(`MongoDB Connected (local persistent): ${conn.connection.host}`);
      return conn;
    }
    throw err;
  }
};

module.exports = connectDB;