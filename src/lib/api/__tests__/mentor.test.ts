import { describe, it, expect, vi } from "vitest";
import {
  parseConversation,
  parseConversationPage,
  parseMentorDetail,
  sendMentorMessage,
  cancelMentorMessage,
} from "../mentor";
import { request } from "../client";
vi.mock("../client", () => ({ request: vi.fn() }));
const conversation = {
  id: "c",
  title: null,
  status: "active",
  createdAt: "2026-10-08",
  updatedAt: "2026-10-08",
  lastMessageAt: null,
};
describe("Mentor actual Nest contract", () => {
  it("accepts missing title and activity", () =>
    expect(parseConversation(conversation).title).toBeNull());
  it("parses the explicit items pagination exception", () => {
    const page = parseConversationPage({
      items: [conversation],
      total: 21,
      page: 1,
      pageSize: 20,
    });
    expect(page.totalPages).toBe(2);
  });
  it("rejects fake role and archived status drift", () =>
    expect(() =>
      parseConversation({ ...conversation, status: "deleted" }),
    ).toThrow());
  it("never silently presents an invalid assistant reply", () =>
    expect(() =>
      parseMentorDetail({
        conversation,
        messages: [
          {
            id: "m",
            role: "system",
            content: "private prompt",
            aiRunId: null,
            createdAt: "date",
          },
        ],
      }),
    ).toThrow());
  it("sends only content to own conversation endpoint", async () => {
    await sendMentorMessage("c", "Giúp tôi với task");
    expect(request).toHaveBeenCalledWith(
      "/intern/me/ai-mentor/conversations/c/messages",
      expect.any(Function),
      { method: "POST", body: { content: "Giúp tôi với task" } },
    );
  });
  it("preserves an opaque send identity and optional saved-turn identity", async () => {
    await sendMentorMessage("c", "Question", "task", { requestId: "intent-1", retryMessageId: "saved-1" });
    expect(request).toHaveBeenLastCalledWith(
      "/intern/me/ai-mentor/conversations/c/messages", expect.any(Function),
      { method: "POST", body: { content: "Question", taskId: "task", requestId: "intent-1", retryMessageId: "saved-1" } },
    );
  });
  it("parses server ordering capability and bounded generation state without exposing lease metadata", () => {
    const detail = parseMentorDetail({ conversation, orderingEnabled: true, messages: [{
      id: "m", role: "user", content: "Question", aiRunId: null, createdAt: "date",
      requestId: "intent-1", generationState: "unknown", generationLeaseOwner: "private",
    }] });
    expect(detail.orderingEnabled).toBe(true);
    expect(detail.messages[0].generationState).toBe("unknown");
    expect(detail.messages[0]).not.toHaveProperty("generationLeaseOwner");
    expect(() => parseMentorDetail({ conversation, orderingEnabled: "yes", messages: [] })).toThrow();
  });
  it("cancels only the addressed message using the authenticated own route", async () => {
    await cancelMentorMessage("c", "m");
    expect(request).toHaveBeenLastCalledWith(
      "/intern/me/ai-mentor/conversations/c/messages/m/cancel", expect.any(Function), { method: "POST" },
    );
  });
});
