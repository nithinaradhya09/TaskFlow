const mongoose = require('mongoose');

const connectDB = async (uri) => {
  const mongoUri = uri || process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is not defined in environment variables');
  }
  const conn = await mongoose.connect(mongoUri, {
    driverInfo: { name: 'TaskFlow', version: '1.0.0' },
  });
  if (process.env.NODE_ENV !== 'test') {
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  }
  return conn;
};

module.exports = connectDB;