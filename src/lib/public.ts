// Public pages: which account owns an address, and adding people to their list.
import { blobs, hosted, runWithData } from "./data";
import { getState, save } from "./store";

/** Reserve a page address, adding a number if someone else has it. */
export async function claimSlug(wanted: string, userId: string): Promise<string> {
  if (!hosted()) return wanted;
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? wanted : `${wanted}-${n}`;
    const taken = await blobs().set(`slug/${slug}`, userId, { onlyIfNew: true });
    if (taken.modified || (await blobs().get(`slug/${slug}`, { type: "text" })) === userId) return slug;
  }
  return `${wanted}-${userId.slice(0, 8)}`;
}

async function inOwnersData<T>(slug: string, work: () => T): Promise<T | null> {
  const owner: string | null = hosted() ? await blobs().get(`slug/${slug}`, { type: "text" }) : "local";
  if (!owner) return null;
  return runWithData(owner, "", async () => (getState().page?.published && getState().page!.slug === slug ? work() : null));
}

export const findPage = (slug: string) => inOwnersData(slug, () => getState().page);

export async function joinList(slug: string, email: string): Promise<boolean> {
  const added = await inOwnersData(slug, () => {
    const state = getState();
    if (state.signups.length < 2000 && !state.signups.some((s) => s.email === email)) {
      state.signups.push({ email, at: new Date().toISOString() });
      save();
    }
    return true;
  });
  return Boolean(added);
}
