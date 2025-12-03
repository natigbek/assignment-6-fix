import mongoose from "mongoose";

const moveSchema = new mongoose.Schema(
  {
    // Optional future per-move storage
  },
  { _id: false }
);

const gameSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true, required: true },
    status: { type: String, enum: ["Active", "Finished"], default: "Active" },
    state: { type: Object, required: true }, // full client state blob
    history: [{ type: Object }],
    moves: { type: Number, default: 0 },
    score: { type: Number, default: 0 },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date }
  },
  { timestamps: true }
);

export default mongoose.model("Game", gameSchema);
