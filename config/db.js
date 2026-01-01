import mongoose from "mongoose";

// Global variable to cache the database connection
let cachedConnection = null;

const connectDB = async () => {
  // If we already have a cached connection, return it
  if (cachedConnection && mongoose.connection.readyState === 1) {
    console.log("✅ Using cached MongoDB connection");
    return cachedConnection;
  }

  try {
    // Create new connection
    const connection = await mongoose.connect(process.env.MONGO_URI, {
      bufferCommands: false, // Disable mongoose buffering for serverless
      maxPoolSize: 1, // Limit connection pool for serverless
    });
    
    cachedConnection = connection;
    console.log("✅ New MongoDB connection established");
    return connection;
  } catch (err) {
    console.error("❌ DB Connection Failed:", err.message);
    throw err; // Don't exit process in serverless environment
  }
};

export default connectDB;
