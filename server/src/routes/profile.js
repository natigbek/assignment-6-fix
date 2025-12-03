import express from "express";
import User from "../models/User.js";
import { authRequired } from "../middleware/auth.js";
import bcrypt from "bcrypt";

const router = express.Router();
router.use(authRequired);

router.put("/", async (req, res, next) => {
  try {
    const { username, email, firstName, lastName, city, password } = req.body;
    const updates = {};
    if (username) updates.username = username;
    if (email) updates.email = email;
    if (firstName != null) updates.firstName = firstName;
    if (lastName != null) updates.lastName = lastName;
    if (city != null) updates.city = city;
    if (password) updates.passwordHash = await bcrypt.hash(password, 10);

    if (updates.username || updates.email) {
      const conflict = await User.findOne({
        _id: { $ne: req.user._id },
        $or: [{ username: updates.username }, { email: updates.email }]
      });
      if (conflict) return res.status(409).json({ error: "Username or email already exists" });
    }

    const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true });
    res.json({ user: safeUser(user) });
  } catch (err) {
    next(err);
  }
});

function safeUser(user) {
  return {
    id: user._id,
    username: user.username,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    city: user.city
  };
}

export default router;
