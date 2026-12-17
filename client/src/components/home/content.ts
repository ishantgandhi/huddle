// All landing-page copy lives here so the section components stay markup-only.
import { L } from "./looks";

export const GITHUB_URL = "https://github.com/ishantgandhi/huddle";

export const WHY = [
  {
    title: "Prompting is usually solo",
    body: "Teams paste drafts back and forth in chat. Here everyone works on the same prompt at the same moment.",
    peek: { look: L.maya, side: "right" as const },
  },
  {
    title: "One answer, one room",
    body: "A single run streams live to everyone, so you're all reacting to the same output.",
    peek: { look: L.dev, side: "left" as const },
  },
  {
    title: "The chat sticks around",
    body: "History is saved with the room. Come back tomorrow and pick up where you left off.",
    peek: { look: L.sam, side: "right" as const },
  },
  {
    title: "No accounts",
    body: "Open a link, type your name, start writing.",
    peek: { look: L.nia, side: "left" as const },
  },
];

export const AUDIENCE = [
  {
    title: "Friends and classmates",
    body: "Work out a good prompt together instead of trading screenshots.",
    look: L.ivy,
  },
  {
    title: "Teams",
    body: "Tune a prompt with everyone in the room, then run it once for all.",
    look: L.zed,
  },
  {
    title: "Teachers and workshop hosts",
    body: "Everyone edits, only you press Run.",
    look: L.rex,
  },
  {
    title: "Demos and interviews",
    body: "Share one link and show the whole thing live.",
    look: L.gus,
  },
];

export const STEPS = [
  { title: "Create a room", body: "Name it and pick who can run.", slot: 2 },
  { title: "Send the link", body: "Anyone with it can join.", slot: 4 },
  {
    title: "Edit together",
    body: "Live cursors, one shared prompt box.",
    slot: 6,
  },
  {
    title: "Press Run",
    body: "The answer streams to everyone at once.",
    slot: 1,
  },
];

export const MODES = [
  {
    mode: "own-key" as const,
    title: "Everyone brings their own key",
    body: "Each person runs with their own API key (Anthropic, OpenAI or Gemini), so nobody pays for anyone else.",
    best: "friends and open rooms",
  },
  {
    mode: "host-runs" as const,
    title: "Only the host runs",
    body: "Everyone edits, only you press Run.",
    best: "workshops and demos",
  },
  {
    mode: "shared-key" as const,
    title: "Everyone runs on the host's key",
    body: "You share your key for the session and anyone can run on it. It's held in server memory only and wiped when you leave.",
    best: "small trusted groups",
  },
];

export const ROADMAP = [
  {
    title: "Build software together",
    body: "A shared code editor next to the chat, so a room can write and run code, not just prompts.",
    look: L.pip,
  },
  {
    title: "Solo prompting, shared workspace",
    body: "Everyone works in the same room, but each person prompts on their own, and the changes land in one shared project.",
    look: L.lou,
  },
];

export const FAQ = [
  {
    q: "Why not just use ChatGPT or Claude?",
    a: "Group chats let everyone send their own messages. In Huddle the whole room edits one prompt together, with live cursors, before anyone presses Run, and then everyone watches the same answer stream in. No accounts, and you pick who runs and whose key is used.",
  },
  {
    q: "What does it cost?",
    a: "Huddle is free. Each run uses an API key from Anthropic, OpenAI or Gemini, either yours or the host's, depending on the room's mode.",
  },
  {
    q: "Do I need an account?",
    a: "No. Open a link, pick a name, start.",
  },
  {
    q: "How many people can join a room?",
    a: "Up to 20 people.",
  },
  {
    q: "How long do rooms last?",
    a: "Rooms are saved so you can come back to them. Huddle is a demo project, so old rooms may be cleared out from time to time.",
  },
];
