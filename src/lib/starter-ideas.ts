// Ready-made ideas that can all be built and run from a chair. Shown at once, with no waiting.
import type { Idea } from "./ideas";

export const TOPICS = ["Small businesses", "Creators", "Everyday life", "Learning", "Money", "Fun"] as const;
export interface Starter extends Omit<Idea, "why"> {
  topic: (typeof TOPICS)[number];
}

const make = (topic: Starter["topic"], name: string, pitch: string, offer: string, price: string, firstWeek: string, points: string[]): Starter =>
  ({ topic, name, pitch, offer, price, firstWeek, points });

export const STARTERS: Starter[] = [
  make("Small businesses", "Booking Reminders", "Texts that stop salon clients forgetting appointments.", "Automatic reminders and one-tap rescheduling", "$19 a month", "Ask five salons how many no-shows they had last week.", ["Fewer no-shows", "Set up in minutes", "Clients reply to reschedule"]),
  make("Creators", "Sponsor Tracker", "Keeps a creator's brand deals and payments in one place.", "Deals, due dates and unpaid invoices on one screen", "$12 a month", "Ask three creators how they track deals now.", ["Never miss a post date", "Chase late payments", "See your year"]),
  make("Everyday life", "Meal Planner", "A week of dinners and a shopping list from your budget.", "A new plan and list every week", "$7 a month", "Make plans by hand for five friends and note what they swap.", ["Fits your budget", "One shopping list", "Swap any meal"]),
  make("Learning", "Quiz Maker", "Tutors turn lesson notes into practice quizzes.", "Quizzes and progress for each student", "$12 a month", "Turn one tutor's notes into a quiz for free.", ["Made from your notes", "Marks itself", "See weak spots"]),
  make("Money", "Invoice Chaser", "Polite, automatic follow-ups on unpaid invoices.", "Reminder emails that stop when you are paid", "$12 a month", "Ask freelancers who owes them money right now.", ["Get paid sooner", "No awkward emails", "Stops when paid"]),
  make("Fun", "Clan Scheduler", "Gaming groups pick a time everyone can play.", "Polls, reminders and a shared calendar", "$6 a month", "Set it up free for one active gaming server.", ["No more guessing", "Time zones handled", "Automatic reminders"]),
  make("Small businesses", "Review Replies", "Drafts replies to online reviews for busy restaurants.", "A ready reply for every new review", "$15 a month", "Offer to write ten replies free for one restaurant.", ["Reply in seconds", "Sounds like you", "Nothing posts without approval"]),
  make("Creators", "Caption Desk", "Turns one video description into posts for every platform.", "Captions and tags in your own voice", "$10 a month", "Do a week of captions for one creator as a sample.", ["One input, many posts", "Your tone", "Saves an hour a day"]),
  make("Everyday life", "Pet Records", "Vaccines, meds and vet notes for every pet.", "Records with reminders you can share with a vet", "$5 a month", "Ask in a pet group what people lose track of.", ["Never miss a dose", "Share with sitters", "Everything in one place"]),
  make("Learning", "Flashcard Coach", "Flashcards from any notes, timed for exams.", "Daily cards planned around your exam date", "$6 a month", "Make a deck for one popular class and share it.", ["Paste your notes", "Ten minutes a day", "Ready by exam day"]),
  make("Money", "Subscription Spotter", "Shows what you pay every month and what renews next.", "A list of renewals with warnings before each one", "$4 a month", "Help five people list theirs and add up the total.", ["No surprise charges", "Cancel in time", "See the yearly cost"]),
  make("Fun", "Niche Job Board", "Jobs for one passionate community, such as game artists.", "A featured listing for 30 days", "$49 per listing", "Post twenty real openings by hand.", ["Reach the right people", "Live in minutes", "No agency fees"]),
  make("Small businesses", "Quote Builder", "Contractors make clean, priced quotes on their phone.", "Branded quotes sent as a link", "$29 a month", "Rebuild one contractor's last quote to show them.", ["Quote on the spot", "Looks professional", "See when it is opened"]),
  make("Creators", "Testimonial Wall", "Collects and shows off kind words from customers.", "A request link and an embeddable wall", "$15 a month", "Set it up free for a freelancer you follow.", ["One link to collect", "Looks good anywhere", "You approve each one"]),
  make("Everyday life", "RSVP Pages", "A wedding or party page that tracks who is coming.", "One event page with RSVPs and meal choices", "$39 per event", "Make a free page for someone you know who is planning.", ["No spreadsheets", "Guests reply in seconds", "Export the list"]),
  make("Money", "Template Shop", "Sell budget and business spreadsheets you make once.", "A polished template with a short guide", "$15 once", "Make one template people ask about in forums.", ["Ready to use", "Simple to edit", "Instant download"]),
  make("Fun", "Paid Newsletter", "A weekly shortlist on something you already follow.", "One useful email every week", "$8 a month", "Send three free issues to anyone who asks.", ["Saves research time", "Five-minute read", "Cancel any time"]),
  make("Fun", "Trivia Nights", "Ready-made quiz packs for pubs and offices.", "A new pack with slides every week", "$20 a month", "Run one pack free for a local pub or team.", ["No prep", "Fresh every week", "Works on any screen"]),
];
