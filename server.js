import "dotenv/config";
import express from "express";
import cors from "cors";
import OpenAI from "openai";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(join(__dirname, "public")));

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ============================================
// 1️⃣ Rewrite to Speech Script
// ============================================
async function rewriteToSpeechScript(raw) {
  const prompt = `You are a voice assistant.

Rewrite the following content into natural spoken English:
- concise and conversational
- suitable to be spoken aloud
- no bullet points or formatting
- 5 to 7 sentences maximum
- keep the key functionality and main risks
- do not add new information

Content:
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
// 2️⃣ Generate TTS Audio
// ============================================
async function generateTTS(text) {
  const response = await client.audio.speech.create({
    model: "tts-1",
    voice: "alloy",
    input: text,
    response_format: "mp3",
  });

  const buffer = Buffer.from(await response.arrayBuffer());
  return buffer;
}

// ============================================
// API Routes
// ============================================

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// ============================================
// 🔥 Sentence Streaming Mode (SSE)
// ============================================

// Split text into sentences
function splitIntoSentences(text) {
  // Split by sentence endings, keep the delimiter
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  return sentences.map(s => s.trim()).filter(s => s.length > 0);
}

// Streaming endpoint using Server-Sent Events
app.post("/api/stream", async (req, res) => {
  const totalStart = Date.now();
  
  // Set up SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    const { text, mode, parallel } = req.body; // parallel: true for parallel TTS

    console.log("\n═══════════════════════════════════════");
    console.log(`🔥 Streaming Mode ${parallel ? '(PARALLEL)' : '(Sequential)'}`);
    console.log(`   Mode: ${mode}`);
    console.log("═══════════════════════════════════════");

    let fullText = text;

    // Step 1: Get GPT response based on mode
    if (mode === 'chat') {
      console.log("\n💬 Getting chat response...");
      const chatStart = Date.now();
      const resp = await client.chat.completions.create({
        model: "gpt-4o-mini",
        temperature: 0.7,
        max_tokens: 500,
        messages: [
          { role: "system", content: "You are a helpful assistant. Reply naturally in English. Keep responses concise (3-5 sentences)." },
          { role: "user", content: text }
        ],
      });
      fullText = resp.choices[0].message.content;
      console.log(`⏱️  Chat time: ${Date.now() - chatStart}ms`);
    } else if (mode === 'explain') {
      console.log("\n📖 Getting explanation...");
      const explainStart = Date.now();
      const resp = await client.chat.completions.create({
        model: "gpt-4o-mini",
        temperature: 0.3,
        max_tokens: 600,
        messages: [
          { role: "system", content: "Explain this in simple, conversational English. 5-7 short sentences. No formatting, just plain speech." },
          { role: "user", content: text }
        ],
      });
      fullText = resp.choices[0].message.content;
      console.log(`⏱️  Explain time: ${Date.now() - explainStart}ms`);
    } else if (mode === 'rewrite') {
      console.log("\n✏️  Rewriting...");
      const rewriteStart = Date.now();
      fullText = await rewriteToSpeechScript(text);
      console.log(`⏱️  Rewrite time: ${Date.now() - rewriteStart}ms`);
    }

    // Send the full script first
    res.write(`data: ${JSON.stringify({ type: 'script', text: fullText })}\n\n`);

    console.log("\n📝 Full text:");
    console.log("───────────────────────────────────────");
    console.log(fullText);
    console.log("───────────────────────────────────────");

    // Step 2: Split into sentences
    const sentences = splitIntoSentences(fullText);
    console.log(`\n📊 Split into ${sentences.length} sentences`);

    // Step 3: Process sentences
    if (parallel) {
      // 🚀 PARALLEL MODE: Generate all TTS at once
      console.log("\n🚀 PARALLEL TTS - Starting all at once...");
      const parallelStart = Date.now();
      
      const ttsPromises = sentences.map(async (sentence, i) => {
        const ttsStart = Date.now();
        const audioBuffer = await generateTTS(sentence);
        const ttsTime = Date.now() - ttsStart;
        console.log(`   ✓ [${i + 1}] TTS done: ${ttsTime}ms`);
        return { index: i, sentence, audioBuffer, ttsTime };
      });

      // Wait for all TTS to complete, but send as they finish
      const results = await Promise.all(ttsPromises);
      
      console.log(`\n⏱️  All TTS completed in: ${Date.now() - parallelStart}ms`);

      // Sort by index and send in order
      results.sort((a, b) => a.index - b.index);
      for (const result of results) {
        res.write(`data: ${JSON.stringify({
          type: 'audio',
          index: result.index,
          total: sentences.length,
          sentence: result.sentence,
          audio: result.audioBuffer.toString('base64'),
          ttsTime: result.ttsTime
        })}\n\n`);
      }

    } else {
      // Sequential mode (original)
      for (let i = 0; i < sentences.length; i++) {
        const sentence = sentences[i];
        console.log(`\n🎤 [${i + 1}/${sentences.length}] "${sentence.substring(0, 50)}..."`);
        
        const ttsStart = Date.now();
        const audioBuffer = await generateTTS(sentence);
        const ttsTime = Date.now() - ttsStart;
        
        console.log(`   ⏱️  TTS: ${ttsTime}ms | Size: ${audioBuffer.length} bytes`);

        res.write(`data: ${JSON.stringify({
          type: 'audio',
          index: i,
          total: sentences.length,
          sentence: sentence,
          audio: audioBuffer.toString('base64'),
          ttsTime: ttsTime
        })}\n\n`);
      }
    }

    // Done
    const totalTime = Date.now() - totalStart;
    console.log("\n═══════════════════════════════════════");
    console.log(`✅ Streaming Complete! Total: ${totalTime}ms`);
    console.log("═══════════════════════════════════════");

    res.write(`data: ${JSON.stringify({ type: 'done', totalTime })}\n\n`);
    res.end();

  } catch (error) {
    console.error("\n❌ Error:", error.message);
    res.write(`data: ${JSON.stringify({ type: 'error', message: error.message })}\n\n`);
    res.end();
  }
});

// 🚀 GPT Streaming + Real-time TTS
app.post("/api/stream-realtime", async (req, res) => {
  const totalStart = Date.now();
  
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    const { text, mode } = req.body;

    console.log("\n═══════════════════════════════════════");
    console.log("⚡ REALTIME MODE: GPT Streaming + TTS");
    console.log("═══════════════════════════════════════");

    let systemPrompt = "You are a helpful assistant. Reply naturally in English. Keep responses concise.";
    if (mode === 'explain') {
      systemPrompt = "Explain this in simple, conversational English. Short sentences. No formatting.";
    } else if (mode === 'rewrite') {
      systemPrompt = "Rewrite this as natural spoken English. No bullet points or formatting. Just plain speech.";
    }

    // GPT Streaming
    const stream = await client.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.3,
      max_tokens: 500,
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: text }
      ],
    });

    let buffer = '';
    let sentenceIndex = 0;
    let fullText = '';
    const ttsPromises = [];

    console.log("\n📝 GPT Streaming started...");

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      buffer += content;
      fullText += content;

      // Check for complete sentences
      const sentenceMatch = buffer.match(/^(.+?[.!?])\s*/);
      if (sentenceMatch) {
        const sentence = sentenceMatch[1].trim();
        buffer = buffer.slice(sentenceMatch[0].length);

        console.log(`\n⚡ Sentence ${sentenceIndex + 1} detected: "${sentence.substring(0, 40)}..."`);

        // Immediately start TTS for this sentence
        const currentIndex = sentenceIndex;
        const ttsStart = Date.now();
        
        const ttsPromise = generateTTS(sentence).then(audioBuffer => {
          const ttsTime = Date.now() - ttsStart;
          console.log(`   ✓ TTS [${currentIndex + 1}] done: ${ttsTime}ms`);
          
          res.write(`data: ${JSON.stringify({
            type: 'audio',
            index: currentIndex,
            sentence: sentence,
            audio: audioBuffer.toString('base64'),
            ttsTime: ttsTime
          })}\n\n`);
        });

        ttsPromises.push(ttsPromise);
        sentenceIndex++;
      }
    }

    // Handle remaining buffer
    if (buffer.trim()) {
      const currentIndex = sentenceIndex;
      const ttsStart = Date.now();
      console.log(`\n⚡ Final chunk: "${buffer.substring(0, 40)}..."`);
      
      const ttsPromise = generateTTS(buffer.trim()).then(audioBuffer => {
        const ttsTime = Date.now() - ttsStart;
        res.write(`data: ${JSON.stringify({
          type: 'audio',
          index: currentIndex,
          sentence: buffer.trim(),
          audio: audioBuffer.toString('base64'),
          ttsTime: ttsTime
        })}\n\n`);
      });
      ttsPromises.push(ttsPromise);
    }

    // Wait for all TTS to complete
    await Promise.all(ttsPromises);

    // Send full script
    res.write(`data: ${JSON.stringify({ type: 'script', text: fullText })}\n\n`);

    const totalTime = Date.now() - totalStart;
    console.log("\n═══════════════════════════════════════");
    console.log(`✅ Realtime Complete! Total: ${totalTime}ms`);
    console.log("═══════════════════════════════════════");

    res.write(`data: ${JSON.stringify({ type: 'done', totalTime, total: sentenceIndex + 1 })}\n\n`);
    res.end();

  } catch (error) {
    console.error("\n❌ Error:", error.message);
    res.write(`data: ${JSON.stringify({ type: 'error', message: error.message })}\n\n`);
    res.end();
  }
});

// Main pipeline: call backend → rewrite → TTS
app.post("/api/speak", async (req, res) => {
  try {
    const { backendUrl, payload } = req.body;

    console.log("\n═══════════════════════════════════════");
    console.log("🚀 Pipeline Started");
    console.log("═══════════════════════════════════════");

    // Step 1: Call the backend API
    console.log("\n📡 Calling backend API...");
    console.log(`   URL: ${backendUrl}`);

    const backendResponse = await fetch(backendUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!backendResponse.ok) {
      throw new Error(`Backend API error: ${backendResponse.status}`);
    }

    const backendData = await backendResponse.json();
    const rawMessage = backendData.payload?.message || backendData.message;

    if (!rawMessage) {
      throw new Error("No message found in backend response");
    }

    console.log("\n✅ Got response from backend");
    console.log(`   Response type: ${backendData.response_type}`);
    console.log(`   Message length: ${rawMessage.length} chars`);

    // Step 2: Rewrite to speech script
    console.log("\n✏️  Rewriting to speech script...");
    const script = await rewriteToSpeechScript(rawMessage);
    console.log("\n📝 Script:");
    console.log("───────────────────────────────────────");
    console.log(script);
    console.log("───────────────────────────────────────");

    // Step 3: Generate TTS
    console.log("\n🎤 Generating TTS audio...");
    const audioBuffer = await generateTTS(script);
    console.log(`   Audio size: ${audioBuffer.length} bytes`);

    console.log("\n✅ Pipeline Complete!");
    console.log("═══════════════════════════════════════\n");

    // Return audio as base64 + metadata
    res.json({
      success: true,
      originalMessage: rawMessage,
      script: script,
      responseType: backendData.response_type,
      conversationId: backendData.conversation_id,
      audio: audioBuffer.toString("base64"),
    });
  } catch (error) {
    console.error("\n❌ Error:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Mode 1: Direct TTS (Rewrite → TTS)
app.post("/api/tts", async (req, res) => {
  const totalStart = Date.now();
  try {
    const { text, skipRewrite } = req.body;

    console.log("\n═══════════════════════════════════════");
    console.log("✏️ Mode 1: Rewrite → TTS");
    console.log("═══════════════════════════════════════");

    let script = text;
    if (!skipRewrite) {
      console.log("\n✏️  Rewriting to speech script...");
      const rewriteStart = Date.now();
      script = await rewriteToSpeechScript(text);
      const rewriteTime = Date.now() - rewriteStart;
      console.log(`⏱️  Rewrite time: ${rewriteTime}ms`);
      console.log("\n📝 Script:");
      console.log("───────────────────────────────────────");
      console.log(script);
      console.log("───────────────────────────────────────");
    }

    console.log("\n🎤 Generating TTS audio...");
    const ttsStart = Date.now();
    const audioBuffer = await generateTTS(script);
    const ttsTime = Date.now() - ttsStart;
    console.log(`⏱️  TTS time: ${ttsTime}ms`);
    console.log(`   Audio size: ${audioBuffer.length} bytes`);

    const totalTime = Date.now() - totalStart;
    console.log("\n═══════════════════════════════════════");
    console.log(`✅ Pipeline Complete! Total: ${totalTime}ms`);
    console.log("═══════════════════════════════════════");

    res.json({
      success: true,
      script: script,
      originalMessage: text,
      audio: audioBuffer.toString("base64"),
    });
  } catch (error) {
    console.error("\n❌ Error:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Mode 2: Chat Mode (Message → GPT Reply → TTS)
app.post("/api/chat", async (req, res) => {
  const totalStart = Date.now();
  try {
    const { message } = req.body;

    console.log("\n═══════════════════════════════════════");
    console.log("💬 Mode 2: Chat → GPT Reply → TTS");
    console.log("═══════════════════════════════════════");
    console.log(`\n📨 User: ${message}`);

    // Get GPT reply
    console.log("\n🤖 Getting GPT reply...");
    const chatStart = Date.now();
    const chatResp = await client.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.7,
      max_tokens: 500,
      messages: [
        {
          role: "system",
          content: "You are a helpful assistant. Reply naturally and conversationally in English. Keep responses concise (2-4 sentences)."
        },
        { role: "user", content: message }
      ],
    });
    const chatTime = Date.now() - chatStart;

    const reply = chatResp.choices[0].message.content;
    console.log(`⏱️  Chat time: ${chatTime}ms`);
    console.log("\n💬 GPT Reply:");
    console.log("───────────────────────────────────────");
    console.log(reply);
    console.log("───────────────────────────────────────");

    // Generate TTS
    console.log("\n🎤 Generating TTS audio...");
    const ttsStart = Date.now();
    const audioBuffer = await generateTTS(reply);
    const ttsTime = Date.now() - ttsStart;
    console.log(`⏱️  TTS time: ${ttsTime}ms`);
    console.log(`   Audio size: ${audioBuffer.length} bytes`);

    const totalTime = Date.now() - totalStart;
    console.log("\n═══════════════════════════════════════");
    console.log(`✅ Pipeline Complete! Total: ${totalTime}ms`);
    console.log(`   Chat: ${chatTime}ms | TTS: ${ttsTime}ms`);
    console.log("═══════════════════════════════════════");

    res.json({
      success: true,
      originalMessage: message,
      script: reply,
      audio: audioBuffer.toString("base64"),
    });
  } catch (error) {
    console.error("\n❌ Error:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Mode 3: Explain Mode (Long Text → GPT Explain → TTS)
app.post("/api/explain", async (req, res) => {
  const totalStart = Date.now();
  try {
    const { text } = req.body;

    console.log("\n═══════════════════════════════════════");
    console.log("📖 Mode 3: Long Text → Explain → TTS");
    console.log("═══════════════════════════════════════");
    console.log(`\n📄 Input length: ${text.length} chars`);

    // Get GPT explanation
    console.log("\n🧠 Generating explanation...");
    const explainStart = Date.now();
    const explainResp = await client.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.3,
      max_tokens: 600,
      messages: [
        {
          role: "system",
          content: `You are an expert at explaining complex topics in simple terms.

Your task: Take the user's input and explain it in a way that:
- Is natural and conversational (like talking to a friend)
- Is easy to understand for someone with no technical background
- Uses simple words and short sentences
- Is suitable to be spoken aloud
- Is 5-8 sentences maximum
- Keeps the key points but removes jargon and formatting

Do NOT use bullet points, markdown, or any special formatting.
Just write plain, natural speech.`
        },
        { role: "user", content: text }
      ],
    });
    const explainTime = Date.now() - explainStart;

    const explanation = explainResp.choices[0].message.content;
    console.log(`⏱️  Explain time: ${explainTime}ms`);
    console.log("\n📖 Explanation:");
    console.log("───────────────────────────────────────");
    console.log(explanation);
    console.log("───────────────────────────────────────");

    // Generate TTS
    console.log("\n🎤 Generating TTS audio...");
    const ttsStart = Date.now();
    const audioBuffer = await generateTTS(explanation);
    const ttsTime = Date.now() - ttsStart;
    console.log(`⏱️  TTS time: ${ttsTime}ms`);
    console.log(`   Audio size: ${audioBuffer.length} bytes`);

    const totalTime = Date.now() - totalStart;
    console.log("\n═══════════════════════════════════════");
    console.log(`✅ Pipeline Complete! Total: ${totalTime}ms`);
    console.log(`   Explain: ${explainTime}ms | TTS: ${ttsTime}ms`);
    console.log("═══════════════════════════════════════");

    res.json({
      success: true,
      originalMessage: text,
      script: explanation,
      audio: audioBuffer.toString("base64"),
    });
  } catch (error) {
    console.error("\n❌ Error:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// ============================================
// Start Server
// ============================================
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`
═══════════════════════════════════════════════════════════
🎙️  Voice Translate Pipeline Server
═══════════════════════════════════════════════════════════
   
   🌐 Open in browser: http://localhost:${PORT}
   
   Pipeline: API → Rewrite → TTS → Play
   
═══════════════════════════════════════════════════════════
  `);
});


