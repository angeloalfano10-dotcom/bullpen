// Ready-made ideas that need no experience. Shown the moment a city is entered, with no waiting.
// Prices are rough US starting points; the screen tells people to check locally.
import type { Idea } from "./ideas";

export interface Starter extends Omit<Idea, "why"> {
  cost: number;
  car: boolean;
}

const make = (name: string, pitch: string, offer: string, price: string, cost: number, car: boolean, firstWeek: string, points: string[]): Starter =>
  ({ name, pitch, offer, price, cost, car, firstWeek, points });

export const STARTERS: Starter[] = [
  make("Window Cleaning", "Clean windows for homes and small shops.", "Outside windows washed and frames wiped", "$45 per visit", 40, false, "Offer three nearby shops a first clean at half price.", ["Streak-free finish", "Before you open", "No contract"]),
  make("Dog Walking", "Walk dogs for people who work long days.", "A 30 minute walk with a photo afterwards", "$18 per walk", 0, false, "Tell ten neighbours and post in the local pet group.", ["Same walker every time", "Photo after each walk", "Flexible days"]),
  make("Yard Cleanup", "Rake, weed and haul away yard waste.", "Two hours of weeding, raking and bagging", "$60 per visit", 50, false, "Knock on doors with overgrown yards and quote on the spot.", ["Bags and tools included", "Same week booking", "Tidy finish"]),
  make("Bin Cleaning", "Wash smelly trash bins on collection day.", "Both bins scrubbed, rinsed and deodorised", "$25 per visit", 150, true, "Leave flyers on one street the night before collection.", ["No more smell", "Done on bin day", "Monthly option"]),
  make("Car Detailing", "Clean cars in the customer's own driveway.", "Vacuum, wipe down and hand wash", "$70 per car", 80, true, "Detail one friend's car and photograph before and after.", ["We come to you", "Inside and out", "About two hours"]),
  make("Junk Removal", "Haul away what the trash truck will not take.", "Loading, hauling and drop-off of one truckload", "$95 per load", 0, true, "Check dump fees, then reply to people giving away furniture.", ["Same week pickup", "We do the lifting", "Price agreed first"]),
  make("Pet Sitting", "Feed and check on pets while owners are away.", "A daily drop-in with food, water and updates", "$20 per visit", 0, false, "Ask friends with pets who is travelling this month.", ["Daily photo updates", "Pets stay at home", "Plants watered too"]),
  make("Errand Runner", "Shopping and pickups for busy or older people.", "One hour of errands, receipts included", "$22 per hour", 0, true, "Put a card at a senior centre, library and pharmacy.", ["Groceries and pharmacy", "Friendly and reliable", "No subscription"]),
  make("Phone and TV Help", "Patient help with phones, TVs and Wi-Fi.", "One visit to set up or fix one everyday problem", "$35 per visit", 0, false, "Offer a free first session at a community centre.", ["Plain English", "At your kitchen table", "No jargon"]),
  make("Rental Turnovers", "Reset short-stay rentals between guests.", "Clean, fresh linens and a restock check", "$80 per turnover", 60, true, "Message five local hosts and offer one trial clean.", ["Photo report", "Same day turnaround", "Reliable timing"]),
  make("Moving Helper", "An extra pair of hands on moving day.", "Three hours of packing, lifting and loading", "$90 per move", 0, false, "Post in local groups at the end of the month.", ["No truck needed", "Careful with your things", "Book by the hour"]),
  make("Pressure Washing", "Blast grime off driveways and patios.", "One driveway or patio washed", "$120 per job", 200, true, "Borrow or rent a washer and do one before-and-after job.", ["Visible difference", "Done in an afternoon", "Free estimate"]),
];
