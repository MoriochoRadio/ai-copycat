<img src="docs/readme/banner_en.jpg" width="100%" alt="ai-copycat, Panbagi. Race and duel a double that learns your habits. Solo personal project, December 2026, built with an AI coding tool (Claude). After one lap the scripted driver is identified 22 times out of 24, after two games the scripted fighter is identified 6 times out of 6, no server (learning runs in the browser). The picture shows four cars, from a blank gray one to one fully covered in the player's livery">

<div align="center">

![JavaScript](https://img.shields.io/badge/JavaScript-no_build-F7DF1E?logo=javascript&logoColor=black) ![three.js](https://img.shields.io/badge/three.js-r160-000000?logo=threedotjs&logoColor=white) ![WebGL](https://img.shields.io/badge/WebGL-3D-990000?logo=webgl&logoColor=white) ![Web Worker](https://img.shields.io/badge/Web_Worker-learning_in_browser-4A6FA5) ![Node.js](https://img.shields.io/badge/Node.js-18_automated_tests-339933?logo=nodedotjs&logoColor=white) ![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-deployed-222222?logo=github&logoColor=white)

**Play now → [moriochoradio.github.io/ai-copycat](https://moriochoradio.github.io/ai-copycat/)** (UI in Korean)

[한국어](README.md) | **English**

</div>

> [!IMPORTANT]
> A solo personal project built with an AI coding tool (Claude). The code and docs were written by AI; what I decided and what AI did are listed [below](#work-split-with-ai). The likeness figures were measured on scripted players whose habits are written as rules. They have not been measured on real people yet.

## At a glance

<table>
<tr><th width="130" align="left">Intent</th><td>Make a racing and shooting game where the AI learns my habits and grows more like me the more we play</td></tr>
<tr><th align="left">Period · Team</th><td>Dec 30 – 31, 2026 · solo (13 commits before this cleanup)</td></tr>
<tr><th align="left">Stack</th><td>JavaScript (no build) · three.js r160 · Web Worker · hand-written neural network and training (Adam) · Node.js built-in test runner · GitHub Pages</td></tr>
<tr><th align="left">My role</th><td><b>Changed the candidate from a fighting game to racing and shooting, set the core idea that the AI takes on my habits as we play, created the public repository and deployed it with GitHub Pages.</b> Detailed design was left to AI</td></tr>
<tr><th align="left">Key results</th><td>Racing: from the driving of a double that learned one lap, the right one of eight scripted drivers was identified <b>22 times out of 24</b> (eight drivers × three tracks)<br>Duel: after two games, the double was closest to its own player for <b>all six</b> scripted fighters<br>All learning happens inside the browser, and records stay in that browser</td></tr>
</table>

<p align="center"><a href="#1-why-i-built-it">Why I built it</a> · <a href="#2-what-it-does">What it does</a> · <a href="#3-how-i-built-it">How I built it</a> · <a href="#4-results-and-limits">Results and limits</a> · <a href="#5-review">Review</a> · <a href="#code-and-running-it">Code and running it</a></p>

## 1. Why I built it

The first candidate was a fighting game. I changed it to racing and shooting and put one idea at the center: the opponent gradually becomes like me.

| Problem | Today | This project |
|---|---|---|
| **The&nbsp;same&nbsp;opponent** | Many games let you pick the opponent's skill as easy, normal or hard | The double learns from my record again after every lap and every game |
| **Little&nbsp;to&nbsp;learn&nbsp;from** | Training a network from scratch takes a great many records | It is trained beforehand on 320 practice drivers and 260 practice fighters, then adjusted only as far as needed to fit me |
| **Is&nbsp;it&nbsp;really&nbsp;alike?** | Saying it is alike proves nothing | Likeness is measured on laps and games not learned yet, and it drops when I play differently from usual |

## 2. What it does

The double starts as a plain gray car. The more it resembles me, the more of my livery moves onto it.

<img src="docs/readme/screens_en.jpg" width="100%" alt="Five game screens. 1 Racing: a green car chases the double through a corner. 2 One-on-one duel: meeting the double, a robot, at the container pier. 3 Armor that turns into yours: four robots with more of the player's pattern toward the right. 4 Salt road: a track around salt ponds at sunset. 5 Start screen of the deployed page: three tracks and buttons for racing, duel, find the real me, unseen road, my habits and garage, over a flat top-down view">

<p align="center"><sub>1 – 4 are scenes framed and shot with the game's own 3D drawing code. 5 is the deployed page on 2026-12-31 in a browser without WebGL, so it is the flat view; the numbers on it are records left in that browser, not test results.</sub></p>

| If you want to | What you can do |
|---|---|
| **Compete** | Race three laps, or duel one on one, first to three games. Bullets in the duel are stickers that stay where they hit |
| **See how alike it is** | A likeness score, my habits put into words, a game of picking the real me from two replays, and a prediction of my time on a road neither of us has seen |
| **Keep the double** | Call up "yesterday's me", saved every day, and send my double to a friend as a file or as text |

<details>
<summary>Controls</summary>

| Control | Computer | Phone |
|---|---|---|
| Racing: steer, accelerate, brake | Arrow keys or WASD | Drag with the left hand to steer, buttons on the right |
| Racing: slide | Tap Space | "미끄럼" button |
| Racing: view, back to the road, pause | C, R, P | Buttons at the top right |
| Duel: walk | WASD | Drag on the left side |
| Duel: aim | Mouse (arrow keys also work) | Drag on the right side |
| Duel: shoot, reload, dash | Left button, R, Shift | "쏘기", "장전", "대시" buttons |

Gamepads work too. Aiming speed and graphics quality are in the settings.
</details>

## 3. How I built it

Learning has two stages. First, a network was trained on practice drivers and fighters with all sorts of temperaments and stored in the repository. In the game, it finds the eight numbers that describe my temperament, adjusts the whole network a little, and in racing also memorizes the remaining difference at each spot of the road.

```mermaid
flowchart LR
    R[Set the direction<br/>racing · shooting · AI that copies my habits] --> A[Train beforehand<br/>320 drivers · 260 fighters]
    A --> B[I play<br/>one lap · one game]
    B --> C[Measure before learning<br/>likeness]
    C --> D[Fit to me<br/>8 numbers, network, spot differences]
    D --> E[The double's next lap · next game]
    E --> B
    D --> T[Test on scripted players<br/>8 drivers · 6 fighters]
    E --> P[Deploy<br/>GitHub Pages]
    classDef mine fill:#FFFFFF,stroke:#C8322B,stroke-width:3px,color:#C8322B
    classDef plain fill:#FFFFFF,stroke:#9AA0A8,stroke-width:1px,color:#2B3038
    class R,P mine
    class A,B,C,D,E,T plain
```

<p align="center"><sub>Thick red border = steps I decided and did · gray = parts made with the AI coding tool (Claude)</sub></p>

- **What the networks decide:** in racing, where to be, how fast and how much to slide every 4 m (4,371 numbers); in the duel, where to move and when to shoot or reload every 0.1 s (5,341 numbers).
- **Basic skill fixed in code:** the code that steers along the plan and avoids walls is the same for every double. Only the difference on top of it is learned from my records. Moving far from the pre-trained values is penalized, so a single lap does not leave it with odd habits.
- **No favors:** the double drives with the same car physics, and when it cannot see the opponent it knows only the last seen spot. After more than 3 seconds it learns the rough position, and people get the same hint as a triangle on screen.

### Work split with AI

| | Work |
|---|---|
| **AI&nbsp;coding&nbsp;tool** | Game candidates, rules and detailed design, code, networks and their pre-training, measurements, pictures and docs, and this README cleanup. All 13 commits carry a Claude co-author line |
| **Me** | Changed the candidate from a fighting game to racing and shooting, decided that the AI should take on my habits as we play, created the public repository and deployed it with GitHub Pages |

<table>
<tr><th width="90" align="left">Situation</th><td>When a player's habits suddenly changed, the double held on to the old ones. Before the fix, likeness in the duel sometimes stayed near 0% for several games.</td></tr>
<tr><th align="left">Action</th><td>Play far outside the usual spread now makes it trust older records less (commit <code>9ac0360</code>), and it loosens its set habits and fits again from the start (commit <code>106536b</code>).</td></tr>
<tr><th align="left">Result</th><td>In three duel tests that switch to another scripted fighter midway, comparing the last game before and after the second commit, two rose from 75% to 94% and from 47% to 53%, and one fell from 65% to 50%.</td></tr>
</table>

## 4. Results and limits

The gap combines position and speed (racing) or twelve habits (duel), and smaller means more alike. Laps and games used for learning are not scored. For this cleanup `tools/trial.cjs` and `tools/trial-arena.cjs` were run again and gave the same racing and duel numbers as below.

| Item | Result |
|---|---|
| Racing,&nbsp;one&nbsp;lap | Gap **1.41** (2.12 before learning, 1.26 between laps of the same driver, 2.04 between different drivers). Identified among eight **22 times out of 24**, lap time off by 1.9% |
| Racing,&nbsp;unseen&nbsp;road | Gap 1.55 after learning six laps on three other tracks, identified 14 times out of 16 |
| Duel,&nbsp;two&nbsp;games | Gap **0.42** (0.86 before learning, 0.33 between games of the same fighter, 1.14 between different fighters). Identified **6** of six. After one game, 5 |
| Learning&nbsp;time | Within 1 s for a racing lap and 2 s for a duel game on the development computer (earlier record, not measured again) |
| Automated&nbsp;tests | The **11** that need no install pass (`node --test`, Node 22, 2026-12-31). The 7 page tests need an install and were not run in this cleanup |

> [!WARNING]
> **Limits:** Real people are less consistent than scripted ones and improve as they play, so it is still unknown whether the double gets this close to a person. The late braker and the slider are confused with each other and were identified only 9 and 7 times out of 16. The six fighters differ clearly in temperament, so this is not a test of telling two similar people apart. The browser used for this cleanup had no WebGL, so 3D smoothness was not seen, and neither sound nor a real phone was checked.

## 5. Review

Measuring while building showed what to fix. At first the network learned when the handbrake was pulled, and the double never slid at all (0%). Learning the car's slide angle instead brought it to 12 – 15%, close to the player's 11 – 16%. The other fixes are in the [test records](docs/results.md#만들다가-고친-것) (Korean).

**If I did it again**, I would collect records from real people as the step after scripted ones and measure likeness on those first. It is the first item the test records still list as unconfirmed.

## Code and running it

| Location | Contents |
|---|---|
| [`src/`](src) | Tracks and car physics, networks and learning (`brain.js`, `duel.js`, `worker.js`), likeness (`style.js`), 3D and flat views |
| [`data/`](data) | The two pre-trained networks |
| [`tools/`](tools) | Pre-training and measuring |
| [`tests/`](tests) | 11 tests of physics, rules and learning, 7 page tests |

```bash
git clone https://github.com/MoriochoRadio/ai-copycat.git
cd ai-copycat
python3 -m http.server 8080                              # open http://localhost:8080 in a browser
node --test tests/sim.test.cjs tests/learn.test.cjs      # the 11 tests that need no install
node tools/trial.cjs && node tools/trial-arena.cjs       # measure the numbers above again
```

Playing needs no install and no build. The page tests need `npm install`.

## More

| Document | Contents |
|---|---|
| [Test&nbsp;records](docs/results.md) | How it was measured, results per player, switching players midway, what was fixed along the way (in Korean) |
| [Development&nbsp;notes](docs/development.md) | Files, the order in which the double learns, training again (in Korean) |
| [Previous&nbsp;README](docs/프로젝트_기록.md) | The entire README up to 2026-12-31 (tables by amount learned, privacy; in Korean) |

<sub>3D drawing by three.js r160 (MIT) · fonts Gasoek One and Gothic A1 (OFL) are loaded from Google Fonts · pictures, sound and tracks are generated by code · code [MIT License](LICENSE) · third-party material [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES.md)</sub>
