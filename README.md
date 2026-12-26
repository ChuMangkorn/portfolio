# Mangkorn Chulaprungrueang: portfolio

[![I design how AI teams work](site/share.jpg)](https://portfolio-omega-livid-27.vercel.app/)

**Open it: https://portfolio-omega-livid-27.vercel.app/**

I am a software engineer in Bangkok. I built a team of four AI agents to help me turn client requests into tested software. This repository is the website that shows that work.

## Try these first

- **[Night truck](https://portfolio-omega-livid-27.vercel.app/drive/)**: drive a dragon truck down a wet mountain road at dusk. It runs on a WebGPU renderer made for this one scene, with no game engine. Browsers without WebGPU get a film of the same road.
- **[Order twice, pay once](https://portfolio-omega-livid-27.vercel.app/shop/)**: slow internet, you press Order again. Do you pay twice? Try the shop with and without protection.
- **[What did the note leave out?](https://portfolio-omega-livid-27.vercel.app/leng/)**: an AI checker compares a note to the team with the client's letter. One of its two examples is there because the checker gets it wrong.

The other eleven works are case studies. Clients are never named, and [this note](docs/adr/0001-anonymized-case-studies.md) says why.

## How it was made

I decide what a piece is for, what stays out and what goes online. AI agents write the code. A separate AI agent reviews the result and can send it back.

It does send things back. It stopped the last draft before the site first went online: a Close button did not work in the engine Safari uses, and two pages spoke as if a server was running when it was not. Both were fixed and checked again.

## How it works

- Plain HTML, CSS and JavaScript. No framework and no build step. The Blender scenes, the two servers and their tests are not in this repository.
- The opening is a film rendered in Blender. The page decodes it picture by picture with WebCodecs and ties it to the scroll. Where that is not possible, it uses an ordinary video.
- The shop and the lanterns are drawn with WebGL 2.
- The shop and the note checker were built with a server each. Those servers are not online yet, so here the shop runs in your browser and the checker plays back recorded answers. The pages say so.
- The first page downloads about 14 MB on a phone and 19 to 31 MB on a computer. On a slow line a phone gets a smaller film.

Tested in Chrome and in WebKit, the engine Safari uses, at desktop and phone sizes. Not tested yet: Firefox and screen readers.

## What is where

| Path | What |
|---|---|
| `site/` | Everything that is online |
| `vercel.json` | Tells the host to serve `site/` as it is |
| `docs/adr/` | Decisions. The first one still holds, the second belongs to the earlier site |
| everything else | The earlier site, built with Next.js. Kept for its history, not online |

## Run it

```bash
python3 -m http.server 8000 --directory site
```

Then open http://localhost:8000

## Credits

The sound recordings are CC0, from freesound.org: [shop](site/shop/SOUNDS.md), [lanterns](site/leng/sounds/CREDITS.txt). Truck: engine by [beroland1](https://freesound.org/s/167428/), reversing beeper by [Disasteradio](https://freesound.org/s/197166/), air brake by [Filmscore](https://freesound.org/s/823069/).
