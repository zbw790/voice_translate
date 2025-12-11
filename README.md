# 🎙️ Voice Pipeline

一个基于 OpenAI API 的语音管道工具，支持文本改写、对话和 TTS（文字转语音）功能。

## ✨ 功能特点

- **💬 Chat 模式**: 输入问题 → GPT 回复 → TTS 语音播放
- **📖 Explain 模式**: 长文本 → GPT 简化解释 → TTS 语音播放
- **✏️ Rewrite 模式**: 文本 → 改写成口语化表达 → TTS 语音播放
- **🔥 Streaming 模式**: 实时流式处理，支持三种速度模式
  - 🐢 Sequential: 逐句生成 TTS
  - 🚀 Parallel: 并行生成所有 TTS
  - ⚡ Realtime: GPT 流式输出 + 实时 TTS

## 📋 前置要求

- **Node.js** >= 18.0
- **OpenAI API Key** (需要开通 GPT-4o-mini 和 TTS 权限)

## 🚀 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

在项目根目录创建 `.env` 文件：

```env
OPENAI_API_KEY=sk-your-openai-api-key-here
```

### 3. 启动服务

**Web 服务器模式**（推荐）：

```bash
npm start
```

然后打开浏览器访问：http://localhost:3000

**CLI 模式**：

```bash
npm run cli
```

## 📦 依赖说明

| 依赖包 | 版本 | 用途 |
|-------|------|------|
| `openai` | ^4.20.0 | OpenAI API 客户端 (GPT + TTS) |
| `express` | ^4.18.2 | Web 服务器框架 |
| `cors` | ^2.8.5 | 跨域支持 |
| `dotenv` | ^16.3.1 | 环境变量管理 |
| `speaker` | ^0.5.5 | 音频播放 (CLI 模式) |

> ⚠️ **注意**: `speaker` 依赖需要系统音频库支持，安装可能需要额外配置。Web 模式不需要此依赖。

## 🔧 API 接口

| 端点 | 方法 | 说明 |
|-----|------|------|
| `/api/health` | GET | 健康检查 |
| `/api/chat` | POST | Chat 模式 |
| `/api/explain` | POST | Explain 模式 |
| `/api/tts` | POST | Rewrite + TTS |
| `/api/stream` | POST | 流式处理 (SSE) |
| `/api/stream-realtime` | POST | 实时流式处理 (SSE) |

## 📁 项目结构

```
voice_translate/
├── server.js        # Express 服务器 + 所有 API
├── index.js         # CLI 模式入口
├── public/
│   └── index.html   # Web 前端界面
├── package.json
├── .env             # 环境变量 (需自行创建)
└── README.md
```

## 📝 使用示例

### Web 界面

1. 启动服务器: `npm start`
2. 打开浏览器访问 http://localhost:3000
3. 选择模式 (Streaming/Chat/Explain/Rewrite)
4. 输入文本，点击按钮即可

### API 调用示例

```bash
# Chat 模式
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "What is blockchain?"}'

# Explain 模式
curl -X POST http://localhost:3000/api/explain \
  -H "Content-Type: application/json" \
  -d '{"text": "Your long text here..."}'
```

## ⚠️ 注意事项

- 请确保你的 OpenAI API Key 有足够的配额
- TTS 会产生 API 调用费用，请注意使用量
- Streaming 模式会发送多个 TTS 请求，费用会更高

## 📄 License

MIT

