import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function authRequired(req, res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) return res.status(401).json({ error: "Auth required" });
    const payload = jwt.verify(token, process.env.JWT_SECRET || "change-me");
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: "User not found" });
    req.user = user;
    next();
  } catch (err) {
    console.error(err);
    return res.status(401).json({ error: "Invalid token" });
  }
}

export function issueToken(user) {
  const token = jwt.sign(
    { sub: user._id.toString(), email: user.email, username: user.username },
    process.env.JWT_SECRET || "change-me",
    { expiresIn: "7d" }
  );
  return token;
}
