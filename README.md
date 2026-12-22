# Beyond Balderdash v2

A real-time multiplayer web version of Beyond Balderdash: everyone sees something obscure (a word, a person, some initials, a film, a date or a real law), privately writes a convincing fake answer, then votes on which answer is real. No talking, no texting: submissions and votes happen privately in the app.

**Status: Phase 4, plus categories.** Six categories of built-in prompts, house packs, and scoring options. Online rooms work: create a room, share the 3-letter code or link, and play from any phone or laptop. You can also practice alone against bots. Rounds have an intro card, voting cards deal in, the reveal turns cards over one by one, scores count up, and there are sound effects (with a mute button).

## Run it locally

You need two terminals: one for the game server (a local Cloudflare Worker, via Wrangler), one for the website (Next.js).

```bash
npm install
```

```bash
npm run party
```

```bash
npm run dev
```

Open http://localhost:3000. To try multiplayer on one computer, open the room link in a second browser or a private window (each browser counts as a separate player).

```bash
npm test
```

## Deploy

Two free services: **Cloudflare** runs the game server (a Worker with one Durable Object per room, for live rooms and timers), and **Netlify** serves the website. Netlify can't host the game server itself, because rooms need connections that stay open.

1. **Game server (Cloudflare).** The GitHub Action in `.github/workflows/deploy-server.yml` deploys it; you only set up access once.
   1. Create a free account at dash.cloudflare.com and open *Workers & Pages* once, so the account gets its `workers.dev` subdomain.
   2. Create an API token: *My Profile → API Tokens → Create Token →* the **Edit Cloudflare Workers** template.
   3. Find your Account ID on the *Workers & Pages* overview page (right-hand side).
   4. In GitHub, open *Settings → Secrets and variables → Actions* and add the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
   5. Run the workflow: *Actions → Deploy game server → Run workflow.* Its log ends with the server's address, such as `https://beyond-balderdash.<your-subdomain>.workers.dev`.

   After that, it redeploys whenever `party/`, `src/game/`, `wrangler.jsonc` or the package files change on `main`. Until both secrets exist it skips the deploy, so pushes don't fail. To deploy from your own computer instead: `npx wrangler login`, then `npm run deploy:party`.

2. **Website (Netlify).** In Netlify: *Add new site → Import an existing project → GitHub →* this repository, then deploy. The build settings and the game server's address (`NEXT_PUBLIC_PARTYKIT_HOST`) come from `netlify.toml`; if your Worker's address is different, change it there. Every push to `main` redeploys the site.

## How to play

1. **Lobby.** Someone creates a room and becomes the host. Others join by scanning the QR code in the lobby, typing the room code or opening the invite link. The host picks the number of rounds, timer lengths and categories, can add bots to fill seats, and starts the game. Rooms hold 3–8 players; anyone past 8 watches as a spectator.
2. **Writing.** A prompt is shown with its category, its question and a countdown. Each player privately writes a fake answer (up to 160 characters) and can edit it until the phase ends. Everyone sees *who* has submitted, never *what*.
3. **Voting.** As soon as everyone has submitted, or the timer runs out, all the answers plus the real one are shuffled and shown anonymously. Players vote privately for the one they think is real. You can't vote for your own, and you can change your vote until voting closes. Once everyone has voted, voting closes after a 1.5s pause, so the last vote can be seen landing.
4. **Reveal.** Cards turn over one at a time: the fakes first, from the fewest votes to the most, showing who wrote each and who it fooled. The real answer comes last. Scores stay hidden (in the player list and the game log) until it's revealed, then count up, with ▲/▼ for players who moved. The next round starts by itself after a countdown (10, 20 or 30 seconds, or off), which the host can hold or skip.

**Scoring:** the host picks a preset or sets each value:

| Preset | Finding the real one | Per player your fake fools | Best bluff of the round |
| --- | --- | --- | --- |
| Classic (default) | +2 | +1 | – |
| Bluffer's game | +1 | +2 | +2 |
| Sleuth's game | +3 | +1 | – |

"Best bluff" goes to everyone tied for fooling the most players, if anyone was fooled.

**Fair play:**

- A fake identical to another player's is refused (case and punctuation don't count): two matching cards would give themselves away.
- If you write the real answer word for word, it's shown only once, as the real one, and you get the points for finding it. You can't also vote for it.

## Categories and prompts

Each round draws one prompt. The game first picks a category, then a prompt in it, so small categories come up as often as big ones. The host can limit play to some categories (none selected means all).

| Category | Players see | They write | Example |
| --- | --- | --- | --- |
| Words | An unusual word | What it means | *apricate*: to bask in the sun |
| People | A little-known real person | Who they were and what they're known for | *Sylvan Goldman*: invented the shopping cart |
| Initials | An acronym or abbreviation | What the letters stand for | *TASER*: Thomas A. Swift's Electric Rifle |
| Movies | A film title and year | What it's about | *Primer (2004)*: engineers build a time machine in a garage |
| Dates | A date | What happened on it | *July 16, 1935*: the first parking meter |
| Laws | The start of a real law | How it ends | *In Venice, it is illegal to…* feed the pigeons in St Mark's Square |

- **Built-in:** words in `src/game/wordlist.ts`, the rest in `src/game/prompts.ts`. Words are chosen so most players won't know them, but their roots give a hint (ailuro- means cat, -phile means lover). Every answer is a real fact in our own words. Tests keep the content tidy: no duplicates, answers under 160 characters (so they pass as player-written), and no definition that repeats its own word.
- **Bots** write fakes that suit the category. For initials they invent an expansion from the same letters.
- **House packs:** in the lobby the host pastes one prompt per line with its real answer, for example `zorp: The noise our dishwasher makes when it's done.` (`:`, ` - `, ` — `, `=` or a tab all work; lines starting with `#` are ignored). Lines are words unless a section line comes first: `[people]`, `[initials]`, `[movies]`, `[dates]` or `[laws]`. Up to 300 lines. Bad lines are reported by number before anything loads. Then pick built-in prompts, built-in plus house, or house only.
- **Privacy:** only the host who wrote the pack ever receives its answers. Other players get the number of lines, and the answer only at each reveal.

The host can end writing or voting early and moves the game on after each reveal. After the last round there's a podium and a rematch button.

**Room codes** are 3 letters. A room nobody has been in for 2 hours is cleared, so its code can be used again.

**Dropping out:** if you lose connection or reload, you keep your seat and score and rejoin automatically. After 8 seconds away, the round stops waiting for you. If the host leaves, another person present takes over. Bots never become host.

## How it works

```
party/server.ts   Room server (PartyServer on a Cloudflare Durable Object): one per room code
wrangler.jsonc    Cloudflare config for the game server
src/game/         Pure, framework-free game logic, shared by server and browser
  types.ts        State, actions, settings
  engine.ts       createGame + applyAction: a pure reducer that validates every action
  view.ts         viewFor(state, playerId): the redacted view one player may see
  protocol.ts     Messages between browser and server; player ids
  bots.ts         Simulated players and their scheduler. They only see their own view
  wordlist.ts     The built-in words
  prompts.ts      The built-in people, initials, movies, dates and laws
  words.ts        Categories and their questions, the room's prompt pool, and bots' fakes
  packs.ts        House pack parsing, with category sections
  rng.ts          Seeded RNG: a game replays identically from its seed + actions
  engine.test.ts  Rules and room tests (vitest)
src/app/          Pages: home (create/join), /room/[code], /practice
src/components/   useRoom (online), useLocalGame (practice), settings, identity
  game/           One file per screen (Lobby, Writing, Voting, Reveal, GameOver),
                  plus the reveal sequence, sound effects and shared pieces
```

- **Server-authoritative.** The room server runs the same reducer the tests cover. Clients send intentions ("vote for d3"); the server decides who sent it and when, applies it, and saves the result, so a room survives a server restart.
- **Privacy is enforced by data, not CSS.** Each connection receives only `viewFor(state, itsPlayerId)`: other players' answers stay off the wire until voting, and authors and votes until the reveal.
- **Identity without accounts.** Each browser keeps a random secret in local storage. The server derives your public player id from a hash of it, so seeing someone's id in the player list doesn't let you take their seat.
- **Bots' fakes** are built from parts (`src/game/bluffs.ts`), so they rarely repeat in a game.
- **The reveal is paced on each device.** The server scores the round at once; screens play the reveal from that, so a slow phone never holds up the room. The writing timer includes a 2.5s allowance for the round intro.
- **Timers follow the server's clock.** Deadlines are server timestamps; each client corrects for its own clock offset, so countdowns agree across devices.

Tech: Next.js 15, React 19, TypeScript, Tailwind CSS 4, PartyServer on Cloudflare Workers, Vitest. shadcn/ui and Zustand from the original plan aren't needed yet.

## Roadmap

- More prompts in every category; packs could be saved and shared between rooms.
- "Close enough" judging: let the host award points for an answer that's near the real one, not just identical.
