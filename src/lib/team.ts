import type { AgentId } from "./state";

export const TEAM: { id: AgentId; name: string; role: string; does: string; starters: string[] }[] = [
  { id: "elena", name: "Elena", role: "Strategy", does: "Sharpens what you sell and what you charge for it.", starters: ["What should I fix first?", "Is my price right?", "Make my offer harder to refuse"] },
  { id: "marcus", name: "Marcus", role: "Research", does: "Searches the web for your competitors, their prices and your next customers.", starters: ["Who am I up against?", "Research what others charge", "Where can I find more customers?"] },
  { id: "sam", name: "Sam", role: "Pages", does: "Builds you a page that turns visitors into enquiries.", starters: ["What's confusing on my website?", "Rewrite my opening line", "What should my page say first?"] },
  { id: "maya", name: "Maya", role: "Sales", does: "Writes the messages that win people over and bring them back.", starters: ["Win back an old customer", "Follow up on a quote", "Handle “it's too expensive”"] },
];

export const agent = (id: string) => TEAM.find((a) => a.id === id) ?? TEAM[0];
