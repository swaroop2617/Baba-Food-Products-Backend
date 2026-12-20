import mongoose from "mongoose";
import dns from "dns";

const connectDb = async () => {
  try {
    // Use public DNS servers so mongodb+srv SRV lookups don't fail on restrictive local DNS
    dns.setServers(["8.8.8.8", "1.1.1.1"]);

    mongoose.connection.on('connected', () => {
      console.log("DB Connected");
    });

    mongoose.connection.on('error', (err) => {
      console.error("MongoDB connection error:", err.message);
    });

    await mongoose.connect(process.env.MONGODB_URI, {
      dbName: "e-commerce",
      maxPoolSize: 50,
      minPoolSize: 5,
      serverSelectionTimeoutMS: 5000,
    });
  } catch (error) {
    console.error("Failed to connect to MongoDB:", error.message);
  }
};

export default connectDb;
