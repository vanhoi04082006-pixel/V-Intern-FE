import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { MentorConversation } from "@/ui-ux/lib/types";
import StudentMentor from "./student-mentor";

const { getConversation, listConversations, sendMentorMessage } = vi.hoisted(() => ({
  getConversation: vi.fn(), listConversations: vi.fn(), sendMentorMessage: vi.fn(),
}));
vi.mock("@/ui-ux/lib/api/mentor", () => ({ getConversation, listConversations, sendMentorMessage }));

const question = "Làm sao để chia nhỏ nhiệm vụ?";
const conversation: MentorConversation = { id: "conversation", title: "Hỏi về dự án", archived: false, messages: [] };
const savedConversation: MentorConversation = {
  ...conversation,
  messages: [{ id: "from-server", from: "me", text: question, at: "2026-11-23T09:00:00Z" }],
};

const scrollTo = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollTo");
beforeAll(() => Object.defineProperty(HTMLElement.prototype, "scrollTo", { configurable: true, value: () => undefined }));
afterAll(() => {
  if (scrollTo) Object.defineProperty(HTMLElement.prototype, "scrollTo", scrollTo);
  else Reflect.deleteProperty(HTMLElement.prototype, "scrollTo");
});

beforeEach(() => {
  vi.resetAllMocks();
  listConversations.mockResolvedValue([conversation]);
  getConversation.mockResolvedValue(conversation);
  sendMentorMessage.mockRejectedValue(new Error("AI unavailable"));
});

async function sendQuestion() {
  render(<StudentMentor />);
  const composer = await screen.findByRole("textbox", { name: "Nhập câu hỏi cho trợ lý ảo" });
  const send = screen.getByRole("button", { name: "Gửi tin nhắn cho trợ lý ảo" });
  await waitFor(() => expect(composer).toBeEnabled());
  fireEvent.change(composer, { target: { value: question } });
  fireEvent.click(send);
  await waitFor(() => expect(sendMentorMessage).toHaveBeenCalledWith(conversation.id, question));
  return { composer, send, history: within(screen.getByRole("log")) };
}

it("keeps a saved question in history without restoring a second copy to the composer", async () => {
  getConversation.mockResolvedValueOnce(conversation).mockResolvedValueOnce(savedConversation);
  const { composer, send, history } = await sendQuestion();

  await waitFor(() => expect(getConversation).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(history.getAllByText(question, { exact: true })).toHaveLength(1));
  expect(composer).toHaveValue("");
  expect(send).toBeDisabled();
});

it("restores the draft when the refreshed history confirms the question was not saved", async () => {
  const { composer, history } = await sendQuestion();

  await waitFor(() => expect(composer).toHaveValue(question));
  expect(getConversation).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(history.queryByText(question, { exact: true })).toBeNull());
});

it("does not confuse an earlier successful question with a new unsaved copy of the same text", async () => {
  const answered = {
    ...savedConversation,
    messages: [...savedConversation.messages, { id: "reply", from: "ai" as const, text: "Hãy chia theo đầu ra.", at: "2026-11-23T09:00:01Z" }],
  };
  sendMentorMessage.mockResolvedValueOnce({ conversation: answered });
  getConversation.mockResolvedValueOnce(conversation).mockResolvedValueOnce(answered);
  const { composer, send, history } = await sendQuestion();
  expect(await history.findByText("Hãy chia theo đầu ra.")).toBeInTheDocument();

  fireEvent.change(composer, { target: { value: question } });
  fireEvent.click(send);

  await waitFor(() => expect(getConversation).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(composer).toHaveValue(question));
  await waitFor(() => expect(history.getAllByText(question, { exact: true })).toHaveLength(1));
});
