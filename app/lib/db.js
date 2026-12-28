import mongoose from "mongoose";

const MONGO_URI = process.env.MONGO_URI;



if (!MONGO_URI) {
    throw new Error("Please define MONGO_URI in .env.local");
}

let cached = global.mongoose;

if (!cached) {
    cached = global.mongoose = { conn: null, promise: null };
}

export default async function dbConnect() {
    if (cached.conn) return cached.conn;

    if (!cached.promise) {
        cached.promise = mongoose.connect(MONGO_URI);
    }

    try {
        cached.conn = await cached.promise;
    } catch (err) {
        // A failed connect isn't cached: the next request tries again instead of reusing the rejected promise
        cached.promise = null;
        throw err;
    }
    return cached.conn;
}
