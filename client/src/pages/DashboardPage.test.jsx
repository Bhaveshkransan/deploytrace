import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "../api/client.js";
import DashboardPage from "./DashboardPage.jsx";

vi.mock("../api/client.js", () => ({ apiRequest: vi.fn() }));
vi.mock("../context/AuthContext.jsx", () => ({
  useAuth: () => ({ user: { name: "Riya Shah" } }),
}));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 0, 15, 9));
  apiRequest.mockImplementation((path) => {
    if (path === "/stats") {
      return Promise.resolve({
        totalServices: 1,
        healthyServices: 1,
        failingServices: 0,
        downServices: 0,
        activeIncidents: 0,
        deploymentsLastSevenDays: 2,
        averageResolutionMs: null,
      });
    }
    if (path.startsWith("/services")) {
      return Promise.resolve({
        services: [
          {
            _id: "service-1",
            name: "Payments API",
            environment: "production",
            status: "healthy",
          },
        ],
      });
    }
    return Promise.resolve({ incidents: [] });
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("dashboard", () => {
  it("renders owner statistics and links to the monitored service", async () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "Good morning, Riya" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Payments API")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Payments API/ })).toHaveAttribute(
      "href",
      "/services/service-1",
    );
  });
});
