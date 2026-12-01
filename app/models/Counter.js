import mongoose from "mongoose";

// Named sequences (e.g. invoice numbers), incremented atomically
const CounterSchema = new mongoose.Schema({ _id: { type: String, required: true }, seq: { type: Number, default: 0 } }, { collection: "counters", versionKey: false });

if (process.env.NODE_ENV !== "production") delete mongoose.models.Counter;

export default mongoose.models.Counter || mongoose.model("Counter", CounterSchema);
