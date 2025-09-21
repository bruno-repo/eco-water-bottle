import mongoose from 'mongoose';

export const connectDB = async (): Promise<void> => {
  try {
    const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/eco-water-bottle';
    
    // Check if MongoDB is available
    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 3000, // 3 second timeout
    });
    
    console.log('✅ MongoDB connected successfully');
    
    // Handle connection events
    mongoose.connection.on('error', (err) => {
      console.error('MongoDB connection error:', err);
    });
    
    mongoose.connection.on('disconnected', () => {
      console.log('MongoDB disconnected');
    });
    
    // Graceful shutdown
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      console.log('MongoDB connection closed through app termination');
      process.exit(0);
    });
    
  } catch (error) {
    console.warn('⚠️ MongoDB connection failed, continuing without database:', error instanceof Error ? error.message : String(error));
    console.log('📝 Note: Some features may not work without MongoDB');
  }
};