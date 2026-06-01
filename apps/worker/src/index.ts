const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";

console.log("[worker] process started");
console.log(`[worker] redis url: ${redisUrl}`);
