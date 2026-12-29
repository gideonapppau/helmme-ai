import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "What helmme does" };
const DOES: [string, string, string, string][] = [
  ["Keeps anything", "Links, notes, photos, PDFs and Word files. You never have to name, tag or sort them.", "/save", "Save"],
  ["Works without internet", "Open helmme on this device once. After that you can save here with no internet, and it goes in when you’re back.", "/save", "Save"],
  ["Finds it by what else was going on", "Ask for “the recipe from when I was moving house”. It uses your other saves to work out when that was, and says why it picked something.", "/", "Search"],
  ["Writes you an answer", "Ask a bigger question, then choose “Write an answer from these”. Each number opens the save it came from. If a line is wrong, say so.", "/", "Ask"],
  ["Brings old things back", "When something old fits what you’re saving now, it shows up under the search with the reason.", "/week", "This week"],
  ["Guesses what things are about", "Topics and names are only guesses. You can take off a wrong one on any save.", "/archive?view=topics", "Topics"],
  ["Spots things you saved twice", "You decide if they’re the same. You can undo it.", "/tidy", "Clean up"],
  ["Gives it all back", "Download your saves, or delete them for good.", "/settings", "Settings"],
];
const LATER: [string, string][] = [
  ["More say over privacy", "Mark a save as private, and choose what AI may read."],
  ["“Don’t show me this again”", "For old saves you’d rather leave alone."],
  ["Answers that stay", "Keep a written answer and see it change as you save more."],
  ["What keeps coming up", "The ideas you return to, and the ones you left behind."],
  ["More ways in", "A phone app, Apple Notes and TikTok."],
];
export default function AboutPage() {
  return (
    <div className="stack slim">
      <div className="head"><div><h1>Save anything.<br />Find it later.</h1><p>You save it. helmme does the remembering.</p></div></div>
      <ul className="rows">{DOES.map(([what, how, to, name]) => <li key={what}><div><h2 className="small">{what}</h2><p>{how}</p></div><Link className="btn quiet" href={to} aria-label={`${name}: ${what}`}>{name}</Link></li>)}</ul>
      <section className="stack"><div className="head"><div><h2>Not here yet</h2><p>We want to build these next.</p></div></div>
        <ul className="rows">{LATER.map(([what, how]) => <li key={what}><div><h3>{what}</h3><p>{how}</p></div></li>)}</ul></section>
    </div>
  );
}
