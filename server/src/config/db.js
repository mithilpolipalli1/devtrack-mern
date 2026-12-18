import Issue from '../models/Issue.js';
import mongoose from 'mongoose';

mongoose.set('bufferCommands', false);

export async function connectDatabase() {
  const testing = process.env.NODE_ENV === 'test';
  const name = testing ? 'devtrack_test' : 'devtrack';
  const uri = testing ? process.env.TEST_MONGODB_URI : process.env.MONGODB_URI;
  if (uri !== 'mongodb://127.0.0.1:27017/' + name) {
    throw new Error('Expected dedicated loopback database configuration');
  }
  await mongoose.connect(uri, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 3000, socketTimeoutMS: 5000 });
  const db = mongoose.connection.db;
  if (db.databaseName !== name || (await db.command({ ping: 1 })).ok !== 1) {
    throw new Error('Database check failed');
  }
  await db.collection(Issue.collection.name).createIndex({ submissionKey: 1 }, { unique: true, sparse: true });
  return db;
}
