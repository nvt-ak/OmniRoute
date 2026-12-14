import assert from "node:assert/strict";
import { test } from "node:test";
import { openaiResponsesToOpenAIResponse } from "../../open-sse/translator/response/openai-responses.ts";
import { buildCacheUsageLogMeta } from "../../open-sse/handlers/chatCore/cacheUsageMeta.ts";

for (const eventType of ["response.completed", "response.incomplete"]) {
  for (const writeTokens of [128, 0, undefined]) {
    test(`${eventType} preserves Codex cache writes (${writeTokens}) through legacy log metadata`, () => {
      const state: { usage?: Record<string, unknown> } = {};
      openaiResponsesToOpenAIResponse(
        {
          type: eventType,
          response: {
            output: [],
            usage: {
              input_tokens: 54625,
              output_tokens: 37,
              input_tokens_details: {
                cached_tokens: 54272,
                ...(writeTokens !== undefined ? { cache_write_tokens: writeTokens } : {}),
              },
            },
          },
        },
        state
      );
      assert.equal(state.usage?.prompt_tokens, 54625);
      assert.equal(state.usage?.total_tokens, 54662);
      const details = state.usage?.prompt_tokens_details as Record<string, unknown>;
      assert.equal(details.cached_tokens, 54272);
      assert.equal(details.cache_creation_tokens, writeTokens);
      if (writeTokens !== undefined) assert.equal(details.cache_creation_in_prompt, true);
      assert.deepEqual(buildCacheUsageLogMeta(state.usage), {
        cacheReadTokens: 54272,
        ...(writeTokens !== undefined ? { cacheCreationTokens: writeTokens } : {}),
      });
    });
  }
}

test("legacy metadata reads native Responses cache details", () => {
  assert.deepEqual(
    buildCacheUsageLogMeta({
      input_tokens_details: { cached_tokens: 54272, cache_write_tokens: 128 },
    }),
    { cacheReadTokens: 54272, cacheCreationTokens: 128 }
  );
});

test("legacy metadata does not invent an unreported cache-write counter", () => {
  assert.deepEqual(buildCacheUsageLogMeta({ cached_tokens: 54272 }), {
    cacheReadTokens: 54272,
  });
});
