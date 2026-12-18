const path = require("node:path");
const readline = require("node:readline/promises");
const { stdin, stdout } = require("node:process");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });
const User = require("../models/User");

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function ask(question, hidden = false) {
  if (!hidden) {
    const answer = await rl.question(question);
    return answer.trim();
  }
  return new Promise((resolve) => {
    stdout.write(question);
    stdin.setRawMode?.(true);
    let value = "";
    const onData = (chunk) => {
      const key = chunk.toString();
      if (key === "\r" || key === "\n") {
        stdin.setRawMode?.(false);
        stdin.off("data", onData);
        stdout.write("\n");
        resolve(value);
      } else if (key === "\u0003") {
        process.exit(130);
      } else if (key === "\u007f") {
        value = value.slice(0, -1);
      } else {
        value += key;
      }
    };
    stdin.on("data", onData);
  });
}

const rl = readline.createInterface({ input: stdin, output: stdout });

async function main() {
  if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) throw new Error("Required backend environment configuration is unavailable");
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  if (await User.exists({ role: "admin" })) throw new Error("An administrator already exists; bootstrap is disabled");

  const name = await ask("Administrator name: ");
  const email = (await ask("Administrator email: ")).toLowerCase();
  const password = await ask("Administrator password: ", true);
  if (!name || name.length > 100) throw new Error("Name is required and must be at most 100 characters");
  if (!emailPattern.test(email) || email.length > 254) throw new Error("A valid email address is required");
  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) throw new Error("Password must be at least 8 characters and at most 72 bytes");
  const user = await User.create({ name, email, password: await bcrypt.hash(password, 12), role: "admin" });
  console.log(`Administrator created for ${user.email}`);
}

(async () => {
  try {
    await main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    rl.close();
    if (mongoose.connection.readyState) await mongoose.disconnect().catch(() => {});
  }
})();
