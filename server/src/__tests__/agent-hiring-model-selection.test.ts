import { beforeEach, describe, expect, it, vi } from "vitest";
import { assertExplicitAgentSelectedModelForHire } from "../services/agent-hiring.js";

const { listAdapterModelsMock } = vi.hoisted(() => ({
  listAdapterModelsMock: vi.fn(),
}));

vi.mock("../adapters/index.js", () => ({
  listAdapterModels: listAdapterModelsMock,
}));

describe("assertExplicitAgentSelectedModelForHire", () => {
  beforeEach(() => {
    listAdapterModelsMock.mockReset();
  });

  it("allows board-created hires to omit a model", async () => {
    await expect(
      assertExplicitAgentSelectedModelForHire("user", "cursor", {}),
    ).resolves.toBeUndefined();
  });

  it("rejects agent-created hires without an explicit model", async () => {
    await expect(
      assertExplicitAgentSelectedModelForHire("agent", "cursor", {}),
    ).rejects.toThrow(
      "Agent-created hires must set adapterConfig.model explicitly from the available models for that adapter",
    );
  });

  it("rejects agent-created hires when the model is not available", async () => {
    listAdapterModelsMock.mockResolvedValue([
      { id: "auto", label: "auto" },
      { id: "gpt-5.3-codex-high", label: "gpt-5.3-codex-high" },
    ]);

    await expect(
      assertExplicitAgentSelectedModelForHire("agent", "cursor", { model: "sonnet-4.6" }),
    ).rejects.toThrow(
      "Agent-created hires must choose adapterConfig.model from the available cursor models",
    );
  });

  it("allows agent-created hires when the model is in the available list", async () => {
    listAdapterModelsMock.mockResolvedValue([
      { id: "auto", label: "auto" },
      { id: "gpt-5.3-codex-high", label: "gpt-5.3-codex-high" },
    ]);

    await expect(
      assertExplicitAgentSelectedModelForHire("agent", "cursor", { model: "gpt-5.3-codex-high" }),
    ).resolves.toBeUndefined();
  });
});
