# Around: find it by what else was going on

> "that rice recipe from when I was looking for a flat"

The word "flat" isn't in the recipe, so an ordinary search looks for the wrong thing. helmme treats the second half as a **landmark**: something the user also saved, which shows when it was.

1. **Split the question.** "rice recipe" is the thing. "flat" is the landmark. "when" means around that time; "before" and "after" work too. Ordinary searches ("when to use postgres") are left alone.
2. **Find the stretch.** Look up everything saved about flats. Saves no more than 10 days apart are one stretch of life. There can be several, and the one with the most in it counts most.
3. **Look there first.** A save inside the stretch gets full marks for time. Outside it, the marks fade over about a week (two weeks for "before" and "after").
4. **Never hide anything.** People remember wrongly. Time lifts a save, but one from another month still shows further down.
5. **Say why.** "You saved it two days after “Two-bedroom flat in Madina”."

It needs no AI and no key: it uses the search helmme already has, twice. If nothing matches the landmark, the ordinary search runs instead.

The website's demo has the same rules in `apps/site/src/around.ts`. Both must pass `testdata/cases.json`, so change them together.
