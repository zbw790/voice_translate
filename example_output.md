# AvaPilot Chat API - Example Requests and Responses

## 1️⃣ Basic Question (No Transaction)

```bash
curl -X POST http://localhost:8080/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "What does this contract do?",
    "context": {
      "user_address": "0xe2c3465d71d5a2ea1efc52ccadd843bcc93ca18d",
      "allowed_contract": "0xc62C15AD56f54757bb074e0779aE85e54FD67861",
      "api_key": "avapilot_free_alpha"
    }
  }'
```

**Expected Response:**
```json
{
  "conversation_id": "conv_abc123...",
  "response_type": "text",
  "payload": {
    "message": "This is an NFT marketplace contract..."
  }
}
```

---

## 2️⃣ Data Query (Read Contract State)

```bash
curl -X POST http://localhost:8080/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Show me available insurance contracts",
    "context": {
      "user_address": "0xe2c3465d71d5a2ea1efc52ccadd843bcc93ca18d",
      "allowed_contract": "0xc62C15AD56f54757bb074e0779aE85e54FD67861",
      "api_key": "avapilot_free_alpha"
    }
  }'
```

**Expected Response:**
```json
{
  "conversation_id": "conv_xyz789...",
  "response_type": "text",
  "payload": {
    "message": "Available insurance contracts:\n\n1. **Contract #0** - 0.01 AVAX premium..."
  }
}
```

---

## 3️⃣ Transaction Request (Buy/Swap/Stake)

```bash
curl -X POST http://localhost:8080/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Buy insurance contract #26",
    "context": {
      "user_address": "0xe2c3465d71d5a2ea1efc52ccadd843bcc93ca18d",
      "allowed_contract": "0xc62C15AD56f54757bb074e0779aE85e54FD67861",
      "api_key": "avapilot_free_alpha"
    }
  }'
```

**Expected Response:**
```json
{
  "conversation_id": "conv_def456...",
  "response_type": "transaction",
  "payload": {
    "transaction": {
      "to": "0xc62C15AD56f54757bb074e0779aE85e54FD67861",
      "value": "0x2386f26fc10000",
      "data": "0xe64e4588..."
    },
    "message": "Transaction ready to sign. This will purchase insurance contract #26."
  }
}
```

---

## 4️⃣ Follow-Up (With conversation_id)

```bash
# First save the conversation_id from a previous response
CONV_ID="conv_abc123xyz"

curl -X POST http://localhost:8080/chat \
  -H "Content-Type: application/json" \
  -d "{
    \"message\": \"What was my last question?\",
    \"conversation_id\": \"$CONV_ID\",
    \"context\": {
      \"user_address\": \"0xe2c3465d71d5a2ea1efc52ccadd843bcc93ca18d\",
      \"allowed_contract\": \"0xc62C15AD56f54757bb074e0779aE85e54FD67861\",
      \"api_key\": \"avapilot_free_alpha\"
    }
  }"
```

---

## 5️⃣ Test Production Backend

```bash
curl -X POST https://avapilot-orchestrator-82975436299.europe-west2.run.app/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "hello",
    "context": {
      "user_address": "0xe2c3465d71d5a2ea1efc52ccadd843bcc93ca18d",
      "allowed_contract": "0xc62C15AD56f54757bb074e0779aE85e54FD67861",
      "api_key": "avapilot_free_alpha"
    }
  }'
```


# real transaction example
```
curl -X POST http://localhost:8080/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "What does this contract do?",
    "context": {
      "user_address": "0xe2c3465d71d5a2ea1efc52ccadd843bcc93ca18d",
      "allowed_contract": "0xc62C15AD56f54757bb074e0779aE85e54FD67861",
      "api_key": "avapilot_free_alpha"
    }
  }'

{
  "conversation_id": "conv_39436d2f-20a7-4b85-9bcf-5f723e5fced7",
  "payload": {
    "message": "This contract is a **dummy insurance contract for testing purposes**. Its main goal is to provide a simplified insurance mechanism where users can create and purchase policies. These policies are designed to be triggered based on external price feeds (from Chainlink) and Chainlink Automation (Keepers) are used to check conditions and perform payouts.\n\n**Here's what it does:**\n\n*   **Create Insurance:** Anyone can define new insurance products with specific trigger conditions, payout amounts, and expiration dates.\n*   **Purchase Insurance:** Users can buy an existing insurance policy by paying a premium.\n*   **Trigger Payouts:** Chainlink Automation monitors external price data. If the conditions for an insurance policy are met, the contract can be triggered for a payout.\n*   **Claim Payouts:** Policyholders can claim their payout if their insurance contract has been triggered.\n*   **Withdraw Premium:** If an insurance contract expires without being triggered, the policyholder can withdraw their initial premium.\n*   **Owner Withdrawal:** The contract owner has a function to withdraw all funds from the contract in an emergency.\n\n**Key Risks to be aware of:**\n\n*   \u26a0\ufe0f **Oracle Dependency Risk:** The contract heavily relies on Chainlink Price Feeds. If an incorrect or malicious price feed address is used when creating an insurance policy, it could lead to unintended payouts or non-payouts.\n*   \u26a1 **Uncurated Insurance Product Creation:** Anyone can create an insurance product. In a production environment, this could lead to many poorly configured or even misleading insurance offerings, making it harder for users to find legitimate policies.\n\n**For safe usage, you should:**\n\n*   Always **verify the insurance ID and all details** (payout, expiration, price feed, threshold) before purchasing.\n*   Understand that the **premium is at least 10% of the payout amount**.\n*   Be aware that **payout triggers depend on Chainlink Automation** and the accuracy of the configured price feed.\n*   **Avoid insurance contracts that use unusual price feed addresses** or offer extremely low premiums for high payouts, as these could be red flags."
  },
  "response_type": "text"
}
```

backend server log:
```
############################################################
# REQUEST: What does this contract do?
# Conversation: conv_39436d2f-20a7-4b85-9bcf-5f723e5fced7
# Scoped to: ['0xc62C15AD56f54757bb074e0779aE85e54FD67861']
# API Key: ***lpha
############################################################
WARNING: All log messages before absl::InitializeLog() is called are written to STDERR
E0000 00:00:1765407741.711460 4914758 alts_credentials.cc:93] ALTS creds ignored. Not running on GCP and untrusted ALTS is not enabled.

############################################################
CHAT AGENT STARTED
Conversation ID: conv_39436d2f-20a7-4b85-9bcf-5f723e5fced7
🔒 Scoped to: ['0xc62C15AD56f54757bb074e0779aE85e54FD67861']
############################################################
[MEMORY] Using Firestore with thread_id: conv_39436d2f-20a7-4b85-9bcf-5f723e5fced7
[CONFIG] Recursion limit: 50
[CHAT_AGENT] Model: gemini (gemini-2.5-flash)
[CHAT_AGENT] Temperature: 0.3
E0000 00:00:1765407741.919464 4914758 alts_credentials.cc:93] ALTS creds ignored. Not running on GCP and untrusted ALTS is not enabled.
[CHAT AGENT] Iteration 1
[MEMORY] Loaded 1 messages from Firestore
[MEMORY] Adding system prompt
[MEMORY] Sending 2 messages to LLM
E0000 00:00:1765407742.713972 4914758 alts_credentials.cc:93] ALTS creds ignored. Not running on GCP and untrusted ALTS is not enabled.
[CHAT AGENT] Executing tools...
[TOOL] analyze_contract called: 0xc62C15AD56f54757bb074e0779aE85e54FD67861
  [IMPL] get_contract_abi(0xc62C15AD56f54757bb074e0779aE85e54FD67861)
  [IMPL] ✓ ABI fetched (6658 characters)
[ANALYZE] Attempting to retrieve source code...
  [IMPL] get_source_code(0xc62C15AD56f54757bb074e0779aE85e54FD67861)
  [IMPL] ✅ Source code retrieved (30004 chars)
[ANALYZE] ✅ Source code found (30004 chars)
[ANALYZE] Launching contract analysis agent...

============================================================
CONTRACT ANALYSIS AGENT STARTED
============================================================
[CHUNKING] Source code is large (30004 chars), using smart chunking
[ANALYSIS_AGENT] Model: gemini (gemini-2.5-flash)
[ANALYSIS_AGENT] Temperature: 0.2
[CONTRACT ANALYSIS] Iteration 1
[CONTRACT ANALYSIS] Executing tools...
[STRUCTURE] Analyzing contract structure...
[CONTRACT ANALYSIS] Tools complete
[CONTRACT ANALYSIS] Iteration 2
[CONTRACT ANALYSIS] Executing tools...
[MONEY] Analyzing financial flows...
[CONTRACT ANALYSIS] Tools complete
[CONTRACT ANALYSIS] Iteration 3
[CONTRACT ANALYSIS] Executing tools...
[SECURITY] Scanning for vulnerabilities...
[CONTRACT ANALYSIS] Tools complete
[CONTRACT ANALYSIS] Iteration 4
[CONTRACT ANALYSIS] Executing tools...
[FUNCTION] Analyzing function: purchaseInsurance
[CONTRACT ANALYSIS] Tools complete
[CONTRACT ANALYSIS] Iteration 5
[CONTRACT ANALYSIS] Executing tools...
[FUNCTION] Analyzing function: claimPayout
[CONTRACT ANALYSIS] Tools complete
[CONTRACT ANALYSIS] Iteration 6
[CONTRACT ANALYSIS] Executing tools...
[FUNCTION] Analyzing function: withdrawFee
[CONTRACT ANALYSIS] Tools complete
[CONTRACT ANALYSIS] Iteration 7
[CONTRACT ANALYSIS] Executing tools...
[FUNCTION] Analyzing function: withdrawContractBalance
[CONTRACT ANALYSIS] Tools complete
[CONTRACT ANALYSIS] Iteration 8
[CONTRACT ANALYSIS] Executing tools...
[FUNCTION] Analyzing function: performUpkeep
[CONTRACT ANALYSIS] Tools complete
[CONTRACT ANALYSIS] Iteration 9
============================================================
CONTRACT ANALYSIS COMPLETE
============================================================

[CHAT AGENT] Tools complete
[CHAT AGENT] Iteration 2
[MEMORY] Loaded 3 messages from Firestore
[MEMORY] Adding system prompt
[MEMORY] Sending 4 messages to LLM
[MEMORY] Total messages in response: 3
############################################################
CHAT AGENT COMPLETE
############################################################

[MAIN] Result type: <class 'dict'>
[MAIN] Result keys: dict_keys(['type', 'message'])
############################################################
# COMPLETE - Type: text
############################################################

127.0.0.1 - - [10/Dec/2025 23:04:58] "POST /chat HTTP/1.1" 200 -
```