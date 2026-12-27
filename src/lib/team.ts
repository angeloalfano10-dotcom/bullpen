import type { AgentId } from "./state";

export const TEAM: { id: AgentId; name: string; role: string; does: string; starters: string[] }[] = [
  {
    id: "elena",
    name: "Elena",
    role: "Strategy",
    does: "Decides what matters this week and sharpens your offer.",
    starters: ["What should I do today?", "Is my price right?", "Make my offer simpler"],
  },
  {
    id: "marcus",
    name: "Marcus",
    role: "Research",
    does: "Searches the web for buyers, competitors and prices.",
    starters: ["Find competitors near me", "Research what others charge", "Where do my buyers hang out?"],
  },
  {
    id: "sam",
    name: "Sam",
    role: "Website",
    does: "Writes and improves the words on your page.",
    starters: ["How can my page be clearer?", "Write an FAQ", "Give me three better headlines"],
  },
  {
    id: "maya",
    name: "Maya",
    role: "Sales",
    does: "Writes the messages that get people to reply.",
    starters: ["Write a cold message", "Draft a follow-up", "Handle “it's too expensive”"],
  },
];

export const agent = (id: string) => TEAM.find((a) => a.id === id) ?? TEAM[0];
