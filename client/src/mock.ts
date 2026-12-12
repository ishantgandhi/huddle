/** Placeholder people and messages for the chat UI — swap for real data later. */

export type MockPerson = {
  id: string;
  name: string;
  color: string;
};

export type MockStats = {
  ttftMs: number;
  totalMs: number;
  inputTokens?: number;
  outputTokens?: number;
};

export type MockMessage =
  | {
      id: string;
      role: "user";
      personId: string;
      text: string;
    }
  | {
      id: string;
      role: "assistant";
      text: string;
      stats?: MockStats;
    };

/** Display name in the top bar until rooms have titles. */
export const MOCK_ROOM_NAME = "Friday ship check";

export const MOCK_PEOPLE: MockPerson[] = [
  { id: "p1", name: "Ada-42", color: "#e06c75" },
  { id: "p2", name: "Hopper-17", color: "#61afef" },
  { id: "p3", name: "Curie-88", color: "#98c379" },
  { id: "p4", name: "Gauss-31", color: "#d19a66" },
];

export const MOCK_MESSAGES: MockMessage[] = [
  {
    id: "m1",
    role: "user",
    personId: "p1",
    text: "Can we sketch a shared prompt for the landing copy?",
  },
  {
    id: "m2",
    role: "assistant",
    text: "Sure — start with the product name, one sentence on the job it does, and a calm CTA. Keep the first viewport sparse so the brand can breathe.",
    stats: {
      ttftMs: 420,
      totalMs: 2100,
      inputTokens: 86,
      outputTokens: 54,
    },
  },
  {
    id: "m3",
    role: "user",
    personId: "p2",
    text: "Make the tone feel like a group chat, not a dashboard.",
  },
  {
    id: "m4",
    role: "assistant",
    text: "Got it. Right-align people in soft gray bubbles, leave the model reply plain on the left, and pin a rounded composer at the bottom.",
    stats: {
      ttftMs: 380,
      totalMs: 1850,
      inputTokens: 112,
      outputTokens: 41,
    },
  },
];
