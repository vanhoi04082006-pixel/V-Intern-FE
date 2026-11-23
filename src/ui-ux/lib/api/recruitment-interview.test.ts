import { beforeEach, expect, it, vi } from "vitest";
import { answerInterviewFollowUp, saveInterviewAnswer, startInterview } from "./recruitment-interview";

const request = vi.hoisted(() => vi.fn());
vi.mock("./client", () => ({ request }));

beforeEach(() => { request.mockReset(); });

it("opens the interview identified by the session envelope returned from POST", async () => {
  request.mockImplementationOnce((_path, parse) => parse({
    session: { id: "session-id", status: "in_progress", questionCount: 10 }, questions: [],
  }));

  await expect(startInterview()).resolves.toMatchObject({ id: "session-id", status: "in_progress", questionCount: 10 });
});

it("handles answer acknowledgments without replacing the conversation", async () => {
  request.mockImplementationOnce((_path, parse) => parse({ id: "answer-id", sessionQuestionId: "question-id" }));
  request.mockImplementationOnce((_path, parse) => parse({ saved: true }));

  await expect(saveInterviewAnswer("session-id", "question-id", "Ví dụ QA")).resolves.toBeUndefined();
  await expect(answerInterviewFollowUp("session-id", "question-id", "Bổ sung QA")).resolves.toBeUndefined();
});
