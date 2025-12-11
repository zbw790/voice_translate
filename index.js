import "dotenv/config";
import OpenAI from "openai";
import Speaker from "speaker";
import { Readable } from "stream";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ============================================
// 📝 你的原始消息（从后端拿到的）
// ============================================
const RAW_MESSAGE = `
This contract is a **dummy insurance contract for testing purposes**. Its main goal is to provide a simplified insurance mechanism where users can create and purchase policies. These policies are designed to be triggered based on external price feeds (from Chainlink) and Chainlink Automation (Keepers) are used to check conditions and perform payouts.

**Here's what it does:**

*   **Create Insurance:** Anyone can define new insurance products with specific trigger conditions, payout amounts, and expiration dates.
*   **Purchase Insurance:** Users can buy an existing insurance policy by paying a premium.
*   **Trigger Payouts:** Chainlink Automation monitors external price data. If the conditions for an insurance policy are met, the contract can be triggered for a payout.
*   **Claim Payouts:** Policyholders can claim their payout if their insurance contract has been triggered.
*   **Withdraw Premium:** If an insurance contract expires without being triggered, the policyholder can withdraw their initial premium.
*   **Owner Withdrawal:** The contract owner has a function to withdraw all funds from the contract in an emergency.

**Key Risks to be aware of:**

*   ⚠️ **Oracle Dependency Risk:** The contract heavily relies on Chainlink Price Feeds. If an incorrect or malicious price feed address is used when creating an insurance policy, it could lead to unintended payouts or non-payouts.
*   ⚡ **Uncurated Insurance Product Creation:** Anyone can create an insurance product. In a production environment, this could lead to many poorly configured or even misleading insurance offerings, making it harder for users to find legitimate policies.

**For safe usage, you should:**

*   Always **verify the insurance ID and all details** (payout, expiration, price feed, threshold) before purchasing.
*   Understand that the **premium is at least 10% of the payout amount**.
*   Be aware that **payout triggers depend on Chainlink Automation** and the accuracy of the configured price feed.
*   **Avoid insurance contracts that use unusual price feed addresses** or offer extremely low premiums for high payouts, as these could be red flags.
`;

// ============================================
// 1️⃣ Script Rewriter - 口语化转换
// ============================================
async function rewriteToSpeechScript(raw) {
  console.log("✏️  正在将长文本转换为口语化 Script...\n");

  const prompt = `你是一名语音播报助手。
请把下面的内容改写成简短自然的口语化表达，控制在 5–7 句以内。
不要列表、不要 markdown、不加新信息。
用中文回复。

内容：
${raw}`;

  const resp = await client.chat.completions.create({
    model: "gpt-4o-mini",
    temperature: 0.2,
    max_tokens: 500,
    messages: [{ role: "user", content: prompt }],
  });

  return resp.choices[0].message.content;
}

// ============================================
// 2️⃣ Streaming TTS - 文字转语音
// ============================================
async function streamTTS(text) {
  console.log("🎤 正在生成语音...\n");

  const response = await client.audio.speech.create({
    model: "tts-1",
    voice: "alloy",
    input: text,
    response_format: "pcm", // 原始 PCM 格式，方便直接播放
  });

  // 获取音频 buffer
  const buffer = Buffer.from(await response.arrayBuffer());

  return buffer;
}

// ============================================
// 3️⃣ Audio Player - 播放音频
// ============================================
async function playAudio(audioBuffer) {
  console.log("🔊 正在播放...\n");

  return new Promise((resolve, reject) => {
    // PCM 格式配置：24kHz, 16-bit, mono
    const speaker = new Speaker({
      channels: 1,
      bitDepth: 16,
      sampleRate: 24000,
    });

    speaker.on("close", () => {
      resolve();
    });

    speaker.on("error", (err) => {
      reject(err);
    });

    // 创建可读流并播放
    const readable = new Readable();
    readable.push(audioBuffer);
    readable.push(null);
    readable.pipe(speaker);
  });
}

// ============================================
// 🚀 主程序 - Pipeline
// ============================================
async function main() {
  console.log("═══════════════════════════════════════");
  console.log("🚀 Voice Translate Pipeline - MVP");
  console.log("═══════════════════════════════════════\n");

  try {
    // Step 1: 口语化
    const script = await rewriteToSpeechScript(RAW_MESSAGE);
    console.log("═══════════════════════════════════════");
    console.log("📝 口语化内容：");
    console.log("═══════════════════════════════════════");
    console.log(script);
    console.log("═══════════════════════════════════════\n");

    // Step 2: TTS
    const audioBuffer = await streamTTS(script);

    // Step 3: 播放
    await playAudio(audioBuffer);

    console.log("\n✅ 播放完成！");
  } catch (error) {
    console.error("❌ 错误:", error.message);
    process.exit(1);
  }
}

main();


