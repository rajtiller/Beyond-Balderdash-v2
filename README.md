# Beyond Balderdash v2

A real-time web version of Beyond Balderdash: everyone sees an obscure word, privately writes a fake definition, then votes on which definition is real. No talking, no texting: submissions and votes happen privately in the app.

**Status: Phase 1, a local prototype.** You play on one device against 2–5 simulated players, to tune the write → vote → reveal loop before adding networking.

## Run it

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:3000.

```bash
npm test
```

## How a round works

1. **Writing.** A word is shown with its category and a countdown. Each player privately writes a definition (up to 160 characters) and can edit it until the phase ends. Everyone sees *who* has submitted, never *what*.
2. **Voting.** As soon as everyone has submitted, or the timer runs out, all definitions plus the real one are shuffled and shown anonymously. Players vote privately for the one they think is real. You can't vote for your own, and you can change your vote until voting closes.
3. **Reveal.** Voting ends when everyone has voted or time is up. The real definition is shown along with who wrote each fake and who voted for it.

**Scoring** (configurable in `Settings`):

- +2 for voting for the real definition
- +1 for each other player who votes for your fake

The host can end writing or voting early, and moves the game on from each reveal. After the last round there's a podium and a rematch button.

## Prototype aids

- **View as**: the dropdown in the top bar shows the game exactly as any player sees it. This is how to check the private → public transition. You can also act as that player.
- **Game log**: a running log, so someone who looks away (or joins late, in Phase 2) can catch up.

## Code layout

```
src/game/         Pure, framework-free game logic (runs unchanged on a server)
  types.ts        State, actions, settings
  engine.ts       createGame + applyAction: a pure reducer that validates every action
  view.ts         viewFor(state, playerId): the redacted view one player may see
  bots.ts         Simulated players. They only see their own view
  words.ts        Starter word list (47 words, 5 categories) + decoy definitions
  rng.ts          Seeded RNG: a game replays identically from its seed + actions
  engine.test.ts  Rules tests (vitest)
src/components/
  useLocalGame.ts Runs the engine in the browser with a clock and the bots
  Setup.tsx       New-game screen
  Game.tsx        All in-game screens (writing, voting, reveal, final scores)
```

Design choices that set up Phase 2:

- **Server-authoritative by construction.** All rules live in `applyAction`. Time is passed in on each action (`now`) and deadlines are stored as timestamps, so a server can run the same reducer and send `TICK`s.
- **Privacy is enforced by data, not CSS.** The UI renders only `viewFor(state, playerId)`, which leaves out other players' submissions until voting and authors/votes until the reveal. A server sends each client only its own view.
- **Swap the hook, keep the components.** Phase 2 replaces `useLocalGame` with a hook that sends actions to a room server and receives a `PlayerView`.

Tech: Next.js 15, React 19, TypeScript, Tailwind CSS 4, Vitest. shadcn/ui and Zustand from the plan aren't added yet; the prototype doesn't need them, and they slot in without touching the engine.

## Roadmap

- **Phase 2 – Multiplayer:** PartyKit room server running `applyAction`; create/join with a 4-letter code; presence; reconnects (`SET_CONNECTED` already hands off the host role and stops the round waiting on absent players).
- **Phase 3 – Polish:** settings in the lobby, shuffle and score animations, sound, spectator mode.
- **Phase 4 – Content:** 200–500 words, custom word packs, alternate scoring (e.g. a bonus for writing a definition close to the real one).
