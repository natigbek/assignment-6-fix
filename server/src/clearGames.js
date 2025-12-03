import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import Game from "./models/Game.js";

async function run() {
  if (!process.env.MONGO_URI) {
    console.error("Missing MONGO_URI");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);
  const res = await Game.deleteMany({});
  console.log(`Deleted ${res.deletedCount} games`);
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
