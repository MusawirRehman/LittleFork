import mongoose from 'mongoose';

let connectPromise;

export async function connectDatabase() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required. Copy backend/.env.example to backend/.env and add your Atlas URI.');
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!connectPromise) {
    mongoose.set('strictQuery', true);
    connectPromise = mongoose
      .connect(process.env.MONGODB_URI, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
        maxPoolSize: 10,
        minPoolSize: 2,
        appName: 'littlefolk-commerce',
      })
      .then(conn => {
        console.info('MongoDB connected');
        return conn;
      })
      .catch(error => {
        connectPromise = null;
        throw error;
      });
  }
  return connectPromise;
}
