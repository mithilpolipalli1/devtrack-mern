import mongoose from 'mongoose';
import { connectDatabase } from './config/db.js';
import { app } from './app.js';

try {
  await connectDatabase();
  app.listen(3000, '127.0.0.1', async error => {
    if (error) {
      console.error('Cannot start HTTP listener');
      await mongoose.disconnect();
      process.exitCode = 1;
    } else console.log('DevTrack listening at http://127.0.0.1:3000');
  });
} catch {
  console.error('Database startup failed. Check local configuration and MongoDB availability.');
  await mongoose.disconnect();
  process.exitCode = 1;
}
