// backend/config/db.js
const mongoose = require("mongoose");

mongoose.set("bufferCommands", false);

let cached = global.__maatramMongoose;
if (!cached) {
  cached = global.__maatramMongoose = { conn: null, promise: null, lastError: null };
}

const getMongoUri = () => process.env.MONGO_URI || process.env.MONGODB_URI || "";

const connectDB = async () => {
  const uri = getMongoUri();

  if (!uri) {
    cached.lastError = "MONGO_URI / MONGODB_URI missing";
    console.warn("⚠️ MONGO_URI / MONGODB_URI missing. Copy backend/.env.example to backend/.env and add your MongoDB URI.");
    return false;
  }

  // Already connected
  if (mongoose.connection.readyState === 1) {
    cached.lastError = null;
    return true;
  }

  // Reuse in-flight connection promise (prevents duplicate connections on Vercel serverless cold starts)
  if (!cached.promise) {
    console.log("🔄 Connecting to MongoDB Atlas...");
    cached.promise = mongoose
      .connect(uri, {
        serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000,
      })
      .then((m) => {
        cached.conn = m;
        cached.lastError = null;
        console.log(`✅ MongoDB Atlas Connected: ${m.connection.host}`);
        return m;
      })
      .catch((error) => {
        cached.promise = null;
        cached.lastError = error.message;
        console.error("❌ MongoDB connection failed:", error.message);
        console.warn("⚠️ Using local JSON fallback.");
        return null;
      });
  }

  const conn = await cached.promise;
  return Boolean(conn && mongoose.connection.readyState === 1);
};

const getIsConnected = () => {
  return mongoose.connection.readyState === 1;
};

const getDBStatus = () => ({
  connected: mongoose.connection.readyState === 1,
  readyState: mongoose.connection.readyState,
  uriConfigured: Boolean(getMongoUri()),
  host: mongoose.connection.readyState === 1 ? mongoose.connection.host : null,
  lastError: cached.lastError || null,
});

module.exports = {
  connectDB,
  getIsConnected,
  getDBStatus,
};
