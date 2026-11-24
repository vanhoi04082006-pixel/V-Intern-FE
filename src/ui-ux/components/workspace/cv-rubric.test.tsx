import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { CvRubric } from "./cv-rubric";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/client", () => ({ request }));
vi.mock("@/ui-ux/lib/use-api", () => ({ useApi: () => ({ data: {}, loading: false }) }));

beforeEach(() => { request.mockReset(); });

function preview() {
  render(<CvRubric roundId="qa-round" />);
  fireEvent.click(screen.getByText("Quy chuẩn sàng lọc CV"));
  const file = new File(["%PDF-1.7"], "synthetic.pdf", { type: "application/pdf" });
  fireEvent.change(screen.getByLabelText("CV mẫu"), { target: { files: [file] } });
  fireEvent.click(screen.getByRole("button", { name: "Chấm thử" }));
}

it("keeps the preview form available when the server returns a partial result", async () => {
  request.mockImplementationOnce((_url, parse) => parse({ score: 82, assessments: { content: { reason: "Có thông tin" } } }));
  preview();

  expect(await screen.findByRole("alert")).toHaveTextContent(/Dữ liệu trả về/);
  expect(screen.getByRole("button", { name: "Chấm thử" })).toBeEnabled();
  expect(screen.queryByText(/Điểm thử/)).not.toBeInTheDocument();
});

it("renders all four assessments from a complete preview", async () => {
  const assessment = { reason: "Bằng chứng trong hồ sơ mẫu" };
  request.mockImplementationOnce((_url, parse) => parse({
    score: 82, assessments: { content: assessment, layout: assessment, presentation: assessment, readability: assessment },
  }));
  preview();

  expect(await screen.findByText(/Điểm thử 82\/100/)).toBeInTheDocument();
  expect(screen.getAllByRole("listitem")).toHaveLength(4);
});
