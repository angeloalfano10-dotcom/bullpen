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
    does: "Searches the web for users, competitors and prices.",
    starters: ["Who else is doing this?", "Research what others charge", "Where do my users hang out?"],
  },
  {
    id: "sam",
    name: "Sam",
    role: "Building",
    does: "Writes your page and the instructions for building your product.",
    starters: ["What should version one do?", "How can my page be clearer?", "Which builder should I use?"],
  },
  {
    id: "maya",
    name: "Maya",
    role: "Sales",
    does: "Writes the messages that get people to reply.",
    starters: ["Write a launch post", "Draft a follow-up", "Handle “it's too expensive”"],
  },
];

export const agent = (id: string) => TEAM.find((a) => a.id === id) ?? TEAM[0];
