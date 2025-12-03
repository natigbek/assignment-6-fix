import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "./models/User.js";

const seedUser = {
  username: "natha",
  email: "natigbek@gmail.com",
  password: "changeme123",
  firstName: "Nathanael",
  lastName: "Bekele",
  city: "Nolensville"
};

async function run() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("Missing MONGO_URI");
    process.exit(1);
  }
  await mongoose.connect(uri);
  const exists = await User.findOne({
    $or: [{ username: seedUser.username }, { email: seedUser.email }]
  });
  if (exists) {
    console.log("Seed user already exists, skipping");
    process.exit(0);
  }
  const passwordHash = await bcrypt.hash(seedUser.password, 10);
  await User.create({ ...seedUser, passwordHash });
  console.log("Seed user created with password:", seedUser.password);
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
