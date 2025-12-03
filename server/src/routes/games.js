import express from "express";
import Game from "../models/Game.js";
import { authRequired } from "../middleware/auth.js";

const router = express.Router();

router.use(authRequired);

router.get("/active", async (req, res, next) => {
  try {
    const games = await Game.find({ userId: req.user._id, status: "Active" })
      .sort({ updatedAt: -1 })
      .limit(20);
    res.json({ games });
  } catch (err) {
    next(err);
  }
});

router.get("/history", async (req, res, next) => {
  try {
    const games = await Game.find({ userId: req.user._id, status: "Finished" })
      .sort({ finishedAt: -1 })
      .limit(50);
    res.json({ games });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const game = await Game.findOne({ _id: req.params.id, userId: req.user._id });
    if (!game) return res.status(404).json({ error: "Not found" });
    res.json({ game });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const payload = req.body;
    if (!payload.state) return res.status(400).json({ error: "Missing state" });
    const toSave = {
      userId: req.user._id,
      status: "Active",
      state: payload.state,
      history: payload.state.history || [],
      moves: payload.state.moves || 0,
      score: payload.state.score || 0,
      startedAt: payload.state.startedAt || new Date()
    };
    const game = await Game.create(toSave);
    res.status(201).json({ game });
  } catch (err) {
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const payload = req.body;
    if (!payload.state) return res.status(400).json({ error: "Missing state" });
    const game = await Game.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id, status: "Active" },
      {
        $set: {
          state: payload.state,
          history: payload.state.history || [],
          moves: payload.state.moves || 0,
          score: payload.state.score || 0,
          startedAt: payload.state.startedAt || new Date()
        }
      },
      { new: true }
    );
    if (!game) return res.status(404).json({ error: "Not found" });
    res.json({ game });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/finish", async (req, res, next) => {
  try {
    const payload = req.body;
    const game = await Game.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      {
        $set: {
          status: "Finished",
          state: payload.state || {},
          history: payload.state?.history || [],
          moves: payload.state?.moves || payload.moves || 0,
          score: payload.state?.score || payload.score || 0,
          finishedAt: new Date()
        }
      },
      { new: true }
    );
    if (!game) return res.status(404).json({ error: "Not found" });
    res.json({ game });
  } catch (err) {
    next(err);
  }
});

export default router;
