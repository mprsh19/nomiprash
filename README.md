<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="logo/nomiprash-logo-dark.svg">
  <img src="logo/nomiprash-logo.svg" alt="NomiPrash" width="380">
</picture>
</p>

[Bahasa Indonesia](README.id.md)

Estimate the nominal size and the ISO 286 fit from hole and shaft measurements. For reverse engineering, when you have the part but not its drawing.

**[Open NomiPrash online](https://mprsh19.github.io/nomiprash/)**. Free, nothing to install.

![Enter readings, get the nominal size and three candidate fits](docs/demo-en.gif)

## What it does

- Finds the nominal size itself, from 1 to 500 mm. You do not need to know it first.
- Gives three candidate fits, each with a confidence percentage.
- Takes the error of your measuring tool and possible wear into account.
- Accepts up to 20 pairs of the same part, which makes the estimate sharper.
- Says so when the fit is probably not among the 30 it knows.
- Indonesian and English, light and dark, phone and desktop.

## Use it

1. Measure the hole and the shaft, ideally at three positions each.
2. Enter the readings, then choose the measuring tool and the part condition.
3. Read the nominal size and the three candidate fits.

To use it offline, download this repository and open `index.html`.

You can also call the engine from code:

```js
const NomiPrash = require("./nomiprash-engine.js");

const r = NomiPrash.guess({
  hole:  { readings: [25.012, 25.011, 25.013], tool: "insideMicrometer",  wear: "new" },
  shaft: { readings: [24.985, 24.986, 24.984], tool: "outsideMicrometer", wear: "new" },
});
r.nominal;     // 25
r.candidates;  // three fits with confidence, limits and clearance
```

## How reliable is it

**The result is an estimate.** These figures come from simulation. It has not been tested on a set of real parts yet.

| New parts | Top guess is right |
| --- | --- |
| Micrometer, 5 pairs | 89% |
| Micrometer, 1 pair | 54% |
| Caliper, 5 pairs | 44% |
| Caliper, 1 pair | 30% |

Do not use it as the only basis for critical or safety-related parts. Check the drawing and the standard. Details: [docs/pemeriksaan.md](docs/pemeriksaan.md) (Indonesian).

Not covered: sizes below 1 mm or above 500 mm, inch fits, threads, bearings, keys, out-of-round or tapered parts, and temperature.

## Privacy

Everything is calculated in your browser. There is no server, account, analytics or cookie, and the page is set to block outgoing connections. Saved measurements stay in your browser until you delete them or save them to a file.

## About the standard

Tolerances are calculated from formulas, with corrections where published values differ. No text or tables of the standard are included. For official values, buy ISO 286-1 and ISO 286-2 from ISO or your national standards body. This project is not affiliated with or endorsed by ISO.

## Test

```
node test/nomiprash-uji.js cepat   # quick checks
node test/nomiprash-uji.js         # with simulation, about 5 minutes
```

## Licence

Copyright 2026 M.Prash. [Apache License 2.0](LICENSE). You may use, change and share it, also commercially, as long as you keep the copyright notices and the [NOTICE](NOTICE) file. The fonts have their own licence, listed in NOTICE.
